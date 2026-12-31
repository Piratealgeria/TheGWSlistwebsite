import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { ClickToCopy } from './ClickToCopy';
import { copyToClipboard, isSafeHref, isSafeImageSrc } from '../utils';
import { parseTracklistBlocks, type TracklistBlock } from '../tracklistParser';
import type { HardenedLink } from '../../shared/metadata';
import swissPosterFallback from '../assets/images/viking_og_cover_1795291226398.jpg';

const extractVideoKey = (url?: string | null): string | null => {
  if (!url) return null;
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![ \w-])/
  );
  if (ytMatch) return `yt:${ytMatch[1]}`;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.toLowerCase().includes('odysee.com')) {
      return `odysee:${url
        .split('?')[0]
        .replace(/https?:\/\/(?:www\.)?odysee\.com\/(?:\$\/embed\/)?/i, '')
        .toLowerCase()}`;
    }
  } catch {
    return null;
  }
  return null;
};

const isVideoLink = (url?: string): boolean => {
  if (!url || !isSafeHref(url)) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host === 'odysee.com' ||
      host.endsWith('.odysee.com')
    );
  } catch {
    return false;
  }
};

export const CodeBlock = ({ children, className }: { children: React.ReactNode; className?: string }) => {
  const [copied, setCopied] = useState(false);

  const getText = (node: React.ReactNode): string => {
    if (typeof node === 'string') return node;
    if (typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(getText).join('');
    if (React.isValidElement(node) && (node.props as { children?: React.ReactNode })?.children) {
      return getText((node.props as { children?: React.ReactNode }).children);
    }
    return '';
  };

  const textContent = getText(children).trim();

  const handleCopy = async () => {
    const success = await copyToClipboard(textContent);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="relative group my-8 border border-[var(--border-strong)] bg-[var(--bg-surface)]">
      <div className="h-10 flex items-center justify-between px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
        <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
          Notes Snippet
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="text-[var(--accent)] font-semibold">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-5 overflow-x-auto text-sm font-mono text-[var(--text-primary)] leading-relaxed">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
};

export const VideoEmbed = ({ url }: { url: string }) => {
  if (!url || typeof url !== 'string') return null;

  const cleanUrl = url.trim();
  if (!isSafeHref(cleanUrl) || (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://'))) {
    return null;
  }

  let parsedHost = '';
  try {
    parsedHost = new URL(cleanUrl).hostname.toLowerCase();
  } catch {
    return null;
  }

  const isYoutube =
    parsedHost === 'youtube.com' ||
    parsedHost.endsWith('.youtube.com') ||
    parsedHost === 'youtu.be';
  const isOdysee = parsedHost === 'odysee.com' || parsedHost.endsWith('.odysee.com');

  let embedUrl = '';
  if (isYoutube) {
    const ytMatch = cleanUrl.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![ \w-])/
    );
    if (ytMatch && ytMatch[1]) {
      embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}`;

      const timeMatch = cleanUrl.match(/[?&](?:t|start)=([0-9hms]+)/i);
      if (timeMatch) {
        const rawTime = timeMatch[1];
        if (/^\d+$/.test(rawTime)) {
          const sec = parseInt(rawTime, 10);
          if (sec > 0) embedUrl += `?start=${sec}`;
        } else {
          const hours = (rawTime.match(/(\d+)h/i) || [])[1];
          const minutes = (rawTime.match(/(\d+)m/i) || [])[1];
          const seconds = (rawTime.match(/(\d+)s/i) || [])[1];
          let total = 0;
          if (hours) total += parseInt(hours, 10) * 3600;
          if (minutes) total += parseInt(minutes, 10) * 60;
          if (seconds) total += parseInt(seconds, 10);
          if (total > 0) embedUrl += `?start=${total}`;
        }
      }
    }
  } else if (isOdysee) {
    if (cleanUrl.includes('odysee.com/$/embed/')) {
      embedUrl = cleanUrl;
    } else {
      embedUrl = cleanUrl.replace(
        /https?:\/\/(?:www\.)?odysee\.com\//i,
        'https://odysee.com/$/embed/'
      );
    }
  }

  if (!embedUrl || !isSafeHref(embedUrl)) {
    return (
      <a
        href={cleanUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[var(--accent)] hover:underline underline-offset-4 font-semibold break-all inline-flex items-center gap-1"
      >
        <span>{cleanUrl}</span>
        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
      </a>
    );
  }

  return (
    <div className="relative aspect-video w-full bg-black border border-[var(--border-strong)] overflow-hidden my-8 shadow-[6px_6px_0px_var(--shadow-brutal)]">
      <iframe
        src={embedUrl}
        className="absolute inset-0 w-full h-full"
        allowFullScreen
        loading="lazy"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        title="Video player"
      />
    </div>
  );
};

const HardenedLinkChip = ({ link }: { link: HardenedLink }) => {
  if (!link || !isSafeHref(link.href)) return null;
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      title={`Open ${link.label} in a new tab`}
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[var(--accent)] hover:text-[var(--text-primary)] font-mono text-[11px] tracking-wide transition-colors whitespace-nowrap max-w-full"
    >
      <span className="font-semibold truncate">{link.label}</span>
      <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
    </a>
  );
};

const HardenedLinkList = ({ links }: { links?: HardenedLink[] }) => {
  if (!links || links.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {links.map((link) => (
        <HardenedLinkChip key={link.href} link={link} />
      ))}
    </span>
  );
};

interface TracklistViewProps {
  content: string;
  mainVideoUrl?: string | null;
  postTitle: string;
}

export const TracklistView = ({ content, mainVideoUrl, postTitle }: TracklistViewProps) => {
  const blocks = useMemo(() => parseTracklistBlocks(content), [content]);
  const mainVideoKey = useMemo(() => extractVideoKey(mainVideoUrl), [mainVideoUrl]);

  // Group consecutive listItem blocks into clean semantic lists
  const groupedBlocks = useMemo(() => {
    const groups: Array<
      | { kind: 'single'; block: TracklistBlock; key: number }
      | { kind: 'list'; items: Array<Extract<TracklistBlock, { type: 'listItem' }>>; key: number }
    > = [];

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (block.type === 'listItem') {
        const last = groups[groups.length - 1];
        if (last && last.kind === 'list') {
          last.items.push(block);
        } else {
          groups.push({ kind: 'list', items: [block], key: i });
        }
      } else {
        groups.push({ kind: 'single', block, key: i });
      }
    }

    return groups;
  }, [blocks]);

  return (
    <div className="space-y-2 break-words">
      {groupedBlocks.map((group) => {
        if (group.kind === 'list') {
          const hasAnyBadge = group.items.some((item) => Boolean(item.badge));
          return (
            <ul
              key={group.key}
              className="my-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 divide-y divide-[var(--border-hairline)]"
            >
              {group.items.map((item, idx) => (
                <li
                  key={`${group.key}-${idx}`}
                  className="py-2.5 px-4 hover:bg-[var(--bg-surface)] transition-colors flex items-baseline gap-3 text-sm md:text-base list-none"
                >
                  {hasAnyBadge && (
                    <span
                      aria-hidden="true"
                      className="font-mono text-xs tabular-nums text-[var(--text-muted)] min-w-[2.25rem] text-right shrink-0 select-none"
                    >
                      {item.badge || ''}
                    </span>
                  )}
                  <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    {item.text ? (
                      item.isPlaceholder ? (
                        <span className="text-[var(--text-muted)] font-mono text-sm italic">
                          {item.text}
                        </span>
                      ) : (
                        <ClickToCopy text={item.text} className="text-[var(--text-primary)]">
                          {item.text}
                        </ClickToCopy>
                      )
                    ) : null}
                    <HardenedLinkList links={item.links} />
                  </div>
                </li>
              ))}
            </ul>
          );
        }

        const { block, key } = group;

        switch (block.type) {
          case 'divider':
            return (
              <hr key={key} className="my-8 border-t border-[var(--border-strong)]" />
            );

          case 'code':
            return (
              <CodeBlock key={key} className={block.language ? `language-${block.language}` : undefined}>
                {block.code}
              </CodeBlock>
            );

          case 'timestamp':
            return (
              <div
                key={key}
                className="mt-5 pt-3.5 pb-2 px-3 -mx-3 border-t border-[var(--border-hairline)] hover:bg-[var(--bg-surface)]/70 transition-colors flex items-baseline gap-4"
              >
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--accent)] shrink-0 select-none min-w-[3.25rem]">
                  {block.timestamp}
                </span>
                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-base md:text-lg text-[var(--text-primary)]">
                  {block.text ? (
                    block.isPlaceholder ? (
                      <span className="text-[var(--text-muted)] font-mono text-sm italic">
                        {block.text}
                      </span>
                    ) : (
                      <ClickToCopy text={block.text} className="font-medium">
                        {block.text}
                      </ClickToCopy>
                    )
                  ) : (
                    <span className="text-[var(--text-muted)] text-xs font-mono uppercase tracking-wider">
                      Track Cue
                    </span>
                  )}
                  {block.secondaryLabel && (
                    <ClickToCopy
                      inline
                      text={block.secondaryLabel}
                      className="text-xs md:text-sm px-2 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                    >
                      {block.secondaryLabel}
                    </ClickToCopy>
                  )}
                  <HardenedLinkList links={block.links} />
                </div>
              </div>
            );

          case 'listHeader':
            return (
              <div
                key={key}
                className="pt-3 pb-1 px-1 flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-[var(--accent)] select-none"
              >
                <span>{block.label}</span>
              </div>
            );

          case 'pipeList':
            return (
              <div key={key} className="py-2 px-1 space-y-2">
                {block.label && (
                  <div className="text-xs font-mono font-bold uppercase tracking-widest text-[var(--accent)] select-none">
                    {block.label}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {block.items.map((item, idx) => (
                    <ClickToCopy
                      key={`${key}-pipe-${idx}`}
                      inline
                      text={item}
                      className="px-3 py-1.5 text-sm border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[var(--text-primary)] transition-colors"
                    >
                      {item}
                    </ClickToCopy>
                  ))}
                </div>
              </div>
            );

          case 'labeled': {
            const isCredit = block.kind === 'credit';
            return (
              <div
                key={key}
                className={
                  isCredit
                    ? 'py-1.5 px-3 -mx-3 hover:bg-[var(--bg-surface)]/60 transition-colors flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm border-l-2 border-[var(--border-hairline)] ml-0'
                    : 'py-1.5 px-3 -mx-3 hover:bg-[var(--bg-surface)]/70 transition-colors flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm md:text-base'
                }
              >
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0 select-none">
                  {block.label}
                </span>
                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  {block.value ? (
                    block.isPlaceholder ? (
                      <span className="text-[var(--text-muted)] font-mono text-sm italic">
                        {block.value}
                      </span>
                    ) : (
                      <ClickToCopy
                        text={block.value}
                        className={
                          isCredit
                            ? 'text-[var(--text-primary)]/90 text-sm'
                            : 'text-[var(--text-primary)]'
                        }
                      >
                        {block.value}
                      </ClickToCopy>
                    )
                  ) : null}
                  <HardenedLinkList links={block.links} />
                </div>
              </div>
            );
          }

          case 'video': {
            const linkKey = extractVideoKey(block.link.href);
            if (mainVideoKey && linkKey && mainVideoKey === linkKey) {
              return (
                <div key={key} className="py-1 px-1">
                  <HardenedLinkChip link={block.link} />
                </div>
              );
            }
            return isVideoLink(block.link.href) ? (
              <VideoEmbed key={key} url={block.link.href} />
            ) : (
              <div key={key} className="py-1 px-1">
                <HardenedLinkChip link={block.link} />
              </div>
            );
          }

          case 'image':
            if (!isSafeImageSrc(block.src)) return null;
            return (
              <figure
                key={key}
                className="my-8 border border-[var(--border-strong)] bg-[var(--bg-elevated)] overflow-hidden shadow-[6px_6px_0px_var(--shadow-brutal)]"
              >
                <img
                  src={block.src}
                  alt={block.alt || postTitle}
                  className="w-full h-auto object-contain max-h-[75vh]"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.dataset.fallbackApplied !== 'true') {
                      target.dataset.fallbackApplied = 'true';
                      target.src = swissPosterFallback;
                    }
                  }}
                />
                {block.alt && (
                  <figcaption className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] px-4 py-3 border-t border-[var(--border-hairline)]">
                    {block.alt}
                  </figcaption>
                )}
              </figure>
            );

          case 'note':
            return (
              <div
                key={key}
                className="py-1.5 px-3 -mx-3 hover:bg-[var(--bg-surface)]/50 transition-colors flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm md:text-base text-[var(--text-primary)]/85"
              >
                {block.text && (
                  <ClickToCopy text={block.text}>{block.text}</ClickToCopy>
                )}
                <HardenedLinkList links={block.links} />
              </div>
            );

          default:
            return null;
        }
      })}
    </div>
  );
};
