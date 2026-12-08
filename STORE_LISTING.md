# Chrome Web Store listing: LineWise for GitHub

Category: Developer Tools · Language: English
Store icon: images/store-icon-128.png (96px artwork + 16px transparent padding, per Google's guidelines)

## Description (plain text; the store doesn't render markdown)

GitHub counts review progress by files. LineWise counts it by lines of code.

Say a pull request has two files: one with 20 changed lines and one with 980. Mark the small one as Viewed and GitHub says you're 50% done. You've actually reviewed 2% of the code. LineWise shows the real number.

WHAT IT DOES

• Line progress bar: a progress bar next to GitHub's "files viewed" counter that weighs each file by its lines. Hover it to see changed lines, added lines and files viewed at a glance.

• Two ways to count: added + deleted lines (the default), or added lines only. Switch any time from the popup.

• Strikethrough: files you mark as Viewed get crossed out in the file tree on the left, so you can see what's left at a glance.

• Dim viewed files: viewed files fade out in the file tree. Can be turned off.

• Live updates: the bar and strikethrough change the moment you tick or untick Viewed. If GitHub un-views a file after a new push, LineWise follows.

• Settings apply instantly, no page refresh needed.

• Follows GitHub's light, dark and dimmed themes.

PRIVATE REPOSITORIES

Large pull requests load their files in pieces. For public repositories LineWise fills in the missing line counts from GitHub's public API. For private repositories you can optionally add a read-only GitHub token in the popup. Without one, LineWise counts the files loaded on the page and marks the number with "≈".

PRIVACY

LineWise collects no data: no analytics, no tracking, no server. Your Viewed state stays on GitHub; LineWise only reads it. The optional token is stored only in your browser and is sent only to api.github.com.

Permissions: "storage", to save your settings.
