import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
const base = document.currentScript && document.currentScript.src;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 761px)');
const ties = JSON.parse($('#ties')?.textContent || '[]');
/* Indexed by project number, not by where a tile happens to sit on the board. */
const tiles = $$('.tile').sort((a, b) => a.dataset.i - b.dataset.i);
const nameOf = i => $('.sr-only', tiles[i]).textContent;
root.classList.remove('js-fx');

/* The header turns solid once the page moves under it. */
const header = $('.site-header');
const solid = () => header.classList.toggle('is-solid', scrollY > 24);
addEventListener('scroll', solid, { passive: true });
solid();

/* The box draws itself when the words it surrounds are read. */
$$('.mark').forEach(m => {
  if (reduce) return m.classList.add('is-drawn');
  m.classList.add('is-waiting');
  ScrollTrigger.create({ trigger: m, start: 'top 72%', once: true, onEnter: () => m.classList.add('is-drawn') });
});

/* ---- The print: a still image first, the live 3D one when the page is idle. */
let print = null;
function loadPrint() {
  const host = $('#print'), label = $('#print-label');
  if (!host || !base || reduce) return;
  try { if (!document.createElement('canvas').getContext('webgl2')) return; } catch { return; }
  const s = document.createElement('script');
  s.src = new URL('print.js', base).href;
  s.onload = () => {
    try {
      print = window.Print.mount(host, {
        atlas: new URL('../images/tiles.webp', base).href, ties,
        onReady: () => host.classList.add('is-live'),
        onPick: i => window.open(tiles[i].href, '_blank', 'noopener'),
        onHover: (i, x, y) => {
          label.classList.toggle('is-on', i >= 0);
          if (i < 0) return;
          if (label.dataset.i !== String(i)) {
            label.dataset.i = i;
            const n = ties.filter(t => t[0] === i || t[1] === i).length;
            label.innerHTML = `${nameOf(i)}<small>${n === 1 ? '1 related project' : n + ' related projects'}</small>`;
          }
          label.style.transform = `translate(${host.offsetLeft - host.offsetWidth / 2 + x}px, ${host.offsetTop + y}px) translate(-50%, -190%)`;
        }
      });
    } catch { /* the still image stays */ }
  };
  document.head.append(s);
}

