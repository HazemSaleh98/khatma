/* ختمة — reader */
'use strict';

let R = { page: 1 };
/* waqf signs and silent-letter marks: the font draws them at letter size,
   so we draw them ourselves as small raised marks */
const WQ = { '\u06D6': 'صلى', '\u06D7': 'قلى', '\u06D8': 'م', '\u06D9': 'لا', '\u06DA': 'ج', '\u06E2': 'م' };
function renderWord(text) {
  let out = '', tail = '';
  for (const ch of text) {
    if (WQ[ch]) tail += `<span class="wq">${WQ[ch]}</span>`;
    else if (ch === '\u06DF' || ch === '\u06E0') tail += '<span class="ring"></span>';
    else if (ch === '\u06ED') tail += '<span class="wq" style="top:.55em">م</span>';
    else out += ch;
  }
  return `<span class="w">${out}${tail}</span>`;
}


function viewReader(root, arg) {
  const start = clamp(parseInt(arg, 10) || S.lastPage || 1, 1, 604);
  document.body.classList.toggle('night', !!S.night);

  const wrap = el('div', 'reader');
  wrap.innerHTML = `
    <div class="page imgmode" id="rPage"><div class="pb" id="rBody"></div></div>
    <button class="rback" id="rBack" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></button>`;
  root.appendChild(wrap);

  const pageEl = $('#rPage', wrap), bodyEl = $('#rBody', wrap), over = $('#rBack', wrap);
  let hideT;
  function showOver(force) {
    const on = force === undefined ? !over.classList.contains('on') : force;
    over.classList.toggle('on', on);
    clearTimeout(hideT);
    if (on) hideT = setTimeout(() => over.classList.remove('on'), 2600);
  }

  function paint(p) {
    const from = R.page;
    p = clamp(p, 1, 604);
    R.page = p; S.lastPage = p; save();
    const src = 'pages/' + String(p).padStart(3, '0') + '.png';
    bodyEl.innerHTML = `<img class="pgimg" src="${src}" alt="صفحة ${ar(p)}">`;
    [p - 1, p + 1].forEach(n => { if (n >= 1 && n <= 604) { const i = new Image(); i.src = 'pages/' + String(n).padStart(3, '0') + '.png'; } });
    logPage(p);
    pageEl.classList.remove('turn', 'turnNext', 'turnPrev'); void pageEl.offsetWidth;
    pageEl.classList.add(p >= from ? 'turnNext' : 'turnPrev');
  }

  $('#rBack', wrap).onclick = () => { location.hash = '#/home'; };

  // One page at a time, right-to-left reading order:
  //   swipe right (finger travels right) -> next page, n+1
  //   swipe left  (finger travels left)  -> previous page, n-1
  let sx = 0, sy = 0, moved = false, tracking = false;
  pageEl.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { tracking = false; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; tracking = true;
  }, { passive: true });
  pageEl.addEventListener('touchmove', e => {
    if (!tracking) return;
    if (Math.abs(e.touches[0].clientX - sx) > 8) moved = true;
  }, { passive: true });
  pageEl.addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      paint(dx > 0 ? R.page + 1 : R.page - 1);
      return;
    }
    if (moved) return;
    showOver();
  });
  pageEl.addEventListener('click', e => { if (!e.target.closest('button')) showOver(); });
  document.onkeydown = e => {
    if (currentTab !== 'read') return;
    if (e.key === 'ArrowRight') paint(R.page + 1);   // right = forward, same as the swipe
    if (e.key === 'ArrowLeft') paint(R.page - 1);
  };

  paint(start);
}

/* jump sheet: juz + surah */
function openJump(paint) {
  let sh = $('#jump');
  if (sh) sh.remove();
  sh = el('div', 'sheet open');
  sh.id = 'jump';
  const juzs = [...Array(30)].map((_, i) => i + 1);
  sh.innerHTML = `<div class="bd"></div><div class="pn">
      <div class="row sp" style="margin-bottom:10px"><h3 style="margin:0">الانتقال إلى</h3><div class="chip" id="jClose">إغلاق</div></div>
      <div class="semi mid" style="margin:6px 0 8px">الأجزاء</div>
      <div class="grid30">${juzs.map(j => `<div class="jz" data-juz="${j}">${ar(j)}</div>`).join('')}</div>
      <div class="semi mid" style="margin:16px 0 4px">السور</div>
      <div id="suras">${Q.chapters.map(c => `<div class="item" data-page="${c.pages[0]}"><span>${c.name}</span><span class="tiny muted">صفحة ${ar(c.pages[0])}</span></div>`).join('')}</div>
    </div>`;
  document.body.appendChild(sh);
  sh.querySelector('#jClose').onclick = () => sh.remove();
  sh.querySelector('.bd').onclick = () => sh.remove();
  sh.querySelectorAll('[data-juz]').forEach(b => b.onclick = () => {
    const j = +b.dataset.juz;
    const pg = Q.pages.find(p => p.juz.includes(j));
    sh.remove(); if (pg) paint(pg.p);
  });
  sh.querySelectorAll('[data-page]').forEach(b => b.onclick = () => {
    const p = +b.dataset.page; sh.remove(); paint(p);
  });
}
