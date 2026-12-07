/* ختمة — group khatma (local, single device for now) */
'use strict';

const uid = () => Math.random().toString(36).slice(2, 8);
const newCode = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...Array(6)].map(() => A[Math.floor(Math.random() * A.length)]).join('');
};

function viewKhatmaList(root, arg) {
  if (arg === 'new') return viewKhatmaNew(root);
  if (arg) return viewKhatmaBoard(root, arg);

  const wrap = el('div', 'pad');
  wrap.innerHTML = `<div class="top"><div><h1>ختماتي</h1><div class="sub">${S.khatmas.length ? ar(S.khatmas.length) + ' ختمة' : 'ابدأ أول ختمة'}</div></div>
      <div class="row g8"><button class="iconbtn" id="kJoin" title="انضم بكود">+</button></div></div>
    <div class="row g8" style="margin:10px 0 12px">
      <button class="btn primary" id="kNew" style="flex:1">إنشاء ختمة</button>
      <button class="btn ghost" id="kJoin2" style="flex:1">الانضمام بكود</button>
    </div>`;
  root.appendChild(wrap);

  if (!S.khatmas.length) {
    const e = el('div', 'empty');
    e.innerHTML = 'لا توجد ختمة بعد.<br>أنشئ ختمة، ثم شارك الكود مع أهلك أو أصدقائك ليقسم كل واحد جزأه.';
    wrap.appendChild(e);
  } else {
    S.khatmas.forEach(k => wrap.appendChild(khatmaCard(k)));
  }
  wrap.style.paddingBottom = '20px';
  $('#kNew', wrap).onclick = () => { location.hash = '#/khatma/new'; };
  const join = () => {
    const code = (prompt('أدخل كود الختمة') || '').trim().toUpperCase();
    if (!code) return;
    const k = S.khatmas.find(x => x.code === code);
    if (k) location.hash = '#/khatma/' + k.id;
    else toast('لا توجد ختمة بهذا الكود على هذا الجهاز');
  };
  $('#kJoin', wrap).onclick = join;
  $('#kJoin2', wrap).onclick = join;
}

function viewKhatmaNew(root) {
  const wrap = el('div', 'pad');
  wrap.innerHTML = `<div class="top"><button class="iconbtn" id="nBack">›</button><div><h1>ختمة جديدة</h1><div class="sub">قسّم الأجزاء على من تحب</div></div><span></span></div>
    <div class="card" style="padding:14px;margin-top:8px">
      <label>اسم الختمة</label><input id="nName" placeholder="ختمة العائلة" value="">
      <label>أعضاء الختمة (اسم في كل سطر)</label>
      <textarea id="nMembers" rows="4" style="font-family:Cairo;font-size:13.5px;padding:12px;border-radius:14px;border:1px solid rgba(12,59,49,.14);background:#FFFCF5;width:100%">مريم
سارة
نور</textarea>
      <label>مدة الختمة</label>
      <select id="nDays"><option value="30">٣٠ يوماً</option><option value="14">أسبوعان</option><option value="7">أسبوع</option><option value="60">شهران</option></select>
      <button class="btn primary" id="nCreate" style="margin-top:14px">إنشاء الختمة</button>
    </div>
    <div class="small muted" style="padding:12px 4px;line-height:1.9">يُقسَّم القرآن إلى ٣٠ جزءاً. كل عضو يحجز جزأه، وعندما يُتمّه يظهر للجميع.</div>`;
  root.appendChild(wrap);
  $('#nBack', wrap).onclick = () => { location.hash = '#/khatma'; };
  $('#nCreate', wrap).onclick = () => {
    const name = ($('#nName').value || 'ختمة').trim();
    const members = ($('#nMembers').value || '').split('\n').map(s => s.trim()).filter(Boolean);
    const days = +$('#nDays').value;
    const k = {
      id: uid(), code: newCode(), name,
      members: [{ id: 'me', name: S.name }, ...members.map(m => ({ id: uid(), name: m }))],
      juz: {}, end: addDays(dayKey(), days), created: dayKey(),
    };
    S.khatmas.unshift(k); save();
    location.hash = '#/khatma/' + k.id;
  };
}

