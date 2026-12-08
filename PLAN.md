# LineWise for GitHub: Line-Weighted Review Progress for GitHub (Plan)

> **Status (2026-12-07):** Phases 1-5 built. Tested by injecting the scripts into a public PR
> (react/react#31200, classic UI, logged out, with simulated Viewed checkboxes): totals match the
> API (22 files / 748 lines), ticking files updates bar + strikethrough live, count-mode and toggles
> work, API fallback works, private repo without token fails cleanly. Unit tests pass (run in-browser;
> Node isn't installed). **Not yet verified:** the signed-in React "Files changed" UI and in-page
> (no reload) navigation. Selectors for it are best-effort fallbacks in `scripts/selectors.js`.

> Name **LineWise for GitHub** (formerly the working name LineWise), a sibling of ZenChess (same author `art3mes`, same popup look).
> Chrome extension, Manifest V3, plain JS, no build step (same as ZenChess).

---

## 1. Problem & goals

GitHub's PR "Files changed" page shows **"N / M files viewed"**. That counts every file the same, so a
20-line file and a 980-line file each count as 50%.

| # | Feature | Behaviour |
|---|---------|-----------|
| F1 | **Line-weighted progress bar** | `reviewed lines / total lines`, where a file's lines count as "reviewed" once its **Viewed** checkbox is ticked. Example: 20 + 980 lines, only the 20-line file viewed → **2%**, not 50%. |
| F2 | **Strikethrough in file tree** | Each file marked Viewed gets its name struck through (and dimmed) in the left file explorer. Unticking it removes the strike. |

**Non-goals (v1):** tracking partial review inside a file, syncing across devices (GitHub already stores
"Viewed" per user), any server or analytics.

---

## 2. Key definitions

- **Weight of a file** (setting, default = *Additions + Deletions*):
  - `additions + deletions` (matches GitHub's "changes" number; default)
  - `additions only` (what you described as "new code"; a pure-deletion file then weighs 0)
- **Reviewed** = GitHub's own "Viewed" state. We never store it: GitHub is the source of truth, so it
  survives reloads and devices for free, and GitHub's auto-unview (when a file changes after you viewed
  it) is respected automatically.
- **Progress** = `Σ weight(viewed files) / Σ weight(all files)`.
- **Edge cases**
  - Binary / image / pure rename (0 lines): weight 0. Shown as "0 lines", still struck through.
  - All files weigh 0 (rename-only PR): fall back to file-count progress, label says so.
  - Huge or generated diffs ("Load diff" collapsed): line counts still come from the data source (§4),
    so they count correctly even if never expanded.
  - File filters (by extension, "hide viewed", owned-by-me): v1 uses **the whole PR**, not the
    filtered set. A later option could follow the filter.
  - "Changes from commit X" views (subset of commits): use whatever file list the page shows; label
    the bar "(commit range)".

---

## 3. GitHub page landscape (what we must handle)

GitHub currently serves **two** Files-changed UIs, and we must support both:

| | Classic (Rails / Catalyst) | New React "Files changed" experience |
|---|---|---|
| URL | `/{o}/{r}/pull/{n}/files` | `/{o}/{r}/pull/{n}/files` and `/{o}/{r}/pull/{n}/changes` |
| Seen by | logged-out users, users who opted out | most signed-in users (default since 2025) |
| File entry | `copilot-diff-entry[data-file-path]` > `.file[data-tagsearch-path]` (**verified**) | React component, diff headers with `+X −Y` stats |
| Anchor id | `diff-<sha256(path)>` (**verified**: `diff-70dce52c…` = sha256 of the path) | same hash scheme used in anchors / tree item ids (to verify) |
| Line count | `.file-header .diffstat` text (= total changes, **verified**), tooltip has "X additions & Y deletions" | header text `+X −Y`; plus embedded JSON (to verify) |
| Viewed | `input.js-reviewed-checkbox` (checked) | "Viewed" toggle button (`aria-pressed` / checked state) |
| File tree | `<file-tree>` with `a[href="#diff-<hash>"]` items | `[role=tree]` > `[role=treeitem]` |
| Loading | files arrive in **batches** (lazy `include-fragment`), so big PRs aren't fully in the DOM | headers virtualised / lazy; embedded data has the full list |

**Implication:** we can't just count DOM headers; large PRs would be incomplete. The design uses a
layered data source (§4) and only relies on the DOM for the *Viewed state* and *where to draw*.

> Verification note: I inspected a public PR logged out (classic UI). The new React UI needs a signed-in
> session, so **Phase 0** is a short spike to confirm its selectors and embedded JSON before coding.

---

## 4. Architecture

### 4.1 Layered sources

```
            ┌──────────────────────────┐
            │  FileStats provider      │  path → {additions, deletions}
            │  1. React embedded JSON  │  (complete, instant; new UI)
            │  2. DOM file headers     │  (classic; may be partial)
            │  3. REST API fallback    │  (complete; used when 1 fails or 2 is partial)
            └────────────┬─────────────┘
                         │
┌──────────────────┐     ▼
│ ViewedState      │──► Progress model ──► ProgressBar renderer
│ (DOM, live)      │         │
└──────────────────┘         └──────────► FileTree strikethrough renderer
```

- **Source 1, React embedded JSON**: `script[data-target="react-app.embeddedData"]` on the new UI.
  Expected to hold a per-file summary list (path, linesAdded, linesDeleted, maybe viewed state).
  Phase 0 confirms the field names.
- **Source 2, DOM headers** (classic): parse each header's tooltip / `aria-label`
  ("56 changes: 50 additions & 6 deletions"). Mark the result `partial` if the PR's total file count
  (from the tab counter "Files changed 42") > headers found.
- **Source 3, REST API**: `GET https://api.github.com/repos/{o}/{r}/pulls/{n}/files?per_page=100&page=k`
  (paginate; API caps at 3000 files). Works for **public repos without a token** (60 req/h per IP).
  **Private repos:** optional fine-grained PAT (read-only "Pull requests") that *you* paste into the
  options page; stored in `chrome.storage.local` (never sync), sent only to `api.github.com`.
  Without a token on a private repo we fall back to source 2 and show "partial, scroll to load all files".
- **Cache**: `chrome.storage.session` keyed by `{o}/{r}#{n}@{headSha}` so we don't refetch on every
  tab switch; invalidated when the head SHA changes.

### 4.2 Viewed state (always DOM)

- Classic: `.js-reviewed-checkbox` → `checked`, path from closest `[data-tagsearch-path]`.
- New UI: Viewed button state → path from the owning diff header.
- For files **not yet rendered** in classic UI: GitHub collapses viewed files and the tree/toolbar still
  knows them. Fallback: the toolbar's "N / M files viewed" counter is used as a sanity check; if our
  count of viewed files < N, show a subtle "≈" and a tooltip "some viewed files not loaded yet".
- If source 1 includes viewed state, use it for the initial render, then let live DOM events override.

### 4.3 Reactivity

- One `MutationObserver` on the diff container + file tree (not all of `document.body` like ZenChess:
  GitHub's DOM is huge, so we narrow the scope after locating the containers).
- Plus a delegated `change`/`click` listener for the Viewed controls → instant update.
- All updates go through a `scheduleRender()` batched with `requestAnimationFrame` (no thrash).
- Re-entrancy guard: our own DOM writes must not retrigger the observer (ignore mutations inside
  `[data-linewise]` nodes; class toggles only, no node churn).

### 4.4 SPA navigation

GitHub navigates without reloads (Turbo + React router). Content script therefore matches
`https://github.com/*` and:
- listens to `turbo:load`, `turbo:render`, `popstate`, and a cheap URL-change check in the observer;
- activates only when the path matches `^/[^/]+/[^/]+/pull/\d+/(files|changes)`;
- tears down (disconnect observers, remove bar) when leaving.

### 4.5 Path ↔ tree item matching

Compute `sha256(path)` with `crypto.subtle.digest` once per file and map to
`#diff-<hash>` links / ids in the tree. Fallback: match on tree item text + parent folders (`aria-label`
or `title` with the full path). Handles renames (`old → new`) by using the new path.

---

## 5. UI design

### 5.1 In-page progress bar (on GitHub)

- **Placement:** right next to GitHub's native "N / M files viewed" in the sticky PR toolbar, so it
  stays visible while scrolling. Fallback: a thin 4px bar pinned under the toolbar.
- **Content:** `▓▓▓░░░░░░░  2%  ·  20 / 1,000 lines`. Tooltip with breakdown:
  `Viewed: 1 file, 20 lines · Remaining: 1 file, 980 lines · Mode: additions + deletions`.
- **Look:** native Primer CSS variables (`--fgColor-success`, `--bgColor-neutral-muted`,
  `--borderColor-default`) so it fits light, dark, dimmed, and high-contrast themes automatically.
  Smooth `width` transition (200ms). At 100% it turns solid green with a ✓.
- **Accessibility:** `role="progressbar"`, `aria-valuenow/min/max`, `aria-valuetext="2% of lines reviewed"`.

### 5.2 File tree strikethrough

```css
.linewise-viewed .linewise-label {
  text-decoration: line-through;
  text-decoration-thickness: 1.5px;
  opacity: .55;
}
```
- Applied by toggling one class on the tree item, so no DOM restructuring that could break GitHub's
  React tree.
- Optional (setting): small ✓ icon instead of / in addition to the strike.
- Folders: optional "all files inside viewed → strike folder too" (setting, default off).

### 5.3 Popup (copy of the ZenChess layout)

Same structure as `chess/popup/*`: dark header with logo + status pill, subtitle, card list with
switches, footer. Restyled for GitHub:

| ZenChess | LineWise |
|---|---|
| header `#312e2b`, accent `#81b64c` | header `#24292f` (GitHub dark), accent `#2da44e` (GitHub green) |
| "Active & Defending" | "Active on GitHub" / "Paused" |
| "Focus on the board…" | "Review the lines, not just the files." |
| "Refresh chess.com to reflect changes." | changes apply **live** (via `storage.onChanged`), footer shows version + link |

Cards:
1. **Line progress bar** (switch): show the line-weighted bar.
2. **Strikethrough viewed files** (switch).
3. **Count mode** (segmented control): *Additions + Deletions* | *Additions only*.
4. **Dim viewed files** (switch): opacity on top of the strike.
5. *(advanced, collapsible)* **GitHub token for private repos**: password field + "Test" button +
   explainer of why it's optional. (Or put it in a separate `options.html`; see §9 Q3.)

Optional nice touch: when the popup is opened on a PR files tab, show a mini summary card
("This PR: 2% · 20 / 1,000 lines"), obtained by messaging the content script.

---

## 6. Folder structure

```
linewise/
├── manifest.json
├── images/            icon-16/32/48/128.png  (new icon: checklist / magnifier in GitHub green)
├── popup/
│   ├── popup.html
│   ├── popup.css      (forked from chess/popup/popup.css)
│   └── popup.js
├── scripts/           (loaded in order via manifest; share one scope, no bundler)
│   ├── settings.js    defaults, load, onChanged
│   ├── selectors.js   ALL GitHub selectors for both UIs, in one place
│   ├── route.js       URL matching, SPA navigation hooks, setup/teardown
│   ├── sources.js     embedded JSON, DOM headers, REST API, cache
│   ├── viewed.js      viewed-state reader + listeners
│   ├── progress.js    pure computeProgress(files, viewedSet, mode)  ← unit-tested
│   ├── render-bar.js
│   ├── render-tree.js
│   └── main.js        wiring, observer, scheduleRender
├── styles/content.css
├── tests/progress.test.js   (node --test, zero deps)
├── README.md
├── PRIVACY.md
└── .gitignore         (*.zip)
```

### Manifest sketch

```json
{
  "manifest_version": 3,
  "name": "LineWise for GitHub",
  "version": "1.0",
  "author": "art3mes",
  "description": "See GitHub PR review progress by lines of code, not files, and strike through files you've viewed.",
  "icons": { "16": "images/icon-16.png", "32": "images/icon-32.png", "48": "images/icon-48.png", "128": "images/icon-128.png" },
  "content_scripts": [{
    "matches": ["https://github.com/*"],
    "js": ["scripts/settings.js", "scripts/selectors.js", "scripts/route.js", "scripts/sources.js",
           "scripts/viewed.js", "scripts/progress.js", "scripts/render-bar.js",
           "scripts/render-tree.js", "scripts/main.js"],
    "css": ["styles/content.css"],
    "run_at": "document_idle"
  }],
  "action": { "default_popup": "popup/popup.html", "default_title": "LineWise Settings" },
  "permissions": ["storage"]
}
```
- `api.github.com` sends permissive CORS, so the content script can call it **without** a
  `host_permissions` entry. Fewer permissions means a smoother Chrome Web Store review. If CORS with the
  `Authorization` header misbehaves, move the fetch into a service worker and add
  `"host_permissions": ["https://api.github.com/*"]`.
- No `tabs`, no `activeTab`, no remote code.

---

## 7. Implementation phases

| Phase | Work | Done when |
|---|---|---|
| **0. Spike** (½ day) | Signed-in inspection of the new React UI on a real PR: embedded JSON shape, Viewed button, tree item ids, toolbar slot. Fill in `selectors.js`. | Selector table in §3 has no "to verify" left. |
| **1. Skeleton** | Folder, manifest, icons, popup forked from ZenChess with the new cards + settings storage. | Loads unpacked; popup toggles persist. |
| **2. Data layer** | `route.js`, `sources.js` (all 3 sources + cache), `progress.js` + unit tests. | Console logs correct totals on small, large (300+ files), and private PRs. |
| **3. F1 progress bar** | `viewed.js`, `render-bar.js`, observer + rAF batching. | Bar updates instantly on tick/untick; correct for the 20/980 example (2%). |
| **4. F2 strikethrough** | `render-tree.js`, hash mapping, CSS. | Tree strikes/un-strikes live; survives tree collapse/expand and filtering. |
| **5. Polish** | Live settings, dark mode, a11y, count-mode switch, "partial" indicator, SPA teardown, popup PR summary. | Test matrix (§8) all green. |
| **6. Ship** | README, PRIVACY.md (incl. token handling), screenshots 1280×800, promo tile, zip, Web Store listing, permissions justification. | Submitted. |

---

## 8. Test matrix (manual) + automated

**Automated:** `node --test tests/` for `computeProgress`: empty PR, all-zero weights, additions-only
mode, rounding (never shows 100% unless everything is viewed; never 0% if anything with weight is viewed),
huge numbers formatting.

**Manual on real PRs:**
- [ ] Your 20 + 980 example → 2% / 100%
- [ ] Small PR (≤ 5 files), new UI and classic UI
- [ ] Large PR (300+ files, lazy loading) → totals complete via API / embedded JSON
- [ ] Private repo with and without token
- [ ] Renamed, deleted, binary, image, generated/collapsed files
- [ ] Unified vs split view; "Hide whitespace"
- [ ] Light / dark / dimmed / high-contrast themes
- [ ] SPA nav: Conversation → Files → Commits → Files; browser back/forward
- [ ] File gets auto-unviewed after a new push → bar drops, strike removed
- [ ] Toggle settings in popup while PR open → applies live
- [ ] Performance: no visible lag ticking files on a 1000-file PR

---

## 9. Risks & mitigations

| Risk | Mitigation |
|---|---|
| GitHub changes DOM/class names (it happens often) | All selectors in `selectors.js`, multiple fallbacks per item, feature-detect both UIs, fail **silently** (no bar rather than a wrong bar). |
| Classic UI lazy-loads files → wrong totals | API / embedded JSON for totals; "partial" indicator otherwise. |
| API rate limit (60/h unauthenticated) | Cache per head SHA in session storage; only fetch when DOM data is partial. |
| Breaking GitHub's React tree by editing its DOM | Only toggle classes / add one sibling node; never move or remove GitHub nodes. |
| Token security | Optional, `storage.local` only, sent only to `api.github.com`, documented in PRIVACY.md, recommend fine-grained read-only token. |
| Observer cost on huge pages | Scoped observers + rAF batching + attribute filter. |

---

## 10. Decisions

1. **Name**: "LineWise for GitHub" (the store already has "gitreview", so "Git Review" was dropped).
2. **Weight**: both modes ship, switchable in the popup (*Additions + Deletions* | *Additions only*).
   Default: Additions + Deletions. The bar's tooltip always shows both numbers, e.g.
   `20 / 1,000 changed lines · 18 / 950 added lines`, so you can see either view at a glance.
3. **Private repos**: optional token field (default plan; can drop it if store review complains).
4. **File filters**: progress always covers the whole PR (default plan).
5. Git repo / publishing setup: deferred, not part of this plan.
