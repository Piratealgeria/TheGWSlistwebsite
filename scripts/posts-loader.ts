import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import axios from 'axios';
import { parseEpisodeBody } from './post-parser.ts';

export interface LoadedPost {
  id: string;
  numericId: number;
  title: string;
  file: string;
  type: 'md' | 'html';
  thumbnail: string;
  videoUrl: string | null;
  excerpt: string;
  trackCount: number;
  previewTracks: string[];
  tags: string[];
  content: string;
}

const CACHE_FILE = path.resolve(process.cwd(), '.thumbnailCache.json');
let thumbnailCache = new Map<string, string>();
let cacheLoaded = false;

const loadThumbnailCache = () => {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
      thumbnailCache = new Map(Object.entries(data));
    }
  } catch (e) {
    console.warn('Could not load thumbnail cache', e);
  }
};

const saveThumbnailCache = () => {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(Object.fromEntries(thumbnailCache)));
  } catch (e) {
    console.error('Could not save thumbnail cache', e);
  }
};

export const isSafePublicUrl = (urlStr: string): boolean => {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const hostname = parsed.hostname.toLowerCase();

    if (
      hostname === 'localhost' ||
      hostname === '0.0.0.0' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]' ||
      hostname.startsWith('127.') ||
      hostname === '169.254.169.254' ||
      hostname.startsWith('169.254.') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.localhost') ||
      /^10\./.test(hostname) ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^100\.(6[4-9]|[7-9][0-9]|1[0-1][0-9]|12[0-7])\./.test(hostname) ||
      /^0x[0-9a-f]+/i.test(hostname) ||
      /^\d+$/.test(hostname) ||
      /^\[.*\]$/.test(hostname)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

export const resolveYouTubeThumbnail = async (videoId: string): Promise<string> => {
  loadThumbnailCache();
  if (!/^[\w-]{11}$/.test(videoId)) return '';

  const cacheKey = `yt-res:${videoId}`;
  const cached = thumbnailCache.get(cacheKey);
  if (cached) return cached;

  const maxresUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  const hqUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const resp = await axios.head(maxresUrl, {
      timeout: 3500,
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 500,
    });
    if (resp.status === 200) {
      thumbnailCache.set(cacheKey, maxresUrl);
      saveThumbnailCache();
      return maxresUrl;
    }
    if (resp.status === 404) {
      thumbnailCache.set(cacheKey, hqUrl);
      saveThumbnailCache();
      return hqUrl;
    }
    // Transient error (429, 403, etc.): return hqUrl without permanently poisoning cache
    return hqUrl;
  } catch {
    return hqUrl;
  }
};

export const fetchOgImage = async (url: string, timeoutMs = 5000): Promise<string | null> => {
  loadThumbnailCache();
  if (!url || !isSafePublicUrl(url)) return null;
  if (thumbnailCache.has(url)) return thumbnailCache.get(url) || null;

  try {
    const isOdysee = (() => {
      try {
        const host = new URL(url).hostname.toLowerCase();
        return host === 'odysee.com' || host.endsWith('.odysee.com');
      } catch {
        return false;
      }
    })();
    const targetUrl = isOdysee
      ? `https://odysee.com/$/oembed?url=${encodeURIComponent(url)}`
      : url;

    const response = await axios.get(targetUrl, {
      timeout: timeoutMs,
      maxRedirects: 0,
      maxContentLength: 512 * 1024,
      maxBodyLength: 512 * 1024,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: isOdysee ? 'application/json' : 'text/html,application/xhtml+xml',
      },
      validateStatus: (status) => status >= 200 && status < 300,
    });

    let imageUrl: string | null = null;
    if (isOdysee && response.data?.thumbnail_url) {
      imageUrl = response.data.thumbnail_url;
    } else if (!isOdysee && typeof response.data === 'string') {
      const html = response.data.slice(0, 100000);
      const match =
        html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
      if (match) imageUrl = match[1];
    }

    if (imageUrl && isSafePublicUrl(imageUrl)) {
      thumbnailCache.set(url, imageUrl);
      saveThumbnailCache();
      return imageUrl;
    }
  } catch (err: any) {
    if (err?.code === 'ECONNABORTED' || err?.message?.includes('timeout')) {
      console.warn(`[Timeout] Could not fetch thumbnail for ${url}`);
    } else {
      console.error(`Error fetching thumbnail for ${url}:`, err?.message);
    }
  }
  return null;
};