function viewKhatmaBoard(root, id) {
  const k = S.khatmas.find(x => x.id === id);
  if (!k) { location.hash = '#/khatma'; return; }
  const done = Object.values(k.juz).filter(v => v.status === 'done').length;
  const pct = Math.round(done / 30 * 100);
  const mine = Object.entries(k.juz).filter(([, v]) => v.by === 'me');
  const wrap = el('div', 'pad');

  wrap.innerHTML = `<div class="top">
      <button class="iconbtn" id="bBack">›</button>
      <div style="flex:1"><h1>${k.name}</h1><div class="sub">تُختم بإذن الله ${fmtShort.format(new Date(k.end + 'T12:00:00Z'))}</div></div>
      <div class="chip">${k.code}</div>
    </div>`;

  const hero = el('div', 'hero');
  hero.style.marginTop = '6px';
  hero.innerHTML = `<div class="arc"></div>
    <div class="row sp" style="position:relative">
      <div>
        <div style="font-size:11px;color:#C6A15B;font-weight:800">تقدّم الختمة</div>
        <div class="row g6" style="align-items:baseline;margin-top:4px"><div style="font-size:26px;font-weight:800">${ar(done)}</div><div style="font-size:13px;color:#BFD3CB">من ٣٠ جزءاً</div></div>
        <div style="font-size:11.5px;color:#BFD3CB;margin-top:4px">متبقٍ ${ar(30 - done)} أجزاء</div>
      </div>
      <div style="text-align:left"><div style="font-size:30px;font-weight:800;color:#E9CE93;line-height:1">${ar(pct)}٪</div><div style="font-size:10px;color:#BFD3CB;margin-top:4px">أُنجز</div></div>
    </div>
    <div style="height:8px;border-radius:6px;background:rgba(255,255,255,.13);margin-top:12px;overflow:hidden"><div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#C6A15B,#EFD9A4)"></div></div>
    <div class="row g6" style="margin-top:12px">${k.members.slice(0, 5).map((m, i) => avatar(m.name, i)).join('')}
      <div class="av" id="bAdd" style="background:rgba(255,255,255,.12);color:#F3E7C8;border-color:rgba(255,255,255,.2);cursor:pointer">+</div>
    </div>`;
  wrap.appendChild(hero);

  const card = el('div', 'card');
  card.style.cssText = 'padding:14px 12px 12px;margin-top:12px';
  card.innerHTML = `<div class="row sp" style="padding:0 2px 10px"><div class="semi mid">أجزاء الختمة</div>
      <div class="row g10 tiny muted">
        <span class="row g6"><i style="width:9px;height:9px;border-radius:3px;background:#12594A;display:block"></i>مكتمل</span>
        <span class="row g6"><i style="width:9px;height:9px;border-radius:3px;background:#F3EBD9;border:1px solid #DCC79A;display:block"></i>جارٍ</span>
        <span class="row g6"><i style="width:9px;height:9px;border-radius:3px;background:#F7F2E6;border:1px dashed #D8CDB4;display:block"></i>متاح</span>
      </div></div><div class="grid30" id="bGrid"></div>`;
  wrap.appendChild(card);

  const grid = card.querySelector('#bGrid');
  for (let j = 1; j <= 30; j++) {
    const v = k.juz[j] || { status: 'free' };
    const mineJ = v.by === 'me';
    const cls = v.status === 'done' ? 'done' : (mineJ ? 'mine' : (v.status === 'taken' ? 'taken' : ''));
    const cell = el('div', 'jz ' + cls, ar(j));
    if (v.status === 'taken' && !mineJ) {
      const m = k.members.find(x => x.id === v.by);
      cell.title = m ? m.name : '';
      cell.style.fontSize = '11px';
    }
    cell.onclick = () => onJuz(k, j, v, mineJ);
    grid.appendChild(cell);
  }

  // members progress
  const memCard = el('div', 'card');
  memCard.style.cssText = 'padding:6px 14px 10px;margin-top:12px';
  const rows = k.members.map(m => {
    const js = Object.entries(k.juz).filter(([, v]) => v.by === m.id);
    const dn = js.filter(([, v]) => v.status === 'done').length;
    const cur = js.find(([, v]) => v.status === 'taken');
    const status = dn ? 'أتمّ ' + juzN(dn) : (cur ? 'يقرأ الآن' : 'لم يبدأ');
    const color = dn ? '#0F6B57' : (cur ? '#8A6A2A' : '#9AA69F');
    return `<div class="row g10" style="padding:8px 0;border-bottom:1px solid rgba(12,59,49,.06)">
      ${avatar(m.name, k.members.indexOf(m))}
      <div style="flex:1">
        <div class="row sp"><div style="font-size:12.5px;font-weight:800">${m.name}${m.id === 'me' ? ' (أنت)' : ''}</div><div class="tiny" style="color:${color};font-weight:800">${status}</div></div>
        <div class="tiny muted" style="margin:2px 0 5px">${cur ? 'الجزء ' + ar(cur[0]) : (js.length ? js.map(([n]) => ar(n)).join('، ') : 'لم يحجز بعد')}</div>
        <div class="bar" style="height:5px"><i style="width:${Math.round(dn / 30 * 100)}%;background:${color}"></i></div>
      </div></div>`;
  }).join('');
  memCard.innerHTML = `<div class="row sp" style="padding:10px 0 4px"><div class="semi mid">الأعضاء</div><div class="tiny muted">${ar(k.members.length)} أعضاء</div></div>${rows}`;
  wrap.appendChild(memCard);

  const myTaken = Object.entries(k.juz).find(([, v]) => v.by === 'me' && v.status === 'taken');
  const actions = el('div', 'row g8');
  actions.style.cssText = 'margin:12px 0 18px';
  actions.innerHTML = `<button class="btn ghost" id="bShare" style="flex:1">مشاركة الكود</button>
    ${myTaken
      ? `<button class="btn primary" id="bRead" style="flex:1.3">اقرأ الجزء ${ar(myTaken[0])}</button>`
      : `<button class="btn primary" id="bReserve" style="flex:1.3">احجز لي جزءاً</button>`}`;
  wrap.appendChild(actions);

  root.appendChild(wrap);
  $('#bBack', wrap).onclick = () => { location.hash = '#/khatma'; };
  $('#bAdd', wrap).onclick = () => {
    const n = (prompt('اسم العضو') || '').trim();
    if (!n) return; k.members.push({ id: uid(), name: n }); save(); nav();
  };
  $('#bShare', wrap).onclick = async () => {
    const txt = `انضم إلى ختمة «${k.name}» بكود ${k.code}`;
    if (navigator.share) { try { await navigator.share({ text: txt }); return; } catch (e) { } }
    try { await navigator.clipboard.writeText(k.code); toast('تم نسخ الكود ' + k.code); } catch (e) { toast('الكود: ' + k.code); }
  };
  if ($('#bRead', wrap)) $('#bRead', wrap).onclick = () => {
    const pg = Q.pages.find(p => p.juz.includes(+myTaken[0]));
    if (pg) location.hash = '#/read/' + pg.p;
  };
  $('#bReserve', wrap) && ($('#bReserve', wrap).onclick = () => {
    const free = [...Array(30)].map((_, i) => i + 1).find(j => !k.juz[j] || k.juz[j].status === 'free');
    if (!free) { toast('لا توجد أجزاء متاحة'); return; }
    k.juz[free] = { status: 'taken', by: 'me' }; save(); nav();
    toast('حجزت الجزء ' + ar(free));
  });
}

function onJuz(k, j, v, mineJ) {
  if (v.status === 'free' || !v.status) {
    k.juz[j] = { status: 'taken', by: 'me' }; save(); nav(); return;
  }
  if (mineJ && v.status === 'taken') {
    k.juz[j] = { status: 'done', by: 'me' }; save(); nav(); toast('تم إتمام الجزء ' + ar(j)); return;
  }
  if (mineJ && v.status === 'done') {
    k.juz[j] = { status: 'free' }; save(); nav(); return;
  }
  const m = k.members.find(x => x.id === v.by);
  toast('الجزء ' + ar(j) + ' مع ' + (m ? m.name : 'عضو آخر'));
}
