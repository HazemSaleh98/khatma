'use strict';
/* ============ views: home, words, review, missed, progress ============ */

function todayMeta(page) {
  const v = verses(page);
  const first = v.length ? v[0][0] : null;
  const ay = first ? +first.split(':')[1] : 1;
  return `${ar(v.length)} آية · ${ay > 1 ? 'من الآية ' + ar(ay) + ' · ' : ''}`;
}
function todayStateLabel() {
  if (S.todayDone) return 'خلصت النهاردة';
  const st = S.todayStep || 1;
  if (st === 1) return 'لسه ما بدأتش';
  if (st === 2) return 'وقفت عند الترديد';
  if (st === 3) return 'وقفت عند التسميع';
  return 'خلصت الاستماع والترديد';
}
function tomorrowPage() { return Math.min(PAGES, S.todayPage + 1); }
function tomorrowLabel() {
  const p = tomorrowPage(); const ss = surahsOf(p);
  const tail = ss.length > 1 ? `بقية ${ss[0]} و${ss[1]}` : ss[0];
  return `بكرة: صفحة ${ar(p)} · ${tail}`;
}

VIEWS.home = function () {
  const p = S.todayPage;
  const done = S.completed.length;
  const avg = avgScore();
  const rev = S.review || [];
  const w = S.words[0];
  const html = `
  <div class="top">
    <div class="brand"><h1>رتل</h1><p>يوم ${ar(done + 1)} من ${ar(PAGES)}</p></div>
    <a class="icon-btn" href="#/settings">${IC.gear}</a>
  </div>

  <div class="card">
    <div class="row-head"><h2>مراجعة النهاردة</h2><span class="chip gold">${ar(rev.length)} صفحات</span></div>
    <div class="rev-list">
      ${rev.map(r => `<a class="rev-row" href="#/s/${r.page}/listen?mode=review">
        <img class="thumb" src="${IMG(r.page)}" alt="">
        <div class="t"><b>صفحة ${ar(r.page)} · ${surahLabel(r.page)}</b><span>${r.when} · ${pageNote(r)}</span></div>
        ${statusChip(r.status || pageStatus(r.page))}
      </a>`).join('')}
    </div>
    <a class="btn primary" href="#/review">ابدأ المراجعة</a>
  </div>

  <div class="card today-card">
    <div class="tc-top">
      <div class="tc-side">الصفحة ${ar(p)} · الجزء ${ar(juzOf(p))}</div>
      <div>
        <span class="chip gold">صفحة النهاردة</span>
        <h3>سورة ${surahLabel(p)}</h3>
        <div class="meta">${todayMeta(p)}${todayStateLabel()}</div>
      </div>
    </div>
    ${stepsBar(S.todayDone ? 5 : (S.todayStep || 1))}
    <a class="btn ghost" href="#/page/${p}">${S.todayDone ? 'افتح الصفحة' : 'ابدأ الصفحة'}</a>
  </div>

  <div class="stats">
    <div class="stat"><span>خلصت</span><b>${ar(done)} <small>من ${ar(PAGES)}</small></b></div>
    <div class="stat"><span>أيام ورا بعض</span><b>${ar(S.streak || 0)}</b></div>
    <div class="stat"><span>كلمات للتثبيت</span><b>${ar(S.words.length)}</b></div>
  </div>

  ${w ? `<div class="sec"><h3>كلمات محتاجة تثبيت</h3><a href="#/words">شوف الكل · ${ar(S.words.length)}</a></div>
  <div class="wordcard">
    <div class="crop"><img src="${w.img}" alt="كلمة من صفحة ${ar(w.page)}"></div>
    <div class="wmeta">
      <div class="l"><b>${wordLabel(w.page, w.key, w.w, w.n)}</b><span>${w.tries ? `اتصلّحت ${ar(w.tries)} مرة · فاضل ${ar(Math.max(0, 3 - w.tries))}` : 'لسه ما اتسمّعتش'}</span></div>
      <div style="display:flex;gap:6px">
        <button class="mini gold" data-play="${w.key}">اسمع</button>
        <button class="mini" data-again="${w.key}">أعد</button>
      </div>
    </div>
  </div>` : ''}

  <a class="tomorrow" href="#/page/${tomorrowPage()}">
    <span>${tomorrowLabel()}</span>${IC.fwd}
  </a>
  ${tabs('home')}`;
  return {
    html, mount() {
      $$('[data-play]').forEach(b => b.onclick = () => playOne(b.dataset.play));
      $$('[data-again]').forEach(b => b.onclick = () => playOne(b.dataset.again));
    }
  };
};

