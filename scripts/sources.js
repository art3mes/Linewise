// Where per-file line counts come from, best first:
//   1. JSON that GitHub's React UI embeds in the page (complete, instant)
//   2. Line counts in the file headers on the page (classic UI; big PRs load in batches)
//   3. GitHub REST API (complete; public repos need no token, private repos need one)
ZR.sources = (function () {
    const SEL = ZR.SEL;
    const PAT = ZR.PATTERNS;

    const hashToPath = new Map();   // sha256(path) -> path
    const hashing = new Set();      // paths currently being hashed
    const apiCache = new Map();     // pr key -> { status, files, at }
    const API_RETRY_MS = 5 * 60 * 1000;
    const API_WAIT_MS = 1500;       // give the page time to load before calling the API
    let pageStart = Date.now();
    let waitTimer = null;
    let embeddedSig = '';
    let embeddedResult = { files: [], hints: new Map() };
    let onUpdate = () => {};

    function setUpdateHandler(fn) { onUpdate = fn; }
    function markPageStart() { pageStart = Date.now(); }
    function clearApiCache() { apiCache.clear(); }

    // ---------- hashing (diff anchors are "diff-" + sha256(path)) ----------

    async function sha256Hex(text) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }

    function rememberPaths(paths) {
        const known = new Set(hashToPath.values());
        const missing = paths.filter((p) => !known.has(p) && !hashing.has(p));
        if (!missing.length || !(crypto && crypto.subtle)) return;
        missing.forEach((p) => hashing.add(p));
        Promise.all(missing.map((p) => sha256Hex(p).then((h) => hashToPath.set(h, p))))
            .catch(() => {})
            .finally(() => {
                missing.forEach((p) => hashing.delete(p));
                onUpdate();
            });
    }

    function pathFromHash(hash) { return hashToPath.get(hash) || null; }

    // ---------- file containers on the page ----------

    function fileContainers() {
        const seen = new Map(); // path or element -> element
        for (const el of document.querySelectorAll(SEL.fileContainer)) {
            if (el.matches('[id^="diff-"]') && !el.matches('.file, copilot-diff-entry') &&
                !PAT.containerId.test(el.id)) continue;
            const path = pathForContainer(el);
            const key = path || el;
            if (!seen.has(key)) seen.set(key, el);
        }
        return Array.from(seen.entries()).map(([key, el]) => ({
            el,
            path: typeof key === 'string' ? key : null
        }));
    }

    function pathForContainer(el) {
        for (const attr of SEL.filePathAttrs) {
            const v = el.getAttribute(attr);
            if (v) return v;
        }
        const inner = el.querySelector(SEL.filePathAttrs.map((a) => `[${a}]`).join(','));
        if (inner) {
            for (const attr of SEL.filePathAttrs) {
                const v = inner.getAttribute(attr);
                if (v) return v;
            }
        }
        const m = PAT.diffHash.exec(el.id || '');
        if (m) return pathFromHash(m[1]);
        return null;
    }

    function headerOf(el) {
        return el.querySelector(SEL.fileHeader) || el.firstElementChild || el;
    }

    function countsFromText(text) {
        let m = PAT.addDel.exec(text);
        if (m) return { additions: ZR.toInt(m[1]), deletions: ZR.toInt(m[2]) };
        m = PAT.plusMinus.exec(text);
        if (m) return { additions: ZR.toInt(m[1]), deletions: ZR.toInt(m[2]) };
        return null;
    }

    // ---------- source 2: DOM headers ----------

    function fromDom() {
        const files = [];
        for (const { el, path } of fileContainers()) {
            if (!path) continue;
            const header = headerOf(el);
            const counts = countsFromText(header.textContent || '');
            if (counts) files.push({ path, ...counts });
        }
        return files;
    }

    // ---------- source 1: React embedded JSON ----------

    function firstNumber(obj, keys) {
        for (const k of keys) {
            if (typeof obj[k] === 'number' && Number.isFinite(obj[k])) return obj[k];
        }
        return null;
    }

    function viewedHint(obj) {
        if (obj.markedAsViewed === true || obj.isViewed === true || obj.viewed === true) return true;
        if (obj.viewerViewedState === 'VIEWED') return true;
        if (obj.markedAsViewed === false || obj.isViewed === false ||
            obj.viewerViewedState === 'UNVIEWED' || obj.viewerViewedState === 'DISMISSED') return false;
        return undefined;
    }

    function walk(node, out, depth, budget) {
        if (!node || typeof node !== 'object' || depth > 16 || budget.left-- <= 0) return;
        if (Array.isArray(node)) {
            for (const item of node) walk(item, out, depth + 1, budget);
            return;
        }
        const path = node.path || node.filename || node.newPath || node.pathName;
        const additions = firstNumber(node, ['linesAdded', 'additions', 'addedLines']);
        const deletions = firstNumber(node, ['linesDeleted', 'deletions', 'deletedLines']);
        if (typeof path === 'string' && additions !== null && deletions !== null) {
            out.set(path, { path, additions, deletions, viewed: viewedHint(node) });
        }
        for (const value of Object.values(node)) {
            if (value && typeof value === 'object') walk(value, out, depth + 1, budget);
        }
    }

    function fromEmbedded() {
        const scripts = document.querySelectorAll(SEL.embeddedData);
        const sig = Array.from(scripts, (s) => s.textContent.length).join(',');
        if (sig === embeddedSig) return embeddedResult;
        embeddedSig = sig;

        const out = new Map();
        for (const script of scripts) {
            try {
                walk(JSON.parse(script.textContent), out, 0, { left: 200000 });
            } catch (e) { /* not JSON we understand */ }
        }
        const hints = new Map();
        const files = [];
        for (const f of out.values()) {
            if (f.viewed !== undefined) hints.set(f.path, f.viewed);
            files.push({ path: f.path, additions: f.additions, deletions: f.deletions });
        }
        embeddedResult = { files, hints };
        return embeddedResult;
    }

    // ---------- source 3: REST API ----------

    async function fetchApi(ctx) {
        const entry = { status: 'loading', files: [], at: Date.now() };
        apiCache.set(ctx.key, entry);
        const headers = { Accept: 'application/vnd.github+json' };
        if (ZR.token) headers.Authorization = `Bearer ${ZR.token}`;
        const files = [];
        try {
            for (let page = 1; page <= 30; page++) {
                const url = `https://api.github.com/repos/${ctx.owner}/${ctx.repo}/pulls/${ctx.number}/files?per_page=100&page=${page}`;
                const res = await fetch(url, { headers, credentials: 'omit' });
                if (!res.ok) throw new Error(`GitHub API ${res.status}`);
                const batch = await res.json();
                for (const f of batch) {
                    files.push({ path: f.filename, additions: f.additions, deletions: f.deletions });
                }
                if (batch.length < 100) break;
            }
            entry.status = 'ok';
            entry.files = files;
        } catch (e) {
            entry.status = 'error';
            entry.error = String(e.message || e);
        }
        entry.at = Date.now();
        onUpdate();
    }

    function apiState(ctx) {
        const entry = apiCache.get(ctx.key);
        if (entry && entry.status === 'error' && Date.now() - entry.at > API_RETRY_MS) {
            apiCache.delete(ctx.key);
            return null;
        }
        return entry || null;
    }

    // ---------- choosing a source ----------

    function expectedFileCount() {
        const el = document.querySelector(SEL.fileCountCounter);
        if (!el) return null;
        const n = ZR.toInt(el.getAttribute('title') || el.textContent);
        return n > 0 ? n : null;
    }

    /** Returns { files, source, partial, hints } synchronously; may start an API fetch. */
    function getStats(ctx) {
        const expected = expectedFileCount();
        const isComplete = (list) => list.length > 0 && (expected === null || list.length >= expected);

        const embedded = fromEmbedded();
        const dom = fromDom();
        let result = null;

        if (isComplete(embedded.files)) {
            result = { files: embedded.files, source: 'page data', partial: false };
        } else if (expected !== null && isComplete(dom)) {
            result = { files: dom, source: 'page', partial: false };
        } else {
            const api = apiState(ctx);
            if (api && api.status === 'ok') {
                result = { files: api.files, source: 'GitHub API', partial: false };
            } else {
                if (!api && Date.now() - pageStart > API_WAIT_MS) {
                    fetchApi(ctx);
                } else if (!api && !waitTimer) {
                    waitTimer = setTimeout(() => { waitTimer = null; onUpdate(); }, API_WAIT_MS + 50);
                }
                const best = embedded.files.length >= dom.length ? embedded.files : dom;
                result = {
                    files: best,
                    source: 'page',
                    partial: true,
                    apiError: api && api.status === 'error' ? api.error : null,
                    loading: !api || api.status === 'loading'
                };
            }
        }
        result.hints = embedded.hints;
        result.expected = expected;
        rememberPaths(result.files.map((f) => f.path));
        return result;
    }

    return {
        getStats, fileContainers, pathForContainer, pathFromHash,
        setUpdateHandler, markPageStart, clearApiCache, countsFromText
    };
})();
