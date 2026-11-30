/**
 * Emoji API — loads full Unicode emoji set from emoji-mart CDN data (cached in memory).
 * No API key required.
 */
let cachedPayload = null;
let cacheLoadedAt = 0;
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const CATEGORY_META = {
  frequent: { name: 'Recent', icon: '🕒' },
  people: { name: 'Smileys & People', icon: '😀' },
  nature: { name: 'Animals & Nature', icon: '🐻' },
  foods: { name: 'Food & Drink', icon: '🍔' },
  activity: { name: 'Activity', icon: '⚽' },
  places: { name: 'Travel & Places', icon: '✈️' },
  objects: { name: 'Objects', icon: '💡' },
  symbols: { name: 'Symbols', icon: '❤️' },
  flags: { name: 'Flags', icon: '🏳️' }
};

const FALLBACK_CATEGORIES = [
  {
    id: 'people',
    name: 'Smileys & People',
    icon: '😀',
    emojis: [
      { char: '😀', name: 'grinning', keywords: 'smile happy' },
      { char: '😂', name: 'joy', keywords: 'laugh cry' },
      { char: '🥰', name: 'love', keywords: 'heart smile' },
      { char: '😍', name: 'heart eyes', keywords: 'love' },
      { char: '👍', name: 'thumbs up', keywords: 'like yes' },
      { char: '🙏', name: 'pray', keywords: 'thanks please' },
      { char: '🔥', name: 'fire', keywords: 'hot lit' },
      { char: '❤️', name: 'red heart', keywords: 'love' },
      { char: '🎉', name: 'party', keywords: 'celebrate' },
      { char: '😎', name: 'cool', keywords: 'sunglasses' }
    ]
  }
];

async function loadEmojiMartData() {
  if (cachedPayload && Date.now() - cacheLoadedAt < CACHE_TTL_MS) {
    return cachedPayload;
  }

  const urls = [
    'https://cdn.jsdelivr.net/npm/@emoji-mart/data@1.2.1/sets/15/native.json',
    'https://unpkg.com/@emoji-mart/data@1.2.1/sets/15/native.json'
  ];

  let raw = null;
  let lastError = null;

  for (const url of urls) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      raw = await response.json();
      break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!raw?.categories || !raw?.emojis) {
    console.warn('Emoji CDN load failed:', lastError?.message || 'unknown');
    return {
      source: 'fallback',
      categories: FALLBACK_CATEGORIES
    };
  }

  const categories = raw.categories
    .filter((cat) => cat.id !== 'frequent')
    .map((cat) => {
      const meta = CATEGORY_META[cat.id] || {
        name: cat.id,
        icon: '✨'
      };
      const emojis = (cat.emojis || [])
        .map((emojiId) => {
          const entry = raw.emojis[emojiId];
          if (!entry?.skins?.[0]?.native) return null;
          return {
            char: entry.skins[0].native,
            name: entry.name || emojiId,
            keywords: Array.isArray(entry.keywords) ? entry.keywords.join(' ') : ''
          };
        })
        .filter(Boolean);

      return {
        id: cat.id,
        name: meta.name,
        icon: meta.icon,
        emojis
      };
    })
    .filter((cat) => cat.emojis.length > 0);

  cachedPayload = {
    source: 'emoji-mart',
    categories
  };
  cacheLoadedAt = Date.now();
  return cachedPayload;
}

exports.listEmojis = async (req, res) => {
  try {
    const query = String(req.query.q || '').trim().toLowerCase();
    const categoryId = String(req.query.category || '').trim();
    const data = await loadEmojiMartData();

    let categories = data.categories;

    if (categoryId) {
      categories = categories.filter((cat) => cat.id === categoryId);
    }

    if (query) {
      categories = categories
        .map((cat) => ({
          ...cat,
          emojis: cat.emojis.filter((emoji) => {
            const haystack = `${emoji.name} ${emoji.keywords} ${emoji.char}`.toLowerCase();
            return haystack.includes(query);
          })
        }))
        .filter((cat) => cat.emojis.length > 0);
    }

    return res.json({
      source: data.source,
      categories,
      total: categories.reduce((sum, cat) => sum + cat.emojis.length, 0)
    });
  } catch (error) {
    console.error('Emoji API error:', error);
    return res.status(502).json({
      message: 'Unable to load emojis right now.',
      source: 'fallback',
      categories: FALLBACK_CATEGORIES,
      total: FALLBACK_CATEGORIES[0].emojis.length
    });
  }
};
