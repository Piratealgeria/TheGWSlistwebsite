export type MetadataLabelKind = 'series' | 'list' | 'credit' | 'song' | 'none';

export interface ClassifiedLabel {
  kind: MetadataLabelKind;
  rawNormalized: string;
  displayLabel: string;
}

export interface HardenedLink {
  href: string;
  platform: string;
  handle?: string;
  label: string;
  isVideoEmbed: boolean;
}

export function decodeEntities(str: string): string {
  return (str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ');
}

/**
 * Strips invisible Unicode characters (zero-width spaces, BOM, word joiners)
 * and decodes HTML entities so disguised labels or handles classify cleanly.
 */
export function stripInvisibleAndEntities(input: string): string {
  return decodeEntities(input || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ');
}

const cleanLabelKey = (raw: string): string => {
  return stripInvisibleAndEntities(raw)
    .replace(/[*_`~"“”]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/^[-•–—:/\s.]+/, '')
    .replace(/[:/\s.]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
};

const LIST_LABEL_MAP: Record<string, string> = {
  'anime list': 'Anime List:',
  'animes list': 'Anime List:',
  'anime names': 'Anime Names:',
  "anime name's": 'Anime Names:',
  'animes names': 'Anime Names:',
  animes: 'Anime List:',
  'game list': 'Games List:',
  'games list': 'Games List:',
  'game names': 'Games List:',
  'games names': 'Games List:',
  games: 'Games List:',
  'movie list': 'Movies List:',
  'movies list': 'Movies List:',
  'film list': 'Movies List:',
  'filme list': 'Movies List:',
  'movie names': 'Movies List:',
  'movies names': 'Movies List:',
  'animation list': 'Animation List:',
  'cartoon list': 'Cartoon List:',
  'anime/game list': 'Anime/Game List:',
  'game/anime list': 'Anime/Game List:',
  'anime/movie list': 'Anime/Movie List:',
  'anime/games list': 'Anime/Game List:',
  'anime/game names': 'Anime/Game List:',
  'anime/game/movie list': 'Anime/Game List:',
};

const SERIES_LABEL_MAP: Record<string, string> = {
  anime: 'Anime:',
  'from anime': 'Anime:',
  'anime from': 'Anime:',
  'anime/source': 'Anime:',
  'source/anime': 'Anime:',
  'anime/game': 'Anime/Game:',
  'game/anime': 'Anime/Game:',
  'anime/series': 'Anime:',
  'anime/character': 'Anime:',
  'anime/character from': 'Anime:',
  'anime/charcter from': 'Anime:',
  'trailer/game': 'Game:',
  'trailer/anime': 'Anime:',
  game: 'Game:',
  'from game': 'Game:',
  'game from': 'Game:',
  'game not an anime(not yet)': 'Game:',
  'game not an anime': 'Game:',
  movie: 'Movie:',
  movies: 'Movie:',
  film: 'Movie:',
  filme: 'Movie:',
  'animated movie': 'Animated Movie:',
  animation: 'Animation:',
  'animation from': 'Animation:',
  'animation (of a game)': 'Animation:',
  'full animation': 'Animation:',
  cartoon: 'Cartoon:',
  series: 'Series:',
  show: 'Show:',
  franchise: 'Franchise:',
  manga: 'Manga:',
  manhwa: 'Manhwa:',
  manhua: 'Manhua:',
  vtuber: 'VTuber:',
  vtubers: 'VTuber:',
  character: 'Character:',
  'character from': 'Character from:',
  charcter: 'Character:',
  'charcter from': 'Character from:',
  cosplay: 'Cosplay:',
  'cosplay from': 'Cosplay from:',
  'cosplay from anime': 'Cosplay from:',
  'anime fan-art': 'Anime Fan-Art:',
  'fan-art': 'Fan-Art:',
  anims: 'Anime:',
  from: 'From:',
};

const CREDIT_LABEL_MAP: Record<string, string> = {
  'original/credit': 'Original / Credit:',
  'original/credits': 'Original / Credit:',
  'credits/original': 'Original / Credit:',
  'credit/original': 'Original / Credit:',
  credit: 'Credit:',
  credits: 'Credits:',
  creadit: 'Credit:',
  creadits: 'Credits:',
  'full credits': 'Credits:',
  'full credit': 'Credit:',
  'video credits': 'Video Credits:',
  'video credit': 'Video Credit:',
  'original (im unsure)': 'Original:',
  'original (unsure)': 'Original:',
  'original video': 'Original Video:',
  original: 'Original:',
  source: 'Source:',
  sources: 'Source:',
  full: 'Full:',
  link: 'Link:',
  links: 'Links:',
  video: 'Video:',
  trailer: 'Trailer:',
  wallpaper: 'Wallpaper:',
  channel: 'Channel:',
  artist: 'Artist:',
  'artist @': 'Artist:',
  'animation by': 'Animation by:',
  'edit by': 'Edit by:',
  'edited by': 'Edit by:',
  reference: 'Reference:',
  refrence: 'Reference:',
  'music link': 'Music Link:',
  'song link': 'Song Link:',
  clip: 'Clip:',
  audio: 'Audio:',
  'full song': 'Full Song:',
  'credit/source': 'Credit / Source:',
  'source/credit': 'Credit / Source:',
  'original/source': 'Original / Source:',
  'source/original': 'Original / Source:',
};

const SONG_LABEL_MAP: Record<string, string> = {
  'intro song': 'Intro Song:',
  'outro song': 'Outro Song:',
  song: 'Song:',
  songs: 'Song:',
  music: 'Music:',
};

/**
 * Classifies a candidate label before a colon strictly against known archive categories.
 * Unknown prefixes (like "Re", "Mushoku Tensei", "Kami no Tou") return kind: 'none'
 * so colon-containing series titles are never split or truncated.
 */
export function classifyMetadataLabel(rawLabel: string): ClassifiedLabel {
  const key = cleanLabelKey(rawLabel);
  if (!key || key.length > 38 || /^https?$/.test(key) || /^\d+$/.test(key)) {
    return { kind: 'none', rawNormalized: key, displayLabel: '' };
  }

  // Handle parenthetical qualifiers like "original/credit (re-edited by me)" or "animation (of a game)"
  const directList = LIST_LABEL_MAP[key];
  if (directList) return { kind: 'list', rawNormalized: key, displayLabel: directList };

  const directSeries = SERIES_LABEL_MAP[key];
  if (directSeries) return { kind: 'series', rawNormalized: key, displayLabel: directSeries };

  const directCredit = CREDIT_LABEL_MAP[key];
  if (directCredit) return { kind: 'credit', rawNormalized: key, displayLabel: directCredit };

  const directSong = SONG_LABEL_MAP[key];
  if (directSong) return { kind: 'song', rawNormalized: key, displayLabel: directSong };

  // Strip optional parenthetical note after a known base label
  const baseKey = key.replace(/\s*\([^)]{1,32}\)\s*$/, '').trim();
  if (baseKey && baseKey !== key) {
    if (LIST_LABEL_MAP[baseKey]) {
      return { kind: 'list', rawNormalized: baseKey, displayLabel: LIST_LABEL_MAP[baseKey] };
    }
    if (SERIES_LABEL_MAP[baseKey]) {
      return { kind: 'series', rawNormalized: baseKey, displayLabel: SERIES_LABEL_MAP[baseKey] };
    }
    if (CREDIT_LABEL_MAP[baseKey]) {
      return { kind: 'credit', rawNormalized: baseKey, displayLabel: CREDIT_LABEL_MAP[baseKey] };
    }
    if (SONG_LABEL_MAP[baseKey]) {
      return { kind: 'song', rawNormalized: baseKey, displayLabel: SONG_LABEL_MAP[baseKey] };
    }
  }

  // Catch compound credit variants like "original / credit", "art / credit", "creator / link"
  if (/^(?:original|credit|credits|creadit|source|link|full|video|artist|channel|edit)(?:\s*\/\s*(?:original|credit|credits|creadit|source|link|full|video|artist|channel|edit))+$/i.test(key)) {
    return { kind: 'credit', rawNormalized: key, displayLabel: 'Original / Credit:' };
  }

  return { kind: 'none', rawNormalized: key, displayLabel: '' };
}

const isDisallowedHost = (hostname: string): boolean => {
  const h = hostname.toLowerCase();
  if (!h || !h.includes('.')) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '[::1]' ||
    h.startsWith('127.') ||
    h === '169.254.169.254' ||
    h.startsWith('169.254.') ||
    h.endsWith('.internal') ||
    h.endsWith('.local') ||
    h.endsWith('.localhost') ||
    /^10\./.test(h) ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^100\.(6[4-9]|[7-9][0-9]|1[0-1][0-9]|12[0-7])\./.test(h) ||
    /^0x[0-9a-f]+/i.test(h) ||
    /^\d+$/.test(h) ||
    /^\[.*\]$/.test(h)
  ) {
    return true;
  }
  return false;
};

const safeDecodeSegment = (seg: string): string => {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
};

const clampHandle = (handle: string): string => {
  const cleaned = stripInvisibleAndEntities(handle).replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.length > 32 ? `${cleaned.slice(0, 31)}…` : cleaned;
};

const TRACKING_PARAMS = new Set([
  'feature',
  'si',
  'igsh',
  'igshid',
  'fbclid',
  'gclid',
  'ref',
  'ref_src',
  'ref_url',
  'pp',
  'hl',
  's',
  'spm_id_from',
  'vd_source',
]);

const HTTPS_NATIVE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'instagram.com',
  'www.instagram.com',
  'x.com',
  'www.x.com',
  'twitter.com',
  'www.twitter.com',
  'bilibili.com',
  'www.bilibili.com',
  'space.bilibili.com',
  'b23.tv',
  'nicovideo.jp',
  'www.nicovideo.jp',
  'steamcommunity.com',
  'odysee.com',
  'www.odysee.com',
  'tiktok.com',
  'www.tiktok.com',
  'pixiv.net',
  'www.pixiv.net',
  'soundcloud.com',
  'open.spotify.com',
  'reddit.com',
  'www.reddit.com',
  'twitch.tv',
  'www.twitch.tv',
  'patreon.com',
  'www.patreon.com',
  'artstation.com',
  'www.artstation.com',
  'deviantart.com',
  'www.deviantart.com',
]);

const X_SYSTEM_PATHS = new Set([
  'i',
  'intent',
  'share',
  'home',
  'search',
  'explore',
  'hashtag',
  'settings',
  'notifications',
  'messages',
]);

const IG_SYSTEM_PATHS = new Set([
  'p',
  'reel',
  'reels',
  'tv',
  'stories',
  'explore',
  'accounts',
  'direct',
  'share',
]);

/**
 * Validates and hardens an external URL for safe display, stripping tracking noise
 * and extracting a human-readable platform badge + clean creator handle.
 */
export function parseHardenedUrl(rawUrl: string): HardenedLink | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let cleaned = stripInvisibleAndEntities(rawUrl)
    .trim()
    .replace(/[.,;>\]\}"'*]+$/, '');
  // Trim unbalanced trailing ")" often left by markdown wrappers
  while (
    cleaned.endsWith(')') &&
    (cleaned.match(/\(/g) || []).length < (cleaned.match(/\)/g) || []).length
  ) {
    cleaned = cleaned.slice(0, -1);
  }

  if (!cleaned || cleaned.length > 2048) return null;

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase();
  if (isDisallowedHost(host)) return null;

  if (parsed.protocol === 'http:' && HTTPS_NATIVE_HOSTS.has(host)) {
    parsed.protocol = 'https:';
  }

  // Strip noisy tracking query parameters while keeping timestamps (?t=, ?start=) & IDs (?v=, ?id=)
  for (const key of Array.from(parsed.searchParams.keys())) {
    const lk = key.toLowerCase();
    if (TRACKING_PARAMS.has(lk) || lk.startsWith('utm_')) {
      parsed.searchParams.delete(key);
    } else if (lk === 'list' && parsed.searchParams.get(key) === 'LL') {
      parsed.searchParams.delete(key);
    }
  }

  const href = parsed.toString();
  const bareHost = host.replace(/^www\.|^m\./, '');
  const segments = parsed.pathname
    .split('/')
    .map((s) => safeDecodeSegment(s).trim())
    .filter(Boolean);

  let platform = bareHost;
  let handle: string | undefined;
  let isVideoEmbed = false;

  if (bareHost === 'youtube.com' || bareHost === 'youtu.be') {
    platform = 'YouTube';
    if (bareHost === 'youtu.be' && segments[0]) {
      isVideoEmbed = /^[\w-]{11}$/.test(segments[0]);
      handle = parsed.searchParams.has('t') ? `Clip @ ${parsed.searchParams.get('t')}` : 'Video';
    } else if (segments[0]?.startsWith('@')) {
      handle = clampHandle(segments[0]);
    } else if ((segments[0] === 'c' || segments[0] === 'user') && segments[1]) {
      handle = clampHandle(segments[1]);
    } else if (segments[0] === 'channel') {
      handle = 'Channel';
    } else if (segments[0] === 'shorts' && segments[1]) {
      isVideoEmbed = /^[\w-]{11}$/.test(segments[1]);
      handle = 'Short';
    } else if (segments[0] === 'watch' || segments[0] === 'embed') {
      const vid = parsed.searchParams.get('v') || segments[1] || '';
      isVideoEmbed = /^[\w-]{11}$/.test(vid);
      handle = parsed.searchParams.has('t') ? `Clip @ ${parsed.searchParams.get('t')}` : 'Video';
    }
  } else if (bareHost === 'odysee.com' || bareHost.endsWith('.odysee.com')) {
    platform = 'Odysee';
    if (segments[0]?.startsWith('@') && segments.length === 1) {
      handle = clampHandle(segments[0].split(':')[0]);
    } else if (segments[0]?.startsWith('@')) {
      isVideoEmbed = true;
      handle = clampHandle(segments[0].split(':')[0]);
    } else {
      isVideoEmbed = true;
      handle = 'Video';
    }
  } else if (bareHost === 'instagram.com') {
    platform = 'Instagram';
    if (segments[0] === 'p') handle = 'Post';
    else if (segments[0] === 'reel' || segments[0] === 'reels') handle = 'Reel';
    else if (segments[0] === 'stories' && segments[1]) handle = clampHandle(`@${segments[1]}`);
    else if (segments[0] && !IG_SYSTEM_PATHS.has(segments[0].toLowerCase())) {
      handle = clampHandle(`@${segments[0].replace(/^@/, '')}`);
    }
  } else if (bareHost === 'x.com' || bareHost === 'twitter.com') {
    platform = 'X';
    if (segments[0] && !X_SYSTEM_PATHS.has(segments[0].toLowerCase())) {
      const user = clampHandle(`@${segments[0].replace(/^@/, '')}`);
      handle = segments[1] === 'status' ? `${user} · Post` : user;
    }
  } else if (bareHost === 'space.bilibili.com' || bareHost === 'bilibili.com' || bareHost === 'b23.tv') {
    platform = 'Bilibili';
    if (bareHost === 'space.bilibili.com' && segments[0]) {
      handle = clampHandle(`UID ${segments[0]}`);
    } else if (segments[0] === 'video' && segments[1]) {
      handle = clampHandle(segments[1]);
    }
  } else if (bareHost === 'nicovideo.jp') {
    platform = 'NicoNico';
    if (segments[0] === 'watch' && segments[1]) handle = clampHandle(segments[1]);
  } else if (bareHost === 'steamcommunity.com') {
    platform = 'Steam';
    if (parsed.pathname.includes('filedetails')) handle = 'Workshop';
    else if ((segments[0] === 'id' || segments[0] === 'profiles') && segments[1]) {
      handle = clampHandle(segments[1]);
    }
  } else if (bareHost === 'tiktok.com') {
    platform = 'TikTok';
    if (segments[0]?.startsWith('@')) handle = clampHandle(segments[0]);
    else handle = 'Video';
  } else if (bareHost === 'pixiv.net') {
    platform = 'Pixiv';
    if (segments[0] === 'users' && segments[1]) handle = clampHandle(`User ${segments[1]}`);
    else if (segments[0] === 'artworks' && segments[1]) handle = 'Artwork';
  } else if (bareHost === 'soundcloud.com') {
    platform = 'SoundCloud';
    if (segments[0]) handle = clampHandle(segments[0]);
  } else if (bareHost === 'open.spotify.com') {
    platform = 'Spotify';
    if (segments[0]) handle = clampHandle(segments[0].charAt(0).toUpperCase() + segments[0].slice(1));
  } else if (bareHost === 'reddit.com') {
    platform = 'Reddit';
    if (segments[0] === 'r' && segments[1]) handle = clampHandle(`r/${segments[1]}`);
    else if (segments[0] === 'u' && segments[1]) handle = clampHandle(`u/${segments[1]}`);
  } else if (bareHost === 'twitch.tv') {
    platform = 'Twitch';
    if (segments[0]) handle = clampHandle(`@${segments[0]}`);
  } else if (bareHost === 'patreon.com') {
    platform = 'Patreon';
    if (segments[0]) handle = clampHandle(`@${segments[0]}`);
  } else if (bareHost === 'artstation.com') {
    platform = 'ArtStation';
    if (segments[0] === 'artwork') handle = 'Artwork';
    else if (segments[0]) handle = clampHandle(segments[0]);
  } else if (bareHost === 'deviantart.com') {
    platform = 'DeviantArt';
    if (segments[0]) handle = clampHandle(segments[0]);
  } else if (bareHost === 'vk.com') {
    platform = 'VK';
    if (segments[0]) handle = clampHandle(segments[0]);
  } else if (bareHost === 'blog.naver.com') {
    platform = 'Naver Blog';
    if (segments[0]) handle = clampHandle(segments[0]);
  } else if (bareHost === 'monogr.ph') {
    platform = 'Monograph';
    handle = 'Copy Sheet';
  } else if (bareHost === 'bit.ly') {
    platform = 'Bitly';
    handle = 'Short Link';
  } else if (bareHost === 'discord.gg' || bareHost === 'discord.com') {
    platform = 'Discord';
    handle = 'Invite';
  }

  return {
    href,
    platform,
    handle,
    label: handle ? `${platform} · ${handle}` : platform,
    isVideoEmbed,
  };
}

/**
 * Extracts all hardened URLs from a line and returns clean remaining copyable text.
 * Preserves creator names like "UEV3" from "UEV3 at https://youtu.be/..."
 * or "@Nachoneko_dayo" from "@Nachoneko_dayo https://youtu.be/...".
 */
export function extractLinksAndCleanText(raw: string): { text: string; links: HardenedLink[] } {
  const input = stripInvisibleAndEntities(raw).trim();
  if (!input) return { text: '', links: [] };

  const urlRegex = /https?:\/\/[^\s<>"']+/gi;
  const links: HardenedLink[] = [];
  const seenHref = new Set<string>();

  const remaining = input.replace(urlRegex, (match) => {
    const hardened = parseHardenedUrl(match);
    if (hardened) {
      if (!seenHref.has(hardened.href)) {
        seenHref.add(hardened.href);
        links.push(hardened);
      }
      return ' ';
    }
    return match;
  });

  const text = remaining
    .replace(/\s*\/\s*$/g, '')
    .replace(/^\s*\/\s*/g, '')
    .replace(/\s+(?:at|on|via|from)\s*$/i, '')
    .replace(/\s*[-–—:,]+\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { text, links };
}
