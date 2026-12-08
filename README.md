<p align="center">
  <img src="images/icon-128.png" width="96" height="96" alt="LineWise icon">
</p>

<h1 align="center">LineWise for GitHub</h1>

<p align="center">
  <b>Pull request review progress by lines of code, not files.</b><br>
  A Chrome extension for GitHub's "Files changed" page.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0-3fb950" alt="Version 1.0">
  <img src="https://img.shields.io/badge/manifest-v3-blue" alt="Manifest V3">
  <img src="https://img.shields.io/badge/data%20collected-none-success" alt="No data collected">
</p>

---

GitHub shows how many **files** you've marked as viewed. But a 20-line file and a 980-line file
aren't the same amount of work. Mark the small one as viewed and GitHub says you're 50% done,
when you've reviewed 2% of the code. LineWise shows the real number.

![LineWise compares GitHub's 50% by files with 2% by lines](store-assets/screenshot-1-lines-vs-files.png)

## Features ✨

- **Line progress bar**: sits next to GitHub's "N / M files viewed" and weighs every file by its lines.
  - Count **added + deleted** lines (default) or **added lines only**, switchable in the popup.
  - Hover the bar for the full breakdown: changed lines, added lines and files viewed.
  - Updates the moment you tick or untick *Viewed*. If GitHub un-views a file after a new push,
    the bar goes back down too.
- **Strike viewed files**: files you've viewed are crossed out in the left file tree.
- **Dim viewed files**: viewed files fade out so what's left stands out.
- **Live settings**: changes apply instantly, no page refresh.
- **Fits in**: uses GitHub's own colours, so it follows light, dark and dimmed themes.

![Viewed files crossed out in GitHub's file tree](store-assets/screenshot-2-file-tree.png)

## Installation 🚀

**Chrome Web Store:** coming soon.

**From source:**

1. Clone this repository:
   ```bash
   git clone https://github.com/art3mes/Linewise.git
   ```
2. Open `chrome://extensions/` in Chrome and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the cloned folder.
4. Open any pull request's **Files changed** tab.

## Private repositories 🔒

Large pull requests load their files in pieces. For public repositories LineWise fills in the
missing line counts from GitHub's public API. For **private** repositories it needs a token to do
that; without one, it counts the files loaded on the page so far and marks the number with `≈`.

To add one: open the LineWise popup → **Private Repositories** → paste a
[fine-grained token](https://github.com/settings/personal-access-tokens/new) with read-only
**Pull requests** access → **Save**. The token stays in your browser and is only ever sent to
`api.github.com`.

## Privacy

LineWise collects nothing: no analytics, no tracking, no server. Your *Viewed* state stays on
GitHub; LineWise only reads it. Full details in [PRIVACY.md](PRIVACY.md).

## Development 🛠️

No build step. Edit the files, then click reload on `chrome://extensions/`.

```
manifest.json
popup/            settings popup
scripts/
  settings.js     defaults and storage
  selectors.js    every GitHub selector and text pattern (start here when GitHub changes its page)
  route.js        detects PR "Files changed" pages and in-page navigation
  progress.js     pure progress maths (unit-tested)
  sources.js      line counts: page data, then page headers, then GitHub's API
  viewed.js       reads GitHub's Viewed checkboxes
  render-bar.js   the progress bar
  render-tree.js  the file tree strikethrough
  main.js         wiring and render loop
styles/content.css
tests/            node --test tests/
```

To build the Chrome Web Store package, zip `manifest.json`, `images/icon-*.png` (16, 32, 48, 128),
`popup/`, `scripts/` and `styles/` with `manifest.json` at the root of the zip.

## Contributing 🤝

Issues and pull requests are welcome on the [issues page](https://github.com/art3mes/Linewise/issues).
GitHub changes its pages from time to time; if the bar or the strikethrough stops showing up, an
issue with the PR's URL helps a lot.

---

*Made by art3mes, who also made [ZenChess](https://github.com/art3mes/ZenChess).*
