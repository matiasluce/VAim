/* ============================================================
 * VALORANT Aim Trainer — UI / DOM layer
 * Tabs, scenario & duration selection, sensitivity calculator,
 * crosshair customizer + presets, settings, HUD, pause and summary.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.UI = (function () {

    const $ = function (id) { return document.getElementById(id); };
    const CLASSES = {
        tabBtnActive: 'px-5 py-2 font-bold uppercase tracking-wider text-sm transition-all text-valRed border-b-2 border-valRed',
        tabBtnIdle: 'px-5 py-2 font-bold uppercase tracking-wider text-sm transition-all text-slate-400 hover:text-white border-b-2 border-transparent',
        durActive: 'dur-btn px-4 py-1.5 text-sm font-bold rounded bg-valRed text-white',
        durIdle: 'dur-btn px-4 py-1.5 text-sm font-bold rounded bg-valGray text-slate-400 hover:text-white',
        diffActive: 'diff-btn px-4 py-1.5 text-sm font-bold rounded bg-valRed text-white',
        diffIdle: 'diff-btn px-4 py-1.5 text-sm font-bold rounded bg-valGray text-slate-400 hover:text-white'
    };

    let hudAccVal = null;
    let hudScoreVal = null;
    let hudTimerVal = null;
    let hudAccLabelVal = null;

    /* ------------------------------------------------------------
     * MENU: tabs, scenarios, duration
     * ---------------------------------------------------------- */

    function bind() {
        ['scenarios', 'sensitivity', 'crosshair', 'history', 'settings'].forEach(function (t) {
            $('tab-btn-' + t).addEventListener('click', function () { switchTab(t); });
        });

        Object.keys(Trainer.Config.SCENARIOS).forEach(function (k) {
            $('card-' + k).addEventListener('click', function () { selectScenario(k); });
        });

        // Difficulty
        Object.keys(Trainer.Config.DIFFICULTIES).forEach(function (k) {
            $('diff-' + k).addEventListener('click', function () { setDifficulty(k); });
        });

        // Routines: the card selects routine mode, the dropdown picks which one
        const routineSel = $('routine-select');
        Object.keys(Trainer.Config.ROUTINES).forEach(function (k) {
            const opt = document.createElement('option');
            opt.value = k;
            opt.textContent = Trainer.Config.ROUTINES[k].label;
            routineSel.appendChild(opt);
        });
        routineSel.value = Trainer.Config.ROUTINES[Trainer.State.mode] ? Trainer.State.mode : 'warmup';
        routineSel.addEventListener('change', selectRoutine);
        $('card-routine').addEventListener('click', selectRoutine);

        $('dur-15').addEventListener('click', function () { setDuration(15); });
        $('dur-30').addEventListener('click', function () { setDuration(30); });
        $('dur-60').addEventListener('click', function () { setDuration(60); });
        $('dur-120').addEventListener('click', function () { setDuration(120); });
        $('dur-inf').addEventListener('click', function () { setDuration(0); });

        // Sensitivity
        $('input-val-sens').addEventListener('input', onSensInput);
        $('slider-val-sens').addEventListener('input', function (e) {
            $('input-val-sens').value = e.target.value;
            onSensInput();
        });
        $('select-dpi').addEventListener('change', onDpiChange);
        $('input-dpi-custom').addEventListener('input', function () {
            if (parseInt($('select-dpi').value, 10) !== 0) $('select-dpi').value = 0;
            onDpiChange();
        });

        Trainer.History.bind();

        // Sensitivity converter (other game -> Valorant)
        $('conv-game').addEventListener('change', updateConverter);
        $('conv-sens').addEventListener('input', updateConverter);
        $('conv-apply').addEventListener('click', function () {
            const v = convertedSens();
            if (v === null) return;
            $('input-val-sens').value = v;
            onSensInput();
        });
        updateConverter();

        // Crosshair
        $('ch-preset').addEventListener('change', function (e) { applyPreset(e.target.value); });
        ['ch-color-picker', 'ch-length', 'ch-thickness', 'ch-gap', 'ch-opacity', 'ch-outline', 'ch-dot-toggle']
            .forEach(function (id) {
                const el = $(id);
                el.addEventListener('input', onCrosshairChange);
                el.addEventListener('change', onCrosshairChange);
            });

        // Settings
        $('chk-sound').addEventListener('change', function (e) {
            Trainer.State.settings.soundEnabled = e.target.checked;
            Trainer.Audio.setEnabled(e.target.checked);
            Trainer.Storage.saveSettings();
        });
        $('vol').addEventListener('input', function (e) {
            Trainer.State.settings.volume = parseFloat(e.target.value);
            Trainer.Audio.setVolume(Trainer.State.settings.volume);
            Trainer.Storage.saveSettings();
        });
        $('btn-fullscreen').addEventListener('click', toggleFullscreen);

        // Session buttons
        $('btn-start').addEventListener('click', function () { Trainer.Game.start(); });
        $('btn-resume').addEventListener('click', function () { Trainer.Input.resume(); });
        $('btn-pause-restart').addEventListener('click', function () { Trainer.Game.restart(); });
        $('btn-pause-finish').addEventListener('click', function () { Trainer.Game.finish(); });
        $('btn-pause-quit').addEventListener('click', function () { Trainer.Game.toMenu(); });
        $('btn-sum-restart').addEventListener('click', function () { Trainer.Game.summaryPrimary(); });
        $('btn-sum-menu').addEventListener('click', function () { Trainer.Game.toMenu(); });
    }

    function switchTab(name) {
        document.querySelectorAll('.tab-content').forEach(function (el) { el.classList.add('hidden'); });
        $('tab-' + name).classList.remove('hidden');

        if (name === 'history') Trainer.History.refresh();

        ['scenarios', 'sensitivity', 'crosshair', 'history', 'settings'].forEach(function (t) {
            const btn = $('tab-btn-' + t);
            btn.className = (t === name) ? CLASSES.tabBtnActive : CLASSES.tabBtnIdle;
        });
    }

    function selectScenario(key) {
        Trainer.State.activeScenario = key;
        Trainer.State.mode = 'single';
        document.querySelectorAll('.scenario-card').forEach(function (card) {
            card.classList.remove('border-valRed', 'val-scn-active');
            card.classList.add('border-slate-800');
        });
        const card = $('card-' + key);
        card.classList.remove('border-slate-800');
        card.classList.add('border-valRed', 'val-scn-active');
    }

    function setDuration(seconds) {
        Trainer.State.sessionDuration = seconds;
        Trainer.Storage.saveSettings();
        document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.className = CLASSES.durIdle;
        });
        const id = seconds === 0 ? 'dur-inf' : 'dur-' + seconds;
        $(id).className = CLASSES.durActive;
        updateRoutineMeta();
    }

    function setDifficulty(key) {
        if (!Trainer.Config.DIFFICULTIES[key]) return;
        Trainer.State.difficulty = key;
        Trainer.Storage.saveSettings();
        Object.keys(Trainer.Config.DIFFICULTIES).forEach(function (k) {
            $('diff-' + k).className = k === key ? CLASSES.diffActive : CLASSES.diffIdle;
        });
    }

    // Routine card: selects routine mode with the chosen routine
    function selectRoutine() {
        const key = $('routine-select').value;
        if (!Trainer.Config.ROUTINES[key]) return;
        Trainer.State.mode = key;
        document.querySelectorAll('.scenario-card').forEach(function (card) {
            card.classList.remove('border-valRed', 'val-scn-active');
            card.classList.add('border-slate-800');
        });
        const card = $('card-routine');
        card.classList.remove('border-slate-800');
        card.classList.add('border-valRed', 'val-scn-active');
        updateRoutineMeta();
    }

    function updateRoutineMeta() {
        const el = $('routine-meta');
        if (!el) return;
        const r = Trainer.Config.ROUTINES[$('routine-select').value];
        if (!r) return;
        const dur = Trainer.State.sessionDuration || 30;
        const total = r.steps.length * dur;
        const m = Math.floor(total / 60);
        const sec = total % 60;
        el.textContent = r.steps.length + ' ejercicios · ' + m + ':' + String(sec).padStart(2, '0') + ' min';
        $('card-routine').title = r.steps.map(function (k) { return Trainer.Config.SCENARIOS[k].label; }).join(' → ');
    }

    /* ------------------------------------------------------------
     * SENSITIVITY CALCULATOR (Valorant physics)
     * ---------------------------------------------------------- */

    function onSensInput() {
        const v = Math.max(0.01, Math.min(5, parseFloat($('input-val-sens').value) || 0.4));
        Trainer.State.settings.valorantSens = v;
        $('input-val-sens').value = v;
        $('slider-val-sens').value = Math.min(2, v);
        updateSensitivityCalculations();
        Trainer.Storage.saveSettings();
    }

    function onDpiChange() {
        const sel = parseInt($('select-dpi').value, 10);
        const custom = parseInt($('input-dpi-custom').value, 10);
        let v;
        if (sel === 0) {
            v = (custom >= 100 && custom <= 20000) ? custom : 800;
        } else {
            v = sel;
        }
        Trainer.State.settings.dpi = v;
        $('input-dpi-custom').value = v;
        updateSensitivityCalculations();
        Trainer.Storage.saveSettings();
    }

    // Same physical rotation: otherSens * otherYaw = valSens * valorantYaw
    function convertedSens() {
        const yaw = parseFloat($('conv-game').value);
        const sens = parseFloat($('conv-sens').value);
        if (!(yaw > 0) || !(sens > 0)) return null;
        const v = sens * yaw / Trainer.Config.VALORANT_YAW_DEG;
        return Math.round(Math.max(0.01, Math.min(5, v)) * 1000) / 1000;
    }

    function updateConverter() {
        const v = convertedSens();
        $('conv-result').innerText = v === null ? '-' : v.toFixed(3);
    }

    function updateSensitivityCalculations() {
        const s = Trainer.State.settings;
        const yaw = Trainer.Config.VALORANT_YAW_DEG;

        const countsPer360 = 360 / (yaw * s.valorantSens);
        const inchesPer360 = countsPer360 / s.dpi;
        const cmPer360 = inchesPer360 * 2.54;

        $('calc-edpi').innerText = Math.round(s.valorantSens * s.dpi);
        $('calc-cm360').innerText = cmPer360.toFixed(1) + ' cm';
        $('calc-in360').innerText = inchesPer360.toFixed(2) + ' in';
        $('calc-counts').innerText = Math.round(countsPer360) + ' counts';
    }

    /* ------------------------------------------------------------
     * CROSSHAIR CUSTOMIZER
     * ---------------------------------------------------------- */

    function onCrosshairChange() {
        const c = Trainer.State.settings.crosshair;
        c.color = $('ch-color-picker').value;
        c.length = parseInt($('ch-length').value, 10);
        c.thickness = parseInt($('ch-thickness').value, 10);
        c.gap = parseInt($('ch-gap').value, 10);
        c.opacity = parseFloat($('ch-opacity').value);
        c.outline = $('ch-outline').checked;
        c.showDot = $('ch-dot-toggle').checked;
        $('ch-preset').value = 'custom';
        applyCrosshair();
        Trainer.Storage.saveSettings();
    }

    function applyPreset(name) {
        const presets = {
            default: { color: '#00f0ff', length: 8, thickness: 2, gap: 3, opacity: 1, outline: false, showDot: true },
            tenz:    { color: '#ffffff', length: 8, thickness: 2, gap: 4, opacity: 1, outline: true,  showDot: true },
            aspas:   { color: '#ff4655', length: 9, thickness: 2, gap: 3, opacity: 1, outline: false, showDot: false },
            clasico: { color: '#1bff6b', length: 7, thickness: 2, gap: 2, opacity: 1, outline: true,  showDot: true }
        };
        const c = presets[name] || presets.default;
        Object.assign(Trainer.State.settings.crosshair, c);
        syncCrosshairForm();
        applyCrosshair();
        Trainer.Storage.saveSettings();
    }

    function applyCrosshair() {
        const c = Trainer.State.settings.crosshair;
        const length = c.length + 'px';
        const th = Math.max(2, c.thickness) + 'px';
        const gap = c.gap + 'px';
        const shadow = c.outline ? '0 0 0 1px rgba(0,0,0,0.55)' : 'none';

        ['ch', 'prev-ch'].forEach(function (prefix) {
            const dot = $(prefix + '-dot');
            dot.style.left = '0';
            dot.style.top = '0';
            dot.style.transform = 'translate(-50%,-50%)';
            dot.style.width = th;
            dot.style.height = th;
            dot.style.backgroundColor = c.color;
            dot.style.opacity = c.opacity;
            dot.style.display = c.showDot ? 'block' : 'none';
            dot.style.boxShadow = shadow;

            const top = $(prefix + '-top');
            top.style.left = '0';
            top.style.bottom = gap;
            top.style.transform = 'translateX(-50%)';
            top.style.width = th;
            top.style.height = length;
            top.style.backgroundColor = c.color;
            top.style.opacity = c.opacity;
            top.style.boxShadow = shadow;

            const bottom = $(prefix + '-bottom');
            bottom.style.left = '0';
            bottom.style.top = gap;
            bottom.style.transform = 'translateX(-50%)';
            bottom.style.width = th;
            bottom.style.height = length;
            bottom.style.backgroundColor = c.color;
            bottom.style.opacity = c.opacity;
            bottom.style.boxShadow = shadow;

            const left = $(prefix + '-left');
            left.style.top = '0';
            left.style.right = gap;
            left.style.transform = 'translateY(-50%)';
            left.style.height = th;
            left.style.width = length;
            left.style.backgroundColor = c.color;
            left.style.opacity = c.opacity;
            left.style.boxShadow = shadow;

            const right = $(prefix + '-right');
            right.style.top = '0';
            right.style.left = gap;
            right.style.transform = 'translateY(-50%)';
            right.style.height = th;
            right.style.width = length;
            right.style.backgroundColor = c.color;
            right.style.opacity = c.opacity;
            right.style.boxShadow = shadow;
        });
    }

    function syncCrosshairForm() {
        const c = Trainer.State.settings.crosshair;
        $('ch-color-picker').value = c.color;
        $('ch-length').value = c.length;
        $('ch-thickness').value = c.thickness;
        $('ch-gap').value = c.gap;
        $('ch-opacity').value = c.opacity;
        $('ch-outline').checked = c.outline;
        $('ch-dot-toggle').checked = c.showDot;
        $('ch-preset').value = 'custom';
    }

    /* ------------------------------------------------------------
     * SETTINGS helpers
     * ---------------------------------------------------------- */

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
        } else {
            if (document.exitFullscreen) document.exitFullscreen();
        }
    }

    function applySettingsToForm() {
        const s = Trainer.State.settings;
        $('input-val-sens').value = s.valorantSens;
        $('slider-val-sens').value = Math.min(2, s.valorantSens);
        const commonDpi = [400, 800, 1200, 1600, 3200];
        $('select-dpi').value = commonDpi.indexOf(s.dpi) !== -1 ? s.dpi : 0;
        $('input-dpi-custom').value = s.dpi;
        syncCrosshairForm();
        $('chk-sound').checked = s.soundEnabled;
        $('vol').value = s.volume;
        setDuration(Trainer.State.sessionDuration);
        setDifficulty(Trainer.State.difficulty);
        selectScenario(Trainer.State.activeScenario);
    }

    function updateScenarioCards() {
        Object.keys(Trainer.Config.SCENARIOS).forEach(function (k) {
            const rec = Trainer.Storage.getRecord(k);
            const el = $('best-' + k);
            if (el) el.innerText = rec ? rec.score + ' pts' : '—';
        });
    }

    /* ------------------------------------------------------------
     * SESSION LAYERS (HUD / pause / summary)
     * ---------------------------------------------------------- */

    function hideOverlays() {
        $('summary-modal').classList.add('hidden');
        $('pause-overlay').classList.add('hidden');
    }

    function enterGame(scn) {
        $('main-menu').classList.add('hidden');
        $('hud-mode-title').innerText = scn.label;
        $('game-hud').classList.remove('hidden');
        $('hud-acc-label').innerText = scn.type === 'tracking' ? 'TIME ON TARGET' : 'PRECISIÓN';
    }

    function showCrosshair(on) {
        $('crosshair-container').classList.toggle('hidden', !on);
    }

    function showMenu() {
        $('summary-modal').classList.add('hidden');
        $('pause-overlay').classList.add('hidden');
        $('game-hud').classList.add('hidden');
        showCrosshair(false);
        $('main-menu').classList.remove('hidden');
        updateScenarioCards();
    }

    function showPause() {
        const State = Trainer.State;
        if (!State.isPlaying) return;
        $('pause-score').innerText = State.score;
        $('pause-time').innerText = formatTimer();
        $('pause-acc').innerText = State.scenarioType === 'tracking'
            ? (State.totalTrackingFrames ? Math.round(State.onTargetFrames / State.totalTrackingFrames * 100) : 0) + '% TOT'
            : (State.totalShots ? Math.round(State.hits / State.totalShots * 100) : 0) + '%';
        $('pause-overlay').classList.remove('hidden');
        showCrosshair(false);
    }

    function hidePause() {
        $('pause-overlay').classList.add('hidden');
    }

    function hideHUD() {
        $('game-hud').classList.add('hidden');
    }

    function resetHudCache() {
        hudAccVal = null;
        hudScoreVal = null;
        hudTimerVal = null;
        hudAccLabelVal = null;
    }

    // Timed session: countdown "45.0s". Infinite: elapsed count-up "01:23.4"
    function formatTimer() {
        const State = Trainer.State;
        if (State.sessionDuration === 0) {
            const total = Math.max(0, State.elapsedTime);
            const m = Math.floor(total / 60);
            const s = total - m * 60;
            return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
        }
        return State.timeRemaining.toFixed(1) + 's';
    }

    function updateHUD() {
        const State = Trainer.State;
        updateHUDIfChanged();
    }

    // Only touches the DOM when a displayed value actually changes
    function updateHUDIfChanged() {
        const State = Trainer.State;
        if (!State.isPlaying) return;

        const score = String(State.score);
        if (score !== hudScoreVal) {
            $('hud-score').innerText = score;
            hudScoreVal = score;
        }

        const isTracking = State.scenarioType === 'tracking';
        const accLabel = isTracking ? 'TIME ON TARGET' : 'PRECISIÓN';
        const accVal = isTracking
            ? (State.totalTrackingFrames ? Math.round(State.onTargetFrames / State.totalTrackingFrames * 100) : 100) + '%'
            : (State.totalShots ? Math.round(State.hits / State.totalShots * 100) : 100) + '%';
        if (accLabel !== hudAccLabelVal) {
            $('hud-acc-label').innerText = accLabel;
            hudAccLabelVal = accLabel;
        }
        if (accVal !== hudAccVal) {
            $('hud-accuracy').innerText = accVal;
            hudAccVal = accVal;
        }

        const timer = formatTimer();
        if (timer !== hudTimerVal) {
            $('hud-timer').innerText = timer;
            hudTimerVal = timer;
        }
    }

    // Restart the CSS flash animation without forcing a synchronous layout on
