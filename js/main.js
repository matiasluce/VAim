/* ============================================================
 * VALORANT Aim Trainer — Bootstrap
 * Bootstraps everything once the page has fully loaded.
 * ============================================================ */
window.addEventListener('load', function () {
    const State = Trainer.State;

    // Load persisted settings & records
    Trainer.Storage.load(State);

    Trainer.Audio.setEnabled(State.settings.soundEnabled);
    Trainer.Audio.setVolume(State.settings.volume);

    // 3D world + input helpers
    Trainer.Scene.init();
    State.raycaster = new THREE.Raycaster();

    Trainer.Input.setup();

    // Wire the UI, hydrate forms from settings, refresh cards
    Trainer.UI.bind();
    Trainer.UI.applySettingsToForm();
    Trainer.UI.updateSensitivityCalculations();
    Trainer.UI.applyCrosshair();
    Trainer.UI.updateScenarioCards();

    // Idle bots drift behind the translucent main menu
    Trainer.Targets.prepareIdle();

    // Start the central game loop
    Trainer.Game.startLoop();
});