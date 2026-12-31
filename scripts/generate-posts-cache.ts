import { scanPostsAsync, writeStaticCatalogFiles } from './posts-loader.ts';

async function generate() {
  console.log('Scanning public/posts/ and building static catalog cache...');

  const posts = await scanPostsAsync({
    chunkSize: 8,
    fetchTimeoutMs: 10000,
    onProgress: (current, total, post) => {
      console.log(`Processed ${current}/${total}: ${post.title} (${post.tags.length} tags)`);
    },
  });

  writeStaticCatalogFiles(posts);
  console.log(`Successfully generated public/posts.json (${posts.length} episodes)`);
  console.log(`Successfully generated public/sitemap.xml (${posts.length + 1} URLs)`);
  console.log('Successfully generated public/robots.txt');
}

generate().catch((err) => {
  console.error('Failed to generate posts cache:', err);
  process.exit(1);
});
