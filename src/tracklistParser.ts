import {
  classifyMetadataLabel,
  extractLinksAndCleanText,
  parseHardenedUrl,
  stripInvisibleAndEntities,
  type HardenedLink,
} from '../shared/metadata';

export type TracklistBlock =
  | { type: 'divider' }
  | { type: 'code'; code: string; language?: string }
  | {
      type: 'timestamp';
      timestamp: string;
      text: string;
      links?: HardenedLink[];
      secondaryLabel?: string;
      isPlaceholder?: boolean;
    }
  | { type: 'listHeader'; label: string }
  | {
      type: 'listItem';
      badge?: string;
      text: string;
      links?: HardenedLink[];
      isPlaceholder?: boolean;
    }
  | { type: 'pipeList'; label?: string; items: string[] }
  | {
      type: 'labeled';
      kind: 'series' | 'credit' | 'song';
      label: string;
      value: string;
      links?: HardenedLink[];
      isPlaceholder?: boolean;
    }
  | { type: 'video'; link: HardenedLink }
  | { type: 'image'; alt: string; src: string }
  | { type: 'note'; text: string; links?: HardenedLink[] };

const stripInvisible = (s: string): string => stripInvisibleAndEntities(s);

const isPlaceholderText = (text: string): boolean => {
  const cleaned = text.replace(/[*_\s.…\-–—•]+/g, '').trim().toLowerCase();
  if (!cleaned) return true;
  if (cleaned === '(no)' || cleaned === 'no' || cleaned === '????' || /^\?+$/.test(cleaned)) {
    return true;
  }
  return false;
};

/**
 * Strips leading bullet / asterisk-dash markers and unmatched wrapping markdown italics
 * while preserving legitimate interior punctuation (like "Re:Zero" or "WAR*HALL").
 */
export const stripListMarkersAndFormatting = (raw: string): string => {
  let text = stripInvisible(raw).trim();
  if (!text) return '';

  // Remove leading stray dot-dash like ".-Rascal"
  text = text.replace(/^\.(?=-)/, '');

  // Avoid stripping "*** (no)" placeholder stars down to nothing prematurely
  const isRedacted = /^\*{2,}\s*\(no\)\s*$/i.test(text) || /^-\s*\*{2,}\s*\(no\)\s*$/i.test(text);
  if (isRedacted) {
    return text.replace(/^[-•–—]\s*/, '').trim();
  }

  let prev = '';
  while (text !== prev) {
    prev = text;
    text = text.replace(/^(?:\*+\s*-\s*|-\s*\*+\s*|[-•–—]\s*|\*(?!\*)\s*)/, '').trim();
  }

  // Strip symmetric wrapping *text* or _text_
  if (text.length >= 2 && text.startsWith('*') && text.endsWith('*') && !text.startsWith('**')) {
    text = text.slice(1, -1).trim();
  } else {
    // Strip unmatched single leading or trailing asterisk left over from spanning italic blocks
    const starCount = (text.match(/\*/g) || []).length;
    if (starCount === 1) {
      if (text.startsWith('*')) text = text.slice(1).trim();
      else if (text.endsWith('*')) text = text.slice(0, -1).trim();
    }
  }

  // Normalize internal runs of spaces
  return text.replace(/\s+/g, ' ').trim();
};

// Matches: "1 Rezero", "2. Chainsaw man", "3) Umamusume", "11-12 oshi no ko"
const NUMBERED_ITEM_RE = /^(\d{1,3}(?:\s*-\s*\d{1,3})?)(?:\s*[.)])?\s+(.+)$/;

const parseNumberRangeStart = (badge: string): number => {
  const m = badge.match(/^(\d{1,3})/);
  return m ? parseInt(m[1], 10) : -1;
};

const parseNumberRangeEnd = (badge: string): number => {
  const m = badge.match(/(\d{1,3})\s*$/);
  return m ? parseInt(m[1], 10) : -1;
};

