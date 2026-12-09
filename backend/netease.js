const NETEASE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  Referer: 'https://music.163.com/',
};

async function fetchJson(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: NETEASE_HEADERS, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeCompare(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’']/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanFeat(raw = '') {
  return String(raw)
    .replace(/\s*\(\s*(?:feat\.?|ft\.?|with)\s*[^)\]]*[)\]]/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?|with)\s+.+$/i, '')
    .trim();
}

function scoreSong(song, tNorm, aNorm, durSec) {
  if (!song?.id) return -1e9;
  const name = normalizeCompare(cleanFeat(song.name || ''));
  const artists = (song.artists || []).map((a) => normalizeCompare(a?.name || '')).filter(Boolean);
  const artistJoined = artists.join(' ');
  const albumName = normalizeCompare(song.album?.name || '');

  let score = 0;
  if (name && tNorm) {
    if (name === tNorm) score += 60;
    else if (name.includes(tNorm) || tNorm.includes(name)) score += 30;
    else return -1e9; // title must match — wrong lyrics are worse than none
  }
  if (aNorm) {
    if (artistJoined === aNorm || artists.includes(aNorm)) score += 40;
    else if (artistJoined.includes(aNorm) || aNorm.includes(artistJoined)) score += 20;
    else score -= 60;
  }
  const durMs = Number(song.duration) || 0;
  if (durSec > 0 && durMs > 0) {
    const diff = Math.abs(durMs / 1000 - durSec);
    if (diff <= 1) score += 30;
    else if (diff <= 3) score += 20;
    else if (diff <= 6) score += 8;
    else if (diff <= 10) score -= 15;
    else score -= 60;
  }
  return score;
}

async function searchBestSong({ title, artist, duration }) {
  const tClean = cleanFeat(title || '');
  const aClean = String(artist || '')
    .split(/\s*(?:,|;|feat\.?|ft\.?|•|\/)\s*/i)[0]
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*VEVO$/i, '')
    .trim();
  const tNorm = normalizeCompare(tClean);
  const aNorm = normalizeCompare(aClean);
  const durSec = Number(duration) > 0 ? Number(duration) : 0;
  if (!tNorm) return null;

  const q = `${tClean} ${aClean}`.trim();
  const data = await fetchJson(
    `https://music.163.com/api/search/get?s=${encodeURIComponent(q)}&type=1&limit=10`
  );
  const songs = data?.result?.songs;
  if (!Array.isArray(songs) || songs.length === 0) return null;

  let best = null;
  let bestScore = -1e9;
  for (const song of songs) {
    const s = scoreSong(song, tNorm, aNorm, durSec);
    if (s > bestScore) {
      bestScore = s;
      best = song;
    }
  }
  // Require a confident match: title matched (+30 minimum) and artist not contradicted
  if (!best || bestScore < 55) return null;
  // Without an artist hint, demand a tight duration match to avoid wrong songs
  if (!aNorm && durSec > 0 && best.durationSec > 0 && Math.abs(best.durationSec - durSec) > 5) {
    return null;
  }
  return {
    id: best.id,
    name: best.name || '',
    artists: (best.artists || []).map((a) => a?.name || '').filter(Boolean),
    durationSec: (Number(best.duration) || 0) / 1000,
  };
}

async function getSyncedLyrics({ title = '', artist = '', album = '', duration = 0 } = {}) {
  const song = await searchBestSong({ title, artist, duration });
  if (!song) return null;

  const data = await fetchJson(
    `https://music.163.com/api/song/lyric?id=${song.id}&lv=1&kv=1&tv=-1`
  );
  const lrcText = data?.lrc?.lyric;
  if (!lrcText || !/\[\d{1,2}:\d{2}/.test(lrcText)) return null;

  // Lazy require to avoid a circular dependency with lyrics.js
  const { parseLrc } = require('./lyrics');
  const CREDIT_RE =
    /^\s*(?:编曲|作词|作曲|制作人|出品|监制|混音|母带|和声|录音|吉他|贝斯|鼓|键盘|弦乐|词|曲|编|监|制作|演唱|原唱|发行|录音室)\s*[:：]/;
  const lines = (parseLrc(lrcText) || []).filter((l) => !CREDIT_RE.test(l.text || ''));
  if (!lines || lines.length === 0) return null;

  return {
    lines,
    durationSec: song.durationSec,
    trackName: song.name,
    artistName: song.artists.join(', '),
  };
}

module.exports = { getSyncedLyrics };
