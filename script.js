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

/* Skills: each one knows where it was used */
{
  const C = 'IT Support Copilot', F = 'Clinical Trial Finder', T = 'TrialMatch AI', S = 'Cybersecurity Analyzer', D = 'Digital Twin', M = 'MediNotes Pro';
  const H = 'HigherEd BPO', W = 'WinWire';
  const groups = {
    'Agentic AI': { 'LangGraph': [C, F], 'LangChain': [F], 'OpenAI Agents SDK': [S], 'MCP': [S], 'Dify': [H], 'Agentic workflows': [H, C, F, S], 'Tool calling': [S], 'Guardrails': [C, F, T] },
    'LLMs and RAG': { 'RAG': [H, C], 'Prompt design': [H, C, F, T, S, D, M], 'Structured outputs': [C, F, T], 'Conversational AI': [H, F, D], 'OpenAI API': [C, T, S, M], 'Azure OpenAI': [F], 'Multilingual (Hindi, Kannada)': [F], 'Amazon Bedrock': [D], 'Pinecone': [C], 'Embeddings': [C] },
    'Backend': { 'Python': [H, C, F, T, S, D, M], 'FastAPI': [C, F, S, D, M], 'REST APIs': [H, C, F, T, D], 'PDF generation': [F], 'SQL': [H], 'PostgreSQL': [], 'MySQL': [], 'Streaming': [F, M] },
    'Cloud and DevOps': { 'Docker': [C, S, M], 'Terraform': [S, D], 'AWS Lambda': [D], 'Azure App Service': [F], 'Azure Container Apps': [S], 'Google Cloud Run': [S] },
    'Integration and reliability': { 'SAML and OAuth': [H], 'Workflow automation': [W, H], 'Root cause analysis': [W, H], 'Monitoring': [W, H], 'Postman': [H] },
    'Web': { 'Next.js': [F, S, D, M], 'TypeScript': [F, S, D, M], 'JavaScript': [C], 'HTML and CSS': [C], 'Streamlit': [T] },
  };
  const used = {};
  $('#skillset').innerHTML = Object.entries(groups).map(([name, skills]) =>
    `<div class="card"><h3>${name}</h3><div>${Object.entries(skills).map(([s, where]) => {
      used[s] = where;
      return `<button type="button" data-skill="${s}">${s}</button>`;
    }).join('')}</div></div>`).join('');
  const buttons = [...document.querySelectorAll('[data-skill]')];
  const list = new Intl.ListFormat('en', { type: 'conjunction' });
  const show = (b) => {
    const where = used[b.dataset.skill];
    $('#used').textContent = where.length ? `${b.dataset.skill}: ${list.format(where)}` : `${b.dataset.skill}: part of my professional toolkit`;
    buttons.forEach((o) => {
      o.classList.toggle('sel', o === b);
      o.classList.toggle('kin', o !== b && used[o.dataset.skill].some((p) => where.includes(p)));
    });
  };
  buttons.forEach((b) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(b); });
    b.addEventListener('focus', () => show(b));
    b.addEventListener('click', () => show(b));
  });
}

/* Role line that decodes from one phrase to the next */
if (!still.matches) {
  const words = ['agentic workflows', 'RAG systems', 'LLM applications', 'AI chatbots', 'tool-using agents'];
  const noise = '01<>/{}[]=+*#';
  const el = $('#rotate');
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    i = (i + 1) % words.length;
    const word = words[i];
    let n = 0;
    const step = setInterval(() => {
      n += 0.6;
      const tail = Math.min(4, word.length - Math.floor(n));
      el.textContent = word.slice(0, n) + Array.from({ length: Math.max(0, tail) }, () => noise[Math.random() * noise.length | 0]).join('');
      if (n >= word.length) { clearInterval(step); el.textContent = word; }
    }, 28);
  }, 3400);
}