/* ---------- words ---------- */



function pageNote(r) {
  const n = (S.words || []).filter(w => w.page === r.page).length;
  if (n) return ar(n) + ' كلمات محتاجة تثبيت';
  const st = r.status || pageStatus(r.page);
  if (st === 'ok') return 'اتسمّعت وخلاص';
  if (st === 'err') return 'فيها غلط محتاج مراجعة';
  if (st === 'again') return 'محتاجة إعادة';
  return 'لسه ما اتفتحتش';
}

VIEWS.words = function () {
  const list = S.words;
  const html = `${hdr('كلمات محتاجة تثبيت', `${ar(list.length)} كلمات من صفحة ${ar(list[0] ? list[0].page : S.todayPage)}`, '#/home')}
  <div class="note">${IC.warn.replace('<svg', '<svg style="width:15px;height:15px;stroke:#e0a95c;fill:none;stroke-width:1.7;vertical-align:-2px;margin-left:6px"')}
  الكلمة بتطلع من القايمة لما تسمّعها مظبوطة ٣ مرات ورا بعض.</div>
  <div class="row-head" style="margin:4px 2px 10px"><span class="muted">خلصت · ${ar(0)} من ${ar(list.length)}</span>
    <div class="segs" style="width:70px;margin:0">${list.map(() => '<i></i>').join('')}</div></div>

  ${list.map(w => `<div class="wordcard">
    <div class="crop"><img src="${w.img}" alt="كلمة من صفحة ${ar(w.page)}"></div>
    <div class="wmeta">
      <div class="l"><b>${wordLabel(w.page, w.key, w.w, w.n)}</b><span>${w.tries ? `اتصلّحت ${ar(w.tries)} مرة · فاضل ${ar(Math.max(0, 3 - w.tries))}` : 'لسه ما اتسمّعتش'}</span></div>
      <div style="display:flex;gap:6px">
        <button class="mini gold" data-play="${w.key}">اسمع</button>
        <button class="mini" data-again="${w.key}">أعد</button>
      </div>
    </div>
  </div>`).join('')}

  <button class="btn primary" id="start" style="margin-top:6px">ابدأ التثبيت</button>
  <p class="muted center" style="margin-top:10px">التثبيت بيعمل تسميع تاني للصفحة كلها</p>
  ${tabs('review')}`;
  return {
    html, mount() {
      $$('[data-play]').forEach(b => b.onclick = () => playOne(b.dataset.play));
      $$('[data-again]').forEach(b => b.onclick = () => playOne(b.dataset.again));
      $('#start').onclick = () => {
        const keys = list.map(w => w.key);
        toast('بنسمّعك الكلمات واحدة واحدة');
        PB.start(keys, { repeat: 2, onDone: () => toast('خلصت الكلمات') });
      };
    }
  };
};

