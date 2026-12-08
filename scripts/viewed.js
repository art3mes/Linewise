// Reads GitHub's own "Viewed" state. We never store it: GitHub is the source of truth.
ZR.viewed = (function () {
    const SEL = ZR.SEL;
    const PAT = ZR.PATTERNS;

    function labelOf(el) {
        if (el.tagName === 'INPUT') {
            const wrap = el.closest('label');
            return el.getAttribute('aria-label') || (wrap ? wrap.textContent : '') || '';
        }
        return el.getAttribute('aria-label') || el.textContent || '';
    }

    function isOn(el) {
        if (el.tagName === 'INPUT') return el.checked;
        if (el.tagName === 'LABEL') {
            const input = el.querySelector('input[type="checkbox"]');
            if (input) return input.checked;
        }
        return el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-checked') === 'true';
    }

    function findControl(container) {
        const classic = container.querySelector(SEL.viewedClassic);
        if (classic) return classic;
        for (const el of container.querySelectorAll(SEL.viewedGeneric)) {
            if (PAT.viewedLabel.test(labelOf(el))) return el;
        }
        return null;
    }

    // GitHub's own "N / M files viewed" counter, if visible.
    function githubCounter() {
        for (const el of document.querySelectorAll(`${SEL.barSlotClassic}, [class*="toolbar" i]`)) {
            const text = el.textContent || '';
            if (text.length > 3000) continue;
            const m = PAT.filesViewed.exec(text);
            if (m) return { viewed: ZR.toInt(m[1]), total: ZR.toInt(m[2]) };
        }
        return null;
    }

    /** @returns {{ viewed: Set<string>, counter: {viewed,total}|null }} */
    function read(hints) {
        const viewed = new Set();
        const seenOnPage = new Set();
        for (const { el, path } of ZR.sources.fileContainers()) {
            if (!path) continue;
            const control = findControl(el);
            if (!control) continue;
            seenOnPage.add(path);
            if (isOn(control)) viewed.add(path);
        }
        // Files not on the page yet: trust what the page's embedded data said.
        if (hints) {
            for (const [path, isViewed] of hints) {
                if (!seenOnPage.has(path) && isViewed) viewed.add(path);
            }
        }
        return { viewed, counter: githubCounter() };
    }

    // True when an event target is (part of) a Viewed control, so we can react instantly.
    function isViewedControlEvent(target) {
        if (!(target instanceof Element)) return false;
        if (target.closest(SEL.viewedClassic) || target.closest('.js-reviewed-toggle')) return true;
        const el = target.closest('button, label, [role="checkbox"], [role="switch"], input');
        return !!el && PAT.viewedLabel.test(labelOf(el));
    }

    return { read, isViewedControlEvent };
})();
