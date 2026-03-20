# Full Fact Browser Extension

> [!NOTE]
> This project is not affiliated with or endorsed by
> [Full Fact](https://fullfact.org). It is a concept/prototype only.

Tells you when a page you're visiting has been fact-checked by
[Full Fact](https://fullfact.org). Highlights the quoted text, shows the
verdict, and links to the article. Works on Chrome, Firefox, and Edge.

![Banner showing a fact-check alert](docs/screenshots/banner.png)

![Expanded panel showing claims and verdicts](docs/screenshots/banner-expanded.png)

## Getting started

```bash
pnpm install
pnpm dev          # starts WXT dev server with HMR
```

Load it in Chrome:

1. Go to `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked" and select `.output/chrome-mv3`

Run `just` to see all available commands.

## How it works

The content script runs on every page. It checks the URL (domain + path,
ignoring query strings) against fact-check data. On a match, it:

- Highlights quoted claim text on the page
- Shows a fixed banner with the article title and author
- Opens a claims panel on click with each claim, verdict, and a link

A MutationObserver picks up text loaded after the initial render (live
blogs, lazy-loaded content) and highlights new matches as they appear.

The banner sits in a Shadow DOM so its styles can't leak into or be
affected by the page. Highlights and tooltips go in the page DOM because
they need to wrap the page's own text nodes.

## Data

Fact-check data is a pre-transformed JSON array of entries keyed by
sighting URL, bundled in `public/data/fact-checks.json`. The provider
(`src/data/provider.ts`) loads it at runtime and builds a lookup map.
In production, swap the fetch URL for the API endpoint.

## Testing

Tests live next to the files they test.

```bash
just test             # run once
just test-watch       # watch mode
just coverage         # with coverage report
just lint             # oxlint, oxfmt, tsc, yamllint (via prek)
```

## Licence

MIT