/* Scroll: progress bar, timeline rail, current section */
{
  const links = [...document.querySelectorAll('.nav nav a')];
  const sections = links.map((a) => $(a.getAttribute('href')));
  let queued = false;
  const update = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    $('#progress').style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    const t = $('#timeline').getBoundingClientRect();
    $('#rail').style.transform = `scaleY(${Math.min(1, Math.max(0, (innerHeight * 0.65 - t.top) / t.height))})`;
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
    setTimeout(() => target.classList.remove('shown'), 800);
  }), { rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.card, .about > div').forEach((el) => {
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
document.querySelectorAll('.card').forEach((el) => {
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

const fit = (canvas) => {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  return [w, h];
};

/* Background network, with signals moving along the links */
{
  const canvas = $('#net'), ctx = canvas.getContext('2d');
  const mouse = { x: -999, y: -999 };
  let W = 0, H = 0, dots = [];
  const REACH = 170;
  const setup = () => {
    const w = innerWidth;
    if (w === W && Math.abs(innerHeight - H) < 120) return;
    [W, H] = fit(canvas);
    W = w;
    dots = Array.from({ length: Math.min(70, Math.round(W * H / 21000)) }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.28, vy: (Math.random() - 0.5) * 0.28, r: 1.2 + Math.random() * 1.4, t: Math.random(),
    }));
    draw();
  };
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    const light = document.documentElement.dataset.theme === 'light';
    const line = light ? '130,124,106' : '180,175,160';
    for (let i = 0; i < dots.length; i++) {
      const a = dots[i];
      let sent = false;
      for (let j = i + 1; j < dots.length; j++) {
        const b = dots[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > REACH) continue;
        const near = Math.hypot(a.x - mouse.x, a.y - mouse.y) < 190 ? 0.4 : 0.17;
        ctx.strokeStyle = `rgba(${line},${(1 - d / REACH) * near})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        if (!sent && i % 3 === 0) {
          sent = true;
          ctx.fillStyle = `rgba(${light ? '128,89,10' : '227,184,91'},${0.8 * (1 - d / REACH)})`;
          ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * a.t, a.y + (b.y - a.y) * a.t, 1.6, 0, 7); ctx.fill();
        }
      }
      ctx.fillStyle = `rgba(${line},.5)`;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 7); ctx.fill();
    }
  };
  const frame = () => {
    for (const d of dots) {
      d.x += d.vx; d.y += d.vy; d.t = (d.t + 0.007) % 1;
      if (d.x < 0 || d.x > W) d.vx *= -1;
      if (d.y < 0 || d.y > H) d.vy *= -1;
    }
    draw();
    requestAnimationFrame(frame);
  };
  setup();
  addEventListener('resize', setup);
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  if (!still.matches) requestAnimationFrame(frame);
  $('#theme').addEventListener('click', draw);
}

/* Hero: an LLM at the centre of its agent system, in 3D */
{
  const canvas = $('#agent3d'), ctx = canvas.getContext('2d');
  const N = 150, golden = Math.PI * (3 - Math.sqrt(5));
  const shell = Array.from({ length: N }, (_, i) => {
    const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y);
    return [Math.cos(i * golden) * r, y, Math.sin(i * golden) * r];
  });
  const links = [];
  shell.forEach((a, i) => shell.forEach((b, j) => {
    if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.36) links.push([i, j]);
  }));
  const hubs = [['Retrieval', 0, 0.8], ['Tools', 1.05, -0.5], ['Memory', 2.1, 0.46], ['APIs', 3.14, -0.14], ['Planning', 4.2, 0.12], ['Guardrails', 5.25, -0.82]]
    .map(([name, a, y]) => ({ name, p: [Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)] }));
  const signals = hubs.map((_, i) => ({ hub: i, t: i / hubs.length, out: i % 2 === 0 }));
  let W = 0, H = 0, spin = 0.4, tilt = 0.28, aimX = 0, aimY = 0, offX = 0, offY = 0, raf = 0, visible = false;

  const draw = () => {
    const light = document.documentElement.dataset.theme === 'light';
    const [c1, c2, c3] = light ? ['95,90,76', '148,142,124', '128,89,10'] : ['228,224,212', '158,152,136', '227,184,91'];
    const R = Math.min(W, H) * 0.41, cx = W / 2, cy = H / 2;
    const a = spin + offX, b = tilt + offY;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const at = ([x, y, z], k = 1) => {
      const x1 = x * ca + z * sa, z1 = z * ca - x * sa;
      const y1 = y * cb - z1 * sb, z2 = z1 * cb + y * sb;
      const s = 2.9 / (2.9 - z2 * k);               // nearer points are larger
      return [cx + x1 * k * R * s, cy + y1 * k * R * s, z2 * k, s];
    };
    const depth = (z) => 0.12 + 0.88 * (z + 1) / 2;
    ctx.clearRect(0, 0, W, H);

    const pts = shell.map((p) => at(p));
    ctx.lineWidth = 1;
    for (const [i, j] of links) {
      const z = (pts[i][2] + pts[j][2]) / 2;
      ctx.strokeStyle = `rgba(${c2},${depth(z) * 0.34})`;
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[j][0], pts[j][1]); ctx.stroke();
    }
    for (const [x, y, z, s] of pts) {
      ctx.fillStyle = `rgba(${c1},${depth(z) * 0.85})`;
      ctx.beginPath(); ctx.arc(x, y, 1.7 * s, 0, 7); ctx.fill();
    }

    const placed = hubs.map((h) => ({ name: h.name, p: h.p, s: at(h.p) })).sort((m, n) => m.s[2] - n.s[2]);
    const core = () => {
      const r = R * 0.27;
      const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 2.1);
      halo.addColorStop(0, `rgba(${c3},.34)`);
      halo.addColorStop(1, `rgba(${c3},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, 7); ctx.fill();
      const ball = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.1, cx, cy, r);
      ball.addColorStop(0, '#fff3d2');
      ball.addColorStop(0.35, '#ecc670');
      ball.addColorStop(1, '#a87a1c');
      ctx.fillStyle = ball;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#1d1503';
      ctx.font = `700 ${Math.round(r * 0.52)}px 'Space Grotesk', sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('LLM', cx, cy + 1);
    };
    const spoke = (h) => {
      ctx.strokeStyle = `rgba(${c3},${depth(h.s[2]) * 0.55})`;
      ctx.lineWidth = 1.5;
      const from = at(h.p, 0.29);
      ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(h.s[0], h.s[1]); ctx.stroke();
      for (const g of signals) {
        if (hubs[g.hub].name !== h.name) continue;
        const [x, y, z, s] = at(h.p, 0.3 + 0.7 * (g.out ? g.t : 1 - g.t));
        ctx.fillStyle = `rgba(${c3},${0.35 + 0.65 * depth(z)})`;
        ctx.beginPath(); ctx.arc(x, y, 4 * s, 0, 7); ctx.fill();
      }
    };
    const label = (h) => {
      const [x, y, z, s] = h.s, k = depth(z);
      const size = Math.max(12, Math.min(16, W * 0.03)) * (0.82 + 0.2 * s);
      ctx.font = `600 ${size}px 'Plus Jakarta Sans', sans-serif`;
      const w = ctx.measureText(h.name).width + size * 1.7, t = size * 2.15;
      const lx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x));
      ctx.globalAlpha = 0.45 + 0.55 * k;
      ctx.fillStyle = light ? '#ffffff' : '#1d1c19';
      ctx.strokeStyle = `rgb(${c3})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(lx - w / 2, y - t / 2, w, t, t / 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = light ? '#191815' : '#f7f5f0';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(h.name, lx, y + 1);
      ctx.globalAlpha = 1;
    };
    const back = placed.filter((h) => h.s[2] < 0), front = placed.filter((h) => h.s[2] >= 0);
    back.forEach(spoke); back.forEach(label);
    core();
    front.forEach(spoke); front.forEach(label);
  };

  const frame = () => {
    spin += 0.0032;
    offX += (aimX - offX) * 0.05;
    offY += (aimY - offY) * 0.05;
    for (const g of signals) {
      g.t += 0.011;
      if (g.t >= 1) { g.t = 0; g.out = !g.out; }
    }
    draw();
    raf = visible ? requestAnimationFrame(frame) : 0;
  };
  const resize = new ResizeObserver(() => { [W, H] = fit(canvas); draw(); });
  resize.observe(canvas);
  document.fonts.ready.then(draw);
  $('#theme').addEventListener('click', draw);
  if (!still.matches) {
    $('#hero').addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      aimX = (e.clientX / innerWidth - 0.5) * 1.3;
      aimY = (e.clientY / innerHeight - 0.5) * 0.8;
    });
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    seen.observe(canvas);
  }
}