/* ---- The cord. The path is measured from the tiles, then drawn as the page is read. */
function smooth(p) {
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x, y] = p[i], h = (y - y0) * 0.55;
    d += Math.abs(x - x0) < 2 ? `L${x} ${y}` : `C${x0} ${y0 + h} ${x} ${y - h} ${x} ${y}`;
  }
  return d;
}
const cords = [];
function layCord(svg, build, tip) {
  const path = $('path', svg), c = { trigger: null };
  c.lay = () => {
    path.setAttribute('d', build(svg.getBoundingClientRect()));
    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len} ${len}`;
    if (reduce) { path.style.strokeDashoffset = 0; return; }
    const steps = 240, ys = [];
    let top = 0;
    for (let i = 0; i <= steps; i++) ys.push(top = Math.max(top, path.getPointAtLength(len * i / steps).y));
    c.draw = () => {
      const y = innerHeight * tip - svg.getBoundingClientRect().top;
      let i = ys.findIndex(v => v >= y);
      if (i < 0) i = steps;
      const prev = i ? ys[i - 1] : 0, f = i && ys[i] > prev ? (y - prev) / (ys[i] - prev) : 0;
      const at = Math.max(0, Math.min(1, (i - 1 + Math.min(1, f)) / steps));
      if (c.at === undefined) c.at = at;
      gsap.to(c, { at, duration: 0.5, ease: 'power3.out', overwrite: true, onUpdate: () => { path.style.strokeDashoffset = len * (1 - c.at); } });
      if (at >= 1) c.done?.();
    };
    path.style.strokeDashoffset = len * (1 - (c.at || 0));
    c.draw();
  };
  cords.push(c);
  return c;
}
function relay() { cords.forEach(c => c.lay()); ScrollTrigger.refresh(); }

const trailCord = $('[data-cord=trail]');
if (trailCord) layCord(trailCord, r => {
  const host = $('#print').getBoundingClientRect(), list = $('.stops:not([hidden])');
  const spots = $$('.stop-tile svg', list).map(t => { const b = t.getBoundingClientRect(); return [b.left + b.width / 2 - r.left, b.top + b.height / 2 - r.top]; });
  const hero = $('.hero').getBoundingClientRect(), x = spots[0][0], head = $('.trail-head').getBoundingClientRect();
  const sx = host.left + host.width * 0.56 - r.left, sy = host.top + host.height * 0.7 - r.top, out = hero.bottom - r.top;
  const far = Math.min(r.width * 0.72, sx + r.width * 0.2), turn = out + (head.top - hero.bottom) * 0.52;
  const start = wide.matches
    ? `M${sx} ${sy}C${sx} ${out - 60} ${far} ${out - 120} ${far} ${out + 10}S${x + (far - x) * 0.4} ${turn} ${x + (far - x) * 0.24} ${turn + 14}S${x} ${turn + 60} ${x} ${head.top - r.top + 90}`
    : `M${sx} ${sy}C${sx} ${sy + 200} ${r.width - 24} ${sy + 160} ${r.width - 24} ${sy + 330}L${r.width - 24} ${out - 60}C${r.width - 24} ${out + 50} ${x} ${out - 10} ${x} ${head.top - r.top + 70}`;
  return `${start}L${x} ${r.height + 60}`;
}, 0.66);

const contactCord = $('[data-cord=contact]');
if (contactCord) {
  const mail = $('.contact-email');
  layCord(contactCord, r => {
    const b = mail.getBoundingClientRect(), w = parseFloat(getComputedStyle(mail).borderRadius) || 12;
    const L = b.left - r.left, T = b.top - r.top, R = b.right - r.left, B = b.bottom - r.top;
    const ex = Math.min(r.width - 30, Math.max(R - 60, r.width * 0.86));
    contactCord.style.setProperty('--cw', `${Math.max(7, Math.min(14, r.width * 0.0085))}px`);
    return `M${ex} -40L${ex} ${T - 90}C${ex} ${T - 10} ${R - 80} ${T} ${R - 130} ${T}L${L + w} ${T}Q${L} ${T} ${L} ${T + w}L${L} ${B - w}Q${L} ${B} ${L + w} ${B}L${R - w} ${B}Q${R} ${B} ${R} ${B - w}L${R} ${T + w}Q${R} ${T} ${R - w} ${T}L${R - 130} ${T}`;
  }, 0.86);
}
addEventListener('scroll', () => cords.forEach(c => c.draw?.()), { passive: true });

/* ---- "What are you hiring for?" matches plain words against each project's own stack and keywords. */
const WORDS = {
  frontend: ['react', 'next.js', 'typescript', 'tailwind', 'javascript'], 'front-end': ['react', 'next.js', 'typescript', 'tailwind', 'javascript'],
  backend: ['fastapi', 'spring boot', 'asp.net', 'node.js', 'postgresql', 'sql server', 'prisma'], 'back-end': ['fastapi', 'spring boot', 'asp.net', 'node.js', 'postgresql', 'sql server', 'prisma'],
  fullstack: ['next.js', 'react', 'fastapi', 'postgresql', 'prisma', 'spring boot'], 'full-stack': ['next.js', 'react', 'fastapi', 'postgresql', 'prisma', 'spring boot'], full: ['next.js', 'react', 'fastapi', 'postgresql', 'prisma', 'spring boot'],
  soc: ['soc', 'siem', 'detection', 'incident response'], security: ['soc', 'siem', 'detection', 'vulnerability', 'network monitoring'], cybersecurity: ['soc', 'siem', 'detection', 'vulnerability', 'network monitoring'], cyber: ['soc', 'siem', 'detection', 'vulnerability'],
  detection: ['detection', 'siem', 'suricata', 'kql'], threat: ['siem', 'soc', 'detection', 'osint', 'deception'], incident: ['incident response', 'soc', 'siem'], forensics: ['forensics', 'incident response'], forensic: ['forensics', 'incident response'],
  pentest: ['nmap', 'nessus', 'vulnerability', 'reconnaissance'], pentester: ['nmap', 'nessus', 'vulnerability', 'reconnaissance'], penetration: ['nmap', 'nessus', 'vulnerability', 'reconnaissance'],
  ai: ['machine learning', 'llm', 'gpt', 'computer vision', 'opencv', 'retrieval'], ml: ['machine learning', 'scikit-learn', 'computer vision'], machine: ['machine learning', 'scikit-learn', 'computer vision'], llm: ['llm', 'gpt', 'retrieval'],
  mobile: ['android', 'kotlin', 'jetpack compose'], android: ['android', 'kotlin', 'jetpack compose'], automation: ['automation', 'n8n', 'tines'], '.net': ['asp.net', 'c#', 'dotnet'], dotnet: ['asp.net', 'c#', 'dotnet'],
  cloud: ['aws', 'azure', 'microsoft sentinel', 'cloud'], database: ['postgresql', 'sql server', 'prisma', 'sqlite'], web: ['react', 'next.js', 'javascript', 'web security']
};
const SKIP = new Set('a an and the for of to in with developer developers engineer engineering analyst intern internship junior senior role job someone who can software work lead stack end specialist hiring i we need tester learning'.split(' '));
const SECURITY = /\b(soc|siem|cyber|security|detection|threat|incident|forensic|forensics|pentest\w*|penetration|phishing|malware|osint|nmap|nessus|suricata)\b/i;
const featured = $('#featured'), matches = $('#matches'), title = $('#trail-title'), note = $('#trail-note'), reset = $('#trail-reset');
const defaults = title && [title.textContent, note.textContent];
const escape = s => { const d = document.createElement('i'); d.textContent = s; return d.innerHTML; };

function find(query) {
  const words = query.toLowerCase().split(/[\s,/]+/).filter(w => w && !SKIP.has(w));
  const wants = [...new Set(words.flatMap(w => WORDS[w] || [w]))];
  return tiles.map((t, i) => {
    const text = `${nameOf(i)} ${t.dataset.stack} ${t.dataset.kw}`.toLowerCase();
    const hit = wants.filter(w => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&')}([^a-z]|$)`).test(text));
    const lead = [0, 7, 2, 22, 24, 4].indexOf(i);
    return { i, t, hit, score: hit.length ? hit.length + (lead >= 0 ? 0.7 : 0) - (/learning exercise/i.test(t.dataset.kind) ? 0.2 : 0) : 0 };
  }).filter(m => m.score).sort((a, b) => b.score - a.score).slice(0, 5);
}
const PRETTY = { 'c#': 'C#', siem: 'SIEM', soc: 'SOC', llm: 'language models', gpt: 'GPT', css: 'CSS', aws: 'AWS', osint: 'OSINT', opencv: 'OpenCV', fastapi: 'FastAPI', postgresql: 'PostgreSQL', typescript: 'TypeScript', javascript: 'JavaScript', kql: 'KQL', 'next.js': 'Next.js', 'node.js': 'Node.js', 'asp.net': 'ASP.NET', n8n: 'n8n', android: 'Android', react: 'React', kotlin: 'Kotlin', python: 'Python', java: 'Java', prisma: 'Prisma', tines: 'Tines', azure: 'Azure', suricata: 'Suricata', nmap: 'Nmap', nessus: 'Nessus', 'spring boot': 'Spring Boot', 'sql server': 'SQL Server', 'jetpack compose': 'Jetpack Compose', tailwind: 'Tailwind CSS', 'microsoft sentinel': 'Microsoft Sentinel', sqlite: 'SQLite' };
function follow(query) {
  const role = query.trim();
  if (!role) return showFeatured();
  const found = find(role);
  if (!found.length) {
    showFeatured();
    title.textContent = 'Follow the evidence';
    note.textContent = `Nothing here matches “${role}” directly, so this is the featured work. Try a skill, such as React, Python or SIEM.`;
    reset.hidden = true;
  } else {
    const security = SECURITY.test(role);
    title.textContent = found.length === 1 ? 'One project to open' : `${['', '', 'Two', 'Three', 'Four', 'Five'][found.length]} projects to open`;
    note.innerHTML = `Closest matches for “${escape(role)}”, from each project’s real stack. The <a href="resumes/Ali-Rayyan-${security ? 'Cybersecurity' : 'Software-Engineering'}-Resume.pdf" download>${security ? 'cybersecurity' : 'software engineering'} resume</a> fits this best.`;
    matches.innerHTML = found.map(m => `<article class="stop match"><div class="stop-tile">${$('svg', m.t).outerHTML}</div><div class="stop-copy"><h3>${escape(nameOf(m.i))}</h3><p class="project-kind">${escape(m.t.dataset.kind)}</p></div><div class="stop-side"><p>${escape(m.t.dataset.desc)}</p><p class="match-why">Matches on ${escape(m.hit.map(h => PRETTY[h] || h).join(', '))}</p><div class="case-links"><a class="inline-link" href="${m.t.href}" target="_blank" rel="noopener noreferrer">Open the source</a></div></div></article>`).join('');
    featured.hidden = true; matches.hidden = false; reset.hidden = false;
    print?.choose(found.map(m => m.i));
  }
  relay();
  title.focus({ preventScroll: true });
  setTimeout(() => title.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), found.length && !reduce && print && innerWidth > 1000 ? 900 : 0);
}
function showFeatured() {
  featured.hidden = false; matches.hidden = true; reset.hidden = true; matches.innerHTML = '';
  [title.textContent, note.textContent] = defaults;
  print?.choose([]);
  relay();
}
$('#picker')?.addEventListener('submit', e => { e.preventDefault(); follow($('#role').value || $('#role').placeholder); });
$$('#picker [data-role]').forEach(b => b.addEventListener('click', () => { $('#role').value = b.dataset.role; follow(b.dataset.role); }));
reset?.addEventListener('click', () => { $('#role').value = ''; showFeatured(); title.focus({ preventScroll: true }); });

