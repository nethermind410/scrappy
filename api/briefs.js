export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=300');
  
  const niche = req.query.niche || 'anime';
  
  try {
    const briefs = await getBriefsForNiche(niche);
    res.status(200).json(briefs);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
}

async function getBriefsForNiche(niche) {
  const config = NICHE_CONFIG[niche] || NICHE_CONFIG.anime;
  const results = { briefs: [], raw: {} };
  
  // Fetch from all configured sources
  const fetches = [];
  
  if (config.subreddits) {
    config.subreddits.forEach(sub => {
      fetches.push(fetchReddit(sub).then(data => ({ type: 'reddit', sub, data })));
    });
  }
  
  if (config.mal) {
    fetches.push(fetchMAL().then(data => ({ type: 'mal', data })));
  }
  
  const responses = await Promise.all(fetches);
  
  // Process responses
  let redditPosts = [];
  
  responses.forEach(r => {
    if (r.type === 'reddit') {
      redditPosts = redditPosts.concat(r.data.map(p => ({ ...p, subreddit: r.sub })));
    }
    if (r.type === 'mal') {
      results.raw.airingAnime = r.data.slice(0, 5);
      if (r.data.length > 0) {
        const top = r.data[0];
        results.briefs.push({
          type: 'anime',
          title: 'Trending Anime',
          concept: `${top.titleEnglish || top.title} — ${(top.members || 0).toLocaleString()} people watching right now`,
          searchYouTube: `${top.title} best scene`,
          hook: 'This anime broke me',
          editStyle: 'Emotional phonk + slow-mo on impact + cinematic color grade',
          caption: `${top.titleEnglish || top.title} hits different 😭`,
          hashtags: '#anime #animeedit #viral #fyp'
        });
      }
    }
  });
  
  // Sort by score and filter
  redditPosts.sort((a, b) => b.score - a.score);
  const topPosts = redditPosts.filter(p => p.score > (config.minScore || 500)).slice(0, 5);
  
  // Generate briefs from top posts
  topPosts.slice(0, 3).forEach(post => {
    results.briefs.push(generateBrief(post, niche, config));
  });
  
  results.generated = new Date().toISOString();
  results.date = new Date().toLocaleDateString('en-AU', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });
  
  return results;
}

function generateBrief(post, niche, config) {
  const templates = config.templates || DEFAULT_TEMPLATES;
  const template = templates[Math.floor(Math.random() * templates.length)];
  
  return {
    type: niche,
    title: template.title || 'Trending Now',
    concept: post.title,
    source: post.permalink,
    engagement: `${post.score.toLocaleString()} upvotes`,
    searchYouTube: post.title.split(' ').slice(0, 5).join(' '),
    hook: template.hooks[Math.floor(Math.random() * template.hooks.length)],
    editStyle: template.editStyles[Math.floor(Math.random() * template.editStyles.length)],
    caption: truncate(post.title, 80) + ' ' + template.emoji,
    hashtags: template.hashtags
  };
}

function truncate(str, len) {
  return str.length > len ? str.slice(0, len) + '...' : str;
}

// Reddit fetcher
async function fetchReddit(sub) {
  try {
    const r = await fetch(`https://www.reddit.com/r/${sub}/hot.json?limit=20`, {
      headers: { 'User-Agent': 'Scrappy/1.0' }
    });
    if (!r.ok) return [];
    const d = await r.json();
    return d.data.children.map(p => ({
      title: p.data.title,
      score: p.data.score,
      comments: p.data.num_comments,
      permalink: `https://reddit.com${p.data.permalink}`,
      flair: p.data.link_flair_text
    }));
  } catch { return []; }
}

// MAL fetcher
async function fetchMAL() {
  try {
    const r = await fetch('https://api.jikan.moe/v4/seasons/now?limit=10&sfw=true');
    if (!r.ok) return [];
    const d = await r.json();
    return d.data.map(a => ({
      title: a.title,
      titleEnglish: a.title_english,
      score: a.score,
      members: a.members,
      genres: a.genres?.map(g => g.name) || [],
      image: a.images?.jpg?.image_url
    }));
  } catch { return []; }
}

const DEFAULT_TEMPLATES = [{
  title: 'Reddit Buzz',
  hooks: ['Wait for it...', 'This hits different', 'POV:', 'No one talks about this'],
  editStyles: ['Quick cuts + beat sync', 'Slow build + bass drop', 'Text overlay + zoom'],
  emoji: '🔥',
  hashtags: '#viral #fyp #trending'
}];