const extractVideoIdOrImage = (url: string): { ytId?: string; imgUrl?: string } => {
  if (!url) return {};
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![ \w-])/
  );
  if (ytMatch) return { ytId: ytMatch[1] };

  const cleanUrl = url.split('?')[0];
  const odyseeMatch =
    cleanUrl.match(/odysee\.com\/.*\/([\w-]{11})(?::[a-f0-9]+)?$/i) ||
    cleanUrl.match(/odysee\.com\/.*?[:\/]([\w-]{11})(?::[a-f0-9]+)?$/i);
  if (odyseeMatch) return { ytId: odyseeMatch[1] };

  if (/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(url) && isSafePublicUrl(url)) {
    return { imgUrl: url };
  }
  return {};
};

const isValidVideoUrl = (url: string | null | undefined): url is string => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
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

// In-memory cache validated against file mtime so newly added/edited posts appear instantly
const fileCache = new Map<string, { mtimeMs: number; post: LoadedPost }>();

function parsePostSyncFast(file: string, filePath: string, stats: fs.Stats): LoadedPost | null {
  try {
    const cached = fileCache.get(file);
    if (cached && cached.mtimeMs === stats.mtimeMs) {
      return cached.post;
    }

    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const { data, content: body } = matter(fileContent);

    loadThumbnailCache();
    let thumbnail = '';
    let videoUrl: string | null = null;

    if (typeof data.thumbnail === 'string' && data.thumbnail.trim()) {
      videoUrl = data.thumbnail.trim();
      const parsedThumb = extractVideoIdOrImage(videoUrl);
      if (parsedThumb.ytId) {
        thumbnail =
          thumbnailCache.get(`yt-res:${parsedThumb.ytId}`) ||
          `https://img.youtube.com/vi/${parsedThumb.ytId}/maxresdefault.jpg`;
      } else if (parsedThumb.imgUrl) {
        thumbnail = parsedThumb.imgUrl;
      } else if (videoUrl.includes('odysee.com')) {
        thumbnail = thumbnailCache.get(videoUrl) || '';
      }
    }

    if (!thumbnail) {
      const ytMatch = body.match(
        /(https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)[\w-]{11})(?![ \w-])/
      );
      const odyseeMatch = body.match(/(https?:\/\/(?:www\.)?odysee\.com\/[^\s<)\]"']+)/);

      if (ytMatch && (!odyseeMatch || body.indexOf(ytMatch[1]) < body.indexOf(odyseeMatch[1]))) {
        videoUrl = videoUrl || ytMatch[1];
        const parsedYt = extractVideoIdOrImage(ytMatch[1]);
        if (parsedYt.ytId) {
          thumbnail =
            thumbnailCache.get(`yt-res:${parsedYt.ytId}`) ||
            `https://img.youtube.com/vi/${parsedYt.ytId}/maxresdefault.jpg`;
        }
      } else if (odyseeMatch) {
        videoUrl = videoUrl || odyseeMatch[1];
        const parsedOdysee = extractVideoIdOrImage(odyseeMatch[1]);
        if (parsedOdysee.ytId) {
          thumbnail =
            thumbnailCache.get(`yt-res:${parsedOdysee.ytId}`) ||
            `https://img.youtube.com/vi/${parsedOdysee.ytId}/maxresdefault.jpg`;
        } else {
          thumbnail = thumbnailCache.get(odyseeMatch[1]) || '';
        }
      }
    }

    const title = (typeof data.title === 'string' && data.title.trim()) || file.replace(/\.[^/.]+$/, '');
    const { trackCount, previewTracks, tags, excerpt } = parseEpisodeBody(body, data, title);
    const id = data.id !== undefined && data.id !== null ? String(data.id) : file.replace(/\.[^/.]+$/, '');

    const postData: LoadedPost = {
      id,
      numericId:
        typeof data.id === 'number'
          ? data.id
          : parseInt(String(data.id || file).replace(/\D/g, ''), 10) || 0,
      title,
      file,
      type: file.endsWith('.md') ? 'md' : 'html',
      thumbnail,
      videoUrl: isValidVideoUrl(videoUrl)
        ? videoUrl
        : isValidVideoUrl(data.thumbnail)
        ? data.thumbnail
        : null,
      excerpt,
      trackCount,
      previewTracks,
      tags,
      content: body,
    };

    fileCache.set(file, { mtimeMs: stats.mtimeMs, post: postData });
    return postData;
  } catch (err) {
    console.error(`Error parsing file ${file}:`, err);
    return null;
  }
}

