'use strict';
/* ============ views: mushaf page, listen, repeat, record, result ============ */

const Sess = { page: null, last: null, rec: null };

function pageKeys(p) { return verses(p).map(v => v[0]); }
function ayahNo(key) { return +key.split(':')[1]; }

function pageNav(p) {
  return `<div class="pg-nav">
    <button id="next" ${p >= PAGES ? 'disabled' : ''}>${IC.fwd}</button>
    <span class="lbl">صفحة ${ar(p)} · الجزء ${ar(juzOf(p))}</span>
    <button id="prev" ${p <= 1 ? 'disabled' : ''}>${IC.back}</button>
  </div>`;
}
function wirePageNav(p) {
  const nx = $('#next'), pv = $('#prev');
  if (nx) nx.onclick = () => { if (p < PAGES) location.hash = '#/page/' + (p + 1); };
  if (pv) pv.onclick = () => { if (p > 1) location.hash = '#/page/' + (p - 1); };
  const box = $('#pagebox');
  if (box) {
    let x0 = null;
    box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', e => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (dx > 60 && p < PAGES) location.hash = '#/page/' + (p + 1);
      else if (dx < -60 && p > 1) location.hash = '#/page/' + (p - 1);
      x0 = null;
    }, { passive: true });
  }
}

/* ---------- page reader ---------- */
VIEWS.page = function (parts) {
  const p = Math.min(PAGES, Math.max(1, +parts[0] || S.todayPage));
  const v = verses(p);
  const ay = v.length ? ayahNo(v[0][0]) : 1;
  const html = `${hdr(`الصفحة ${ar(p)}`, `${surahLabel(p)} · ${ar(v.length)} آية`, '#/home')}
  ${stepsBar(S.todayPage === p ? (S.todayDone ? 5 : (S.todayStep || 1)) : 1, null)}
  ${pageBox(p, { highlight: 1, big: true, badge: `${ar(1)} من ${ar(v.length)}` })}
  <div class="player">
    <button class="play" id="pp">${IC.play}</button>
    <div class="info"><b>الآية ${ar(ay)} · المنشاوي</b><div class="bar"><i id="pbar"></i></div><span id="pstate">الصوت من النت · الجزء ${ar(juzOf(p))}</span></div>
    <div class="side"><button class="pill" id="prep">${ar(S.settings.repeat)} مرات</button><button class="pill" id="pagain">أعد</button></div>
  </div>
  <a class="btn primary" id="go" href="#/s/${p}/listen">ابدأ الاستماع</a>
  ${tabs('book')}`;
  return {
    html, mount() {
      wirePageNav(p);
      const keys = pageKeys(p);
      let endedAt = -1;
      const sync = playerSync(p, v, {
        repeat: S.settings.repeat,
        endLabel: (k) => `خلصت الآية ${ar(ayahNo(k))} · اضغط ▶ للتالي`,
        doneLabel: 'خلصت الصفحة',
        onAyahEnd: (k, i) => { endedAt = i; }
      });
      const start = (from) => {
        PB.start(keys, Object.assign({}, sync, { repeat: S.settings.repeat, stopAtAyah: true, from: from || 0 }));
        setPlayIcon(true);
      };
      $('#pp').onclick = () => {
        if (PB.on) { setPlayIcon(PB.toggle() === 'playing'); return; }
        if (endedAt >= 0) { const i = endedAt; endedAt = -1; if (!PB.resumeNext()) start(0); else setPlayIcon(true); return; }
        start(0);
      };
      $('#pagain').onclick = () => { if (PB.on) PB.restart(); else start(); };
      $('#prep').onclick = () => {
        S.settings.repeat = S.settings.repeat === 3 ? 5 : (S.settings.repeat === 5 ? 2 : 3);
        save(); $('#prep').textContent = `${ar(S.settings.repeat)} مرات`;
        if (PB.on) start();
      };
      $('#go').onclick = () => { start(); };
    }
  };
};

/* ---------- session steps ---------- */
VIEWS.s = function (parts) {
  const p = Math.min(PAGES, Math.max(1, +parts[0] || S.todayPage));
  const step = parts[1] || 'listen';
  if (step === 'listen') return viewListen(p);
  if (step === 'repeat') return viewRepeat(p);
  if (step === 'record') return viewRecord(p);
  if (step === 'result') return viewResult(p);
  return viewListen(p);
};

