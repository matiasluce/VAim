/* ============================================================
 * VALORANT Aim Trainer — Three.js scene / camera / renderer
 * Uses Valorant's real FOV: 103° horizontal is kept constant,
 * so the vertical FOV is derived from the current aspect ratio.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Scene = (function () {

    let scene = null;
    let camera = null;
    let renderer = null;

    // Vertical FOV that yields the given HORIZONTAL FOV for a screen aspect
    function verticalFovFor(hfovDeg, aspect) {
        const h = hfovDeg * Math.PI / 180;
        return 2 * Math.atan(Math.tan(h / 2) / Math.max(aspect, 0.1)) * 180 / Math.PI;
    }

    // Pick a render pixel ratio that keeps the frame light on modest hardware
    function pixelRatioForDevice() {
        const dpr = window.devicePixelRatio || 1;
        let cores = 8;
        if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) {
            cores = navigator.hardwareConcurrency;
        }
        if (cores <= 4 || dpr > 2) return Math.min(dpr, 1.5);
        return Math.min(dpr, 2);
    }

    // MSAA is only worth its fill-rate cost on low-DPI screens; past 2x pixel
    // density subpixels are invisible so we skip it to keep the GPU light.
    function antialiasForDevice() {
        return (window.devicePixelRatio || 1) < 2;
    }

    function init() {
        const State = Trainer.State;
        const container = document.getElementById('canvas-container');
        const aspect = window.innerWidth / Math.max(window.innerHeight, 1);

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0f1923);
        // Linear fog: cheaper per-fragment math than FogExp2 for a simple arena
        scene.fog = new THREE.Fog(0x0f1923, 15, 85);

        camera = new THREE.PerspectiveCamera(
            verticalFovFor(Trainer.Config.FOV_HORIZONTAL, aspect),
            aspect, 0.1, 1000
        );
        camera.rotation.order = 'YXZ';

        // high-performance: ask the browser for the discrete GPU on dual-GPU laptops
        // (the default low-power choice is a classic source of FPS stutter).
        renderer = new THREE.WebGLRenderer({
            antialias: antialiasForDevice(),
            powerPreference: 'high-performance'
        });
        renderer.setSize(window.innerWidth, window.innerHeight);
        // Adaptive pixel ratio: low-core devices get a lighter buffered render
        // to keep FPS stable (avoids stutter). No shadow maps are used anywhere,
        // so the shadow depth pass is disabled for a cheaper frame.
        renderer.setPixelRatio(pixelRatioForDevice());
        container.appendChild(renderer.domElement);

        // Tactical arena lighting
        scene.add(new THREE.AmbientLight(0xffffff, 0.7));
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
        dirLight.position.set(20, 40, 20);
        scene.add(dirLight);

        buildArena();

        // Store handles for other modules
        State.scene = scene;
        State.camera = camera;
        State.renderer = renderer;

        window.addEventListener('resize', onResize);
    }

    function buildArena() {
        const cfg = Trainer.Config;

        const grid = new THREE.GridHelper(100, 50, 0xff4655, 0x1f2326);
        grid.position.y = -10;
        scene.add(grid);

        const wallGeo = new THREE.PlaneGeometry(80, 40);
        const wallMat = new THREE.MeshStandardMaterial({ color: 0x151f28, roughness: 0.8, metalness: 0.2 });
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(0, 5, cfg.WALL_Z);
        scene.add(wall);

        const frameGeo = new THREE.BoxGeometry(82, 0.5, 0.5);
        const frameMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
        const top = new THREE.Mesh(frameGeo, frameMat);
        top.position.set(0, 25, cfg.WALL_Z + 0.2);
        scene.add(top);
        const bottom = new THREE.Mesh(frameGeo, frameMat);
        bottom.position.set(0, -15, cfg.WALL_Z + 0.2);
        scene.add(bottom);
    }

    function onResize() {
        const w = window.innerWidth;
        const h = Math.max(window.innerHeight, 1);
        camera.aspect = w / h;
        camera.fov = verticalFovFor(Trainer.Config.FOV_HORIZONTAL, w / h);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        // Repaint once so the resized buffer isn't left blank while paused.
        render();
    }

    function render() {
        renderer.render(scene, camera);
    }

    function addToScene(obj) {
        scene.add(obj);
    }

    function removeFromScene(obj) {
        scene.remove(obj);
    }

    return {
        init: init,
        render: render,
        addToScene: addToScene,
        removeFromScene: removeFromScene,
        get scene() { return scene; },
        get camera() { return camera; },
        get renderer() { return renderer; }
    };
})();