export function getPostsDirectory(baseDir = process.cwd()): string {
  return path.resolve(baseDir, 'public', 'posts');
}

function pruneDeletedFiles(activeFiles: Set<string>) {
  for (const key of fileCache.keys()) {
    if (!activeFiles.has(key)) {
      fileCache.delete(key);
    }
  }
}

/**
 * Synchronous live scan of public/posts/ using mtime caching.
 * Safe for SSR metadata injection, /sitemap.xml, and /api/oembed so new posts are always visible.
 */
export function scanPostsSync(baseDir = process.cwd()): LoadedPost[] {
  const postsDir = getPostsDirectory(baseDir);
  if (!fs.existsSync(postsDir)) return [];

  try {
    const files = fs
      .readdirSync(postsDir)
      .filter((file) => file.endsWith('.md') || file.endsWith('.html'));
    const activeFiles = new Set(files);
    pruneDeletedFiles(activeFiles);

    const posts: LoadedPost[] = [];
    for (const file of files) {
      const filePath = path.resolve(postsDir, file);
      if (!filePath.startsWith(postsDir + path.sep)) continue;
      const stats = fs.statSync(filePath);
      const parsed = parsePostSyncFast(file, filePath, stats);
      if (parsed) posts.push(parsed);
    }

    return posts.sort((a, b) => (b.numericId || 0) - (a.numericId || 0));
  } catch (err) {
    console.error('Error scanning posts directory:', err);
    return [];
  }
}

/**
 * Async live scan of public/posts/ that resolves remote YouTube/Odysee thumbnails
 * when not already cached, and caches results by file mtime.
 */
