// Shared namespace for all content-script files (they run in order, in one isolated world).
var ZR = window.ZR || (window.ZR = {});

ZR.DEFAULT_SETTINGS = {
    enabled: true,           // master switch: off hides everything LineWise adds
    progressBar: true,      // F1: line-weighted progress bar
    strikethrough: true,     // F2: strike viewed files in the file tree
    dimViewed: true,         // also fade viewed files in the tree
    countMode: 'changes'     // 'changes' = additions + deletions, 'additions' = additions only
};

ZR.settings = Object.assign({}, ZR.DEFAULT_SETTINGS);
ZR.token = ''; // optional GitHub token for private repos (chrome.storage.local only)

ZR.hasChromeStorage = function () {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;
};

ZR.loadSettings = function (callback) {
    if (!ZR.hasChromeStorage()) {
        callback();
        return;
    }
    chrome.storage.sync.get(ZR.DEFAULT_SETTINGS, (syncResult) => {
        ZR.settings = syncResult;
        chrome.storage.local.get({ githubToken: '' }, (localResult) => {
            ZR.token = localResult.githubToken || '';
            callback();
        });
    });
};

ZR.watchSettings = function (onChange) {
    if (!ZR.hasChromeStorage() || !chrome.storage.onChanged) return;
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync') {
            for (const [key, { newValue }] of Object.entries(changes)) {
                ZR.settings[key] = newValue;
            }
        } else if (area === 'local' && changes.githubToken) {
            ZR.token = changes.githubToken.newValue || '';
            ZR.sources && ZR.sources.clearApiCache();
        }
        onChange();
    });
};