// every hit (void offsetWidth is a reflow bomb at high fire rates).
    function showHitmarker() {
        const hm = $('hitmarker');
        hm.classList.remove('hm-show');
        requestAnimationFrame(function () { hm.classList.add('hm-show'); });
    }

    function showSummary(scnKey, m) {
        const cfg = Trainer.Config.SCENARIOS[scnKey];
        $('sum-mode-title').innerText = m.routine ? 'RUTINA ' + (m.routine.index + 1) + '/' + m.routine.count + ' — ' + cfg.label : cfg.label + ' — COMPLETADO';
        $('sum-score').innerText = m.score;
        $('sum-acc-label').innerText = m.primaryLabel;
        $('sum-accuracy').innerText = m.primary;
        $('sum-kps-label').innerText = m.thirdLabel;
        $('sum-kps').innerText = m.third;

        const rows = m.details.slice();
        rows.push(['Dificultad', (Trainer.Config.DIFFICULTIES[Trainer.State.difficulty] || {}).label || 'Normal']);
        rows.push(['Mejor puntaje', m.recordScore + ' pts']);
        rows.push(['Rango', m.grade]);
        const rt = m.routine;
        if (rt && rt.last) {
            rt.results.forEach(function (r) {
                rows.push([Trainer.Config.SCENARIOS[r.scn].label, r.score + ' pts']);
            });
            rows.push(['TOTAL RUTINA', rt.total + ' pts']);
        }
        $('sum-restart-label').innerText = rt ? (rt.last ? 'REPETIR RUTINA' : 'SIGUIENTE') : 'REINTENTAR';

        const body = $('sum-details-body');
        body.innerHTML = '';
        rows.forEach(function (d) {
            const row = document.createElement('div');
            row.className = 'flex justify-between items-center text-sm';
            const left = document.createElement('span');
            left.className = 'text-slate-400';
            left.innerHTML = '<i class="fa-solid fa-crosshairs text-valRed mr-2"></i>' + d[0] + ':';
            const right = document.createElement('span');
            right.className = 'font-bold text-white';
            right.textContent = d[1];
            row.appendChild(left);
            row.appendChild(right);
            body.appendChild(row);
        });

        const badge = $('sum-record-badge');
        if (m.isNewRecord) {
            badge.classList.remove('hidden');
            badge.innerText = 'NUEVO RÉCORD PERSONAL';
        } else {
            badge.classList.add('hidden');
        }

        $('summary-modal').classList.remove('hidden');
    }

    return {
        bind: bind,
        switchTab: switchTab,
        selectScenario: selectScenario,
        setDuration: setDuration,
        applySettingsToForm: applySettingsToForm,
        onSensInput: onSensInput,
        onDpiChange: onDpiChange,
        updateSensitivityCalculations: updateSensitivityCalculations,
        applyCrosshair: applyCrosshair,
        updateScenarioCards: updateScenarioCards,
        hideOverlays: hideOverlays,
        enterGame: enterGame,
        showCrosshair: showCrosshair,
        showMenu: showMenu,
        showPause: showPause,
        hidePause: hidePause,
        hideHUD: hideHUD,
        resetHudCache: resetHudCache,
        updateHUD: updateHUD,
        updateHUDIfChanged: updateHUDIfChanged,
        showHitmarker: showHitmarker,
        showSummary: showSummary
    };
})();