const NICHE_CONFIG = {
  anime: {
    subreddits: ['anime', 'animemes', 'gaming'],
    mal: true,
    minScore: 500,
    templates: [{
      title: 'Anime Moment',
      hooks: ['This scene broke me', 'Wait for this part', 'Anime fans know', 'The way I screamed'],
      editStyles: ['Phonk + slow-mo + shake', 'Beat sync + zoom cuts', 'Emotional edit + color grade'],
      emoji: '😭🔥',
      hashtags: '#anime #animeedit #viral #fyp #weeb'
    }, {
      title: 'Gaming Clip',
      hooks: ['Wait for it...', 'Calculated.', 'They thought 💀', 'Clean.'],
      editStyles: ['Replay + zoom + bass', 'Quick cuts + reaction', 'Slow-mo money shot'],
      emoji: '🎮',
      hashtags: '#gaming #gamer #viral #fyp #clips'
    }]
  },
  
  finance: {
    subreddits: ['wallstreetbets', 'stocks', 'investing', 'personalfinance'],
    minScore: 1000,
    templates: [{
      title: 'Market Move',
      hooks: ['This is huge', 'Nobody is talking about this', 'Mark my words', 'Here we go again'],
      editStyles: ['Chart overlay + zoom', 'News clip + commentary', 'Green/red flash edits'],
      emoji: '📈💰',
      hashtags: '#stocks #investing #money #finance #viral'
    }]
  },
  
  fitness: {
    subreddits: ['fitness', 'bodybuilding', 'gym', 'loseit'],
    minScore: 500,
    templates: [{
      title: 'Fitness Trend',
      hooks: ['Try this', 'Game changer', 'Nobody does this', 'Stop skipping this'],
      editStyles: ['Form check + slow-mo', 'Before/after reveal', 'POV workout clip'],
      emoji: '💪🔥',
      hashtags: '#fitness #gym #workout #gains #viral'
    }]
  },
  
  food: {
    subreddits: ['food', 'cooking', 'recipes', 'foodporn', 'MealPrepSunday'],
    minScore: 500,
    templates: [{
      title: 'Viral Recipe',
      hooks: ['You need to try this', 'Why did no one tell me', 'Life changing', 'So simple'],
      editStyles: ['ASMR cooking + close-ups', 'Speed recipe + reveal', 'POV cooking'],
      emoji: '🍳😍',
      hashtags: '#food #recipe #cooking #foodtok #viral'
    }]
  },
  
  beauty: {
    subreddits: ['MakeupAddiction', 'SkincareAddiction', 'beauty', 'Hair'],
    minScore: 300,
    templates: [{
      title: 'Beauty Hack',
      hooks: ['Game changer', 'Why did I just find this', 'This changed everything', 'Stop sleeping on this'],
      editStyles: ['Before/after + transition', 'GRWM style + close-ups', 'Product reveal + results'],
      emoji: '💄✨',
      hashtags: '#beauty #makeup #skincare #grwm #viral'
    }]
  },
  
  sports: {
    subreddits: ['sports', 'nba', 'soccer', 'nfl', 'baseball'],
    minScore: 1000,
    templates: [{
      title: 'Sports Moment',
      hooks: ['Unreal', 'How is this possible', 'Instant classic', 'Watch this'],
      editStyles: ['Replay + zoom + crowd', 'Slow-mo money shot', 'Commentary overlay'],
      emoji: '🏆🔥',
      hashtags: '#sports #viral #highlights #fyp'
    }]
  },
  
  crypto: {
    subreddits: ['cryptocurrency', 'bitcoin', 'ethereum', 'CryptoMarkets'],
    minScore: 500,
    templates: [{
      title: 'Crypto Alert',
      hooks: ['This is big', 'Pay attention', 'Not financial advice but...', 'Mark this tweet'],
      editStyles: ['Chart zoom + prediction', 'News overlay + reaction', 'Coin logo + stats'],
      emoji: '🪙📈',
      hashtags: '#crypto #bitcoin #ethereum #web3 #viral'
    }]
  },
  
  music: {
    subreddits: ['music', 'hiphopheads', 'popheads', 'WeAreTheMusicMakers'],
    minScore: 500,
    templates: [{
      title: 'Music Buzz',
      hooks: ['This song hits different', 'Underrated', 'On repeat', 'How is this not bigger'],
      editStyles: ['Lyric overlay + aesthetic', 'Album art + snippet', 'Reaction + clip'],
      emoji: '🎵🔥',
      hashtags: '#music #newmusic #viral #fyp'
    }]
  },
  
  tech: {
    subreddits: ['technology', 'gadgets', 'apple', 'Android', 'programming'],
    minScore: 500,
    templates: [{
      title: 'Tech Drop',
      hooks: ['This changes everything', 'Finally', 'The future is here', 'Nobody knows about this'],
      editStyles: ['Product reveal + specs', 'Demo + reaction', 'Comparison overlay'],
      emoji: '💻🚀',
      hashtags: '#tech #gadgets #viral #fyp'
    }]
  },
  
  parenting: {
    subreddits: ['Parenting', 'Mommit', 'daddit', 'beyondthebump'],
    minScore: 300,
    templates: [{
      title: 'Parent Hack',
      hooks: ['Why did no one tell me', 'Game changer', 'Every parent needs this', 'The hack that saved me'],
      editStyles: ['Demo + kid reaction', 'Before/after chaos', 'POV parenting moment'],
      emoji: '👶💕',
      hashtags: '#parenting #momlife #dadlife #parenthacks #viral'
    }]
  },
  
  realestate: {
    subreddits: ['RealEstate', 'FirstTimeHomeBuyer', 'realestateinvesting', 'HomeImprovement'],
    minScore: 300,
    templates: [{
      title: 'RE Insight',
      hooks: ['Before you buy...', 'Agents won\'t tell you this', 'Red flag', 'This is how you win'],
      editStyles: ['House tour style', 'Stats overlay + map', 'Before/after flip'],
      emoji: '🏠💰',
      hashtags: '#realestate #homebuying #investing #viral'
    }]
  },
  
  fashion: {
    subreddits: ['malefashionadvice', 'femalefashionadvice', 'streetwear', 'fashion'],
    minScore: 300,
    templates: [{
      title: 'Style Moment',
      hooks: ['Outfit check', 'This look hits', 'Elevated basics', 'The fit'],
      editStyles: ['Outfit reveal + transition', 'Mirror spin + details', 'Styling tips overlay'],
      emoji: '👗✨',
      hashtags: '#fashion #ootd #style #streetwear #viral'
    }]
  }
};
