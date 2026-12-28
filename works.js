// 作品：一台播放器。左右撥封面換作品；下面的波形就是歌單，點一段就播，在播的那段可以拖。
// 要加作品：這裡加一筆，再到 index.html 的 #covers 加一張 data-work 相同的封面。
const works = {
  pihu: { hot: '#e58a72', roles: ['編曲', '錄音', '混音', '母帶'], songs: ['yaku', 'truku-flow', 'hsu', 'biyaw'], spotify: 'https://open.spotify.com/album/3s6Dxe6uQYvK0JkMdq9WC4' },
  mory: { hot: '#f2f5f6', roles: ['製作', '錄音'], songs: ['women', 'haoxiang', 'dream', 'freestyle', 'kawaii'], spotify: 'https://open.spotify.com/artist/1sYcZGPNDQkv5MGJy8Qc5O' },
  score: { hot: '#f47a5a', roles: ['配樂'], songs: ['score-2', 'score-3', 'score-4'], reels: ['DG0X1CYS0nc', 'DHxfntKxY0p', 'DIqYzbmyaeo'] },
  own: { hot: '#6fd0ee', roles: ['作曲', '編曲', '錄音', '混音', '母帶'], songs: ['life-path', 'pianist', 'fsharp', 'nishuo'], spotify: 'https://open.spotify.com/album/50Taa5tjDoWxD5IDlzRhvW' },
};
{
  const sec = $('#work'), strip = $('#covers'), wave = $('#wave'), canvas = wave.querySelector('canvas'), g = canvas.getContext('2d');
  const covers = [...strip.children], n = covers.length, mod = i => ((i % n) + n) % n;
  const list = covers.map(el => ({ el, id: el.dataset.work, ...works[el.dataset.work], pick: 0, front: el.querySelector('.front'), back: el.querySelector('.back'), pics: [...el.querySelectorAll('.front img')] }));
  // 每張封面打在牆上的顏色
  for (const w of list) { w.wash = document.createElement('i'); w.wash.className = 'wash'; w.wash.style.backgroundImage = `url(img/${w.id}-glow.webp)`; sec.prepend(w.wash); w.back.inert = true; w.pics[0].classList.add('on'); }

  let pos = 0, goal = 0, at = -1, clips = [], seen = false, raf = 0, last = 0, lv = 0, rise = 1, drag = null, dragged = false, settle = 0, hover = null;
  const work = () => list[at], song = () => work().songs[work().pick];
  const playing = () => !!current && !audio.paused;

  // ---------- 換作品、換歌 ----------
  function show(i) {
    if (i === at) return;
    if (at >= 0) turn(false);
    at = i; const w = work();
    sec.style.setProperty('--hot', w.hot);
    list.forEach((x, k) => { x.wash.classList.toggle('on', k === i); x.el.classList.toggle('on', k === i); });
    $('#roles').replaceChildren(...w.roles.map(r => Object.assign(document.createElement('li'), { textContent: r })));
    clips.forEach(c => c.el.remove());
    clips = w.songs.map((id, k) => {
      const el = document.createElement('button'); el.className = 'clip'; el.setAttribute('aria-label', '播放 ' + tracks[id][0]);
      el.append(Object.assign(document.createElement('span'), { textContent: tracks[id][0] })); wave.append(el);
      const c = { id, el, k, x: null, w: 0 }; wire(c); return c;
    });
    rise = still ? 1 : 0; label(); wake();
  }
  function label() {
    const w = work(), id = song();
    $('#song b').textContent = tracks[id][0]; $('#song span').textContent = tracks[id][1];
    $('#spotify').hidden = !w.spotify; if (w.spotify) $('#spotify').href = w.spotify;
    $('#reel').hidden = !w.reels; if (w.reels) $('#reel').href = `https://www.instagram.com/reel/${w.reels[w.pick]}/`;
    w.pics.forEach((p, k) => p.classList.toggle('on', w.pics.length === 1 || k === w.pick));
    clips.forEach(c => c.el.classList.toggle('on', c.k === w.pick));
    state(); wake();
  }
  function state() {
    const on = playing() && current === song();
    $('#go').classList.toggle('on', on); $('#go').setAttribute('aria-label', on ? '暫停' : '播放');
    clips.forEach(c => c.el.setAttribute('aria-pressed', on && c.id === current));
    wake();
  }
  // 撥到定位：如果正在播，就接著播新的那張
  function land() { if (playing() && !work().songs.includes(current)) play(song()); }
  function go(d) { goal = Math.round(goal) + d; show(mod(goal)); clearTimeout(settle); settle = setTimeout(land, 320); wake(); }
  function turn(on) { const w = work(); w.el.classList.toggle('turned', on); w.back.inert = !on; w.front.inert = on; $('#info').setAttribute('aria-expanded', on); }

  $('#go').addEventListener('click', () => playing() && current === song() ? audio.pause() : play(song()));
  $('#info').addEventListener('click', () => turn(!work().el.classList.contains('turned')));
  for (const e of ['play', 'pause', 'ended']) audio.addEventListener(e, state);
  audio.addEventListener('play', () => {   // 從別的地方按播放（封面、底部列），這裡也跟著換
    const i = list.findIndex(w => w.songs.includes(current)); if (i < 0) return;
    list[i].pick = list[i].songs.indexOf(current);
    if (i !== at) { let d = i - mod(goal); if (d > n / 2) d -= n; if (d < -n / 2) d += n; goal = Math.round(goal) + d; show(i); }
    label();
  });
  audio.addEventListener('ended', () => {
    const w = list.find(x => x.songs.includes(current)), k = w ? w.songs.indexOf(current) + 1 : 0;
    if (w && k < w.songs.length) play(w.songs[k]);
  });

  // ---------- 封面：拖、滑、點、方向鍵 ----------
  let step = 1;
  strip.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.back')) return; drag = { x: e.clientX, from: pos, v: 0, px: e.clientX, t: e.timeStamp }; dragged = false; });
  strip.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x;
    if (!dragged && Math.abs(dx) < 7) return;
    if (!dragged) { dragged = true; strip.setPointerCapture(e.pointerId); strip.classList.add('drag'); }
    drag.v = mix(drag.v, (e.clientX - drag.px) / Math.max(1, e.timeStamp - drag.t), .5); drag.px = e.clientX; drag.t = e.timeStamp;
    pos = drag.from - dx / step; show(mod(Math.round(pos))); wake();
  });
  for (const t of ['pointerup', 'pointercancel']) strip.addEventListener(t, () => {
    if (!drag) return; const d = drag; drag = null; strip.classList.remove('drag');
    if (!dragged) return;
    goal = Math.round(pos - clamp(d.v * 220 / step, -.6, .6)); show(mod(goal)); clearTimeout(settle); settle = setTimeout(land, 250); wake();
    setTimeout(() => dragged = false, 0);
  });
  list.forEach((w, i) => w.front.addEventListener('click', () => {
    if (dragged) return;
    let d = i - mod(goal); if (d > n / 2) d -= n; if (d < -n / 2) d += n;
    d ? go(d) : $('#go').click();
  }));
  sec.addEventListener('keydown', e => { if (e.target.closest('#covers') && { ArrowLeft: 1, ArrowRight: 1 }[e.key]) { e.preventDefault(); go(e.key === 'ArrowLeft' ? -1 : 1); work().front.focus({ preventScroll: true }); } });
  let rest = 0;
  strip.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); if (e.timeStamp < rest || Math.abs(e.deltaX) < 12) return;
    rest = e.timeStamp + 420; go(e.deltaX > 0 ? 1 : -1);
  }, { passive: false });

  // ---------- 波形 ----------
  function wire(c) {
    const part = e => { const r = c.el.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); };
    let held = false, moved = false;
    c.el.addEventListener('pointerdown', e => { held = c.id === song(); moved = false; if (held) c.el.setPointerCapture(e.pointerId); });
    c.el.addEventListener('pointermove', e => { hover = c.id === song() && e.pointerType === 'mouse' ? part(e) : null; if (held && current === c.id && e.buttons) { moved = true; seek(part(e)); } wake(); });
    c.el.addEventListener('pointerleave', () => { hover = null; wake(); });
    c.el.addEventListener('click', e => {
      if (moved) return;
      const mine = c.id === song(); work().pick = c.k; label();
      if (!e.detail) return mine && playing() ? audio.pause() : play(c.id);
      play(c.id, mine ? part(e) : undefined);
    });
  }
  const bar = (id, a, b) => {   // 這一小段多大聲
    const l = levels[id], s = Math.floor(a * l[0].length), e = Math.max(s + 1, Math.floor(b * l[0].length)); let top = 0, sum = 0;
    for (let i = s; i < e; i++) { const v = Math.max(parseInt(l[0][i] || '0', 36), parseInt(l[1][i] || '0', 36), parseInt(l[2][i] || '0', 36) * .8) / 35; sum += v; if (v > top) top = v; }
    return (top + sum / (e - s)) / 2;
  };
  function draw(t, dt) {
    const d = Math.min(devicePixelRatio || 1, 2), W = wave.clientWidth, H = wave.clientHeight;
    if (canvas.width !== Math.round(W * d) || canvas.height !== Math.round(H * d)) { canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const small = W < 700, gap = small ? 8 : 20, k = clips.length, idle = small ? 44 : (W - gap * (k - 1)) / (k + .8), wide = W - (idle + gap) * (k - 1);
    const top = small ? 0 : 30, mid = top + (H - top) / 2, tall = (H - top) * .5, unit = small ? 4 : 5, e = still ? 1 : 1 - Math.exp(-dt / .1);
    const css = getComputedStyle(sec), hot = css.getPropertyValue('--hot').trim(), loud = loudness();
    let x = 0, moving = false;
    for (const c of clips) {
      const on = c.id === song(), w = on ? wide : idle;
      if (c.x === null) { c.x = x; c.w = w; }
      if (Math.abs(c.x - x) + Math.abs(c.w - w) > .4) moving = true; else { c.x = x; c.w = w; }
      c.x = mix(c.x, x, e); c.w = mix(c.w, w, e); x += w + gap;
      c.el.style.transform = `translateX(${c.x.toFixed(1)}px)`; c.el.style.width = c.w.toFixed(1) + 'px';
      const p = c.id === current && audio.duration ? audio.currentTime / audio.duration : 0, count = Math.max(1, Math.floor(c.w / unit));
      const over = c.el.matches(':hover');
      for (let i = 0; i < count; i++) {
        const f = i / count, a = bar(c.id, f, (i + 1) / count), born = clamp(rise * 1.9 - (c.x + i * unit) / W * .9), near = c.id === current && playing() ? Math.exp(-(((f - p) * c.w / 26) ** 2)) * loud * .5 : 0;
        const h = Math.max(1, tall * Math.min(1, a ** 2.1 * .96 + near) * born), done = f < p;
        g.fillStyle = done ? hot : '#eef3f4'; g.globalAlpha = done ? 1 : on ? .5 : over ? .5 : .2;
        g.fillRect(c.x + i * unit, mid - h, small ? 2 : 3, h * 2);
      }
      g.globalAlpha = 1;
      if (p) { g.fillStyle = '#eef3f4'; g.fillRect(c.x + p * c.w - 1, top, 2, H - top); }
      if (on && hover !== null) { g.globalAlpha = .6; g.fillStyle = '#eef3f4'; g.fillRect(c.x + hover * c.w - .5, top, 1, H - top); g.globalAlpha = 1; }
    }
    return moving;
  }

  // ---------- 每一格 ----------
  function frame(t) {
    raf = 0; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    const size = covers[0].offsetWidth; step = size * .93 + Math.max(18, innerWidth * .025);
    if (!drag || !dragged) pos = still || Math.abs(goal - pos) < .0008 ? goal : mix(pos, goal, 1 - Math.exp(-dt / .11));
    list.forEach((w, i) => {
      let d = ((i - pos + n / 2) % n + n) % n - n / 2; const a = Math.abs(d);
      w.el.style.transform = `translate(-50%,-50%) translateX(${(d * step).toFixed(1)}px) scale(${(1 - Math.min(1, a) * .14).toFixed(4)})`;
      w.el.style.opacity = (a < 1 ? mix(1, .32, a) : mix(.32, 0, clamp((a - 1) / .7))).toFixed(3);
      w.el.style.zIndex = a < .5 ? 2 : 1; w.el.style.visibility = a > 1.75 ? 'hidden' : ''; w.front.tabIndex = a < 1.5 ? 0 : -1;
    });
    rise = Math.min(1, rise + dt / .55);
    const moving = draw(t, dt);
    lv = ember(lv, playing() && work().songs.includes(current) ? .25 + loudness() * .75 : 0, dt, .04, .2); sec.style.setProperty('--lv', still ? (playing() ? .5 : 0) : lv.toFixed(3));
    if (seen && (moving || rise < 1 || pos !== goal || (drag && dragged) || playing() || lv > .004)) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) { if (!playing()) rise = still ? 1 : 0; wake(); } }, { threshold: .15 }).observe(sec);
  new IntersectionObserver(e => { atWork = e.at(-1).isIntersecting; bottomBar(); }, { threshold: .55 }).observe(sec);
  new ResizeObserver(() => { clips.forEach(c => c.x = null); wake(); }).observe(sec);
  audio.addEventListener('timeupdate', wake);
  show(0);
}
