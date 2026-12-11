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

/* Skills: each one knows where it was used */
{
  const C = 'IT Support Copilot', T = 'TrialMatch AI', S = 'Cybersecurity Analyzer', D = 'Digital Twin', M = 'MediNotes Pro';
  const H = 'HigherEd BPO', W = 'WinWire';
  const groups = {
    'AI and agents': { 'RAG': [H, C], 'LangGraph': [C], 'OpenAI Agents SDK': [S], 'MCP': [S], 'Dify': [H], 'Structured outputs': [C, T], 'Prompt design': [H, C, T, S, D, M], 'Conversational AI': [H, D] },
    'Backend and data': { 'Python': [H, C, T, S, D, M], 'FastAPI': [C, S, D, M], 'REST APIs': [H, C, T], 'SQL': [H], 'PostgreSQL': [], 'MySQL': [], 'Pinecone': [C] },
    'Cloud and delivery': { 'Docker': [C, S, M], 'Terraform': [S, D], 'AWS Lambda': [D], 'Amazon Bedrock': [D], 'Azure Container Apps': [S], 'Google Cloud Run': [S] },
    'Web': { 'Next.js': [S, D, M], 'TypeScript': [S, D, M], 'JavaScript': [C, '2048'], 'HTML and CSS': [C, '2048'], 'Streamlit': [T] },
    'Running it in production': { 'Root cause analysis': [W, H], 'Incident response': [W, H], 'SAML and OAuth': [H], 'Postman': [H], 'Log analysis': [H], 'Jira': [], 'Zendesk': [] },
  };
  const used = {};
  $('#skillset').innerHTML = Object.entries(groups).map(([name, skills]) =>
    `<div><h3>${name}</h3><div>${Object.entries(skills).map(([s, where]) => {
      used[s] = where;
      return `<button type="button" data-skill="${s}">${s}</button>`;
    }).join('')}</div></div>`).join('');
  const buttons = [...document.querySelectorAll('[data-skill]')];
  const list = new Intl.ListFormat('en', { type: 'conjunction' });
  const show = (b) => {
    const where = used[b.dataset.skill];
    $('#used').textContent = where.length ? `${b.dataset.skill}: ${list.format(where)}.` : `${b.dataset.skill}: part of my professional toolkit.`;
    buttons.forEach((o) => {
      o.classList.toggle('pick1', o === b);
      o.classList.toggle('kin', o !== b && used[o.dataset.skill].some((p) => where.includes(p)));
    });
  };
  buttons.forEach((b) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(b); });
    b.addEventListener('focus', () => show(b));
    b.addEventListener('click', () => show(b));
  });
}

/* Rotating role */
if (!still.matches) {
  const words = ['RAG systems', 'AI agents', 'agentic workflows', 'API integrations'];
  const el = $('#rotate');
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    el.classList.add('out');
    setTimeout(() => {
      i = (i + 1) % words.length;
      el.textContent = words[i];
      el.classList.remove('out');
    }, 300);
  }, 2800);
}

/* Scroll: progress bar, timeline rail, current section */
{
  const links = [...document.querySelectorAll('.nav nav a')];
  const sections = links.map((a) => $(a.getAttribute('href')));
  let queued = false;
  const update = () => {
    queued = false;
    const root = document.documentElement;
    const max = root.scrollHeight - innerHeight;
    $('#progress').style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    const t = $('#timeline').getBoundingClientRect();
    $('#rail').style.transform = `scaleY(${Math.min(1, Math.max(0, (innerHeight * 0.62 - t.top) / t.height))})`;
    let on = -1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) on = i; });
    if (max - scrollY < 4) on = links.length - 1;
    links.forEach((a, i) => (i === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
}

/* Reveal and count up, skipped for reduced motion */
if (!still.matches) {
  const reveal = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    reveal.unobserve(target);
    target.classList.add('shown');
    target.classList.remove('wait');
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.job .card, .panel, .about > *, .skills > div, .creds > div').forEach((el) => {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('wait'); reveal.observe(el); }
  });

  const count = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    count.unobserve(target);
    const end = +target.dataset.count, t0 = performance.now();
    requestAnimationFrame(function tick(now) {
      const k = Math.min(1, Math.max(0, now - t0) / 900);
      target.textContent = Math.round(end * k);
      if (k < 1) requestAnimationFrame(tick);
    });
  }), { threshold: 1 });
  document.querySelectorAll('[data-count]').forEach((el) => count.observe(el));
}