const hasLeadingBulletMarker = (raw: string): boolean => {
  const trimmed = raw.trim();
  return /^(?:\*+\s*-|-\s*\*+|\.-|[-•–—])/.test(trimmed);
};

/**
 * Checks whether a line at `idx` looks like the start of a numbered list even without
 * an explicit "Anime List:" header (e.g., "1 Kung Fu Panda\n2 Tangled\n3 Madagascar").
 */
const startsAutoNumberedSequence = (lines: string[], idx: number): boolean => {
  const curMatch = stripInvisible(lines[idx]).trim().match(NUMBERED_ITEM_RE);
  if (!curMatch) return false;
  const startNum = parseNumberRangeStart(curMatch[1]);
  if (startNum !== 0 && startNum !== 1) return false;

  const endNum = parseNumberRangeEnd(curMatch[1]);
  for (let j = idx + 1; j < Math.min(idx + 3, lines.length); j++) {
    const nextTrimmed = stripInvisible(lines[j]).trim();
    if (!nextTrimmed) continue;
    const nextMatch = nextTrimmed.match(NUMBERED_ITEM_RE);
    if (!nextMatch) return false;
    const nextStart = parseNumberRangeStart(nextMatch[1]);
    return nextStart === endNum + 1 || nextStart === endNum + 2;
  }
  return false;
};

const parsePipeItems = (value: string): string[] => {
  return value
    .split('|')
    .map((part) => stripListMarkersAndFormatting(part))
    .filter((part) => part.length > 0 && !isPlaceholderText(part));
};

const splitLabelCandidate = (trimmed: string): { rawLabel: string; rawValue: string } | null => {
  const direct = trimmed.match(/^([^*:]{1,42}?)\s*:\s*(.*)$/);
  if (direct) {
    return { rawLabel: direct[1].trim(), rawValue: direct[2].trim() };
  }
  if (/^[-*•]/.test(trimmed)) {
    const stripped = trimmed.replace(/^[-*•]+\s*/, '').match(/^([^:]{1,42}?)\s*:\s*(.*)$/);
    if (stripped) {
      return { rawLabel: stripped[1].trim(), rawValue: stripped[2].trim() };
    }
  }
  return null;
};

