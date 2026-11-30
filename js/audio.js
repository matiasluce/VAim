/* ============================================================
 * VALORANT Aim Trainer — Sound engine
 * Web Audio API synth: no external assets needed.
 * Gunfire, hit confirmation and tracking ticks.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.Audio = (function () {

    let ctx = null;
    let master = null;
    let enabled = true;
    let volume = 0.5;

    function ensure() {
        if (!ctx) {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            master = ctx.createGain();
            master.gain.value = enabled ? volume : 0;
            master.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
    }

    function setEnabled(v) {
        enabled = v;
        if (master) master.gain.value = v ? volume : 0;
    }

    function setVolume(v) {
        volume = v;
        if (master && enabled) master.gain.value = v;
    }

    // Frequency sweep blip with exponential decay
    function blip(freqFrom, freqTo, dur, type, peak) {
        if (!enabled) return;
        ensure();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freqFrom, now);
        osc.frequency.exponentialRampToValueAtTime(freqTo, now + dur);

        gain.gain.setValueAtTime(peak, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        osc.connect(gain);
        gain.connect(master);
        osc.start(now);
        osc.stop(now + dur);
    }

    return {
        ensure: ensure,
        setEnabled: setEnabled,
        setVolume: setVolume,
        shoot: function () { blip(300, 40, 0.08, 'sawtooth', 0.14); },
        hit: function () { blip(1300, 750, 0.07, 'sine', 0.22); },
        tick: function () { blip(950, 700, 0.03, 'sine', 0.05); }
    };
})();