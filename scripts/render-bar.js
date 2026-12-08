// F1: the line-weighted progress bar.
// Sits in GitHub's PR toolbar next to "N / M files viewed" when that slot exists,
// otherwise floats as a small pill in the bottom-right corner.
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
            '<span class="zr-bar-track"><span class="zr-bar-fill"></span></span>' +
            '<span class="zr-bar-label"></span>';
        return root;
    }

    function mount() {
        if (!root) build();
        const slot = document.querySelector(ZR.SEL.barSlotClassic);
        if (slot) {
            if (root.parentElement !== slot) {
                root.classList.remove('zr-floating');
                slot.prepend(root);
            }
        } else if (root.parentElement !== document.body) {
            root.classList.add('zr-floating');
            document.body.appendChild(root);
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
