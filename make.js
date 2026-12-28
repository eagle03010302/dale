// 製作：往下捲，一首歌依序經過作曲、編曲、混音、母帶。每件樂器是一盞燈。
{
  const box = $('#make'), field = $('#field'), playBtn = $('#makeplay'), compare = $('#compare');
  const steps = [...box.querySelectorAll('.step')], tabs = [...box.querySelectorAll('.steps button')];
  const starts = [0, .16, .5, .8], enter = { piano: -1, bass: .19, drums: .25, guitar: .31, strings: .37, mallets: .43 };
  let step = -1, prog = 0;
  box.classList.add('js');

  let whole = 0;   // 發行版本：六盞燈合成一整面光
  const view = room(box.querySelector('canvas'), 'mix', () => narrow() ? [.5, .3] : [.5, .2], dt => {
    const mine = stems.owner === 'make' && stems.state === 'playing', f = field.getBoundingClientRect();
    let moving = mine;
    const lights = stems.parts.map(p => {
      const there = prog > enter[p.id], heard = !stems.solo || stems.solo === p;
      const to = !there ? 0 : stems.released ? 0 : mine ? Math.max(.05, stems.level(p)) : heard ? .5 : .06;
      p.v = still ? to : ember(p.v, to, dt, .05, .2);
      if (Math.abs(to - p.v) > .004) moving = true;
      p.el.style.setProperty('--s', (still ? 1 : .72 + p.v * .6).toFixed(3));
      const [x, y] = view.toPhoto(f.left + p.x * f.width, f.top + p.y * f.height);
      return { x, y, r: view.px(Math.max(f.width, 620) * (.2 + .12 * p.y)), k: p.v };
    });
    const all = !stems.released ? 0 : mine ? .35 + stems.level(stems.master) * .65 : .6;
    whole = still ? all : ember(whole, all, dt, .06, .2); if (Math.abs(all - whole) > .004) moving = true;
    const [x, y] = view.toPhoto(f.left + f.width * .66, f.top + f.height * .45);
    lights.push({ x, y, r: view.px(Math.max(f.width, 620) * .62), k: whole });
    return { moving, lights };
  });

  function place(p) {
    stems.place(p);
    p.el.style.left = p.x * 100 + '%'; p.el.style.top = p.y * 100 + '%';
    const side = Math.abs(p.side) < .05 ? '聲像置中' : `聲像${p.side < 0 ? '左' : '右'} ${Math.round(Math.abs(p.side) * 100)}%`;
    const depth = Math.abs(p.depth) < .05 ? '原曲音量' : p.depth > 0 ? '較近' : '較遠';
    p.el.setAttribute('aria-label', `${p.name}，${side}，${depth}。方向鍵移動，Enter 獨奏`);
    view.wake();
  }
  function paint() {
    const mine = stems.owner === 'make' && stems.state !== 'idle', free = prog >= starts[2] && prog < starts[3];
    box.classList.toggle('released', stems.released);
    for (const p of stems.parts) {
      p.el.classList.toggle('in', prog > enter[p.id]); p.el.classList.toggle('solo', stems.solo === p); p.el.classList.toggle('off', !!stems.solo && stems.solo !== p);
      p.el.disabled = !free; p.el.setAttribute('aria-pressed', stems.solo === p);
    }
    playBtn.classList.toggle('on', mine && stems.state === 'playing');
    playBtn.textContent = mine && stems.state === 'loading' ? '載入中' : stems.state === 'error' ? '無法載入，請再按一次' : mine ? '暫停' : '播放';
    for (const b of compare.querySelectorAll('button')) b.setAttribute('aria-pressed', (b.dataset.v === 'release') === stems.released);
    view.wake();
  }
  function follow() {   // 捲到哪，就有哪些樂器
    let changed = false;
    for (const p of stems.parts) { const on = prog > enter[p.id]; if (p.on !== on) { p.on = on; changed = true; } }
    if (prog < starts[3] && stems.released) { stems.released = false; changed = true; }
    if (prog < starts[2] && stems.solo) { stems.solo = null; changed = true; }
    if (changed) stems.sync();
  }
  function scroll() {
    const r = box.getBoundingClientRect(); if (r.bottom < -50 || r.top > innerHeight + 50) return;
    prog = clamp(-r.top / (r.height - innerHeight));
    const s = starts.findLastIndex(v => prog >= v);
    if (s !== step) { step = s; steps.forEach((e, i) => e.classList.toggle('now', i === s)); tabs.forEach((e, i) => e.setAttribute('aria-current', i === s ? 'step' : 'false')); box.dataset.step = s; }
    if (stems.owner === 'make') follow();
    paint();
  }
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll);
  tabs.forEach((b, i) => b.addEventListener('click', () => {
    const r = box.getBoundingClientRect(), to = [.02, .47, .62, .92][i];
    scrollTo({ top: scrollY + r.top + to * (r.height - innerHeight), behavior: still ? 'auto' : 'smooth' });
  }));
  playBtn.addEventListener('click', () => {
    if (stems.owner === 'make' && stems.state !== 'idle') return stems.stop();
    for (const p of stems.parts) p.on = prog > enter[p.id];
    stems.play('make');
  });
  compare.addEventListener('click', e => {
    const v = e.target.dataset.v; if (!v) return;
    stems.released = v === 'release'; stems.solo = null;
    if (stems.owner !== 'make' || stems.state === 'idle') { for (const p of stems.parts) p.on = true; stems.play('make'); } else stems.sync(true);
  });
  $('#reset').addEventListener('click', () => { stems.solo = null; for (const p of stems.parts) { [p.x, p.y] = p.home; place(p); } stems.sync(true); });
  new IntersectionObserver(e => { if (!e.at(-1).isIntersecting && stems.owner === 'make') stems.stop(); }).observe(box);

  const hold = v => clamp(v, .04, .96);
  for (const p of stems.parts) {
    p.el = document.createElement('button'); p.el.className = 'src'; p.el.id = 'src-' + p.id; p.el.textContent = p.name; field.append(p.el);
    let from = null, moved = false;
    const at = e => { const r = field.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    p.el.addEventListener('pointerdown', e => { const [x, y] = at(e); from = { dx: p.x - x, dy: p.y - y, x: e.clientX, y: e.clientY }; moved = false; p.el.setPointerCapture(e.pointerId); p.el.classList.add('drag'); });
    p.el.addEventListener('pointermove', e => {
      if (!from || (!moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5)) return;
      moved = true; const [x, y] = at(e); p.x = hold(x + from.dx); p.y = hold(y + from.dy);
      if (stems.released) { stems.released = false; stems.sync(true); }
      place(p);
    });
    for (const n of ['pointerup', 'pointercancel']) p.el.addEventListener(n, () => { from = null; p.el.classList.remove('drag'); stems.sync(true); });
    p.el.addEventListener('click', e => { if (e.detail && moved) return; stems.released = false; stems.solo = stems.solo === p ? null : p; stems.sync(true); });
    p.el.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.04], ArrowDown: [0, .04] }[e.key];
      if (!d) return; e.preventDefault(); p.x = hold(p.x + d[0]); p.y = hold(p.y + d[1]); place(p); stems.sync(true);
    });
    place(p);
  }
  stems.watch(() => { for (const p of stems.parts) place(p); paint(); });
  scroll();
}

