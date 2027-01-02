# TechBrief

**Today in tech, briefly.** TechBrief is a news reader that brings headlines and short summaries from ten tech publishers into one quiet page, with links to the original stories. It needs no account, no framework and no build step.

**Live site:** https://techbrief.ayushrathour.site

## Features

### Reading

- A front page with one featured story and four more picks.
- A latest-news list that grows 12 stories at a time, and a short "More headlines" list.
- A story page with a preview, up to four related stories and a link to the publisher.
- Share a story through the device's share sheet, or copy its link where sharing isn't available.

### Finding

- Search across headlines and summaries. One or two letters match whole words only; longer searches match the start of a word.
- Filter by publisher or by topic.
- Automatic topics: AI, Apple, Google, Microsoft, Security, Phones, Gaming, Chips, Cars & EVs, Space, Social media and Business.

### Personal

- Pick topics and sources to shape the front page.
- Save stories with the bookmark, and undo a removal.
- Everything stays in your browser.

### Design

- Layouts for phones, tablets and desktops.
- A reading progress bar on story pages.
- A short entrance animation, turned off when the device asks for reduced motion.

## Sources

BBC, The Verge, TechCrunch, Ars Technica, Wired, Tom's Hardware, BleepingComputer, The Register, 9to5Mac and Android Authority.

## Tech stack

| Part                                  | Used for                                             |
| ------------------------------------- | ---------------------------------------------------- |
| HTML, CSS, JavaScript                 | The whole app                                        |
| [Lucide](https://lucide.dev/) 0.460.0 | Icons (loaded from jsDelivr, or drawn inline as SVG) |
| Web Animations API                    | Entrance animation, built into the browser           |
| [rss2json](https://rss2json.com/)     | Service that turns publisher feeds into JSON         |
| Inter (Google Fonts)                  | Typography                                           |

Lucide is the only third-party library.

## How it works

1. Stories from your last visit are shown straight away from local storage.
2. The browser requests all ten feeds through rss2json.
3. Each story is cleaned, summarised, given a preview and tagged by keywords.
4. New stories are merged with earlier ones. A newer copy of a story replaces the old one.
5. The list is sorted newest first, limited to 100 and stored for the next visit.

## How long stories are kept

| Kind                       | Kept for                                               |
| -------------------------- | ------------------------------------------------------ |
| Feed stories               | Up to 15 days after publication, within the newest 100 |
| Saved (bookmarked) stories | Until you remove them or clear the site's data         |

Because of the 100-story limit, busy feeds can push a story out before 15 days. If a feed fails to refresh, its earlier stories are kept even if they are older.

## Offline use

`service-worker.js` uses the network first for the site's own files and falls back to cached copies. Fonts and Lucide are cached after they are fetched. Saving a story also tries to cache its picture. The first visit must be online.

## Project structure

| File                                          | Purpose                                                    |
| --------------------------------------------- | ---------------------------------------------------------- |
| `index.html`                                  | Home page, story reader and preferences panel              |
| `legal.html`                                  | Content ownership, data and removal information            |
| `style.css`                                   | Styles for both pages                                      |
| `script.js`                                   | Feed loading, rendering, routing, search and saved stories |
| `service-worker.js`                           | Offline caching                                            |
| `manifest.webmanifest`                        | Settings for installing the site as an app                 |
| `favicon.svg`, `icon-192.png`, `icon-512.png` | Site and app icons                                         |
| `maskable-512.png`                            | App icon for devices that crop icons into shapes           |
| `apple-touch-icon.png`                        | Home screen icon on Apple devices                          |
| `og-image.png`                                | Link preview picture (1200 × 630)                          |
| `README.md`                                   | This file                                                  |

## Running locally

Serve the folder over HTTP. Opening `index.html` as a file won't run the service worker.

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Customising

| To change                      | Edit                                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Sources                        | `feeds` in `script.js`, then the source lists and "ten publishers" text in `index.html`, `legal.html` and this file |
| Topics and their keywords      | `topics` in `script.js`                                                                                             |
| Story limit                    | `MAX` in `script.js`                                                                                                |
| How long feed stories are kept | `cutoff` in `load()` in `script.js`                                                                                 |
| Colours and corner radius      | The variables under `:root` in `style.css`                                                                          |

## Deployment

Upload the folder to any static host; no build command is needed. On a different domain, update the canonical and Open Graph URLs in both HTML files. Keep every file listed in `FILES` in `service-worker.js`, or the service worker will not install.

## Browser storage

| Name                  | Holds                        |
| --------------------- | ---------------------------- |
| `techbrief-news`      | Recent feed stories          |
| `techbrief-saved`     | Saved stories                |
| `techbrief-profile`   | Chosen topics and sources    |
| `tb-shell-v1` (cache) | Site files, fonts and Lucide |
| `tb-saved` (cache)    | Pictures of saved stories    |

## Privacy

There are no accounts, and the site's code adds no ads or analytics. The browser does connect to rss2json, Google Fonts, jsDelivr and publishers' picture hosts. See [`legal.html`](legal.html).

## Known limitations

- Stories depend on rss2json and each publisher, so they can be delayed or missing, and service limits may apply.
- Topic tags and related stories are automatic and can be wrong.
- One slow feed can delay the whole refresh.
- Removing a saved story does not delete its cached picture.

## Content

Headlines, summaries, pictures, names and logos belong to their publishers or other rights holders.

## Author

Developed by [Ayush Rathour](https://ayushrathour.site).
