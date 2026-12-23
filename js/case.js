// Shared engine for case pages: renderer, scroll-driven camera, 3D tags, chapter rail.
// Each case module calls run(build); build returns { keys, update, anchors? }.
import * as THREE from 'three';

const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function run(build) {
  const root = document.documentElement;
  const reduce = root.classList.contains('reduce');
  const canvas = document.getElementById('scene');
  const chaps = [...document.querySelectorAll('.chap')];
  const railItems = [...document.querySelectorAll('.rail [data-chap]')];
  const tags = [...document.querySelectorAll('.tag[data-stage]')];

  initChapters(chaps, reduce);
  initShow(chaps, railItems, reduce);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    root.classList.add('no-webgl');
    trackRail();
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const accent = new THREE.Color(getComputedStyle(root).getPropertyValue('--accent').trim() || '#8ef0cf');
  scene.fog = new THREE.FogExp2(0x0d1626, 0.018);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);

  const api = build({ THREE, scene, camera, renderer, accent, reduce });
  const keys = api.keys.map(k => ({ pos: new THREE.Vector3(...k.pos), look: new THREE.Vector3(...k.look) }));

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => {
    mouse.tx = e.clientX / innerWidth - 0.5;
    mouse.ty = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    api.resize?.(w, h);
  }
  addEventListener('resize', resize);
  resize();

  // Stage float: 0 at the first chapter, n-1 at the last; integer = camera rests at that key.
  function stageFloat() {
    const mid = innerHeight * 0.5;
    let s = 0;
    for (let i = 0; i < chaps.length; i++) {
      const r = chaps[i].getBoundingClientRect();
      if (r.top <= mid) s = i + clamp((mid - r.top) / r.height, 0, 1);
    }
    return clamp(s - 0.5, 0, keys.length - 1);
  }

  const pos = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3();
  const start = performance.now();
  const introDur = reduce ? 0 : 2200;

  function frame(now) {
    const time = Math.max(0, now - start) / 1000;
    const s = stageFloat();
    const i = Math.min(Math.floor(s), keys.length - 2);
    const f = smooth(clamp(s - i, 0, 1));
    pos.lerpVectors(keys[i].pos, keys[i + 1].pos, f);
    look.lerpVectors(keys[i].look, keys[i + 1].look, f);

    // Intro: camera flies in from far and above.
    const intro = introDur ? smooth(clamp((now - start) / introDur, 0, 1)) : 1;
    if (intro < 1) {
      v.copy(pos).sub(look).multiplyScalar(2.4).add(look);
      v.y += 18;
      pos.lerpVectors(v, pos, intro);
    }

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    if (!reduce) { pos.x += mouse.x * 1.6; pos.y -= mouse.y * 1.0; }

    camera.position.copy(pos);
    camera.lookAt(look);
    api.update(reduce ? 0 : time, s, intro);
    renderer.render(scene, camera);
    placeTags(s);
    rail(s);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function placeTags(s) {
    if (!api.anchors) return;
    for (const el of tags) {
      const st = +el.dataset.stage;
      const a = api.anchors[st];
      if (!a) continue;
      const vis = clamp(1 - Math.abs(s - st) * 2.2, 0, 1);
      v.copy(typeof a === 'function' ? a() : a).project(camera);
      const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
      el.style.opacity = v.z < 1 ? vis : 0;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) translateY(-16px)`;
    }
  }

  function rail(s) {
    railItems.forEach((el, k) => {
      el.style.setProperty('--fill', clamp(s - k + 1, 0, 1));
      el.classList.toggle('on', Math.round(s) === k);
    });
  }

  function trackRail() {
    addEventListener('scroll', () => {
      const mid = innerHeight * 0.5;
      let s = 0;
      chaps.forEach((c, i) => { if (c.getBoundingClientRect().top <= mid) s = i; });
      railItems.forEach((el, k) => { el.style.setProperty('--fill', k <= s ? 1 : 0); el.classList.toggle('on', k === s); });
    }, { passive: true });
  }
}

// Show mode: like a presentation, the page scrolls itself chapter by chapter.
// Any wheel, touch or key press hands control back to the visitor.
function initShow(chaps, railItems, reduce) {
  const btns = [...document.querySelectorAll('[data-show]')];
  const end = document.querySelector('.case-end');
  let playing = false, timer = 0, raf = 0;

  const centerOf = el => el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2 - innerHeight / 2;
  const current = () => {
    const mid = scrollY + innerHeight / 2;
    let idx = 0;
    chaps.forEach((c, i) => { if (c.getBoundingClientRect().top + scrollY <= mid) idx = i; });
    return idx;
  };

  function glide(y, dur, done) {
    cancelAnimationFrame(raf);
    const from = scrollY, t0 = performance.now();
    if (reduce || dur === 0) { scrollTo({ top: y, behavior: 'instant' }); done && done(); return; }
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      scrollTo({ top: from + (y - from) * e, behavior: 'instant' });
      if (k < 1) raf = requestAnimationFrame(step); else done && done();
    };
    raf = requestAnimationFrame(step);
  }

  function setUI() {
    document.documentElement.classList.toggle('showing', playing);
    btns.forEach(b => {
      b.setAttribute('aria-pressed', playing);
      const label = b.querySelector('[data-label]') || b;
      label.textContent = playing ? 'Пауза' : (b.dataset.idle || 'Смотреть показ');
    });
  }

  function next() {
    if (!playing) return;
    const i = current() + 1;
    if (i >= chaps.length) {
      glide(end.getBoundingClientRect().top + scrollY - 40, 2000, stop);
      return;
    }
    glide(centerOf(chaps[i]), 2200, () => { timer = setTimeout(next, 3400); });
  }

  function play() {
    playing = true;
    setUI();
    if (end && end.getBoundingClientRect().top < innerHeight * 0.6) {
      glide(0, 1600, () => { timer = setTimeout(next, 1200); });
    } else next();
  }

  function stop() {
    playing = false;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    setUI();
  }

  btns.forEach(b => {
    b.dataset.idle = (b.querySelector('[data-label]') || b).textContent;
    b.addEventListener('click', () => (playing ? stop() : play()));
  });
  ['wheel', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, e => {
    if (!playing) return;
    if (ev === 'keydown' && (e.target.closest && e.target.closest('[data-show]'))) return;
    stop();
  }, { passive: true }));

  railItems.forEach(b => b.addEventListener('click', () => {
    stop();
    glide(centerOf(chaps[+b.dataset.chap]), 1200);
  }));
}

function initChapters(chaps, reduce) {
  const end = document.querySelector('.case-end');
  document.addEventListener('scroll', () => {
    document.documentElement.classList.toggle('scrolled', scrollY > 20);
    if (end) document.documentElement.classList.toggle('past-chapters', end.getBoundingClientRect().top < innerHeight * 0.55);
  }, { passive: true });

  if (reduce || !('IntersectionObserver' in window)) {
    chaps.forEach(c => c.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('in'); });
  }, { threshold: 0.3 });
  chaps.forEach(c => io.observe(c));
}

// Shared helpers for case scenes.
export function glowSprite(THREE, color, size = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  return s;
}

export function floorGrid(THREE, color, size = 120, y = 0) {
  const grid = new THREE.GridHelper(size, size / 2, color, color);
  grid.material.transparent = true;
  grid.material.opacity = 0.12;
  grid.position.y = y;
  return grid;
}

export const ease = { smooth, clamp, band: (s, a, b) => smooth(clamp((s - a) / (b - a), 0, 1)) };
