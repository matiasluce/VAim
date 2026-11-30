/* ============================================================
 * VALORANT Aim Trainer — Targets
 * Geometry pooling: one shared SphereGeometry per size; a per-file
 * material allows per-target hit-flash. Respawn reuses the mesh
 * (reposition only) so there is zero GC churn mid-session.
 * Also powers the idle bots that roam behind the main menu.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Targets = (function () {

    const SIZE_GEO_CACHE = {};
    const IDLE_CFG = {
        type: 'idle',
        size: 1.6,
        color: 0xff4655,
        bounds: { xMin: -20, xMax: 20, yMin: -4, yMax: 14 }
    };

    const rnd = (min, max) => min + Math.random() * (max - min);

    function geometryFor(size) {
        if (!SIZE_GEO_CACHE[size]) {
            SIZE_GEO_CACHE[size] = new THREE.SphereGeometry(size, 24, 24);
        }
        return SIZE_GEO_CACHE[size];
    }

    function makeTarget(cfg) {
        const material = new THREE.MeshStandardMaterial({
            color: cfg.color,
            emissive: cfg.color,
            emissiveIntensity: 0.35,
            roughness: 0.3
        });
        const mesh = new THREE.Mesh(geometryFor(cfg.size), material);
        mesh.visible = false;
        Trainer.Scene.addToScene(mesh);

        return {
            mesh: mesh,
            scenario: cfg,
            baseEmissive: 0.35,
            flashTimer: 0,
            spawnTime: 0,
            vx: 0,
            vy: 0,
            dir: 1,
            steerTimer: 0,
            moveTimer: 0
        };
    }

    // Position a target at a fresh spawn/respawn location.
    // "static" scenarios (gridshot) also guarantee the ball does NOT spawn
    // overlapping another ball: candidate is rejected while it collides with
    // any already-placed ball (rejection sampling, deterministic fallback).
    function place(t) {
        const scn = t.scenario;
        const tz = Trainer.Config.TARGET_Z;

        if (scn.type === 'static') {
            overlapFreePosition(t, tz);
        } else if (scn.type === 'tracking' || scn.type === 'idle') {
            const bounds = scn.bounds;
            t.mesh.position.set(rnd(bounds.xMin, bounds.xMax), rnd(bounds.yMin, bounds.yMax), tz);
            const angle = Math.random() * Math.PI * 2;
            const speed = (scn.type === 'idle' ? 0.7 : 1.6) + Math.random() * 1.2;
            t.vx = Math.cos(angle) * speed;
            t.vy = Math.sin(angle) * speed * 0.55;
            t.steerTimer = 0;
        } else if (scn.type === 'strafe') {
            const bounds = scn.bounds;
            t.mesh.position.set(0, rnd(bounds.yMin, bounds.yMax), tz);
            t.dir = Math.random() < 0.5 ? -1 : 1;
            t.moveTimer = rnd(0.3, 1.1);
        }

        t.spawnTime = performance.now();
        t.mesh.visible = true;
    }

    // Min center-to-center distance between two balls: no intersection + margin
    function clearRadius(size) {
        return size * 2 + size * 0.15;
    }

    // Balls share the back-wall plane (same TARGET_Z), so collision is 2D.
    function overlapFreePosition(t, tz) {
        const bounds = t.scenario.bounds;
        const r = clearRadius(t.scenario.size);

        // Already-placed, visible balls only. During prepare() self is in the
        // list but invisible until place() finishes -> excluded by mesh identity.
        const others = [];
        const all = Trainer.State.targets;
        for (let i = 0; i < all.length; i++) {
            if (all[i].mesh !== t.mesh && all[i].mesh.visible) others.push(all[i]);
        }

        let x = 0, y = 0, ok = false;
        for (let attempt = 0; attempt < 40 && !ok; attempt++) {
            x = rnd(bounds.xMin, bounds.xMax);
            y = rnd(bounds.yMin, bounds.yMax);
            ok = true;
            for (let i = 0; i < others.length; i++) {
                const dx = others[i].mesh.position.x - x;
                const dy = others[i].mesh.position.y - y;
                if (dx * dx + dy * dy < r * r) { ok = false; break; }
            }
        }
        if (!ok) {
            // Crowded bounds: keep sampling and pick the farthest from everyone.
            let bestScore = -1;
            for (let i = 0; i < 60; i++) {
                x = rnd(bounds.xMin, bounds.xMax);
                y = rnd(bounds.yMin, bounds.yMax);
                let nearest = Infinity;
                for (let j = 0; j < others.length; j++) {
                    const dx = others[j].mesh.position.x - x;
                    const dy = others[j].mesh.position.y - y;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < nearest) nearest = d2;
                }
                if (nearest > bestScore) { bestScore = nearest; }
            }
        }
        t.mesh.position.set(x, y, tz);
    }

    // Analytic ray vs sphere (no allocation, no triangle mesh). Returns the
    // positive distance along the ray or null on miss.
    function raySphereHit(ray, center, radius) {
        const oc = Trainer.State.tmpVec3.copy(center).sub(ray.origin);
        const b = oc.dot(ray.direction);
        const c = oc.dot(oc) - radius * radius;
        const disc = b * b - c;
        if (disc < 0) return null;
        const t = b - Math.sqrt(disc);
        return t >= 0 ? t : null;
    }

    function prepare(scenarioKey) {
        clear();
        const scn = Trainer.Config.SCENARIOS[scenarioKey];
        const count = scn.type === 'static' ? scn.targetCount : 1;
        for (let i = 0; i < count; i++) {
            const t = makeTarget(scn);
            Trainer.State.targets.push(t);
            place(t);
        }
    }

    function prepareIdle() {
        clear();
        for (let i = 0; i < 3; i++) {
            const t = makeTarget(IDLE_CFG);
            Trainer.State.targets.push(t);
            place(t);
        }
    }

    function clear() {
        const State = Trainer.State;
        for (let i = 0; i < State.targets.length; i++) {
            Trainer.Scene.removeFromScene(State.targets[i].mesh);
            State.targets[i].mesh.material.dispose();
        }
        State.targets.length = 0;
    }

    // Per-frame movement + hit-flash decay
    function update(dt) {
        const State = Trainer.State;
        for (let i = 0; i < State.targets.length; i++) {
            const t = State.targets[i];
            const type = t.scenario.type;

            if (t.flashTimer > 0) {
                t.flashTimer -= dt;
                if (t.flashTimer <= 0) {
                    t.flashTimer = 0;
                    t.mesh.material.emissiveIntensity = t.baseEmissive;
                }
            }

            if (type === 'tracking' || type === 'idle') updateDrift(t, dt);
            else if (type === 'strafe') updateStrafe(t, dt);
        }
    }

    function clampToBounds(t) {
        const b = t.scenario.bounds;
        const p = t.mesh.position;
        if (p.x < b.xMin) { p.x = b.xMin; t.vx *= -1; }
        if (p.x > b.xMax) { p.x = b.xMax; t.vx *= -1; }
        if (p.y < b.yMin) { p.y = b.yMin; t.vy *= -1; }
        if (p.y > b.yMax) { p.y = b.yMax; t.vy *= -1; }
    }

    // Erratic-but-smooth flight (random steering with slew rate)
    function updateDrift(t, dt) {
        t.steerTimer -= dt;
        if (t.steerTimer <= 0) {
            const patrol = t.scenario.type === 'idle' ? 1.4 : 0.5;
            t.steerTimer = patrol + Math.random() * 1.5;
            const angle = Math.atan2(t.vy, t.vx) + (Math.random() - 0.5) * 1.4;
            const speed = Math.hypot(t.vx, t.vy) * (0.85 + Math.random() * 0.35);
            t.vx = Math.cos(angle) * speed;
            t.vy = Math.sin(angle) * speed;
        }
        t.mesh.position.x += t.vx * dt;
        t.mesh.position.y += t.vy * dt;
        clampToBounds(t);
    }

    // A/D counter-strafe simulation with random feints
    function updateStrafe(t, dt) {
        t.moveTimer -= dt;
        if (t.moveTimer <= 0) {
            t.moveTimer = 0.3 + Math.random() * 1.1;
            if (Math.random() < 0.7) t.dir *= -1;
        }
        const speed = 2.6 + Math.random() * 1.4;
        t.mesh.position.x += t.dir * speed * dt;
        const x = t.mesh.position.x;
        if (x >= t.scenario.bounds.xMax) { t.mesh.position.x = t.scenario.bounds.xMax; t.dir = -1; }
        if (x <= t.scenario.bounds.xMin) { t.mesh.position.x = t.scenario.bounds.xMin; t.dir = 1; }
    }

    return {
        prepare: prepare,
        prepareIdle: prepareIdle,
        place: place,
        update: update,
        clear: clear,
        raySphereHit: raySphereHit
    };
})();