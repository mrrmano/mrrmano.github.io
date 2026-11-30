# [MRrMano] — portfolio

A minimal, static portfolio built on a neon-glow terminal theme for
Moamen Hamed ("MRrMano").

- Live: https://mrrmano.github.io
- Name: Moamen Hamed ("MRrMano")
- Tagline: Aspiring SOC Analyst | Python Instructor | CTF Player |
  I will be something great!
- Blog: https://medium.com/@Mrrmano

## Pages

- `index.html` — home and bio
- `projects.html` — projects (coming soon)
- `profiles.html` — social and security profiles
- `experience.html` — experience and dates
- `certifications.html` — certifications and verification links
- `writeups.html` — latest Medium posts as cards
- `writeups/<slug>/` — mirrored copy of each Medium post, generated automatically
- `resources.html` — redirect to `profiles.html`
- `blog.html` — redirect to Medium
- `404.html` — custom GitHub Pages not-found page

## Files

```
website/
├── index.html
├── projects.html
├── profiles.html
├── experience.html
├── certifications.html
├── writeups.html
├── writeups/
│   ├── posts.json        generated index of mirrored posts
│   └── <slug>/
│       └── index.html    generated copy of a Medium post
├── resources.html
├── blog.html
├── 404.html
├── robots.txt
├── sitemap.xml
├── .nojekyll
├── .github/
│   └── workflows/
│       └── sync-medium.yml
├── scripts/
│   └── sync-medium.mjs   generates post pages from the Medium RSS feed
├── css/
│   ├── bootstrap4-neon-glow.min.css
│   └── custom.css
├── js/
│   └── writeups.js       renders Medium posts as WriteUps cards
├── files/
│   └── Moamen-Hamed-CV.pdf
└── images/
    ├── favicon.svg
    └── ng-background-dot.png
```

## Preview locally

```bash
cd website
python3 -m http.server 8000
```

Then open http://localhost:8000

## Deploy

The site is published with GitHub Pages from the `main` branch root of
`mrrmano/mrrmano.github.io`. Pushing to `main` redeploys it
automatically.

## Customize

- **Header:** every page uses the same static `[MRrMano]` headline with a
  blinking closing bracket, using the theme's `vim-caret` class exactly
  like darkstar7471.com. There is no JavaScript animation.
- **Headline sizing:** `css/custom.css` keeps the name at the theme's
  original 3.5rem size on desktop, on a single line, and scales it down
  on narrow screens.
- **Experience:** ordered Course Instructor, Student, then Help Desk
  Technician.
- **Tagline:** replace `Aspiring SOC Analyst | Python Instructor |
CTF Player | I will be something great!` under the heading.
- **Navigation:** Home, Projects, Profiles, Experience,
  Certifications, and WriteUps are in the left nav group; CV and Blog
  are in a second group pushed to the right with `mr-auto`. Blog opens
  the Medium profile.
- **CV:** the navbar links to `files/Moamen-Hamed-CV.pdf` with the
  `download` attribute.
- **WriteUps:** `writeups.html` renders Medium posts as a responsive
  card grid (thumbnail, title, excerpt, date, and reading time) from
  `js/writeups.js`, which fetches Medium's RSS feed through RSS2JSON
  (Medium's feed does not allow direct browser requests). Cards link to
  the local mirrored post when it exists, otherwise to Medium.
- **Medium mirror:** `scripts/sync-medium.mjs` downloads the Medium RSS
  feed and writes a matching page for every post under
  `writeups/<slug>/index.html`, plus `writeups/posts.json` and the post
  URLs in `sitemap.xml`. The GitHub Actions workflow
  `.github/workflows/sync-medium.yml` runs it every hour and on
  manual dispatch, commits any new pages, and rebuilds GitHub Pages.
  Run `node scripts/sync-medium.mjs` locally to refresh immediately.
  Example:
  `https://mrrmano.github.io/writeups/THM-Crack-the-Hash-Walkthrough-Lab/`.
- **Colors:** `css/custom.css` defines a palette inspired by
  sckull.github.io as `--ds-*` variables: background `#080808`, text
  `#f7f7f7`, muted `#b3b3b3`, dark grey `#8a8a8a`, blue accent
  `#99c0ed` with `#5d86ca` for highlights, and border `#2a2a2a`.
- **Base theme/fonts:** the theme is in
  `css/bootstrap4-neon-glow.min.css`. Roboto and Hack are loaded from
  public CDNs.

There is intentionally no footer, no Contact page, and no separate About
page.
