import {
  classifyMetadataLabel,
  decodeEntities,
  stripInvisibleAndEntities,
} from '../shared/metadata.ts';

const CANONICAL_TAG_MAP: Record<string, string> = {
  'kaguya sama love is war': 'Kaguya-sama: Love Is War',
  'kaguya-sama love is war': 'Kaguya-sama: Love Is War',
  'kaguya-sama: love is war': 'Kaguya-sama: Love Is War',
  'kagoyasama love is war': 'Kaguya-sama: Love Is War',
  'sakurasou no pet na kanojo': 'Sakurasou no Pet na Kanojo',
  'ganchin impect': 'Genshin Impact',
  'ganchin impact': 'Genshin Impact',
  'genshin impact': 'Genshin Impact',
  'kimetsu no yaiba': 'Demon Slayer',
  'demon slayer': 'Demon Slayer',
  'demons slayer': 'Demon Slayer',
  'attack on titans': 'Attack on Titan',
  'attack on titan': 'Attack on Titan',
  'shingeki no kyojin': 'Attack on Titan',
  'aot': 'Attack on Titan',
  'bocchi the rock': 'Bocchi the Rock!',
  'bocchi the rock!': 'Bocchi the Rock!',
  'chainsaw man': 'Chainsaw Man',
  'chainsawman': 'Chainsaw Man',
  'jujutsu kaisen': 'Jujutsu Kaisen',
  'sousou no frieren': 'Sousou no Frieren',
  'umamusume': 'Uma Musume',
  'uma musume': 'Uma Musume',
  'uma musume pretty derby': 'Uma Musume',
  'uma musume: pretty derby': 'Uma Musume',
  'uma musume: cinderella gray': 'Uma Musume: Cinderella Gray',
  'uma musume cinderella gray': 'Uma Musume: Cinderella Gray',
  'boku no hero academia': 'My Hero Academia',
  'my hero academia': 'My Hero Academia',
  'bnha': 'My Hero Academia',
  'my dress up darling': 'My Dress-Up Darling',
  'my dress-up darling': 'My Dress-Up Darling',
  'kobayashi-san chi no maid dragon': 'Kobayashi-san Chi no Maid Dragon',
  "miss kobayashi's dragon maid": 'Kobayashi-san Chi no Maid Dragon',
  're:zero': 'Re:Zero',
  're zero': 'Re:Zero',
  'rezero': 'Re:Zero',
  're:rero': 'Re:Zero',
  're:zero kara hajimeru isekai seikatsu': 'Re:Zero',
  'k-on': 'K-On!',
  'k-on!': 'K-On!',
  'girls und panzer': 'Girls und Panzer',
  'yofukashi no uta': 'Yofukashi no Uta',
  'call of the night': 'Yofukashi no Uta',
  'call of the night (yofukashi no uta)': 'Yofukashi no Uta',
  'blue archive': 'Blue Archive',
  'yume nikki': 'Yume Nikki',
  'yume_nikki': 'Yume Nikki',
  'arknights': 'Arknights',
  'fire force': 'Fire Force',
  'enen no shouboutai': 'Fire Force',
  'fire force (enen no shouboutai)': 'Fire Force',
  'konosuba': 'KonoSuba',
  'azur lane': 'Azur Lane',
  'monogatari': 'Monogatari',
  'monogatari series': 'Monogatari',
  'jojo': 'JoJo',
  "jojo's bizarre adventure": 'JoJo',
  'jojos bizarre adventure': 'JoJo',
  'gta vace city': 'GTA Vice City',
  'gta vice city': 'GTA Vice City',
  'gta san and': 'GTA San Andreas',
  'gta san andreas': 'GTA San Andreas',
  'dr stone': 'Dr. Stone',
  'dr. stone': 'Dr. Stone',
  'zenless zone zero': 'Zenless Zone Zero',
  'wuthering waves': 'Wuthering Waves',
  'honkai: star rail': 'Honkai: Star Rail',
  'honkai star rail': 'Honkai: Star Rail',
  'cyberpunk edgerunners': 'Cyberpunk: Edgerunners',
  'cyberpunk 2077': 'Cyberpunk 2077',
  'lycoris recoil': 'Lycoris Recoil',
  'oshi no ko': 'Oshi no Ko',
  'dandadan': 'DanDaDan',
  'spy x family': 'SPY x FAMILY',
  'gachiakuta': 'Gachiakuta',
  'bungo stray dogs': 'Bungo Stray Dogs',
  'bungou stray dogs': 'Bungo Stray Dogs',
  'hell divers 2': 'Helldivers 2',
  'helldivers 2': 'Helldivers 2',
  'helldivers': 'Helldivers',
  'vinland saga': 'Vinland Saga',
  'nichijou': 'Nichijou',
  'fate/strange fake': 'Fate/strange Fake',
  'naruto': 'Naruto',
  'one piece': 'One Piece',
  'one punch man': 'One Punch Man',
  'evangelion': 'Evangelion',
  'neon genesis evangelion': 'Evangelion',
  'akira': 'AKIRA',
  'berserk': 'Berserk',
  'made in abyss': 'Made in Abyss',
  "vivy: fluorite eye's song": "Vivy: Fluorite Eye's Song",
  'pokemon': 'Pokémon',
  'pokémon': 'Pokémon',
  'detroit becom human': 'Detroit: Become Human',
  'detroit become human': 'Detroit: Become Human',
  'sword art online': 'Sword Art Online',
  'sao': 'Sword Art Online',
  'family guy': 'Family Guy',
  'toaru majutsu no index': 'Toaru Majutsu no Index',
  'the water magician': 'The Water Magician',
  'darling in the franxx': 'DARLING in the FRANXX',
  'hunter x hunter': 'Hunter x Hunter',
  'hunter × hunter': 'Hunter x Hunter',
  'hxh': 'Hunter x Hunter',
  'daily lives of high school boys': 'Daily Lives of High School Boys',
  'dragon ball z': 'Dragon Ball Z',
  'dragon ball': 'Dragon Ball',
  'kung fu panda': 'Kung Fu Panda',
  'breaking bad': 'Breaking Bad',
  'akame ga kill': 'Akame ga Kill!',
  'akame ga kill!': 'Akame ga Kill!',
  'akami ga kill': 'Akame ga Kill!',
  'violet evergarden': 'Violet Evergarden',
  "violet evergarden's": 'Violet Evergarden',
  'violet ever grande': 'Violet Evergarden',
  'violate evergarden': 'Violet Evergarden',
  'girl frontline': "Girls' Frontline",
  "girls' frontline": "Girls' Frontline",
  'bunny girl senpai': 'Bunny Girl Senpai',
  'seishun buta yarou': 'Bunny Girl Senpai',
  'rascal does not dream of bunny girl senpai': 'Bunny Girl Senpai',
  'tongari boushi no atelier': 'Witch Hat Atelier',
  'witch hat atelier': 'Witch Hat Atelier',
  'seihantai na kimi to boku': 'You and I Are Polar Opposites',
  'you and i are polar opposites': 'You and I Are Polar Opposites',
  'shokugeki no souma': 'Food Wars!',
  'kekkai sensen': 'Blood Blockade Battlefront',
  'blood blockade battlefront (kekkai sensen)': 'Blood Blockade Battlefront',
  'kami no tou': 'Tower of God',
  'tower of god': 'Tower of God',
  'mushoku tensei: jobless reincarnation': 'Mushoku Tensei',
  'mushoku tensei': 'Mushoku Tensei',
  'solo leveling': 'Solo Leveling',
  'ore dake level up na ken': 'Solo Leveling',
  'marriagetoxin': 'Marriagetoxin',
  'hells paradise': "Hell's Paradise",
  'hell paradise': "Hell's Paradise",
  'the pet girl of sakurasou': 'Sakurasou no Pet na Kanojo',
  'kobayashi san chi no maid dragon': 'Kobayashi-san Chi no Maid Dragon',
  'kono subarashii sekai ni shukufuku wo!': 'KonoSuba',
  'kono subarashii sekai ni shukufuku wo': 'KonoSuba',
  'kono subarashii sekai ni shukufuku o!': 'KonoSuba',
  'kono subarashii sekai shukufuku wo!': 'KonoSuba',
  'koukaku kidoutai: stand alone complex': 'Ghost in the Shell: Stand Alone Complex',
  'koutetsujou no kabaneri': 'Kabaneri of the Iron Fortress',
  'kabaneri': 'Kabaneri of the Iron Fortress',
  'chainsmoker cat': 'Chainsmoker Cat',
};

