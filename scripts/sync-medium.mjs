#!/usr/bin/env node
/**
 * Mirror every Medium post in @Mrrmano's RSS feed as a static page under
 * writeups/<slug>/ and refresh writeups/posts.json and sitemap.xml.
 *
 * The script uses only Node built-ins so it can run in GitHub Actions
 * without installing dependencies.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://mrrmano.github.io";
const FEED = "https://medium.com/feed/@Mrrmano";
const TAGLINE =
  "Aspiring SOC Analyst | Log Analysis, SIEM & Wireshark | Python | TryHackMe Top 20%";
const CSS_VERSION = "4";
const MAX_POSTS = 12;

/* ------------------------------------------------------------------ */
/* XML / HTML helpers                                                  */
/* ------------------------------------------------------------------ */

function unwrapCdata(value) {
  const text = String(value).trim();
  if (text.startsWith("<![CDATA[") && text.endsWith("]]>")) {
    return text.slice(9, -3).trim();
  }
  return text;
}

function decodeXml(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (match, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    })
    .replace(/&#(\d+);/g, (match, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function decodeHtml(value) {
  return decodeXml(value)
    .replace(/&mdash;/g, "\u2014")
    .replace(/&ndash;/g, "\u2013")
    .replace(/&hellip;/g, "\u2026")
    .replace(/&lsquo;/g, "\u2018")
    .replace(/&rsquo;/g, "\u2019")
    .replace(/&ldquo;/g, "\u201c")
    .replace(/&rdquo;/g, "\u201d");
}

function field(block, tag) {
  const match = block.match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"),
  );
  return match ? match[1].trim() : "";
}