// 聯絡：同一面牆，人不在了，燈還在。動過混音的話，六盞燈留在剛才的位置
{
  const sec = $('#contact'), left = $('#left'); let v = 0;
  const view = room(sec.querySelector('canvas'), 'wall', () => [.5, .4], (dt, t) => {
    v = ember(v, still ? 0 : loudness(), dt);
    return { moving: !still, lights: [{ ...at(dt, t), r: (narrow() ? .4 : .34) * (1 + v * .3), k: .5 + v * .2 }], type: left.hidden ? null : rings };
  });
  // 和封面的字同一種投影：硬邊的圓，越近越大。只放在信箱上方，不壓字
  function rings(o, d) {
    const w = sec.clientWidth * d, top = 70 * d, h = (sec.querySelector('h2').offsetTop - 130) * d, u = Math.min(w * .035, h * .16);
    o.strokeStyle = '#fff'; o.globalAlpha = .55; o.lineWidth = Math.max(3 * d, u * .16);
    for (const p of stems.parts) { o.beginPath(); o.arc(w * (narrow() ? .08 + p.x * .84 : .3 + p.x * .66), top + u + p.y * (h - u * 2), u * (.65 + p.y * .7) * (1 + v * .25), 0, 7); o.stroke(); }
    o.globalAlpha = 1;
  }
  const at = lamp(sec, () => view, () => ({ x: .3, y: .35 }), .12);
  stems.watch(() => { left.hidden = stems.parts.every(p => Math.hypot(p.x - p.home[0], p.y - p.home[1]) < .02); });
}
