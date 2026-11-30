/* ============================================================
 * VALORANT Aim Trainer — Input
 * Pointer lock with RAW mouse input (unadjustedMovement), camera
 * look with Valorant's 0.07 deg/count physics and shooting.
 * Movement deltas are accumulated here and applied to the camera
 * ONCE per rendered frame (Game loop), so the view moves in
 * lock-step with the renderer and is immune to bursts / double
 * deliveries from the event loop or high-polling-rate mice.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Input = (function () {
    const State = () => Trainer.State;

    // Right after pointer lock engages the browser teleports the cursor to
    // the center and fires a burst of synthetic mousemove events. Ignore all
    // camera input for this grace window (start / resume).
    const LOCK_GRACE_MS = 160;
    // After any huge delta (recenter spike, duplicated frame), stay quiet a
    // little longer: residual events of the same burst are dropped.
    const BURST_QUIET_MS = 40;
    const BURST_THRESHOLD = 500;   // counts: a legit flick past this is >35 deg
    const MAX_SAFE_DELTA = 2000;   // counts: anything larger is a teleport/fake
    const LOCK_RETRY_MS = 300;
    const LOCK_RETRY_CD_MS = 4000;

    let pendingDx = 0;
    let pendingDy = 0;
    let lockGraceUntil = 0;
    let burstQuietUntil = 0;
    let lockRetryAt = 0;
    let lockRetryCdUntil = 0;

    function setup() {
        const canvas = Trainer.Scene.renderer.domElement;

        // Click canvas while playing -> (re)acquire pointer lock
        canvas.addEventListener('mousedown', function () {
            if (State().isPlaying && !State().isPaused) requestLock();
        });
        canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

        document.addEventListener('pointerlockchange', onLockChange);
        document.addEventListener('pointerlockerror', onLockError);
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mousedown', onShoot);
        document.addEventListener('keydown', onKeyDown);
    }

    // RAW input (unadjustedMovement) mirrors Valorant's own raw input: it turns
    // off Windows/Mac pointer acceleration so deltas are true 1:1 counts.
    // Fallback silently to the plain call where unsupported.
    function requestLock() {
        const canvas = Trainer.Scene.renderer.domElement;
        if (!canvas || document.pointerLockElement === canvas) return;
        // Chromium returns a Promise: a rejection (e.g. NotSupportedError when raw
        // input is unavailable) must be caught asynchronously, then retried plain.
        const plain = function () {
            try {
                const p = canvas.requestPointerLock();
                if (p && typeof p.catch === 'function') p.catch(function () { /* onLockError retries */ });
            } catch (e) { /* ignored */ }
        };
        try {
            const p = canvas.requestPointerLock({ unadjustedMovement: true });
            if (p && typeof p.catch === 'function') {
                p.catch(function (err) {
                    if (err && err.name === 'NotSupportedError') plain();
                });
            }
        } catch (e) {
            plain();
        }
    }

    function onLockError() {
        if (!State().isPlaying || document.pointerLockElement) return;
        const now = performance.now();
        if (now < lockRetryCdUntil || now < lockRetryAt) return;
        lockRetryCdUntil = now + LOCK_RETRY_CD_MS;
        lockRetryAt = now + LOCK_RETRY_MS;
        setTimeout(requestLock, LOCK_RETRY_MS);
    }

    function onLockChange() {
        const canvas = Trainer.Scene.renderer.domElement;
        if (document.pointerLockElement === canvas) {
            State().isPaused = false;
            lockGraceUntil = performance.now() + LOCK_GRACE_MS;
            Trainer.Game.onResume();
        } else if (State().isPlaying) {
            State().isPaused = true;
            Trainer.Game.onPause();
        }
    }

    function onMouseMove(e) {
        const s = State();
        const canvas = Trainer.Scene.renderer.domElement;
        if (!s.isPlaying || s.isPaused || document.pointerLockElement !== canvas) return;

        const dx = e.movementX || 0;
        const dy = e.movementY || 0;
        if (dx === 0 && dy === 0) return;

        const now = performance.now();
        // Right after locking: swallow the cursor snap-to-center (and its tail).
        if (now < lockGraceUntil) return;
        // Residual burst right after a spike / teleport event.
        if (now < burstQuietUntil) return;
        // Synthetic / teleport deltas from the browser: clear + quiet a moment.
        if (Math.abs(dx) > MAX_SAFE_DELTA || Math.abs(dy) > MAX_SAFE_DELTA) {
            pendingDx = 0;
            pendingDy = 0;
            burstQuietUntil = now + BURST_QUIET_MS;
            return;
        }
        // Doubled deliver of an already-applied big flick: drops the tail.
        if (Math.abs(dx) > BURST_THRESHOLD || Math.abs(dy) > BURST_THRESHOLD) {
            burstQuietUntil = now + BURST_QUIET_MS;
        }

        pendingDx += dx;
        pendingDy += dy;
    }

    // Called once per rendered frame by the game loop.
    function applyLook() {
        const s = State();
        if (pendingDx === 0 && pendingDy === 0) return;
        if (!s.sensFactor) return;

        if (pendingDx) s.yaw -= pendingDx * s.sensFactor;
        if (pendingDy) s.pitch -= pendingDy * s.sensFactor;

        const maxPitch = Trainer.Config.MAX_PITCH_DEG * Math.PI / 180;
        s.pitch = Math.max(-maxPitch, Math.min(maxPitch, s.pitch));

        const cam = Trainer.Scene.camera;
        cam.rotation.x = s.pitch;
        cam.rotation.y = s.yaw;

        pendingDx = 0;
        pendingDy = 0;
    }

    function onShoot(e) {
        const s = State();
        if (e.button !== 0) return;
        const canvas = Trainer.Scene.renderer.domElement;
        if (!s.isPlaying || s.isPaused || document.pointerLockElement !== canvas) return;
        if (s.scenarioType === 'tracking' || s.scenarioType === 'idle') return;

        Trainer.Audio.shoot();
        s.totalShots++;

        Trainer.Scene.camera.updateMatrixWorld();
        s.raycaster.setFromCamera(s.center, Trainer.Scene.camera);

        // Ray vs target geometry (sphere, or head sphere + body box for agents)
        let best = null;
        let bestHit = null;
        let bestDist = Infinity;
        for (let i = 0; i < s.targets.length; i++) {
            const t = s.targets[i];
            if (!t.mesh.visible) continue;   // peek targets are hidden between exposures
            const hit = Trainer.Targets.raycast(s.raycaster.ray, t);
            if (hit && hit.dist < bestDist) {
                bestDist = hit.dist;
                best = t;
                bestHit = hit;
            }
        }

        if (best) hitTarget(best, bestHit.zone);
        else s.misses++;

        Trainer.Game.updateHUD();
    }

    function hitTarget(t, zone) {
        const s = State();
        Trainer.Audio.hit();
        s.hits++;
        if (zone === 'head') s.headshots++;
        Trainer.Game.addScore(Trainer.Config.HIT_POINTS[zone] || 100);

        s.reactionTimesMs.push(performance.now() - t.spawnTime);

        // Hit flash on the target's material
        Trainer.Targets.flash(t);

        Trainer.UI.showHitmarker();

        // Respawn the same mesh (reposition only)
        Trainer.Targets.respawn(t);
    }

    function onKeyDown(e) {
        const s = State();
        if (!s.isPlaying) return;
        const k = e.key.toLowerCase();
        if (k === 'r') Trainer.Game.restart();
        else if (k === 'm') Trainer.Game.toMenu();
        else if (k === 'f') Trainer.Game.finish();
    }

    // Called by the pause overlay "Reanudar" button
    function resume() {
        requestLock();
    }

    return {
        setup: setup,
        requestLock: requestLock,
        resume: resume,
        applyLook: applyLook
    };
})();