function viewListen(p) {
  const v = verses(p);
  const html = `${hdr('الاستماع', `الآية ١ من ${ar(v.length)}`, '#/page/' + p)}
  ${stepsBar(1, null)}
  ${pageBox(p, { highlight: 1, badge: `${ar(1)} من ${ar(v.length)}` })}
  <div class="player">
    <button class="play" id="pp">${IC.play}</button>
    <div class="info"><b>المنشاوي · مرتل</b><div class="bar"><i id="pbar"></i></div><span id="pstate">الآية ١ · التكرار ١ من ${ar(S.settings.repeat)}</span></div>
    <div class="side"><button class="pill" id="pagain">أعد</button></div>
  </div>
  <div class="row-head" style="margin:2px 2px 8px"><span class="muted">تكرار</span></div>
  <div style="display:flex;gap:6px;margin-bottom:14px">
    ${[1, 2, 3, 5, 6].map(n => `<button class="pill ${S.settings.repeat === n ? 'on' : ''}" data-rep="${n}" style="flex:1;justify-content:center">${n === 1 ? 'مرة' : n === 2 ? 'مرتين' : ar(n) + ' مرات'}</button>`).join('')}
  </div>
  <a class="btn primary" id="next" href="#/s/${p}/repeat">ابدأ الترديد</a>
  ${tabs('book')}`;
  return {
    html, mount() {
      const keys = pageKeys(p);
      let endedAt = -1;
      const sync = playerSync(p, v, {
        repeat: S.settings.repeat,
        endLabel: (k) => `خلصت الآية ${ar(ayahNo(k))} · اضغط ▶ للتالي`,
        doneLabel: 'خلصت الصفحة',
        onAyahEnd: (k, i) => { endedAt = i; }
      });
      const start = (from) => {
        PB.start(keys, Object.assign({}, sync, { repeat: S.settings.repeat, stopAtAyah: true, from: from || 0 }));
        setPlayIcon(true);
      };
      if (!PB.on) start(0); else setPlayIcon(true);
      $('#pp').onclick = () => {
        if (PB.on) { setPlayIcon(PB.toggle() === 'playing'); return; }
        if (endedAt >= 0) { endedAt = -1; if (!PB.resumeNext()) start(0); else setPlayIcon(true); return; }
        start(0);
      };
      $('#pagain').onclick = () => { if (PB.on) PB.restart(); else start(); };
      $$('[data-rep]').forEach(b => b.onclick = () => {
        S.settings.repeat = +b.dataset.rep; save();
        $$('[data-rep]').forEach(x => x.classList.toggle('on', x === b));
        start(0);
      });
      $('#next').onclick = () => { S.todayStep = Math.max(S.todayStep || 1, 2); save(); };
    }
  };
}

