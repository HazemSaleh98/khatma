'use strict';
/* ============ views: settings, mic denied, other states, hidden test ============ */

VIEWS.settings = function () {
  const st = S.settings;
  const html = `${hdr('الإعدادات', 'الصوت والتحزين', '#/home')}

  <div class="card">
    <div class="row-head"><h2 style="font-size:14px">الصوت</h2></div>
    <div class="kv"><div><b>القارئ</b><div class="r">المنشاوي · مرتل</div></div>
      <button class="pill" id="reciter">تغيير</button></div>
    <div class="kv"><div><b>عدد التكرار</b><div class="r">كل آية بتتكرر ${ar(st.repeat)} مرات قبل ما تسمعها</div></div>
      <div style="display:flex;align-items:center;gap:10px">
        <button class="pill" id="rplus">▲</button><b style="min-width:18px;text-align:center">${ar(st.repeat)}</b><button class="pill" id="rminus">▼</button>
      </div></div>
    <div class="kv"><div><b>وقفة الترديد</b><div class="r">بسيبك وقت تقرا فيه بصوت عالي</div></div>
      <button class="pill" id="pause">${ar(st.pause)} ثواني</button></div>
    <div class="kv"><div><b>تذكير يومي</b><div class="r">٨ بالليل</div></div>
      <div class="switch ${st.reminder ? 'on' : ''}" id="rem"><i></i></div></div>
  </div>

  <div class="card">
    <div class="row-head"><h2 style="font-size:14px">تسجيلاتي</h2><span class="muted" id="reccount">—</span></div>
    <div id="reclist"><p class="muted">بنحمّل…</p></div>
    <button class="btn ghost sm" id="clearrec" style="margin-top:10px">امسح الكل</button>
  </div>

  <div class="card">
    <div class="kv"><div><b>حالات التسميع</b><div class="r">سكوت، النتيجة، النت</div></div><a class="pill" href="#/states">شوف</a></div>
    <div class="kv"><div><b>التسميع المخفي</b><div class="r">الآية الأولى ظاهرة والباقي مخفي</div></div><a class="pill" href="#/hidden/${S.todayPage}">جرّب</a></div>
    <div class="kv"><div><b>البيانات</b><div class="r">تجريبية عشان تشوف الشكل</div></div><button class="pill" id="reset">صفّر</button></div>
  </div>

  <p class="muted center" style="margin-top:4px">رتل · الإصدار ١.٠</p>
  ${tabs('gear')}`;
  return {
    html, mount() {
      $('#rplus').onclick = () => { S.settings.repeat = Math.min(6, S.settings.repeat + 1); save(); render(); };
      $('#rminus').onclick = () => { S.settings.repeat = Math.max(1, S.settings.repeat - 1); save(); render(); };
      $('#pause').onclick = () => { S.settings.pause = S.settings.pause === 7 ? 10 : (S.settings.pause === 10 ? 5 : 7); save(); render(); };
      $('#rem').onclick = () => { S.settings.reminder = !S.settings.reminder; save(); render(); };
      $('#reciter').onclick = () => toast('المنشاوي مرتل هو القارئ الوحيد في النسخة دي');
      $('#reset').onclick = () => {
        if (confirm('نصفّر البيانات التجريبية ونبدأ من صفحة ١؟')) {
          S = seedState(); S.completed = []; S.todayPage = 1; S.todayDone = false; S.todayStep = 1;
          S.scores = {}; S.words = []; S.review = []; S.streak = 0; S.longest = 0;
          save(); toast('اتصفّر — صفحة ١'); location.hash = '#/home'; render();
        }
      };
      (async () => {
        try {
          const all = (await REC.all()).sort((a, b) => b.ts - a.ts);
          const box = $('#reclist'); if (!box) return;
          $('#reccount').textContent = all.length ? `${ar(all.length)} تسجيل` : 'مفيش تسجيلات';
          if (!all.length) { box.innerHTML = '<p class="muted">لسه ما سمعتش حاجة.</p>'; return; }
          box.innerHTML = all.slice(0, 8).map(r => `<div class="li" style="padding:10px 0">
            <button class="pill" data-p="${r.id}">▶</button>
            <div class="t"><b style="font-size:13px">صفحة ${ar(r.page)} · ${fmtT(r.dur)}</b><span>${new Date(r.ts).toLocaleDateString('ar-EG')}</span></div>
            <button class="pill" data-d="${r.id}" style="color:#d8766c">امسح</button>
          </div>`).join('');
          $$('[data-p]').forEach(b => b.onclick = () => {
            const r = all.find(x => x.id === b.dataset.p);
            if (r) { const a = new Audio(URL.createObjectURL(r.blob)); a.play(); }
          });
          $$('[data-d]').forEach(b => b.onclick = async () => { await REC.del(b.dataset.d); render(); });
        } catch (e) { const box = $('#reclist'); if (box) box.innerHTML = '<p class="muted">مش قادر أقرا التسجيلات.</p>'; }
      })();
      $('#clearrec').onclick = async () => { await REC.clear(); toast('التسجيلات اتشالت'); render(); };
    }
  };
};

