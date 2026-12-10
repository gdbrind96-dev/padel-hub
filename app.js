(function () {
  "use strict";

  const Domain = window.PadelHubDomain;
  const state = {
    matches: Domain.createDemoMatches(),
    isDemo: true,
    storageAvailable: true,
    storage: null,
    loadError: false,
    filter: "all",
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
    byId(prefix + "-ring").style.setProperty("--rate", stats.winRate + "%");
    byId(prefix + "-ring").setAttribute("aria-label", player + " win rate: " + stats.winRate + " percent");
  }

  function createMatchCard(match) {
    const card = element("article", "match-card");
    const date = element("div", "match-date");
    date.appendChild(element("strong", "", dateLabel(match.date, { month: "short", day: "numeric", year: "numeric" })));
    date.appendChild(element("span", "", dateLabel(match.date, { weekday: "long" })));

    const teams = element("div", "match-teams");
    const ownLine = element("div", "team-line");
    ownLine.appendChild(element("span", "team-indicator"));
    ownLine.appendChild(element("span", "", ownTeam(match)));
    const opponentLine = element("div", "team-line opponent-line");
    opponentLine.appendChild(element("span", "team-indicator"));
    opponentLine.appendChild(element("span", "", match.opponents.join(" & ")));
    teams.appendChild(ownLine);
    teams.appendChild(opponentLine);

    const venue = element("div", "match-venue", match.venue);
    const scores = element("div", "match-score");
    match.ourSets.forEach(function (set) {
      const won = set[0] > set[1];
      scores.appendChild(element("span", "set-score" + (won ? " won-set" : ""), set[0] + "-" + set[1]));
    });

    const result = element("div", "match-result");
    result.appendChild(element("span", "match-type", match.players.length === 2 ? "DOUBLES" : "PARTNER"));
    result.appendChild(element("span", "result-pill" + (outcome(match) === "L" ? " loss" : ""), outcome(match)));

    card.appendChild(date);
    card.appendChild(teams);
    card.appendChild(venue);
    card.appendChild(scores);
    card.appendChild(result);
    return card;
  }

  function visibleMatches() {
    const sorted = state.matches.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    if (state.filter === "pair") {
      return sorted.filter(function (match) { return match.players.length === 2; });
    }
    if (state.filter === "George" || state.filter === "Amy") {
      return sorted.filter(function (match) { return match.players.indexOf(state.filter) !== -1; });
    }
    return sorted;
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

  function setFilter(filter) {
    state.filter = filter;
    document.querySelectorAll(".filter-button").forEach(function (button) {
      const isActive = button.dataset.filter === filter;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    renderMatches();
  }

  function closeDialog() {
    byId("match-dialog").close();
    byId("form-error").hidden = true;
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
      const match = Domain.createMatch({
        date: data.get("date"),
        venue: data.get("venue"),
        players: data.getAll("players"),
        partner: data.get("partner"),
        opponents: data.get("opponents"),
        score: data.get("score")
      });
      const nextMatches = state.isDemo ? [match] : [match].concat(state.matches);
      Domain.saveMatches(state.storage, nextMatches);
      state.matches = nextMatches;
      state.isDemo = false;
      state.loadError = false;
      setFilter("all");
      render();
      form.reset();
      byId("match-date").value = today();
      closeDialog();
      showToast("Match saved. Your stats are up to date.");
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
      byId("match-dialog").showModal();
      byId("match-date").focus();
    });
    byId("close-dialog").addEventListener("click", closeDialog);
    byId("cancel-dialog").addEventListener("click", closeDialog);
    byId("match-form").addEventListener("submit", handleSubmit);
    byId("restore-demo").addEventListener("click", restoreDemo);
    document.querySelectorAll(".filter-button").forEach(function (button) {
      button.addEventListener("click", function () { setFilter(button.dataset.filter); });
    });
    byId("match-dialog").addEventListener("click", function (event) {
      if (event.target === byId("match-dialog")) {
        closeDialog();
      }
    });
    render();
  }

  document.addEventListener("DOMContentLoaded", initialize);
}());
