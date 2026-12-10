// F1: the line-weighted progress bar.
// Sits right before GitHub's own "N / M files viewed" counter, laid out the same way
// (text on top, bar underneath). Falls back to the start of the PR toolbar, then to a
// small floating pill in the bottom-right corner.
ZR.bar = (function () {
    let root = null;
    let lastKey = '';

    function build() {
        root = document.createElement('div');
        root.className = 'zr-bar';
        root.setAttribute('data-linewise', '');
        root.setAttribute('role', 'progressbar');
        root.setAttribute('aria-valuemin', '0');
        root.setAttribute('aria-valuemax', '100');
        root.innerHTML =
            '<span class="zr-bar-label"></span>' +
            '<span class="zr-bar-track"><span class="zr-bar-fill"></span></span>';
        return root;
    }

    // The block holding GitHub's "N / M files viewed" text and its progress bar:
    // the deepest element with that text, widened only while its parent holds exactly
    // the same text (so we stop before the row that also has "Review changes").
    function githubCounterBlock() {
        const scope = document.querySelector(ZR.SEL.toolbar) || document.body;
        let leaf = null;
        for (const el of scope.querySelectorAll('span, div, summary, button, a')) {
            if (el.closest('[data-linewise]')) continue;
            const text = el.textContent || '';
            if (text.length > 80 || !ZR.PATTERNS.filesViewed.test(text)) continue;
            if (!leaf || leaf.contains(el)) leaf = el;
        }
        if (!leaf) return null;
        const norm = (el) => (el.textContent || '').replace(/\s+/g, '');
        let block = leaf;
        while (block.parentElement && block.parentElement !== scope &&
               norm(block.parentElement) === norm(block) &&
               !block.parentElement.matches(ZR.SEL.barSlotClassic)) {
            block = block.parentElement;
        }
        return block;
    }

    function place(cls, parent, before) {
        root.classList.toggle('zr-floating', cls === 'floating');
        if (root.parentElement !== parent || root.nextElementSibling !== before) {
            parent.insertBefore(root, before);
        }
    }

    let cachedBlock = null;

    function mount() {
        if (!root) build();
        // Already sitting right before GitHub's counter: nothing to do.
        if (cachedBlock && cachedBlock.isConnected && root.nextElementSibling === cachedBlock) return;
        const block = cachedBlock = githubCounterBlock();
        if (block && block.parentElement) {
            place('inline', block.parentElement, block);
            return;
        }
        const slot = document.querySelector(ZR.SEL.barSlotClassic);
        if (slot) {
            place('inline', slot, slot.firstChild);
        } else {
            place('floating', document.body, null);
        }
    }

    function tooltip(p, stats) {
        const fmt = ZR.formatNumber;
        const lines = [
            `Reviewed by lines: ${p.percent}%`,
            `Changed lines (added + deleted): ${fmt(p.changed.done)} / ${fmt(p.changed.total)}`,
            `Added lines only: ${fmt(p.added.done)} / ${fmt(p.added.total)}`,
            `Files viewed: ${p.filesViewed} / ${p.fileCount}`,
            `Counting: ${p.mode === 'additions' ? 'added lines only' : 'added + deleted lines'}`
        ];
        if (p.byFiles) lines.push('No line changes in this PR, so progress counts files.');
        if (stats.partial) {
            lines.push(stats.loading
                ? 'Some files are still loading; totals may grow.'
                : 'Only files loaded on the page are counted. Scroll to load the rest' +
                  (stats.apiError ? ', or add a GitHub token in LineWise settings (private repo?).' : '.'));
        }
        return lines.join('\n');
    }

    function render(p, stats, counter) {
        if (!stats.files.length) {
            remove();
            return;
        }
        mount();
        // GitHub says more files are viewed than we can see (lazy-loaded files).
        const approx = stats.partial || (counter && counter.viewed > p.filesViewed);
        const fmt = ZR.formatNumber;
        const unit = p.byFiles ? 'files' : (p.mode === 'additions' ? 'added lines' : 'lines');
        const done = p.byFiles ? p.filesViewed : p.done;
        const total = p.byFiles ? p.fileCount : p.total;
        const label = `${approx ? '≈ ' : ''}${p.percent}% · ${fmt(done)} / ${fmt(total)} ${unit}`;
        const title = tooltip(p, stats);

        const key = [label, title, p.ratio].join('|');
        if (key === lastKey && root.isConnected) return;
        lastKey = key;

        root.querySelector('.zr-bar-fill').style.width = `${Math.min(100, p.ratio * 100)}%`;
        root.querySelector('.zr-bar-label').textContent = label;
        root.title = title;
        root.setAttribute('aria-valuenow', String(p.percent));
        root.setAttribute('aria-valuetext', `${p.percent}% of ${unit} reviewed`);
        root.classList.toggle('zr-complete', p.complete);
        root.classList.toggle('zr-approx', !!approx);
    }

    function remove() {
        if (root && root.parentElement) root.remove();
        lastKey = '';
    }

    function current() { return root; }

    return { render, remove, current };
})();
