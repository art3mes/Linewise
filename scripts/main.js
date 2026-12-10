// Wiring: settings, navigation, observers and the render loop.
(function () {
    let active = false;
    let frame = 0;
    let observer = null;
    let safetyTimer = 0;
    let lastSummary = null;
    let checkUrl = () => {};

    function scheduleRender() {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            render();
        });
    }

    function render() {
        const ctx = ZR.route.current();
        // Master switch off, or not a PR files page: remove everything and stop watching.
        if (!ctx || ZR.settings.enabled === false) {
            deactivate();
            return;
        }
        if (!active) activate();

        const stats = ZR.sources.getStats(ctx);
        const { viewed, counter } = ZR.viewed.read(stats.hints);
        const progress = ZR.computeProgress(stats.files, viewed, ZR.settings.countMode);
        lastSummary = { pr: ctx.key, progress, partial: stats.partial, source: stats.source };

        if (ZR.settings.progressBar) {
            ZR.bar.render(progress, stats, counter);
        } else {
            ZR.bar.remove();
        }

        if (ZR.settings.strikethrough || ZR.settings.dimViewed) {
            ZR.tree.render(viewed, stats.files, ZR.settings);
        } else {
            ZR.tree.clear();
        }
    }

    function isOwnMutation(m) {
        const t = m.target;
        return t instanceof Element && (t.closest('[data-linewise]') !== null);
    }

    function activate() {
        active = true;
        ZR.sources.markPageStart();
        observer = new MutationObserver((mutations) => {
            checkUrl();
            if (mutations.every(isOwnMutation)) return;
            scheduleRender();
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['aria-pressed', 'aria-checked', 'checked', 'open']
        });
        // Safety net for state changes that produce no DOM mutation (e.g. checkbox .checked).
        safetyTimer = setInterval(scheduleRender, 2000);
    }

    function deactivate() {
        if (!active) return;
        active = false;
        if (observer) observer.disconnect();
        observer = null;
        clearInterval(safetyTimer);
        ZR.bar.remove();
        ZR.tree.clear();
        lastSummary = null;
    }

    function onUserInteraction(e) {
        if (!active) return;
        if (ZR.viewed.isViewedControlEvent(e.target)) {
            // Let GitHub update the checkbox first, then re-render.
            setTimeout(scheduleRender, 0);
            setTimeout(scheduleRender, 400);
        }
    }

    function listenToPopup() {
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage) return;
        chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
            if (msg && msg.type === 'linewise:summary') {
                sendResponse(lastSummary);
            }
        });
    }

    function init() {
        ZR.sources.setUpdateHandler(scheduleRender);
        ZR.loadSettings(() => {
            checkUrl = ZR.route.watch(() => {
                if (ZR.route.current()) ZR.sources.markPageStart();
                scheduleRender();
            });
            // Plain page outside PR files: still watch the URL cheaply so we wake up
            // when GitHub navigates into "Files changed" without a reload.
            const idleObserver = new MutationObserver(() => {
                if (!active) checkUrl();
            });
            idleObserver.observe(document.documentElement, { childList: true, subtree: true });

            ZR.watchSettings(scheduleRender);
            document.addEventListener('change', onUserInteraction, true);
            document.addEventListener('click', onUserInteraction, true);
            listenToPopup();
            scheduleRender();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
