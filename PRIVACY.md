# Privacy Policy for LineWise for GitHub

**Last updated**: December 2026

LineWise ("we", "our", or "us") respects your privacy. This policy explains how the LineWise
Chrome extension handles data.

## 1. Information We Collect
**Short answer:** None.

LineWise does not collect, track, transmit to us, or sell any personal information, browsing
history, code, or GitHub account details. There is no server and no analytics.

## 2. What the extension reads
On github.com pull request "Files changed" pages, LineWise reads the page in your browser to find
each file's line counts and whether you marked it as *Viewed*. This happens locally and is never
sent anywhere.

## 3. Network requests
For large pull requests, LineWise may ask GitHub's own API (`api.github.com`) for the list of
changed files and their line counts. These requests go directly from your browser to GitHub.

## 4. Optional GitHub token
If you choose to add a GitHub token for private repositories:
- it is stored only in your browser's local extension storage (`chrome.storage.local`), not synced;
- it is sent only to `api.github.com`, only to read pull request file lists;
- you can delete it at any time from the popup ("Clear").

## 5. Permissions
- **`storage`**: saves your toggle preferences (synced with your Chrome profile) and the optional
  token (local only).

## 6. Third-Party Access
We collect no data, so we do not and cannot share, sell, or transfer any user data to third parties.

## 7. Updates to This Policy
Changes will be published with the extension's source.
