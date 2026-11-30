/* ============================================================
 * VALORANT Aim Trainer — ConfigT
 * Constants and data that define the game.
 * The yaw constant (0.07 deg/count at sens 1.0) is Valorant's
 * verified engine value used on mouse-sensitivity.com, aiming.pro
 * and all serious aim trainers for 1:1 conversion.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Config = {

    // Valorant mouse physics (Unreal Engine 4 derivative)
    VALORANT_YAW_DEG: 0.070,          // degrees of rotation per raw mouse count @ sens 1.0
    FOV_HORIZONTAL: 103,              // Valorant fixed horizontal FOV (degrees)
    MAX_PITCH_DEG: 85,                // vertical clamp to avoid camera flip

    // 3D world layout
    TARGET_Z: -28.5,                  // targets live just in front of the back wall
    WALL_Z: -30,

    // 0 = infinite practice (no countdown; end via pause -> FINALIZAR or key F)
    SESSION_DURATIONS: [15, 30, 60, 120, 0],

    DEFAULT_SETTINGS: {
        valorantSens: 0.4,
        dpi: 800,
        crosshair: {
            color: '#00f0ff',
            length: 8,
            thickness: 2,
            gap: 3,
            opacity: 1,
            outline: false,
            showDot: true
        },
        soundEnabled: true,
        volume: 0.5
    },

    // Scenario definitions: behavior, size, color, spawn bounds
    SCENARIOS: {
        gridshot: {
            key: 'gridshot',
            label: 'GRIDSHOT',
            icon: 'fa-border-all',
            type: 'static',
            targetCount: 3,
            size: 1.8,
            color: 0xff4655,
            bounds: { xMin: -20, xMax: 20, yMin: -4, yMax: 14 }
        },
        microflex: {
            key: 'microflex',
            label: 'MICROFLEX',
            icon: 'fa-compress',
            type: 'static',
            targetCount: 1,
            size: 0.7,
            color: 0x00f0ff,
            bounds: { xMin: -6, xMax: 6, yMin: 1, yMax: 9 }
        },
        tracking: {
            key: 'tracking',
            label: 'SMOOTH TRACKING',
            icon: 'fa-arrows-spin',
            type: 'tracking',
            targetCount: 1,
            size: 2.2,
            color: 0x11eb83,
            bounds: { xMin: -18, xMax: 18, yMin: 0, yMax: 15 }
        },
        counterstrafe: {
            key: 'counterstrafe',
            label: 'COUNTER-STRAFE BOT',
            icon: 'fa-person-running',
            type: 'strafe',
            targetCount: 1,
            size: 1.6,
            color: 0xa855f7,
            bounds: { xMin: -16, xMax: 16, yMin: -2, yMax: 10 }
        },
        headshotline: {
            key: 'headshotline',
            label: 'HEADSHOT LINE',
            icon: 'fa-user',
            type: 'static',
            shape: 'agent',          // head sphere + body box
            targetCount: 3,
            size: 0.6,               // head radius
            spacing: 3.4,            // min center distance (body width + margin)
            color: 0xf59e0b,
            headColor: 0xffd27a,
            bounds: { xMin: -16, xMax: 16, yMin: 2.5, yMax: 2.5 }   // heads on one line
        },
        strafepeek: {
            key: 'strafepeek',
            label: 'STRAFE-PEEK',
            icon: 'fa-eye',
            type: 'peek',
            shape: 'agent',
            targetCount: 1,
            size: 0.6,
            peekSpeed: 6,            // units / s while exposed
            color: 0x38bdf8,
            headColor: 0xbae6fd,
            bounds: { xMin: -16, xMax: 16, yMin: 1.5, yMax: 5 }
        }
    },
    // Points per hit zone ('sphere' = ball targets)
    HIT_POINTS: { sphere: 100, head: 150, body: 50 }
};