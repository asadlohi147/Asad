// build-posts.js
// This script runs automatically on Netlify before deploy.
// It reads all .md files from /posts folder and creates posts.json
// so blog.html can show them automatically without any manual work.

const fs   = require('fs');
const path = require('path');

const POSTS_DIR = path.join(__dirname, 'posts');
const OUTPUT    = path.join(__dirname, 'posts.json');

// Simple frontmatter parser (no extra packages needed)
function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: content };

  const meta = {};
  match[1].split('\n').forEach(line => {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) return;
    const key = line.slice(0, colonIdx).trim();
    let val   = line.slice(colonIdx + 1).trim();

    // Remove surrounding quotes
    val = val.replace(/^["']|["']$/g, '');

    // Parse arrays like [a, b, c]
    if (val.startsWith('[') && val.endsWith(']')) {
      val = val.slice(1, -1).split(',').map(v => v.trim().replace(/^["']|["']$/g, ''));
    }

    meta[key] = val;
  });

  return { meta, body: match[2].trim() };
}

// Simple markdown → HTML converter (no packages needed)
function mdToHtml(md) {
  return md
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    .replace(/^---$/gm, '<hr/>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[hbul]|<\/[hbul]|<block|<hr)(.+)$/gm, '<p>$1</p>');
}

// Estimate reading time
function readTime(text) {
  const words = text.split(/\s+/).length;
  return Math.max(1, Math.round(words / 200)) + ' min read';
}

// Read all .md files
const files = fs.readdirSync(POSTS_DIR)
  .filter(f => f.endsWith('.md'))
  .sort()
  .reverse(); // newest first

const posts = files.map((file, idx) => {
  const raw     = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  const slug    = file.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace('.md', '');

  // Format date nicely
  let dateStr = meta.date || '';
  try {
    const d = new Date(dateStr);
    dateStr = d.toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
  } catch(e) {}

  return {
    id:        idx + 1,
    slug,
    file,
    title:     meta.title     || 'Untitled Post',
    date:      dateStr,
    rawDate:   meta.date      || '',
    category:  meta.category  || 'General',
    summary:   meta.summary   || '',
    thumbnail: meta.thumbnail || '',
    tags:      Array.isArray(meta.tags) ? meta.tags : (meta.tags ? [meta.tags] : []),
    readTime:  readTime(body),
    featured:  idx === 0,
    bodyHtml:  mdToHtml(body)
  };
});

fs.writeFileSync(OUTPUT, JSON.stringify(posts, null, 2));
console.log(`✅ Built ${posts.length} posts → posts.json`);
