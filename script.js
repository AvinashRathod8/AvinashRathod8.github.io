'use strict';
const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* Theme */
$('#theme').addEventListener('click', () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* storage blocked */ }
});

/* Copy email */
$('#copy').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  try {
    await navigator.clipboard.writeText('aviravi08@gmail.com');
    button.textContent = 'Email copied';
  } catch {
    button.textContent = 'Copy failed, select it instead';
  }
  setTimeout(() => { button.textContent = 'Copy email'; }, 2500);
});

/* Agent graph: mirrors build_graph() in the IT Support Copilot repo */
{
  // id: [label, centre x, centre y, width, class]
  const nodes = {
    route: ['Route question', 220, 28, 136],
    direct: ['Reply directly', 383, 28, 114, 'end'],
    kb: ['Search docs', 220, 116, 136],
    gradeKb: ['Grade evidence', 220, 204, 136],
    answerKb: ['Answer', 383, 204, 114, 'end'],
    web: ['Search the web', 220, 292, 136],
    gradeWeb: ['Grade evidence', 220, 380, 136],
    answerWeb: ['Answer, warn', 383, 380, 114, 'end'],
    rewrite: ['Rewrite it', 52, 248, 104],
    decline: ['Decline', 220, 468, 136, 'end decline'],
  };
  const edges = {
    'route>direct': 'M288 28H326', 'route>kb': 'M220 50V94',
    'kb>gradeKb': 'M220 138V182', 'gradeKb>answerKb': 'M288 204H326',
    'gradeKb>web': 'M220 226V270', 'web>gradeWeb': 'M220 314V358',
    'gradeWeb>answerWeb': 'M288 380H326', 'gradeWeb>decline': 'M220 402V446',
    'gradeWeb>rewrite': 'M152 380H52V270', 'rewrite>kb': 'M52 226V116H152',
  };
  const tags = [['weak', 230, 248], ['still weak', 230, 424], ['retry once', 62, 364]];
  const KB = ['kb', 'Private KB retrieval → 4 chunks'];
  const WEB = ['web', 'Web fallback → Tavily search'];
  const runs = {
    vpn: {
      steps: [['route', 'Router → KB'], KB, ['gradeKb', 'KB evidence grade → GOOD'], ['answerKb', 'Answer generation → PRIVATE KB']],
      end: 'The company handbook covers it, so the web is never searched.',
    },
    teams: {
      steps: [['route', 'Router → KB'], KB, ['gradeKb', 'KB evidence grade → WEAK'], WEB, ['gradeWeb', 'Web evidence grade → GOOD'], ['answerWeb', 'Answer generation → WEB SEARCH']],
      end: 'Company docs don\'t cover a live outage. It answers from the web and warns that IT may need to confirm.',
    },
    toast: {
      steps: [['route', 'Router → KB'], KB, ['gradeKb', 'KB evidence grade → WEAK'], WEB, ['gradeWeb', 'Web evidence grade → WEAK'],
        ['rewrite', 'Query rewrite → office printer burning smell troubleshooting'], KB, ['gradeKb', 'KB evidence grade → WEAK'], WEB,
        ['gradeWeb', 'Web evidence grade → WEAK'], ['decline', 'Stopped → insufficient reliable evidence']],
      end: 'Two tries, no good evidence. It says so and sends you to the help desk.',
    },
    thanks: {
      steps: [['route', 'Router → DIRECT'], ['direct', 'Direct response → no retrieval']],
      end: 'Small talk needs no documents, so it skips retrieval.',
    },
  };

  const svg = $('#graph');
  svg.innerHTML = Object.entries(edges).map(([id, d]) => `<path data-e="${id}" d="${d}"/>`).join('')
    + tags.map(([t, x, y]) => `<text class="tag" x="${x}" y="${y}">${t}</text>`).join('')
    + Object.entries(nodes).map(([id, [label, x, y, w, c = '']]) =>
      `<g data-n="${id}" class="${c}"><rect x="${x - w / 2}" y="${y - 22}" width="${w}" height="44" rx="4"/><text x="${x}" y="${y}">${label}</text></g>`).join('')
    + '<circle r="6" visibility="hidden"/>';
  const dot = svg.querySelector('circle');
  const node = (id) => svg.querySelector(`[data-n="${id}"]`);
  const edge = (id) => svg.querySelector(`[data-e="${id}"]`);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let current = 0;

  const travel = (path, ticket) => new Promise((done) => {
    const length = path.getTotalLength();
    const ms = 220 + length * 1.6;
    const t0 = performance.now();
    dot.setAttribute('visibility', 'visible');
    requestAnimationFrame(function frame(now) {
      if (ticket !== current) return done();
      const k = Math.min(1, Math.max(0, now - t0) / ms);
      const p = path.getPointAtLength(length * k);
      dot.setAttribute('cx', p.x);
      dot.setAttribute('cy', p.y);
      if (k < 1) requestAnimationFrame(frame); else done();
    });
  });

  const run = async (key) => {
    const ticket = ++current;
    const { steps, end } = runs[key];
    document.querySelectorAll('#asks button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.run === key));
    svg.querySelectorAll('.on, .now').forEach((el) => el.classList.remove('on', 'now'));
    dot.setAttribute('visibility', 'hidden');
    $('#trace').replaceChildren(...steps.map(([, text]) => Object.assign(document.createElement('li'), { textContent: text })));
    $('#status').textContent = 'Working…';

    for (let i = 0; i < steps.length; i++) {
      const [id] = steps[i];
      if (i) {
        const from = steps[i - 1][0];
        const path = edge(`${from}>${id}`);
        path.classList.add('on');
        if (!still.matches) await travel(path, ticket);
        if (ticket !== current) return;
        node(from).classList.remove('now');
        dot.setAttribute('visibility', 'hidden');
      }
      node(id).classList.add('on', 'now');
      if (!still.matches) await wait(380);
      if (ticket !== current) return;
    }
    $('#status').textContent = end;
  };
  $('#asks').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) run(b.dataset.run);
  });
  run('vpn');
}