/* Soft light that follows the cursor across cards */
document.querySelectorAll('.card, .panel').forEach((el) => {
  el.classList.add('lit');
  el.style.position = 'relative';
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

/* Wind tunnel: ideal flow around a Joukowski wing, with lift set by the Kutta condition.
   Smoke is coloured by its speed: blue is slow, pink is fast. */
{
  const canvas = $('#tunnel');
  const ctx = canvas.getContext('2d');
  const MX = -0.1, MY = 0.12;                       // circle centre: thickness and camber
  const R = Math.hypot(1 - MX, MY), BETA = Math.asin(MY / R);
  const COLOURS = ['#2447c9', '#3563ee', '#4f86ff', '#7f83ff', '#9b6dff', '#c77bff', '#f08bff', '#ffc4f6'];
  const STEP = 0.017;
  let W = 0, H = 0, S = 1, CX = 0, CY = 0, dots = [], angle = 6, aim = null, raf = 0, visible = false, clock = 0;
  let ca = 1, sa = 0, G = 0;

  const setAngle = (deg) => {
    angle = deg;
    const a = deg * Math.PI / 180;
    ca = Math.cos(a); sa = Math.sin(a);
    G = 2 * R * Math.sin(a + BETA);                 // circulation / 2 pi
  };
  // Velocity at a point in the wind frame, or null inside the wing
  const flow = (X, Y) => {
    const zx = X * ca - Y * sa, zy = Y * ca + X * sa;
    const a = zx * zx - zy * zy - 4, b = 2 * zx * zy, m = Math.hypot(a, b);
    const rx = Math.sqrt(Math.max(0, (m + a) / 2));
    const ry = Math.sqrt(Math.max(0, (m - a) / 2)) * (b < 0 ? -1 : 1);
    let x = (zx + rx) / 2, y = (zy + ry) / 2;       // two inverse points: keep the one further out
    const x2 = (zx - rx) / 2, y2 = (zy - ry) / 2;
    if (Math.hypot(x2 - MX, y2 - MY) > Math.hypot(x - MX, y - MY)) { x = x2; y = y2; }
    const px = x - MX, py = y - MY, d = px * px + py * py;
    if (d < R * R * 1.004) return null;
    const ix = px / d, iy = -py / d;
    const qx = (ix * ix - iy * iy) * R * R, qy = 2 * ix * iy * R * R;
    const wx = ca - (ca * qx - sa * qy) - G * iy;
    const wy = -sa - (ca * qy + sa * qx) + G * ix;
    const e = x * x + y * y, e2 = e * e;
    const dx = 1 - (x * x - y * y) / e2, dy = 2 * x * y / e2;
    const k = Math.max(dx * dx + dy * dy, 0.05);
    const re = (wx * dx + wy * dy) / k, im = -(wy * dx - wx * dy) / k;
    return [re * ca + im * sa, im * ca - re * sa];
  };

  const left = () => -CX / S - 0.2;
  const drop = (d, anywhere) => {
    d.x = anywhere ? left() + Math.random() * (W / S + 0.4) : left() - Math.random() * 0.4;
    d.y = (CY - Math.random() * H * 1.3 + H * 0.15) / S;
  };

  const tick = () => {
    ctx.globalCompositeOperation = 'destination-out';  // fade old smoke
    ctx.fillStyle = 'rgba(0,0,0,.055)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    const paths = COLOURS.map(() => new Path2D());
    for (const d of dots) {
      const v = flow(d.x, d.y);
      if (!v || d.x * S + CX > W + 10) { drop(d, false); continue; }
      const speed = Math.hypot(v[0], v[1]), limit = speed > 3 ? 3 / speed : 1;
      const nx = d.x + v[0] * limit * STEP, ny = d.y + v[1] * limit * STEP;
      const p = paths[Math.min(COLOURS.length - 1, Math.max(0, Math.floor((speed - 0.55) * 7)))];
      p.moveTo(CX + d.x * S, CY - d.y * S);
      p.lineTo(CX + nx * S, CY - ny * S);
      d.x = nx; d.y = ny;
    }
    ctx.lineWidth = 1.5;
    paths.forEach((p, i) => { ctx.strokeStyle = COLOURS[i]; ctx.stroke(p); });
  };

  const wing = () => {
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const t = i / 80 * Math.PI;
      const x = MX + R * Math.cos(t), y = MY + R * Math.sin(t), d = x * x + y * y;
      const zx = x + x / d, zy = y - y / d;
      ctx.lineTo(CX + (zx * ca + zy * sa) * S, CY - (zy * ca - zx * sa) * S);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, CY - S * 0.6, 0, CY + S * 0.35);
    g.addColorStop(0, '#39415f');
    g.addColorStop(0.5, '#141827');
    g.addColorStop(1, '#080a12');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,205,255,.75)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  };

  const frame = () => {
    clock += 1 / 60;
    const goal = aim ?? 5 + 5 * Math.sin(clock * 0.5);
    setAngle(angle + (goal - angle) * 0.045);
    tick();
    wing();
    raf = visible ? requestAnimationFrame(frame) : 0;
  };

  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && Math.abs(h - H) < 80) return;    // ignore mobile address bar changes
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = w; H = h;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = W <= 820;
    S = narrow ? Math.min(W * 0.19, 120) : Math.min(W * 0.1, 170);
    CX = W * (narrow ? 0.5 : 0.7);
    CY = H * (narrow ? 0.84 : 0.5);
    dots = Array.from({ length: Math.min(1300, Math.round(W * H / 1000)) }, () => ({}));
    dots.forEach((d) => drop(d, true));
    setAngle(angle);
    for (let i = 0; i < 90; i++) tick();            // start with smoke already in the tunnel
    wing();
  });
  resize.observe(canvas);

  if (!still.matches) {
    $('#hero').addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = canvas.getBoundingClientRect();
      aim = 14 - 20 * (e.clientY - r.top) / r.height;
    });
    $('#hero').addEventListener('pointerleave', () => { aim = null; });
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    seen.observe(canvas);
  }
}