/* ---------- mic denied ---------- */
VIEWS.mic = function () {
  const html = `${hdr('التسجيل', 'محتاجين إذن الميكروفون', '#/home')}
  <div class="card center" style="padding:26px 18px">
    <div class="big-icon" style="background:#2a1512;color:#d8766c">${IC.micoff}</div>
    <h2 style="margin:0 0 8px;font-size:18px">مش قادرين نسمعك</h2>
    <p class="muted" style="margin:0">صلاحية الميكروفون مقفولة في إعدادات الموبايل. افتحها وهنرجعك لنفس الآية اللي وقفت عندها.</p>
  </div>
  <div class="card">
    <div class="row-head"><h2 style="font-size:14px">إزاي تفتحها</h2></div>
    <div class="li" style="padding:8px 0"><span class="chip gold">١</span><div class="t"><span style="color:var(--txt);font-size:13px">افتح إعدادات الموبايل</span></div></div>
    <div class="li" style="padding:8px 0"><span class="chip gold">٢</span><div class="t"><span style="color:var(--txt);font-size:13px">اختار «رتل» من قايمة التطبيقات</span></div></div>
    <div class="li" style="padding:8px 0;border:none"><span class="chip gold">٣</span><div class="t"><span style="color:var(--txt);font-size:13px">شغّل «الميكروفون» وارجع</span></div></div>
  </div>
  <button class="btn primary" id="openset">افتح الإعدادات</button>
  <a class="btn ghost" href="#/s/${S.todayPage}/listen" style="margin-top:10px">كمّل استماع بس</a>
  <div class="note" style="margin-top:14px">ليه محتاجين الميكروفون؟ عشان نسمع تسميعك ونشيل تسجيلك على موبايلك، ومش بيطلع منه حاجة.</div>
  ${tabs('book')}`;
  return { html, mount() {
    const b = $('#openset');
    if (b) b.onclick = () => toast('افتح إعدادات الموبايل ← رتل ← شغّل الميكروفون');
  } };
};

