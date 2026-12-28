// 照片上的光。每張照片兩層：night 是關燈的房間（含人的剪影），lit 只有被照亮的牆，人的位置是透明的。
// 燈和字都是在 lit 上挖出形狀，再疊回 night，所以光永遠落在人的後面。
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = src => { const i = new Image(); i.src = src; return i; };
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// 上升快、下降慢，像燈絲
const ember = (v, to, dt, up = .03, down = .18) => mix(v, to, 1 - Math.exp(-dt / (to > v ? up : down)));

function room(canvas, name, focus, frame) {
  const night = load(`img/${name}-night.jpg`), lit = load(`img/${name}-lit.webp`);
  const g = canvas.getContext('2d'), off = document.createElement('canvas'), o = off.getContext('2d');
  let w = 0, h = 0, dpr = 1, fit = { x: 0, y: 0, w: 1, h: 1 }, seen = false, ready = false, raf = 0, last = 0;
  function size() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = canvas.width = off.width = Math.max(1, Math.round(r.width * dpr));
    h = canvas.height = off.height = Math.max(1, Math.round(r.height * dpr));
    const s = Math.max(w / night.naturalWidth, h / night.naturalHeight), [fx, fy] = focus();
    fit = { w: night.naturalWidth * s, h: night.naturalHeight * s };
    fit.x = (w - fit.w) * fx; fit.y = (h - fit.h) * fy;
  }
  const reveal = () => { o.globalCompositeOperation = 'source-in'; o.drawImage(lit, fit.x, fit.y, fit.w, fit.h); };
  const clear = () => { o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, w, h); };
  function draw(t) {
    raf = 0;
    const dt = Math.min(.1, (t - last) / 1000 || .016); last = t;
    const { lights, moving, type } = frame(dt, t / 1000);
    g.globalCompositeOperation = 'source-over'; g.drawImage(night, fit.x, fit.y, fit.w, fit.h);
    clear(); o.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (l.k <= .004) continue;
      const x = fit.x + l.x * fit.w, y = fit.y + l.y * fit.h, r = l.r * fit.w, c = o.createRadialGradient(x, y, 0, x, y, r);
      for (const [p, v] of [[0, 1], [.2, .9], [.4, .65], [.6, .35], [.8, .1], [1, 0]]) c.addColorStop(p, `rgba(255,255,255,${Math.min(1, l.k) * v})`);
      o.fillStyle = c; o.fillRect(x - r, y - r, r * 2, r * 2);
    }
    reveal(); g.drawImage(off, 0, 0);
    if (type) { // 投影的字：比燈更亮，疊兩次；加一點白，像投影機而不是霓虹
      clear(); type(o, dpr); reveal();
      o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(255,250,246,.3)'; o.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter'; g.drawImage(off, 0, 0); g.globalAlpha = .7; g.drawImage(off, 0, 0); g.globalAlpha = 1;
    }
    if (moving && seen) wake();
  }
  function wake() { if (!raf && ready && seen) raf = requestAnimationFrame(draw); }
  Promise.all([night.decode(), lit.decode()]).then(() => { ready = true; size(); canvas.parentElement.classList.add('ready'); wake(); }).catch(() => canvas.remove());
  new ResizeObserver(() => { if (ready) { size(); wake(); } }).observe(canvas);
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; wake(); }).observe(canvas);
  return {
    wake,
    // 畫面座標換成照片上的 0 到 1
    toPhoto(x, y) { const r = canvas.getBoundingClientRect(); return [((x - r.left) * dpr - fit.x) / fit.w, ((y - r.top) * dpr - fit.y) / fit.h]; },
    toScreen: (x, y) => [(fit.x + x * fit.w) / dpr, (fit.y + y * fit.h) / dpr],
    px: v => v * dpr / fit.w,
  };
}

// 跟著游標的燈；沒有人碰的時候自己慢慢晃
function lamp(area, view, rest, sway) {
  const at = rest(), aim = { ...at }; let held = false;
  area.addEventListener('pointermove', e => { [aim.x, aim.y] = view().toPhoto(e.clientX, e.clientY); held = true; view().wake(); });
  area.addEventListener('pointerleave', () => { held = false; view().wake(); });
  return (dt, t) => {
    if (!held) { const c = rest(); aim.x = c.x + (still ? 0 : Math.sin(t * .23) * sway); aim.y = c.y + (still ? 0 : Math.sin(t * .31) * sway * .45); }
    const e = still ? 1 : 1 - Math.exp(-dt / .14);
    at.x = mix(at.x, aim.x, e); at.y = mix(at.y, aim.y, e);
    return at;
  };
}
const narrow = () => innerWidth <= 900;

// 正在播放的歌現在多大聲，0 到 1
const loudness = () => { const l = current && !audio.paused && levels[current]; return l ? (parseInt(l[0][Math.floor(audio.currentTime * 20)] || '0', 36) * .6 + parseInt(l[1][Math.floor(audio.currentTime * 20)] || '0', 36) * .4) / 35 : 0; };

// 一般照片：同樣兩層，滑到哪亮到哪；有歌在播，燈就跟著歌
for (const box of document.querySelectorAll('.lit')) {
  const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); box.append(c);
  let v = 0;
  const view = room(c, box.dataset.name, () => [narrow() ? +box.dataset.fx : .5, .35], (dt, t) => { v = ember(v, still ? 0 : loudness(), dt); return { moving: !still, lights: [{ ...at(dt, t), r: (narrow() ? .72 : .5) + v * .22, k: .92 + v * .08 }] }; });
  const at = lamp(box, () => view, () => ({ x: +box.dataset.x, y: +box.dataset.y }), .1);
}