/* TrialMatch score rules: same logic as _score_batch() in llm.py */
{
  const criteria = [
    ['Diagnosed with Parkinson\'s', 'met'],
    ['Aged 40 to 80', 'met'],
    ['No brain stimulation implant', 'unknown'],
    ['Same medicine dose for 4 weeks', 'unknown'],
    ['Can walk without help', 'unknown'],
  ];
  const options = [['met', 'Meets'], ['unknown', 'Unknown'], ['failed', 'Fails']];
  $('#criteria').innerHTML = criteria.map(([name, on], i) => `<fieldset aria-label="${name}"><div class="row"><span>${name}</span><div class="seg">${
    options.map(([v, t]) => `<label><input type="radio" name="c${i}" value="${v}"${v === on ? ' checked' : ''}>${t}</label>`).join('')
  }</div></div></fieldset>`).join('');

  const update = () => {
    const raw = +$('#raw').value;
    const cited = $('#cited').checked;
    const n = { met: 0, unknown: 0, failed: 0 };
    document.querySelectorAll('#criteria :checked').forEach(({ value }) => {
      n[value === 'failed' && !cited ? 'unknown' : value]++;
    });
    const cap = n.failed ? 20 : n.unknown > n.met ? 60 : 100;
    const score = Math.min(raw, cap);
    const rule = n.failed ? 'One failed requirement usually rules a trial out.'
      : cap === 60 ? 'More is unknown than met, so it can\'t be called a strong match.' : '';
    $('#why').textContent = !rule ? 'No cap applies, so the model\'s score stands.'
      : raw > cap ? `Capped at ${cap}%. ${rule}` : `Already within the ${cap}% cap. ${rule}`;
    $('#score').textContent = `${score}%`;
    $('#rawOut').textContent = `${raw}%`;
    $('#fill').style.width = `${score}%`;
    $('#mark').style.left = `${raw}%`;
  };
  $('#match').addEventListener('input', update);
  update();
}

