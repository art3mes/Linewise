document.addEventListener('DOMContentLoaded', () => {
    const DEFAULTS = {
        enabled: true,
        progressBar: true,
        strikethrough: true,
        dimViewed: true,
        countMode: 'changes'
    };

    const toggles = {
        progressBar: document.getElementById('progressBar'),
        strikethrough: document.getElementById('strikethrough'),
        dimViewed: document.getElementById('dimViewed')
    };
    const master = document.getElementById('enabled');
    const masterHint = document.getElementById('master-hint');
    const featureList = document.getElementById('feature-list');
    const summaryCard = document.getElementById('summary');
    const modeInputs = document.querySelectorAll('input[name="countMode"]');
    const statusIndicator = document.querySelector('.status-indicator');
    const statusText = document.getElementById('status-text');

    const tokenInput = document.getElementById('token');
    const tokenStatus = document.getElementById('tokenStatus');

    document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;

    // ---------- settings ----------
    chrome.storage.sync.get(DEFAULTS, (result) => {
        master.checked = result.enabled;
        for (const [key, el] of Object.entries(toggles)) el.checked = result[key];
        modeInputs.forEach((input) => { input.checked = input.value === result.countMode; });
        updateStatus();
    });

    // Master switch: the individual toggles keep their values, so turning
    // LineWise back on restores exactly what the user had before.
    master.addEventListener('change', () => {
        chrome.storage.sync.set({ enabled: master.checked });
        updateStatus();
        if (master.checked) setTimeout(loadSummary, 300);
    });

    for (const [key, el] of Object.entries(toggles)) {
        el.addEventListener('change', (e) => {
            chrome.storage.sync.set({ [key]: e.target.checked });
            updateStatus();
        });
    }

    modeInputs.forEach((input) => {
        input.addEventListener('change', () => {
            if (input.checked) {
                chrome.storage.sync.set({ countMode: input.value });
                setTimeout(loadSummary, 150);
            }
        });
    });

    function updateStatus() {
        const on = master.checked;
        featureList.classList.toggle('is-off', !on);
        featureList.querySelectorAll('input, button').forEach((el) => { el.disabled = !on; });
        masterHint.textContent = on
            ? 'On. Turn off to hide everything LineWise adds to GitHub.'
            : 'Off. Nothing is shown on GitHub. Your settings below are kept.';
        if (!on) summaryCard.hidden = true;

        const anyActive = on && Object.values(toggles).some((el) => el.checked);
        if (anyActive) {
            statusIndicator.style.backgroundColor = '#2da44e';
            statusIndicator.style.boxShadow = '0 0 4px #2da44e';
            statusText.textContent = 'Active on GitHub';
            statusText.style.color = '#c9d1d9';
        } else {
            statusIndicator.style.backgroundColor = '#999999';
            statusIndicator.style.boxShadow = 'none';
            statusText.textContent = 'Paused';
            statusText.style.color = '#999999';
        }
    }

    // ---------- current PR summary ----------
    function loadSummary() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const tab = tabs && tabs[0];
            if (!tab || tab.id === undefined) return;
            chrome.tabs.sendMessage(tab.id, { type: 'linewise:summary' }, (summary) => {
                if (chrome.runtime.lastError || !summary) return; // not a PR files page
                showSummary(summary);
            });
        });
    }

    function showSummary({ progress: p, partial }) {
        const fmt = (n) => Number(n).toLocaleString('en-US');
        document.getElementById('summary').hidden = false;
        document.getElementById('summary-percent').textContent = `${partial ? '≈' : ''}${p.percent}%`;
        document.getElementById('summary-fill').style.width = `${Math.min(100, p.ratio * 100)}%`;
        document.getElementById('summary-detail').innerHTML = '';
        const lines = [
            `${fmt(p.changed.done)} / ${fmt(p.changed.total)} lines (added + deleted)`,
            `${fmt(p.added.done)} / ${fmt(p.added.total)} added lines`,
            `${p.filesViewed} / ${p.fileCount} files viewed`
        ];
        for (const text of lines) {
            const div = document.createElement('div');
            div.textContent = text;
            document.getElementById('summary-detail').appendChild(div);
        }
    }

    loadSummary();

    // ---------- optional token ----------
    function setTokenStatus(text, kind) {
        tokenStatus.textContent = text;
        tokenStatus.className = `token-status ${kind || ''}`;
    }

    chrome.storage.local.get({ githubToken: '' }, ({ githubToken }) => {
        if (githubToken) setTokenStatus('Token saved', 'ok');
    });

    document.getElementById('tokenSave').addEventListener('click', async () => {
        const token = tokenInput.value.trim();
        if (!token) {
            setTokenStatus('Paste a token first', 'error');
            return;
        }
        setTokenStatus('Checking…');
        try {
            const res = await fetch('https://api.github.com/user', {
                headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` }
            });
            if (!res.ok) throw new Error(res.status === 401 ? 'Token rejected' : `GitHub said ${res.status}`);
            chrome.storage.local.set({ githubToken: token });
            tokenInput.value = '';
            setTokenStatus('Token saved', 'ok');
        } catch (e) {
            setTokenStatus(e.message || 'Could not reach GitHub', 'error');
        }
    });

    document.getElementById('tokenClear').addEventListener('click', () => {
        chrome.storage.local.remove('githubToken');
        tokenInput.value = '';
        setTokenStatus('Token removed');
    });
});
