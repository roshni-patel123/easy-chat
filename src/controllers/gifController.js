/**
 * GIF API — GIPHY primary, Tenor fallback, sample list last resort.
 */
const sampleGifs = [
  {
    id: 'sample-happy',
    title: 'Happy GIF',
    tags: 'happy smile excited yes reaction',
    previewUrl: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif'
  },
  {
    id: 'sample-lol',
    title: 'Laughing GIF',
    tags: 'lol laugh funny happy reaction',
    previewUrl: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif'
  },
  {
    id: 'sample-wow',
    title: 'Wow GIF',
    tags: 'wow surprised shock reaction',
    previewUrl: 'https://media.giphy.com/media/3o7abldj0b3rxrZUxW/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/3o7abldj0b3rxrZUxW/giphy.gif'
  },
  {
    id: 'sample-thanks',
    title: 'Thanks GIF',
    tags: 'thanks thank you grateful reaction',
    previewUrl: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif'
  },
  {
    id: 'sample-excited',
    title: 'Excited GIF',
    tags: 'excited happy celebrate dance reaction',
    previewUrl: 'https://media.giphy.com/media/13hxeOYjoTWtK8/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/13hxeOYjoTWtK8/giphy.gif'
  },
  {
    id: 'sample-dance',
    title: 'Dance GIF',
    tags: 'dance dancing party happy celebrate',
    previewUrl: 'https://media.giphy.com/media/GeimqsH0TLDt4tScGw/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/GeimqsH0TLDt4tScGw/giphy.gif'
  },
  {
    id: 'sample-party',
    title: 'Party GIF',
    tags: 'party celebrate celebration happy confetti',
    previewUrl: 'https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif'
  },
  {
    id: 'sample-love',
    title: 'Love GIF',
    tags: 'love heart cute happy reaction',
    previewUrl: 'https://media.giphy.com/media/26FLdmIp6wJr91JAI/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/26FLdmIp6wJr91JAI/giphy.gif'
  },
  {
    id: 'sample-clap',
    title: 'Clapping GIF',
    tags: 'clap applause good job yes reaction',
    previewUrl: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif'
  },
  {
    id: 'sample-facepalm',
    title: 'Facepalm GIF',
    tags: 'facepalm oops fail mistake reaction',
    previewUrl: 'https://media.giphy.com/media/TJawtKM6OCKkvwCIqX/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/TJawtKM6OCKkvwCIqX/giphy.gif'
  },
  {
    id: 'sample-no',
    title: 'No GIF',
    tags: 'no nope disagree reaction',
    previewUrl: 'https://media.giphy.com/media/d10dMmzqCYqQ0/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/d10dMmzqCYqQ0/giphy.gif'
  },
  {
    id: 'sample-yes',
    title: 'Yes GIF',
    tags: 'yes ok agree happy reaction',
    previewUrl: 'https://media.giphy.com/media/3o6UB3VhArvomJHtdK/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/3o6UB3VhArvomJHtdK/giphy.gif'
  },
  {
    id: 'sample-sad',
    title: 'Sad GIF',
    tags: 'sad cry upset reaction',
    previewUrl: 'https://media.giphy.com/media/ISOckXUybVfQ4/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/ISOckXUybVfQ4/giphy.gif'
  },
  {
    id: 'sample-cool',
    title: 'Cool GIF',
    tags: 'cool sunglasses awesome reaction',
    previewUrl: 'https://media.giphy.com/media/3o7TKz2bT9vQZK3g6U/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/3o7TKz2bT9vQZK3g6U/giphy.gif'
  },
  {
    id: 'sample-thinking',
    title: 'Thinking GIF',
    tags: 'thinking think confused question reaction',
    previewUrl: 'https://media.giphy.com/media/3o7aCTPPm4OHfRLSH6/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/3o7aCTPPm4OHfRLSH6/giphy.gif'
  },
  {
    id: 'sample-ok',
    title: 'OK GIF',
    tags: 'ok okay fine agree reaction',
    previewUrl: 'https://media.giphy.com/media/GCvktC0KFy9l6/giphy.gif',
    originalUrl: 'https://media.giphy.com/media/GCvktC0KFy9l6/giphy.gif'
  }
];

const mapGiphyGif = (gif) => ({
  id: gif.id,
  title: gif.title || 'GIF',
  previewUrl: gif.images?.fixed_width?.url
    || gif.images?.fixed_height_small?.url
    || gif.images?.downsized_medium?.url
    || gif.images?.original?.url,
  originalUrl: gif.images?.original?.url
    || gif.images?.downsized_medium?.url
    || gif.images?.fixed_width?.url
});

const mapTenorGif = (gif) => {
  const formats = gif.media_formats || {};
  const preview = formats.tinygif?.url || formats.nanogif?.url || formats.gif?.url;
  const original = formats.gif?.url || formats.mediumgif?.url || formats.tinygif?.url;
  return {
    id: String(gif.id),
    title: gif.content_description || gif.title || 'GIF',
    previewUrl: preview,
    originalUrl: original
  };
};

async function fetchGiphy(query) {
  const apiKey = process.env.GIPHY_API_KEY;
  if (!apiKey) return null;

  const endpoint = query
    ? 'https://api.giphy.com/v1/gifs/search'
    : 'https://api.giphy.com/v1/gifs/trending';
  const params = new URLSearchParams({
    api_key: apiKey,
    limit: '48',
    rating: 'pg-13',
    lang: 'en'
  });
  if (query) params.set('q', query);

  const response = await fetch(`${endpoint}?${params}`, {
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`GIPHY ${response.status}`);

  const data = await response.json();
  const gifs = (data.data || [])
    .map(mapGiphyGif)
    .filter((gif) => gif.previewUrl && gif.originalUrl);

  return { source: 'giphy', gifs };
}

async function fetchTenor(query) {
  const apiKey = process.env.TENOR_API_KEY;
  if (!apiKey) return null;

  const endpoint = query
    ? 'https://tenor.googleapis.com/v2/search'
    : 'https://tenor.googleapis.com/v2/featured';
  const params = new URLSearchParams({
    key: apiKey,
    client_key: process.env.TENOR_CLIENT_KEY || 'chat_mvc_app',
    limit: '48',
    media_filter: 'gif,tinygif,nanogif'
  });
  if (query) params.set('q', query);

  const response = await fetch(`${endpoint}?${params}`, {
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Tenor ${response.status}`);

  const data = await response.json();
  const gifs = (data.results || [])
    .map(mapTenorGif)
    .filter((gif) => gif.previewUrl && gif.originalUrl);

  return { source: 'tenor', gifs };
}

function sampleResult(query) {
  const gifs = query
    ? sampleGifs.filter((gif) => `${gif.title} ${gif.tags}`.toLowerCase().includes(query))
    : sampleGifs;
  return {
    source: 'sample',
    gifs: gifs.length ? gifs : sampleGifs
  };
}

exports.listGifs = async (req, res) => {
  const query = String(req.query.q || '').trim().toLowerCase();

  try {
    const giphy = await fetchGiphy(query);
    if (giphy?.gifs?.length) {
      return res.json(giphy);
    }
  } catch (error) {
    console.error('GIPHY API error:', error.message);
  }

  try {
    const tenor = await fetchTenor(query);
    if (tenor?.gifs?.length) {
      return res.json(tenor);
    }
  } catch (error) {
    console.error('Tenor API error:', error.message);
  }

  return res.json(sampleResult(query));
};
