// 服務：錄音室裡每件器材是一個項目，點了就亮。點亮的項目會寫進洽詢信。
{
  // 位置是照片上的 0 到 1；最後兩個數字是光的大小
  const items = [
    { name: '錄音', x: .2, y: .33, r: .2, note: '人聲錄製' },
    { name: '編曲', x: .32, y: .66, r: .24, note: '嘻哈、電子、R&B' },
    { name: '現場', x: .7, y: .43, r: .13, note: '伴奏整編、現場 DJ' },
    { name: '混音', x: .64, y: .645, r: .1, note: '提供分軌即可進行' },
    { name: '母帶', x: .83, y: .61, r: .13, note: '提供分軌即可進行' },
    { name: '配樂', x: .66, y: .84, r: .14, note: '動畫與影片' },
  ];
  const sec = $('#services'), board = sec.querySelector('.board'), say = $('#say'), ask = $('#ask'), mails = document.querySelectorAll('a[href^="mailto:"]');
  const chosen = () => items.filter(i => i.on);
  let place = '';

  const view = room(board.querySelector('canvas'), 'studio', () => narrow() ? [.6, .5] : [.5, .74], dt => {
    let moving = false;
    const key = board.clientWidth + 'x' + board.clientHeight;
    if (key !== place) { place = key; for (const i of items) { const [x, y] = view.toScreen(i.x, i.y); const m = i.el.offsetWidth / 2 + 10; i.el.style.left = clamp(x, m, board.clientWidth - m) + 'px'; i.el.style.top = y + 'px'; } }
    const lights = items.map(i => {
      const to = i.on ? 1 : i.hover ? .5 : 0; i.v = still ? to : ember(i.v, to, dt, .05, .16); if (Math.abs(to - i.v) > .004) moving = true;
      return { x: i.x, y: i.y, r: i.r * 1.5, k: i.v };
    });
    const sum = items.reduce((s, i) => s + i.v, 0) / items.length;
    return { moving, lights: [{ x: .45, y: .5, r: .8, k: .42 + sum * .3 }, ...lights] };
  });

  function paint() {
    const c = chosen(), all = ['編曲', '錄音', '混音', '母帶'].every(n => c.some(i => i.name === n));
    for (const i of items) i.el.setAttribute('aria-pressed', !!i.on);
    ask.textContent = c.length ? '洽詢 ' + c.map(i => i.name).join('、') : '洽詢合作';
    const names = c.map(i => i.name).join('、');
    const href = 'mailto:eagleliaw0301@gmail.com?subject=' + encodeURIComponent('合作洽詢' + (names ? '：' + names : '')) + '&body=' + encodeURIComponent(`項目：${names}\ndemo 或參考曲：\n預計完成日期：\n預算範圍：\n`);
    mails.forEach(a => a.href = href);
    return all;
  }
  const note = i => { say.textContent = paint() ? '從 demo 到母帶，全程製作' : i ? i.name + '　' + i.note : '點亮需要的項目'; };
  for (const i of items) {
    i.v = 0; i.el = document.createElement('button'); i.el.className = 'spot'; i.el.textContent = i.name; i.el.title = i.note;
    i.el.style.left = i.x * 100 + '%'; i.el.style.top = i.y * 100 + '%'; board.append(i.el);
    i.el.addEventListener('click', () => { i.on = !i.on; note(i.on ? i : chosen().at(-1)); view.wake(); });
    i.el.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; i.hover = true; say.textContent = i.name + '　' + i.note; view.wake(); });
    i.el.addEventListener('pointerleave', () => { if (!i.hover) return; i.hover = false; note(chosen().at(-1)); view.wake(); });
  }
  paint();
}