export function parseTracklistBlocks(content: string): TracklistBlock[] {
  if (!content) return [];

  const blocks: TracklistBlock[] = [];
  const rawLines = content.split(/\r?\n/);

  let inCodeBlock = false;
  let codeLanguage = '';
  let codeLines: string[] = [];

  let inListBlock = false;
  let lastListNum = -1;
  let blankLineCount = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i];
    const decodedLine = stripInvisible(rawLine);
    const trimmed = decodedLine.trim();

    // Handle fenced code blocks
    if (trimmed.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLanguage = trimmed.slice(3).trim();
        codeLines = [];
      } else {
        blocks.push({
          type: 'code',
          language: codeLanguage || undefined,
          code: codeLines.join('\n'),
        });
        inCodeBlock = false;
        codeLanguage = '';
        codeLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    // Handle blank lines (allow single blank line inside lists like GWS119 & GWS102)
    if (!trimmed) {
      blankLineCount++;
      if (inListBlock && blankLineCount >= 2) {
        inListBlock = false;
        lastListNum = -1;
      }
      continue;
    }

    blankLineCount = 0;

    // Horizontal divider (e.g. "----" or "---")
    if (/^-{3,}$/.test(trimmed) || /^_{3,}$/.test(trimmed)) {
      inListBlock = false;
      lastListNum = -1;
      blocks.push({ type: 'divider' });
      continue;
    }

    // Markdown image: ![alt](src)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      inListBlock = false;
      lastListNum = -1;
      blocks.push({ type: 'image', alt: imgMatch[1].trim(), src: imgMatch[2].trim() });
      continue;
    }

    // Standalone note marker like [THUMBNAIL]
    if (/^\[THUMBNAIL\]$/i.test(trimmed)) {
      continue;
    }

    // Tab-separated rows (e.g., GWS17: "0:00\tSong\tAnime\thttps://...")
    if (decodedLine.includes('\t')) {
      const cols = decodedLine
        .split('\t')
        .map((c) => c.trim())
        .filter(Boolean);
      if (cols.length >= 2 && /^\d{1,2}[:;]\d{2}(?::\d{2})?$/.test(cols[0])) {
        inListBlock = false;
        lastListNum = -1;
        const ts = cols[0].replace(';', ':');
        const song = stripListMarkersAndFormatting(cols[1]);
        let secondaryLabel: string | undefined;
        const links: HardenedLink[] = [];

        for (let c = 2; c < cols.length; c++) {
          if (/^https?:\/\//i.test(cols[c])) {
            const parsedLink = parseHardenedUrl(cols[c]);
            if (parsedLink && !links.some((l) => l.href === parsedLink.href)) {
              links.push(parsedLink);
            }
          } else {
            const extracted = extractLinksAndCleanText(cols[c]);
            for (const link of extracted.links) {
              if (!links.some((l) => l.href === link.href)) {
                links.push(link);
              }
            }
            const cleanCol = stripListMarkersAndFormatting(extracted.text);
            if (cleanCol && !secondaryLabel) {
              secondaryLabel = cleanCol;
            }
          }
        }

        blocks.push({
          type: 'timestamp',
          timestamp: ts,
          text: song,
          secondaryLabel,
          links: links.length > 0 ? links : undefined,
          isPlaceholder: isPlaceholderText(song),
        });
        continue;
      }
    }

    // Check timestamp prefix (also allow stray leading "*" like "*16:03 ...")
    const tsMatch = trimmed.match(/^\*?(\d{1,2}:\d{2}(?::\d{2})?)\s*(.*)$/);
    if (tsMatch) {
      inListBlock = false;
      lastListNum = -1;
      const timestamp = tsMatch[1];
      const restRaw = tsMatch[2].trim();

      // Special case: "15:52 -Anime names :" (timestamp + list header on same line)
      if (restRaw && restRaw.includes(':')) {
        const colonIdx = restRaw.indexOf(':');
        const possibleLabel = restRaw.slice(0, colonIdx);
        const afterColon = restRaw.slice(colonIdx + 1).trim();
        const classifiedInline = classifyMetadataLabel(possibleLabel);
        if (classifiedInline.kind === 'list' && !afterColon) {
          blocks.push({ type: 'timestamp', timestamp, text: '' });
          blocks.push({ type: 'listHeader', label: classifiedInline.displayLabel });
          inListBlock = true;
          lastListNum = -1;
          continue;
        }
      }

      const { text: restNoUrl, links } = extractLinksAndCleanText(restRaw);
      const cleanRest = stripListMarkersAndFormatting(restNoUrl);
      blocks.push({
        type: 'timestamp',
        timestamp,
        text: cleanRest,
        links: links.length > 0 ? links : undefined,
        isPlaceholder: cleanRest ? isPlaceholderText(cleanRest) : false,
      });
      continue;
    }

    // Standalone URL line
    if (/^https?:\/\/\S+$/i.test(trimmed)) {
      const hardened = parseHardenedUrl(trimmed);
      if (hardened) {
        if (hardened.isVideoEmbed) {
          blocks.push({ type: 'video', link: hardened });
        } else {
          blocks.push({ type: 'note', text: '', links: [hardened] });
        }
      } else {
        blocks.push({ type: 'note', text: trimmed });
      }
      inListBlock = false;
      lastListNum = -1;
      continue;
    }

    // Note lines like "note: if you name ones with..." exit list mode
    if (/^note\s*:/i.test(stripListMarkersAndFormatting(trimmed))) {
      inListBlock = false;
      lastListNum = -1;
      const { text: noteNoUrl, links } = extractLinksAndCleanText(trimmed);
      blocks.push({
        type: 'note',
        text: stripListMarkersAndFormatting(noteNoUrl),
        links: links.length > 0 ? links : undefined,
      });
      continue;
    }

    // Check explicit labeled lines using shared strict allowlist classifier
    const candidate = splitLabelCandidate(trimmed);
    if (candidate) {
      const { rawLabel, rawValue } = candidate;
      const classified = classifyMetadataLabel(rawLabel);

      if (classified.kind === 'list') {
        inListBlock = true;
        lastListNum = -1;
        blocks.push({ type: 'listHeader', label: classified.displayLabel });

        if (rawValue) {
          if (rawValue.includes('|')) {
            const items = parsePipeItems(rawValue);
            if (items.length > 0) {
              blocks.push({ type: 'pipeList', items });
              inListBlock = false;
            }
          } else {
            const { text: valTextRaw, links } = extractLinksAndCleanText(rawValue);
            const cleanedVal = stripListMarkersAndFormatting(valTextRaw);
            if (cleanedVal && !isPlaceholderText(cleanedVal)) {
              const numMatch = cleanedVal.match(NUMBERED_ITEM_RE);
              if (
                numMatch &&
                (parseNumberRangeStart(numMatch[1]) === 0 || parseNumberRangeStart(numMatch[1]) === 1)
              ) {
                lastListNum = parseNumberRangeEnd(numMatch[1]);
                blocks.push({
                  type: 'listItem',
                  badge: numMatch[1].replace(/\s+/g, ''),
                  text: stripListMarkersAndFormatting(numMatch[2]),
                  links: links.length > 0 ? links : undefined,
                });
              } else {
                blocks.push({
                  type: 'listItem',
                  text: cleanedVal,
                  links: links.length > 0 ? links : undefined,
                });
              }
            } else if (cleanedVal || links.length > 0) {
              blocks.push({
                type: 'listItem',
                text: cleanedVal,
                links: links.length > 0 ? links : undefined,
                isPlaceholder: links.length === 0 && (!cleanedVal || isPlaceholderText(cleanedVal)),
              });
            }
          }
        }
        continue;
      }

      if (classified.kind === 'series' || classified.kind === 'credit' || classified.kind === 'song') {
        inListBlock = false;
        lastListNum = -1;

        if (!rawValue) {
          // Empty value after "-Anime:", "-Credits:", etc. indicates a list follows underneath
          blocks.push({ type: 'listHeader', label: classified.displayLabel });
          inListBlock = true;
          continue;
        }

        if (classified.kind === 'series' && rawValue.includes('|')) {
          const items = parsePipeItems(rawValue);
          if (items.length > 0) {
            blocks.push({ type: 'pipeList', label: classified.displayLabel, items });
            continue;
          }
        }

        const { text: valNoUrl, links } = extractLinksAndCleanText(rawValue);
        const cleanVal = stripListMarkersAndFormatting(valNoUrl);

        blocks.push({
          type: 'labeled',
          kind: classified.kind,
          label: classified.displayLabel,
          value: cleanVal,
          links: links.length > 0 ? links : undefined,
          isPlaceholder: links.length === 0 && (!cleanVal || isPlaceholderText(cleanVal)),
        });
        continue;
      }
    }

    // Handle "-Anime *Lycoris Recoil*" (missing colon typo found in GWS120)
    const missingColonAnime = trimmed.match(/^[-*]\s*(anime|game|movie)\s+\*(.+)\*\s*$/i);
    if (missingColonAnime) {
      inListBlock = false;
      lastListNum = -1;
      const classifiedTypo = classifyMetadataLabel(missingColonAnime[1]);
      blocks.push({
        type: 'labeled',
        kind: 'series',
        label:
          classifiedTypo.displayLabel ||
          `${missingColonAnime[1].charAt(0).toUpperCase()}${missingColonAnime[1].slice(1).toLowerCase()}:`,
        value: stripListMarkersAndFormatting(missingColonAnime[2]),
      });
      continue;
    }

    // Handle numbered list items inside an active list block OR starting a sequential numbered list
    const numMatch = trimmed.match(NUMBERED_ITEM_RE);
    if (numMatch) {
      const badge = numMatch[1].replace(/\s+/g, '');
      const itemStart = parseNumberRangeStart(badge);
      const itemEnd = parseNumberRangeEnd(badge);
      const shouldTreatAsNumberedItem =
        inListBlock ||
        (lastListNum >= 0 && itemStart >= lastListNum && itemStart <= lastListNum + 3) ||
        startsAutoNumberedSequence(rawLines, i);

      if (shouldTreatAsNumberedItem) {
        inListBlock = true;
        lastListNum = itemEnd >= 0 ? itemEnd : lastListNum;
        const { text: itemNoUrl, links } = extractLinksAndCleanText(numMatch[2]);
        const cleanItem = stripListMarkersAndFormatting(itemNoUrl);
        blocks.push({
          type: 'listItem',
          badge,
          text: cleanItem,
          links: links.length > 0 ? links : undefined,
          isPlaceholder: links.length === 0 && isPlaceholderText(cleanItem),
        });
        continue;
      }
    }

    // Handle bulleted / dashed / "*-" items (including no-space "-Oshi no Ko")
    if (hasLeadingBulletMarker(trimmed)) {
      const { text: itemNoUrl, links } = extractLinksAndCleanText(trimmed);
      const cleanItem = stripListMarkersAndFormatting(itemNoUrl);
      if (cleanItem || links.length > 0) {
        blocks.push({
          type: 'listItem',
          text: cleanItem,
          links: links.length > 0 ? links : undefined,
          isPlaceholder: links.length === 0 && (!cleanItem || isPlaceholderText(cleanItem)),
        });
        continue;
      }
    }

    // Plain line inside an active list block (e.g., list item without dash)
    if (inListBlock) {
      const { text: itemNoUrl, links } = extractLinksAndCleanText(trimmed);
      const cleanItem = stripListMarkersAndFormatting(itemNoUrl);
      if ((cleanItem || links.length > 0) && !/^(if |before |pin|📌)/i.test(cleanItem)) {
        blocks.push({
          type: 'listItem',
          text: cleanItem,
          links: links.length > 0 ? links : undefined,
          isPlaceholder: links.length === 0 && isPlaceholderText(cleanItem),
        });
        continue;
      }
      inListBlock = false;
      lastListNum = -1;
    }

    // If the immediately preceding block was an empty timestamp (e.g. "5:17\nNever Let Go..."),
    // attach this song line right to the timestamp so it renders cleanly on one row
    const lastBlock = blocks[blocks.length - 1];
    if (
      lastBlock &&
      lastBlock.type === 'timestamp' &&
      !lastBlock.text &&
      (!lastBlock.links || lastBlock.links.length === 0)
    ) {
      const { text: lineNoUrl, links } = extractLinksAndCleanText(trimmed);
      const cleanText = stripListMarkersAndFormatting(lineNoUrl);
      if (
        (cleanText || links.length > 0) &&
        !isPlaceholderText(cleanText) &&
        !/^(📌|before you comment|if i messed|if you can't copy)/i.test(cleanText)
      ) {
        lastBlock.text = cleanText;
        lastBlock.links = links.length > 0 ? links : undefined;
        lastBlock.isPlaceholder = false;
        continue;
      }
    }

    // Default plain note/paragraph line (clean stray URLs out of copyable text)
    const { text: noteNoUrl, links } = extractLinksAndCleanText(trimmed);
    const cleanNote = stripInvisible(noteNoUrl)
      .replace(/^\*([^*]+)\*$/, '$1')
      .trim();
    if (cleanNote || links.length > 0) {
      blocks.push({
        type: 'note',
        text: cleanNote,
        links: links.length > 0 ? links : undefined,
      });
    }
  }

  return blocks;
}
