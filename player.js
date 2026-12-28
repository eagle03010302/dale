// 試聽片段。要加歌：把 mp3 放進 audio/，在這裡加一行，再到 index.html 加一顆 data-play 按鈕。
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
  'score-2': ['短動畫配樂，第二支', '動畫 me241225'],
  'score-3': ['短動畫配樂，第三支', '動畫 me241225'],
  'score-4': ['短動畫配樂，第四支', '動畫 me241225'],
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
let current = null;

// 離開封面後，往上捲就出現選單
{
  const nav = $('nav'); let y = scrollY;
  addEventListener('scroll', () => {
    const d = scrollY - y; if (Math.abs(d) < 6) return;
    y = scrollY; nav.classList.toggle('bar', y > innerHeight * .9); nav.classList.toggle('show', d < 0);
  }, { passive: true });
}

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

function play(id) {
  if (id !== current) {
    current = id;
    audio.src = `audio/${id}.mp3`;
    now.querySelector('b').textContent = tracks[id][0];
    now.querySelector('span').textContent = tracks[id][1] + '，試聽片段';
    now.hidden = false;
  }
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
$('#close').addEventListener('click', () => { audio.pause(); current = null; now.hidden = true; paint(); });
for (const e of ['play', 'pause', 'timeupdate', 'ended']) audio.addEventListener(e, paint);

// 播放時，封面的顏色隨音量照亮那一段頁面，歌名同時填色
{
  let v = 0, lit = null, raf = 0;
  const step = () => {
    raf = 0;
    const on = current && !audio.paused, l = on && levels[current], i = Math.floor(audio.currentTime * 20);
    const card = on ? buttons.find(b => b.dataset.play === current && b.closest('article'))?.closest('article') : lit;
    if (card !== lit) { lit?.style.setProperty('--lv', 0); lit = card; }
    const to = l ? .3 + .7 * (parseInt(l[0][i] || '0', 36) * .6 + parseInt(l[1][i] || '0', 36) * .4) / 35 : 0;
    v += (to - v) * (to > v ? .45 : .1);
    lit?.style.setProperty('--lv', matchMedia('(prefers-reduced-motion: reduce)').matches ? (on ? .5 : 0) : v.toFixed(3));
    if (on) paint();
    if (on || v > .004) raf = requestAnimationFrame(step);
  };
  audio.addEventListener('play', () => raf ||= requestAnimationFrame(step));
}

// 手機：封面本來關著燈，捲到才亮
if (matchMedia('(max-width: 900px) and (prefers-reduced-motion: no-preference)').matches) {
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const a = e.target.closest('article'); a.classList.replace('dark', 'wake'); io.unobserve(e.target); } }, { threshold: .3 });
  for (const i of document.querySelectorAll('.art')) { i.closest('article').classList.add('dark'); io.observe(i); }
}

$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('eagleliaw0301@gmail.com'); b.textContent = '已複製'; }
  catch { b.textContent = '複製失敗，請直接選取上面的信箱'; }
  setTimeout(() => b.textContent = '複製信箱', 2500);
});