function viewRepeat(p) {
  const v = verses(p);
  const html = `${hdr('الترديد', 'دورك · الآية ١', '#/s/' + p + '/listen')}
  ${stepsBar(2, null)}
  ${pageBox(p, { highlight: 1, h: 500, badge: `${ar(1)} من ${ar(v.length)}` })}
  <div class="card" style="text-align:center;padding:14px 16px">
    <div class="row-head" style="margin:0 0 4px"><span class="muted">اقرأ الآية بصوت عالي</span>
      </div>
    <div style="display:flex;align-items:center;justify-content:center;gap:16px;margin:6px 0 4px">
      <div class="ring" id="ring" style="--p:0deg"><div class="in"><b id="cd">${ar(S.settings.pause)}</b><span>ثواني</span></div></div>
      <div style="text-align:right">
        <div class="muted" style="font-size:12px">الآية</div>
        <div style="font-size:22px;font-weight:600" id="ayno">١</div>
        <div class="segs" id="dots" style="width:90px">${Array.from({ length: S.settings.repeat }).map(() => '<i></i>').join('')}</div>
      </div>
    </div>
    <p class="muted" style="margin:6px 0 0;font-size:11.5px">العدّاد بيمشي لوحده، ولما يخلص بنكمل على اللي بعدها</p>
  </div>
  <div class="btn-row" style="margin-bottom:10px">
    <button class="btn primary" id="done">خلّصت — كمّل</button>
    <button class="btn ghost" id="again" style="max-width:120px">اسمع تاني</button>
  </div>
  </div>
  <div style="display:flex;align-items:center;gap:6px;margin-top:2px">
    <span class="muted" style="font-size:11.5px;white-space:nowrap">وقفة الترديد</span>
    <button class="pill ${!S.settings.autoPause ? 'on' : ''}" data-pause="7" style="flex:1;justify-content:center">${ar(7)} ثواني</button>
    <button class="pill ${S.settings.autoPause ? 'on' : ''}" data-pause="0" style="flex:1;justify-content:center">تلقائي</button>
  </div>
  ${tabs('book')}`;
  return {
    html, mount() {
      const keys = pageKeys(p);
      let ai = 0;
      let cdTimer = null;
      const ring = $('#ring');
      const setRing = pct => { if (ring) ring.style.background = `conic-gradient(var(--gold) ${pct * 360}deg, #2a2a2a 0deg)`; };
      const start = () => {
        PB.start([keys[Math.min(ai, keys.length - 1)]], {
          repeat: S.settings.repeat,
          gap: S.settings.autoPause ? 3 : S.settings.pause,
          onAyah: (k, i, r) => {
            const an = $('#ayno'); if (an) an.textContent = ar(ayahNo(k));
            const hw = $('#hlw'); if (hw) hw.style.opacity = '0';
            const vv = v[Math.min(ai, v.length - 1)];
            if (vv) { const e = $('#hl'); if (e) { e.style.top = ((lineTop(vv[1][0]) - 0.006) * 100) + '%'; e.style.height = (((vv[1][1] - vv[1][0] + 1) * G_PITCH + 0.012) * 100) + '%'; } }
            const dots = $$('#dots i'); dots.forEach((d, j) => d.classList.toggle('done', j < r));
            clearInterval(cdTimer); const cd = $('#cd'); if (cd) cd.textContent = ar(S.settings.pause); setRing(0);
          },
          onPause: (sec) => {
            let left = Math.round(sec);
            const cd = $('#cd');
            setRing(0);
            clearInterval(cdTimer);
            cdTimer = setInterval(() => {
              left--;
              const c2 = $('#cd'); if (c2) c2.textContent = ar(Math.max(0, left));
              setRing(1 - Math.max(0, left) / sec);
              if (left <= 0) clearInterval(cdTimer);
            }, 1000);
            if (cd) cd.textContent = ar(left);
          },
          onDone: () => { clearInterval(cdTimer); toast('خلصت الصفحة — يلا نسمّع'); location.hash = '#/s/' + p + '/record'; },
          onError: () => toast('مفيش نت أو الصوت مش راضي يحمّل')
        });
      };
      if (!PB.on) start();
      $('#again').onclick = () => { clearInterval(cdTimer); start(); };
      const nextAyah = () => { ai = Math.min(ai + 1, keys.length - 1); clearInterval(cdTimer); start(); };
      const nx = $('#nextayah'); if (nx) nx.onclick = nextAyah;
      $('#done').onclick = () => { PB.stop(); S.todayStep = Math.max(S.todayStep || 1, 3); save(); location.hash = '#/s/' + p + '/record'; };
      $$('[data-pause]').forEach(b => b.onclick = () => {
        S.settings.autoPause = b.dataset.pause === '0'; S.settings.pause = S.settings.autoPause ? 3 : 7; save();
        $$('[data-pause]').forEach(x => x.classList.toggle('on', x === b));
        start();
      });
    }
  };
};

/* ---------- record ---------- */
const Rec = { stream: null, rec: null, chunks: [], t0: 0, timer: null, ac: null, raf: null, analyser: null, running: false };

async function stopRecStream() {
  if (Rec.stream) { Rec.stream.getTracks().forEach(t => t.stop()); Rec.stream = null; }
  if (Rec.ac) { try { Rec.ac.close(); } catch (e) { } Rec.ac = null; }
  if (Rec.raf) { cancelAnimationFrame(Rec.raf); Rec.raf = null; }
  clearInterval(Rec.timer); Rec.timer = null; Rec.running = false;
}

