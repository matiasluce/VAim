/* ============================================================
 * VALORANT Aim Trainer — Runtime state
 * Single mutable source of truth shared by every module.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.State = (function () {

    const initialState = {
        // Three.js handles
        raycaster: null,
        center: new THREE.Vector2(0, 0),  // always shoot from screen center (crosshair)
        tmpVec3: new THREE.Vector3(),
        targets: [],

        // camera rotation (FPS look)
        pitch: 0,
        yaw: 0,
        sensFactor: 0,          // (yaw * sens * rad) cached once per session

        // session config
        scenarioType: 'static',
        activeScenario: 'gridshot',
        sessionDuration: 30,
        difficulty: 'normal',    // key of Config.DIFFICULTIES
        mode: 'single',          // 'single' or a key of Config.ROUTINES
        routine: null,           // active routine progress (see Game)
        scoreCarry: 0,           // fractional points carried between frames
        isPlaying: false,
        isPaused: false,

        // match statistics
        score: 0,
        hits: 0,
        misses: 0,
        headshots: 0,
        totalShots: 0,
        timeRemaining: 0,
        elapsedTime: 0,          // real seconds played (true even for infinite mode)
        reactionTimesMs: [],

        // tracking specific metrics
        onTargetFrames: 0,
        totalTrackingFrames: 0,
        smoothnessSum: 0,

        // persisted settings / records (deep clones of defaults)
        settings: JSON.parse(JSON.stringify(Trainer.Config.DEFAULT_SETTINGS)),
        records: {}
    };

    return initialState;
})();