/* ---------- other states ---------- */
VIEWS.states = function () {
  const html = `${hdr('حالات تانية', '٣ حالات من التسميع', '#/settings')}
  <div class="card">
    <div class="row-head"><span class="chip gold">١</span><h2 style="font-size:14px;margin-inline-end:auto">مسمعناش حاجة</h2><span class="chip orange">التسجيل فيه سكوت</span></div>
    <p class="muted" style="margin:0 0 10px">قرّب الموبايل شوية واقرا بصوت أعلى، أو اسمع الآية الأول وبعدين سمّع.</p>
    <div class="btn-row"><a class="btn ghost sm" href="#/s/${S.todayPage}/listen">اسمع الآية</a><a class="btn primary sm" href="#/s/${S.todayPage}/record">سجّل تاني</a></div>
  </div>
  <div class="card">
    <div class="row-head"><span class="chip gold">٢</span><h2 style="font-size:14px;margin-inline-end:auto">النتيجة لسه ما وصلتش</h2><span class="chip grey">${IC.refresh.replace('<svg', '<svg style="width:14px;height:14px;stroke:#9b9b9b;fill:none;stroke-width:1.7"')}</span></div>
    <p class="muted" style="margin:0 0 10px">تسجيلك محفوظ. ابعت التسجيل من تاني وهنرجعلك النتيجة.</p>
    <a class="btn ghost sm" href="#/s/${S.todayPage}/result">افتح النتيجة</a>
  </div>
  <div class="card">
    <div class="row-head"><span class="chip gold">٣</span><h2 style="font-size:14px;margin-inline-end:auto">مفيش نت دلوقتي</h2><span class="chip grey">${IC.wifi.replace('<svg', '<svg style="width:14px;height:14px;stroke:#9b9b9b;fill:none;stroke-width:1.7"')}</span></div>
    <p class="muted" style="margin:0 0 10px">الصوت محتاج نت. تسجيلك محفوظ على الموبايل وهتلاقي النتيجة هنا أول ما النت يرجع.</p>
    <a class="btn ghost sm" href="#/home">تمام، هستنى النت</a>
  </div>
  <p class="muted center">في كل الحالات، تسجيلك وتقدمك بيتحفظوا على الموبايل.</p>
  ${tabs('book')}`;
  return { html };
};

/* ---------- hidden test ---------- */
VIEWS.hidden = function (parts) {
  const p = Math.min(PAGES, Math.max(1, +parts[0] || S.todayPage));
  const v = verses(p);
  const first = v[0];
  const cut = first ? (lineTop(first[1][1]) + G_PITCH) * 100 : 30;
  const html = `${hdr('التسميع المخفي', `${surahLabel(p)} · الآية ${ar(ayahNo(first[0]))} من ${ar(v.length)}`, '#/home')}
  ${stepsBar(3)}
  <div class="pagebox" style="position:relative;--pgmax:430px">
    <img src="${IMG(p)}" alt="صفحة ${ar(p)}">
    <div style="position:absolute;left:0;right:0;bottom:0;top:${cut}%;background:rgba(8,8,8,.93);backdrop-filter:blur(3px);border-radius:0 0 14px 14px"></div>
  </div>
  <div class="card">
    <div class="row-head" style="margin:0"><b style="font-size:13.5px">الآية ١ ظاهرة والباقي مخفي</b>
      <span class="chip gold">${IC.eye.replace('<svg', '<svg style="width:14px;height:14px;stroke:#e3c27e;fill:none;stroke-width:1.7"')}</span></div>
    <p class="muted" style="margin:6px 0 0;font-size:12px">سمّع من حفظك، ولو وقفت سمع أول كلمة بس</p>
  </div>
  <div class="btn-row" style="margin-bottom:10px">
    <button class="btn primary" id="h1">اسمع أول كلمة</button>
    <button class="btn ghost" id="h2">اسمع الآية</button>
  </div>
  <a class="btn primary" href="#/s/${p}/record">ابدأ التسميع</a>
  <p class="muted" style="margin:14px 0 6px;font-size:11.5px">الآية ١ من ${ar(v.length)}</p>
  <div class="note" style="margin:0 0 10px">التسميع المخفي بيتشغّل بعد ما تخلّص الاستماع والترديد، ومش بياخد من رصيد المراجعة.</div>
  <a class="btn ghost sm" href="#/home" style="max-width:120px;margin-bottom:8px">اعرف أكتر</a>
  ${tabs('book')}`;
  return {
    html, mount() {
      $('#h1').onclick = () => toast('بنسمّعك أول الآية');
      $('#h1').onclick = () => playOne(first[0]);
      $('#h2').onclick = () => playOne(first[0]);
    }
  };
};