function viewRecord(p) {
  const v = verses(p);
  const html = `${hdr('التسميع', `الآية ١ من ${ar(v.length)}`, '#/s/' + p + '/repeat')}
  ${stepsBar(3)}
  <div class="pagebox veiled" id="pagebox" style="position:relative">
    <img src="${IMG(p)}" alt="صفحة مخفية" id="pageimg">
    <div class="veil">
      <div class="eye">${IC.eyeoff.replace('<svg', '<svg style="width:20px;height:20px;stroke:#e3c27e;fill:none;stroke-width:1.6"')}</div>
      <h4>الصفحة مخفية</h4>
      <p>سمّع من حفظك</p>
      <button class="btn ghost" id="show" style="height:36px;font-size:12.5px">وريني الصفحة</button>
    </div>
  </div>
  <div class="card" style="text-align:center">
    <div class="timer" id="timer">٠:٠٠</div>
    <div class="muted" id="recstate" style="margin-top:2px">مستنيين ما تبدأ</div>
    <div class="wave" id="wave">${Array.from({ length: 28 }).map(() => '<i></i>').join('')}</div>
    <button class="btn primary" id="go">${IC.mic.replace('<svg', '<svg style="width:17px;height:17px;stroke:#241a07;fill:none;stroke-width:1.8"')} ابدأ التسميع</button>
    <p class="muted" style="margin:8px 0 0;font-size:11.5px">الميكروفون بيقفل لوحده بعد التسليم</p>
  </div>
  <div class="card">
    <div class="row-head" style="margin-bottom:6px"><span class="muted">التسجيل مقابل طول الصفحة</span><span class="muted" id="pct">٠٪</span></div>
    <div class="segs" id="segs">${Array.from({ length: 12 }).map(() => '<i></i>').join('')}</div>
    <p class="muted" style="margin:8px 0 0;font-size:11px">النسخة دي مش بتعرف تحدد الآيات اللي سمعتها، فالمؤشر ده تقدير من طول تسجيلك.</p>
  </div>
  ${tabs('book')}`;
  return {
    html, mount() {
      const show = $('#show');
      show.onclick = () => {
        const box = $('#pagebox');
        box.classList.toggle('veiled');
        show.textContent = box.classList.contains('veiled') ? 'وريني الصفحة' : 'اخفي الصفحة';
      };
      const wave = $$('#wave i');
      let started = false;
      const btn = $('#go');
      btn.onclick = async () => {
        if (!started) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
            Rec.stream = stream;
            const types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
            const mt = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
            Rec.rec = mt ? new MediaRecorder(stream, { mimeType: mt }) : new MediaRecorder(stream);
            Rec.chunks = [];
            Rec.rec.ondataavailable = e => { if (e.data && e.data.size) Rec.chunks.push(e.data); };
            Rec.rec.onstop = async () => {
              const blob = new Blob(Rec.chunks, { type: Rec.rec.mimeType || 'audio/mp4' });
              const dur = (Date.now() - Rec.t0) / 1000;
              await stopRecStream();
              const rec = { id: 'r' + Date.now(), page: p, ts: Date.now(), dur, blob };
              Sess.last = { url: URL.createObjectURL(blob), dur, blob };
              try { await REC.add(rec); } catch (e) { }
              location.hash = '#/s/' + p + '/result';
            };
            Rec.rec.start();
            Rec.t0 = Date.now(); Rec.running = true;
            started = true;
            btn.innerHTML = 'إيقاف وتسليم';
            btn.classList.remove('primary'); btn.classList.add('danger');
            $('#recstate').textContent = 'بيسجل دلوقتي';
            Rec.timer = setInterval(() => {
              const el = $('#timer'); if (el) el.textContent = fmtT((Date.now() - Rec.t0) / 1000);
            }, 250);
            try {
              Rec.ac = new (window.AudioContext || window.webkitAudioContext)();
              const src = Rec.ac.createMediaStreamSource(stream);
              Rec.analyser = Rec.ac.createAnalyser(); Rec.analyser.fftSize = 64;
              src.connect(Rec.analyser);
              const data = new Uint8Array(Rec.analyser.frequencyBinCount);
              const draw = () => {
                Rec.analyser.getByteFrequencyData(data);
                wave.forEach((b, i) => { const val = data[i % data.length] / 255; b.style.height = (6 + val * 34) + 'px'; });
                Rec.raf = requestAnimationFrame(draw);
              };
              draw();
            } catch (e) { }
          } catch (err) {
            location.hash = '#/mic';
          }
          return;
        }
        // stop
        try { Rec.rec.stop(); } catch (e) { location.hash = '#/s/' + p + '/result'; }
        btn.disabled = true;
        $('#recstate').textContent = 'بيحفظ تسجيلك…';
      };
    }
  };
};

/* ---------- result ---------- */
VIEWS.result = function (parts) {
  return viewResult(Math.min(PAGES, Math.max(1, +parts[0] || S.todayPage)));
};

