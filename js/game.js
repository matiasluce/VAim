/* ============================================================
 * VALORANT Aim Trainer — Session lifecycle & game loop
 * Start/finish/pause, rAF countdown (delta based), HUD update,
 * tracking scoring and the end-of-session summary + records.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Game = (function () {

    let lastTime = 0;

    // Starts a fresh run from the menu: a single scenario or a whole routine.
    function start() {
        const State = Trainer.State;
        const routine = Trainer.Config.ROUTINES[State.mode];
        if (routine) {
            // A routine needs a timed duration per step
            if (State.sessionDuration === 0) Trainer.UI.setDuration(30);
            State.routine = { key: routine.key, steps: routine.steps.slice(), index: 0, results: [], total: 0 };
            State.activeScenario = routine.steps[0];
        } else {
            State.routine = null;
        }
        begin();
    }

    // Adds points scaled by the difficulty; fractions carry over so the score stays an integer.
    function addScore(points) {
        const State = Trainer.State;
        const d = Trainer.Config.DIFFICULTIES[State.difficulty] || Trainer.Config.DIFFICULTIES.normal;
        State.scoreCarry += points * d.score;
        const whole = Math.floor(State.scoreCarry);
        State.score += whole;
        State.scoreCarry -= whole;
    }

    // Starts (or restarts) the current scenario, keeping any routine context.
    function begin() {
        const State = Trainer.State;
        const scn = Trainer.Config.SCENARIOS[State.activeScenario];

        State.scenarioType = scn.type;
        State.score = 0;
        State.scoreCarry = 0;
        State.hits = 0;
        State.misses = 0;
        State.headshots = 0;
        State.totalShots = 0;
        State.timeRemaining = State.sessionDuration; // 0 => infinite
        State.elapsedTime = 0;
        State.reactionTimesMs.length = 0;
        State.onTargetFrames = 0;
        State.totalTrackingFrames = 0;
        State.smoothnessSum = 0;
        State.pitch = 0;
        State.yaw = 0;
        State.sensFactor = Trainer.Config.VALORANT_YAW_DEG * State.settings.valorantSens * Math.PI / 180;
        Trainer.Scene.camera.rotation.set(0, 0, 0);

        Trainer.Targets.prepare(State.activeScenario);
        const r = State.routine;
        const label = r ? scn.label + '  ·  ' + (r.index + 1) + '/' + r.steps.length : scn.label;
        Trainer.UI.enterGame(Object.assign({}, scn, { label: label }));
        Trainer.UI.hideOverlays();
        State.isPlaying = true;
        State.isPaused = false;

        Trainer.UI.resetHudCache();
        Trainer.UI.updateHUD();
        Trainer.Input.requestLock();
    }

    function restart() {
        begin();
    }

    function nextStep() {
        const State = Trainer.State;
        if (!State.routine) return;
        State.routine.index++;
        State.activeScenario = State.routine.steps[State.routine.index];
        begin();
    }

    // Main button of the summary: next routine step, repeat the routine, or restart.
    function summaryPrimary() {
        const r = Trainer.State.routine;
        if (r && r.index < r.steps.length - 1) nextStep();
        else if (r) start();
        else restart();
    }

    function toMenu() {
        const State = Trainer.State;
        State.isPlaying = false;
        State.routine = null;
        if (document.pointerLockElement) document.exitPointerLock();
        Trainer.UI.showMenu();
        Trainer.Targets.prepareIdle();
    }

    function onPause() {
        Trainer.UI.showPause();
    }

    function onResume() {
        const State = Trainer.State;
        if (!State.isPlaying) return;
        State.isPaused = false;
        Trainer.UI.hidePause();
        Trainer.UI.showCrosshair(true);
    }

    function finish() {
        const State = Trainer.State;
        State.isPlaying = false;
        if (document.pointerLockElement) document.exitPointerLock();

        Trainer.UI.showCrosshair(false);
        Trainer.UI.hideHUD();
        Trainer.UI.hidePause();

        const scnKey = State.activeScenario;
        const metrics = buildMetrics(scnKey);
        const rec = Trainer.Storage.submitRecord(scnKey, {
            score: State.score,
            acc: metrics.primary,
            date: Date.now()
        });
        if (State.totalShots > 0) {
            Trainer.Storage.addSession({
                t: Date.now(),
                scn: scnKey,
                dur: Math.round(State.elapsedTime),
                score: State.score,
                acc: metrics.accNum,
                kps: metrics.kpsNum,
                rt: metrics.rtNum,
                sens: State.settings.valorantSens,
                dpi: State.settings.dpi,
                diff: State.difficulty
            });
        }
        if (State.routine) {
            const r = State.routine;
            r.results.push({ scn: scnKey, score: State.score });
            r.total += State.score;
            metrics.routine = {
                index: r.index,
                count: r.steps.length,
                results: r.results.slice(),
                total: r.total,
                last: r.index === r.steps.length - 1
            };
        }
        metrics.isNewRecord = rec.isNew;
        metrics.recordScore = rec.prev ? rec.prev.score : State.score;

        Trainer.UI.showSummary(scnKey, metrics);
    }

    function buildMetrics(scnKey) {
        const State = Trainer.State;
        if (State.scenarioType === 'tracking') {
            const pct = State.totalTrackingFrames
                ? Math.round(State.onTargetFrames / State.totalTrackingFrames * 100)
                : 0;
            const avg = State.onTargetFrames ? State.smoothnessSum / State.onTargetFrames : 1;
            const quality = Math.max(0, Math.min(100, Math.round(100 - avg * 130)));
            return {
                accNum: pct,
                kpsNum: State.hits / Math.max(State.elapsedTime, 0.001),
                rtNum: 0,
                score: State.score,
                primaryLabel: 'TIME ON TARGET',
                primary: pct + '%',
                thirdLabel: 'SMOOTHNESS',
                third: quality + '/100',
                details: [
                    ['Tiempo en objetivo', State.onTargetFrames + ' / ' + State.totalTrackingFrames + ' frames'],
                    ['Disparos / Aciertos', State.hits + ' / ' + State.totalShots],
                    ['Duración', formatDuration(State.elapsedTime)]
                ],
                grade: gradeFor(State.score)
            };
        }

        const acc = State.totalShots ? Math.round(State.hits / State.totalShots * 100) : 0;
        const kps = State.hits / Math.max(State.elapsedTime, 0.001);
        const avgReaction = State.reactionTimesMs.length
            ? Math.round(State.reactionTimesMs.reduce(function (a, b) { return a + b; }, 0) / State.reactionTimesMs.length)
            : 0;
        const details = [
            ['Impactos / Disparos', State.hits + ' / ' + State.totalShots],
            ['Fallos', State.misses]
        ];
        if (Trainer.Config.SCENARIOS[scnKey].shape === 'agent') {
            const hsPct = State.hits ? Math.round(State.headshots / State.hits * 100) : 0;
            details.push(['Headshots', State.headshots + ' (' + hsPct + '%)']);
        }
        details.push(['T. Reacción Promedio', avgReaction + ' ms']);
        details.push(['Duración', formatDuration(State.elapsedTime)]);
        return {
            accNum: acc,
            kpsNum: kps,
            rtNum: avgReaction,
            score: State.score,
            primaryLabel: 'PRECISIÓN',
            primary: acc + '%',
            thirdLabel: 'KPS',
            third: kps.toFixed(1),
            details: details,
            grade: gradeFor(State.score)
        };
    }

    // "85" -> "01:25"; hours clamp to "59:59"
    function formatDuration(secs) {
        const s = Math.floor(Math.max(0, secs));
        const m = Math.floor(s / 60);
        const r = Math.min(s % 60, 59);
        return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }

    function gradeFor(score) {
        if (score > 4000) return 'RADIANTE';
        if (score > 3000) return 'INMORTAL';
        if (score > 2000) return 'DIAMANTE';
        if (score > 1000) return 'ORO';
        if (score > 500) return 'PLATA';
        return 'HIERRO';
    }

    // Continuous tracking scoring: time on target + smoothness.
    // Ray vs sphere (no per-frame allocations) keeps the loop GC-free.
    function updateTrackingScoring() {
        const State = Trainer.State;
        if (!State.targets.length) return;
        const t = State.targets[0];

        State.totalTrackingFrames++;
        Trainer.Scene.camera.updateMatrixWorld();
        State.raycaster.setFromCamera(State.center, Trainer.Scene.camera);

        if (Trainer.Targets.raySphereHit(State.raycaster.ray, t.mesh.position, t.scenario.size) !== null) {
            State.onTargetFrames++;
            addScore(2);
            const ndc = State.tmpVec3.copy(t.mesh.position).project(Trainer.Scene.camera);
            State.smoothnessSum += Math.hypot(ndc.x, ndc.y);
            if (Math.random() < 0.2) Trainer.Audio.tick();
        }
    }

    function updateHUD() {
        Trainer.UI.updateHUD();
    }

    // Main rAF loop: countdown + scenario updates + look + render.
    // While paused we stop spending GPU time (the last presented frame
    // stays on the canvas); the menu still animates the idle bots.
    function loop(now) {
        requestAnimationFrame(loop);
        if (typeof document !== 'undefined' && document.hidden) return;

        const State = Trainer.State;

        let dt = (now - lastTime) / 1000;
        lastTime = now;
        if (dt > 0.1) dt = 0.1;

        if (State.isPlaying && !State.isPaused) {
            State.elapsedTime += dt;
            if (State.scenarioType === 'tracking') updateTrackingScoring();

            // Countdown only for timed sessions (sessionDuration > 0)
            if (State.sessionDuration > 0) {
                State.timeRemaining -= dt;
                if (State.timeRemaining <= 0) {
                    State.timeRemaining = 0;
                    finish();
                }
            }

            Trainer.Input.applyLook();
            Trainer.Targets.update(dt);
            Trainer.Scene.render();
            Trainer.UI.updateHUDIfChanged();
        } else if (!State.isPlaying) {
            // Main menu / idle background
            Trainer.Targets.update(dt);
            Trainer.Scene.render();
        }
    }

    function startLoop() {
        lastTime = performance.now();
        requestAnimationFrame(loop);
    }

    return {
        start: start,
        restart: restart,
        toMenu: toMenu,
        onPause: onPause,
        onResume: onResume,
        finish: finish,
        addScore: addScore,
        nextStep: nextStep,
        summaryPrimary: summaryPrimary,
        updateHUD: updateHUD,
        startLoop: startLoop
    };
})();