function cleanField(block, tag) {
  return decodeXml(unwrapCdata(field(block, tag)));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textFromHtml(html) {
  const spaced = String(html)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(
      /<\/(p|div|li|h[1-6]|blockquote|figure|figcaption|pre|tr|td|th)>/gi,
      " ",
    )
    .replace(/<[^>]+>/g, " ");
  return decodeHtml(spaced).replace(/\s+/g, " ").trim();
}

function excerptFrom(html, max = 190) {
  const text = textFromHtml(html);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  const trimmed = space > max * 0.6 ? cut.slice(0, space) : cut;
  return trimmed.replace(/[.,;:!?-]+$/, "") + "\u2026";
}

function readingTime(html) {
  const text = textFromHtml(html);
  if (!text) return 1;
  return Math.max(1, Math.round(text.split(/\s+/).length / 200));
}

function firstImage(html) {
  const match = String(html).match(/<img[^>]+src=["']([^"']+)["']/i);
  return match && /^https?:\/\//i.test(match[1]) ? match[1] : "";
}

function sanitizeContent(html) {
  let out = String(html).replace(/<!--[\s\S]*?-->/g, "");

  out = out.replace(
    /<(script|style|iframe|object|embed|form|input|button|textarea|select|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    "",
  );
  out = out.replace(
    /<(script|style|iframe|object|embed|form|input|button|textarea|select|noscript)\b[^>]*\/?>/gi,
    "",
  );
  out = out.replace(/\s+on[a-z]+\s*=\s*"[^"]*"/gi, "");
  out = out.replace(/\s+on[a-z]+\s*=\s*'[^']*'/gi, "");
  out = out.replace(/\s+on[a-z]+\s*=\s*[^\s>]+/gi, "");
  out = out.replace(/(href|src)\s*=\s*"\s*javascript:[^"]*"/gi, '$1="#"');
  out = out.replace(/(href|src)\s*=\s*'\s*javascript:[^']*'/gi, "$1='#'");

  out = out.replace(/<a\b([^>]*)>/gi, (match, attrs) => {
    if (!/href\s*=\s*["']https?:\/\//i.test(attrs)) return match;
    let next = attrs;
    if (!/\btarget\s*=/i.test(next)) next += ' target="_blank"';
    if (!/\brel\s*=/i.test(next)) next += ' rel="noopener"';
    return `<a${next}>`;
  });

  out = out.replace(/<img\b([^>]*)>/gi, (match, attrs) => {
    let next = attrs.replace(/\/\s*$/, "").replace(/\s+$/, "");
    if (!/\balt\s*=/i.test(next)) next += ' alt=""';
    if (!/\bloading\s*=/i.test(next)) next += ' loading="lazy"';
    if (!/\bdecoding\s*=/i.test(next)) next += ' decoding="async"';
    if (!/\breferrerpolicy\s*=/i.test(next)) {
      next += ' referrerpolicy="no-referrer"';
    }
    return `<img${next}>`;
  });

  return out.trim();
}

/* ------------------------------------------------------------------ */
/* Feed parsing                                                        */
/* ------------------------------------------------------------------ */

async function fetchFeed() {
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(FEED, {
        headers: {
          Accept: "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8",
          "User-Agent":
            "Mozilla/5.0 (compatible; MRrManoSiteBot/1.0; +https://mrrmano.github.io/)",
        },
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < 4) {
        await new Promise((done) => setTimeout(done, attempt * 2000));
      }
    }
  }
  throw lastError;
}

function cleanMediumUrl(value) {
  try {
    const url = new URL(value);
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return String(value).trim();
  }
}

function parseFeed(xml) {
  const items = [];
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRe.exec(xml))) {
    const block = match[1];
    const title = cleanField(block, "title");
    const link = cleanMediumUrl(cleanField(block, "link"));
    const pubDate = cleanField(block, "pubDate");
    const content = unwrapCdata(field(block, "content:encoded"));
    if (!title || !/^https?:\/\//i.test(link) || !content) continue;
    items.push({ title, link, pubDate, content });
  }
  return items;
}

/* ------------------------------------------------------------------ */
/* Slugs and dates                                                     */
/* ------------------------------------------------------------------ */

function slugify(title) {
  return String(title)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bTryHackMe\b/gi, "THM")
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019']/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isoDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function displayDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function normalizeUrl(value) {
  try {
    const url = new URL(value);
    return (url.origin + url.pathname).replace(/\/+$/, "").toLowerCase();
  } catch {
    return String(value || "")
      .split("?")[0]
      .split("#")[0]
      .replace(/\/+$/, "")
      .toLowerCase();
  }
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const NAV_ITEMS = [
  ["index.html", "Home"],
  ["projects.html", "Projects"],
  ["profiles.html", "Profiles"],
  ["experience.html", "Experience"],
  ["certifications.html", "Certifications"],
  ["writeups.html", "WriteUps"],
];

function navHtml(prefix) {
  const primary = NAV_ITEMS.map(([href, label]) => {
    if (href === "writeups.html") {
      return `              <a
                href="${prefix}${href}"
                class="p-3 text-decoration-none text-light"
                aria-current="page"
                ><u>${label}</u></a
              >`;
    }
    return `              <a
                href="${prefix}${href}"
                class="p-3 text-decoration-none text-light"
                >${label}</a
              >`;
  }).join("\n");

  return `        <nav
          class="navbar px-0 navbar-expand-lg navbar-dark"
          aria-label="Main navigation"
        >
          <button
            class="navbar-toggler"
            type="button"
            data-toggle="collapse"
            data-target="#navbarNavAltMarkup"
            aria-controls="navbarNavAltMarkup"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span class="navbar-toggler-icon"></span>
          </button>
          <div class="collapse navbar-collapse" id="navbarNavAltMarkup">
            <div class="navbar-nav mr-auto">
${primary}
            </div>
            <div class="navbar-nav">
              <a
                href="${prefix}files/Moamen-Hamed-CV.pdf"
                class="p-3 text-decoration-none text-light"
                download
                >CV</a
              >
              <a
                href="https://medium.com/@Mrrmano"
                class="p-3 text-decoration-none text-light"
                target="_blank"
                rel="noopener"
                >Blog</a
              >
            </div>
          </div>
        </nav>`;
}

function renderPost(post, content) {
  const prefix = "../../";
  const title = escapeHtml(post.title);
  const mediumUrl = escapeHtml(post.mediumUrl);
  const dateLabel = displayDate(post.pubDate);
  const iso = post.date;
  const image = post.image ? escapeHtml(post.image) : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, shrink-to-fit=no"
    />
    <title>[MRrMano]</title>
    <meta name="description" content="${TAGLINE}" />
    <meta name="author" content="Moamen Hamed (MRrMano)" />
    <meta name="theme-color" content="#080808" />
    <meta name="color-scheme" content="dark" />
    <link
      rel="canonical"
      href="${SITE}/writeups/${post.slug}/"
    />
    <link
      rel="icon"
      type="image/svg+xml"
      href="${prefix}images/favicon.svg?v=3"
    />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="[MRrMano]" />
    <meta property="og:description" content="${TAGLINE}" />
    <meta
      property="og:url"
      content="${SITE}/writeups/${post.slug}/"
    />
    ${image ? `<meta property="og:image" content="${image}" />` : ""}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="[MRrMano]" />
    <meta name="twitter:description" content="${TAGLINE}" />
    ${image ? `<meta name="twitter:image" content="${image}" />` : ""}

    <link
      rel="stylesheet"
      href="${prefix}css/bootstrap4-neon-glow.min.css"
    />
    <link rel="stylesheet" href="${prefix}css/custom.css?v=${CSS_VERSION}" />

    <link
      href="https://fonts.googleapis.com/css?family=Roboto&amp;display=swap"
      rel="stylesheet"
    />
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/font-hack/2.020/css/hack.min.css"
    />
  </head>

  <body>
    <a class="skip-link" href="#main">Skip to content</a>

    <div class="navbar-dark text-white">
      <div class="container">
${navHtml(prefix)}
      </div>
    </div>

    <main id="main" class="jumbotron bg-transparent mb-0 radius-0">
      <div class="container">
        <article class="post">
          <nav class="writeups-breadcrumb" aria-label="Breadcrumb">
            <a href="${prefix}index.html">Home</a>
            <span class="writeups-sep" aria-hidden="true">/</span>
            <a href="${prefix}writeups.html">WriteUps</a>
            <span class="writeups-sep" aria-hidden="true">/</span>
            <span aria-current="page">${title}</span>
          </nav>

          <header class="post-header">
            <h1 class="post-title">${title}</h1>
            <div class="post-meta text-mono">
              <time datetime="${iso}">${dateLabel}</time>
              <span class="writeup-dot" aria-hidden="true"></span>
              <span>${post.readingTime} min read</span>
              <span class="writeup-dot" aria-hidden="true"></span>
              <a href="${mediumUrl}" target="_blank" rel="noopener"
                >Originally on Medium</a
              >
            </div>
          </header>

          <div class="post-content">
${content}
          </div>

          <footer class="post-footer">
            <a href="${prefix}writeups.html">&larr; All write-ups</a>
            <a href="${mediumUrl}" target="_blank" rel="noopener"
              >Read on Medium &rarr;</a
            >
          </footer>
        </article>
      </div>
    </main>

    <script
      src="https://code.jquery.com/jquery-3.3.1.slim.min.js"
      integrity="sha384-q8i/X+965DzO0rT7abK41JStQIAqVgRVzpbzo5smXKp4YfRvH+8abtTE1Pi6jizo"
      crossorigin="anonymous"
    ></script>
    <script
      src="https://cdnjs.cloudflare.com/ajax/libs/popper.js/1.14.7/umd/popper.min.js"
      integrity="sha384-UO2eT0CpHqdSJQ6hJty5KVphtPhzWj9WO1clHTMGa3JDZwrnQq4sF86dIHNDz0W1"
      crossorigin="anonymous"
    ></script>
    <script
      src="https://stackpath.bootstrapcdn.com/bootstrap/4.3.1/js/bootstrap.min.js"
      integrity="sha384-JjSmVgyd0p3pXB1rRibZUAYoIIy6OrQ6VrjIEaFf/nJGzIxFDsf4x0xIM+B07jRM"
      crossorigin="anonymous"
    ></script>
  </body>
</html>
`;
}

/* ------------------------------------------------------------------ */
/* Manifest and sitemap                                                */
/* ------------------------------------------------------------------ */

async function readManifest() {
  try {
    const raw = await readFile(join(ROOT, "writeups/posts.json"), "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data.posts) ? data.posts : [];
  } catch {
    return [];
  }
}

async function updateSitemap(posts) {
  const sitemapPath = join(ROOT, "sitemap.xml");
  let existing = "";
  try {
    existing = await readFile(sitemapPath, "utf8");
  } catch {
    existing = "";
  }

  const blocks = [...existing.matchAll(/<url>[\s\S]*?<\/url>/g)].map(
    (match) => match[0],
  );
  const staticBlocks = blocks.filter(
    (block) => !/<loc>[^<]*\/writeups\//.test(block),
  );

  const postBlocks = posts.map(
    (post) => `  <url>
    <loc>${SITE}/writeups/${post.slug}/</loc>
    <lastmod>${post.date}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticBlocks, ...postBlocks].join("\n")}
</urlset>
`;
  await writeFile(sitemapPath, xml);
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  const xml = await fetchFeed();
  const items = parseFeed(xml);

  if (!items.length) {
    throw new Error(
      "The Medium feed returned no posts; keeping the site as-is.",
    );
  }

  const previous = await readManifest();
  const previousByUrl = new Map(
    previous.map((post) => [normalizeUrl(post.mediumUrl || post.url), post]),
  );
  const usedSlugs = new Set(previous.map((post) => post.slug).filter(Boolean));

  const generated = [];

  for (const item of items.slice(0, MAX_POSTS)) {
    const content = sanitizeContent(item.content);
    const baseSlug = slugify(item.title) || "writeup";
    const previousPost = previousByUrl.get(normalizeUrl(item.link));

    let slug = previousPost && previousPost.slug ? previousPost.slug : baseSlug;
    if (!previousPost) {
      let counter = 2;
      while (usedSlugs.has(slug)) {
        slug = `${baseSlug}-${counter}`;
        counter += 1;
      }
    }
    usedSlugs.add(slug);

    const post = {
      slug,
      title: item.title,
      mediumUrl: item.link,
      url: `writeups/${slug}/`,
      date: isoDate(item.pubDate),
      excerpt: excerptFrom(content),
      image: firstImage(content),
      readingTime: readingTime(content),
      pubDate: item.pubDate,
    };

    const page = renderPost(post, content);
    const dir = join(ROOT, "writeups", slug);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "index.html"), page);
    generated.push(post);
  }

  const byUrl = new Map();
  for (const post of [...previous, ...generated]) {
    const key = post.mediumUrl
      ? normalizeUrl(post.mediumUrl)
      : String(post.slug);
    byUrl.set(key, post);
  }

  const posts = [...byUrl.values()]
    .map(({ pubDate, ...post }) => post)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const manifest = {
    source: FEED,
    posts,
  };

  await mkdir(join(ROOT, "writeups"), { recursive: true });
  await writeFile(
    join(ROOT, "writeups/posts.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  await updateSitemap(posts);

  console.log(`Synced ${generated.length} post(s) from Medium:`);
  for (const post of generated) {
    console.log(`  - ${post.title} -> /${post.url}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
