# Padel Hub

A mobile-first padel match tracker for George and Amy. Log matches, see recent results, and follow each player's stats from one personal scorebook.

## Live version

Try [Padel Hub V1](https://gdbrind96-dev.github.io/padel-hub/) or view the [v1.0.0 GitHub release](https://github.com/gdbrind96-dev/padel-hub/releases/tag/v1.0.0). The site is published with GitHub Pages from the `main` branch.

## What it does

- Shows example matches, season stats, and player profiles for George and Amy.
- Records matches with George and Amy together, or either player with another partner.
- Classifies matches as League, Friendly, Tournament, or Coaching, and tracks the court, date, opponents, set scores, optional tactical notes, and result.
- Edits or deletes saved matches, and copies a clean share message from recent match cards.
- Filters match history by George, Amy, pair, and match type.
- Calculates match counts, win rates, sets won percentage, games won percentage, and third-set decider records for each player.
- Saves your matches in this browser using local storage.
- Exports a versioned JSON backup and imports backups, skipping duplicate match IDs.

The initial matches are examples for preview only; they are not live results. Saving your first match starts a new personal scorebook and replaces the examples. Your saved matches stay in this browser and are not shared or synced to another device. **Restore demo** clears the saved matches in this browser and brings the examples back.
Example matches are read-only; once you log or import your own scorebook, each match can be edited or deleted after confirmation.

Older saved matches without a type load as **Friendly**; missing tactical notes load as blank.
Export JSON downloads `padel-hub-backup-YYYY-MM-DD.json` with a schema version and export timestamp. Importing merges matches by ID, skips duplicates, and leaves the scorebook unchanged if the file is invalid.
Set and game percentages are won out of all sets or games played; third-set records count match wins and losses only for matches that reached a third set.

Playtomic, court availability, tournaments, and Americano sessions are not part of this first version.

## Run it in VS Code

This is a static website built with HTML, CSS, and JavaScript. It has no package installation or build step.

1. Open this project folder in VS Code.
2. Install the **Live Server** extension if you do not already have it.
3. In the VS Code Explorer, right-click `index.html` and choose **Open with Live Server**.
4. The app opens in your browser. Use **Log a match** to record a result.

Use Live Server rather than opening the file directly if your browser blocks local storage for `file://` pages.

## Add Padel Hub to your home screen

Visit the [live site](https://gdbrind96-dev.github.io/padel-hub/) once while online so the app shell is cached.

- **iPhone:** Open the site in Safari, tap **Share**, choose **Add to Home Screen**, then tap **Add**.
- **Android:** Open the site in Chrome, open the menu, choose **Install app** or **Add to Home screen**, then confirm.

After the first online visit, the app shell is available offline. Matches are still stored locally in the browser and are not synced between devices.

## Run the feature checks

With Live Server running, open `tests.html` in the same browser. The page runs 21 checks covering score validation, match-type filtering, match editing and deletion, backward-compatible saved data, JSON backup round-trips, PWA install files, player statistics, and example matches. The test runner uses in-memory storage and does not change your saved scorebook.

Also manually check the app:

1. Filter recent matches using **George**, **Amy**, and **Together**.
2. Log a match with George and Amy together, then another with one of them and a named partner.
3. Confirm the result, player stats, and dashboard stats update.
4. Reload the page and confirm the matches are still present.
5. Try an invalid set score and confirm the form explains what needs fixing.
6. Choose **Restore demo** and confirm the saved matches are cleared only after accepting the prompt.
7. Export a backup, import it, and import it again to confirm duplicates are skipped.
8. Try importing invalid JSON and confirm the error banner appears without changing the scorebook.
9. Edit a saved match and confirm its card and player stats update; copy its result message.
10. Delete a saved match and confirm it is removed only after accepting the confirmation.

## Match score format

Enter games for your side first, separated by commas: `6-4, 3-6, 6-2`. The app accepts completed two- or three-set best-of-three matches and calculates the winner. Enter exactly two opponent names separated by a comma. Tactical notes are optional and limited to 500 characters.

## Project files

- `index.html` — app layout and match-entry form.
- `styles.css` — responsive visual design and layout.
- `app.js` — browser interactions, rendering, and local persistence.
- `domain.js` — match validation, scoring, statistics, and storage helpers.
- `tests.html` and `tests.js` — browser-based feature checks.