export async function scanPostsAsync(options?: {
  baseDir?: string;
  chunkSize?: number;
  fetchTimeoutMs?: number;
  onProgress?: (current: number, total: number, post: LoadedPost) => void;
}): Promise<LoadedPost[]> {
  const baseDir = options?.baseDir || process.cwd();
  const chunkSize = options?.chunkSize || 6;
  const fetchTimeoutMs = options?.fetchTimeoutMs || 5000;
  const postsDir = getPostsDirectory(baseDir);

  if (!fs.existsSync(postsDir)) return [];

  const files = fs
    .readdirSync(postsDir)
    .filter((file) => file.endsWith('.md') || file.endsWith('.html'));
  const activeFiles = new Set(files);
  pruneDeletedFiles(activeFiles);

  let completed = 0;
  const tasks = files.map((file) => async (): Promise<LoadedPost | null> => {
    try {
      const filePath = path.resolve(postsDir, file);
      if (!filePath.startsWith(postsDir + path.sep)) return null;

      const stats = fs.statSync(filePath);
      const cached = fileCache.get(file);
      if (cached && cached.mtimeMs === stats.mtimeMs && cached.post.thumbnail) {
        completed++;
        options?.onProgress?.(completed, files.length, cached.post);
        return cached.post;
      }

      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const { data, content: body } = matter(fileContent);

      let thumbnail = '';
      let videoUrl: string | null = null;

      if (typeof data.thumbnail === 'string' && data.thumbnail.trim()) {
        videoUrl = data.thumbnail.trim();
        const parsedThumb = extractVideoIdOrImage(videoUrl);
        if (parsedThumb.ytId) {
          thumbnail = await resolveYouTubeThumbnail(parsedThumb.ytId);
        } else if (parsedThumb.imgUrl) {
          thumbnail = parsedThumb.imgUrl;
        } else if (videoUrl.includes('odysee.com')) {
          const ogImage = await fetchOgImage(videoUrl, fetchTimeoutMs);
          if (ogImage) thumbnail = ogImage;
        }
      }

      if (!thumbnail) {
        const ytMatch = body.match(
          /(https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)[\w-]{11})(?![ \w-])/
        );
        const odyseeMatch = body.match(/(https?:\/\/(?:www\.)?odysee\.com\/[^\s<)\]"']+)/);

        if (ytMatch && (!odyseeMatch || body.indexOf(ytMatch[1]) < body.indexOf(odyseeMatch[1]))) {
          videoUrl = videoUrl || ytMatch[1];
          const parsedYt = extractVideoIdOrImage(ytMatch[1]);
          if (parsedYt.ytId) thumbnail = await resolveYouTubeThumbnail(parsedYt.ytId);
        } else if (odyseeMatch) {
          videoUrl = videoUrl || odyseeMatch[1];
          const parsedOdysee = extractVideoIdOrImage(odyseeMatch[1]);
          if (parsedOdysee.ytId) {
            thumbnail = await resolveYouTubeThumbnail(parsedOdysee.ytId);
          } else {
            const ogImage = await fetchOgImage(odyseeMatch[1], fetchTimeoutMs);
            if (ogImage) thumbnail = ogImage;
          }
        }

        if (!thumbnail && ytMatch) {
          videoUrl = videoUrl || ytMatch[1];
          const parsedYt = extractVideoIdOrImage(ytMatch[1]);
          if (parsedYt.ytId) thumbnail = await resolveYouTubeThumbnail(parsedYt.ytId);
        }

        if (!thumbnail) {
          const imgMatch = body.match(/!\[.*?\]\((.*?)\)/) || body.match(/<img.*?src="(.*?)"/i);
          if (imgMatch && imgMatch[1] && isSafePublicUrl(imgMatch[1])) {
            thumbnail = imgMatch[1];
          }
        }
      }

      if (
        !thumbnail ||
        (!thumbnail.includes('img.youtube.com') &&
          !/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(thumbnail) &&
          !isSafePublicUrl(thumbnail))
      ) {
        thumbnail = '';
      }

      const title =
        (typeof data.title === 'string' && data.title.trim()) || file.replace(/\.[^/.]+$/, '');
      const { trackCount, previewTracks, tags, excerpt } = parseEpisodeBody(body, data, title);
      const id = data.id !== undefined && data.id !== null ? String(data.id) : file.replace(/\.[^/.]+$/, '');

      const postData: LoadedPost = {
        id,
        numericId:
          typeof data.id === 'number'
            ? data.id
            : parseInt(String(data.id || file).replace(/\D/g, ''), 10) || 0,
        title,
        file,
        type: file.endsWith('.md') ? 'md' : 'html',
        thumbnail,
        videoUrl: isValidVideoUrl(videoUrl)
          ? videoUrl
          : isValidVideoUrl(data.thumbnail)
          ? data.thumbnail
          : null,
        excerpt,
        trackCount,
        previewTracks,
        tags,
        content: body,
      };

      fileCache.set(file, { mtimeMs: stats.mtimeMs, post: postData });
      completed++;
      options?.onProgress?.(completed, files.length, postData);
      return postData;
    } catch (err) {
      console.error(`Error processing file ${file}:`, err);
      completed++;
      return null;
    }
  });

  const resolvedPosts: LoadedPost[] = [];
  for (let i = 0; i < tasks.length; i += chunkSize) {
    const chunk = tasks.slice(i, i + chunkSize).map((fn) => fn());
    const results = await Promise.all(chunk);
    for (const item of results) {
      if (item) resolvedPosts.push(item);
    }
  }

  return resolvedPosts.sort((a, b) => (b.numericId || 0) - (a.numericId || 0));
}

export function escapeXml(unsafe: string): string {
  return (unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(posts: LoadedPost[], siteUrl: string): string {
  const cleanSiteUrl = siteUrl.replace(/\/+$/, '');
  const today = new Date().toISOString().split('T')[0];
  const urls = [
    `  <url>\n    <loc>${escapeXml(`${cleanSiteUrl}/`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...posts.map(
      (p) =>
        `  <url>\n    <loc>${escapeXml(`${cleanSiteUrl}/post/${encodeURIComponent(p.id)}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    ),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/**
 * Writes public/posts.json, public/sitemap.xml, and public/robots.txt from the given posts array.
 */
export function writeStaticCatalogFiles(
  posts: LoadedPost[],
  options?: { baseDir?: string; siteUrl?: string }
) {
  const baseDir = options?.baseDir || process.cwd();
  const siteUrl = (options?.siteUrl || process.env.PUBLIC_SITE_URL || 'https://vikingalgeria.com').replace(
    /\/+$/,
    ''
  );
  const publicDir = path.resolve(baseDir, 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  fs.writeFileSync(path.join(publicDir, 'posts.json'), JSON.stringify(posts, null, 2));
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), buildSitemapXml(posts, siteUrl));
  fs.writeFileSync(
    path.join(publicDir, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`
  );
}
