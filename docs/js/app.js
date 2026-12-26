/* Elementa Farms front desk: screens. Data and rules are in store.js (window.H). */
window.APP = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const I = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const { inr, fmt, fmtW, fmtL, today, addDays, nights } = H;
  const ST = () => H.state;
  const SET = () => H.settings();
  const T12 = () => H.time12(SET().checkTime);
  const inAt = b => H.time12(H.timeIn(b)), outAt = b => H.time12(H.timeOut(b));   // the times agreed for this booking
  const when = ts => new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const whenD = ts => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const typeName = t => (SET().types[t] || {}).name || t;
  const pax = b => `${b.adults} adult${b.adults > 1 ? 's' : ''}${b.children ? `, ${b.children} child${b.children > 1 ? 'ren' : ''}` : ''}`;
  const phone10 = p => H.digits(p).slice(-10);
  const statusChip = b => `<span class="chip ${b.status}">${esc(H.STATUS[b.status])}</span>`;

  let view = 'rooms', boardDate = today(), calStart = addDays(today(), -1), calDays = 14;
  let bkFilter = 'upcoming', bkQuery = '', gQuery = '', payPeriod = 'today', payMethod = 'all', payFrom = today(), payTo = today();

  /* ---------- toasts & modal ---------- */
  function toast(msg, kind = 'ok') {
    const t = document.createElement('div');
    t.className = 'toast ' + kind; t.innerHTML = `${I(kind === 'bad' ? 'alert' : 'check')}<span>${esc(msg)}</span>`;
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), kind === 'bad' ? 5200 : 3200);
  }
  const modal = $('#modal'), sheet = $('.sheet', modal);
  let onClose = null;
  function open(html, cls = '') {
    sheet.className = 'sheet ' + cls; sheet.innerHTML = html; modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const f = $('[autofocus]', sheet) || $('input, select, button', $('.sb', sheet) || sheet); if (f) setTimeout(() => f.focus({ preventScroll: true }), 30);
  }
  function close() { modal.hidden = true; sheet.innerHTML = ''; document.body.style.overflow = ''; const f = onClose; onClose = null; if (f) f(); }
  modal.addEventListener('mousedown', e => { if (e.target === modal) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) close(); });
  const head = (title, extra = '') => `<div class="sh"><h2 id="m-title">${title}</h2>${extra}<button class="icon-btn" type="button" data-x aria-label="Close">${I('x')}</button></div>`;
  sheet.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
  function guard(fn) { try { return fn(); } catch (err) { toast(err.message, 'bad'); return null; } }

  /* ---------- clock & notices ---------- */
  function tick() {
    const d = new Date();
    $('#clock').innerHTML = `<b>${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</b>${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · check-in/out ${T12()}`;
  }
  function notice() {
    const n = $('#notice'), s = ST();
    const days = s.backupAt ? Math.floor((Date.now() - s.backupAt) / 864e5) : null;
    const real = s.bookings.filter(b => !b.sample).length;
    if (real >= 1 && (days === null || days >= 3)) {
      n.innerHTML = `${I('down')}<span>${days === null ? 'No backup file yet.' : `Last backup ${days} days ago.`} Bookings are saved on this computer; keep a copy in case it is reset.</span><button class="btn sm" type="button" data-act="backup">${I('down')} Download backup</button>`;
      n.hidden = false;
    } else n.hidden = true;
  }

  /* ---------- routing ---------- */
  const VIEWS = { rooms: board, calendar, bookings, guests, payments, reports: () => window.HR.render($('#view')), settings };
  function route() {
    const v = (location.hash || '#rooms').slice(1);
    view = VIEWS[v] ? v : 'rooms';
    $$('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === view));
    render(); window.scrollTo(0, 0);
  }
  function render() { VIEWS[view](); notice(); }
  addEventListener('hashchange', route);

  /* =====================================================================
     ROOMS BOARD
     ===================================================================== */
  const BOX = {
    free: ['Free', 'leaf'], arriving: ['Arriving', 'in'], in: ['In house', 'bed'], due: ['Leaving today', 'out'],
    late: ['Late check-out', 'alert'], cleaning: ['Cleaning', 'broom'], blocked: ['Blocked', 'ban'],
  };
  function box(r, d) {
    const s = H.roomState(r.id, d), b = s.b, ty = H.typeOf(r), isT = d === today();
    let who = '', meta = '', bal = '';
    if (b) {
      who = esc(b.guest.name);
      const bl = H.bill(b);
      if (s.key === 'arriving') meta = `<span>${I('in')}${s.overdue ? `Was due ${fmt(b.from)}` : `${isT ? 'Today' : fmt(b.from)}, ${inAt(b)}`} · ${bl.nights} night${bl.nights > 1 ? 's' : ''}</span><span>${I('users')}${pax(b)}</span>`;
      else if (s.key === 'in') meta = `<span>${I('out')}Till ${fmtW(b.to)}, ${outAt(b)}</span><span>${I('users')}${pax(b)}</span>`;
      else meta = `<span>${I('clock')}${s.key === 'late' ? `Was due out ${b.to < d ? fmt(b.to) : ''} ${outAt(b)}` : `Leaving ${isT ? 'today' : fmt(b.to)}, ${outAt(b)}`}</span>${s.next ? `<span>${I('in')}Next: ${esc(s.next.guest.name)}</span>` : ''}`;
      if (isT || s.key !== 'arriving') bal = bl.due > 0 ? `<div class="bal owe">${inr(bl.due)} to collect</div>` : `<div class="bal ok">${I('check')} Paid ${inr(bl.paid)}</div>`;
    } else if (s.key === 'blocked') { who = esc(s.block.reason || 'Not available'); meta = `<span>${I('cal')}Till ${fmt(s.block.to)}</span>`; }
    else if (s.key === 'cleaning') { who = 'Needs cleaning'; meta = s.next ? `<span>${I('in')}Next: ${esc(s.next.guest.name)}, ${fmt(s.next.from)}</span>` : ''; }
    else { who = 'Free'; meta = s.next ? `<span>${I('cal')}Next: ${esc(s.next.guest.name)}, ${fmt(s.next.from)}</span>` : `<span class="muted">${d < today() ? 'Nobody stayed' : 'No bookings ahead'}</span>`; }
    const [label, ic] = BOX[s.key];
    return `<button class="rb ${s.key}" type="button" data-room="${r.id}" aria-label="Room ${esc(r.no)}, ${label}">
      <div class="top-line"><div><div class="no">${esc(r.no)}</div><div class="ty">${ty.note ? I('bath') : ''}${esc(ty.name)}</div></div><span class="chip ${s.key}">${I(ic)}${label}</span></div>
      <div class="who">${who}</div><div class="meta">${meta}</div>${bal}</button>`;
  }
  function board() {
    const d = boardDate, isT = d === today(), rooms = H.rooms();
    const st = rooms.map(r => H.roomState(r.id, d));
    const count = k => st.filter(s => s.key === k).length;
    const sold = rooms.filter(r => H.forRoom(r.id).some(b => H.ACTIVE.concat('out').includes(b.status) && b.from <= d && d < b.to)).length;
    const free = rooms.filter(r => !H.clash(r.id, d, addDays(d, 1))).length;
    const greet = isT ? (new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening') : fmtL(d);
    const types = Object.keys(SET().types);
    const groups = types.map(t => {
      const rs = rooms.filter(r => r.type === t); if (!rs.length) return '';
      const ty = SET().types[t];
      return `<section class="group"><div class="group-head"><h2>${esc(ty.name)} <em>rooms</em></h2><span class="muted">${rs.length} room${rs.length > 1 ? 's' : ''} · ${inr(ty.rate)} a night${ty.note ? ' · ' + esc(ty.note) : ''}</span></div>
        <div class="boxes">${rs.map(r => box(r, d)).join('')}</div></section>`;
    }).join('');
    const legend = Object.entries(BOX).map(([k, [l, ic]]) => `<span class="chip ${k}">${I(ic)}${l}</span>`).join('');
    $('#view').innerHTML = `
      <div class="page-head">
        <div><div class="kicker">${I('leaf')} ${isT ? fmtL(d) : 'Rooms on'}</div><h1>${isT ? `${greet}, <em>front desk</em>` : esc(greet)}</h1>
          <div class="sub">${rooms.length} rooms · usual check-in and check-out ${T12()}</div></div>
        <div class="row"><button class="icon-btn" type="button" data-day="-1" aria-label="Previous day">${I('left')}</button>
          <button class="btn sm" type="button" data-day="0"${isT ? ' disabled' : ''}>Today</button>
          <input class="btn sm" type="date" value="${d}" data-pickday aria-label="Show rooms on a date" style="padding:0 10px">
          <button class="icon-btn" type="button" data-day="1" aria-label="Next day">${I('right')}</button></div>
      </div>
      <div class="stats">
        <div class="stat c-in"><div class="n">${count('in') + count('due') + count('late')}</div><div class="l">In house${isT ? ' now' : ''}</div></div>
        <div class="stat c-arr"><div class="n">${count('arriving')}</div><div class="l">Arriving</div></div>
        <div class="stat c-due"><div class="n">${count('due') + count('late')}</div><div class="l">Leaving${count('late') ? ` · ${count('late')} late` : ''}</div></div>
        <div class="stat c-free"><div class="n">${free}</div><div class="l">Free for ${isT ? 'tonight' : 'that night'}</div></div>
        <div class="stat c-clean"><div class="n">${isT ? count('cleaning') : '–'}</div><div class="l">To clean</div></div>
        <div class="stat c-occ"><div class="n">${Math.round(sold / rooms.length * 100)}<small>%</small></div><div class="l">Occupancy ${isT ? 'tonight' : 'that night'}</div></div>
      </div>
      <div class="desk"><div><div class="legend">${legend}</div>${groups}</div>${isT ? sidePanels() : ''}</div>`;
  }
  function sidePanels() {
    const t = today(), B = ST().bookings;
    const arr = B.filter(b => b.status === 'reserved' && b.from === t).sort((x, y) => H.timeIn(x) < H.timeIn(y) ? -1 : 1);
    const missed = B.filter(b => b.status === 'reserved' && b.from < t);
    const dep = B.filter(b => b.status === 'in' && b.to <= t).sort((x, y) => (x.to + H.timeOut(x)) < (y.to + H.timeOut(y)) ? -1 : 1);
    const dirty = H.rooms().filter(r => H.roomState(r.id).key === 'cleaning');
    const line = (b, act, label) => `<div class="mini"><div class="t"><b>${esc(b.guest.name)}</b><small>${esc(H.room(b.roomId).no)} · ${act === 'in' ? inAt(b) : b.to < t ? `was due ${fmt(b.to)}` : outAt(b)} · ${pax(b)}${act === 'out' && H.bill(b).due > 0 ? ` · <span style="color:#A35A12">${inr(H.bill(b).due)} due</span>` : ''}</small></div>
      <button class="btn sm ${act === 'in' ? 'leaf' : act === 'out' ? 'dark' : ''}" type="button" data-${act}="${b.id}">${label}</button></div>`;
    return `<aside class="side">
      <div class="panel"><h3>${I('in')} Arrivals today <span class="chip arriving">${arr.length}</span></h3>${arr.map(b => line(b, 'in', 'Check in')).join('') || '<div class="empty">No arrivals today.</div>'}</div>
      <div class="panel"><h3>${I('out')} Leaving today <span class="chip due">${dep.length}</span></h3>${dep.map(b => line(b, 'out', 'Check out')).join('') || '<div class="empty">Nobody is due out.</div>'}</div>
      ${missed.length ? `<div class="panel"><h3>${I('alert')} Did not arrive <span class="chip late">${missed.length}</span></h3>${missed.map(b => `<div class="mini"><div class="t"><b>${esc(b.guest.name)}</b><small>${esc(H.room(b.roomId).no)} · due ${fmt(b.from)}</small></div><button class="btn sm" type="button" data-open="${b.id}">Open</button></div>`).join('')}</div>` : ''}
      <div class="panel"><h3>${I('broom')} To clean <span class="chip cleaning">${dirty.length}</span></h3>${dirty.map(r => `<div class="mini"><div class="t"><b>${esc(r.no)}</b><small>${esc(typeName(r.type))}</small></div><button class="btn sm" type="button" data-clean="${r.id}">${I('check')} Clean</button></div>`).join('') || '<div class="empty">All rooms are clean.</div>'}</div>
    </aside>`;
  }

  /* room panel */
  function roomPanel(id) {
    const r = H.room(id), s = H.roomState(id), ty = H.typeOf(r), h = ST().house[id] || {};
    const upcoming = H.forRoom(id).filter(b => H.ACTIVE.includes(b.status) && b !== s.b).sort((a, b) => a.from < b.from ? -1 : 1);
    const cur = s.b ? bookingCard(s.b) : `<div class="empty">${s.key === 'blocked' ? `Blocked ${fmt(s.block.from)} – ${fmt(s.block.to)}${s.block.reason ? ': ' + esc(s.block.reason) : ''}` : s.key === 'cleaning' ? 'Empty, needs cleaning.' : 'Empty and ready.'}</div>`;
    open(`${head(`Room <em>${esc(r.no)}</em>`, `<span class="chip ${s.key}">${BOX[s.key][0]}</span>`)}
      <div class="sb">
        <p class="muted">${esc(ty.name)} · ${inr(ty.rate)} a night${ty.note ? ' · ' + esc(ty.note) : ''}</p>
        <div class="sect">Now</div>${cur}
        <div class="sect">Coming up</div>
        ${upcoming.map(b => `<div class="mini"><div class="t"><b>${esc(b.guest.name)}</b><small>${fmtW(b.from)} – ${fmtW(b.to)} · ${b.ref}</small></div>${statusChip(b)}<button class="btn sm" type="button" data-open="${b.id}">Open</button></div>`).join('') || '<div class="empty">No other bookings.</div>'}
        <div class="sect">Room</div>
        <div class="acts">
          <button class="btn gold sm" type="button" data-newroom="${id}">${I('plus')} New booking here</button>
          ${h.dirty ? `<button class="btn sm" type="button" data-clean="${id}">${I('check')} Mark clean</button>` : `<button class="btn sm" type="button" data-dirty="${id}">${I('broom')} Needs cleaning</button>`}
          ${h.block ? `<button class="btn sm" type="button" data-unblock="${id}">${I('check')} Unblock</button>` : `<button class="btn sm" type="button" data-block="${id}">${I('ban')} Block room</button>`}
        </div>
      </div>`);
  }
  function bookingCard(b) {
    const bl = H.bill(b);
    const acts = b.status === 'reserved' ? `<button class="btn leaf sm" type="button" data-in="${b.id}">${I('in')} Check in</button>`
      : b.status === 'in' ? `<button class="btn dark sm" type="button" data-out="${b.id}">${I('out')} Check out</button>` : '';
    return `<div class="panel" style="padding:14px 16px"><div class="row"><b style="color:var(--ink);font-size:17px">${esc(b.guest.name)}</b>${statusChip(b)}<span class="spacer"></span><span class="muted small">${b.ref}</span></div>
      <div class="muted small" style="margin:4px 0 10px">${fmtW(b.from)} ${inAt(b)} → ${fmtW(b.to)} ${outAt(b)} · ${bl.nights} night${bl.nights > 1 ? 's' : ''} · ${pax(b)} · ${esc(b.guest.phone)}</div>
      <div class="row"><span class="chip ${bl.due > 0 ? 'owing' : 'paid'}">${bl.due > 0 ? `${inr(bl.due)} due` : `Paid ${inr(bl.paid)}`}</span><span class="muted small">Total ${inr(bl.total)}</span><span class="spacer"></span>${acts}<button class="btn sm" type="button" data-open="${b.id}">Details</button></div></div>`;
  }
  function blockForm(id) {
    const r = H.room(id);
    open(`${head(`Block <em>${esc(r.no)}</em>`)}<div class="sb"><p class="muted">For repairs, owner's use or anything that keeps the room off sale.</p>
      <div class="fg"><label class="f s2"><span>From</span><input type="date" name="from" value="${today()}"></label><label class="f s2"><span>To (last night)</span><input type="date" name="to" value="${today()}"></label>
      <label class="f s4"><span>Reason</span><input name="reason" placeholder="e.g. AC repair" autofocus></label></div><div class="err"></div></div>
      <div class="sf"><button class="btn" type="button" data-x>Cancel</button><button class="btn dark" type="button" data-go>${I('ban')} Block room</button></div>`, 'narrow');
    $('[data-go]', sheet).onclick = () => {
      const v = n => $(`[name=${n}]`, sheet).value;
      try { H.block(id, v('from'), v('to'), v('reason')); close(); toast(`${r.no} blocked`); } catch (e) { $('.err', sheet).textContent = e.message; }
    };
  }

  /* =====================================================================
     BOOKING FORM (new / edit)
     ===================================================================== */
  function guestsIndex() {
    const m = new Map();
    for (const b of ST().bookings) {
      const k = phone10(b.guest.phone); if (k.length < 10) continue;
      const g = m.get(k) || { key: k, stays: [], name: '', phone: '', email: '', city: '', address: '', idType: '', idNo: '' };
      g.stays.push(b);
      if (!g.last || b.from >= g.last.from) { g.last = b; Object.assign(g, { name: b.guest.name, phone: b.guest.phone, email: b.guest.email || g.email, city: b.guest.city || g.city, address: b.guest.address || g.address }); }
      if (b.guest.idNo) { g.idType = b.guest.idType; g.idNo = b.guest.idNo; }
      m.set(k, g);
    }
    return m;
  }
  /* the address box takes several lines; it is kept as one line so tables, bills and Excel stay tidy */
  const oneLine = s => s.split('\n').map(x => x.trim().replace(/,$/, '')).filter(Boolean).join(', ');
  function bookingForm(opts = {}) {
    const edit = opts.id ? H.booking(opts.id) : null;
    const S0 = SET(), t = today();
    const st = {
      type: edit ? H.room(edit.roomId).type : (opts.roomId ? H.room(opts.roomId).type : 'dx'),
      from: edit ? edit.from : (opts.from || t), to: edit ? edit.to : addDays(opts.from || t, 1),
      roomId: edit ? edit.roomId : (opts.roomId || ''),
    };
    const g = edit ? edit.guest : {};
    const been = edit && ['in', 'out'].includes(edit.status), dead = edit && ['cancelled', 'noshow'].includes(edit.status);
    const src = edit ? edit.source : 'Walk-in';
    const toTime0 = edit ? (edit.status === 'out' && edit.checkedOutAt ? hm(edit.checkedOutAt) : H.timeOut(edit)) : S0.checkTime;
    open(`${head(edit ? `Change <em>${edit.ref}</em>` : `New <em>booking</em>`)}
      <div class="sb">
        <div class="sect">${I('bed')} Stay</div>
        <div class="fg">
          <label class="f s2"><span>Room type</span><select name="type">${Object.entries(S0.types).map(([k, v]) => `<option value="${k}"${k === st.type ? ' selected' : ''}>${esc(v.name)} · ${inr(v.rate)}</option>`).join('')}</select></label>
          <label class="f"><span>Adults</span><input type="number" name="adults" min="1" max="12" value="${edit ? edit.adults : 2}"></label>
          <label class="f"><span>Children</span><input type="number" name="children" min="0" max="12" value="${edit ? edit.children : 0}"></label>
          <label class="f"><span>Check-in date</span><input type="date" name="from" value="${st.from}"${been ? ` max="${t}"` : ''}></label>
          <label class="f"><span>${been ? 'Arrived at' : 'Check-in time'}</span><input type="time" name="fromTime" value="${been && edit.checkedInAt ? hm(edit.checkedInAt) : edit ? H.timeIn(edit) : S0.checkTime}"></label>
          <label class="f"><span>Check-out date</span><input type="date" name="to" value="${st.to}"></label>
          <label class="f"><span>${edit && edit.status === 'out' ? 'Left at' : 'Check-out time'}</span><input type="time" name="toTime" value="${toTime0}"></label>
          <div class="f s4"><span>Room <i data-nights></i></span><div class="pick" data-pick></div><div class="hint" data-tight style="color:#A35A12"></div></div>
          <label class="f s2"><span>Rate a night (₹)</span><input type="number" name="rate" min="0" step="1" value="${edit ? edit.rate : S0.types[st.type].rate}"></label>
          <label class="f s2"><span>Discount (₹) <i>whole stay</i></span><input type="number" name="discount" min="0" step="1" value="${edit ? edit.discount || 0 : 0}"></label>
        </div>
        <div class="panel" data-past hidden style="padding:14px;margin-top:12px">
          <p class="hint" data-pasthint style="margin:0 0 10px"></p>
          <div class="fg">
            <label class="f s2" data-pastwrap><span>The guest</span><select name="past">${edit ? '<option value="">Has not arrived, keep reserved</option>' : ''}<option value="out">Already left (checked out)</option><option value="in">Still staying (in house)</option></select></label>
          </div></div>
        <div class="sect">${I('user')} Guest</div>
        <div class="fg">
          <label class="f"><span>Mobile</span><input name="phone" inputmode="tel" value="${esc(g.phone || '')}" placeholder="10-digit number" autofocus></label>
          <label class="f s2"><span>Full name</span><input name="name" value="${esc(g.name || '')}" placeholder="As on ID"></label>
          <label class="f"><span>City</span><input name="city" value="${esc(g.city || '')}"></label>
          <label class="f s2"><span>Email <i>optional</i></span><input name="email" type="email" value="${esc(g.email || '')}"></label>
          <label class="f"><span>ID type <i>can add at check-in</i></span><select name="idType"><option value="">–</option>${S0.idTypes.map(x => `<option${x === g.idType ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
          <label class="f"><span>ID number</span><input name="idNo" value="${esc(g.idNo || '')}"></label>
          <label class="f s4"><span>Address <i>as on the ID, can add at check-in</i></span><textarea name="address" rows="2" autocomplete="off" placeholder="House no., street, area, city, state, PIN code">${esc(g.address || '')}</textarea></label>
          <div class="f s4 hint" data-returning></div>
        </div>
        <div class="sect">${I('list')} Booking</div>
        <div class="fg">
          <label class="f s2"><span>Booked through</span><select name="source">${S0.sources.map(x => `<option${x === src ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
          <label class="f s2"><span>Booking-site ID <i>optional</i></span><input name="otaRef" value="${esc(edit ? edit.otaRef || '' : '')}"></label>
          <label class="f s4"><span>Notes <i>optional</i></span><textarea name="notes" placeholder="Early arrival, extra bed, celebration…">${esc(edit ? edit.notes || '' : '')}</textarea></label>
        </div>
        ${edit ? '' : `<div class="sect">${I('cash')} <span data-advh>Advance</span></div><div class="fg">
          <label class="f s2"><span data-advl>Advance received (₹)</span><input type="number" name="advance" min="0" step="1" value="0"></label>
          <label class="f s2"><span>Paid by</span><select name="method">${S0.methods.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
          <label class="f s2" data-paidon hidden><span>Paid on</span><input type="date" name="paidOn" value="${t}" max="${t}"></label></div>`}
        <div class="sect">Amount</div><div class="sum" data-sum></div>
        <div class="err"></div>
      </div>
      <div class="sf"><button class="btn" type="button" data-x>Cancel</button>
        ${!edit ? `<button class="btn leaf" type="button" data-save="in" hidden>${I('in')} Save &amp; check in</button>` : ''}
        <button class="btn gold" type="button" data-save="1">${I('check')} ${edit ? 'Save changes' : 'Save booking'}</button></div>`);
    const F = n => $(`[name=${n}]`, sheet);
    const rateTouched = { v: !!edit };
    F('rate').addEventListener('input', () => { rateTouched.v = true; sum(); });
    const touched = {};
    ['toTime', 'paidOn'].forEach(n => F(n) && F(n).addEventListener('input', () => { touched[n] = true; }));
    /* a stay that began before today: has the guest left, or is he still here? */
    function past() {
      const t = today(), back = !been && !dead && st.from && st.from < t, sel = F('past');
      $('[data-past]', sheet).hidden = !back;
      $('[data-pastwrap]', sheet).hidden = !back;
      if (back) {
        $('option[value=out]', sel).disabled = st.to > t; $('option[value=in]', sel).disabled = st.to < t;
        if (sel.selectedOptions[0] && sel.selectedOptions[0].disabled) sel.value = st.to > t ? 'in' : 'out';
      }
      const v = been ? edit.status : back ? sel.value : '';
      st.past = back ? v : '';
      if (!been && !touched.toTime) { const now = hm(Date.now()); F('toTime').value = back && v === 'out' && st.to === t && now < toTime0 ? now : toTime0; }
      $('[data-pasthint]', sheet).innerHTML = `${I('clock')} <b>Back date:</b> this stay began on ${st.from ? fmtW(st.from) : ''}, before today. Write the real arrival${v === 'out' ? ' and leaving' : ''} time above.`;
      if (!edit) {
        $('[data-advh]', sheet).textContent = back ? 'Payment' : 'Advance'; $('[data-advl]', sheet).textContent = back ? 'Amount already paid (₹)' : 'Advance received (₹)';
        $('[data-paidon]', sheet).hidden = !back;
        if (back && !touched.paidOn) F('paidOn').value = v === 'out' ? st.to : st.from;
        $('[data-save="1"]', sheet).innerHTML = `${I('check')} ${back ? 'Save past stay' : 'Save booking'}`;
      }
    }
    F('past').addEventListener('change', () => { past(); near(); });
    function pick() {
      st.type = F('type').value; st.from = F('from').value; st.to = F('to').value;
      const ok = st.from && st.to && st.to > st.from;
      const n = ok ? nights(st.from, st.to) : 0;
      $('[data-nights]', sheet).textContent = ok ? `· ${n} night${n > 1 ? 's' : ''}, ${fmtW(st.from)} – ${fmtW(st.to)}` : '· choose valid dates';
      const rs = H.rooms().filter(r => r.type === st.type);
      if (st.roomId && !rs.some(r => r.id === st.roomId)) st.roomId = '';
      $('[data-pick]', sheet).innerHTML = rs.map(r => {
        const same = edit && r.id === edit.roomId && st.from === edit.from && st.to === edit.to;
        const c = !ok ? 'Pick dates' : dead || same ? null : H.clash(r.id, st.from, st.to, edit && edit.id);
        if (c && st.roomId === r.id) st.roomId = '';
        const dirty = !c && st.from === today() && H.roomState(r.id).key === 'cleaning';
        return `<label title="${esc(c || (dirty ? 'Free, but still to be cleaned' : 'Free'))}"><input type="radio" name="room" value="${r.id}"${c ? ' disabled' : ''}${st.roomId === r.id ? ' checked' : ''}${dirty ? ' data-dirty-room' : ''}><span>${esc(r.no)}<small${dirty ? ' style="color:var(--slate)"' : ''}>${c ? (c.startsWith('Blocked') ? 'Blocked' : 'Booked') : dirty ? 'To clean' : 'Free'}</small></span></label>`;
      }).join('');
      if (!st.roomId) { const first = $('[data-pick] input:not(:disabled):not([data-dirty-room])', sheet) || $('[data-pick] input:not(:disabled)', sheet); if (first) { first.checked = true; st.roomId = first.value; } }
      if (!rateTouched.v) F('rate').value = SET().types[st.type].rate;
      const inBtn = $('[data-save=in]', sheet); if (inBtn) inBtn.hidden = st.from !== today();
      past(); sum(); near();
    }
    /* same-day changeover: say so when the two guests' times cross */
    function near() {
      const ok = st.roomId && st.to > st.from && !dead && !(edit && edit.status === 'out') && st.past !== 'out';
      const w = ok ? H.tight(st.roomId, { from: st.from, to: st.to, fromTime: F('fromTime').value, toTime: F('toTime').value }, edit && edit.id) : [];
      $('[data-tight]', sheet).innerHTML = w.map(x => `<div style="margin-top:6px">${I('alert')} ${esc(x)}</div>`).join('');
    }
    ['fromTime', 'toTime'].forEach(n => F(n).addEventListener('input', near));
    function sum() {
      const fake = { from: st.from, to: st.to > st.from ? st.to : addDays(st.from, 1), rate: +F('rate').value || 0, discount: +F('discount').value || 0, extras: edit ? edit.extras : [],
        payments: edit ? edit.payments : (+(F('advance') || {}).value > 0 ? [{ amt: +F('advance').value }] : []), tax: edit ? edit.tax : SET().tax };
      const bl = H.bill(fake);
      $('[data-sum]', sheet).innerHTML = moneyLines(bl, fake);
    }
    $('[data-pick]', sheet).addEventListener('change', e => { if (e.target.name === 'room') st.roomId = e.target.value; near(); });
    ['type', 'from', 'to'].forEach(n => F(n).addEventListener('change', () => { if (n === 'from' && F('to').value <= F('from').value) F('to').value = addDays(F('from').value, 1); pick(); }));
    ['discount', 'advance'].forEach(n => F(n) && F(n).addEventListener('input', sum));
    // returning guests: fill from their last stay
    const GI = guestsIndex();
    F('phone').addEventListener('input', () => {
      const k = phone10(F('phone').value), gx = GI.get(k), box = $('[data-returning]', sheet);
      if (gx && !edit) {
        const stays = gx.stays.filter(b => b.status !== 'cancelled' && b.status !== 'noshow').length;
        box.innerHTML = `${I('leaf')} Returning guest: <b>${esc(gx.name)}</b>, ${stays} earlier stay${stays === 1 ? '' : 's'}. Details filled in.`;
        if (!F('name').value) F('name').value = gx.name;
        if (!F('city').value) F('city').value = gx.city;
        if (!F('address').value) F('address').value = gx.address;
        if (!F('email').value) F('email').value = gx.email;
        if (!F('idNo').value && gx.idNo) { F('idNo').value = gx.idNo; F('idType').value = gx.idType; }
      } else box.textContent = '';
    });
    pick();
    $$('[data-save]', sheet).forEach(btn => btn.onclick = () => {
      const d = {
        roomId: st.roomId, from: F('from').value, to: F('to').value, rate: F('rate').value, discount: F('discount').value,
        adults: F('adults').value, children: F('children').value, source: F('source').value, otaRef: F('otaRef').value, notes: F('notes').value,
        guest: { name: F('name').value, phone: F('phone').value, email: F('email').value, city: F('city').value, address: oneLine(F('address').value), idType: F('idType').value, idNo: F('idNo').value },
        advance: F('advance') ? F('advance').value : 0, method: F('method') ? F('method').value : '',
        past: st.past, inTime: been || st.past ? F('fromTime').value : '', outTime: (been && edit.status === 'out') || st.past === 'out' ? F('toTime').value : '', paidOn: st.past && F('paidOn') ? F('paidOn').value : '',
      };
      if (!been) d.fromTime = F('fromTime').value;                       // once the guest is here, the time box holds the real arrival
      if (!(edit && edit.status === 'out')) d.toTime = F('toTime').value;
      try {
        const b = edit ? H.updateBooking(edit.id, d) : H.createBooking(d);
        close(); toast(edit ? `${b.ref} updated` : `Booked ${b.ref}: ${b.guest.name}, ${H.room(b.roomId).no}`);
        if (btn.dataset.save === 'in') checkInForm(b.id); else bookingView(b.id);
      } catch (e) { $('.err', sheet).textContent = e.message; }
    });
  }

  function moneyLines(bl, b, opts = {}) {
    const x = (b.extras || []).map(e => `<div class="l"><span>${esc(e.t)}${opts.edit ? `<button type="button" data-rmx="${e.id}" aria-label="Remove ${esc(e.t)}">${I('x')}</button>` : ''}</span><b class="num">${inr(e.amt)}</b></div>`).join('');
    const p = (b.payments || []).map(p => `<div class="l"><span>${p.amt < 0 ? 'Refund' : 'Paid'} · ${esc(p.method)}${p.at ? ' · ' + when(p.at) : ''}${p.note ? ' · ' + esc(p.note) : ''}${opts.edit ? `<button type="button" data-rmp="${p.id}" aria-label="Remove payment">${I('x')}</button>` : ''}</span><b class="num">${p.amt < 0 ? '−' + inr(-p.amt) : inr(p.amt)}</b></div>`).join('');
    const taxL = bl.taxMode === 'extra' ? `<div class="l"><span>GST ${bl.taxRate}%</span><b class="num">${inr(bl.tax)}</b></div>` : bl.taxMode === 'included' ? `<div class="l muted"><span>Includes GST ${bl.taxRate}%</span><span class="num">${inr(bl.tax)}</span></div>` : '';
    return `<div class="l"><span>Room · ${bl.nights} night${bl.nights > 1 ? 's' : ''} × ${inr(b.rate)}</span><b class="num">${inr(bl.room)}</b></div>${x}
      ${bl.discount ? `<div class="l"><span>Discount</span><b class="num">−${inr(bl.discount)}</b></div>` : ''}${taxL}
      <div class="l t"><span>Total</span><b class="num">${inr(bl.total)}</b></div>${p}
      <div class="l t ${bl.due > 0 ? 'due' : 'ok'}"><span>${bl.due > 0 ? 'Balance to collect' : bl.due < 0 ? 'To refund' : 'Paid in full'}</span><b class="num">${inr(Math.abs(bl.due))}</b></div>`;
  }

  /* =====================================================================
     BOOKING DETAILS (guest details, charges, payments)
     ===================================================================== */
  function bookingView(id) {
    const b = H.booking(id); if (!b) return;
    const r = H.room(b.roomId), bl = H.bill(b), S0 = SET(), g = b.guest;
    const canPay = b.status !== 'cancelled' && b.status !== 'noshow';
    const acts = [
      b.status === 'reserved' && `<button class="btn leaf" type="button" data-in="${b.id}">${I('in')} Check in</button>`,
      b.status === 'in' && `<button class="btn dark" type="button" data-out="${b.id}">${I('out')} Check out</button>`,
      b.status === 'out' && `<button class="btn" type="button" data-editout="${b.id}">${I('edit')} Edit check-out time</button>`,
      `<button class="btn" type="button" data-edit="${b.id}">${I('edit')} Edit booking</button>`,
      `<button class="btn" type="button" data-print="${b.id}">${I('print')} ${b.status === 'out' ? 'Print invoice' : 'Print bill'}</button>`,
      `<button class="btn" type="button" data-wa="${b.id}">${I('wa')} WhatsApp ${b.status === 'reserved' ? 'confirmation' : 'bill'}</button>`,
      b.status === 'reserved' && `<button class="btn red" type="button" data-cancel="${b.id}">${I('x')} Cancel / no-show</button>`,
      `<button class="btn red" type="button" data-erase="${b.id}">${I('x')} Erase booking</button>`,
    ].filter(Boolean).join('');
    const log = ST().log.filter(l => l.what.includes(b.ref)).slice(0, 12);
    open(`${head(`${esc(g.name)} <em>${b.ref}</em>`, statusChip(b))}
      <div class="sb">
        <div class="grid2">
          <div><div class="sect" style="margin-top:0">${I('bed')} Stay</div><dl class="kv">
            <dt>Room</dt><dd>${esc(r.no)} · ${esc(typeName(r.type))}</dd>
            <dt>Check-in</dt><dd>${fmtL(b.from)}, ${inAt(b)}${b.checkedInAt ? `<br><span class="muted small">Arrived ${when(b.checkedInAt)}</span>` : ''}</dd>
            <dt>Check-out</dt><dd>${fmtL(b.to)}, ${outAt(b)}${b.checkedOutAt ? `<br><span class="muted small">Left ${when(b.checkedOutAt)}</span>` : ''}</dd>
            <dt>Nights</dt><dd>${bl.nights}</dd><dt>Guests</dt><dd>${pax(b)}</dd>
            <dt>Booked through</dt><dd>${esc(b.source)}${b.otaRef ? ` · ${esc(b.otaRef)}` : ''}</dd>
            <dt>${b.back ? 'Entered on' : 'Booked on'}</dt><dd>${whenD(b.createdAt)}${b.back ? ' <span class="muted small">(back-dated)</span>' : ''}</dd>
            ${b.notes ? `<dt>Notes</dt><dd>${esc(b.notes)}</dd>` : ''}
            ${b.cancelReason ? `<dt>Reason</dt><dd>${esc(b.cancelReason)}</dd>` : ''}
          </dl></div>
          <div><div class="sect" style="margin-top:0">${I('user')} Guest details <button class="btn sm" type="button" data-edit="${b.id}">${I('edit')} Edit</button></div><dl class="kv">
            <dt>Name</dt><dd>${esc(g.name)}</dd>
            <dt>Mobile</dt><dd><a href="tel:+91${phone10(g.phone)}">${esc(g.phone)}</a></dd>
            <dt>Email</dt><dd>${esc(g.email || '–')}</dd><dt>City</dt><dd>${esc(g.city || '–')}</dd><dt>Address</dt><dd>${esc(g.address || '–')}</dd>
            <dt>ID proof</dt><dd>${g.idNo ? `${esc(g.idType || 'ID')} · ${esc(g.idNo)}` : '<span style="color:#A35A12">Not recorded yet</span>'}</dd>
            <dt>Earlier stays</dt><dd>${(guestsIndex().get(phone10(g.phone)) || { stays: [] }).stays.filter(x => x.id !== b.id && x.status === 'out').length}</dd>
          </dl></div>
        </div>
        <div class="sect">${I('cash')} Charges &amp; payments</div>
        <div class="grid2">
          <div class="sum">${moneyLines(bl, b, { edit: canPay })}</div>
          <div>${canPay ? `
            <div class="panel" style="padding:14px"><b style="color:var(--ink)">Record a payment</b>
              <div class="fg" style="grid-template-columns:1fr 1fr;margin-top:8px">
                <label class="f"><span>Amount (₹)</span><input type="number" name="pamt" min="1" value="${bl.due > 0 ? bl.due : ''}"></label>
                <label class="f"><span>Paid by</span><select name="pmethod">${S0.methods.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
                <label class="f" style="grid-column:1/-1"><span>Date <i>change it for an older payment</i></span><input type="date" name="pday" value="${today()}" max="${today()}"></label>
                <label class="f s4" style="grid-column:1/-1"><span>Note <i>optional, e.g. UPI ref</i></span><input name="pnote"></label></div>
              <div class="row" style="margin-top:10px"><button class="btn gold sm" type="button" data-pay>${I('check')} Add payment</button><button class="btn sm ghost" type="button" data-refund>Refund</button></div></div>
            <div class="panel" style="padding:14px;margin-top:12px"><b style="color:var(--ink)">Add a charge</b>
              <div class="fg" style="grid-template-columns:1.4fr 1fr;margin-top:8px">
                <label class="f"><span>Item</span><select name="xt">${S0.extras.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
                <label class="f"><span>Amount (₹)</span><input type="number" name="xamt" min="1"></label></div>
              <div class="row" style="margin-top:10px"><button class="btn sm" type="button" data-addx>${I('plus')} Add charge</button>
                <span class="spacer"></span><label class="f" style="flex-direction:row;align-items:center;gap:8px"><span>Discount ₹</span><input type="number" name="disc" min="0" value="${b.discount || 0}" style="width:110px;height:34px"></label></div></div>` : '<p class="muted">This booking was cancelled; payments are kept for the record.</p>'}
            <div class="err"></div></div>
        </div>
        ${log.length ? `<div class="sect">${I('clock')} History</div>${log.map(l => `<div class="mini"><div class="t"><small>${when(l.at)}</small> ${esc(l.what)}</div></div>`).join('')}` : ''}
      </div>
      <div class="sf">${acts}</div>`);
    const F = n => $(`[name=${n}]`, sheet), err = m => { $('.err', sheet).textContent = m; };
    const redo = msg => { if (msg) toast(msg); bookingView(id); };
    const on = (sel, fn) => { const el = $(sel, sheet); if (el) el.onclick = () => { try { fn(); } catch (e) { err(e.message); } }; };
    on('[data-pay]', () => { H.addPayment(id, F('pamt').value, F('pmethod').value, F('pnote').value, F('pday').value); redo(`Payment of ${inr(F('pamt').value)} recorded`); });
    on('[data-refund]', () => { H.refund(id, F('pamt').value, F('pmethod').value, F('pnote').value || 'Refund', F('pday').value); redo(`Refund of ${inr(F('pamt').value)} recorded`); });
    on('[data-addx]', () => { H.addExtra(id, F('xt').value, F('xamt').value); redo(`${F('xt').value} added`); });
    const disc = F('disc'); if (disc) disc.onchange = () => guard(() => { H.setDiscount(id, disc.value); redo('Discount saved'); });
    $$('[data-rmx]', sheet).forEach(x => x.onclick = () => { if (confirm('Remove this charge?')) guard(() => { H.removeExtra(id, x.dataset.rmx); redo('Charge removed'); }); });
    $$('[data-rmp]', sheet).forEach(x => x.onclick = () => { if (confirm('Remove this payment from the record?')) guard(() => { H.removePayment(id, x.dataset.rmp); redo('Payment removed'); }); });
  }

  /* check-in */
  function checkInForm(id) {
    const b = H.booking(id), r = H.room(b.roomId), bl = H.bill(b), t = today(), g = b.guest;
    if (b.from > t) {
      const n = nights(b.from, b.to), c = H.clash(b.roomId, t, addDays(t, n), b.id);
      open(`${head(`Check in <em>${esc(g.name)}</em>`)}<div class="sb"><p>This booking starts on <b>${fmtL(b.from)}</b>.</p>
        ${c ? `<p class="err">${esc(r.no)} is not free from today: ${esc(c)}. Change the room or dates first.</p>` : `<p class="muted">Arriving early? Move the stay to start today, keeping ${n} night${n > 1 ? 's' : ''} (${fmtW(t)} – ${fmtW(addDays(t, n))}).</p>`}</div>
        <div class="sf"><button class="btn" type="button" data-x>Close</button><button class="btn" type="button" data-edit="${b.id}">${I('edit')} Change booking</button>${c ? '' : `<button class="btn leaf" type="button" data-early>${I('in')} Start today</button>`}</div>`, 'narrow');
      const e = $('[data-early]', sheet); if (e) e.onclick = () => guard(() => { H.updateBooking(b.id, { from: t, to: addDays(t, n) }); checkInForm(b.id); });
      return;
    }
    const occ = ST().bookings.find(x => x.roomId === b.roomId && x.status === 'in' && x.id !== b.id);
    open(`${head(`Check in <em>${esc(g.name)}</em>`)}
      <div class="sb">
        <p class="muted">${esc(r.no)} · ${esc(typeName(r.type))} · ${fmtW(b.from < t ? t : b.from)} – ${fmtW(b.to)}, ${outAt(b)} · ${b.ref}</p>
        ${occ ? `<p class="err">${esc(r.no)} still has ${esc(occ.guest.name)} checked in. Check them out first, or change this guest's room.</p>` : ''}
        ${b.from < t ? `<p class="hint">${I('info')} This guest was due on ${fmt(b.from)}; the stay will be charged from today. If the guest really arrived on ${fmt(b.from)}, close this, press Edit booking and choose "Still staying".</p>` : ''}
        ${H.roomState(b.roomId).key === 'cleaning' ? `<p class="hint" style="color:var(--slate)">${I('broom')} The room is marked for cleaning; checking in marks it clean.</p>` : ''}
        <div class="sect">${I('user')} Guest &amp; ID <i class="muted" style="text-transform:none;letter-spacing:0">(hotels must record a photo ID)</i></div>
        <div class="fg">
          <label class="f s2"><span>Full name</span><input name="name" value="${esc(g.name)}"></label>
          <label class="f"><span>Mobile</span><input name="phone" value="${esc(g.phone)}"></label>
          <label class="f"><span>City</span><input name="city" value="${esc(g.city || '')}"></label>
          <label class="f"><span>ID type</span><select name="idType">${SET().idTypes.map(x => `<option${x === (g.idType || 'Aadhaar') ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
          <label class="f s2"><span>ID number</span><input name="idNo" value="${esc(g.idNo || '')}" autofocus></label>
          <label class="f s4"><span>Address <i>as on the ID</i></span><textarea name="address" rows="2" autocomplete="off" placeholder="House no., street, area, city, state, PIN code">${esc(g.address || '')}</textarea></label>
          <label class="f"><span>Email <i>optional</i></span><input name="email" value="${esc(g.email || '')}"></label>
          <label class="f"><span>Adults</span><input type="number" name="adults" min="1" value="${b.adults}"></label>
          <label class="f"><span>Children</span><input type="number" name="children" min="0" value="${b.children}"></label>
        </div>
        <div class="sect">${I('cash')} Payment now <i class="muted" style="text-transform:none;letter-spacing:0">(${bl.due > 0 ? `${inr(bl.due)} still to pay for the stay` : 'stay already paid'})</i></div>
        <div class="fg"><label class="f s2"><span>Amount received (₹)</span><input type="number" name="adv" min="0" value="0"></label>
          <label class="f s2"><span>Paid by</span><select name="method">${SET().methods.map(x => `<option>${esc(x)}</option>`).join('')}</select></label></div>
        <div class="err"></div>
      </div>
      <div class="sf"><button class="btn" type="button" data-x>Cancel</button><button class="btn leaf" type="button" data-go${occ ? ' disabled' : ''}>${I('in')} Check in now</button></div>`);
    const F = n => $(`[name=${n}]`, sheet);
    $('[data-go]', sheet).onclick = () => {
      if (!F('idNo').value.trim()) { $('.err', sheet).textContent = 'Enter the ID number (Aadhaar, driving licence, passport…).'; F('idNo').focus(); return; }
      try {
        H.checkIn(id, { guest: { name: F('name').value.trim(), phone: F('phone').value.trim(), city: F('city').value.trim(), address: oneLine(F('address').value), email: F('email').value.trim(), idType: F('idType').value, idNo: F('idNo').value.trim() },
          adults: F('adults').value, children: F('children').value, advance: F('adv').value, method: F('method').value });
        const who = F('name').value.trim(); close(); toast(`${who} checked in to ${r.no}`);
      } catch (e) { $('.err', sheet).textContent = e.message; }
    };
  }

  /* check-out date and time: now unless the front desk corrects it */
  const hm = ts => new Date(ts).toTimeString().slice(0, 5);
  const leftFields = at => `<label class="f s2"><span>Check-out date</span><input type="date" name="odate" value="${H.iso(new Date(at))}" max="${today()}"></label>
    <label class="f s2"><span>Check-out time</span><input type="time" name="otime" value="${hm(at)}"></label>`;
  const readLeft = () => { const d = $('[name=odate]', sheet).value, t = $('[name=otime]', sheet).value; return d && t ? new Date(`${d}T${t}`).getTime() : NaN; };
  const nightsText = n => `${n} night${n > 1 ? 's' : ''}`;

  /* check-out with the bill */
  function checkOutForm(id, keep = {}) {
    const b = H.booking(id), r = H.room(b.roomId);
    let prev = b, bl = H.bill(b), payTouched = keep.pay !== undefined;
    open(`${head(`Check out <em>${esc(b.guest.name)}</em>`)}
      <div class="sb">
        <p class="muted" data-stay></p>
        <div class="fg" style="margin-top:10px">${leftFields(keep.at || Date.now())}</div>
        <div data-hints style="margin-top:10px"></div>
        <div class="grid2" style="margin-top:12px">
          <div class="sum" data-sum></div>
          <div>
            <div class="panel" style="padding:14px"><b style="color:var(--ink)">Add a charge before closing</b>
              <div class="fg" style="grid-template-columns:1.4fr 1fr;margin-top:8px">
                <label class="f"><span>Item</span><select name="xt">${SET().extras.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
                <label class="f"><span>Amount (₹)</span><input type="number" name="xamt" min="1"></label></div>
              <button class="btn sm" type="button" data-addx style="margin-top:10px">${I('plus')} Add</button></div>
            <div class="panel" style="padding:14px;margin-top:12px"><b style="color:var(--ink)">Collect the balance</b>
              <div class="fg" style="grid-template-columns:1fr 1fr;margin-top:8px">
                <label class="f"><span>Amount (₹)</span><input type="number" name="pay" min="0" value="${keep.pay ?? ''}"></label>
                <label class="f"><span>Paid by</span><select name="method">${SET().methods.map(x => `<option${x === keep.method ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div></div>
          </div>
        </div>
        <div class="err"></div>
      </div>
      <div class="sf"><button class="btn" type="button" data-x>Cancel</button><button class="btn" type="button" data-printout>${I('print')} Print bill</button>
        <button class="btn dark" type="button" data-go>${I('out')} Check out</button></div>`);
    const F = n => $(`[name=${n}]`, sheet), err = m => { $('.err', sheet).textContent = m; };
    function refresh() {
      const at = readLeft(); let ok = true; err('');
      try { prev = Object.assign({}, b, { to: H.leaveOn(b, at), checkedOutAt: at }); } catch (e) { ok = false; err(e.message); }
      $('[data-go]', sheet).disabled = $('[data-printout]', sheet).disabled = !ok;
      if (!ok) { $('[data-hints]', sheet).textContent = ''; return; }
      bl = H.bill(prev);
      const day = H.iso(new Date(at)), [hh, mm] = H.timeOut(b).split(':').map(Number), [h, m] = hm(at).split(':').map(Number);
      const late = day >= b.to && h * 60 + m > hh * 60 + mm + (+SET().graceMin || 0);
      $('[data-stay]', sheet).textContent = `${r.no} · ${fmtW(b.from)} – ${fmtW(prev.to)} · ${nightsText(bl.nights)} · ${b.ref}`;
      $('[data-hints]', sheet).innerHTML = `
        ${prev.to < b.to ? `<p class="hint" style="color:#A35A12">${I('info')} Leaving early: booked till ${fmt(b.to)}; the bill is for ${nightsText(bl.nights)}.</p>` : ''}
        ${prev.to > b.to ? `<p class="hint" style="color:#A35A12">${I('info')} Stayed past the booking (till ${fmt(b.to)}); the bill is now for ${nightsText(bl.nights)}. If the guest left earlier, correct the date above.</p>` : ''}
        ${bl.due < 0 ? `<p class="hint" style="color:var(--leaf)">${I('info')} The guest has paid ${inr(-bl.due)} more than the bill. Give it back, then record it with Refund on the booking.</p>` : ''}
        ${late ? `<p class="hint" style="color:var(--red)">${I('clock')} Past the ${outAt(b)} check-out. Add a late check-out charge below if your policy has one.</p>` : ''}`;
      $('[data-sum]', sheet).innerHTML = moneyLines(bl, prev);
      if (!payTouched) F('pay').value = Math.max(0, bl.due);
    }
    ['odate', 'otime'].forEach(n => F(n).addEventListener('change', refresh));
    F('pay').addEventListener('input', () => { payTouched = true; });
    refresh();
    if ($('[data-hints]', sheet).textContent.includes('late check-out') && SET().extras.includes('Late check-out')) F('xt').value = 'Late check-out';
    $('[data-printout]', sheet).onclick = () => invoice(id, prev);
    $('[data-addx]', sheet).onclick = () => { try { const at = readLeft(); H.addExtra(id, F('xt').value, F('xamt').value); checkOutForm(id, { at: at || undefined, method: F('method').value }); toast('Charge added'); } catch (e) { err(e.message); } };
    $('[data-go]', sheet).onclick = () => {
      const pay = +F('pay').value || 0, left = bl.due - pay;
      if (left > 0 && !confirm(`${inr(left)} will remain unpaid on this bill. Check out anyway?`)) return;
      try {
        H.checkOut(id, { at: readLeft(), pay, method: F('method').value }); close();
        toast(`${b.guest.name} checked out. ${r.no} is now marked for cleaning.`);
        bookingView(id);
      } catch (e) { err(e.message); }
    };
  }
  /* correct the check-out of a guest who has already left */
  function editCheckOut(id) {
    const b = H.booking(id), was = H.bill(b);
    open(`${head(`Check-out of <em>${esc(b.guest.name)}</em>`)}<div class="sb"><p class="muted">${esc(H.room(b.roomId).no)} · arrived ${b.checkedInAt ? when(b.checkedInAt) : fmtW(b.from)} · ${b.ref}</p>
      <div class="fg" style="margin-top:10px">${leftFields(b.checkedOutAt)}</div><p class="hint" data-hints style="margin-top:12px"></p><div class="err"></div></div>
      <div class="sf"><button class="btn" type="button" data-back>Cancel</button><button class="btn gold" type="button" data-go>${I('check')} Save</button></div>`, 'narrow');
    const go = $('[data-go]', sheet), err = $('.err', sheet), hint = $('[data-hints]', sheet);
    const refresh = () => {
      err.textContent = hint.textContent = ''; go.disabled = false;
      try {
        const bl = H.bill(Object.assign({}, b, { to: H.leaveOn(b, readLeft()) }));
        hint.textContent = bl.nights === was.nights ? `The bill stays ${inr(was.total)} for ${nightsText(was.nights)}.`
          : `The bill changes from ${nightsText(was.nights)} (${inr(was.total)}) to ${nightsText(bl.nights)} (${inr(bl.total)}).${bl.due > 0 ? ` ${inr(bl.due)} to collect.` : bl.due < 0 ? ` ${inr(-bl.due)} to refund.` : ''}`;
      } catch (e) { err.textContent = e.message; go.disabled = true; }
    };
    ['odate', 'otime'].forEach(n => $(`[name=${n}]`, sheet).addEventListener('change', refresh));
    refresh();
    $('[data-back]', sheet).onclick = () => bookingView(id);
    go.onclick = () => { try { H.changeCheckOut(id, readLeft()); toast('Check-out time saved'); bookingView(id); } catch (e) { err.textContent = e.message; } };
  }

  /* erase a false entry (a real guest who is not coming is cancelled instead, so the record stays) */
  function eraseForm(id) {
    const b = H.booking(id), bl = H.bill(b), n = (b.payments || []).length;
    open(`${head(`Erase <em>${b.ref}</em>`)}<div class="sb"><p><b>${esc(b.guest.name)}</b> · Room ${esc(H.room(b.roomId).no)} · ${fmtW(b.from)} – ${fmtW(b.to)} · ${H.STATUS[b.status]}</p>
      <p style="margin-top:10px">Use this only for false or test entries. The booking, its charges${n ? ` and <b>${n} payment${n > 1 ? 's' : ''} (${inr(bl.paid)})</b>` : ''} will be removed from every list and report. <b>This can't be undone.</b></p>
      ${b.status === 'in' ? `<p class="hint" style="color:var(--red);margin-top:10px">${I('alert')} This guest is marked as in the room now. If they are really staying, use Check out instead.</p>` : ''}
      ${b.status === 'out' ? `<p class="hint" style="color:var(--red);margin-top:10px">${I('alert')} This stay has a bill. If it was given to a real guest, do not erase it.</p>` : ''}
      ${b.status === 'reserved' ? `<p class="hint" style="margin-top:10px">${I('info')} If a real guest is not coming, use Cancel / no-show instead; that keeps the record.</p>` : ''}
      <label class="f" style="margin-top:12px"><span>Reason <i>optional, kept in Recent activity</i></span><input name="reason" placeholder="e.g. test entry, wrong guest"></label><div class="err"></div></div>
      <div class="sf"><button class="btn" type="button" data-back>Keep booking</button><button class="btn red" type="button" data-go>${I('x')} Erase for good</button></div>`, 'narrow');
    $('[data-back]', sheet).onclick = () => bookingView(id);
    $('[data-go]', sheet).onclick = () => { try { H.erase(id, $('[name=reason]', sheet).value); close(); toast(`${b.ref} erased`); } catch (e) { $('.err', sheet).textContent = e.message; } };
  }
  function cancelForm(id) {
    const b = H.booking(id), bl = H.bill(b);
    open(`${head(`Cancel <em>${b.ref}</em>`)}<div class="sb"><p>${esc(b.guest.name)} · ${esc(H.room(b.roomId).no)} · ${fmtW(b.from)} – ${fmtW(b.to)}</p>
      <label class="f"><span>Reason <i>optional</i></span><input name="reason" autofocus></label>
      ${bl.paid > 0 ? `<p class="hint" style="margin-top:12px">${I('info')} ${inr(bl.paid)} was paid. To give it back, open the booking after cancelling and use Refund.</p>` : ''}<div class="err"></div></div>
      <div class="sf"><button class="btn" type="button" data-x>Keep booking</button><button class="btn" type="button" data-go="noshow">Guest did not come (no-show)</button><button class="btn red" type="button" data-go="cancel">${I('x')} Cancel booking</button></div>`, 'narrow');
    $$('[data-go]', sheet).forEach(btn => btn.onclick = () => guard(() => { H.cancel(id, $('[name=reason]', sheet).value, btn.dataset.go === 'noshow'); close(); toast(btn.dataset.go === 'noshow' ? 'Marked as no-show' : 'Booking cancelled'); bookingView(id); }));
  }

  /* =====================================================================
     INVOICE (print) and WhatsApp
     ===================================================================== */
  function invoice(id, as) {        // `as`: the bill as it will be with the check-out being entered
    const b = as || H.booking(id), r = H.room(b.roomId), bl = H.bill(b), h = SET().hotel, g = b.guest;
    const tax = h.gstin && bl.taxMode !== 'none';
    const title = b.status === 'out' ? (tax ? 'Tax invoice' : 'Invoice') : b.status === 'reserved' ? 'Booking confirmation' : 'Running bill';
    $('#print').innerHTML = `<div class="inv">
      <div class="inv-h"><img src="img/elementa-logo.png" alt="Elementa Farms"><div class="addr"><b>${esc(h.name)}</b><br>${esc(h.address)}<br>${esc(h.phone)} · ${esc(h.email)}${h.gstin ? `<br>GSTIN ${esc(h.gstin)}` : ''}</div></div>
      <h1>${title}</h1><div>No. <b>${b.ref}</b> · Date ${whenD(b.checkedOutAt || Date.now())}</div>
      <div class="meta"><div><b>Guest</b><br>${esc(g.name)}<br>${esc(g.phone)}${g.email ? '<br>' + esc(g.email) : ''}${g.address ? '<br>' + esc(g.address) : ''}${g.city && !(g.address || '').toLowerCase().includes(g.city.toLowerCase()) ? '<br>' + esc(g.city) : ''}${g.idNo ? `<br>${esc(g.idType || 'ID')}: ${esc(g.idNo)}` : ''}</div>
        <div><b>Stay</b><br>Room ${esc(r.no)} · ${esc(typeName(r.type))}<br>Check-in ${fmtL(b.from)}, ${inAt(b)}<br>Check-out ${b.checkedOutAt ? `${fmtL(H.iso(new Date(b.checkedOutAt)))}, ${H.time12(hm(b.checkedOutAt))}` : `${fmtL(b.to)}, ${outAt(b)}`}<br>${bl.nights} night${bl.nights > 1 ? 's' : ''} · ${pax(b)}</div></div>
      <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>
        <tr><td>Room charges · ${esc(typeName(r.type))} (${fmt(b.from)} – ${fmt(b.to)})</td><td class="r">${bl.nights}</td><td class="r">${inr(b.rate)}</td><td class="r">${inr(bl.room)}</td></tr>
        ${(b.extras || []).map(x => `<tr><td>${esc(x.t)} <span style="color:#8a7d73">(${whenD(x.at)})</span></td><td class="r">1</td><td class="r">${inr(x.amt)}</td><td class="r">${inr(x.amt)}</td></tr>`).join('')}
        ${bl.discount ? `<tr><td>Discount</td><td></td><td></td><td class="r">−${inr(bl.discount)}</td></tr>` : ''}
        ${bl.taxMode === 'extra' ? `<tr><td>GST ${bl.taxRate}%</td><td></td><td></td><td class="r">${inr(bl.tax)}</td></tr>` : ''}
        <tr class="tot"><td colspan="3">Total${bl.taxMode === 'included' ? ` (includes GST ${bl.taxRate}%: ${inr(bl.tax)})` : ''}</td><td class="r">${inr(bl.total)}</td></tr></tbody></table>
      <table><thead><tr><th>Payments</th><th>Method</th><th>Note</th><th class="r">Amount</th></tr></thead><tbody>
        ${(b.payments || []).map(p => `<tr><td>${when(p.at)}</td><td>${esc(p.method)}</td><td>${esc(p.note || '')}</td><td class="r">${p.amt < 0 ? '−' + inr(-p.amt) : inr(p.amt)}</td></tr>`).join('') || '<tr><td colspan="4">No payments yet</td></tr>'}
        <tr class="tot"><td colspan="3">Total paid</td><td class="r">${inr(bl.paid)}</td></tr>
        <tr class="tot"><td colspan="3">${bl.due > 0 ? 'Balance due' : bl.due < 0 ? 'To refund' : 'Balance'}</td><td class="r">${bl.due === 0 ? 'Paid in full' : inr(Math.abs(bl.due))}</td></tr></tbody></table>
      <div class="foot">Thank you for staying with us. Usual check-in and check-out ${T12()}.<br>${esc(h.name)} · ${esc(h.phone)} · elementafarms.com</div></div>`;
    setTimeout(() => window.print(), 60);
  }
  function whatsapp(id) {
    const b = H.booking(id), r = H.room(b.roomId), bl = H.bill(b), h = SET().hotel;
    const lines = b.status === 'reserved' ? [
      `Hello ${b.guest.name}, your stay at ${h.name} is confirmed.`, ``, `Booking: ${b.ref}`, `Room: ${typeName(r.type)} (${r.no})`,
      `Check-in: ${fmtW(b.from)}, ${inAt(b)}`, `Check-out: ${fmtW(b.to)}, ${outAt(b)}`, `${bl.nights} night${bl.nights > 1 ? 's' : ''} · ${pax(b)}`,
      `Total: ${inr(bl.total)}${bl.taxMode === 'none' ? '' : ` (including ${bl.taxRate}% GST)`}`, bl.paid ? `Advance received: ${inr(bl.paid)}` : '', bl.due > 0 ? `Balance at check-in: ${inr(bl.due)}` : 'Fully paid',
      ``, `Please carry a photo ID. Reception: ${h.phone}`, `Location: Murthal Road, Sonipat · elementafarms.com`,
    ] : [
      `Hello ${b.guest.name}, thank you for staying at ${h.name}.`, ``, `Bill ${b.ref}: ${typeName(r.type)} (${r.no})`, `${fmt(b.from)} – ${fmt(b.to)}, ${bl.nights} night${bl.nights > 1 ? 's' : ''}`,
      `Room: ${bl.nights} × ${inr(b.rate)} = ${inr(bl.room)}`, ...(b.extras || []).map(x => `${x.t}: ${inr(x.amt)}`), bl.discount ? `Discount: −${inr(bl.discount)}` : '',
      bl.taxMode === 'extra' ? `GST ${bl.taxRate}%: ${inr(bl.tax)}` : '', `Total: ${inr(bl.total)}${bl.taxMode === 'included' ? ` (includes GST ${bl.taxRate}%: ${inr(bl.tax)})` : ''}`,
      ...(b.payments || []).map(p => `${p.amt < 0 ? 'Refund' : 'Paid'} ${inr(Math.abs(p.amt))} by ${p.method} (${whenD(p.at)})`),
      bl.due > 0 ? `Balance due: ${inr(bl.due)}` : 'Paid in full. ', ``, `We hope to see you again!`,
    ];
    const text = lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n').replace(/\n{3,}/g, '\n\n');
    window.open(`https://wa.me/91${phone10(b.guest.phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }

  /* =====================================================================
     CALENDAR (tape chart)
     ===================================================================== */
  function calendar() {
    const days = H.dayList(calStart, addDays(calStart, calDays - 1)), end = addDays(calStart, calDays), t = today();
    const head = `<div class="r hd"><div class="rn"><small>Room</small></div>${days.map(d => { const dw = H.parse(d).getDay(); return `<div class="dh${d === t ? ' today' : ''}${dw === 0 || dw === 6 ? ' wk' : ''}">${H.fmt(d, { weekday: 'short' })}<b>${H.parse(d).getDate()}</b>${H.fmt(d, { month: 'short' })}</div>`; }).join('')}</div>`;
    const rows = Object.keys(SET().types).map(ty => {
      const rs = H.rooms().filter(r => r.type === ty); if (!rs.length) return '';
      return `<div class="r grp"><div>${esc(typeName(ty))} · ${inr(SET().types[ty].rate)}</div></div>` + rs.map(r => {
        const cells = days.map((d, i) => `<button class="c${d === t ? ' today' : ''}" type="button" data-cell="${r.id}|${d}" style="grid-row:1;grid-column:${i + 2}" aria-label="New booking ${esc(r.no)} ${fmt(d)}"></button>`).join('');
        const bars = H.forRoom(r.id).filter(b => ['reserved', 'in', 'out'].includes(b.status) && b.from < end && b.to > calStart).map(b => {
          const s = b.from < calStart ? calStart : b.from, e = b.to > end ? end : b.to;
          const c0 = nights(calStart, s) + 2, span = Math.max(1, nights(s, e)), bl = H.bill(b);
          return `<button class="bar ${b.status}${b.from < calStart ? ' cut-l' : ''}${b.to > end ? ' cut-r' : ''}" type="button" data-open="${b.id}" style="grid-row:1;grid-column:${c0} / span ${span}" title="${esc(b.guest.name)} · ${fmt(b.from)}, ${inAt(b)} – ${fmt(b.to)}, ${outAt(b)} · ${H.STATUS[b.status]}${bl.due > 0 ? ' · ' + inr(bl.due) + ' due' : ''}"><b>${esc(b.guest.name)}</b><small>${H.STATUS[b.status]}${span > 1 ? ' · ' + pax(b) : ''}</small></button>`;
        }).join('');
        const bl = (ST().house[r.id] || {}).block;
        const blk = bl && bl.from < end && addDays(bl.to, 1) > calStart ? (() => { const s = bl.from < calStart ? calStart : bl.from, e = addDays(bl.to, 1) > end ? end : addDays(bl.to, 1); return `<button class="bar blk" type="button" data-roompanel="${r.id}" style="grid-row:1;grid-column:${nights(calStart, s) + 2} / span ${Math.max(1, nights(s, e))}"><b>Blocked</b><small>${esc(bl.reason || '')}</small></button>`; })() : '';
        return `<div class="r"><button class="rn" type="button" data-roompanel="${r.id}" style="grid-row:1;grid-column:1;border:0;border-right:1px solid var(--line);text-align:left"><b>${esc(r.no)}</b><small>${esc(typeName(r.type))}</small></button>${cells}${bars}${blk}</div>`;
      }).join('');
    }).join('');
    $('#view').innerHTML = `
      <div class="page-head"><div><div class="kicker">${I('cal')} Calendar</div><h1>Who is in <em>which room</em></h1>
        <div class="sub">Each bar is a stay from arrival day to departure day. Click an empty square to book it, past dates too.</div></div>
        <div class="row"><div class="seg"><button type="button" data-caldays="14" class="${calDays === 14 ? 'on' : ''}">2 weeks</button><button type="button" data-caldays="31" class="${calDays === 31 ? 'on' : ''}">Month</button></div>
          <button class="icon-btn" type="button" data-calmove="-7" aria-label="Earlier">${I('left')}</button><button class="btn sm" type="button" data-calmove="0">Today</button><input class="btn sm" type="date" value="${calStart}" data-pickcal aria-label="Show the calendar from a date" style="padding:0 10px"><button class="icon-btn" type="button" data-calmove="7" aria-label="Later">${I('right')}</button></div></div>
      <div class="legend"><span class="chip reserved">Reserved</span><span class="chip in">In house</span><span class="chip out">Checked out</span><span class="chip blocked">Blocked</span></div>
      <div class="cal-wrap"><div class="cal" style="--days:${calDays}">${head}${rows}</div></div>`;
  }

  /* =====================================================================
     BOOKINGS LIST
     ===================================================================== */
  function bookings() {
    const t = today(), q = bkQuery.trim().toLowerCase();
    const F = {
      upcoming: ['Upcoming', b => b.status === 'reserved' && b.from >= t], today: ['Arriving today', b => b.status === 'reserved' && b.from === t],
      in: ['In house', b => b.status === 'in'], dues: ['Balance due', b => (b.status === 'in' || b.status === 'out') && H.bill(b).due > 0],
      out: ['Checked out', b => b.status === 'out'], cancelled: ['Cancelled', b => b.status === 'cancelled' || b.status === 'noshow'], all: ['All', () => true],
    };
    let list = ST().bookings.filter(F[bkFilter][1]);
    if (q) list = list.filter(b => [b.ref, b.guest.name, b.guest.phone, b.guest.city, b.guest.address, b.guest.idNo, H.room(b.roomId).no, b.otaRef, b.source].join(' ').toLowerCase().includes(q));
    list.sort((a, b) => bkFilter === 'upcoming' || bkFilter === 'today' || bkFilter === 'in' ? (a.from < b.from ? -1 : 1) : (a.from > b.from ? -1 : a.from < b.from ? 1 : b.createdAt - a.createdAt));
    const shown = list.slice(0, 400);
    const tot = shown.reduce((s, b) => { const bl = H.bill(b); s.t += bl.total; s.p += bl.paid; s.d += Math.max(0, bl.due); return s; }, { t: 0, p: 0, d: 0 });
    $('#view').innerHTML = `
      <div class="page-head"><div><div class="kicker">${I('list')} Bookings</div><h1>All <em>bookings</em></h1><div class="sub">${ST().bookings.length} in total · search by name, mobile, room, booking ID or ID number</div></div>
        <button class="btn gold" type="button" data-act="new">${I('plus')} New booking</button></div>
      <div class="toolbar"><label class="search">${I('search')}<input type="search" placeholder="Search guests and bookings" value="${esc(bkQuery)}" data-bkq aria-label="Search bookings"></label>
        <div class="seg">${Object.entries(F).map(([k, [l]]) => `<button type="button" data-bkf="${k}" class="${k === bkFilter ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Stay</th><th>Guests</th><th>Through</th><th class="r">Total</th><th class="r">Paid</th><th class="r">Balance</th><th>Status</th></tr></thead>
      <tbody>${shown.map(b => { const bl = H.bill(b); return `<tr class="click" data-open="${b.id}"><td><b>${b.ref}</b></td><td><b>${esc(b.guest.name)}</b><br><span class="muted small">${esc(b.guest.phone)}</span></td>
        <td>${esc(H.room(b.roomId).no)}<br><span class="muted small">${esc(typeName(H.room(b.roomId).type))}</span></td><td>${fmt(b.from)} – ${fmt(b.to)}<br><span class="muted small">${bl.nights} night${bl.nights > 1 ? 's' : ''}</span></td>
        <td>${pax(b)}</td><td>${esc(b.source)}</td><td class="r num">${inr(bl.total)}</td><td class="r num">${inr(bl.paid)}</td><td class="r num">${bl.due > 0 ? `<b style="color:#A35A12">${inr(bl.due)}</b>` : '–'}</td><td>${statusChip(b)}</td></tr>`; }).join('')
        || `<tr><td colspan="10" class="empty" style="padding:24px">Nothing here${q ? ' for that search' : ''}.</td></tr>`}</tbody>
      ${shown.length ? `<tfoot><tr><td colspan="6">${shown.length} booking${shown.length > 1 ? 's' : ''}${list.length > shown.length ? ` (first ${shown.length} of ${list.length})` : ''}</td><td class="r num">${inr(tot.t)}</td><td class="r num">${inr(tot.p)}</td><td class="r num">${inr(tot.d)}</td><td></td></tr></tfoot>` : ''}</table></div>`;
    const qi = $('[data-bkq]'); qi.oninput = () => { bkQuery = qi.value; const pos = qi.selectionStart; bookings(); const n = $('[data-bkq]'); n.focus(); n.setSelectionRange(pos, pos); };
  }

  /* =====================================================================
     GUESTS
     ===================================================================== */
  function guests() {
    const q = gQuery.trim().toLowerCase();
    let list = [...guestsIndex().values()].map(g => {
      const real = g.stays.filter(b => ['in', 'out'].includes(b.status));
      return Object.assign(g, { count: real.length, nightsN: real.reduce((s, b) => s + H.bill(b).nights, 0), spent: real.reduce((s, b) => s + H.bill(b).paid, 0),
        due: g.stays.filter(b => ['in', 'out'].includes(b.status)).reduce((s, b) => s + Math.max(0, H.bill(b).due), 0),
        upcoming: g.stays.filter(b => b.status === 'reserved').length, lastDate: g.stays.reduce((m, b) => b.from > m ? b.from : m, '') });
    });
    if (q) list = list.filter(g => [g.name, g.phone, g.city, g.address, g.email, g.idNo].join(' ').toLowerCase().includes(q));
    list.sort((a, b) => a.lastDate > b.lastDate ? -1 : 1);
    $('#view').innerHTML = `
      <div class="page-head"><div><div class="kicker">${I('users')} Guests</div><h1>Guest <em>details</em></h1><div class="sub">${list.length} guest${list.length === 1 ? '' : 's'}, grouped by mobile number</div></div></div>
      <div class="toolbar"><label class="search">${I('search')}<input type="search" placeholder="Search by name, mobile, city or ID" value="${esc(gQuery)}" data-gq aria-label="Search guests"></label></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Guest</th><th>Mobile</th><th>City</th><th>ID proof</th><th class="r">Stays</th><th class="r">Nights</th><th class="r">Paid so far</th><th class="r">Due</th><th>Last visit</th></tr></thead>
      <tbody>${list.slice(0, 500).map(g => `<tr class="click" data-guest="${g.key}"><td><b>${esc(g.name)}</b>${g.upcoming ? ` <span class="chip reserved">${g.upcoming} upcoming</span>` : ''}</td><td>${esc(g.phone)}</td><td>${esc(g.city || '–')}</td>
        <td>${g.idNo ? `${esc(g.idType)} · ${esc(g.idNo)}` : '<span class="muted">–</span>'}</td><td class="r num">${g.count}</td><td class="r num">${g.nightsN}</td><td class="r num">${inr(g.spent)}</td>
        <td class="r num">${g.due ? `<b style="color:#A35A12">${inr(g.due)}</b>` : '–'}</td><td>${g.lastDate ? fmt(g.lastDate, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</td></tr>`).join('')
        || `<tr><td colspan="9" class="empty" style="padding:24px">No guests yet.</td></tr>`}</tbody></table></div>`;
    const qi = $('[data-gq]'); qi.oninput = () => { gQuery = qi.value; const pos = qi.selectionStart; guests(); const n = $('[data-gq]'); n.focus(); n.setSelectionRange(pos, pos); };
  }
  function guestView(key) {
    const g = guestsIndex().get(key); if (!g) return;
    const stays = g.stays.slice().sort((a, b) => a.from > b.from ? -1 : 1);
    open(`${head(`${esc(g.name)}`)}<div class="sb"><dl class="kv"><dt>Mobile</dt><dd><a href="tel:+91${key}">${esc(g.phone)}</a> · <a href="https://wa.me/91${key}" target="_blank" rel="noopener">WhatsApp</a></dd>
      <dt>Email</dt><dd>${esc(g.email || '–')}</dd><dt>City</dt><dd>${esc(g.city || '–')}</dd><dt>Address</dt><dd>${esc(g.address || '–')}</dd><dt>ID proof</dt><dd>${g.idNo ? `${esc(g.idType)} · ${esc(g.idNo)}` : '–'}</dd></dl>
      <div class="sect">Stays</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Booking</th><th>Room</th><th>Stay</th><th class="r">Total</th><th class="r">Paid</th><th>Status</th></tr></thead><tbody>
      ${stays.map(b => { const bl = H.bill(b); return `<tr class="click" data-open="${b.id}"><td><b>${b.ref}</b></td><td>${esc(H.room(b.roomId).no)}</td><td>${fmt(b.from)} – ${fmt(b.to)} · ${bl.nights}n</td><td class="r num">${inr(bl.total)}</td><td class="r num">${inr(bl.paid)}</td><td>${statusChip(b)}</td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="sf">${g.last ? `<button class="btn" type="button" data-edit="${g.last.id}">${I('edit')} Edit details (${g.last.ref})</button>` : ''}<button class="btn gold" type="button" data-newguest="${key}">${I('plus')} New booking for ${esc(g.name.split(' ')[0])}</button></div>`);
  }

  /* =====================================================================
     PAYMENTS LEDGER
     ===================================================================== */
  function range(p) {
    const t = today(), d = H.parse(t), mon = addDays(t, -((d.getDay() + 6) % 7));
    const m0 = H.iso(new Date(d.getFullYear(), d.getMonth(), 1)), lm0 = H.iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), lm1 = addDays(m0, -1);
    return { today: [t, t, 'Today'], yesterday: [addDays(t, -1), addDays(t, -1), 'Yesterday'], week: [mon, t, 'This week'], month: [m0, t, 'This month'], lastmonth: [lm0, lm1, 'Last month'],
      year: [H.iso(new Date(d.getFullYear(), 0, 1)), t, 'This year'] }[p];
  }
  function payments() {
    const [a, b] = payPeriod === 'custom' ? [payFrom, payTo] : range(payPeriod);
    const t0 = H.parse(a).getTime(), t1 = H.parse(addDays(b, 1)).getTime();
    const rows = [];
    for (const bk of ST().bookings) for (const p of bk.payments || []) if (p.at >= t0 && p.at < t1) rows.push({ b: bk, p });
    rows.sort((x, y) => y.p.at - x.p.at);
    const methods = SET().methods, byM = {};
    for (const r of rows) byM[r.p.method] = (byM[r.p.method] || 0) + r.p.amt;
    const shown = payMethod === 'all' ? rows : rows.filter(r => r.p.method === payMethod);
    const total = rows.reduce((s, r) => s + r.p.amt, 0), stotal = shown.reduce((s, r) => s + r.p.amt, 0);
    const dues = ST().bookings.filter(x => (x.status === 'in' || x.status === 'out') && H.bill(x).due > 0).sort((x, y) => x.to < y.to ? -1 : 1);
    const periods = { today: 'Today', yesterday: 'Yesterday', week: 'This week', month: 'This month', lastmonth: 'Last month', year: 'This year', custom: 'Choose dates' };
    $('#view').innerHTML = `
      <div class="page-head"><div><div class="kicker">${I('cash')} Payments</div><h1>Money <em>received</em></h1><div class="sub">${a === b ? fmtL(a) : `${fmtL(a)} – ${fmtL(b)}`} · every payment and refund, with how it was paid</div></div>
        <button class="btn" type="button" data-payxls>${I('down')} Excel</button></div>
      <div class="toolbar"><div class="seg">${Object.entries(periods).map(([k, l]) => `<button type="button" data-payp="${k}" class="${k === payPeriod ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${payPeriod === 'custom' ? `<input class="btn sm" type="date" value="${payFrom}" data-payfrom aria-label="From"><input class="btn sm" type="date" value="${payTo}" data-payto aria-label="To">` : ''}</div>
      <div class="kpis" style="grid-template-columns:repeat(${Math.min(6, methods.length + 1)},1fr)">
        <div class="kpi"><div class="n">${inr(total)}</div><div class="l">Total received</div><div class="c">${rows.length} payment${rows.length === 1 ? '' : 's'}</div></div>
        ${methods.map(m => `<div class="kpi"><div class="n">${inr(byM[m] || 0)}</div><div class="l">${esc(m)}</div><div class="c">${total ? Math.round((byM[m] || 0) / total * 100) : 0}%</div></div>`).join('')}
      </div>
      <div class="toolbar"><div class="seg"><button type="button" data-paym="all" class="${payMethod === 'all' ? 'on' : ''}">All methods</button>${methods.map(m => `<button type="button" data-paym="${esc(m)}" class="${payMethod === m ? 'on' : ''}">${esc(m)}</button>`).join('')}</div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date &amp; time</th><th>Booking</th><th>Guest</th><th>Room</th><th>Paid by</th><th>Note</th><th class="r">Amount</th></tr></thead>
      <tbody>${shown.map(({ b: bk, p }) => `<tr class="click" data-open="${bk.id}"><td>${when(p.at)}</td><td><b>${bk.ref}</b></td><td>${esc(bk.guest.name)}</td><td>${esc(H.room(bk.roomId).no)}</td><td><span class="chip">${esc(p.method)}</span></td><td>${esc(p.note || '')}</td><td class="r num"><b${p.amt < 0 ? ' style="color:var(--red)"' : ''}>${p.amt < 0 ? '−' + inr(-p.amt) : inr(p.amt)}</b></td></tr>`).join('')
        || `<tr><td colspan="7" class="empty" style="padding:24px">No payments in this period.</td></tr>`}</tbody>
      ${shown.length ? `<tfoot><tr><td colspan="6">${shown.length} payment${shown.length === 1 ? '' : 's'}${payMethod !== 'all' ? ' by ' + esc(payMethod) : ''}</td><td class="r num">${inr(stotal)}</td></tr></tfoot>` : ''}</table></div>
      <div class="panel" style="margin-top:20px"><div class="panel-head"><h2>Balances still to collect</h2><span class="chip owing">${inr(dues.reduce((s, x) => s + H.bill(x).due, 0))}</span></div>
        ${dues.map(x => { const bl = H.bill(x); return `<div class="mini"><div class="t"><b>${esc(x.guest.name)} · ${x.ref}</b><small>${esc(H.room(x.roomId).no)} · ${fmt(x.from)} – ${fmt(x.to)} · ${H.STATUS[x.status]} · total ${inr(bl.total)}, paid ${inr(bl.paid)}</small></div><b style="color:#A35A12">${inr(bl.due)}</b><button class="btn sm" type="button" data-open="${x.id}">Collect</button></div>`; }).join('') || '<div class="empty">Nothing pending.</div>'}</div>`;
    const pf = $('[data-payfrom]'), pt = $('[data-payto]');
    if (pf) pf.onchange = () => { payFrom = pf.value; if (payTo < payFrom) payTo = payFrom; payments(); };
    if (pt) pt.onchange = () => { payTo = pt.value; if (payTo < payFrom) payFrom = payTo; payments(); };
    $('[data-payxls]').onclick = () => window.HR.paymentsExcel(rows, a, b);
  }

  /* =====================================================================
     SETTINGS
     ===================================================================== */
  async function settings() {
    const S0 = SET(), s = ST(), snaps = await H.snapshots();
    const sampleN = s.bookings.filter(b => b.sample).length;
    $('#view').innerHTML = `
      <div class="page-head"><div><div class="kicker">${I('gear')} Settings</div><h1>Rooms, rates &amp; <em>data</em></h1><div class="sub">Saved on this computer only. Nothing here goes online.</div></div></div>
      <div class="grid2">
        <div class="panel"><div class="panel-head"><h2>Rooms</h2><span class="muted small">${s.rooms.length} rooms</span></div>
          <p class="hint">${I('info')} If a room number ever changes, edit it here; bookings follow the room, not the number.</p>
          <table class="tbl" data-rooms><thead><tr><th>Number</th><th>Type</th><th></th></tr></thead><tbody>
          ${s.rooms.map(r => `<tr data-rid="${r.id}"><td><input class="rno" value="${esc(r.no)}" style="height:36px;border:1px solid var(--line);border-radius:10px;padding:0 10px;width:110px" aria-label="Room number"></td>
            <td><select class="rty" style="height:36px;border:1px solid var(--line);border-radius:10px;padding:0 8px" aria-label="Room type">${Object.entries(S0.types).map(([k, v]) => `<option value="${k}"${k === r.type ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></td>
            <td class="r"><button class="btn sm ghost" type="button" data-rmroom="${r.id}" aria-label="Remove room">${I('x')}</button></td></tr>`).join('')}</tbody></table>
          <div class="row" style="margin-top:12px"><button class="btn sm" type="button" data-addroom>${I('plus')} Add room</button><span class="spacer"></span><button class="btn gold sm" type="button" data-saverooms>${I('check')} Save rooms</button></div></div>
        <div class="panel"><div class="panel-head"><h2>Rates &amp; times</h2></div>
          <div class="fg" style="grid-template-columns:1fr 1fr">
            ${Object.entries(S0.types).map(([k, v]) => `<label class="f"><span>${esc(v.name)} · ₹ a night</span><input type="number" data-rate="${k}" value="${v.rate}" min="0"></label>`).join('')}
            <label class="f"><span>Usual check-in &amp; check-out time</span><input type="time" data-set="checkTime" value="${S0.checkTime}"></label>
            <label class="f"><span>Late after (minutes)</span><input type="number" data-set="graceMin" value="${S0.graceMin}" min="0"></label>
            <label class="f"><span>GST on bills</span><select data-tax="mode"><option value="none"${S0.tax.mode === 'none' ? ' selected' : ''}>Not shown</option><option value="included"${S0.tax.mode === 'included' ? ' selected' : ''}>Included in the rate</option><option value="extra"${S0.tax.mode === 'extra' ? ' selected' : ''}>Added on top</option></select></label>
            <label class="f"><span>GST rate (%)</span><input type="number" data-tax="rate" value="${S0.tax.rate}" min="0" step="0.5"></label>
          </div>
          <p class="hint" style="margin-top:10px">New rates and GST settings apply to new bookings; saved bookings keep theirs.</p>
          <div class="sect">Bill details</div>
          <div class="fg" style="grid-template-columns:1fr 1fr">
            <label class="f"><span>Name</span><input data-hotel="name" value="${esc(S0.hotel.name)}"></label><label class="f"><span>Phone</span><input data-hotel="phone" value="${esc(S0.hotel.phone)}"></label>
            <label class="f" style="grid-column:1/-1"><span>Address</span><input data-hotel="address" value="${esc(S0.hotel.address)}"></label>
            <label class="f"><span>Email</span><input data-hotel="email" value="${esc(S0.hotel.email)}"></label><label class="f"><span>GSTIN <i>optional</i></span><input data-hotel="gstin" value="${esc(S0.hotel.gstin)}"></label></div>
          <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn gold sm" type="button" data-saverates>${I('check')} Save</button></div></div>
        <div class="panel"><div class="panel-head"><h2>Backup &amp; data</h2></div>
          <p class="hint">Download a backup file every few days and keep it on a pen drive or in Google Drive. If this computer is reset, restore it here.</p>
          <div class="acts"><button class="btn gold sm" type="button" data-act="backup">${I('down')} Download backup</button>
            <label class="btn sm">${I('up')} Restore a backup file<input type="file" accept=".json,application/json" data-restore hidden></label></div>
          <p class="small muted" style="margin-top:10px">Last backup: ${s.backupAt ? when(s.backupAt) : 'never'}</p>
          <div class="sect">Daily copies on this computer</div>
          ${snaps.map(k => `<div class="mini"><div class="t"><b>${k.startsWith('snap-before') ? 'Before a restore' : fmtL(k.slice(5))}</b><small>${k.startsWith('snap-before') ? when(+k.split('-').pop()) : 'Saved automatically'}</small></div><button class="btn sm" type="button" data-snap="${esc(k)}">Restore</button></div>`).join('') || '<div class="empty">None yet.</div>'}
          <div class="sect">Sample data</div>
          <p class="hint">Fill the system with made-up bookings to try it or show it. Remove them before real use.</p>
          <div class="acts"><button class="btn sm" type="button" data-sample${sampleN ? ' disabled' : ''}>Load sample bookings</button><button class="btn sm" type="button" data-clearsample${sampleN ? '' : ' disabled'}>Remove ${sampleN || ''} sample bookings</button>
            <button class="btn sm red" type="button" data-wipe>Clear all data</button></div></div>
        <div class="panel"><div class="panel-head"><h2>Login</h2><span class="muted small">ID: ${esc(S0.loginId.toUpperCase())}</span></div>
          <div class="fg" style="grid-template-columns:1fr 1fr"><label class="f"><span>Current password</span><input type="password" data-pw0 autocomplete="current-password"></label><label class="f"><span>Login ID</span><input data-lid value="${esc(S0.loginId.toUpperCase())}" autocomplete="username"></label>
            <label class="f"><span>New password <i>4+ characters</i></span><input type="password" data-pin1 autocomplete="new-password"></label><label class="f"><span>Repeat new password</span><input type="password" data-pin2 autocomplete="new-password"></label></div>
          <label class="row" style="margin-top:12px;font-size:14px"><input type="checkbox" data-askpin${S0.askPin ? ' checked' : ''}> Ask for the login every time the front desk is opened</label>
          <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn gold sm" type="button" data-savepin>${I('lock')} Save</button></div>
          <div class="sect">Recent activity</div>
          <div style="max-height:320px;overflow:auto">${s.log.slice(0, 60).map(l => `<div class="mini"><div class="t"><small>${when(l.at)}</small> ${esc(l.what)}</div></div>`).join('') || '<div class="empty">Nothing yet.</div>'}</div></div>
      </div>`;
    const V = $('#view');
    $('[data-addroom]', V).onclick = () => { const tb = $('[data-rooms] tbody', V); const tr = tb.rows[tb.rows.length - 1].cloneNode(true); tr.dataset.rid = ''; $('.rno', tr).value = ''; tb.appendChild(tr); $('.rno', tr).focus(); };
    $('[data-rooms]', V).onclick = e => { const x = e.target.closest('[data-rmroom]'); if (x) { const tr = x.closest('tr'); if ($('[data-rooms] tbody', V).rows.length > 1) tr.remove(); } };
    $('[data-saverooms]', V).onclick = () => guard(() => { H.saveRooms($$('[data-rooms] tbody tr', V).map(tr => ({ id: tr.dataset.rid, no: $('.rno', tr).value, type: $('.rty', tr).value }))); toast('Rooms saved'); });
    $('[data-saverates]', V).onclick = () => guard(() => {
      const types = JSON.parse(JSON.stringify(S0.types)); $$('[data-rate]', V).forEach(i => { types[i.dataset.rate].rate = Math.max(0, Math.round(+i.value || 0)); });
      const hotel = Object.assign({}, S0.hotel); $$('[data-hotel]', V).forEach(i => { hotel[i.dataset.hotel] = i.value.trim(); });
      H.saveSettings({ types, hotel, checkTime: $('[data-set=checkTime]', V).value || '11:00', graceMin: Math.max(0, +$('[data-set=graceMin]', V).value || 0),
        tax: { mode: $('[data-tax=mode]', V).value, rate: Math.max(0, +$('[data-tax=rate]', V).value || 0) } });
      tick(); toast('Saved');
    });
    $('[data-restore]', V).onchange = async e => { const f = e.target.files[0]; if (!f) return; if (!confirm('Replace everything on this computer with this backup file? (A copy of the current data is kept.)')) return; try { await H.importJson(await f.text()); toast('Backup restored'); route(); } catch (err) { toast(err.message, 'bad'); } };
    $$('[data-snap]', V).forEach(b => b.onclick = async () => { if (!confirm('Go back to this copy? Changes made after it will be lost.')) return; try { await H.restoreSnapshot(b.dataset.snap); toast('Restored'); route(); } catch (err) { toast(err.message, 'bad'); } });
    $('[data-sample]', V).onclick = () => { const n = H.sample(); toast(`${n} sample bookings added`); location.hash = '#rooms'; };
    $('[data-clearsample]', V).onclick = () => { if (confirm('Remove all sample bookings?')) { const n = H.clearSample(); toast(`${n} sample bookings removed`); settings(); } };
    $('[data-wipe]', V).onclick = async () => { if (prompt('This deletes every booking, guest and payment on this computer. Type DELETE to confirm.') === 'DELETE') { await H.wipe(); toast('All data cleared'); route(); } };
    $('[data-savepin]', V).onclick = async () => {
      const a = $('[data-pin1]', V).value, b = $('[data-pin2]', V).value, id = $('[data-lid]', V).value, cur = $('[data-pw0]', V).value;
      try {
        if (a || b || id.trim().toLowerCase() !== S0.loginId) {
          if (!(await H.loginOk(S0.loginId, cur))) throw new Error('The current password is wrong.');
          if (!a) throw new Error('Type the new password (it can be the same as now).');
          if (a !== b) throw new Error('The two new passwords are different.');
          await H.setLogin(id, a);
        }
        H.saveSettings({ askPin: $('[data-askpin]', V).checked }); toast(a ? 'Login changed' : 'Saved'); settings();
      } catch (err) { toast(err.message, 'bad'); }
    };
  }

  /* =====================================================================
     LOCK
     ===================================================================== */
  function lock(first) {
    const L = $('#lock');
    L.innerHTML = `<form class="card" autocomplete="on"><img src="img/elementa-logo.png" alt="Elementa Farms"><h1>Front <em>desk</em></h1>
      <p class="muted">Reception login</p>
      <input class="lg" name="username" data-p0 aria-label="Login ID" placeholder="Login ID" autocomplete="username" autocapitalize="none" spellcheck="false">
      <input class="lg" type="password" name="password" data-p1 aria-label="Password" placeholder="Password" autocomplete="current-password">
      <div class="err"></div><button class="btn gold" type="submit" style="width:100%;margin-top:6px">${I('lock')} Open front desk</button></form>`;
    L.hidden = false;
    const p0 = $('[data-p0]', L), p1 = $('[data-p1]', L), err = $('.err', L);
    setTimeout(() => p0.focus(), 50);
    const go = async () => {
      if (!(await H.loginOk(p0.value, p1.value))) { err.textContent = 'Wrong ID or password.'; p1.value = ''; p1.focus(); return; }
      L.hidden = true; L.innerHTML = ''; if (first) route();
    };
    $('form', L).onsubmit = e => { e.preventDefault(); go(); };
  }

  /* =====================================================================
     CLICKS (one listener for the page and the modal)
     ===================================================================== */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act],[data-room],[data-open],[data-in],[data-out],[data-clean],[data-dirty],[data-block],[data-unblock],[data-newroom],[data-edit],[data-editout],[data-erase],[data-cancel],[data-print],[data-wa],[data-cell],[data-roompanel],[data-day],[data-calmove],[data-caldays],[data-bkf],[data-guest],[data-newguest],[data-payp],[data-paym]');
    if (!a) return;
    const d = a.dataset;
    if (d.act === 'new') return bookingForm();
    if (d.act === 'lock') return lock(false);
    if (d.act === 'backup') { const blob = new Blob([H.exportJson()], { type: 'application/json' }); const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = `elementa-front-desk-backup-${today()}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); toast('Backup downloaded'); return; }
    if (d.room && boardDate < today()) { const s = H.roomState(d.room, boardDate); return s.b ? bookingView(s.b.id) : bookingForm({ roomId: d.room, from: boardDate }); }
    if (d.room) return roomPanel(d.room);
    if (d.roompanel) return roomPanel(d.roompanel);
    if (d.open) return bookingView(d.open);
    if (d.in) return checkInForm(d.in);
    if (d.out) return checkOutForm(d.out);
    if (d.clean) { guard(() => H.markClean(d.clean)); if (!modal.hidden && $('[data-newroom]', sheet)) roomPanel(d.clean); toast(`${H.room(d.clean).no} is clean`); return; }
    if (d.dirty) { guard(() => H.markClean(d.dirty, true)); roomPanel(d.dirty); return; }
    if (d.block) return blockForm(d.block);
    if (d.unblock) { guard(() => H.unblock(d.unblock)); roomPanel(d.unblock); toast('Room unblocked'); return; }
    if (d.newroom) return bookingForm({ roomId: d.newroom, from: view === 'rooms' ? boardDate : today() });
    if (d.edit) return bookingForm({ id: d.edit });
    if (d.editout) return editCheckOut(d.editout);
    if (d.erase) return eraseForm(d.erase);
    if (d.cancel) return cancelForm(d.cancel);
    if (d.print) return invoice(d.print);
    if (d.wa) return whatsapp(d.wa);
    if (d.cell) { const [rid, day] = d.cell.split('|'); return bookingForm({ roomId: rid, from: day }); }
    if (d.day !== undefined) { boardDate = +d.day === 0 ? today() : addDays(boardDate, +d.day); return board(); }
    if (d.calmove !== undefined) { calStart = +d.calmove === 0 ? addDays(today(), -1) : addDays(calStart, +d.calmove); return calendar(); }
    if (d.caldays) { calDays = +d.caldays; return calendar(); }
    if (d.bkf) { bkFilter = d.bkf; return bookings(); }
    if (d.guest) return guestView(d.guest);
    if (d.newguest) { const g = guestsIndex().get(d.newguest); bookingForm(); const F = n => $(`[name=${n}]`, sheet); F('phone').value = g.phone; F('phone').dispatchEvent(new Event('input')); return; }
    if (d.payp) { payPeriod = d.payp; return payments(); }
    if (d.paym) { payMethod = d.paym; return payments(); }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-pickday]') && e.target.value) { boardDate = e.target.value; board(); } if (e.target.matches('[data-pickcal]') && e.target.value) { calStart = e.target.value; calendar(); } });

  /* ---------- start ---------- */
  async function start() {
    await H.load();
    H.on(() => { if (view !== 'settings') render(); else notice(); });
    tick(); setInterval(() => { tick(); if (view === 'rooms' && modal.hidden) board(); }, 30000);
    if (SET().askPin) lock(true); else route();
  }
  start().catch(err => { document.body.innerHTML = `<p style="padding:40px;font:16px system-ui">The front desk could not open its storage on this browser (${esc(err.message)}). Use Chrome or Edge, not a private window.</p>`; });

  return { $, toast, esc, I, open, close, guard, range, when, whenD, typeName, pax, get view() { return view; } };
})();
