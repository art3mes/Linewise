// Works out whether the current page is a PR "Files changed" page, and notices
// GitHub's in-page (no reload) navigation.
ZR.route = {
    PR_FILES: /^\/([^/]+)\/([^/]+)\/pull\/(\d+)\/(files|changes)(\/|$)/,

    parse(pathname) {
        const m = ZR.route.PR_FILES.exec(pathname);
        if (!m) return null;
        return { owner: m[1], repo: m[2], number: m[3], key: `${m[1]}/${m[2]}#${m[3]}` };
    },

    current() {
        return ZR.route.parse(location.pathname);
    },

    // Calls onChange whenever the URL changes, however GitHub navigated.
    watch(onChange) {
        let lastUrl = location.href;
        const check = () => {
            if (location.href !== lastUrl) {
                lastUrl = location.href;
                onChange();
            }
        };
        ['turbo:load', 'turbo:render', 'pjax:end', 'popstate'].forEach((evt) => {
            window.addEventListener(evt, check);
            document.addEventListener(evt, check);
        });
        if (window.navigation && window.navigation.addEventListener) {
            window.navigation.addEventListener('navigatesuccess', check);
        }
        return check; // also called from the MutationObserver as a cheap safety net
    }
};
