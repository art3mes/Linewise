// F2: strike through viewed files in the left file explorer.
// Only toggles classes on GitHub's nodes; never moves or removes them.
ZR.tree = (function () {
    const SEL = ZR.SEL;
    const PAT = ZR.PATTERNS;
    const VIEWED = 'zr-viewed';
    const DIM = 'zr-dim';
    const LABEL = 'zr-label';

    function treeItems() {
        const set = new Set(document.querySelectorAll(SEL.treeItemClassic));
        for (const el of document.querySelectorAll(SEL.treeItemGeneric)) {
            // Skip folders: they contain other tree items.
            if (!el.querySelector('[role="treeitem"]') && el.getAttribute('data-tree-entry-type') !== 'directory') {
                set.add(el);
            }
        }
        return Array.from(set);
    }

    function basename(path) {
        return path.split('/').pop();
    }

    function pathOfItem(item, byBasename) {
        const hidden = item.querySelector(SEL.treeItemPathText);
        if (hidden && hidden.textContent.trim()) return hidden.textContent.trim();

        let m = PAT.diffHash.exec(item.id || '');
        if (!m) {
            const link = item.querySelector('a[href*="#diff-"]');
            if (link) m = PAT.diffHash.exec(link.getAttribute('href'));
        }
        if (m) {
            const p = ZR.sources.pathFromHash(m[1]);
            if (p) return p;
        }
        // Last resort: match the visible name, but only if it is unique in the PR.
        const name = (item.getAttribute('aria-label') || item.textContent || '').trim();
        const matches = byBasename.get(name);
        return matches && matches.length === 1 ? matches[0] : null;
    }

    function labelOf(item, path) {
        const label = item.querySelector(SEL.treeItemLabel);
        if (label) return label;
        const name = basename(path);
        // Deepest element whose own text is the file name.
        const all = item.querySelectorAll('span, a, div');
        for (let i = all.length - 1; i >= 0; i--) {
            if (all[i].textContent.trim() === name) return all[i];
        }
        return item;
    }

    function setClass(el, cls, on) {
        if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
    }

    function render(viewed, files, settings) {
        const byBasename = new Map();
        for (const f of files) {
            const name = basename(f.path);
            if (!byBasename.has(name)) byBasename.set(name, []);
            byBasename.get(name).push(f.path);
        }
        for (const item of treeItems()) {
            const path = pathOfItem(item, byBasename);
            if (!path) continue;
            const label = labelOf(item, path);
            const isViewed = viewed.has(path);
            setClass(label, LABEL, true);
            setClass(label, VIEWED, settings.strikethrough && isViewed);
            setClass(item, DIM, settings.dimViewed && isViewed);
        }
    }

    function clear() {
        document.querySelectorAll(`.${VIEWED}, .${DIM}`).forEach((el) => {
            el.classList.remove(VIEWED, DIM);
        });
    }

    return { render, clear };
})();