const INTRO_BUMPER_TAGS = new Set([
  'Kaguya-sama: Love Is War',
  'Sakurasou no Pet na Kanojo',
]);

const JUNK_TAG_EXACT = new Set([
  'from',
  'by',
  'list',
  'name',
  'names',
  'song',
  'songs',
  'music',
  'intro',
  'outro',
  'credit',
  'credits',
  'creadit',
  'creadits',
  'source',
  'sources',
  'link',
  'links',
  'trailer',
  'reference',
  'refrence',
  'avatar',
  'thumbnail',
  'unknown',
  'spoiler',
  'anime',
  'animes',
  'game',
  'games',
  'movie',
  'movies',
  'film',
  'filme',
  'animation',
  'cartoon',
  'series',
  'show',
  'manga',
  'manhwa',
  'original',
  'character',
  'franchise',
  'artist',
  'mobile',
  'ova',
  'video',
  'wallpaper',
  'channel',
  'hbo max',
  'netflix',
  'disney+',
  'crunchyroll',
  'youtube',
  'instagram',
  'twitter',
  'tiktok',
  'bilibili',
  'in the clip',
  'not an anime(not yet)',
  'not an anime',
  'anime/game list',
  'anime list',
  'game list',
  'games list',
  'movie list',
  'movies list',
  'im unsure',
  'unsure',
  'none',
  'n/a',
  'tba',
  'mixed',
  'full amv/credit',
  'full amv',
  'no',
  '(no)',
]);