/* ---- The board: lines appear only between projects that share something, and the bar says what. */
function boardTies() {
  const board = $('#board');
  if (!board) return;
  const svg = $('.ties', board), text = $('#tie-text'), icons = $('#tie-icons'), pause = $('#tie-pause');
  let paused = reduce, held = false, seen = false, timer = 0, turn = -1;
  const centre = (i, r) => { const b = tiles[i].getBoundingClientRect(); return [b.left + b.width / 2 - r.left, b.top + b.height / 2 - r.top]; };
  function show(i, only) {
    const mine = ties.filter(t => t[0] === i || t[1] === i), main = only || mine[0], r = svg.getBoundingClientRect();
    tiles.forEach(t => t.classList.remove('is-on', 'is-from'));
    board.classList.add('is-tying'); tiles[i].classList.add('is-on', 'is-from');
    svg.innerHTML = '';
    mine.forEach(t => {
      const j = t[0] === i ? t[1] : t[0], [x, y] = centre(i, r), [u, v] = centre(j, r), lead = t === main;
      tiles[j].classList.add('is-on');
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), bow = Math.max(tiles[i].offsetWidth * 1.75, Math.min(150, Math.hypot(u - x, v - y) * 0.24));
      p.setAttribute('d', `M${x} ${y}Q${(x + u) / 2} ${(y + v) / 2 + bow} ${u} ${v}`);
      p.setAttribute('stroke-width', lead ? 7 : 2);
      svg.append(p);
      if (!reduce) { const l = p.getTotalLength(); gsap.fromTo(p, { strokeDasharray: l, strokeDashoffset: l }, { strokeDashoffset: 0, duration: lead ? 0.7 : 0.9, ease: 'expo.out' }); }
    });
    const other = main[0] === i ? main[1] : main[0], more = mine.length - 1;
    icons.innerHTML = $('svg', tiles[i]).outerHTML + $('svg', tiles[other]).outerHTML;
    text.innerHTML = `<strong>${escape(nameOf(i))} + ${escape(nameOf(other))}</strong><span>${main[2]}${more ? `, plus ${more} more ${more === 1 ? 'tie' : 'ties'}` : ''}</span>`;
  }
  const next = () => { if (paused || held || !seen || document.hidden) return; const t = ties[++turn % ties.length]; show(t[0], t); };
  const run = () => { clearInterval(timer); if (seen && !paused) { next(); timer = setInterval(next, 3200); } };
  const sync = () => { pause.classList.toggle('is-paused', paused); pause.setAttribute('aria-label', paused ? 'Play the connections' : 'Pause the connections'); };
  tiles.forEach((t, i) => {
    t.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { held = true; show(i); } });
    t.addEventListener('pointerleave', () => { held = false; });
    t.addEventListener('focus', () => { held = true; show(i); }); t.addEventListener('blur', () => { held = false; });
  });
  pause.addEventListener('click', () => { paused = !paused; sync(); run(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.25 }).observe(board);
  addEventListener('resize', () => { svg.innerHTML = ''; });
  sync();
}