/* ---------- review ---------- */
VIEWS.review = function () {
  const rev = S.review || [];
  const avg = rev.length ? Math.round(rev.reduce((a, b) => a + b.score, 0) / rev.length) : null;
  const mins = Math.max(2, rev.length * 3);
  const st = S.stage;
  const html = `${hdr('مراجعة النهاردة', `${ar(rev.length)} صفحات مستنية`, '#/home')}
  <div class="card">
    <p class="center muted" style="margin:0 0 8px">كل صفحة بترجع لك بعد ١ يوم، ٣ أيام، ٧ أيام، ٣٠ يوم</p>
    <div class="sched">
      <div class="n"><div class="c ${st.d30 ? 'ok' : ''}">${st.d30 ? '✓' : '٣٠'}</div><small>٣٠ يوم</small></div>
      <div class="ln"></div>
      <div class="n"><div class="c ${st.d7 ? 'ok' : 'now'}">${st.d7 ? '✓' : '٧'}</div><small>٧ أيام</small></div>
      <div class="ln"></div>
      <div class="n"><div class="c ok">✓</div><small>٣ أيام</small></div>
      <div class="ln"></div>
      <div class="n"><div class="c ok">✓</div><small>١ يوم</small></div>
    </div>
  </div>

  <div class="list">
    ${rev.map(r => `<a class="li" href="#/s/${r.page}/listen?mode=review">
      <img class="thumb" src="${IMG(r.page)}" alt="">
      <div class="t"><b>صفحة ${ar(r.page)} · ${surahLabel(r.page)}</b><span>${r.when} · ${pageNote(r)}</span></div>
      ${statusChip(r.status || pageStatus(r.page))}
    </a>`).join('')}
  </div>

  <div class="stats">
    <div class="stat"><span>وقت المراجعة</span><b>${ar(mins)} <small>دقايق</small></b></div>
    <div class="stat"><span>متوسط دقتك</span><b>${avg == null ? '—' : ar(avg) + '٪'}</b></div>
  </div>

  <div class="card">
    <div class="row-head"><h2 style="font-size:14px">بعد كده</h2></div>
    <div class="sched" style="justify-content:space-between">
      <div class="n"><small>بعد ٣٠ يوم</small><b style="font-size:13px">صفحة في الطريق</b></div>
      <div class="n"><small>بعد ٧ أيام</small><b style="font-size:13px">٣</b></div>
      <div class="n"><small>بعد ٣ أيام</small><b style="font-size:13px">١</b></div>
      <div class="n"><small>بكرة</small><b style="font-size:13px">٢</b></div>
    </div>
  </div>

  <div class="card">
    <div class="row-head"><h2 style="font-size:14px">إيه اللي بيحصل في المراجعة</h2></div>
    <div class="li" style="padding:8px 0"><span class="chip gold">١</span><div class="t"><span style="font-size:12.5px;color:var(--txt)">بتسمع الصفحة من غير ما تشوفها</span></div></div>
    <div class="li" style="padding:8px 0"><span class="chip gold">٢</span><div class="t"><span style="font-size:12.5px;color:var(--txt)">بتقول الآيات اللي غلط فيها، والشيخ بيقراها لك تاني</span></div></div>
    <div class="li" style="padding:8px 0;border:none"><span class="chip gold">٣</span><div class="t"><span style="font-size:12.5px;color:var(--txt)">الصفحة بتتنقل للمرحلة اللي بعدها أو ترجع بكرة لو فيها غلط</span></div></div>
  </div>

  <a class="btn primary" href="${rev.length ? '#/s/' + rev[0].page + '/listen?mode=review' : '#/page/' + S.todayPage}">ابدأ المراجعة</a>
  <p class="muted center" style="margin-top:10px">المراجعة قبل الحفظ الجديد، عشان القديم ما يضيعش</p>
  ${tabs('review')}`;
  return { html };
};

/* ---------- missed days ---------- */
VIEWS.missed = function () {
  const m = S.missed;
  const html = `${hdr(`فايتك ${ar(m.days)} أيام`, 'الخطة كلها مت عرب', '#/home')}
  <div class="note" style="background:#171308;border-color:#3d3319;color:#e0cd9f">
    <b style="font-size:13px">${ar(m.days)} أيام و${ar(m.pages.length)} صفحات لسه مستنياك</b>
    <div style="margin-top:4px">الجزء الأول فاضل فيه ${ar(m.pages.length)} يوم لو كلّمت النهاردة، بس محتاجين نلحقها.</div>
  </div>
  <div class="sec"><h3>الصفحات الفايتة</h3></div>
  <div class="list">
    ${m.pages.map(p => `<a class="li" href="#/page/${p}">
      <img class="thumb" src="${IMG(p)}" alt="">
      <div class="t"><b>صفحة ${ar(p)} · ${surahLabel(p)}</b><span>لسه ما اتسمعتش</span></div>
      <span class="chip grey">لسه</span>
    </a>`).join('')}
  </div>
  <div class="sec"><h3>اختار إزاي تلحق</h3></div>
  <div class="list" id="opts">
    <label class="li"><input type="radio" name="catch" value="all" checked style="accent-color:#d8b366">
      <div class="t"><b>٤ صفحات النهاردة</b><span>${ar(m.days)} أيام + صفحة النهاردة · حوالي ٢٠ دقيقة</span></div></label>
    <label class="li"><input type="radio" name="catch" value="one" style="accent-color:#d8b366">
      <div class="t"><b>صفحة واحدة بس</b><span>الخطة بترجع على الأسبوع الجاي</span></div></label>
    <label class="li"><input type="radio" name="catch" value="new" style="accent-color:#d8b366">
      <div class="t"><b>نبدأ صفحة جديدة</b><span>الفايت بتتشال إنه فات وخلاص</span></div></label>
  </div>
  <div class="stats">
    <div class="stat"><span>الجزء الأول يخلص</span><b style="font-size:13px">١٧ يناير ٢٠٢٧</b></div>
    <div class="stat"><span>سلسلتك</span><b>${ar(S.streak)} <small>يوم</small></b></div>
  </div>
  <button class="btn primary" id="go">كمّل</button>
  <p class="muted center" style="margin-top:10px">الخطة بتمتد لوحدها، مش بتبدأ من الأول</p>
  ${tabs('home')}`;
  return {
    html, mount() {
      $('#go').onclick = () => {
        const v = ($('input[name=catch]:checked') || {}).value;
        if (v === 'all') { S.missed.days = 0; S.missed.pages = []; toast('يلا بينا، ٤ صفحات النهاردة'); }
        else if (v === 'one') { S.missed.pages = S.missed.pages.slice(0, 1); toast('صفحة واحدة النهاردة'); }
        else { S.missed.pages = []; S.missed.days = 0; toast('صفحة جديدة من بكرة'); }
        save(); location.hash = '#/page/' + S.todayPage;
      };
    }
  };
};

