/* ============================================================
 * VALORANT Aim Trainer — Session history tab
 * Per-scenario progress chart (canvas 2D), summary numbers,
 * recent sessions table and JSON export / import.
 * ============================================================ */
window.Trainer = window.Trainer || {};

Trainer.History = (function () {
    const $ = function (id) { return document.getElementById(id); };
    const CHART_POINTS = 30;
    const TABLE_ROWS = 10;
    const AVG_WINDOW = 10;
    const SMOOTH_WINDOW = 5;
    const METRIC_FMT = {
        score: function (v) { return String(Math.round(v)); },
        acc: function (v) { return Math.round(v) + '%'; },
        kps: function (v) { return v.toFixed(1); }
    };

    function bind() {
        const sel = $('hist-scn');
        Object.keys(Trainer.Config.SCENARIOS).forEach(function (k) {
            const opt = document.createElement('option');
            opt.value = k;
            opt.textContent = Trainer.Config.SCENARIOS[k].label;
            sel.appendChild(opt);
        });
        sel.addEventListener('change', refresh);
        $('hist-metric').addEventListener('change', refresh);
        window.addEventListener('resize', function () {
            if (!$('tab-history').classList.contains('hidden')) refresh();
        });

        $('hist-export').addEventListener('click', exportJson);
        $('hist-import').addEventListener('click', function () { $('hist-file').click(); });
        $('hist-file').addEventListener('change', onFile);
        $('hist-clear').addEventListener('click', function () {
            if (!window.confirm('¿Borrar todo el historial de sesiones? Los récords no se borran.')) return;
            Trainer.Storage.clearHistory();
            message('Historial borrado.');
            refresh();
        });
    }

    function metricOf() { return $('hist-metric').value; }

    function mean(list) {
        return list.reduce(function (a, b) { return a + b; }, 0) / list.length;
    }

    function refresh() {
        const scn = $('hist-scn').value;
        const metric = metricOf();
        const fmt = METRIC_FMT[metric];
        const sessions = Trainer.Storage.getHistory(scn);
        const values = sessions.map(function (x) { return x[metric]; });

        $('hist-count').textContent = sessions.length;
        $('hist-best').textContent = values.length ? fmt(Math.max.apply(null, values)) : '-';

        const last = values.slice(-AVG_WINDOW);
        $('hist-avg').textContent = last.length ? fmt(mean(last)) : '-';
        renderTrend(values);

        $('hist-empty').classList.toggle('hidden', sessions.length > 0);
        drawChart(values.slice(-CHART_POINTS), fmt);
        renderRows(sessions.slice(-TABLE_ROWS).reverse());
    }

    // Compares the last AVG_WINDOW sessions with the AVG_WINDOW before them.
    function renderTrend(values) {
        const el = $('hist-trend');
        el.className = 'text-3xl font-bold font-valHeader text-white';
        if (values.length < AVG_WINDOW + 1) { el.textContent = '-'; return; }
        const recent = values.slice(-AVG_WINDOW);
        const prev = values.slice(-AVG_WINDOW * 2, -AVG_WINDOW);
        const base = mean(prev);
        if (!prev.length || base === 0) { el.textContent = '-'; return; }
        const pct = (mean(recent) - base) / base * 100;
        el.textContent = (pct > 0 ? '+' : '') + pct.toFixed(1) + '%';
        el.className = 'text-3xl font-bold font-valHeader ' + (pct >= 0 ? 'text-valGreen' : 'text-valRed');
    }

    function renderRows(rows) {
        const body = $('hist-rows');
        body.textContent = '';
        rows.forEach(function (x) {
            const tr = document.createElement('tr');
            tr.className = 'border-t border-slate-800';
            const d = new Date(x.t);
            const cells = [
                d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                Math.round(x.score),
                Math.round(x.acc) + '%',
                x.kps.toFixed(1),
                x.rt ? x.rt + ' ms' : '-',
                (Trainer.Config.DIFFICULTIES[x.diff] || {}).label || 'Normal',
                x.sens ? x.sens + ' / ' + x.dpi : '-'
            ];
            cells.forEach(function (c) {
                const td = document.createElement('td');
                td.className = 'py-2 pr-4';
                td.textContent = c;
                tr.appendChild(td);
            });
            body.appendChild(tr);
        });
    }

    function smooth(values) {
        return values.map(function (_, i) {
            return mean(values.slice(Math.max(0, i - SMOOTH_WINDOW + 1), i + 1));
        });
    }

    function drawChart(values, fmt) {
        const canvas = $('hist-chart');
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        if (!values.length) return;

        const padL = 52, padR = 16, padT = 14, padB = 24;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        let min = Math.min.apply(null, values);
        let max = Math.max.apply(null, values);
        if (max === min) { max += 1; min = Math.max(0, min - 1); }
        const span = max - min;
        min -= span * 0.08;
        max += span * 0.08;

        const xAt = function (i) {
            return padL + (values.length === 1 ? plotW / 2 : i / (values.length - 1) * plotW);
        };
        const yAt = function (v) { return padT + (1 - (v - min) / (max - min)) * plotH; };

        ctx.font = '12px Rajdhani, sans-serif';
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let g = 0; g <= 4; g++) {
            const v = min + (max - min) * g / 4;
            const y = yAt(v);
            ctx.beginPath();
            ctx.moveTo(padL, y);
            ctx.lineTo(w - padR, y);
            ctx.stroke();
            ctx.fillText(fmt(v), padL - 8, y);
        }

        // Raw values
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        values.forEach(function (v, i) {
            if (i === 0) ctx.moveTo(xAt(i), yAt(v)); else ctx.lineTo(xAt(i), yAt(v));
        });
        ctx.stroke();
        ctx.fillStyle = '#00f0ff';
        values.forEach(function (v, i) {
            ctx.beginPath();
            ctx.arc(xAt(i), yAt(v), 3, 0, Math.PI * 2);
            ctx.fill();
        });

        // Moving average
        if (values.length > 2) {
            ctx.strokeStyle = '#ff4655';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            smooth(values).forEach(function (v, i) {
                if (i === 0) ctx.moveTo(xAt(i), yAt(v)); else ctx.lineTo(xAt(i), yAt(v));
            });
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Últimas ' + values.length + ' sesiones (línea roja: media móvil)', padL + plotW / 2, h - padB + 6);
    }

    function message(text) { $('hist-msg').textContent = text; }

    function exportJson() {
        const data = Trainer.Storage.getHistory();
        if (!data.length) { message('No hay sesiones para exportar.'); return; }
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'vaim-historial.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        message('Exportadas ' + data.length + ' sesiones.');
    }

    function onFile(e) {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) { message('Archivo demasiado grande.'); return; }
        const reader = new FileReader();
        reader.onload = function () {
            let list;
            try { list = JSON.parse(reader.result); } catch (err) { list = null; }
            const added = Trainer.Storage.importHistory(list);
            if (added < 0) { message('Archivo no válido. No se importó nada.'); return; }
            message('Importadas ' + added + ' sesiones nuevas.');
            refresh();
        };
        reader.onerror = function () { message('No se pudo leer el archivo.'); };
        reader.readAsText(file);
    }

    return { bind: bind, refresh: refresh };
})();
