/* ============================================================
 * VALORANT Aim Trainer — Persistence (localStorage)
 * Saves user settings and per-scenario personal records.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Storage = (function () {

    const SET_KEY = 'vatp.settings.v1';
    const REC_KEY = 'vatp.records.v1';
    const HIST_KEY = 'vatp.history.v1';
    const HIST_MAX = 500;
    let history = [];

    function load(State) {
        try {
            const raw = localStorage.getItem(SET_KEY);
            if (raw) {
                const data = JSON.parse(raw);
                State.settings = Object.assign({}, Trainer.Config.DEFAULT_SETTINGS, data);
                State.settings.crosshair = Object.assign({}, Trainer.Config.DEFAULT_SETTINGS.crosshair, data.crosshair || {});
                if (typeof data.sessionDuration === 'number') State.sessionDuration = data.sessionDuration;
                if (Trainer.Config.DIFFICULTIES[data.difficulty]) State.difficulty = data.difficulty;
            }
        } catch (e) { /* corrupted / unavailable storage — keep defaults */ }

        try {
            const raw = localStorage.getItem(REC_KEY);
            if (raw) State.records = JSON.parse(raw);
        } catch (e) { /* ignore */ }
        try {
            const raw = localStorage.getItem(HIST_KEY);
            if (raw) history = sanitizeHistory(JSON.parse(raw));
        } catch (e) { history = []; }
    }

    // Keeps only well-formed sessions, newest last, capped to HIST_MAX.
    function sanitizeHistory(list) {
        if (!Array.isArray(list)) return [];
        const scenarios = Trainer.Config.SCENARIOS;
        const num = function (v) { return typeof v === 'number' && isFinite(v); };
        return list.filter(function (x) {
            return x && num(x.t) && scenarios[x.scn] && num(x.score) && num(x.acc) && num(x.kps);
        }).map(function (x) {
            return { t: x.t, scn: x.scn, dur: num(x.dur) ? x.dur : 0, score: x.score, acc: x.acc,
                     kps: x.kps, rt: num(x.rt) ? x.rt : 0, sens: num(x.sens) ? x.sens : 0, dpi: num(x.dpi) ? x.dpi : 0,
                     diff: Trainer.Config.DIFFICULTIES[x.diff] ? x.diff : 'normal' };
        }).sort(function (a, b) { return a.t - b.t; }).slice(-HIST_MAX);
    }

    function saveHistory() {
        try { localStorage.setItem(HIST_KEY, JSON.stringify(history)); } catch (e) { /* ignore */ }
    }

    function addSession(session) {
        history = sanitizeHistory(history.concat([session]));
        saveHistory();
    }

    function getHistory(scenarioKey) {
        return scenarioKey ? history.filter(function (x) { return x.scn === scenarioKey; }) : history.slice();
    }

    function clearHistory() {
        history = [];
        saveHistory();
    }

    // Merges imported sessions, skipping ones already present (same time + scenario).
    // Returns how many were added, or -1 if the payload is not a valid list.
    function importHistory(list) {
        if (!Array.isArray(list)) return -1;
        const clean = sanitizeHistory(list);
        const seen = {};
        history.forEach(function (x) { seen[x.t + '|' + x.scn] = true; });
        const fresh = clean.filter(function (x) { return !seen[x.t + '|' + x.scn]; });
        history = sanitizeHistory(history.concat(fresh));
        saveHistory();
        return fresh.length;
    }

    function saveSettings() {
        const s = Trainer.State.settings;
        const payload = Object.assign({}, s, { sessionDuration: Trainer.State.sessionDuration, difficulty: Trainer.State.difficulty });
        try { localStorage.setItem(SET_KEY, JSON.stringify(payload)); } catch (e) { /* ignore */ }
    }

    function getRecord(scenarioKey) {
        return Trainer.State.records[scenarioKey] || null;
    }

    function submitRecord(scenarioKey, data) {
        const prev = Trainer.State.records[scenarioKey] || null;
        const isNew = !prev || data.score > prev.score;
        if (isNew) Trainer.State.records[scenarioKey] = data;
        try { localStorage.setItem(REC_KEY, JSON.stringify(Trainer.State.records)); } catch (e) { /* ignore */ }
        return { isNew: isNew, prev: prev };
    }

    return {
        load: load,
        saveSettings: saveSettings,
        getRecord: getRecord,
        submitRecord: submitRecord,
        addSession: addSession,
        getHistory: getHistory,
        clearHistory: clearHistory,
        importHistory: importHistory
    };
})();