// 〈閣樓上的鋼琴家〉的六組分軌，加上發行版本，同一個 48 拍循環（135 BPM）。
// home 是原曲比例；離開 home，左右改聲像，往下變大聲，往上變小聲、變暗、殘響變多。
const stems = (() => {
  const parts = [
    { id: 'piano', name: '鋼琴', home: [.5, .5] },
    { id: 'bass', name: '貝斯', home: [.62, .76] },
    { id: 'drums', name: '鼓', home: [.72, .47] },
    { id: 'guitar', name: '吉他', home: [.89, .63] },
    { id: 'strings', name: '弦樂', home: [.87, .22] },
    { id: 'mallets', name: '鐵琴', home: [.58, .18] },
  ];
  const BEAT = 60 / 135, LOOP = 48 * BEAT, PAD = .25;   // 檔案前後各多留 0.25 秒
  const files = [...parts.map(p => p.id), 'master'], raw = {}, watchers = [];
  const silent = new URLSearchParams(location.search).has('silent');
  const api = { parts, solo: null, released: false, owner: null, state: 'idle', by: id => parts.find(p => p.id === id) };
  let ctx, bufs, bus, release, live = [], t0 = 0, turn = 0;
  for (const p of parts) { [p.x, p.y] = p.home; p.on = false; p.v = 0; }
  const tell = () => watchers.forEach(f => f());
  api.watch = f => watchers.push(f);
  const get = id => raw[id] ||= fetch(`audio/mix-${id}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).catch(e => { delete raw[id]; throw e; });
  api.preload = () => files.forEach(f => get(f).catch(() => {}));

  async function build() {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    if (bufs) return;
    const b = await Promise.all(files.map(async f => ctx.decodeAudioData((await get(f)).slice(0))));
    const limit = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: .002, release: .12 });
    const out = new GainNode(ctx, { gain: silent ? 0 : .84 });
    bus = new GainNode(ctx); release = new GainNode(ctx, { gain: 0 });
    bus.connect(limit).connect(out).connect(ctx.destination); release.connect(out);
    api.master = { tap: new AnalyserNode(ctx, { fftSize: 1024 }), buf: new Float32Array(1024) }; release.connect(api.master.tap);
    const n = Math.round(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, n, ctx.sampleRate);   // 殘響：1.8 秒衰減的雜訊
    for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    const verb = new ConvolverNode(ctx, { buffer: ir }); verb.connect(bus);
    for (const p of parts) {
      p.gate = new GainNode(ctx, { gain: 0 }); p.gain = new GainNode(ctx); p.lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: .3 });
      p.pan = new StereoPannerNode(ctx); p.send = new GainNode(ctx, { gain: 0 }); p.tap = new AnalyserNode(ctx, { fftSize: 1024 }); p.buf = new Float32Array(1024);
      p.gate.connect(p.gain).connect(p.lp).connect(p.pan).connect(bus); p.pan.connect(p.send).connect(verb); p.gain.connect(p.tap);
    }
    bufs = b;
  }
  const off = (v, h) => v > h ? (v - h) / (1 - h) : (v - h) / h;   // -1 到 1：離 home 多遠
  api.place = p => {
    p.side = off(p.x, p.home[0]); p.depth = off(p.y, p.home[1]);
    if (!p.gain) return;
    const far = Math.max(0, -p.depth), set = (a, v) => a.setTargetAtTime(v, ctx.currentTime, .03);
    set(p.gain.gain, 10 ** (p.depth * (p.depth > 0 ? 6 : 24) / 20)); set(p.pan.pan, p.side);
    set(p.lp.frequency, 20000 * (1400 / 20000) ** far); set(p.send.gain, far * 1.6);
  };
  // 開關對到下一個八分音符
  api.sync = (now) => {
    if (api.state === 'playing') {
      const e = BEAT / 2, c = ctx.currentTime, t = now ? c : Math.max(c, t0 + Math.ceil((c - t0) / e) * e);
      for (const p of parts) p.gate.gain.setTargetAtTime(p.on && (!api.solo || api.solo === p) ? 1 : 0, t, .012);
      bus.gain.setTargetAtTime(api.released ? 0 : 1, c, .02); release.gain.setTargetAtTime(api.released ? 1 : 0, c, .02);
    }
    tell();
  };
  api.play = async owner => {
    audio.pause(); api.owner = owner;
    if (api.state !== 'idle') { api.sync(); return; }
    const me = ++turn; api.state = 'loading'; tell();
    try { await build(); } catch { if (me === turn) { api.state = 'error'; tell(); api.state = 'idle'; } return; }
    if (me !== turn) return;
    for (const g of [bus.gain, release.gain, ...parts.map(p => p.gate.gain)]) { g.cancelScheduledValues(0); g.value = 0; }
    t0 = ctx.currentTime + .06;
    live = files.map((f, i) => { const s = new AudioBufferSourceNode(ctx, { buffer: bufs[i], loop: true, loopStart: PAD, loopEnd: PAD + LOOP }); s.connect(i < parts.length ? parts[i].gate : release); s.start(t0, PAD); return s; });
    parts.forEach(api.place); api.state = 'playing'; api.sync(true);
  };
  api.stop = () => {
    if (api.state === 'idle') return;
    turn++;
    if (api.state === 'playing') {
      const t = ctx.currentTime; for (const g of [bus.gain, release.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .07); }
      for (const s of live) s.stop(t + .5);
    }
    api.state = 'idle'; tell();
  };
  // 每組現在多大聲，0 到 1
  api.level = p => {
    if (api.state !== 'playing') return 0;
    p.tap.getFloatTimeDomainData(p.buf); let s = 0; for (const x of p.buf) s += x * x;
    return clamp((10 * Math.log10(s / p.buf.length + 1e-9) + 50) / 32);
  };
  audio.addEventListener('play', api.stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) api.stop(); });
  return api;
})();
