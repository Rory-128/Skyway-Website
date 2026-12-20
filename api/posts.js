// Serves blog posts from the Markdown files in content/blog/ (edited through Pages CMS).
//   GET /api/posts             → list of published posts, newest first
//   GET /api/posts?slug=abc    → one post, with its body rendered to HTML
// A post's slug is its filename without ".md".
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { marked } = require('marked');

const POSTS_DIR = path.join(process.cwd(), 'content', 'blog');
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/i;

function toDateString(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function readPost(slug) {
  const file = path.join(POSTS_DIR, `${slug}.md`);
  if (!fs.existsSync(file)) return null;
  const { data, content } = matter(fs.readFileSync(file, 'utf8'));
  if (data.draft === true) return null;
  return {
    slug,
    title: data.title || slug,
    date: toDateString(data.date),
    excerpt: data.excerpt || '',
    image: data.image || '',
    alt: data.alt || '',
    content,
  };
}

function listPosts() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((name) => name.endsWith('.md'))
    .map((name) => readPost(name.slice(0, -3)))
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(({ content, ...meta }) => meta);
}

module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Posts only change on a new deploy, which clears this cache.
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

  try {
    const slug = req.query.slug;
    if (slug === undefined) return res.status(200).json(listPosts());

    const post = typeof slug === 'string' && SLUG_PATTERN.test(slug) ? readPost(slug) : null;
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const { content, ...meta } = post;
    return res.status(200).json({ ...meta, html: marked.parse(content) });
  } catch (err) {
    console.error('Blog error:', err);
    return res.status(500).json({ error: 'Could not load posts' });
  }
};