/* A round lens that follows the pointer and shows what lies behind a picture:
   the 2D plan of a 3D house, or the alert behind a dashboard. */
function pictureLens(lens) {
  const area = $('.lens-area', lens), now = { x: 0, y: 0, r: 0 };
  let open = false, hint = null;
  const alert = lens.classList.contains('lens-alert');
  /* Outline of the house in the picture. Off it there is no plan to show, so the lens closes. */
  const HOUSE = [[0.09, 0.43], [0.15, 0.63], [0.39, 0.87], [0.93, 0.26], [0.9, 0.15], [0.63, 0.06]];
  const covers = (x, y) => {
    if (alert) return true;
    const u = x / area.clientWidth, v = y / area.clientHeight;
    return HOUSE.reduce((hit, [a, b], i) => { const [c, d] = HOUSE[(i + 5) % 6]; return (b > v) !== (d > v) && u < (c - a) * (v - b) / (d - b) + a ? !hit : hit; }, false);
  };
  /* Sentences need a wider lens than rooms do. */
  const size = () => alert ? Math.max(64, Math.min(150, area.clientWidth * 0.2)) : Math.max(46, Math.min(120, area.clientWidth * 0.16));
  const [fromX, fromY, toX, toY] = alert ? [0.2, 0.3, 0.62, 0.3] : [0.64, 0.25, 0.34, 0.52];
  const paint = () => { for (const k of ['x', 'y', 'r']) area.style.setProperty(`--${k}`, `${now[k].toFixed(1)}px`); };
  const go = (to, duration) => gsap.to(now, { ...to, duration: reduce ? 0 : duration, ease: 'power3.out', overwrite: 'auto', onUpdate: paint, onComplete: paint });
  const stopHint = () => { if (hint) { hint.kill(); hint = null; } };
  function at(x, y) {
    stopHint();
    if (!open && now.r < 2) { now.x = x; now.y = y; }
    open = true;
    go({ x, y }, 0.28); go({ r: covers(x, y) ? size() : 0 }, 0.45);
  }
  const shut = () => { stopHint(); open = false; go({ r: 0 }, 0.35); };
  const from = e => { const b = area.getBoundingClientRect(); at(e.clientX - b.left, e.clientY - b.top); };
  lens.classList.add('is-ready');
  area.addEventListener('pointerenter', from);
  area.addEventListener('pointermove', from);
  area.addEventListener('pointerdown', from);
  area.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') shut(); });
  document.addEventListener('pointerdown', e => { if (open && !area.contains(e.target)) shut(); });
  lens.addEventListener('focus', () => { if (lens.matches(':focus-visible')) at(area.clientWidth * 0.5, area.clientHeight * 0.5); });
  lens.addEventListener('blur', shut);
  lens.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Escape') shut();
    if (!step) return;
    e.preventDefault();
    const w = area.clientWidth, h = area.clientHeight, aim = lens.aim && open ? lens.aim : [now.x, now.y];
    lens.aim = [Math.max(0, Math.min(w, aim[0] + step[0] * w * 0.07)), Math.max(0, Math.min(h, aim[1] + step[1] * w * 0.07))];
    at(...lens.aim);
  });
  addEventListener('resize', () => { if (open || now.r) shut(); });
  /* Once, when first seen, the lens crosses the picture by itself so people know it is there. */
  if (!reduce) ScrollTrigger.create({ trigger: lens, start: 'center 72%', once: true, onEnter: () => {
    if (open) return;
    const w = area.clientWidth, h = area.clientHeight;
    now.x = w * fromX; now.y = h * fromY;
    hint = gsap.timeline({ onUpdate: paint, onComplete: () => { hint = null; } })
      .to(now, { r: size(), duration: 0.6, ease: 'expo.out' }, 0.3)
      .to(now, { x: w * toX, y: h * toY, duration: 1.7, ease: 'power2.inOut' }, 0.7)
      .to(now, { r: 0, duration: 0.45, ease: 'power3.in' }, 2.6);
  } });
}

