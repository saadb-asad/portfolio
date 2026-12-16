// Builds the blog from Markdown files in content/posts into static pages.
//
//   npm run build:blog
//
// Output (all generated, safe to delete and rebuild):
//   blog/index.html          the post list
//   blog/<slug>/index.html   one page per post
//   blog/<section>/index.html one page per section, listing its posts
//   blog/feed.xml            RSS feed
//   sitemap.xml              home page, blog index and every post
//
// Post file: content/posts/<slug>.md  (a leading YYYY-MM-DD- in the file name is dropped from the URL)
// Files starting with "_" and posts with `draft: true` are skipped.
//
// Front matter:
//   title:        required
//   date:         required, YYYY-MM-DD
//   description:  required, one or two sentences (used as the lede, the search snippet and the RSS summary)
//   section:      required, one of: dispatch, build-log, notebook, lab (see SECTIONS below)
//   tags:         optional list
//   sources:      required for dispatch posts, a list of { title, url } the post is based on.
//                 Cite one in the text with [^n] (n counts from 1), which becomes a link to that source.
//   updated:      optional YYYY-MM-DD
//   draft:        optional, true keeps the post out of the build
//
// Posts are released at 10 PM Pakistan time on their date: a build run before then leaves a
// future-dated post out. New posts go out every Wednesday and Saturday, and
// .github/workflows/publish.yml rebuilds and deploys the site at that time.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://saadbinasad.dev';
const POSTS_DIR = path.join(ROOT, 'content', 'posts');
const OUT = path.join(ROOT, 'blog');
const SECTIONS = {
  dispatch: { name: 'AI Dispatch', blurb: 'What is moving in AI, taken from the labs, the papers and the people building it. Every post lists its sources.' },
  'build-log': { name: 'Build Log', blurb: 'Building this site, Endpoints and whatever else is on the bench: what worked, what broke and how it got fixed.' },
  notebook: { name: 'ML Notebook', blurb: 'Models, features and evaluations, with the numbers, and what I learned getting them to work.' },
  lab: { name: 'Lab Notes', blurb: 'Notes from research in progress. The topics stay private until the work is out.' },
};
const OG_IMAGE = `${SITE}/assets/og.png`;
const ASSET_V = '20261217d';   // bump when main.css, blog.css or theme.js change, so cached copies are refetched
const releaseTime = (date) => new Date(`${date}T22:00:00+05:00`); // 10 PM PKT

