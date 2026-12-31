import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isSafeHref(href?: string): boolean {
  if (!href) return false;
  const trimmed = href.replace(/[\x00-\x1F\x7F-\x9F\s]+/g, '').toLowerCase();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  );
}

export function isSafeImageSrc(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  const normalized = trimmed.replace(/[\x00-\x1F\x7F-\x9F\s]+/g, '').toLowerCase();
  if (normalized.startsWith('http://') || normalized.startsWith('https://') || normalized.startsWith('/')) {
    return !normalized.startsWith('//');
  }
  // Allow only safe raster data URIs (explicitly exclude SVG)
  return /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(trimmed);
}

export function decodeHtmlEntities(str: string): string {
  return (str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  const cleanText = text.trim();
  if (!cleanText) return false;

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(cleanText);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textArea = document.createElement('textarea');
    textArea.value = cleanText;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    textArea.setAttribute('readonly', '');
    document.body.appendChild(textArea);
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch {
    return false;
  }
}

export function sanitizeHtml(rawHtml: string): string {
  if (!rawHtml) return '';

  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(rawHtml, 'text/html');

      const dangerousTags = [
        'script', 'iframe', 'object', 'embed', 'base', 'meta',
        'form', 'input', 'textarea', 'button', 'select', 'frame',
        'frameset', 'applet', 'link', 'style', 'svg', 'math',
        'template', 'noscript',
      ];

      dangerousTags.forEach((tag) => {
        const elements = doc.querySelectorAll(tag);
        elements.forEach((el) => el.remove());
      });

      const allElements = doc.querySelectorAll('*');
      allElements.forEach((el) => {
        const attrs = Array.from(el.attributes);
        for (const attr of attrs) {
          const name = attr.name.toLowerCase();

          if (
            name.startsWith('on') ||
            name.startsWith('data-on') ||
            name === 'srcdoc' ||
            name === 'formaction'
          ) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (name === 'href' || name === 'action' || name.endsWith('href')) {
            if (!isSafeHref(attr.value)) {
              el.setAttribute(attr.name, '#');
            }
          }

          if (name === 'src') {
            if (!isSafeImageSrc(attr.value)) {
              el.removeAttribute(attr.name);
            }
          }
        }

        if (el.tagName.toLowerCase() === 'a' && el.getAttribute('target') === '_blank') {
          el.setAttribute('rel', 'noopener noreferrer');
        }
      });

      return doc.body.innerHTML;
    } catch {
      // Fall through to regex-based fallback
    }
  }

  return rawHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(
      /<\/?(iframe|object|embed|base|meta|form|input|textarea|button|select|frame|frameset|applet|link|style|svg|math|template|noscript)\b[^>]*>/gi,
      ''
    )
    .replace(/\bon\w+\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, '')
    .replace(/(?:srcdoc|formaction)\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, '')
    .replace(
      /(?:href|src|action)\s*=\s*["']?\s*(?:javascript|vbscript|data):[^"'>]*/gi,
      'href="#"'
    );
}
