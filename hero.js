// 封面：dale 四個字母投影在牆上，每個字母是一組樂器。鍵盤 D、A、L、E 也可以按。
{
  const head = $('header'), pads = $('#pads'), hint = $('#hint');
  const keys = { d: ['drums'], a: ['piano'], l: ['bass', 'guitar'], e: ['strings', 'mallets'] };
  const letters = Object.keys(keys).map((k, i) => ({ k, i, parts: keys[k].map(stems.by), btn: pads.querySelector(`[data-k=${k}]`), on: false, v: 0, b: 0, hover: false }));
  const band = [0, 0, 0];
  let born = 0;

  // 字的骨架，單位和 SVG 一樣（213 × 126）。v 是音量：碗變大、柱子長高、筆畫變粗
  function shape(o, l) {
    const v = l.v, r = 27 + v * 1.6;
    o.lineWidth = 7.5 + v * 2.6; o.beginPath();
    if (l.k === 'd') { o.arc(61 - r, 92, r, 0, 7); o.moveTo(61, 6 - v * 12); o.lineTo(61, 122); }
    if (l.k === 'a') { o.arc(128 - r, 92, r, 0, 7); o.moveTo(128, 62 - v * 8); o.lineTo(128, 122); }
    if (l.k === 'l') { o.moveTo(147, 6 - v * 16); o.lineTo(147, 122); }
    if (l.k === 'e') { const a = 26 + v * 1.2, x = 157 + v * 1.3; o.moveTo(x, 92); o.lineTo(x + a * 2, 92); o.ellipse(x + a, 92, a, r, 0, 0, .78 + v * .55, true); }
    o.stroke();
  }

  const view = room($('#light'), 'cover', () => narrow() ? [.373, .5] : [.5, .825], (dt, t) => {
    born ||= t;
    const song = current && !audio.paused && levels[current], i = Math.floor(audio.currentTime * 20);
    const mine = stems.owner === 'hero' && stems.state === 'playing';
    let moving = !still || song || mine;
    for (let b = 0; b < 3; b++) band[b] = ember(band[b], song ? parseInt(levels[current][b][i] || '0', 36) / 35 : 0, dt);
    for (const l of letters) {
      const loud = mine ? Math.max(...l.parts.map(p => p.on ? stems.level(p) : 0)) : song ? band[[0, 1, 0, 2][l.i]] : 0;
      l.v = ember(l.v, still ? 0 : loud, dt);
      // 進場：四個字母依序點亮，閃一下
      const age = t - born - .3 - l.i * .2, birth = still ? 1 : age < 0 ? 0 : age < .06 ? 1 : age < .13 ? .1 : 1;
      const rest = mine ? (l.on ? .5 + loud * .5 : .13) : song ? .3 + loud * .7 : .72;
      l.b = birth < 1 ? birth * rest : ember(l.b, l.hover ? Math.max(rest, .95) : rest, dt, .04, .12);
    }
    const at = lead(dt, t), e = band[0] + band[1] + band[2];
    const w = letters.map(l => { const r = l.btn.getBoundingClientRect(), [x, y] = view.toPhoto(r.left + r.width / 2, r.top + r.height * .6); return { x, y, r: narrow() ? .16 : .2, k: l.v * .55 }; });
    return { moving, lights: [{ ...at, r: narrow() ? .24 : .36, k: .55 - Math.min(.2, e * .2) }, ...w], type(o, d) {
      const r = pads.getBoundingClientRect(), c = view.origin(r);
      o.save(); o.translate(c[0], c[1]); o.scale(r.width * d / 213, r.width * d / 213); o.strokeStyle = '#fff'; o.lineCap = 'butt';
      for (const l of letters) { o.globalAlpha = clamp(l.b); shape(o, l); }
      o.restore();
    } };
  });
  view.origin = r => { const c = $('#light').getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5); return [(r.left - c.left) * d, (r.top - c.top) * d]; };
  const lead = lamp(head, () => view, () => narrow() ? { x: .36, y: .42 } : { x: .32, y: .36 }, narrow() ? .06 : .14);

  function press(l) {
    if (stems.owner !== 'hero' || stems.state === 'idle') { letters.forEach(x => x.on = false); stems.solo = null; stems.released = false; for (const p of stems.parts) { [p.x, p.y] = p.home; stems.place(p); } }
    l.on = !l.on;
    for (const x of letters) for (const p of x.parts) p.on = x.on;
    letters.some(x => x.on) ? stems.play('hero') : stems.stop();
    view.wake();
  }
  for (const l of letters) {
    l.btn.addEventListener('click', () => press(l));
    for (const [n, v] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) l.btn.addEventListener(n, () => { l.hover = v; view.wake(); });
  }
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const l = letters.find(x => x.k === e.key.toLowerCase());
    if (l && onScreen) press(l);
  });
  stems.watch(() => {
    const mine = stems.owner === 'hero' && stems.state !== 'idle';
    if (!mine) letters.forEach(l => l.on = false);
    for (const l of letters) { l.btn.setAttribute('aria-pressed', l.on); l.btn.classList.toggle('on', l.on); }
    pads.classList.toggle('live', mine);
    hint.textContent = stems.owner === 'hero' && stems.state === 'loading' ? '載入中' : stems.state === 'error' ? '無法載入，請再按一次' : hint.dataset.text;
    view.wake();
  });
  hint.dataset.text = matchMedia('(hover: hover)').matches ? '點字母，或按鍵盤 D、A、L、E 演奏' : '點字母演奏';
  hint.textContent = hint.dataset.text;
  let onScreen = true;
  new IntersectionObserver(e => { onScreen = e.at(-1).isIntersecting; if (!onScreen && stems.owner === 'hero') stems.stop(); }, { threshold: .25 }).observe(head);
  for (const e of ['play', 'pause', 'ended']) audio.addEventListener(e, view.wake);
  (window.requestIdleCallback || setTimeout)(() => { if (!navigator.connection?.saveData) stems.preload(); }, { timeout: 4000 });
}
