// Every GitHub-specific selector and text pattern lives here, so a GitHub redesign
// means editing one file. Each entry lists the classic (Rails) UI first, then
// fallbacks for the newer React "Files changed" UI.
ZR.SEL = {
    // A diff entry for one file. Classic: <div class="file" id="diff-<sha256(path)>">.
    // New UI: also anchored by id="diff-<sha256(path)>".
    fileContainer: '.file[data-tagsearch-path], copilot-diff-entry[data-file-path], [id^="diff-"]',
    fileHeader: '.file-header, [class*="DiffFileHeader"], [class*="diff-file-header"], [class*="file-header"]',
    filePathAttrs: ['data-tagsearch-path', 'data-file-path', 'data-path'],

    // The "Viewed" checkbox / toggle in each file header.
    viewedClassic: 'input.js-reviewed-checkbox',
    viewedGeneric: 'input[type="checkbox"], button, [role="checkbox"], [role="switch"], label',

    // Left file explorer.
    treeItemClassic: 'file-tree li[data-tree-entry-type="file"]',
    treeItemGeneric: '[role="tree"] [role="treeitem"]',
    treeItemPathText: '[data-filterable-item-text]',
    treeItemLabel: '.ActionList-item-label',

    // Toolbar area where GitHub shows "N / M files viewed" (classic).
    barSlotClassic: '.pr-review-tools',
    toolbar: '.pr-toolbar, .diffbar, [class*="PullRequestFilesToolbar"], [class*="toolbar" i]',

    // "Files changed" counter on the PR tabs.
    fileCountCounter: '#files_tab_counter, a[href$="/files"] .Counter, a[href$="/changes"] .Counter',

    // React apps embed their initial data as JSON here.
    embeddedData: 'script[type="application/json"][data-target$="embeddedData"]'
};

ZR.PATTERNS = {
    diffHash: /diff-([0-9a-f]{64})/,
    containerId: /^diff-[0-9a-f]{64}$/,
    // "8 changes: 4 additions & 4 deletions"
    addDel: /([\d,]+)\s+additions?\s*(?:&|and)\s*([\d,]+)\s+deletions?/i,
    // "+12 −3" (Unicode minus or hyphen)
    plusMinus: /\+\s*([\d,]+)\s*[−\-–]\s*([\d,]+)/,
    viewedLabel: /^\s*(mark (file )?as )?viewed\s*$/i,
    filesViewed: /([\d,]+)\s*\/\s*([\d,]+)\s*files?\s+viewed/i
};

ZR.toInt = function (text) {
    const n = parseInt(String(text).replace(/,/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
};
