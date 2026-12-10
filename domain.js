(function (global) {
  "use strict";

  const STORAGE_KEY = "padel-hub.matches.v1";
  const PLAYERS = ["George", "Amy"];
  const MATCH_TYPES = ["League", "Friendly", "Tournament", "Coaching"];
  const BACKUP_SCHEMA_VERSION = 1;

  function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function makeDate(daysAgo, referenceDate) {
    const date = new Date(referenceDate || Date.now());
    date.setDate(date.getDate() - daysAgo);
    return localDateString(date);
  }

  function createDemoMatches(referenceDate) {
    return [
      { id: "demo-1", date: makeDate(2, referenceDate), venue: "Northside Padel", players: ["George", "Amy"], partner: "", opponents: ["Mia", "Sam"], ourSets: [[6, 4], [6, 3]], matchType: "Friendly", notes: "Great communication at the net." },
      { id: "demo-2", date: makeDate(5, referenceDate), venue: "The Padel Club", players: ["George"], partner: "Alex", opponents: ["Jamie", "Chris"], ourSets: [[6, 3], [4, 6], [3, 6]], matchType: "League", notes: "Stay patient on the return." },
      { id: "demo-3", date: makeDate(8, referenceDate), venue: "Riverside Courts", players: ["Amy"], partner: "Taylor", opponents: ["Morgan", "Jess"], ourSets: [[6, 2], [6, 4]], matchType: "Coaching", notes: "" },
      { id: "demo-4", date: makeDate(12, referenceDate), venue: "Northside Padel", players: ["George", "Amy"], partner: "", opponents: ["Riley", "Jordan"], ourSets: [[6, 7], [6, 4], [6, 4]], matchType: "Tournament", notes: "Turn defense into attack sooner." },
      { id: "demo-5", date: makeDate(16, referenceDate), venue: "The Padel Club", players: ["George"], partner: "Amy", opponents: ["Casey", "Robin"], ourSets: [[4, 6], [5, 7]], matchType: "Friendly", notes: "" }
    ];
  }

  function parseSetScore(value) {
    if (typeof value !== "string" || !value.trim()) {
      throw new Error("Enter the games score for each set, for example 6-4, 6-3.");
    }

    const entries = value.split(",").map(function (item) { return item.trim(); });
    if (entries.length < 2 || entries.length > 3 || entries.some(function (item) { return !item; })) {
      throw new Error("A padel match score needs two or three complete sets.");
    }

    const sets = entries.map(function (entry) {
      const score = entry.match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
      if (!score) {
        throw new Error("Use a score for every set, like 6-4, 3-6, 6-2.");
      }

      const ours = Number(score[1]);
      const theirs = Number(score[2]);
      const isRegularSet = Math.max(ours, theirs) === 6 && Math.min(ours, theirs) <= 4;
      const isLongSet = Math.max(ours, theirs) === 7 && (Math.min(ours, theirs) === 5 || Math.min(ours, theirs) === 6);
      if (!isRegularSet && !isLongSet) {
        throw new Error("Each set must have a valid score, such as 6-3, 7-5, or 7-6.");
      }

      return [ours, theirs];
    });

    const ourWins = sets.filter(function (set) { return set[0] > set[1]; }).length;
    const theirWins = sets.length - ourWins;
    if (!((sets.length === 2 && (ourWins === 2 || theirWins === 2)) ||
      (sets.length === 3 && ourWins === 2 && theirWins === 1) ||
      (sets.length === 3 && theirWins === 2 && ourWins === 1))) {
      throw new Error("The set scores must add up to a completed best-of-three match.");
    }

    return sets;
  }

  function validateMatch(match) {
    if (!match || typeof match !== "object") {
      throw new Error("Match details are incomplete.");
    }
    if (typeof match.id !== "string" || !match.id) {
      throw new Error("This match is missing its record ID.");
    }
    const dateParts = typeof match.date === "string" ? match.date.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
    const parsedDate = dateParts ? new Date(match.date + "T00:00:00") : null;
    if (!dateParts || Number.isNaN(parsedDate.getTime()) ||
      parsedDate.getFullYear() !== Number(dateParts[1]) ||
      parsedDate.getMonth() + 1 !== Number(dateParts[2]) ||
      parsedDate.getDate() !== Number(dateParts[3])) {
      throw new Error("Choose a valid match date.");
    }
    if (typeof match.venue !== "string" || !match.venue.trim() || match.venue.length > 60) {
      throw new Error("Enter a court or club name (up to 60 characters).");
    }
    if (!Array.isArray(match.players) || match.players.length < 1 || match.players.length > 2 ||
      match.players.some(function (name) { return PLAYERS.indexOf(name) === -1; }) ||
      new Set(match.players).size !== match.players.length) {
      throw new Error("Choose George, Amy, or both as the players on your side.");
    }
    if (typeof match.partner !== "string" || match.partner.trim().length > 40) {
      throw new Error("Partner names must be 40 characters or fewer.");
    }
    if ((match.players.length === 1 && !match.partner.trim()) ||
      (match.players.length === 2 && match.partner.trim())) {
      throw new Error("Add a partner when George or Amy plays alone; leave it blank when they play together.");
    }
    if (!Array.isArray(match.opponents) || match.opponents.length !== 2 ||
      match.opponents.some(function (name) { return typeof name !== "string" || !name.trim() || name.trim().length > 40; })) {
      throw new Error("Enter the names of both opponents.");
    }
    if (!Array.isArray(match.ourSets) || match.ourSets.length < 2 || match.ourSets.length > 3) {
      throw new Error("Enter two or three set scores.");
    }
    const matchType = match.matchType === undefined ? "Friendly" : match.matchType;
    if (MATCH_TYPES.indexOf(matchType) === -1) {
      throw new Error("Choose a valid match type.");
    }
    const notes = match.notes === undefined ? "" : match.notes;
    if (typeof notes !== "string" || notes.length > 500) {
      throw new Error("Tactical notes must be 500 characters or fewer.");
    }
    const parsedScore = parseSetScore(match.ourSets.map(function (set) {
      if (!Array.isArray(set) || set.length !== 2) {
        throw new Error("A saved match contains an invalid set score.");
      }
      return set[0] + "-" + set[1];
    }).join(", "));
    return {
      id: match.id,
      date: match.date,
      venue: match.venue.trim(),
      players: match.players.slice(),
      partner: match.partner.trim(),
      opponents: match.opponents.map(function (name) { return name.trim(); }),
      ourSets: parsedScore,
      matchType: matchType,
      notes: notes.trim()
    };
  }

  function createMatch(input) {
    const selectedPlayers = Array.isArray(input.players) ? input.players.slice() : [];
    const opponents = typeof input.opponents === "string" ?
      input.opponents.split(",").map(function (name) { return name.trim(); }).filter(Boolean) : [];
    const match = {
      id: "match-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      date: input.date,
      venue: typeof input.venue === "string" ? input.venue.trim() : "",
      players: selectedPlayers,
      partner: typeof input.partner === "string" ? input.partner.trim() : "",
      opponents: opponents,
      ourSets: parseSetScore(input.score),
      matchType: input.matchType,
      notes: input.notes
    };
    if (opponents.length !== 2) {
      throw new Error("Enter two opponent names separated by a comma.");
    }
    return validateMatch(match);
  }

  function isWin(match) {
    const ourSetsWon = match.ourSets.filter(function (set) { return set[0] > set[1]; }).length;
    return ourSetsWon === 2;
  }

  function getScoreStats(matches) {
    let setsWon = 0;
    let setsPlayed = 0;
    let gamesWon = 0;
    let gamesPlayed = 0;
    let deciderWins = 0;
    let deciderLosses = 0;

    matches.forEach(function (match) {
      match.ourSets.forEach(function (set) {
        setsWon += set[0] > set[1] ? 1 : 0;
        setsPlayed += 1;
        gamesWon += set[0];
        gamesPlayed += set[0] + set[1];
      });
      if (match.ourSets.length === 3) {
        if (isWin(match)) {
          deciderWins += 1;
        } else {
          deciderLosses += 1;
        }
      }
    });

    const decidersPlayed = deciderWins + deciderLosses;
    return {
      setsWon: setsWon,
      setsPlayed: setsPlayed,
      setsWinRate: setsPlayed ? Math.round((setsWon / setsPlayed) * 100) : 0,
      gamesWon: gamesWon,
      gamesPlayed: gamesPlayed,
      gamesWinRate: gamesPlayed ? Math.round((gamesWon / gamesPlayed) * 100) : 0,
      thirdSetDeciders: {
        wins: deciderWins,
        losses: deciderLosses,
        played: decidersPlayed
      }
    };
  }

  function getPlayerStats(matches, player) {
    const played = matches.filter(function (match) { return match.players.indexOf(player) !== -1; });
    const wins = played.filter(isWin).length;
    return Object.assign({
      matches: played.length,
      wins: wins,
      losses: played.length - wins,
      winRate: played.length ? Math.round((wins / played.length) * 100) : 0
    }, getScoreStats(played));
  }

  function getSummary(matches) {
    const ordered = matches.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    const wins = ordered.filter(isWin).length;
    let streak = 0;
    let streakResult = null;
    for (let index = 0; index < ordered.length; index += 1) {
      const result = isWin(ordered[index]);
      if (streakResult === null) {
        streakResult = result;
      }
      if (result !== streakResult) {
        break;
      }
      streak += 1;
    }
    return Object.assign({
      matches: ordered.length,
      wins: wins,
      losses: ordered.length - wins,
      winRate: ordered.length ? Math.round((wins / ordered.length) * 100) : 0,
      streak: streak,
      streakWon: streakResult
    }, getScoreStats(ordered));
  }

  function updateMatch(matches, matchId, input) {
    if (!Array.isArray(matches) || typeof matchId !== "string" || !matchId) {
      throw new Error("The match to edit could not be found.");
    }

    const safeMatches = matches.map(validateMatch);
    const matchIndex = safeMatches.findIndex(function (match) { return match.id === matchId; });
    if (matchIndex === -1) {
      throw new Error("The match to edit could not be found.");
    }

    const updatedMatch = createMatch(input);
    updatedMatch.id = matchId;
    safeMatches[matchIndex] = validateMatch(updatedMatch);
    return safeMatches;
  }

  function removeMatch(matches, matchId) {
    if (!Array.isArray(matches) || typeof matchId !== "string" || !matchId) {
      throw new Error("The match to delete could not be found.");
    }
    const safeMatches = matches.map(validateMatch);
    const remaining = safeMatches.filter(function (match) { return match.id !== matchId; });
    if (remaining.length === safeMatches.length) {
      throw new Error("The match to delete could not be found.");
    }
    return remaining;
  }

  function filterMatches(matches, filters) {
    const playerFilter = filters && filters.player ? filters.player : "all";
    const matchTypeFilter = filters && filters.matchType ? filters.matchType : "all";
    return matches.filter(function (match) {
      const matchesPlayer = playerFilter === "all" ||
        (playerFilter === "pair" ? match.players.length === 2 : match.players.indexOf(playerFilter) !== -1);
      const matchType = match.matchType === undefined ? "Friendly" : match.matchType;
      return matchesPlayer && (matchTypeFilter === "all" || matchType === matchTypeFilter);
    });
  }

  function loadMatches(storage) {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) {
      return null;
    }

    let payload;
    try {
      payload = JSON.parse(raw);
    } catch (error) {
      throw new Error("Saved match data could not be read. Use Restore demo to start a fresh tracker.");
    }
    if (!payload || payload.version !== 1 || !Array.isArray(payload.matches)) {
      throw new Error("Saved match data has an unsupported format. Use Restore demo to start a fresh tracker.");
    }
    return payload.matches.map(validateMatch);
  }

  function saveMatches(storage, matches) {
    const safeMatches = matches.map(validateMatch);
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, matches: safeMatches }));
  }

  function exportScorebook(matches) {
    if (!Array.isArray(matches)) {
      throw new Error("The scorebook must be a list of matches.");
    }
    return JSON.stringify({
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      matches: matches.map(validateMatch)
    }, null, 2);
  }

  function importScorebook(rawJson, existingMatches) {
    if (typeof rawJson !== "string") {
      throw new Error("The selected file is not valid JSON.");
    }

    let backup;
    try {
      backup = JSON.parse(rawJson);
    } catch (error) {
      throw new Error("The selected file is not valid JSON.");
    }
    if (!backup || backup.schemaVersion !== BACKUP_SCHEMA_VERSION ||
      typeof backup.exportedAt !== "string" ||
      Number.isNaN(new Date(backup.exportedAt).getTime()) ||
      new Date(backup.exportedAt).toISOString() !== backup.exportedAt ||
      !Array.isArray(backup.matches)) {
      throw new Error("This is not a supported Padel Hub backup.");
    }
    if (!Array.isArray(existingMatches)) {
      throw new Error("The current scorebook must be a list of matches.");
    }

    const merged = existingMatches.map(validateMatch);
    const seenIds = new Set(merged.map(function (match) { return match.id; }));
    let duplicateCount = 0;
    backup.matches.map(validateMatch).forEach(function (match) {
      if (seenIds.has(match.id)) {
        duplicateCount += 1;
        return;
      }
      seenIds.add(match.id);
      merged.push(match);
    });

    return {
      matches: merged,
      importedCount: backup.matches.length - duplicateCount,
      duplicateCount: duplicateCount
    };
  }

  function clearSavedMatches(storage) {
    storage.removeItem(STORAGE_KEY);
  }

  global.PadelHubDomain = {
    STORAGE_KEY: STORAGE_KEY,
    PLAYERS: PLAYERS.slice(),
    MATCH_TYPES: MATCH_TYPES.slice(),
    localDateString: localDateString,
    createDemoMatches: createDemoMatches,
    parseSetScore: parseSetScore,
    validateMatch: validateMatch,
    createMatch: createMatch,
    isWin: isWin,
    getPlayerStats: getPlayerStats,
    getSummary: getSummary,
    updateMatch: updateMatch,
    removeMatch: removeMatch,
    filterMatches: filterMatches,
    loadMatches: loadMatches,
    saveMatches: saveMatches,
    exportScorebook: exportScorebook,
    importScorebook: importScorebook,
    clearSavedMatches: clearSavedMatches
  };
}(window));
