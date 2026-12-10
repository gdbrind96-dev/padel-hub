(function () {
  "use strict";

  const results = document.getElementById("test-results");
  const summary = document.getElementById("test-summary");
  let passed = 0;
  let failed = 0;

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
  check("summary calculates win rate and current streak", function () {
    const stats = domain.getSummary([amyLoss, georgeWin]);
    equal([stats.matches, stats.wins, stats.winRate, stats.streak, stats.streakWon], [2, 1, 50, 1, true]);
  });
  check("saved matches round-trip through browser storage", function () {
    const storage = memoryStorage();
    domain.saveMatches(storage, [georgeWin]);
    const loaded = domain.loadMatches(storage);
    equal([loaded.length, loaded[0].id, loaded[0].ourSets], [1, georgeWin.id, georgeWin.ourSets]);
  });
  check("missing saved data is distinct from an empty saved scorebook", function () {
    equal(domain.loadMatches(memoryStorage()), null);
    const storage = memoryStorage();
    domain.saveMatches(storage, []);
    equal(domain.loadMatches(storage), []);
  });
  check("malformed saved data reports an error instead of being silently replaced", function () {
    throws(function () { domain.loadMatches(memoryStorage("{not-json")); }, "could not be read");
  });
  check("example matches cover pair and separate-player formats", function () {
    const samples = domain.createDemoMatches(new Date("2026-10-20T12:00:00"));
    equal(samples.length, 5);
    if (!samples.some(function (match) { return match.players.length === 2; }) ||
      !samples.some(function (match) { return match.players.length === 1; })) {
      throw new Error("Expected both together and separate-player examples.");
    }
  });

  summary.textContent = failed ? failed + " failed · " + passed + " passed" : "All " + passed + " checks passed.";
  summary.style.color = failed ? "#8f4e3e" : "#42622d";
}());
