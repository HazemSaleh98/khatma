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
    <div class="rover" id="rOver">
      <div class="rover-row">
        <button class="rchip" id="rPrev">السابق</button>
        <button class="rchip gold" id="rDone">أتممت القراءة</button>
        <button class="rchip" id="rNext">التالي</button>
      </div>
      <div class="rover-row">
        <button class="rchip sm" id="rBack">الرئيسية</button>
        <button class="rchip sm" id="rIndex">الفهرس</button>
        <button class="rchip sm" id="rBook">إشارة</button>
        <button class="rchip sm" id="rNight">ليل</button>
      </div>
    </div>`;
  root.appendChild(wrap);

  const pageEl = $('#rPage', wrap), bodyEl = $('#rBody', wrap), over = $('#rOver', wrap);
  let hideT;
  function showOver(force) {
    const on = force === undefined ? !over.classList.contains('on') : force;
    over.classList.toggle('on', on);
    clearTimeout(hideT);
    if (on) hideT = setTimeout(() => over.classList.remove('on'), 3200);
  }

  function paint(p) {
    p = clamp(p, 1, 604);
    R.page = p; S.lastPage = p; save();
    const src = 'pages/' + String(p).padStart(3, '0') + '.png';
    bodyEl.innerHTML = `<img class="pgimg" src="${src}" alt="صفحة ${ar(p)}">`;
    [p - 1, p + 1].forEach(n => { if (n >= 1 && n <= 604) { const i = new Image(); i.src = 'pages/' + String(n).padStart(3, '0') + '.png'; } });
    logPage(p);
    pageEl.classList.remove('turn'); void pageEl.offsetWidth; pageEl.classList.add('turn');
    $('#rBook', wrap).style.background = S.bookmark === p ? 'rgba(198,161,91,.35)' : '';
  }

  $('#rPrev', wrap).onclick = () => { paint(R.page - 1); showOver(true); };
  $('#rNext', wrap).onclick = () => { paint(R.page + 1); showOver(true); };
  $('#rDone', wrap).onclick = () => {
    const j = Q.byPage[R.page].juz[0];
    logJuz(j);
    S.khatmas.forEach(k => { if (k.juz[j] && k.juz[j].by === 'me') k.juz[j].status = 'done'; });
    save();
    toast('تم إتمام الجزء ' + ar(j) + ' — تقبّل الله');
    showOver(false);
  };
  $('#rBack', wrap).onclick = () => { location.hash = '#/home'; };
  $('#rIndex', wrap).onclick = () => { location.hash = '#/index'; };
  $('#rNight', wrap).onclick = () => {
    S.night = !S.night; save();
    document.body.classList.toggle('night', S.night);
    showOver(true);
  };
  $('#rBook', wrap).onclick = () => {
    S.bookmark = S.bookmark === R.page ? null : R.page; save();
    $('#rBook', wrap).style.background = S.bookmark ? 'rgba(198,161,91,.35)' : '';
    toast(S.bookmark ? 'أُضيفت إشارة مرجعية' : 'أُزيلت الإشارة');
    showOver(true);
  };

  let sx = 0, moved = false;
  pageEl.addEventListener('touchstart', e => { sx = e.touches[0].clientX; moved = false; }, { passive: true });
  pageEl.addEventListener('touchmove', e => { if (Math.abs(e.touches[0].clientX - sx) > 8) moved = true; }, { passive: true });
  pageEl.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 55) { dx > 0 ? paint(R.page - 1) : paint(R.page + 1); return; }
    if (moved) return;
    showOver();
  });
  pageEl.addEventListener('click', e => { if (!e.target.closest('button')) showOver(); });
  document.onkeydown = e => {
    if (currentTab !== 'read') return;
    if (e.key === 'ArrowLeft') paint(R.page + 1);
    if (e.key === 'ArrowRight') paint(R.page - 1);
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