/* A company name widens while it is the one being read. */
$$('.experience-item').forEach(item => {
  if (reduce) item.classList.add('is-current');
  else ScrollTrigger.create({ trigger: item, start: 'top 62%', end: 'bottom 62%', toggleClass: { targets: item, className: 'is-current' } });
});

/* The evidence wall turns a little with the page, and freely with the hand. */
function wall() {
  const el = $('.wall');
  if (!el) return;
  const track = el.firstElementChild, LIMIT = 22, caption = $('.wall-caption'), idle = caption.textContent;
  const s = { drag: 0, scroll: 0 }, now = { v: 0 }, clamp = v => Math.max(-LIMIT, Math.min(LIMIT, v));
  const go = () => gsap.to(now, { v: clamp(s.drag + s.scroll), duration: reduce ? 0 : 0.9, ease: 'power3.out', overwrite: true, onUpdate: () => track.style.setProperty('--rot', now.v.toFixed(3)) });
  if (!reduce) ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'bottom top', onUpdate: t => { s.scroll = 7 - t.progress * 14; if (wide.matches) go(); } });
  let start = null, moved = false;
  el.addEventListener('pointerdown', e => { if (e.button || !wide.matches) return; start = { x: e.clientX, d: s.drag }; moved = false; });
  addEventListener('pointermove', e => {
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 6) { moved = true; el.classList.add('is-dragging'); }
    if (moved) { s.drag = Math.max(-LIMIT - 7, Math.min(LIMIT + 7, start.d - dx / innerWidth * 52)); go(); }
  });
  const end = () => { start = null; el.classList.remove('is-dragging'); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  el.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
  const say = a => { const c = $('.wall-cap', a); caption.textContent = `${c.firstChild.textContent}, ${$('small', c).textContent.toLowerCase()}`; };
  $$('a', track).forEach(a => {
    a.addEventListener('pointerenter', () => say(a));
    a.addEventListener('focus', () => { say(a); if (a.matches(':focus-visible')) { s.drag = (Number(a.parentElement.style.getPropertyValue('--c')) - 2.5) * 12 - s.scroll; go(); } });
  });
  el.addEventListener('pointerleave', () => { caption.textContent = idle; });
}

/* Project rows re-enter in order after a filter. */
function rows() {
  const list = $$('.project-row');
  if (reduce || !list.length) return;
  const mo = new MutationObserver(ms => {
    const shown = [...new Set(ms.map(m => m.target))].filter(r => !r.hidden).slice(0, 12);
    if (shown.length) gsap.fromTo(shown, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out', stagger: 0.03, clearProps: 'all' });
  });
  list.forEach(r => mo.observe(r, { attributes: true, attributeFilter: ['hidden'] }));
}

$$('.lens').forEach(pictureLens); boardTies(); wall(); rows(); relay();
document.fonts?.ready.then(relay);
addEventListener('load', relay);
let wait = 0, width = innerWidth;
new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(relay, 160); }).observe(document.body);
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; cords.forEach(c => c.lay()); } });
if (window.requestIdleCallback) requestIdleCallback(loadPrint, { timeout: 1200 }); else setTimeout(loadPrint, 300);
