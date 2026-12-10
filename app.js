(function () {
  "use strict";

  const Domain = window.PadelHubDomain;
  const state = {
    matches: Domain.createDemoMatches(),
    isDemo: true,
    storageAvailable: true,
    storage: null,
    loadError: false,
    playerFilter: "all",
    matchTypeFilter: "all",
    editingMatchId: null,
    toastTimer: null
  };

  const byId = function (id) { return document.getElementById(id); };

  function element(tag, className, text) {
    const item = document.createElement(tag);
    if (className) {
      item.className = className;
    }
    if (text !== undefined) {
      item.textContent = text;
    }
    return item;
  }

  function dateLabel(dateValue, options) {
    return new Date(dateValue + "T00:00:00").toLocaleDateString(undefined, options);
  }

  function showToast(message) {
    const toast = byId("toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 3300);
  }

  function setNotice(message, showRestore) {
    const notice = byId("data-notice");
    byId("data-notice-text").textContent = message;
    byId("restore-demo").hidden = !showRestore;
    notice.hidden = !message;
  }

  function showBackupStatus(message, isError) {
    const status = byId("backup-status");
    status.textContent = message;
    status.classList.toggle("is-error", Boolean(isError));
    status.hidden = false;
  }

  function today() {
    return Domain.localDateString(new Date());
  }

  function ownTeam(match) {
    if (match.players.length === 2) {
      return "George & Amy";
    }
    return match.players[0] + " & " + match.partner;
  }

  function outcome(match) {
    const ours = match.ourSets.filter(function (set) { return set[0] > set[1]; }).length;
    const theirs = match.ourSets.length - ours;
    return ours > theirs ? "W" : "L";
  }

  function renderSummary() {
    const summary = Domain.getSummary(state.matches);
    byId("total-matches").textContent = String(summary.matches).padStart(2, "0");
    byId("matches-caption").textContent = summary.matches === 1 ? "One match in the book" :
      (state.isDemo ? "Example matches, not live data" : "Across your court time");
    byId("win-rate").textContent = String(summary.winRate);
    byId("win-rate-bar").style.width = summary.winRate + "%";
    byId("streak-count").textContent = String(summary.streak);
    byId("streak-label").textContent = summary.streak === 1 ? "match" : "matches";
    byId("streak-caption").textContent = summary.streak ?
      (summary.streakWon ? "Keep that run going." : "A new run starts now.") :
      "The next point is yours.";
  }

  function renderProfile(player, prefix) {
    const stats = Domain.getPlayerStats(state.matches, player);
    byId(prefix + "-rate").textContent = String(stats.winRate);
    byId(prefix + "-played").textContent = String(stats.matches);
    byId(prefix + "-wins").textContent = String(stats.wins);
    byId(prefix + "-sets-rate").textContent = String(stats.setsWinRate) + "%";
    byId(prefix + "-games-rate").textContent = String(stats.gamesWinRate) + "%";
    byId(prefix + "-deciders").textContent =
      stats.thirdSetDeciders.wins + "–" + stats.thirdSetDeciders.losses;
    byId(prefix + "-ring").style.setProperty("--rate", stats.winRate + "%");
    byId(prefix + "-ring").setAttribute("aria-label", player + " win rate: " + stats.winRate + " percent");
  }

  function copyWithDocument(text) {
    return new Promise(function (resolve, reject) {
      const field = element("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.setAttribute("aria-hidden", "true");
      field.style.position = "fixed";
      field.style.opacity = "0";
      try {
        document.body.appendChild(field);
        field.select();
        if (!document.execCommand("copy")) {
          throw new Error("Clipboard access is unavailable.");
        }
        resolve();
      } catch (error) {
        reject(error);
      } finally {
        field.remove();
      }
    });
  }

  function copyText(text) {
    try {
      if (window.navigator.clipboard && window.navigator.clipboard.writeText) {
        return Promise.resolve(window.navigator.clipboard.writeText(text)).catch(function () {
          return copyWithDocument(text);
        });
      }
      return copyWithDocument(text);
    } catch (error) {
      return Promise.reject(error);
    }
  }

  function shareMatch(match) {
    const result = outcome(match) === "W" ? "Win" : "Loss";
    const message = "🎾 " + ownTeam(match) + " vs " + match.opponents.join(" & ") + "\n" +
      "Score: " + match.ourSets.map(function (set) { return set[0] + "-" + set[1]; }).join(", ") +
      " — " + result + "\n" +
      match.matchType + " · " + match.venue + " · " +
      dateLabel(match.date, { month: "long", day: "numeric", year: "numeric" });
    copyText(message).then(function () {
      showToast("Match message copied.");
    }).catch(function () {
      showToast("Couldn't copy the match message. Check your browser's clipboard permissions.");
    });
  }

  function beginEdit(match) {
    if (state.isDemo || !state.storageAvailable) {
      return;
    }
    const form = byId("match-form");
    state.editingMatchId = match.id;
    form.elements.namedItem("matchType").value = match.matchType;
    form.elements.namedItem("date").value = match.date;
    form.elements.namedItem("venue").value = match.venue;
    form.elements.namedItem("partner").value = match.partner;
    form.elements.namedItem("opponents").value = match.opponents.join(", ");
    form.elements.namedItem("score").value = match.ourSets.map(function (set) {
      return set[0] + "-" + set[1];
    }).join(", ");
    form.elements.namedItem("notes").value = match.notes;
    form.querySelectorAll('input[name="players"]').forEach(function (checkbox) {
      checkbox.checked = match.players.indexOf(checkbox.value) !== -1;
    });
    byId("dialog-kicker").textContent = "EDIT THE SCOREBOOK";
    byId("dialog-title-text").textContent = "Edit match";
    byId("save-match").textContent = "Save changes";
    byId("form-error").hidden = true;
    byId("match-dialog").showModal();
    form.elements.namedItem("date").focus();
  }

  function deleteMatch(match) {
    if (state.isDemo || !state.storageAvailable) {
      return;
    }
    if (!window.confirm("Delete this match from your scorebook? This cannot be undone.")) {
      return;
    }
    try {
      const nextMatches = Domain.removeMatch(state.matches, match.id);
      Domain.saveMatches(state.storage, nextMatches);
      state.matches = nextMatches;
      render();
      showToast("Match deleted.");
    } catch (error) {
      showToast("Could not delete the match: " + error.message);
    }
  }

  function createMatchCard(match) {
    const card = element("article", "match-card");
    const meta = element("div", "match-meta");
    const date = element("div", "match-date");
    date.appendChild(element("strong", "", dateLabel(match.date, { month: "short", day: "numeric", year: "numeric" })));
    date.appendChild(element("span", "", dateLabel(match.date, { weekday: "long" })));
    meta.appendChild(date);
    meta.appendChild(element("span", "match-venue", match.venue));

    const teams = element("div", "match-teams");
    const ownLine = element("div", "team-line");
    ownLine.appendChild(element("span", "team-indicator"));
    ownLine.appendChild(element("span", "", ownTeam(match)));
    const opponentLine = element("div", "team-line opponent-line");
    opponentLine.appendChild(element("span", "team-indicator"));
    opponentLine.appendChild(element("span", "", match.opponents.join(" & ")));
    teams.appendChild(ownLine);
    teams.appendChild(opponentLine);

    const scores = element("div", "match-score");
    match.ourSets.forEach(function (set) {
      const won = set[0] > set[1];
      scores.appendChild(element("span", "set-score" + (won ? " won-set" : ""), set[0] + "-" + set[1]));
    });

    const result = element("div", "match-result");
    result.appendChild(element("span", "result-pill" + (outcome(match) === "L" ? " loss" : ""), outcome(match)));
    result.appendChild(element("span", "match-type-badge", match.matchType));

    card.appendChild(meta);
    card.appendChild(teams);
    card.appendChild(scores);
    card.appendChild(result);
    if (match.notes) {
      card.appendChild(element("p", "match-notes", match.notes));
    }
    const actions = element("div", "match-actions");
    const copyButton = element("button", "match-action", "Copy");
    copyButton.type = "button";
    copyButton.setAttribute("aria-label", "Copy match result to clipboard");
    copyButton.addEventListener("click", function () { shareMatch(match); });
    actions.appendChild(copyButton);
    if (!state.isDemo && state.storageAvailable) {
      const editButton = element("button", "match-action", "Edit");
      editButton.type = "button";
      editButton.setAttribute("aria-label", "Edit this match");
      editButton.addEventListener("click", function () { beginEdit(match); });
      actions.appendChild(editButton);

      const deleteButton = element("button", "match-action match-action-delete", "Delete");
      deleteButton.type = "button";
      deleteButton.setAttribute("aria-label", "Delete this match");
      deleteButton.addEventListener("click", function () { deleteMatch(match); });
      actions.appendChild(deleteButton);
    }
    card.appendChild(actions);
    return card;
  }

  function visibleMatches() {
    const sorted = state.matches.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    return Domain.filterMatches(sorted, {
      player: state.playerFilter,
      matchType: state.matchTypeFilter
    });
  }

  function renderMatches() {
    const list = byId("match-list");
    list.replaceChildren();
    const matches = visibleMatches();
    if (!matches.length) {
      const empty = element("div", "empty-state");
      empty.appendChild(element("strong", "", state.matches.length ? "No matches for this filter." : "Your scorebook is waiting."));
      empty.appendChild(document.createTextNode(state.matches.length ?
        "Try another player filter to see more matches." :
        "Log your first match and your stats will start to take shape."));
      list.appendChild(empty);
      return;
    }
    matches.slice(0, 8).forEach(function (match) {
      list.appendChild(createMatchCard(match));
    });
  }

  function render() {
    renderSummary();
    renderProfile("George", "george");
    renderProfile("Amy", "amy");
    renderMatches();

    if (state.isDemo) {
      setNotice("You’re viewing example matches only. Log a match to start a separate scorebook saved in this browser.", state.loadError && state.storageAvailable);
    } else {
      setNotice("Your matches are saved in this browser only. They are not synced to another device or account.", true);
    }
  }

  function setPlayerFilter(filter) {
    state.playerFilter = filter;
    document.querySelectorAll(".filter-button").forEach(function (button) {
      const isActive = button.dataset.filter === filter;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    renderMatches();
  }

  function setMatchTypeFilter(matchType) {
    state.matchTypeFilter = matchType;
    renderMatches();
  }

  function resetMatchForm() {
    byId("form-error").hidden = true;
    const form = byId("match-form");
    form.reset();
    byId("match-date").value = today();
    state.editingMatchId = null;
    byId("dialog-kicker").textContent = "ADD TO THE SCOREBOOK";
    byId("dialog-title-text").textContent = "Log a match";
    byId("save-match").textContent = "Save match";
  }

  function closeDialog() {
    const dialog = byId("match-dialog");
    if (dialog.open) {
      dialog.close();
    }
    resetMatchForm();
  }

  function handleSubmit(event) {
    event.preventDefault();
    const form = byId("match-form");
    const data = new FormData(form);
    const error = byId("form-error");
    error.hidden = true;

    try {
      if (!state.storageAvailable) {
        throw new Error("Browser storage is unavailable. Open the app through a local web server and try again.");
      }
      const matchInput = {
        date: data.get("date"),
        venue: data.get("venue"),
        players: data.getAll("players"),
        partner: data.get("partner"),
        opponents: data.get("opponents"),
        score: data.get("score"),
        matchType: data.get("matchType"),
        notes: data.get("notes")
      };
      const wasEditing = Boolean(state.editingMatchId);
      const nextMatches = wasEditing ?
        Domain.updateMatch(state.matches, state.editingMatchId, matchInput) :
        (state.isDemo ?
          [Domain.createMatch(matchInput)] :
          [Domain.createMatch(matchInput)].concat(state.matches));
      Domain.saveMatches(state.storage, nextMatches);
      state.matches = nextMatches;
      state.isDemo = false;
      state.loadError = false;
      setPlayerFilter("all");
      state.matchTypeFilter = "all";
      byId("match-type-filter").value = "all";
      render();
      closeDialog();
      showToast(wasEditing ? "Match updated. Your stats are up to date." :
        "Match saved. Your stats are up to date.");
    } catch (caught) {
      error.textContent = caught.message || "The match could not be saved.";
      error.hidden = false;
    }
  }

  function restoreDemo() {
    if (!window.confirm("Restore the example matches? This removes the matches saved in this browser.")) {
      return;
    }
    try {
      Domain.clearSavedMatches(state.storage);
      state.matches = Domain.createDemoMatches();
      state.isDemo = true;
      state.storageAvailable = true;
      state.loadError = false;
      render();
      showToast("Example scorebook restored.");
    } catch (error) {
      setNotice("Your saved matches could not be cleared. " + error.message, true);
    }
  }

  function exportBackup() {
    try {
      const filename = "padel-hub-backup-" + today() + ".json";
      const backup = Domain.exportScorebook(state.matches);
      const url = window.URL.createObjectURL(new Blob([backup], { type: "application/json" }));
      const link = element("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { window.URL.revokeObjectURL(url); }, 1000);
      showBackupStatus("Exported " + state.matches.length + " matches as " + filename + ".", false);
    } catch (error) {
      showBackupStatus("Export failed: " + error.message, true);
    }
  }

  function importFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) {
      return;
    }
    if (!state.storageAvailable) {
      showBackupStatus("Browser storage is unavailable, so an imported scorebook cannot be saved.", true);
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", function () {
      try {
        if (typeof reader.result !== "string") {
          throw new Error("The selected file could not be read as text.");
        }
        const existingMatches = state.isDemo ? [] : state.matches;
        const result = Domain.importScorebook(reader.result, existingMatches);
        Domain.saveMatches(state.storage, result.matches);
        state.matches = result.matches;
        state.isDemo = false;
        state.loadError = false;
        setPlayerFilter("all");
        state.matchTypeFilter = "all";
        byId("match-type-filter").value = "all";
        render();

        const importedLabel = result.importedCount === 1 ? "match" : "matches";
        let message = "Imported " + result.importedCount + " " + importedLabel + ".";
        if (result.duplicateCount) {
          const duplicateLabel = result.duplicateCount === 1 ? "duplicate" : "duplicates";
          message += " Skipped " + result.duplicateCount + " " + duplicateLabel + ".";
        }
        showBackupStatus(message, false);
      } catch (error) {
        showBackupStatus("Import failed: " + error.message, true);
      }
    });
    reader.addEventListener("error", function () {
      showBackupStatus("Import failed: the selected file could not be read.", true);
    });
    try {
      reader.readAsText(file);
    } catch (error) {
      showBackupStatus("Import failed: " + error.message, true);
    }
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in window.navigator)) {
      return;
    }
    window.navigator.serviceWorker.register("./sw.js").catch(function (error) {
      console.error("Padel Hub offline support could not be registered.", error);
      showToast("Offline support could not start. Reopen the app while online to try again.");
    });
  }

  function initialize() {
    byId("match-date").value = today();
    byId("season-year").textContent = String(new Date().getFullYear());
    byId("footer-year").textContent = String(new Date().getFullYear());
    try {
      state.storage = window.localStorage;
      const savedMatches = Domain.loadMatches(state.storage);
      if (savedMatches !== null) {
        state.matches = savedMatches;
        state.isDemo = false;
      }
    } catch (error) {
      state.storageAvailable = Boolean(state.storage);
      state.loadError = true;
      state.matches = Domain.createDemoMatches();
      state.isDemo = true;
      setNotice(error.message + " The displayed example matches are not saved.", state.storageAvailable);
    }

    byId("open-match").addEventListener("click", function () {
      if (!state.storageAvailable) {
        showToast("Storage is unavailable, so this browser cannot save a match.");
        return;
      }
      resetMatchForm();
      byId("match-dialog").showModal();
      byId("match-date").focus();
    });
    byId("close-dialog").addEventListener("click", closeDialog);
    byId("cancel-dialog").addEventListener("click", closeDialog);
    byId("match-form").addEventListener("submit", handleSubmit);
    byId("restore-demo").addEventListener("click", restoreDemo);
    byId("export-json").addEventListener("click", exportBackup);
    byId("import-json").addEventListener("click", function () {
      if (!state.storageAvailable) {
        showBackupStatus("Browser storage is unavailable, so an imported scorebook cannot be saved.", true);
        return;
      }
      byId("import-json-file").click();
    });
    byId("import-json-file").addEventListener("change", importFile);
    document.querySelectorAll(".filter-button").forEach(function (button) {
      button.addEventListener("click", function () { setPlayerFilter(button.dataset.filter); });
    });
    byId("match-type-filter").addEventListener("change", function (event) {
      setMatchTypeFilter(event.target.value);
    });
    byId("match-dialog").addEventListener("click", function (event) {
      if (event.target === byId("match-dialog")) {
        closeDialog();
      }
    });
    render();
    registerServiceWorker();
  }

  document.addEventListener("DOMContentLoaded", initialize);
}());
