/* ============================================================
 * VALORANT Aim Trainer — Persistence (localStorage)
 * Saves user settings and per-scenario personal records.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Storage = (function () {

    const SET_KEY = 'vatp.settings.v1';
    const REC_KEY = 'vatp.records.v1';

    function load(State) {
        try {
            const raw = localStorage.getItem(SET_KEY);
            if (raw) {
                const data = JSON.parse(raw);
                State.settings = Object.assign({}, Trainer.Config.DEFAULT_SETTINGS, data);
                State.settings.crosshair = Object.assign({}, Trainer.Config.DEFAULT_SETTINGS.crosshair, data.crosshair || {});
                if (typeof data.sessionDuration === 'number') State.sessionDuration = data.sessionDuration;
            }
        } catch (e) { /* corrupted / unavailable storage — keep defaults */ }

        try {
            const raw = localStorage.getItem(REC_KEY);
            if (raw) State.records = JSON.parse(raw);
        } catch (e) { /* ignore */ }
    }

    function saveSettings() {
        const s = Trainer.State.settings;
        const payload = Object.assign({}, s, { sessionDuration: Trainer.State.sessionDuration });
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
        submitRecord: submitRecord
    };
})();