/* Wing: ideal flow around a Joukowski aerofoil, with circulation set by the Kutta condition */
{
  const canvas = $('#wing');
  const ctx = canvas.getContext('2d');
  const MX = -0.1, MY = 0.12;        // circle centre: sets thickness and camber
  const R = Math.hypot(1 - MX, MY);
  const BETA = Math.asin(MY / R);
  const DT = 0.02, GAP = 0.9;        // time step, time between marker rows
  let lines = [], foil = [], W = 0, H = 0, S = 1, clock = 0, last = 0, visible = false, raf = 0, longest = 1;

  const toPlane = (x, y) => {        // z = zeta + 1/zeta
    const d = x * x + y * y;
    return [x + x / d, y - y / d];
  };
  const fromPlane = (x, y) => {      // inverse, choosing the root outside the circle
    const a = x * x - y * y - 4, b = 2 * x * y, m = Math.hypot(a, b);
    let sx = Math.sqrt(Math.max(0, (m + a) / 2));
    let sy = Math.sqrt(Math.max(0, (m - a) / 2)) * (b < 0 ? -1 : 1);
    if (sx * x + sy * y < 0) { sx = -sx; sy = -sy; }
    return [(x + sx) / 2, (y + sy) / 2];
  };

  const build = () => {
    const deg = +$('#aoa').value;
    const al = deg * Math.PI / 180, ca = Math.cos(al), sa = Math.sin(al);
    const G = 2 * R * Math.sin(al + BETA);   // circulation / 2 pi
    const screen = ([zx, zy]) => {           // rotate so the wind stays level and the wing tilts
      const x = zx * ca + zy * sa, y = zy * ca - zx * sa;
      return [W / 2 + x * S, H / 2 - y * S];
    };
    const velocity = (x, y) => {
      const px = x - MX, py = y - MY, d = px * px + py * py;
      const ix = px / d, iy = -py / d;       // 1 / (zeta - centre)
      const qx = (ix * ix - iy * iy) * R * R, qy = 2 * ix * iy * R * R;
      const wx = ca - (ca * qx - sa * qy) - G * iy;
      const wy = -sa - (ca * qy + sa * qx) + G * ix;
      const e = x * x + y * y, e2 = e * e;   // dz/dzeta = 1 - 1/zeta^2
      const zx = 1 - (x * x - y * y) / e2, zy = 2 * x * y / e2;
      const k = Math.max(zx * zx + zy * zy, 0.02);
      return [wx / k, -wy / k];
    };
    const reach = W / 2 / S + 0.4;
    const rows = Math.max(13, Math.round(H / 21));
    lines = [];
    for (let i = 0; i < rows; i++) {
      const y0 = ((i + 0.5) / rows - 0.5) * (H / S) * 1.25;
      let [x, y] = fromPlane(-reach * ca - y0 * sa, -reach * sa + y0 * ca);
      const pts = [];
      for (let n = 0; n < 1600; n++) {
        const p = screen(toPlane(x, y));
        pts.push(p);
        if (p[0] > W + 20) break;
        const [ux, uy] = velocity(x, y);
        const [vx, vy] = velocity(x + ux * DT / 2, y + uy * DT / 2);
        x += vx * DT;
        y += vy * DT;
        const px = x - MX, py = y - MY, r = Math.hypot(px, py), edge = R * 1.002;
        if (r < edge) { x = MX + px / r * edge; y = MY + py / r * edge; }
      }
      lines.push(pts);
    }
    longest = Math.max(...lines.map((l) => l.length)) * DT;
    foil = [];
    let min = 9, max = -9;
    for (let t = 0; t <= 200; t++) {
      const a = t / 100 * Math.PI;
      const z = toPlane(MX + R * Math.cos(a), MY + R * Math.sin(a));
      min = Math.min(min, z[0]);
      max = Math.max(max, z[0]);
      foil.push(screen(z));
    }
    $('#aoaOut').textContent = `${deg}°`.replace('-', '−');
    $('#cl').textContent = (4 * Math.PI * G / (max - min)).toFixed(2).replace('-', '−');
  };

  const trace = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  };
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(20,33,31,.32)';
    ctx.lineWidth = 1;
    for (const l of lines) { trace(l); ctx.stroke(); }
    ctx.fillStyle = '#9c2c07';
    for (const l of lines) {
      for (let t = clock % GAP; t < longest; t += GAP) {
        const i = Math.floor(t / DT), f = t / DT - i, a = l[i], b = l[i + 1];
        if (!b) break;
        ctx.beginPath();
        ctx.arc(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 2.6, 0, 7);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#14211f';
    trace(foil);
    ctx.fill();
  };
  const frame = (now) => {
    clock += Math.min(0.05, Math.max(0, now - last) / 1000) * 0.9;
    last = now;
    draw();
    raf = visible && !still.matches ? requestAnimationFrame(frame) : 0;
  };
  const resize = new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.min(W / 5.4, H / 2.7);
    build();
    draw();
  });
  resize.observe(canvas);
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf && !still.matches) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  });
  seen.observe(canvas);
  $('#aoa').addEventListener('input', () => { build(); draw(); });
}