function viewResult(p) {
  const last = Sess.last;
  const words = S.words.filter(w => w.page === p);
  const html = `${hdr('نتيجة التسميع', `${surahLabel(p)} · الصفحة ${ar(p)}`, '#/home')}
  ${stepsBar(4)}
  <div class="card">
    <div style="display:flex;align-items:center;gap:16px">
      <div class="ring" style="background:conic-gradient(var(--gold) 320deg,#2a2a2a 0deg)">
        <div class="in"><b>${last ? fmtT(last.dur) : '—'}</b><span>مدة التسجيل</span></div>
      </div>
      <div style="flex:1">
        <span class="chip gold">${last ? 'التسجيل محفوظ' : 'مفيش تسجيل'}</span>
        <p style="margin:8px 0 0;font-size:13px;line-height:1.6">${last ? 'تسميعك اتسجل واتحفظ على الموبايل.' : 'لسه ما سمعتش الصفحة.'}</p>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:7px;margin:12px 0 0">
      <span class="muted" style="font-size:11.5px">التقييم التلقائي لسه مش في النسخة دي — التسجيل بيتحفظ على موبايلك</span>
      <span class="chip grey" style="padding:1px 7px;font-size:11px">i</span>
    </div>
  </div>

  <div class="player">
    <button class="play" id="playrec">${IC.play}</button>
    <div class="info"><b>تسجيلي</b><span>${last ? fmtT(last.dur) + ' · صفحة ' + ar(p) : 'مفيش'}</span></div>
    <div class="side">
      <button class="pill" id="playsrc">اسمع الآية</button>
      <button class="pill" id="del" style="color:#d8766c">${IC.trash.replace('<svg', '<svg style="width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:1.7"')}</button>
    </div>
  </div>

  ${words.length ? `<div class="sec"><h3>كلمات محتاجة تثبيت</h3><a href="#/words">شوف الكل · ${ar(S.words.length)}</a></div>
  ${words.map(w => `<div class="wordcard">
    <div class="crop"><img src="${w.img}" alt="كلمة"></div>
    <div class="wmeta"><div class="l"><b>${wordLabel(w.page, w.key, w.w, w.n)}</b><span>${surahLabel(w.page)}</span></div>
      <div style="display:flex;gap:6px"><button class="mini" data-redo="${w.key}">أعد</button><button class="mini" data-play="${w.key}">اسمع</button></div></div>
  </div>`).join('')}` : ''}

  <div class="btn-row">
    <button class="btn ghost" id="redo" style="max-width:130px">أعد التسميع</button>
    <button class="btn primary" id="finish">خلصت النهاردة</button>
  </div>
  ${tabs('home')}`;
  return {
    html, mount() {
      let a = null;
      $('#playrec').onclick = () => {
        if (!last) return toast('مفيش تسجيل');
        if (!a) { a = new Audio(last.url); a.addEventListener('ended', () => setPlayIcon(false)); }
        if (a.paused) { a.play(); setPlayIcon(true); } else { a.pause(); setPlayIcon(false); }
      };
      $('#playsrc').onclick = () => { PB.start(pageKeys(p), { repeat: 1 }); };
      $('#del').onclick = async () => {
        if (a) { a.pause(); a = null; }
        Sess.last = null;
        const all = await REC.all();
        for (const r of all) if (r.page === p) await REC.del(r.id);
        toast('التسجيل اتشال'); render();
      };
      $$('[data-play]').forEach(b => b.onclick = () => playOne(b.dataset.play));
      $$('[data-redo]').forEach(b => b.onclick = () => { location.hash = '#/s/' + p + '/record'; });
      $('#redo').onclick = () => { location.hash = '#/s/' + p + '/record'; };
      $('#finish').onclick = () => {
        if (!S.completed.includes(p)) S.completed.push(p);
        S.completed.sort((x, y) => x - y);
        if (S.todayPage === p) { S.todayDone = false; S.todayStep = 1; S.todayPage = Math.min(PAGES, p + 1); }
        S.streak += 1; S.longest = Math.max(S.longest, S.streak);
        S.stage = { d1: true, d3: true, d7: true, d30: false };
        S.review = (S.review || []).filter(r => r.page !== p);
        save(); toast('تمام — الصفحة اتسجلت'); location.hash = '#/home';
      };
    }
  };
}