export function stripInvisibleChars(input: string): string {
  return stripInvisibleAndEntities(input);
}

export function decodeHtmlEntities(str: string): string {
  return decodeEntities(str);
}

function toDisplayCase(tag: string): string {
  const smallWords = new Set([
    'no', 'na', 'wa', 'wo', 'to', 'de', 'ni', 'ga', 'of', 'the', 'and',
    'in', 'on', 'or', 'for', 'a', 'an', 'und', 'vs', 'x', '×',
  ]);
  return tag
    .split(/\s+/)
    .map((word, idx) => {
      if (!word) return '';
      if (/^[A-Z0-9]{2,6}$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (idx > 0 && smallWords.has(lower)) return lower;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ')
    .trim();
}

export function cleanAndNormalizeTag(raw: string): string | null {
  if (!raw) return null;

  // Strip embedded URLs before cleaning so entries like "Touhou Project / https://youtu.be/..." keep the series name
  let tag = stripInvisibleAndEntities(raw)
    .replace(/https?:\/\/[^\s)>"']+/gi, '')
    .replace(/[*_`~"“”]/g, '')
    .replace(/^\.(?=-)/, '')
    .replace(/^[-:•–—/>\s]+/, '')
    .replace(/[:/\s–—-]+$/, '')
    .replace(/(?<![A-Z])\.+$/, '')
    .replace(/,\s*origin of\b.*$/i, '')
    .replace(/\s*\((?:game|anime|movie|mobile|series|ova|its a manga|not yet|unsure|probably[^)]*|idk[^)]*)\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!tag) return null;

  const lower = tag.toLowerCase();
  if (
    tag.length < 2 ||
    tag.length > 56 ||
    /bit\.ly|youtu\.be|odysee\.com|instagram\.com|twitter\.com|x\.com|bilibili\.com|\.com\b|\.jp\b/i.test(tag) ||
    tag.startsWith('@') ||
    /^\d+:\d+/.test(tag) ||
    (/^\d+(?:\s*-\s*\d+)?$/.test(tag) && tag !== '86') ||
    /^\.+$/.test(tag) ||
    /^[?:!.,…/\-*]+$/.test(tag) ||
    /^\(.*\)$/.test(tag) ||
    /^\[.*(?:unsure|think|forgot|idk).*\]$/i.test(tag) ||
    lower.startsWith('...') ||
    lower.startsWith('credit') ||
    lower.startsWith('creadit') ||
    lower.startsWith('full amv') ||
    lower.startsWith('avatar') ||
    lower.startsWith('link') ||
    lower.startsWith('source') ||
    lower.startsWith('channel') ||
    lower.startsWith('artist') ||
    lower.startsWith('edit by') ||
    lower.startsWith('character from') ||
    lower.startsWith('charcter from') ||
    lower.startsWith('not an anime') ||
    lower.startsWith('some im unsure') ||
    lower.startsWith('if you ') ||
    lower.startsWith('note:') ||
    lower.startsWith('before you comment') ||
    lower.includes('all rights') ||
    lower.includes('/credit') ||
    lower.includes('verry unsure') ||
    JUNK_TAG_EXACT.has(lower)
  ) {
    return null;
  }

  if (/^(?:from|by|artist|movie|game|anime|animation|trailer|refrence|reference|series|fan-art|wallpaper|channel|credit|credits|original)\b[:\s]*$/i.test(tag)) {
    return null;
  }

  const canonical = CANONICAL_TAG_MAP[lower];
  if (canonical) return canonical;

  const formatted = tag === lower ? toDisplayCase(tag) : tag.charAt(0).toUpperCase() + tag.slice(1);
  return CANONICAL_TAG_MAP[formatted.toLowerCase()] || formatted;
}

const splitMultiSeriesValue = (valuePart: string): string[] => {
  const cleaned = stripInvisibleAndEntities(valuePart).trim();
  if (!cleaned) return [];

  // Pipe-separated lists (GWS30, GWS31, GWS32, GWS35, GWS36, GWS39, GWS44)
  if (cleaned.includes('|')) {
    return cleaned.split('|').map((s) => s.trim()).filter(Boolean);
  }

  // Starred plus-separated lists (GWS16: "*K-PROJECT* + *K-On!* + *SSSS.GRIDMAN* + *Tari Tari*")
  if (/\*\s*\+\s*\*/.test(cleaned)) {
    return cleaned.split(/\s*\+\s*/).map((s) => s.trim()).filter(Boolean);
  }

  // Spaced slash separators when not URLs
  if (cleaned.includes(' / ') && !/https?:\/\//i.test(cleaned)) {
    return cleaned.split(' / ').map((s) => s.trim()).filter(Boolean);
  }

  return [cleaned];
};

const NUMBERED_LIST_ITEM_RE = /^\d{1,3}(?:\s*-\s*\d{1,3})?(?:\s*[.)])?\s+(.+)$/;

const isStartOfAutoNumbered = (lines: string[], idx: number): boolean => {
  const cur = stripInvisibleAndEntities(lines[idx]).trim().match(NUMBERED_LIST_ITEM_RE);
  if (!cur) return false;
  const startMatch = lines[idx].trim().match(/^(\d{1,3})/);
  const startNum = startMatch ? parseInt(startMatch[1], 10) : -1;
  if (startNum !== 0 && startNum !== 1) return false;
  for (let j = idx + 1; j < Math.min(idx + 3, lines.length); j++) {
    const next = stripInvisibleAndEntities(lines[j]).trim();
    if (!next) continue;
    const nm = next.match(/^(\d{1,3})(?:\s*-\s*\d{1,3})?(?:\s*[.)])?\s+/);
    if (!nm) return false;
    const nextNum = parseInt(nm[1], 10);
    return nextNum === startNum + 1 || nextNum === startNum + 2;
  }
  return false;
};

/**
 * Extracts ALL unique verified anime/game/media series tags from an episode body.
 * Strictly excludes creator credits, channels, originals, wallpapers, and standalone links.
 */
export function extractTagsFromContent(content: string): string[] {
  if (!content) return [];
  const primaryTags = new Map<string, string>();
  const introTags = new Map<string, string>();

  const addTag = (raw: string) => {
    const cleaned = cleanAndNormalizeTag(raw);
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (INTRO_BUMPER_TAGS.has(cleaned)) {
      if (!introTags.has(key)) introTags.set(key, cleaned);
    } else {
      if (!primaryTags.has(key)) primaryTags.set(key, cleaned);
    }
  };

  const lines = stripInvisibleAndEntities(content).split(/\r?\n/);
  let inListBlock = false;
  let blankLineCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      blankLineCount++;
      if (inListBlock && blankLineCount >= 2) {
        inListBlock = false;
      }
      continue;
    }

    blankLineCount = 0;

    // Exit list block on divider or timestamp (unless timestamp carries an inline list header like "15:52 -Anime names :")
    if (/^-{3,}$/.test(trimmed) || /^_{3,}$/.test(trimmed)) {
      inListBlock = false;
      continue;
    }

    // Check TSV table format (e.g., GWS17, GWS18: TIME \t MUSIC \t ANIME \t LINK)
    if (rawLine.includes('\t')) {
      const cols = rawLine.split('\t').map((c) => c.trim());
      if (cols.length >= 3 && /^\d{1,2}[:;]\d{2}(?::\d{2})?$/.test(cols[0]) && cols[2]) {
        inListBlock = false;
        splitMultiSeriesValue(cols[2]).forEach(addTag);
        continue;
      }
    }

    const tsMatch = trimmed.match(/^\*?(\d{1,2}:\d{2}(?::\d{2})?)\s*(.*)$/);
    if (tsMatch) {
      inListBlock = false;
      const afterTs = tsMatch[2].trim();
      if (afterTs && afterTs.includes(':')) {
        const colonIdx = afterTs.indexOf(':');
        const cls = classifyMetadataLabel(afterTs.slice(0, colonIdx));
        const val = afterTs.slice(colonIdx + 1).trim();
        if (cls.kind === 'list') {
          inListBlock = true;
          if (val) splitMultiSeriesValue(val).forEach(addTag);
        } else if (cls.kind === 'series' && val) {
          splitMultiSeriesValue(val).forEach(addTag);
        }
      }
      continue;
    }

    // Explicit "label: value" classification using the shared classifier
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx > 0 && colonIdx <= 44) {
      const candidateLabel = trimmed.slice(0, colonIdx);
      const valuePart = trimmed.slice(colonIdx + 1).trim();
      const classified = classifyMetadataLabel(candidateLabel);

      if (classified.kind === 'list') {
        inListBlock = true;
        if (valuePart) {
          if (valuePart.includes('|') || /\*\s*\+\s*\*/.test(valuePart)) {
            splitMultiSeriesValue(valuePart).forEach(addTag);
            inListBlock = false;
          } else {
            const cleanedVal = valuePart
              .replace(/^(?:\*+\s*-\s*|-\s*\*+\s*|[-•–—]\s*)/, '')
              .replace(/^\d{1,3}(?:\s*-\s*\d{1,3})?(?:\s*[.)])?\s+/, '')
              .trim();
            addTag(cleanedVal);
          }
        }
        continue;
      }

      if (classified.kind === 'series') {
        inListBlock = false;
        if (!valuePart) {
          // Empty "-Anime:" introduces a list block right below
          inListBlock = true;
          continue;
        }
        // Only take series values that aren't pure credit URLs
        if (!/^https?:\/\/\S+$/i.test(valuePart)) {
          splitMultiSeriesValue(valuePart).forEach(addTag);
        }
        continue;
      }

      if (classified.kind === 'credit' || classified.kind === 'song') {
        // Explicitly exclude all credit, creator, link, source, channel, artist, wallpaper, and song lines from Featured Series!
        inListBlock = false;
        continue;
      }
    }

    // Handle missing-colon typo like "-Anime *Lycoris Recoil*"
    const missingColonMatch = trimmed.match(/^[-*]\s*(anime|game|movie)\s+\*(.+)\*\s*$/i);
    if (missingColonMatch) {
      inListBlock = false;
      splitMultiSeriesValue(missingColonMatch[2]).forEach(addTag);
      continue;
    }

    // Note lines terminate list mode
    if (/^note\s*:/i.test(trimmed.replace(/^[-*•\s]+/, ''))) {
      inListBlock = false;
      continue;
    }

    // Inside a recognized series list block OR sequential numbered list
    const numMatch = trimmed.match(NUMBERED_LIST_ITEM_RE);
    if (inListBlock || (numMatch && isStartOfAutoNumbered(lines, i))) {
      if (numMatch && !inListBlock) inListBlock = true;
      const itemBody = (numMatch ? numMatch[1] : trimmed)
        .replace(/^\.(?=-)/, '')
        .replace(/^(?:\*+\s*-\s*|-\s*\*+\s*|[-•–—]\s*)/, '')
        .trim();
      if (itemBody && !/^(?:if |before |pin|📌|note)/i.test(itemBody)) {
        addTag(itemBody);
        continue;
      }
      inListBlock = false;
    }
  }

  // Unique episode-first series first, recurring intro bumpers at the end — NO 10-tag cutoff!
  return [...primaryTags.values(), ...introTags.values()];
}

function truncateAtWordBoundary(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,:;.\-–—]+$/, '').trim()}…`;
}

function cleanTrackSnippet(track: string): string {
  return track
    .replace(/\s*\([^)]{10,}\)/g, '')
    .replace(/\s*\[[^\]]{8,}\]/g, '')
    .replace(/\s*-by\s+/gi, ' - ')
    .replace(/\s*[-–—:]+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function fitWholeWords(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[,:;.\-–—&]+$/, '').trim();
}

export function buildEpisodeSummary(params: {
  title: string;
  trackCount: number;
  previewTracks: string[];
  tags: string[];
}): string {
  const { title, trackCount, previewTracks, tags } = params;
  const maxLen = 156;

  const cleanTracks = previewTracks
    .map(cleanTrackSnippet)
    .filter((t) => t.length >= 3);

  const featuredTags = tags.filter((t) => !INTRO_BUMPER_TAGS.has(t));
  const displayTags = featuredTags.length > 0 ? featuredTags : tags;

  const base =
    trackCount > 0
      ? `${title} tracklist with ${trackCount} tracks`
      : `${title} soundtrack tracklist & timestamps`;

  let trackClause = '';
  if (cleanTracks.length >= 2 && cleanTracks[0].length <= 36 && cleanTracks[1].length <= 36) {
    const candidate = `${base} featuring ${cleanTracks[0]} & ${cleanTracks[1]}.`;
    if (candidate.length <= 125) {
      trackClause = candidate;
    }
  }
  if (!trackClause && cleanTracks.length >= 1) {
    const pickedTrack =
      cleanTracks.find((t) => t.length <= 54) ||
      (cleanTracks[0].length <= 68 ? cleanTracks[0] : '');
    if (pickedTrack) {
      const candidate = `${base} featuring ${pickedTrack}.`;
      if (candidate.length <= 138) {
        trackClause = candidate;
      }
    }
  }
  if (!trackClause) {
    trackClause = `${base}.`;
  }

  if (displayTags.length > 0) {
    let chosenTags: string[] = [];
    for (const tag of displayTags.slice(0, 4)) {
      const nextTags = [...chosenTags, tag];
      const withSources = `${trackClause} Sources: ${nextTags.join(', ')}.`;
      if (withSources.length <= maxLen) {
        chosenTags = nextTags;
      } else {
        break;
      }
    }
    if (chosenTags.length > 0) {
      return `${trackClause} Sources: ${chosenTags.join(', ')}.`;
    }
    const singleShort = `${base}. Sources: ${displayTags.slice(0, 3).join(', ')}.`;
    if (singleShort.length <= maxLen) {
      return singleShort;
    }
  }

  const fallbackWithBrand = `${trackClause} Full timestamps on Viking Algeria.`;
  if (fallbackWithBrand.length <= maxLen) {
    return fallbackWithBrand;
  }

  return trackClause.length <= maxLen ? trackClause : `${fitWholeWords(trackClause, maxLen - 1)}.`;
}

export function parseEpisodeBody(
  body: string,
  data: Record<string, any>,
  title: string
): {
  trackCount: number;
  previewTracks: string[];
  tags: string[];
  excerpt: string;
} {
  const cleanedBody = stripInvisibleAndEntities(body || '');
  const rawLines = cleanedBody
    .replace(/<[^>]*>/g, '\n')
    .split(/\r?\n/)
    .map((line) => decodeEntities(line.replace(/[#*`_~]/g, '').trim()))
    .filter(Boolean);

  const timestampLines = rawLines.filter((line) => /^\d{1,2}:\d{2}(?::\d{2})?\b/.test(line));
  const trackCount = timestampLines.length;

  const previewTracks: string[] = [];
  for (const line of timestampLines) {
    let candidate = line;
    if (line.includes('\t')) {
      const cols = line.split('\t').map((c) => c.trim());
      candidate = cols[1] || '';
    } else {
      candidate = line.replace(/^\d{1,2}:\d{2}(?::\d{2})?\s*[-:]?\s*/, '');
    }

    const cleaned = candidate
      .replace(/^intro song\s*:\s*/i, '')
      .replace(/\s*-by\s+/gi, ' - ')
      .replace(/\s*[-–—:]+\s*$/, '')
      .trim();

    if (
      cleaned.length >= 4 &&
      cleaned.length <= 90 &&
      !/^\.+$/.test(cleaned) &&
      !/^https?:\/\//i.test(cleaned) &&
      !cleaned.toLowerCase().includes('never go away') &&
      !cleaned.toLowerCase().startsWith('outro song') &&
      !cleaned.toLowerCase().startsWith('anime') &&
      !cleaned.toLowerCase().startsWith('game') &&
      !previewTracks.includes(cleaned)
    ) {
      previewTracks.push(cleaned);
      if (previewTracks.length >= 3) break;
    }
  }

  const rawFrontmatterTags: string[] =
    data.tags && Array.isArray(data.tags) && data.tags.length > 0
      ? (data.tags
          .map((t: any) => cleanAndNormalizeTag(String(t)))
          .filter(Boolean) as string[])
      : [];

  // Keep ALL unique verified series tags (no 10-tag cutoff), case-insensitively deduplicated
  const dedupeTagsCaseInsensitive = (list: string[]): string[] => {
    const map = new Map<string, string>();
    for (const item of list) {
      const k = item.toLowerCase();
      if (!map.has(k)) map.set(k, item);
    }
    return Array.from(map.values());
  };

  const tags =
    rawFrontmatterTags.length > 0
      ? dedupeTagsCaseInsensitive(rawFrontmatterTags)
      : extractTagsFromContent(body);

  const excerpt =
    typeof data.excerpt === 'string' && data.excerpt.trim()
      ? truncateAtWordBoundary(data.excerpt.trim(), 160)
      : buildEpisodeSummary({ title, trackCount, previewTracks, tags });

  return {
    trackCount,
    previewTracks,
    tags,
    excerpt,
  };
}
