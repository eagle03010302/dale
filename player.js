// 試聽片段。要加歌：把 mp3 放進 audio/，在這裡加一行，再到 works.js 把它放進作品。
const tracks = {
  'yaku': ['Yaku O Truku', 'Pihu 小派'],
  'truku-flow': ['Truku Flow', 'Pihu 小派'],
  'hsu': ['敘 feat. 江晟榮', 'Pihu 小派'],
  'biyaw': ['Biyaw Endaan', 'Pihu 小派'],
  'women': ['我們', 'MORY SQUAD'],
  'haoxiang': ['好像', 'MORY SQUAD'],
  'dream': ['做了一場很長的夢', 'MORY SQUAD'],
  'freestyle': ['太久沒寫freestyle', 'MORY SQUAD'],
  'kawaii': ['KAWAII', 'MORY SQUAD'],
  'score-2': ['第二支', 'me241225 短動畫'],
  'score-3': ['第三支', 'me241225 短動畫'],
  'score-4': ['第四支', 'me241225 短動畫'],
  'life-path': ['Life Path', 'dale'],
  'pianist': ['閣樓上的鋼琴家', 'dale'],
  'fsharp': ['F#m7', 'dale'],
  'nishuo': ['妳說', 'dale'],
};

const $ = s => document.querySelector(s);
const audio = new Audio();
audio.preload = 'none';
// 網址加 ?silent 就不出聲，測試用
audio.muted = new URLSearchParams(location.search).has('silent');
const buttons = [...document.querySelectorAll('[data-play]')];
const now = $('#now'), toggle = $('#toggle');
let current = null, atWork = false;
// 底部播放列：播放器就在畫面上時不用出現
const bottomBar = () => { now.hidden = !current || atWork; };

// 離開封面後，往上捲就出現選單
{
  const nav = $('nav'); let y = scrollY;
  addEventListener('scroll', () => {
    const d = scrollY - y; if (Math.abs(d) < 6) return;
    y = scrollY; nav.classList.toggle('bar', y > innerHeight * .9); nav.classList.toggle('show', d < 0);
  }, { passive: true });
}

const seek = v => { if (audio.duration) { audio.currentTime = clamp(v) * audio.duration; paint(); } };

function paint() {
  const on = !!current && !audio.paused;
  const p = current && audio.duration ? audio.currentTime / audio.duration : 0;
  for (const b of buttons) {
    const mine = b.dataset.play === current;
    b.classList.toggle('on', mine && on);
    b.setAttribute('aria-pressed', mine && on);
    b.style.setProperty('--p', mine ? p : 0);
  }
  now.style.setProperty('--p', p);
  toggle.classList.toggle('on', on);
  toggle.setAttribute('aria-label', on ? '暫停' : '播放');
}

// from：從哪裡開始播，0 到 1
function play(id, from) {
  const seekTo = () => { if (from !== undefined && audio.duration) audio.currentTime = from * audio.duration; };
  if (id !== current) {
    current = id;
    audio.src = `audio/${id}.mp3`;
    now.querySelector('b').textContent = tracks[id][0];
    now.querySelector('span').textContent = tracks[id][1] + '，試聽片段';
    bottomBar();
    audio.addEventListener('loadedmetadata', seekTo, { once: true });
  } else seekTo();
  audio.play().catch(e => {
    if (e.name === 'AbortError') return;
    now.querySelector('span').textContent = '這段現在播不出來，請重新整理再試一次';
    paint();
  });
}

for (const b of buttons) b.addEventListener('click', () => {
  const id = b.dataset.play;
  id === current && !audio.paused ? audio.pause() : play(id);
});
toggle.addEventListener('click', () => audio.paused ? play(current) : audio.pause());
$('#close').addEventListener('click', () => { audio.pause(); current = null; bottomBar(); paint(); });
for (const e of ['play', 'pause', 'timeupdate', 'ended']) audio.addEventListener(e, paint);

// 播放時進度條跟著走
{ let raf = 0; const step = () => { raf = 0; paint(); if (current && !audio.paused) raf = requestAnimationFrame(step); }; audio.addEventListener('play', () => raf ||= requestAnimationFrame(step)); }

$('#copy').addEventListener('click', async () => {
  const say = $('#copied');
  try { await navigator.clipboard.writeText('eagleliaw0301@gmail.com'); say.textContent = '已複製'; }
  catch { say.textContent = '複製失敗，請直接選取信箱'; }
  setTimeout(() => say.textContent = '', 2500);
});