marked.use({ gfm: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const slugify = (t) => t.toLowerCase().replace(/<[^>]*>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const readingMinutes = (md) => Math.max(1, Math.round(md.split(/\s+/).filter(Boolean).length / 220));

// [^n] in the text links to the post's nth source. Code blocks are left alone.
function citeSources(html, sources, file) {
  return html.split(/(<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>)/).map((part, i) => i % 2 ? part : part.replace(/\[\^(\d+)\]/g, (_, n) => {
    const s = sources[n - 1];
    if (!s) throw new Error(`${file}: [^${n}] cites a source that isn't in the sources list`);
    // the word joiner keeps the number on the same line as the word before it
    return `&#8288;<sup class="cite"><a href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}" aria-label="Source ${n}: ${esc(s.title)}">[${n}]</a></sup>`;
  })).join('');
}

// ---------- read posts ----------
function loadPosts() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  const posts = [];
  for (const file of fs.readdirSync(POSTS_DIR).sort()) {
    if (!file.endsWith('.md') || file.startsWith('_')) continue;
    const { data, content } = matter(fs.readFileSync(path.join(POSTS_DIR, file), 'utf8'));
    if (data.draft === true) continue;
    for (const k of ['title', 'date', 'description', 'section']) {
      if (!data[k]) throw new Error(`${file}: missing front matter field "${k}"`);
    }
    const date = data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`${file}: date must look like 2026-03-14`);
    if (releaseTime(date) > Date.now()) { console.log(`scheduled, not built yet: ${file} (out ${date} at 10 PM PKT)`); continue; }
    if (!SECTIONS[data.section]) throw new Error(`${file}: section must be one of ${Object.keys(SECTIONS).join(', ')}`);
    const sources = (data.sources || []).map((s) => ({ title: String(s.title || ''), url: String(s.url || '') }));
    if (sources.some((s) => !s.title || !/^https:\/\//.test(s.url))) throw new Error(`${file}: every source needs a title and an https:// url`);
    if (data.section === 'dispatch' && !sources.length) throw new Error(`${file}: AI Dispatch posts must list their sources`);
    const slug = file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new Error(`${file}: the URL slug "${slug}" may only use lowercase letters, numbers and hyphens`);
    const updated = data.updated ? (data.updated instanceof Date ? data.updated.toISOString().slice(0, 10) : String(data.updated)) : date;
    let html = marked.parse(content);
    html = html.replace(/<h([23])>(.*?)<\/h\1>/g, (_, l, t) => `<h${l} id="${slugify(t)}">${t}</h${l}>`);
    html = citeSources(html, sources, file);
    posts.push({ slug, title: String(data.title), date, updated, description: String(data.description), section: data.section, sources, tags: (data.tags || []).map(String), html, minutes: readingMinutes(content) });
  }
  const slugs = new Set();
  for (const p of posts) {
    if (slugs.has(p.slug)) throw new Error(`two posts share the URL slug "${p.slug}"`);
    if (SECTIONS[p.slug] || p.slug === 'feed.xml') throw new Error(`the post slug "${p.slug}" is taken by a section page`);
    slugs.add(p.slug);
  }
  return posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

// ---------- shared page pieces ----------
function head({ title, description, urlPath, ogType = 'website', jsonLd = '', index = true }) {
  const url = SITE + urlPath;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta name="author" content="Saad Bin Asad" />
<meta name="robots" content="${index ? 'index' : 'noindex'}, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
<link rel="canonical" href="${url}" />
<meta name="theme-color" content="#e9eae7" />
<link rel="alternate" type="application/rss+xml" title="Saad Bin Asad: blog" href="${SITE}/blog/feed.xml" />
<meta property="og:type" content="${ogType}" />
<meta property="og:site_name" content="Saad Bin Asad" />
<meta property="og:locale" content="en_US" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${OG_IMAGE}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${OG_IMAGE}" />
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
<link rel="preload" href="/assets/fonts/geist.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/main.css?v=${ASSET_V}" />
<link rel="stylesheet" href="/assets/blog.css?v=${ASSET_V}" />
<script src="/assets/js/theme.js?v=${ASSET_V}"></script>
${jsonLd}
</head>
<body>
`;
}

const header = (current) => `<header class="nav">
  <a href="/" class="nav-brand" aria-label="Saad Bin Asad, home">SBA<span>.</span></a>
  <div class="nav-right">
    <nav class="blog-links" aria-label="Primary">
      <a href="/">Home</a>
      <a href="/blog/"${current === 'blog' ? ' aria-current="page"' : ''}>Blog</a>
    </nav>
    <button class="theme-toggle" type="button" aria-label="Switch to light theme">Light</button>
  </div>
</header>
`;

const footer = `<footer>
  <div class="foot-row"><span>&copy; ${new Date().getFullYear()} Saad Bin Asad</span><a href="/">Home</a><a href="/blog/feed.xml">RSS</a></div>
</footer>
<script src="/assets/js/blog.js"></script>
</body>
</html>
`;

const ld = (obj) => `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n</script>`;
const BLOG_DESC = 'AI news, build logs, ML write-ups and research notes by Saad Bin Asad.';
const PERSON = { '@type': 'Person', '@id': `${SITE}/#person`, name: 'Saad Bin Asad', url: `${SITE}/` };

// ---------- pages ----------
const sectionNav = (current) => `<nav class="section-nav" aria-label="Sections">
    <a href="/blog/"${current ? '' : ' aria-current="page"'}>All</a>
${Object.entries(SECTIONS).map(([k, s]) => `    <a href="/blog/${k}/"${current === k ? ' aria-current="page"' : ''}>${esc(s.name)}</a>`).join('\n')}
  </nav>`;

// The blog index (no section) or one section's page.
function listPage(posts, section) {
  const sec = section && SECTIONS[section];
  const list = posts.length
    ? `<ul class="post-list">
${posts.map((p) => `  <li class="post-item"><a href="/blog/${p.slug}/">
    <div class="post-meta"><time datetime="${p.date}">${fmtDate(p.date)}</time><br />${esc(SECTIONS[p.section].name)}</div>
    <div><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p>${p.tags.length ? `<div class="post-tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>
  </a></li>`).join('\n')}
</ul>`
    : `<p class="empty">No posts here yet. The first one is on its way. You can <a href="/blog/feed.xml">follow the RSS feed</a> to hear when it lands.</p>`;
  const urlPath = sec ? `/blog/${section}/` : '/blog/';
  const desc = sec ? `${sec.name}: ${sec.blurb}` : BLOG_DESC;
  const posting = (p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}/blog/${p.slug}/`, datePublished: p.date });
  return head({
    title: sec ? `${sec.name} | Saad Bin Asad` : 'Blog | Saad Bin Asad', description: desc, urlPath, index: posts.length > 0,   // an empty section stays out of search until it has a post
    jsonLd: ld(sec
      ? { '@context': 'https://schema.org', '@type': 'CollectionPage', url: SITE + urlPath, name: sec.name, description: sec.blurb, inLanguage: 'en', isPartOf: { '@type': 'Blog', '@id': `${SITE}/blog/#blog` }, hasPart: posts.map(posting) }
      : { '@context': 'https://schema.org', '@type': 'Blog', '@id': `${SITE}/blog/#blog`, url: `${SITE}/blog/`, name: 'Saad Bin Asad: blog', description: desc, inLanguage: 'en', author: PERSON, blogPost: posts.map(posting) }),
  }) + header('blog') + `<main class="blog-main" id="top">
  <h1 class="blog-title">${sec ? esc(sec.name) : 'Blog'}</h1>
  <p class="blog-intro">${sec ? esc(sec.blurb) : 'AI news, build logs, ML write-ups and notes from the lab.'} New posts every Wednesday and Saturday at 10 PM PKT. <a href="/blog/feed.xml">Follow the RSS feed</a>.</p>
  ${sectionNav(section)}
  ${list}
</main>
` + footer;
}

function postPage(p) {
  return head({
    title: `${p.title} | Saad Bin Asad`, description: p.description, urlPath: `/blog/${p.slug}/`, ogType: 'article',
    jsonLd: ld({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated,
      author: PERSON, mainEntityOfPage: `${SITE}/blog/${p.slug}/`, image: OG_IMAGE, inLanguage: 'en', ...(p.tags.length ? { keywords: p.tags.join(', ') } : {}),
      publisher: PERSON, isPartOf: { '@type': 'Blog', '@id': `${SITE}/blog/#blog` } }),
  }) + header('blog') + `<main class="blog-main" id="top">
  <article>
    <header class="post-head">
      <div class="post-meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> &nbsp; <a href="/blog/${p.section}/">${esc(SECTIONS[p.section].name)}</a> &nbsp; ${p.minutes} min read</div>
      <h1>${esc(p.title)}</h1>
      <p class="lede">${esc(p.description)}</p>
    </header>
    <div class="prose">
${p.html}
    </div>${p.sources.length ? `
    <section class="sources" aria-labelledby="sources">
      <h2 id="sources">Sources</h2>
      <ol>
${p.sources.map((s, i) => `        <li id="source-${i + 1}"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('\n')}
      </ol>
    </section>` : ''}
    <div class="post-foot"><a href="/blog/${p.section}/">More from ${esc(SECTIONS[p.section].name)}</a>${p.tags.length ? `<span class="post-tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</span>` : ''}</div>
  </article>
</main>
` + footer;
}

function feedXml(posts) {
  const items = posts.map((p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${SITE}/blog/${p.slug}/</link>
      <guid isPermaLink="true">${SITE}/blog/${p.slug}/</guid>
      <pubDate>${releaseTime(p.date).toUTCString()}</pubDate>
      <description>${esc(p.description)}</description>
      <category>${esc(SECTIONS[p.section].name)}</category>
${p.tags.map((t) => `      <category>${esc(t)}</category>`).join('\n')}
    </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Saad Bin Asad: blog</title>
    <link>${SITE}/blog/</link>
    <description>${BLOG_DESC}</description>
    <language>en</language>
    <atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml" />
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

function sitemapXml(posts) {
  const homeDate = fs.statSync(path.join(ROOT, 'index.html')).mtime.toISOString().slice(0, 10);
  const blogDate = posts.length ? posts[0].updated > posts[0].date ? posts[0].updated : posts[0].date : homeDate;
  const url = (loc, lastmod, freq, prio, extra = '') => `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${prio}</priority>${extra}
  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[
    url(`${SITE}/`, homeDate, 'monthly', '1.0', `
    <image:image>
      <image:loc>${OG_IMAGE}</image:loc>
      <image:title>Saad Bin Asad, ML engineer</image:title>
    </image:image>`),
    url(`${SITE}/blog/`, blogDate, 'weekly', '0.8'),
    ...Object.keys(SECTIONS).filter((k) => posts.some((p) => p.section === k)).map((k) => url(`${SITE}/blog/${k}/`, posts.find((p) => p.section === k).date, 'weekly', '0.6')),   // empty sections are left out
    ...posts.map((p) => url(`${SITE}/blog/${p.slug}/`, p.updated, 'monthly', '0.7')),
  ].join('\n')}
</urlset>
`;
}

// ---------- write ----------
const posts = loadPosts();
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), listPage(posts));
for (const k of Object.keys(SECTIONS)) {
  fs.mkdirSync(path.join(OUT, k), { recursive: true });
  fs.writeFileSync(path.join(OUT, k, 'index.html'), listPage(posts.filter((p) => p.section === k), k));
}
for (const p of posts) {
  fs.mkdirSync(path.join(OUT, p.slug), { recursive: true });
  fs.writeFileSync(path.join(OUT, p.slug, 'index.html'), postPage(p));
}
fs.writeFileSync(path.join(OUT, 'feed.xml'), feedXml(posts));
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml(posts));
console.log(`blog built: ${posts.length} post${posts.length === 1 ? '' : 's'}`);
