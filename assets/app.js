(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Constants and helpers                                               */
  /* ------------------------------------------------------------------ */

  const C = 299792458;
  const YEAR = 31557600;
  const LY = C * YEAR;
  const AU = 149597870700;
  const NS = 'http://www.w3.org/2000/svg';

  const SPEED_UNITS = {
    c: { toMs: (v) => (v / 100) * C, fromMs: (vms) => (vms / C) * 100 },
    kms: { toMs: (v) => v * 1000, fromMs: (vms) => vms / 1000 },
    kmh: { toMs: (v) => v / 3.6, fromMs: (vms) => vms * 3.6 }
  };

  const TIME_UNITS = {
    s: { k: 1 },
    min: { k: 60 },
    h: { k: 3600 },
    d: { k: 86400 },
    y: { k: YEAR }
  };

  const DEFAULTS = { v: '80', uv: 'c', t: '10', ut: 'y', mode: 'ship', dest: 'proxima', custom: '10' };

  const DESTINATIONS = {
    moon: { name: 'The Moon', m: 3.844e8 },
    mars: { name: 'Mars', m: 5.46e10 },
    proxima: { name: 'Proxima Centauri', m: 4.246 * LY },
    sirius: { name: 'Sirius', m: 8.6 * LY },
    galactic: { name: 'Galactic centre', m: 26000 * LY },
    custom: { name: 'Custom destination', m: null }
  };

  const PRESETS = {
    trip: { v: '80', uv: 'c', t: '10', ut: 'y', mode: 'ship' },
    muon: { v: '99.5', uv: 'c', t: '0.0000022', ut: 's', mode: 'ship' },
    iss: { v: '7.66', uv: 'kms', t: '182.5', ut: 'd', mode: 'ship' },
    gps: { v: '3.874', uv: 'kms', t: '1', ut: 'd', mode: 'ship' }
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const SUPERS = { '-': '⁻', '+': '', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

  const numberFormats = new Map();
  function numberFormat(decimals) {
    if (!numberFormats.has(decimals)) {
      numberFormats.set(decimals, new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals }));
    }
    return numberFormats.get(decimals);
  }

  function sci(x, decimals = 3) {
    if (!Number.isFinite(x)) return '—';
    if (x === 0) return '0';
    const sign = x < 0 ? '−' : '';
    const abs = Math.abs(x);
    let exponent = Math.floor(Math.log10(abs));
    let mantissa = abs / 10 ** exponent;
    if (Number(mantissa.toFixed(decimals)) >= 10) {
      mantissa /= 10;
      exponent += 1;
    }
    const m = numberFormat(decimals).format(mantissa);
    if (exponent === 0) return sign + m;
    const sup = String(exponent).split('').map((ch) => SUPERS[ch] || ch).join('');
    return `${sign}${m} × 10${sup}`;
  }

  function fmt(x, decimals = 3) {
    if (!Number.isFinite(x)) return '—';
    if (x === 0) return '0';
    const abs = Math.abs(x);
    if (abs >= 1e12 || abs < 1e-6) return sci(x, decimals);
    return numberFormat(decimals).format(x);
  }

  function du(value, decimals, singular, plural) {
    const text = fmt(value, decimals);
    return `${text} ${text === '1' ? singular : plural}`;
  }

  function duree(seconds) {
    const a = Math.abs(seconds);
    if (!Number.isFinite(a)) return '—';
    if (a === 0) return '0 s';
    if (a < 1e-6) return `${fmt(a * 1e9, 3)} ns`;
    if (a < 1e-3) return `${fmt(a * 1e6, 3)} µs`;
    if (a < 1) return `${fmt(a * 1e3, 3)} ms`;
    if (a < 120) return `${fmt(a, 3)} s`;
    if (a < 3600) return du(a / 60, 2, 'minute', 'minutes');
    if (a < 86400) return `${fmt(a / 3600, 2)} h`;
    if (a < YEAR * 2) return du(a / 86400, 2, 'day', 'days');
    return du(a / YEAR, 3, 'year', 'years');
  }

  function formatDistance(m) {
    if (!Number.isFinite(m)) return '—';
    if (m === 0) return '0 m';
    const km = m / 1000;
    if (km < 1) return `${fmt(m, 3)} m`;
    if (km < 1e6) return `${fmt(km, 3)} km`;
    if (m < 0.05 * LY) {
      if (km < 1e9) return `${fmt(km / 1e6, 3)} million km`;
      return `${fmt(m / AU, 3)} AU`;
    }
    return `${fmt(m / LY, 3)} ly`;
  }

  function pctC(beta) {
    const p = beta * 100;
    if (!Number.isFinite(p)) return '—';
    if (p === 0) return '0% of c';
    if (p < 0.001) return `${sci(p, 2)}% of c`;
    if (p < 1) return `${fmt(p, 4)}% of c`;
    return `${fmt(p, 3)}% of c`;
  }

  function pctShort(beta) {
    const p = beta * 100;
    if (!Number.isFinite(p)) return '—';
    if (p === 0) return '0% c';
    if (p < 0.0001) return `${sci(p, 2)}% c`;
    if (p < 1) return `${fmt(p, 4)}% c`;
    if (p >= 99.99) {
      const text = fmt(p, 6);
      return text === '100' ? '99.999999…% c' : `${text}% c`;
    }
    return `${fmt(p, 2)}% c`;
  }

  function formatLength(m) {
    if (!Number.isFinite(m)) return '—';
    if (m >= 0.01) return `${fmt(m, 4)} m`;
    if (m >= 1e-6) return `${fmt(m * 1000, 3)} mm`;
    return `${fmt(m * 1e6, 3)} µm`;
  }

  function parseNumber(raw) {
    if (typeof raw !== 'string') raw = String(raw ?? '');
    const cleaned = raw.trim().replace(/[\s\u00A0\u202F_]/g, '').replace(',', '.');
    if (cleaned === '') return NaN;
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(cleaned)) return NaN;
    return Number(cleaned);
  }

  function formatInput(x) {
    if (!Number.isFinite(x)) return '';
    if (x === 0) return '0';
    return String(Number(x.toPrecision(10)));
  }

  function gammaMinusOne(beta) {
    const b2 = beta * beta;
    const root = Math.sqrt(1 - b2);
    return b2 / (root * (1 + root));
  }

  function gammaText(g1, g) {
    if (g1 === 0) return '1';
    if (g1 < 1e-6) return `1 + ${sci(g1, 3)}`;
    return fmt(g, 6);
  }

  function gammaShort(g) {
    if (g < 100) return fmt(g, 3);
    if (g < 1e6) return fmt(g, 1);
    return sci(g, 2);
  }

  function speedText(num, unit) {
    const n = fmt(num, 3);
    if (unit === 'c') return `${n}% of c`;
    if (unit === 'kms') return `${n} km/s`;
    return `${n} km/h`;
  }

  /* ------------------------------------------------------------------ */
  /* State and DOM references                                            */
  /* ------------------------------------------------------------------ */

  function readState() {
    const state = { ...DEFAULTS };
    try {
      const q = new URLSearchParams(location.search);
      const short = (key, max = 40) => {
        const value = q.get(key);
        return value !== null && value.length <= max ? value : null;
      };
      const v = short('v');
      if (v !== null) state.v = v;
      const t = short('t');
      if (t !== null) state.t = t;
      if (Object.prototype.hasOwnProperty.call(SPEED_UNITS, q.get('uv'))) state.uv = q.get('uv');
      if (Object.prototype.hasOwnProperty.call(TIME_UNITS, q.get('ut'))) state.ut = q.get('ut');
      if (q.get('mode') === 'earth' || q.get('mode') === 'ship') state.mode = q.get('mode');
    } catch (error) {
      /* Keep defaults when the URL cannot be parsed. */
    }
    return state;
  }

  const state = readState();

  const el = {
    speedInput: $('#speed-input'),
    speedUnit: $('#speed-unit'),
    slider: $('#speed-slider'),
    speedError: $('#speed-error'),
    timeInput: $('#time-input'),
    timeUnit: $('#time-unit'),
    timeError: $('#time-error'),
    modeInputs: $$('input[name="mode"]'),
    resultLabel: $('#result-label'),
    resultValue: $('#result-value'),
    resultPhrase: $('#result-phrase'),
    figGamma: $('#fig-gamma'),
    figDiff: $('#fig-diff'),
    figLength: $('#fig-length'),
    figDistance: $('#fig-distance'),
    barEarth: $('#bar-earth'),
    barEarthVal: $('#bar-earth-val'),
    barShip: $('#bar-ship'),
    barShipVal: $('#bar-ship-val'),
    calcRows: $('#calc-rows'),
    shareBtn: $('#share-btn'),
    resetBtn: $('#reset-btn'),
    playBtn: $('#play-trip'),
    tripProgress: $('#trip-progress'),
    clockEarthVal: $('#clock-earth-val'),
    clockShipVal: $('#clock-ship-val'),
    clockShipRate: $('#clock-ship-rate'),
    clocksNote: $('#clocks-note'),
    chartSvg: $('#gamma-chart'),
    photonBeta: $('#photon-beta'),
    photonGamma: $('#photon-gamma'),
    photonPathLabel: $('#photon-path-label'),
    movingTrail: $('#moving-trail'),
    movingClock: $('#moving-clock'),
    movingMirrorTop: $('#moving-mirror-top'),
    movingMirrorBottom: $('#moving-mirror-bottom'),
    movingHalo: $('#moving-halo'),
    movingPhoton: $('#moving-photon'),
    restHalo: $('#rest-halo'),
    restPhoton: $('#rest-photon'),
    destination: $('#destination'),
    customField: $('#custom-distance-field'),
    customInput: $('#custom-distance'),
    customError: $('#custom-distance-error'),
    flyBtn: $('#fly-btn'),
    journeyDistance: $('#journey-distance'),
    journeyEarth: $('#journey-earth'),
    journeyShip: $('#journey-ship'),
    journeyGap: $('#journey-gap'),
    journeySummary: $('#journey-summary'),
    destSceneLabel: $('#dest-scene-label'),
    journeyPath: $('#journey-path'),
    rocket: $('#rocket'),
    toast: $('#toast')
  };

  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduceMotion = !!(motionQuery && motionQuery.matches);

  /* ------------------------------------------------------------------ */
  /* Validation and calculation                                          */
  /* ------------------------------------------------------------------ */

  function speedCheck() {
    if (state.v.trim() === '') return { ok: false, error: 'Enter a speed.' };
    const num = parseNumber(state.v);
    if (!Number.isFinite(num)) return { ok: false, error: 'Enter a number for the speed.' };
    if (num < 0) return { ok: false, error: 'Speed cannot be negative.' };
    const vms = SPEED_UNITS[state.uv].toMs(num);
    if (!Number.isFinite(vms)) return { ok: false, error: 'That speed is too large for this calculator.' };
    if (vms >= C) {
      return { ok: false, error: 'Nothing with mass can reach the speed of light. Keep it below 299,792 km/s (100% of c).' };
    }
    return { ok: true, num, vms };
  }

  function timeCheck() {
    if (state.t.trim() === '') return { ok: false, error: 'Enter a duration.' };
    const num = parseNumber(state.t);
    if (!Number.isFinite(num)) return { ok: false, error: 'Enter a number for the duration.' };
    if (num < 0) return { ok: false, error: 'Duration cannot be negative.' };
    if (num > 1e15) return { ok: false, error: 'That duration is too large for this calculator.' };
    const secs = num * TIME_UNITS[state.ut].k;
    if (!Number.isFinite(secs)) return { ok: false, error: 'That duration is too large for this calculator.' };
    return { ok: true, num, secs };
  }

  function computeResult(speed, time) {
    const beta = speed.vms / C;
    const g1 = gammaMinusOne(beta);
    const g = 1 + g1;
    const ship = state.mode === 'ship';
    const t0 = ship ? time.secs : time.secs / g;
    const tEarth = ship ? time.secs * g : time.secs;
    const diff = ship ? time.secs * g1 : time.secs * (g1 / g);
    const distance = speed.vms * tEarth;
    const ok = [beta, g, t0, tEarth, diff, distance].every(Number.isFinite);
    return { ok, beta, g1, g, t0, tEarth, diff, distance, vms: speed.vms, num: speed.num };
  }

  /* ------------------------------------------------------------------ */
  /* Result rendering                                                    */
  /* ------------------------------------------------------------------ */

  function setError(node, message) {
    node.textContent = message || '';
    node.hidden = !message;
  }

  function waitingState() {
    el.resultLabel.textContent = 'Result';
    el.resultValue.textContent = '—';
    el.resultPhrase.textContent = 'Enter a valid speed and duration to see the time dilation.';
    [el.figGamma, el.figDiff, el.figLength, el.figDistance].forEach((node) => { node.textContent = '—'; });
    el.barEarth.style.width = '0%';
    el.barShip.style.width = '0%';
    el.barEarthVal.textContent = '—';
    el.barShipVal.textContent = '—';
    el.calcRows.innerHTML = '';
    el.shareBtn.disabled = true;
  }

  function renderResults(speed, time, res) {
    setError(el.speedError, speed.error);
    setError(el.timeError, time.error);
    el.speedInput.setAttribute('aria-invalid', speed.ok ? 'false' : 'true');
    el.timeInput.setAttribute('aria-invalid', time.ok ? 'false' : 'true');

    if (!res || !res.ok) {
      waitingState();
      return;
    }

    el.shareBtn.disabled = false;
    el.resultLabel.textContent = state.mode === 'ship' ? 'Time measured on Earth' : 'Time lived on board';
    el.resultValue.textContent = duree(state.mode === 'ship' ? res.tEarth : res.t0);

    if (res.g1 === 0) {
      el.resultPhrase.textContent = 'At rest, both clocks tick at the same rate — no time is lost.';
    } else if (res.g1 < 1e-15) {
      el.resultPhrase.textContent = 'At this speed the difference is far too small to calculate; both clocks effectively agree.';
    } else {
      el.resultPhrase.innerHTML =
        `A trip lasting <strong>${duree(res.t0)}</strong> on board corresponds to <strong>${duree(res.tEarth)}</strong> on Earth. ` +
        `The traveler is <strong>${duree(res.diff)}</strong> younger than those who stayed on the ground.`;
    }

    el.figGamma.textContent = gammaText(res.g1, res.g);
    el.figDiff.textContent = duree(res.diff);
    el.figLength.textContent = res.g1 < 1e-6 ? '1 m' : formatLength(1 / res.g);
    el.figDistance.textContent = formatDistance(res.distance);

    const ratio = res.tEarth > 0 ? Math.max(0, Math.min(1, res.t0 / res.tEarth)) : 0;
    el.barEarth.style.width = res.tEarth > 0 ? '100%' : '0%';
    el.barShip.style.width = `${(ratio * 100).toFixed(3)}%`;
    el.barEarthVal.textContent = duree(res.tEarth);
    el.barShipVal.textContent = duree(res.t0);

    const betaString = res.beta === 0 ? '0' : res.beta < 1e-4 ? sci(res.beta, 4) : fmt(res.beta, 9);
    el.calcRows.innerHTML = `
      <tr><td>β = v ÷ c = ${fmt(res.vms, 3)} ÷ 299,792,458</td><td>${betaString}</td></tr>
      <tr><td>γ = 1 ÷ √(1 − β²)</td><td>${gammaText(res.g1, res.g)}</td></tr>
      <tr><td>Δt (Earth) = γ × Δt₀ (on board)</td><td>${duree(res.tEarth)}</td></tr>
      <tr><td>Δt₀ (on board) = Δt (Earth) ÷ γ</td><td>${duree(res.t0)}</td></tr>
    `;
  }

  /* ------------------------------------------------------------------ */
  /* Twin clocks                                                         */
  /* ------------------------------------------------------------------ */

  function buildClockTicks(groupId) {
    const group = document.getElementById(groupId);
    if (!group) return;
    for (let i = 0; i < 12; i += 1) {
      const angle = (i * Math.PI) / 6;
      const major = i % 3 === 0;
      const inner = major ? 44 : 47;
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('x1', (60 + Math.sin(angle) * inner).toFixed(2));
      line.setAttribute('y1', (60 - Math.cos(angle) * inner).toFixed(2));
      line.setAttribute('x2', (60 + Math.sin(angle) * 52).toFixed(2));
      line.setAttribute('y2', (60 - Math.cos(angle) * 52).toFixed(2));
      if (major) line.setAttribute('class', 'major');
      group.appendChild(line);
    }
  }

  function setHand(id, degrees) {
    const hand = document.getElementById(id);
    if (hand) hand.setAttribute('transform', `rotate(${degrees.toFixed(2)} 60 60)`);
  }

  let tripRaf = 0;
  let tripStart = 0;

  function resetTrip() {
    if (tripRaf) cancelAnimationFrame(tripRaf);
    tripRaf = 0;
    setHand('hand-earth', 0);
    setHand('hand-ship', 0);
    el.tripProgress.style.width = '0%';
    el.playBtn.textContent = 'Play the trip';
    el.playBtn.disabled = !(state.lastRes && state.lastRes.ok);
  }

  function updateTripFrame(p, res) {
    setHand('hand-earth', p * 720);
    setHand('hand-ship', (p * 720) / res.g);
    el.clockEarthVal.textContent = duree(res.tEarth * p);
    el.clockShipVal.textContent = duree(res.t0 * p);
    el.tripProgress.style.width = `${(p * 100).toFixed(2)}%`;
  }

  function finishTrip(res) {
    updateTripFrame(1, res);
    el.playBtn.disabled = false;
    el.playBtn.textContent = 'Play again';
  }

  function startTrip() {
    const res = state.lastRes;
    if (!res || !res.ok) return;
    if (tripRaf) cancelAnimationFrame(tripRaf);
    el.playBtn.disabled = true;
    el.playBtn.textContent = 'Playing…';
    if (reduceMotion) {
      finishTrip(res);
      return;
    }
    tripStart = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - tripStart) / 5200);
      updateTripFrame(p, res);
      if (p < 1) {
        tripRaf = requestAnimationFrame(step);
      } else {
        tripRaf = 0;
        finishTrip(res);
      }
    };
    tripRaf = requestAnimationFrame(step);
  }

  function updateClocks(res) {
    resetTrip();
    if (!res || !res.ok) {
      el.clockEarthVal.textContent = '—';
      el.clockShipVal.textContent = '—';
      el.clockShipRate.textContent = '—';
      el.clocksNote.textContent = 'Each clock runs for the same journey, but at a different rate.';
      return;
    }
    el.clockEarthVal.textContent = duree(res.tEarth);
    el.clockShipVal.textContent = duree(res.t0);
    el.clockShipRate.textContent = res.g1 < 1e-9 ? '1' : fmt(1 / res.g, 4);
    el.playBtn.disabled = false;
    if (res.g1 === 0) {
      el.clocksNote.textContent = 'At rest, both clocks run at the same rate.';
    } else if (res.g1 < 1e-9) {
      el.clocksNote.textContent = 'The two clocks differ by less than one part in a billion — too little to see, but real.';
    } else {
      el.clocksNote.textContent = `The ship’s clock runs at ${fmt(1 / res.g, 4)}× the Earth clock’s rate. The animation compresses the whole trip into a few seconds.`;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Lorentz factor chart                                                */
  /* ------------------------------------------------------------------ */

  const CHART = { W: 560, H: 300, left: 48, right: 22, top: 24, bottom: 42, betaMax: 0.999, gammaMax: 10 };
  let chartMap = null;

  function buildChart() {
    const { W, H, left, right, top, bottom, betaMax, gammaMax } = CHART;
    const x0 = left;
    const x1 = W - right;
    const y0 = H - bottom;
    const y1 = top;
    const X = (b) => x0 + (Math.min(Math.max(b, 0), betaMax) / betaMax) * (x1 - x0);
    const Y = (g) => y0 - ((Math.min(Math.max(g, 1), gammaMax) - 1) / (gammaMax - 1)) * (y0 - y1);
    chartMap = { X, Y, x0, x1, y0, y1 };

    let curve = '';
    for (let i = 0; i <= 320; i += 1) {
      const b = (betaMax * i) / 320;
      const g = 1 / Math.sqrt(1 - b * b);
      curve += `${i === 0 ? 'M' : 'L'} ${X(b).toFixed(2)} ${Y(g).toFixed(2)} `;
    }
    const area = `${curve}L ${x1} ${y0} L ${x0} ${y0} Z`;

    const yTicks = [1, 2, 4, 6, 8, 10];
    let grid = '';
    let yLabels = '';
    yTicks.forEach((g) => {
      const y = Y(g).toFixed(1);
      grid += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>`;
      yLabels += `<text x="${x0 - 10}" y="${Number(y) + 3.5}" text-anchor="end" class="chart-label">${g}</text>`;
    });

    const xTicks = [0, 0.2, 0.4, 0.6, 0.8, 0.999];
    let xLines = '';
    let xLabels = '';
    xTicks.forEach((b, index) => {
      const x = X(b).toFixed(1);
      if (index > 0) xLines += `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y0}"/>`;
      const label = b === 0 ? '0' : b === 0.999 ? '→ c' : `${Math.round(b * 100)}%`;
      xLabels += `<text x="${x}" y="${y0 + 18}" text-anchor="middle" class="chart-label">${label}</text>`;
    });

    const references = [[0.5, 1.1547], [0.8, 1.6667], [0.866025, 2], [0.995, 10]];
    const refDots = references
      .map(([b, g]) => `<circle cx="${X(b).toFixed(1)}" cy="${Y(g).toFixed(1)}" r="2.6" class="chart-ref-dot"/>`)
      .join('');

    el.chartSvg.innerHTML = `
      <defs>
        <linearGradient id="gamma-stroke" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stop-color="#3ee6ff"/>
          <stop offset="1" stop-color="#a48fff"/>
        </linearGradient>
        <linearGradient id="gamma-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3ee6ff" stop-opacity=".22"/>
          <stop offset="1" stop-color="#3ee6ff" stop-opacity="0"/>
        </linearGradient>
        <clipPath id="gamma-clip"><rect x="${x0}" y="${y1}" width="${x1 - x0}" height="${y0 - y1}"/></clipPath>
      </defs>
      <g class="chart-grid">${grid}${xLines}</g>
      <g class="chart-axis">
        <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}"/>
        <line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}"/>
      </g>
      <g clip-path="url(#gamma-clip)">
        <path class="chart-area" d="${area}"/>
        <path class="chart-curve" d="${curve}"/>
        ${refDots}
      </g>
      <g>${yLabels}${xLabels}</g>
      <text x="${x0}" y="${y1 - 9}" class="chart-axis-title">Lorentz factor γ</text>
      <text x="${x1}" y="${y0 + 34}" text-anchor="end" class="chart-axis-title">Speed (% of c)</text>
      <g id="chart-marker" style="display:none">
        <line class="chart-guide" id="chart-guide-x" x1="0" y1="0" x2="0" y2="0"/>
        <line class="chart-guide" id="chart-guide-y" x1="0" y1="0" x2="0" y2="0"/>
        <circle class="chart-marker-ring" id="chart-ring" cx="0" cy="0" r="8"/>
        <circle class="chart-marker-dot" id="chart-dot" cx="0" cy="0" r="5"/>
        <text class="chart-marker-label" id="chart-label" x="0" y="0" text-anchor="start">0</text>
      </g>
    `;
  }

  function updateChart(speed) {
    const marker = $('#chart-marker', el.chartSvg);
    if (!marker || !chartMap) return;
    if (!speed.ok) {
      marker.style.display = 'none';
      return;
    }
    const { X, Y, x0, x1, y0, y1 } = chartMap;
    const actualBeta = speed.vms / C;
    const beta = Math.min(actualBeta, CHART.betaMax);
    const actualGamma = 1 / Math.sqrt(1 - actualBeta * actualBeta);
    const mx = X(beta);
    const gy = Y(Math.min(actualGamma, CHART.gammaMax));
    marker.style.display = '';

    const guideX = $('#chart-guide-x', marker);
    const guideY = $('#chart-guide-y', marker);
    guideX.setAttribute('x1', mx.toFixed(1));
    guideX.setAttribute('y1', gy.toFixed(1));
    guideX.setAttribute('x2', mx.toFixed(1));
    guideX.setAttribute('y2', y0);
    guideY.setAttribute('x1', x0);
    guideY.setAttribute('y1', gy.toFixed(1));
    guideY.setAttribute('x2', mx.toFixed(1));
    guideY.setAttribute('y2', gy.toFixed(1));

    const dot = $('#chart-dot', marker);
    const ring = $('#chart-ring', marker);
    dot.setAttribute('cx', mx.toFixed(1));
    dot.setAttribute('cy', gy.toFixed(1));
    ring.setAttribute('cx', mx.toFixed(1));
    ring.setAttribute('cy', gy.toFixed(1));

    const label = $('#chart-label', marker);
    const nearTop = gy < y1 + 34;
    const anchor = mx > (x0 + x1) / 2 ? 'end' : 'start';
    label.setAttribute('x', (anchor === 'end' ? mx - 10 : mx + 10).toFixed(1));
    label.setAttribute('y', (nearTop ? gy + 22 : gy - 12).toFixed(1));
    label.setAttribute('text-anchor', anchor);
    label.textContent = `${pctShort(actualBeta)} · γ ${gammaShort(actualGamma)}`;
  }

  /* ------------------------------------------------------------------ */
  /* Light clock                                                         */
  /* ------------------------------------------------------------------ */

  const PHOTON = { cx: 280, top: 45, bottom: 215, length: 170, maxWidth: 520, mirrorHalf: 34 };
  let photonGeometry = { startX: PHOTON.cx, endX: PHOTON.cx, top: PHOTON.top, bottom: PHOTON.bottom };
  let photonPhase = 0;

  function updatePhoton(speed) {
    let beta = 0;
    if (speed.ok) beta = Math.min(speed.vms / C, 0.999999999999);
    const root = Math.sqrt(1 - beta * beta);
    const gamma = 1 / root;
    const amplitude = (PHOTON.length * beta) / root;
    const scale = amplitude > 0 ? Math.min(1, PHOTON.maxWidth / 2 / amplitude) : 1;
    const halfWidth = amplitude * scale;
    const length = PHOTON.length * scale;
    const centerY = (PHOTON.top + PHOTON.bottom) / 2;
    const top = centerY - length / 2;
    const bottom = centerY + length / 2;
    photonGeometry = { startX: PHOTON.cx - halfWidth, endX: PHOTON.cx + halfWidth, top, bottom };

    el.movingTrail.setAttribute(
      'd',
      `M ${photonGeometry.startX.toFixed(2)} ${bottom.toFixed(2)} L ${PHOTON.cx} ${top.toFixed(2)} L ${photonGeometry.endX.toFixed(2)} ${bottom.toFixed(2)}`
    );

    if (speed.ok) {
      el.photonBeta.textContent = pctC(speed.vms / C);
      el.photonGamma.textContent = gammaShort(gamma);
      el.photonPathLabel.textContent = `· path = ${gammaShort(gamma)} × 2L`;
    } else {
      el.photonBeta.textContent = '—';
      el.photonGamma.textContent = '—';
      el.photonPathLabel.textContent = '· path = γ × 2L';
    }
  }

  function drawPhoton() {
    const tri = photonPhase < 0.5 ? photonPhase * 2 : (1 - photonPhase) * 2;
    const restY = PHOTON.bottom - tri * PHOTON.length;
    el.restPhoton.setAttribute('cy', restY.toFixed(2));
    el.restHalo.setAttribute('cy', restY.toFixed(2));

    const u = photonPhase * 2;
    const leg = Math.floor(u);
    const frac = u - leg;
    const x = photonGeometry.startX + (photonGeometry.endX - photonGeometry.startX) * photonPhase;
    const span = photonGeometry.bottom - photonGeometry.top;
    const y = leg === 0
      ? photonGeometry.bottom - frac * span
      : photonGeometry.top + frac * span;

    el.movingMirrorTop.setAttribute('x1', (x - PHOTON.mirrorHalf).toFixed(2));
    el.movingMirrorTop.setAttribute('x2', (x + PHOTON.mirrorHalf).toFixed(2));
    el.movingMirrorTop.setAttribute('y1', photonGeometry.top.toFixed(2));
    el.movingMirrorTop.setAttribute('y2', photonGeometry.top.toFixed(2));
    el.movingMirrorBottom.setAttribute('x1', (x - PHOTON.mirrorHalf).toFixed(2));
    el.movingMirrorBottom.setAttribute('x2', (x + PHOTON.mirrorHalf).toFixed(2));
    el.movingMirrorBottom.setAttribute('y1', photonGeometry.bottom.toFixed(2));
    el.movingMirrorBottom.setAttribute('y2', photonGeometry.bottom.toFixed(2));
    el.movingPhoton.setAttribute('cx', x.toFixed(2));
    el.movingPhoton.setAttribute('cy', y.toFixed(2));
    el.movingHalo.setAttribute('cx', x.toFixed(2));
    el.movingHalo.setAttribute('cy', y.toFixed(2));

    const fade = Math.max(0, Math.min(1, photonPhase / 0.06, (1 - photonPhase) / 0.06));
    el.movingClock.style.opacity = fade.toFixed(3);
  }

  /* ------------------------------------------------------------------ */
  /* Starfield and ambient animation                                     */
  /* ------------------------------------------------------------------ */

  const starCanvas = $('#starfield');
  const starCtx = starCanvas && starCanvas.getContext ? starCanvas.getContext('2d') : null;
  let stars = [];
  let starWidth = 0;
  let starHeight = 0;
  let ambientRaf = 0;
  let lastFrame = 0;

  function resizeStarfield() {
    if (!starCtx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    starWidth = window.innerWidth;
    starHeight = window.innerHeight;
    starCanvas.width = Math.round(starWidth * dpr);
    starCanvas.height = Math.round(starHeight * dpr);
    starCanvas.style.width = `${starWidth}px`;
    starCanvas.style.height = `${starHeight}px`;
    starCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(200, (starWidth * starHeight) / 9000));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * starWidth,
      y: Math.random() * starHeight,
      r: Math.random() * 1.3 + 0.25,
      alpha: Math.random() * 0.45 + 0.12,
      speed: Math.random() * 0.55 + 0.06,
      phase: Math.random() * Math.PI * 2
    }));
    drawStars(0, true);
  }

  function drawStars(dt, still = false) {
    if (!starCtx) return;
    starCtx.clearRect(0, 0, starWidth, starHeight);
    for (const star of stars) {
      if (!still) {
        star.x += star.speed * dt * 5;
        star.phase += star.speed * dt * 1.1;
        if (star.x > starWidth + 2) star.x = -2;
      }
      const twinkle = still ? 0.85 : 0.7 + 0.3 * Math.sin(star.phase);
      starCtx.globalAlpha = Math.max(0, star.alpha * twinkle);
      starCtx.fillStyle = star.r > 1.1 ? '#cfeaff' : '#e9eeff';
      starCtx.beginPath();
      starCtx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      starCtx.fill();
    }
    starCtx.globalAlpha = 1;
  }

  function ambientFrame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    photonPhase = (photonPhase + dt * 0.42) % 1;
    drawPhoton();
    drawStars(dt);
    ambientRaf = requestAnimationFrame(ambientFrame);
  }

  function startAmbient() {
    if (reduceMotion) {
      photonPhase = 0.18;
      drawPhoton();
      drawStars(0, true);
      return;
    }
    if (ambientRaf) return;
    lastFrame = 0;
    ambientRaf = requestAnimationFrame(ambientFrame);
  }

  /* ------------------------------------------------------------------ */
  /* Journey planner                                                     */
  /* ------------------------------------------------------------------ */

  const JOURNEY_MS = 5200;
  let journeyLength = 0;
  let journeyRaf = 0;
  let journeyData = null;

  function setRocketAt(p) {
    if (!el.journeyPath || !el.rocket) return;
    if (!journeyLength) {
      try {
        journeyLength = el.journeyPath.getTotalLength();
      } catch (error) {
        journeyLength = 0;
      }
    }
    if (!journeyLength) return;
    const at = Math.max(0, Math.min(1, p)) * journeyLength;
    const point = el.journeyPath.getPointAtLength(at);
    const ahead = el.journeyPath.getPointAtLength(Math.min(journeyLength, at + 2));
    const behind = el.journeyPath.getPointAtLength(Math.max(0, at - 2));
    const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI;
    el.rocket.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) rotate(${angle.toFixed(2)})`);
  }

  function updateJourneyFrame(p, data) {
    el.journeyEarth.textContent = duree(data.tE * p);
    el.journeyShip.textContent = duree(data.t0 * p);
    el.journeyGap.textContent = duree(data.gap * p);
  }

  function finishJourney(data) {
    setRocketAt(1);
    updateJourneyFrame(1, data);
    el.flyBtn.disabled = false;
    el.flyBtn.textContent = 'Fly again';
  }

  function startJourney() {
    if (!journeyData) return;
    if (journeyRaf) cancelAnimationFrame(journeyRaf);
    el.flyBtn.disabled = true;
    el.flyBtn.textContent = 'Flying…';
    if (reduceMotion) {
      finishJourney(journeyData);
      return;
    }
    const data = journeyData;
    const started = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - started) / JOURNEY_MS);
      setRocketAt(p);
      updateJourneyFrame(p, data);
      if (p < 1) {
        journeyRaf = requestAnimationFrame(step);
      } else {
        journeyRaf = 0;
        finishJourney(data);
      }
    };
    journeyRaf = requestAnimationFrame(step);
  }

  function updateJourney(speed) {
    if (journeyRaf) cancelAnimationFrame(journeyRaf);
    journeyRaf = 0;
    journeyData = null;
    el.flyBtn.disabled = true;
    el.flyBtn.textContent = 'Fly it';
    setRocketAt(0);

    el.customField.hidden = state.dest !== 'custom';
    const destination = DESTINATIONS[state.dest] || DESTINATIONS.proxima;
    el.destSceneLabel.textContent = destination.name;

    let customMessage = '';
    let distance = destination.m;
    if (state.dest === 'custom') {
      if (state.custom.trim() === '') {
        customMessage = 'Enter a distance.';
      } else {
        const lightYears = parseNumber(state.custom);
        if (!Number.isFinite(lightYears)) customMessage = 'Enter a number for the distance.';
        else if (lightYears <= 0) customMessage = 'Distance must be greater than zero.';
        else distance = lightYears * LY;
      }
    }
    setError(el.customError, customMessage);
    el.journeyDistance.textContent = Number.isFinite(distance) ? formatDistance(distance) : '—';

    if (!speed.ok) {
      el.journeyEarth.textContent = '—';
      el.journeyShip.textContent = '—';
      el.journeyGap.textContent = '—';
      el.journeySummary.textContent = 'Fix the speed above to plan a trip.';
      return;
    }

    if (state.dest === 'custom' && customMessage) {
      el.journeyEarth.textContent = '—';
      el.journeyShip.textContent = '—';
      el.journeyGap.textContent = '—';
      el.journeySummary.textContent = 'Enter a valid distance to plan this trip.';
      return;
    }

    if (speed.vms === 0) {
      el.journeyEarth.textContent = '—';
      el.journeyShip.textContent = '—';
      el.journeyGap.textContent = '—';
      el.journeySummary.textContent = 'Set a speed above zero to travel anywhere.';
      return;
    }

    const g1 = gammaMinusOne(speed.vms / C);
    const g = 1 + g1;
    const tEarth = distance / speed.vms;
    const tShip = tEarth / g;
    const gap = tEarth * (g1 / g);

    if (![tEarth, tShip, gap].every(Number.isFinite)) {
      el.journeyEarth.textContent = '—';
      el.journeyShip.textContent = '—';
      el.journeyGap.textContent = '—';
      el.journeySummary.textContent = 'That trip is too long to compute at this speed.';
      return;
    }

    el.journeyEarth.textContent = duree(tEarth);
    el.journeyShip.textContent = duree(tShip);
    el.journeyGap.textContent = duree(gap);

    const gapPhrase = gap < 1e-15
      ? 'essentially the same age'
      : `<strong>${duree(gap)}</strong> older`;
    el.journeySummary.innerHTML =
      `At ${speedText(speed.num, state.uv)}, the trip to ${destination.name} takes ` +
      `<strong>${duree(tEarth)}</strong> on Earth and <strong>${duree(tShip)}</strong> on board. ` +
      `The twin who stayed home is ${gapPhrase}.`;

    journeyData = { tE: tEarth, t0: tShip, gap, distance };
    el.flyBtn.disabled = false;
  }

  /* ------------------------------------------------------------------ */
  /* URL state, slider, presets and rendering orchestration              */
  /* ------------------------------------------------------------------ */

  function buildParams() {
    const params = new URLSearchParams();
    params.set('v', state.v);
    params.set('uv', state.uv);
    params.set('t', state.t);
    params.set('ut', state.ut);
    params.set('mode', state.mode);
    return params;
  }

  function syncURL() {
    try {
      const url = new URL(location.href);
      url.search = `?${buildParams().toString()}`;
      history.replaceState(null, '', url);
    } catch (error) {
      /* Some file:// setups forbid replaceState; the page still works. */
    }
  }

  function updateSlider(speed) {
    let percent = 0;
    if (speed.ok) {
      percent = (speed.vms / C) * 100;
    } else {
      const numeric = parseNumber(state.v);
      if (Number.isFinite(numeric) && numeric >= 0) {
        const vms = SPEED_UNITS[state.uv].toMs(numeric);
        if (Number.isFinite(vms)) percent = (vms / C) * 100;
      }
    }
    percent = Math.max(0, Math.min(99.999, percent));
    el.slider.value = String(Number(percent.toFixed(3)));
    const fill = (Number(el.slider.value) / 99.999) * 100;
    el.slider.style.setProperty('--fill', `${fill.toFixed(2)}%`);
    el.slider.setAttribute('aria-valuetext', pctC(percent / 100));
  }

  function sameNumber(a, b) {
    const x = parseNumber(a);
    const y = parseNumber(b);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    return Math.abs(x - y) <= 1e-12 * Math.max(1, Math.abs(y));
  }

  function updatePresets() {
    $$('.chip').forEach((chip) => {
      const preset = PRESETS[chip.dataset.preset];
      if (!preset) return;
      const active = sameNumber(state.v, preset.v) && state.uv === preset.uv &&
        sameNumber(state.t, preset.t) && state.ut === preset.ut && state.mode === preset.mode;
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function writeInputs() {
    el.speedInput.value = state.v;
    el.speedUnit.value = state.uv;
    el.timeInput.value = state.t;
    el.timeUnit.value = state.ut;
    el.modeInputs.forEach((input) => { input.checked = input.value === state.mode; });
    el.destination.value = state.dest;
    el.customInput.value = state.custom;
  }

  function updateAll() {
    const speed = speedCheck();
    const time = timeCheck();
    const result = speed.ok && time.ok ? computeResult(speed, time) : null;
    state.lastSpeed = speed;
    state.lastRes = result;

    renderResults(speed, time, result);
    updateSlider(speed);
    updatePresets();
    updateClocks(result);
    updateChart(speed);
    updatePhoton(speed);
    updateJourney(speed);
    syncURL();
  }

  function convertSpeedUnit(nextUnit) {
    if (nextUnit === state.uv) return;
    const numeric = parseNumber(state.v);
    if (Number.isFinite(numeric)) {
      const vms = SPEED_UNITS[state.uv].toMs(numeric);
      if (Number.isFinite(vms)) state.v = formatInput(SPEED_UNITS[nextUnit].fromMs(vms));
    }
    state.uv = nextUnit;
    el.speedUnit.value = nextUnit;
    el.speedInput.value = state.v;
    updateAll();
  }

  function convertTimeUnit(nextUnit) {
    if (nextUnit === state.ut) return;
    const numeric = parseNumber(state.t);
    if (Number.isFinite(numeric)) {
      const seconds = numeric * TIME_UNITS[state.ut].k;
      if (Number.isFinite(seconds)) state.t = formatInput(seconds / TIME_UNITS[nextUnit].k);
    }
    state.ut = nextUnit;
    el.timeUnit.value = nextUnit;
    el.timeInput.value = state.t;
    updateAll();
  }

  /* ------------------------------------------------------------------ */
  /* Toast and sharing                                                   */
  /* ------------------------------------------------------------------ */

  let toastTimer = 0;

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2800);
  }

  function fallbackCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  async function copyLink() {
    const url = new URL(location.href);
    url.search = `?${buildParams().toString()}`;
    url.hash = '';
    try {
      await navigator.clipboard.writeText(url.href);
      showToast('Link copied — it restores this calculation.');
    } catch (error) {
      if (fallbackCopy(url.href)) {
        showToast('Link copied — it restores this calculation.');
      } else {
        showToast('Copy failed — the link is in the address bar.');
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Events and initialisation                                           */
  /* ------------------------------------------------------------------ */

  el.speedInput.addEventListener('input', () => {
    state.v = el.speedInput.value;
    updateAll();
  });

  el.speedUnit.addEventListener('change', () => convertSpeedUnit(el.speedUnit.value));

  el.slider.addEventListener('input', () => {
    state.uv = 'c';
    state.v = formatInput(parseNumber(el.slider.value));
    el.speedUnit.value = 'c';
    el.speedInput.value = state.v;
    updateAll();
  });

  el.timeInput.addEventListener('input', () => {
    state.t = el.timeInput.value;
    updateAll();
  });

  el.timeUnit.addEventListener('change', () => convertTimeUnit(el.timeUnit.value));

  el.modeInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.mode = input.value;
      updateAll();
    });
  });

  $$('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const preset = PRESETS[chip.dataset.preset];
      if (!preset) return;
      Object.assign(state, preset);
      writeInputs();
      updateAll();
    });
  });

  el.shareBtn.addEventListener('click', copyLink);
  el.playBtn.addEventListener('click', startTrip);
  el.flyBtn.addEventListener('click', startJourney);

  el.resetBtn.addEventListener('click', () => {
    Object.assign(state, {
      v: DEFAULTS.v,
      uv: DEFAULTS.uv,
      t: DEFAULTS.t,
      ut: DEFAULTS.ut,
      mode: DEFAULTS.mode
    });
    writeInputs();
    updateAll();
    showToast('Calculator reset.');
  });

  el.destination.addEventListener('change', () => {
    state.dest = el.destination.value;
    updateAll();
  });

  el.customInput.addEventListener('input', () => {
    state.custom = el.customInput.value;
    updateAll();
  });

  window.addEventListener('resize', resizeStarfield);

  if (motionQuery) {
    const onMotionChange = (event) => {
      reduceMotion = event.matches;
      if (reduceMotion) {
        if (ambientRaf) cancelAnimationFrame(ambientRaf);
        ambientRaf = 0;
        photonPhase = 0.18;
        drawPhoton();
        drawStars(0, true);
      } else {
        startAmbient();
      }
    };
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', onMotionChange);
    } else if (typeof motionQuery.addListener === 'function') {
      motionQuery.addListener(onMotionChange);
    }
  }

  function init() {
    buildClockTicks('ticks-earth');
    buildClockTicks('ticks-ship');
    buildChart();
    writeInputs();
    resizeStarfield();
    try {
      journeyLength = el.journeyPath.getTotalLength();
    } catch (error) {
      journeyLength = 0;
    }
    updateAll();
    setRocketAt(0);
    startAmbient();
  }

  init();
})();
