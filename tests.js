(function () {
  "use strict";

  const results = document.getElementById("test-results");
  const summary = document.getElementById("test-summary");
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  let pendingChecks = 0;

  function check(name, run) {
    const item = document.createElement("li");
    try {
      run();
      passed += 1;
      item.textContent = "PASS — " + name;
    } catch (error) {
      failed += 1;
      item.className = "fail";
      item.textContent = "FAIL — " + name + ": " + error.message;
    }
    results.appendChild(item);
  }

  function updateSummary() {
    if (pendingChecks) {
      summary.textContent = "Checking PWA assets…";
      summary.style.color = "#42622d";
      return;
    }
    if (failed) {
      summary.textContent = failed + " failed · " + passed + " passed" +
        (skipped ? " · " + skipped + " skipped" : "");
    } else if (skipped) {
      summary.textContent = passed + " passed · " + skipped + " skipped";
    } else {
      summary.textContent = "All " + passed + " checks passed.";
    }
    summary.style.color = failed ? "#8f4e3e" : "#42622d";
  }

  function checkAsync(name, run) {
    const item = document.createElement("li");
    results.appendChild(item);
    if (window.location.protocol === "file:") {
      skipped += 1;
      item.className = "skip";
      item.textContent = "SKIP — " + name + " (open tests.html with Live Server to check PWA files)";
      updateSummary();
      return;
    }

    pendingChecks += 1;
    updateSummary();
    Promise.resolve().then(run).then(function () {
      passed += 1;
      item.textContent = "PASS — " + name;
    }, function (error) {
      failed += 1;
      item.className = "fail";
      item.textContent = "FAIL — " + name + ": " + error.message;
    }).then(function () {
      pendingChecks -= 1;
      updateSummary();
    });
  }

  function equal(actual, expected, message) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(message || ("Expected " + JSON.stringify(expected) + " but got " + JSON.stringify(actual)));
    }
  }

  function throws(run, text) {
    let error = null;
    try {
      run();
    } catch (caught) {
      error = caught;
    }
    if (!error || (text && error.message.indexOf(text) === -1)) {
      throw new Error("Expected an error containing: " + text);
    }
  }

  function memoryStorage(initialValue) {
    let value = initialValue === undefined ? null : initialValue;
    return {
      getItem: function () { return value; },
      setItem: function (key, nextValue) { value = nextValue; },
      removeItem: function () { value = null; }
    };
  }

  const domain = window.PadelHubDomain;
  const georgeWin = domain.createMatch({
    date: "2026-10-10",
    venue: "Northside",
    players: ["George", "Amy"],
    partner: "",
    opponents: "Mia, Sam",
    score: "6-4, 3-6, 6-2"
  });
  const amyLoss = domain.createMatch({
    date: "2026-10-08",
    venue: "Riverside",
    players: ["Amy"],
    partner: "Taylor",
    opponents: "Jess, Morgan",
    score: "4-6, 3-6"
  });

  check("valid two-set score parses", function () {
    equal(domain.parseSetScore("6-4, 7-6"), [[6, 4], [7, 6]]);
  });
  check("valid three-set score parses", function () {
    equal(domain.parseSetScore("6-4, 3-6, 6-2"), [[6, 4], [3, 6], [6, 2]]);
  });
  check("unfinished and invalid scores are rejected", function () {
    throws(function () { domain.parseSetScore("6-4"); }, "two or three");
    throws(function () { domain.parseSetScore("6-4, 6-5"); }, "valid score");
    throws(function () { domain.parseSetScore("6-4, 3-6"); }, "best-of-three");
  });
  check("impossible calendar dates are rejected", function () {
    throws(function () {
      domain.createMatch({
        date: "2026-02-31", venue: "Northside", players: ["George", "Amy"], partner: "",
        opponents: "Mia, Sam", score: "6-4, 6-3"
      });
    }, "valid match date");
  });
  check("matches require a partner when only one primary player is selected", function () {
    throws(function () {
      domain.createMatch({
        date: "2026-10-10", venue: "Northside", players: ["George"], partner: "",
        opponents: "Mia, Sam", score: "6-4, 6-3"
      });
    }, "partner");
  });
  check("player statistics count appearances and wins", function () {
    const stats = domain.getPlayerStats([georgeWin, amyLoss], "Amy");
    equal([stats.matches, stats.wins, stats.losses, stats.winRate], [2, 1, 1, 50]);
  });
  check("player and summary stats calculate set, game, and third-set records", function () {
    const playerStats = domain.getPlayerStats([georgeWin, amyLoss], "Amy");
    equal([
      playerStats.setsWon, playerStats.setsPlayed, playerStats.setsWinRate,
      playerStats.gamesWon, playerStats.gamesPlayed, playerStats.gamesWinRate,
      playerStats.thirdSetDeciders
    ], [2, 5, 40, 22, 46, 48, { wins: 1, losses: 0, played: 1 }]);

    const summary = domain.getSummary([georgeWin, amyLoss]);
    equal([summary.setsWinRate, summary.gamesWinRate, summary.thirdSetDeciders],
      [40, 48, { wins: 1, losses: 0, played: 1 }]);

    const demoStats = domain.getPlayerStats(
      domain.createDemoMatches(new Date("2026-10-20T12:00:00")), "George");
    equal(demoStats.thirdSetDeciders, { wins: 1, losses: 1, played: 2 });
    const emptyStats = domain.getPlayerStats([], "Amy");
    equal([emptyStats.setsWinRate, emptyStats.gamesWinRate, emptyStats.thirdSetDeciders],
      [0, 0, { wins: 0, losses: 0, played: 0 }]);
  });
  check("editing a match preserves its ID and updates its validated details", function () {
    const edited = domain.updateMatch([georgeWin, amyLoss], georgeWin.id, {
      date: "2026-10-12",
      venue: "Northside Courts",
      players: ["George"],
      partner: "Alex",
      opponents: "Mia, Sam",
      score: "6-1, 6-2",
      matchType: "League",
      notes: "More patient at the net."
    });
    equal([edited.length, edited[0].id, edited[0].venue, edited[0].matchType, edited[0].notes],
      [2, georgeWin.id, "Northside Courts", "League", "More patient at the net."]);
    throws(function () { domain.updateMatch([amyLoss], georgeWin.id, {}); }, "could not be found");
  });
  check("deleting a match leaves the other scorebook entries intact", function () {
    const remaining = domain.removeMatch([georgeWin, amyLoss], georgeWin.id);
    equal(remaining.map(function (match) { return match.id; }), [amyLoss.id]);
    throws(function () { domain.removeMatch(remaining, georgeWin.id); }, "could not be found");
  });
  check("summary calculates win rate and current streak", function () {
    const stats = domain.getSummary([amyLoss, georgeWin]);
    equal([stats.matches, stats.wins, stats.winRate, stats.streak, stats.streakWon], [2, 1, 50, 1, true]);
  });
  check("match type filters combine with player filters", function () {
    const samples = domain.createDemoMatches(new Date("2026-10-20T12:00:00"));
    const league = domain.filterMatches(samples, { player: "all", matchType: "League" });
    const amyFriendly = domain.filterMatches(samples, { player: "Amy", matchType: "Friendly" });
    equal(league.map(function (match) { return match.id; }), ["demo-2"]);
    equal(amyFriendly.map(function (match) { return match.id; }), ["demo-1"]);
  });
  check("match type and notes are validated", function () {
    const match = domain.createMatch({
      date: "2026-10-10", venue: "Northside", players: ["George", "Amy"], partner: "",
      opponents: "Mia, Sam", score: "6-4, 6-3", matchType: "Tournament", notes: "  Work on lobs.  "
    });
    equal([match.matchType, match.notes], ["Tournament", "Work on lobs."]);
    throws(function () {
      domain.createMatch({
        date: "2026-10-10", venue: "Northside", players: ["George", "Amy"], partner: "",
        opponents: "Mia, Sam", score: "6-4, 6-3", matchType: "Casual"
      });
    }, "valid match type");
    throws(function () {
      domain.createMatch({
        date: "2026-10-10", venue: "Northside", players: ["George", "Amy"], partner: "",
        opponents: "Mia, Sam", score: "6-4, 6-3", notes: 42
      });
    }, "500 characters or fewer");
  });
  check("saved matches round-trip through browser storage", function () {
    const storage = memoryStorage();
    domain.saveMatches(storage, [georgeWin]);
    const loaded = domain.loadMatches(storage);
    equal([loaded.length, loaded[0].id, loaded[0].ourSets, loaded[0].matchType, loaded[0].notes],
      [1, georgeWin.id, georgeWin.ourSets, "Friendly", ""]);
  });
  check("missing saved data is distinct from an empty saved scorebook", function () {
    equal(domain.loadMatches(memoryStorage()), null);
    const storage = memoryStorage();
    domain.saveMatches(storage, []);
    equal(domain.loadMatches(storage), []);
  });
  check("legacy saved matches default missing type and notes safely", function () {
    const missingBoth = Object.assign({}, georgeWin);
    delete missingBoth.matchType;
    delete missingBoth.notes;
    const missingNotes = Object.assign({}, amyLoss, { matchType: "League" });
    delete missingNotes.notes;
    const storage = memoryStorage(JSON.stringify({
      version: 1,
      matches: [missingBoth, missingNotes]
    }));
    const loaded = domain.loadMatches(storage);
    equal(loaded.map(function (match) { return [match.matchType, match.notes]; }),
      [["Friendly", ""], ["League", ""]]);
  });
  check("JSON backup export and import round-trip matches", function () {
    const source = [georgeWin, amyLoss];
    const rawBackup = domain.exportScorebook(source);
    const backup = JSON.parse(rawBackup);
    equal(backup.schemaVersion, 1);
    if (Number.isNaN(new Date(backup.exportedAt).getTime())) {
      throw new Error("Export timestamp is not valid.");
    }
    const result = domain.importScorebook(rawBackup, []);
    equal([result.matches, result.importedCount, result.duplicateCount], [source, 2, 0]);
  });
  check("JSON backup import skips existing and repeated match IDs", function () {
    const rawBackup = domain.exportScorebook([georgeWin, amyLoss, amyLoss]);
    const result = domain.importScorebook(rawBackup, [georgeWin]);
    equal([result.matches.map(function (match) { return match.id; }), result.importedCount, result.duplicateCount],
      [[georgeWin.id, amyLoss.id], 1, 2]);
  });
  check("malformed and unsupported JSON backups are rejected", function () {
    throws(function () { domain.importScorebook("{not-json", []); }, "not valid JSON");
    const wrongVersion = JSON.stringify({ schemaVersion: 99, exportedAt: new Date().toISOString(), matches: [] });
    throws(function () { domain.importScorebook(wrongVersion, []); }, "not a supported");
    const invalidMatch = JSON.parse(domain.exportScorebook([georgeWin]));
    invalidMatch.matches[0].matchType = "Casual";
    throws(function () { domain.importScorebook(JSON.stringify(invalidMatch), []); }, "valid match type");
  });
  check("malformed saved data reports an error instead of being silently replaced", function () {
    throws(function () { domain.loadMatches(memoryStorage("{not-json")); }, "could not be read");
  });
  check("example matches cover pair and separate-player formats", function () {
    const samples = domain.createDemoMatches(new Date("2026-10-20T12:00:00"));
    equal(samples.length, 5);
    if (!samples.some(function (match) { return match.players.length === 2; }) ||
      !samples.some(function (match) { return match.players.length === 1; }) ||
      samples.some(function (match) {
        return domain.MATCH_TYPES.indexOf(match.matchType) === -1 || typeof match.notes !== "string";
      })) {
      throw new Error("Expected pair and separate-player examples with valid match metadata.");
    }
  });

  checkAsync("PWA manifest and offline assets are present", function () {
    return Promise.all([
      fetch("./manifest.json").then(function (response) {
        if (!response.ok) {
          throw new Error("manifest.json could not be loaded.");
        }
        return response.json();
      }),
      fetch("./sw.js", { method: "HEAD" }).then(function (response) {
        if (!response.ok) {
          throw new Error("sw.js could not be loaded.");
        }
      })
    ]).then(function (results) {
      const manifest = results[0];
      const requiredIcons = [
        ["./icon.svg", "any", "image/svg+xml"],
        ["./icon-192.png", "192x192", "image/png"],
        ["./icon-512.png", "512x512", "image/png"],
        ["./apple-touch-icon.png", "180x180", "image/png"]
      ];
      const hasRequiredIcons = requiredIcons.every(function (required) {
        return manifest.icons.some(function (icon) {
          return icon.src === required[0] && icon.sizes === required[1] && icon.type === required[2];
        });
      });
      if (manifest.name !== "Padel Hub" || manifest.short_name !== "Padel Hub" ||
        manifest.start_url !== "./index.html" || manifest.scope !== "./" ||
        manifest.display !== "standalone" || !manifest.theme_color ||
        !manifest.background_color || !hasRequiredIcons) {
        throw new Error("manifest.json is missing required install fields or icons.");
      }

      return Promise.all(requiredIcons.map(function (icon) {
        return fetch(icon[0], { method: "HEAD" }).then(function (response) {
          if (!response.ok) {
            throw new Error(icon[0] + " could not be loaded.");
          }
        });
      }));
    });
  });
}());