/* ---------- progress ---------- */
VIEWS.progress = function () {
  const done = S.completed.length;
  const left = PAGES - done;
  const avg = avgScore();
  const juz = window.QD.juzs;
  const curJuz = juzOf(S.todayPage);
  const html = `${hdr('تقدمي', `${ar(done)} صفحة من ${ar(PAGES)}`, '#/home')}
  <div class="card">
    <div class="row-head"><h2 style="font-size:14px">خلصت</h2><span class="muted">${ar(done)} من ${ar(PAGES)} صفحة</span></div>
    <div class="progressbar"><i style="width:${(done / PAGES * 100).toFixed(1)}%"></i></div>
    <div class="row-head" style="margin:6px 0 0">
      <span class="muted">دلوقتي في صفحة ${ar(S.todayPage)} · الجزء ${ar(curJuz)}</span>
      <span class="chip gold">فاضل ${ar(left)} صفحة</span>
    </div>
  </div>
  <div class="stats">
    <div class="stat"><span>سلسلتك</span><b>${ar(S.streak)} <small>يوم</small></b></div>
    <div class="stat"><span>أيام ورا بعض</span><b>${ar(S.streak || 0)}</b></div>
    <div class="stat"><span>للتثبيت</span><b>${ar(S.words.length)}</b></div>
  </div>

  <div class="sec"><h3>الأجزاء</h3><span class="muted">الجزء ١ = ${ar(juz[0].last - juz[0].first + 1)} صفحة</span></div>
  <div class="juzgrid">
    ${juz.map(j => {
      const all = S.completed.filter(p => p >= j.first && p <= j.last).length;
      const total = j.last - j.first + 1;
      const cls = all >= total ? 'done' : (j.j === curJuz ? 'now' : '');
      return `<a class="juz ${cls}" href="#/page/${j.first}">${ar(j.j)}</a>`;
    }).join('')}
  </div>
  <div class="legend"><span><i style="background:#1c1c1c"></i>لسه</span><span><i style="border:1.5px solid var(--gold)"></i>شغال عليه</span><span><i style="background:#c9a458"></i>خلص</span></div>

  <div class="card" style="margin-top:16px">
    <div class="row-head"><h2 style="font-size:14px">آخر ٧ أيام</h2><span class="muted">${ar(S.days.filter(d => d.k !== 'miss').length)} أيام شغل</span></div>
    <div class="heat">
      ${S.days.map(d => `<div><div class="d ${d.k}"></div><small>${d.l}</small></div>`).join('')}
    </div>
    <div class="legend"><span><i style="background:#4a2b26"></i>فات</span><span><i style="background:#6d6141"></i>ناقص</span><span><i style="background:#c9a458"></i>يوم كامل</span></div>
  </div>

  <div class="card">
    <div class="row-head"><h2 style="font-size:14px">أطول سلسلة</h2><span class="chip gold">${ar(S.longest)} يوم</span></div>
    <p class="muted" style="margin:0">آخر صفحة خلصتها: صفحة ${ar(done)} · ${surahLabel(done)}</p>
  </div>
  <p class="muted center">بمعدل صفحة في اليوم، تخلص المصحف حوالي ٢٢ يناير ٢٠٢٧</p>
  ${tabs('chart')}`;
  return { html };
};
