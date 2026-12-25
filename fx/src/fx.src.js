import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 761px)');

/* The header turns solid once the page moves under it. */
const header = document.querySelector('.site-header');
const solid = () => header.classList.toggle('is-solid', scrollY > 24);
addEventListener('scroll', solid, { passive: true });
solid();

/* Amber boxes draw when the words they surround are read. */
function marks() {
  const all = document.querySelectorAll('.mark');
  if (reduce) return all.forEach(m => m.classList.add('is-drawn'));
  all.forEach(m => {
    if (m.closest('.hero')) return;
    m.classList.add('is-waiting');
    ScrollTrigger.create({ trigger: m, start: 'top 72%', once: true, onEnter: () => m.classList.add('is-drawn') });
  });
}

/* Opening: the portrait settles, and the name comes out from behind it. */
function hero() {
  const h = document.querySelector('.hero');
  if (!h) return;
  const mark = h.querySelector('.mark');
  const img = h.querySelector('.hero-figure img');
  const first = h.querySelector('.hero-first'), last = h.querySelector('.hero-last');
  if (reduce) return mark.classList.add('is-drawn');
  mark.classList.add('is-waiting');
  root.classList.remove('js-fx');
  const side = wide.matches;
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from(img, { yPercent: 7, opacity: 0, duration: 1.3 }, 0)
    .from(first, side ? { x: '0.95em', opacity: 0, duration: 1.5 } : { x: '0.6em', opacity: 0, duration: 1.3 }, 0.25)
    .from(last, side ? { x: '-1.25em', opacity: 0, duration: 1.5 } : { y: '0.5em', opacity: 0, duration: 1.3 }, 0.25)
    .from(h.querySelectorAll('.hero-copy > *'), { y: 22, opacity: 0, duration: 1, stagger: 0.08, clearProps: 'all' }, 0.65)
    .add(() => mark.classList.add('is-drawn'), 1.25);
  if (side) gsap.to('.hero-figure', { yPercent: -4, y: () => h.offsetHeight * 0.1, ease: 'none',
    scrollTrigger: { trigger: h, start: 'top top', end: 'bottom top', scrub: true } });
}

/* Screens open like a shutter from the edge they are attached to. */
function screens() {
  if (reduce) return;
  document.querySelectorAll('.case .case-image').forEach(el => {
    const right = el.closest('.case-secureops');
    gsap.fromTo(el, { clipPath: right ? 'inset(0% 0% 0% 38%)' : 'inset(0% 38% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 45%', scrub: 0.6 }, clearProps: 'clipPath' });
  });
  gsap.from('.phone', { y: 90, ease: 'none', scrollTrigger: { trigger: '.case-mobile', start: 'top bottom', end: 'center center', scrub: 0.6 } });
}

/* Company names widen while they are the one being read. */
function experience() {
  const items = [...document.querySelectorAll('.experience-item')];
  if (reduce) return items.forEach(i => i.classList.add('is-current'));
  items.forEach(item => ScrollTrigger.create({ trigger: item, start: 'top 62%', end: 'bottom 62%', toggleClass: { targets: item, className: 'is-current' } }));
}

/* The wall turns a little with the page, and freely with the hand. */
function wall() {
  const el = document.querySelector('.wall');
  if (!el) return;
  const track = el.firstElementChild, LIMIT = 22;
  const caption = document.querySelector('.wall-caption'), idle = caption.textContent;
  const s = { drag: 0, scroll: 0 }, now = { v: 0 };
  const clamp = v => Math.max(-LIMIT, Math.min(LIMIT, v));
  const paint = () => track.style.setProperty('--rot', now.v.toFixed(3));
  const go = () => gsap.to(now, { v: clamp(s.drag + s.scroll), duration: reduce ? 0 : 0.9, ease: 'power3.out', overwrite: true, onUpdate: paint });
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
  const say = a => {
    const cap = a.querySelector('.wall-cap');
    caption.textContent = `${cap.firstChild.textContent}, ${cap.querySelector('small').textContent.toLowerCase()}`;
  };
  track.querySelectorAll('a').forEach(a => {
    a.addEventListener('pointerenter', () => say(a));
    a.addEventListener('focus', () => { say(a); if (a.matches(':focus-visible')) { s.drag = (Number(a.parentElement.style.getPropertyValue('--c')) - 2.5) * 12 - s.scroll; go(); } });
  });
  el.addEventListener('pointerleave', () => { caption.textContent = idle; });
}

/* Project rows re-enter in order after a filter. */
function rows() {
  const list = [...document.querySelectorAll('.project-row')];
  if (reduce || !list.length) return;
  const mo = new MutationObserver(ms => {
    const shown = [...new Set(ms.map(m => m.target))].filter(r => !r.hidden).slice(0, 12);
    if (shown.length) gsap.fromTo(shown, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out', stagger: 0.03, clearProps: 'all' });
  });
  list.forEach(r => mo.observe(r, { attributes: true, attributeFilter: ['hidden'] }));
}

const face = document.fonts ? document.fonts.load('720 100px "Mona Sans"', 'AliRayn') : Promise.resolve();
Promise.race([face.catch(() => {}), new Promise(done => setTimeout(done, 1200))]).then(hero);
marks(); screens(); experience(); wall(); rows();
document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
addEventListener('load', () => ScrollTrigger.refresh());
