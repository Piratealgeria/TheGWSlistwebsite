import { PostMetadata } from './types';

let cachedPostsPromise: Promise<PostMetadata[]> | null = null;
const postContentCache: Record<string, Promise<string>> = {};

const isHtmlResponse = (text: string): boolean => {
  const trimmed = text.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html');
};

const fetchJsonArray = async (
  url: string,
  cache: RequestCache
): Promise<PostMetadata[] | null> => {
  try {
    const res = await fetch(url, {
      cache,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;

    const text = await res.text();
    if (!text || isHtmlResponse(text)) return null;

    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const loadPosts = async (): Promise<PostMetadata[]> => {
  // Prefer the live server API so newly added episodes appear immediately without rebuilding
  const livePosts = await fetchJsonArray('/api/posts', 'no-store');
  if (livePosts) return livePosts;

  // Fallback to the synced static catalog (for Vercel / GitHub Pages static hosting)
  const staticPosts = await fetchJsonArray('/posts.json', 'no-cache');
  if (staticPosts) return staticPosts;

  cachedPostsPromise = null;
  throw new Error('Could not load episode catalog from server or static cache.');
};

// Prefetch immediately on page load
if (typeof window !== 'undefined') {
  cachedPostsPromise = loadPosts();
  cachedPostsPromise.catch(() => {
    cachedPostsPromise = null;
  });
}

export const fetchPosts = (options?: { forceRefresh?: boolean }): Promise<PostMetadata[]> => {
  if (options?.forceRefresh || !cachedPostsPromise) {
    cachedPostsPromise = loadPosts();
    cachedPostsPromise.catch(() => {
      cachedPostsPromise = null;
    });
  }
  return cachedPostsPromise;
};

const isSafeFileName = (fileName: string): boolean => {
  if (!fileName || fileName.length > 180) return false;
  if (fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) return false;
  return /\.(md|html)$/i.test(fileName);
};

export const fetchPostContent = (fileName: string): Promise<string> => {
  if (!isSafeFileName(fileName)) {
    return Promise.reject(new Error('Invalid post filename.'));
  }

  if (!postContentCache[fileName]) {
    postContentCache[fileName] = fetch(`/posts/${encodeURIComponent(fileName)}`, {
      cache: 'no-cache',
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load post content. Please try again.');
        const text = await res.text();
        if (isHtmlResponse(text)) {
          throw new Error('Could not load post content. Server returned HTML.');
        }
        return text;
      })
      .catch((err) => {
        delete postContentCache[fileName];
        throw err;
      });
  }
  return postContentCache[fileName];
};
