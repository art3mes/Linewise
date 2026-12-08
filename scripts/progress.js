// Pure progress math. No DOM access, so it can be unit-tested with Node.
(function (root) {
    function lines(file) {
        return {
            added: Math.max(0, file.additions | 0),
            deleted: Math.max(0, file.deletions | 0)
        };
    }

    // Shown percentage: never 100% unless everything is done, never 0% once something is done.
    function displayPercent(ratio) {
        if (!(ratio > 0)) return 0;
        if (ratio >= 1) return 100;
        return Math.min(99, Math.max(1, Math.round(ratio * 100)));
    }

    /**
     * @param files  [{path, additions, deletions}]
     * @param viewed Set of viewed paths
     * @param mode   'changes' (additions + deletions) or 'additions'
     */
    function computeProgress(files, viewed, mode) {
        const changed = { done: 0, total: 0 };
        const added = { done: 0, total: 0 };
        let filesViewed = 0;

        for (const file of files) {
            const { added: a, deleted: d } = lines(file);
            const isViewed = viewed.has(file.path);
            changed.total += a + d;
            added.total += a;
            if (isViewed) {
                filesViewed++;
                changed.done += a + d;
                added.done += a;
            }
        }

        const active = mode === 'additions' ? added : changed;
        // Nothing to weigh (e.g. a rename-only PR): fall back to counting files.
        const byFiles = active.total === 0;
        const ratio = byFiles
            ? (files.length ? filesViewed / files.length : 0)
            : active.done / active.total;

        return {
            mode: mode === 'additions' ? 'additions' : 'changes',
            ratio,
            percent: displayPercent(ratio),
            done: active.done,
            total: active.total,
            byFiles,
            filesViewed,
            fileCount: files.length,
            changed,
            added,
            complete: files.length > 0 && filesViewed === files.length
        };
    }

    function formatNumber(n) {
        return Number(n).toLocaleString('en-US');
    }

    const api = { computeProgress, displayPercent, formatNumber };
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        root.ZR = root.ZR || {};
        Object.assign(root.ZR, api);
    }
})(typeof window !== 'undefined' ? window : globalThis);
