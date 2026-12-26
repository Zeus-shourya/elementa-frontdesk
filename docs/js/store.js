/* Elementa Farms front desk: data, rules and storage.
   Everything lives on this computer (IndexedDB), never online. A daily snapshot is kept for 14 days,
   and Settings > Backup downloads a file. Check-in and check-out are at 12 PM: a stay from 19 Dec to
   21 Dec is two nights, the guest arrives 19 Dec 12 PM and leaves 21 Dec 12 PM. */
window.H = (() => {
  const DB = 'elementa-hotel', KEY = 'state', VERSION = 1;

  /* ---------- defaults ---------- */
  // Real room numbers from the client (2026-12-20). Ids stay the same, so bookings follow the room.
  const ROOM_NO = { sd1: '109', sd2: '111', dx1: '101', dx2: '102', dx3: '103', dx4: '104', dx5: '105', dx6: '106', dx7: '107', dx8: '108', dx9: '110', dx10: '112' };
  const PLACEHOLDER = id => (id.startsWith('sd') ? 'SD-' : 'D-') + id.replace(/\D/g, '');
  const DEFAULT_ROOMS = [
    ...[1, 2].map(n => ({ id: 'sd' + n, no: ROOM_NO['sd' + n], type: 'sd' })),
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ id: 'dx' + n, no: ROOM_NO['dx' + n], type: 'dx' })),
  ];
  const DEFAULT_SETTINGS = {
    hotel: { name: 'Elementa Farms', address: 'Murthal Road, opp. ASR CNG Filling Station, Rajiv Gandhi Colony, Sonipat, Haryana 131001',
             phone: '+91 91387 40110', email: 'sales@elementafarms.com', gstin: '06AANFE1666R1ZQ' },
    types: { sd: { name: 'Super Deluxe', rate: 5499, note: 'Jacuzzi' }, dx: { name: 'Deluxe', rate: 3999, note: '' } },
    checkTime: '11:00',        // check-in and check-out (user, 2026-12-19; was 12 PM)
    graceMin: 30,              // minutes after check-out time before a room shows "Late check-out"
    tax: { mode: 'included', rate: 5 },   // none | extra | included (rate in %); prices already include the 5% (user, 2026-12-23)
    sources: ['Walk-in', 'Phone call', 'WhatsApp', 'Website', 'MakeMyTrip / Goibibo', 'Booking.com', 'Agoda', 'Airbnb', 'Corporate', 'Banquet guest', 'Other'],
    methods: ['Cash', 'UPI', 'Card', 'Bank transfer', 'Paid on booking site'],
    idTypes: ['Aadhaar', 'Driving licence', 'Passport', 'Voter ID', 'PAN', 'Other'],
    extras: ['Extra bed', 'Food & drinks', 'Laundry', 'Early check-in', 'Late check-out', 'Room service', 'Damage', 'Other'],
    // reception login: ID + password; only the SHA-256 of 'ef-hotel:<id>:<password>' is kept (default given to the user 2026-12-19)
    loginId: 'front desk', passHash: '482d9ec919038395404e85e9f1cbdecb85c2c473abc87d6e98b2c7cc1f5e7555', askPin: true, rev: 8,   // ID FRONT DESK (any case), password set by the user 2026-12-19
  };
  const blank = () => ({ v: VERSION, settings: clone(DEFAULT_SETTINGS), rooms: clone(DEFAULT_ROOMS), bookings: [], house: {}, log: [], seq: 0, backupAt: 0, createdAt: Date.now() });

  /* ---------- small helpers ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const nights = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const dayList = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };   // inclusive
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const inr = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
  const fmt = (s, o = { day: 'numeric', month: 'short' }) => parse(s).toLocaleDateString('en-IN', o);
  const fmtW = s => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtL = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const time12 = t => { const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
  const minutesNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const digits = s => String(s || '').replace(/\D/g, '');

  /* ---------- storage (IndexedDB) ---------- */
  let S = null, db = null, saveTimer = null;
  const listeners = new Set();
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('ef-hotel') : null;

  function openDb() {
    return new Promise((ok, bad) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => bad(r.error);
    });
  }
  const tx = (mode, fn) => new Promise((ok, bad) => {
    const t = db.transaction('kv', mode), st = t.objectStore('kv'); let res;
    const r = fn(st); if (r) r.onsuccess = () => { res = r.result; };
    t.oncomplete = () => ok(res); t.onerror = () => bad(t.error); t.onabort = () => bad(t.error);
  });
  const idbGet = k => tx('readonly', st => st.get(k));
  const idbPut = (k, v) => tx('readwrite', st => st.put(v, k));
  const idbKeys = () => tx('readonly', st => st.getAllKeys());
  const idbDel = k => tx('readwrite', st => st.delete(k));

  async function load() {
    db = await openDb();
    S = await idbGet(KEY);
    if (!S) { S = blank(); await idbPut(KEY, S); }
    migrate();
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* not offered */ }
    if (bc) bc.onmessage = async e => { if (e.data === 'saved') { S = await idbGet(KEY); migrate(); emit(); } };
    snapshot();
    return S;
  }
  function migrate() {
    const d = DEFAULT_SETTINGS, savedRev = (S.settings && S.settings.rev) || 0;
    S.settings = Object.assign(clone(d), S.settings || {});
    for (const k of ['hotel', 'tax']) S.settings[k] = Object.assign(clone(d[k]), S.settings[k] || {});
    for (const t of Object.keys(d.types)) S.settings.types[t] = Object.assign(clone(d.types[t]), (S.settings.types || {})[t] || {});
    if (savedRev < 2) { S.settings.checkTime = '11:00'; S.settings.rev = 2; }   // one-time move from 12 PM to 11 AM (2026-12-19)
    if (savedRev < 3) {                                                          // the first default login is replaced, unless someone already changed it
      if (!S.settings.passHash || S.settings.passHash === '3d3becaad5b21deef10e17676d1a436e78e19af709e60e4363bca78d45d258ac') Object.assign(S.settings, { loginId: d.loginId, passHash: d.passHash });
      S.settings.rev = 3;
    }
    S.house = S.house || {}; S.log = S.log || []; S.bookings = S.bookings || []; S.rooms = S.rooms && S.rooms.length ? S.rooms : clone(DEFAULT_ROOMS);
    if (savedRev < 4) {                                                          // placeholder names (SD-1, D-1 ...) become the real numbers once
      for (const r of S.rooms) if (ROOM_NO[r.id] && r.no === PLACEHOLDER(r.id)) r.no = ROOM_NO[r.id];
      S.settings.rev = 4;
    }
    if (savedRev < 5) {                                                          // Super Deluxe 4,999 -> 5,499 a night (user, 2026-12-20); a rate someone set by hand is kept
      if (S.settings.types.sd && +S.settings.types.sd.rate === 4999) S.settings.types.sd.rate = 5499;
      S.settings.rev = 5;
    }
    if (savedRev < 6) {                                                          // 5% GST on every bill (user, 2026-12-23); bills already closed stay as they were given
      const before = clone(S.settings.tax);
      S.settings.tax = clone(d.tax);
      for (const b of S.bookings) b.tax = ACTIVE.includes(b.status) ? clone(d.tax) : b.tax || before;
      S.settings.rev = 6;
    }
    if (savedRev < 7) {                                                          // GST number from the client (2026-12-23); one typed in by hand is kept
      if (!S.settings.hotel.gstin) S.settings.hotel.gstin = d.hotel.gstin;
      S.settings.rev = 7;
    }
    if (savedRev < 8) {                                                          // prices include the GST instead of adding it (user, 2026-12-23); closed bills stay as they were given
      if (S.settings.tax.mode === 'extra') S.settings.tax.mode = 'included';
      for (const b of S.bookings) if (ACTIVE.includes(b.status) && b.tax && b.tax.mode === 'extra') b.tax.mode = 'included';
      S.settings.rev = 8;
    }
  }
  function save(what) {
    if (what) { S.log.unshift({ at: Date.now(), what }); if (S.log.length > 3000) S.log.length = 3000; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => { await idbPut(KEY, S); if (bc) bc.postMessage('saved'); }, 60);
    emit();
  }
  async function flush() { clearTimeout(saveTimer); await idbPut(KEY, S); if (bc) bc.postMessage('saved'); }
  // one copy a day, the last 14 days, so a mistake can be undone from Settings
  async function snapshot() {
    const k = 'snap-' + today();
    try {
      if (!(await idbGet(k))) await idbPut(k, clone(S));
      const keys = (await idbKeys()).filter(x => String(x).startsWith('snap-')).sort();
      while (keys.length > 14) await idbDel(keys.shift());
    } catch (e) { /* snapshot is a bonus */ }
  }
  async function snapshots() { return (await idbKeys()).filter(x => String(x).startsWith('snap-')).sort().reverse(); }
  async function restoreSnapshot(k) { const s = await idbGet(k); if (!s) throw new Error('Snapshot not found'); S = s; migrate(); save(`Restored the copy from ${k.slice(5)}`); await flush(); }
  const on = fn => listeners.add(fn);
  const emit = () => listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

  /* ---------- rooms & rules ---------- */
  const set = () => S.settings;
  const rooms = () => S.rooms;
  const room = id => S.rooms.find(r => r.id === id);
  // the time agreed for each booking; older bookings have none and follow the house time
  const timeIn = b => b.fromTime || set().checkTime, timeOut = b => b.toTime || set().checkTime;
  const typeOf = r => set().types[r.type] || { name: r.type, rate: 0 };
  const ACTIVE = ['reserved', 'in'];
  const STATUS = { reserved: 'Reserved', in: 'In house', out: 'Checked out', cancelled: 'Cancelled', noshow: 'No-show' };
  const booking = id => S.bookings.find(b => b.id === id);
  const forRoom = id => S.bookings.filter(b => b.roomId === id);
  const covers = (b, d) => b.from <= d && d < b.to;
  const overlaps = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
  const blockOf = (roomId, d) => { const bl = (S.house[roomId] || {}).block; return bl && bl.from <= d && d <= bl.to ? bl : null; };

  const slept = b => { const d = b.checkedOutAt ? iso(new Date(b.checkedOutAt)) : b.to; return d < b.to ? d : b.to; };   // left the same day: the night was free again
  // why a room can't take a stay from..to (null when it can)
  function clash(roomId, from, to, exceptId) {
    const b = S.bookings.find(x => x.roomId === roomId && x.id !== exceptId && ACTIVE.includes(x.status) && overlaps(from, to, x.from, x.to));
    if (b) return `Booked for ${b.guest.name} (${fmt(b.from)} – ${fmt(b.to)}, ${b.ref})`;
    const bl = (S.house[roomId] || {}).block;
    // nights already slept in, so a back-dated stay can't go on top of another guest's
    const o = S.bookings.find(x => x.roomId === roomId && x.id !== exceptId && x.status === 'out' && overlaps(from, to, x.from, slept(x)));
    if (o) return `${o.guest.name} stayed then (${fmt(o.from)} – ${fmt(o.to)}, ${o.ref})`;
    if (bl && overlaps(from, to, bl.from, addDays(bl.to, 1))) return `Blocked: ${bl.reason || 'not available'} (${fmt(bl.from)} – ${fmt(bl.to)})`;
    return null;
  }
  // same-day changeover: the room is free by date, but one guest arrives before the other leaves (a warning, not a stop)
  function tight(roomId, d, exceptId) {
    const near = S.bookings.filter(x => x.roomId === roomId && x.id !== exceptId && ACTIVE.includes(x.status));
    const before = near.find(x => x.to === d.from && timeOut(x) > timeIn(d)), after = near.find(x => x.from === d.to && timeIn(x) < timeOut(d));
    return [before && `${before.guest.name} leaves ${room(roomId).no} at ${time12(timeOut(before))} on ${fmt(before.to)}, after this guest arrives at ${time12(timeIn(d))}.`,
      after && `${after.guest.name} arrives in ${room(roomId).no} at ${time12(timeIn(after))} on ${fmt(after.from)}, before this guest leaves at ${time12(timeOut(d))}.`].filter(Boolean);
  }
  const freeRooms = (type, from, to, exceptId) => S.rooms.filter(r => (!type || r.type === type) && !clash(r.id, from, to, exceptId));

  // what the front desk should see for a room on a date (today uses the clock as well)
  function roomState(roomId, d = today()) {
    const isToday = d === today(), h = S.house[roomId] || {};
    const mine = forRoom(roomId).filter(b => ACTIVE.includes(b.status) || (d < today() && b.status === 'out'));   // past dates show who stayed
    const inHouse = isToday ? mine.find(b => b.status === 'in') : null;
    const arriving = mine.find(b => b.status === 'reserved' && (isToday ? b.from <= d : b.from === d) && b.to > d);
    const staying = mine.find(b => covers(b, d));
    const leaving = mine.find(b => b.to === d && (isToday ? b.status === 'in' : true));
    const block = blockOf(roomId, d);
    const late = (b) => isToday && (b.to < d || (b.to === d && minutesNow() > toMin(timeOut(b)) + (+set().graceMin || 0)));
    if (inHouse) {
      if (inHouse.to <= d) return { key: late(inHouse) ? 'late' : 'due', b: inHouse, next: arriving };
      return { key: 'in', b: inHouse };
    }
    if (block) return { key: 'blocked', block };
    if (arriving) return { key: 'arriving', b: arriving, overdue: arriving.from < d };
    if (!isToday && staying) return { key: 'in', b: staying };
    if (!isToday && leaving) return { key: 'due', b: leaving };
    if (isToday && h.dirty) return { key: 'cleaning', next: mine.find(b => b.from > d) };
    return { key: 'free', next: mine.filter(b => b.from > d).sort((a, b) => a.from < b.from ? -1 : 1)[0] };
  }

  /* ---------- money ---------- */
  function bill(b) {
    const n = Math.max(1, nights(b.from, b.to));
    const room = Math.round((+b.rate || 0) * n);
    const extras = (b.extras || []).reduce((s, x) => s + (+x.amt || 0), 0);
    const discount = +b.discount || 0;
    const sub = Math.max(0, room + extras - discount);
    const tx = b.tax || set().tax, r = (+tx.rate || 0) / 100;
    let tax = 0, total = sub;
    if (tx.mode === 'extra') { tax = Math.round(sub * r); total = sub + tax; }
    else if (tx.mode === 'included') tax = Math.round(sub - sub / (1 + r));
    const paid = (b.payments || []).reduce((s, p) => s + (+p.amt || 0), 0);
    return { nights: n, room, extras, discount, sub, tax, taxMode: tx.mode, taxRate: +tx.rate || 0, total, paid, due: total - paid };
  }

  /* ---------- actions ---------- */
  function check(cond, msg) { if (!cond) throw new Error(msg); }
  function validStay(d) {
    check(d.guest && d.guest.name && d.guest.name.trim(), 'Enter the guest name.');
    const ph = digits(d.guest.phone);
    check(ph.length >= 10, 'Enter a 10-digit mobile number.');
    check(room(d.roomId), 'Choose a room.');
    check(/^\d{4}-\d\d-\d\d$/.test(d.from) && /^\d{4}-\d\d-\d\d$/.test(d.to), 'Choose the dates.');
    check(d.to > d.from, 'Check-out must be at least one day after check-in.');
    check([d.fromTime, d.toTime].every(x => !x || /^([01]\d|2[0-3]):[0-5]\d$/.test(x)), 'Check the check-in and check-out times.');
    check(+d.adults >= 1, 'At least one adult.');
    check(+d.rate >= 0, 'Check the rate.');
  }
  function newRef() { S.seq = (S.seq || 0) + 1; return 'EF-' + String(S.seq).padStart(4, '0'); }

  function createBooking(d) {
    validStay(d);
    const c = clash(d.roomId, d.from, d.to); check(!c, `${room(d.roomId).no} is not free: ${c}`);
    const b = {
      id: uid('b'), ref: newRef(), status: 'reserved', createdAt: Date.now(),
      guest: { name: d.guest.name.trim(), phone: d.guest.phone.trim(), email: (d.guest.email || '').trim(), city: (d.guest.city || '').trim(), address: (d.guest.address || '').trim(),
               idType: d.guest.idType || '', idNo: (d.guest.idNo || '').trim() },
      adults: +d.adults || 1, children: +d.children || 0, roomId: d.roomId, from: d.from, to: d.to, fromTime: d.fromTime || set().checkTime, toTime: d.toTime || set().checkTime,
      rate: Math.round(+d.rate), discount: Math.round(+d.discount || 0), extras: [], payments: [], tax: clone(set().tax),
      source: d.source || 'Walk-in', otaRef: (d.otaRef || '').trim(), notes: (d.notes || '').trim(), sample: !!d.sample,
    };
    if (d.past) markStay(b, d);
    if (+d.advance > 0) b.payments.push({ id: uid('p'), amt: Math.round(+d.advance), method: d.method || 'Cash', at: d.past ? payAt(d.paidOn) : d.paidAt || Date.now(), note: d.past ? '' : 'Advance' });
    S.bookings.push(b);
    if (d.past) houseAfter(b);
    save(`${d.past ? 'Back-dated booking' : 'New booking'} ${b.ref}: ${b.guest.name}, ${room(b.roomId).no}, ${fmt(b.from)} – ${fmt(b.to)}`);
    return b;
  }
  // a guest who has already come (and maybe left): used for back-dated bookings and for one that was never checked in on the screen
  const atTime = (day, hhmm) => { const x = new Date(`${day}T${/^\d\d:\d\d/.test(hhmm || '') ? hhmm : set().checkTime}`); return x.getTime(); };
  function markStay(b, d) {
    const t = today(), inAt = atTime(b.from, d.inTime);
    check(['in', 'out'].includes(d.past), 'Choose if the guest has left or is still here.');
    check(inAt <= Date.now(), 'The arrival time is in the future.');
    if (d.past === 'out') {
      check(b.to <= t, 'The guest cannot have left on a future date. Correct the check-out date, or choose "Still staying".');
      const outAt = atTime(b.to, d.outTime);
      check(outAt <= Date.now(), 'The check-out time is in the future.');
      b.checkedOutAt = outAt;
    } else {
      check(b.to >= t, 'The check-out date has passed. Correct it, or choose "Already left".');
      const occ = S.bookings.find(x => x.roomId === b.roomId && x.status === 'in' && x.id !== b.id);
      check(!occ, `${room(b.roomId).no} still has ${occ ? occ.guest.name : ''} checked in.`);
    }
    b.checkedInAt = inAt; b.status = d.past; b.back = true;
  }
  function houseAfter(b) {          // the room itself, once a past stay is saved
    const busy = S.bookings.some(x => x.roomId === b.roomId && x.status === 'in' && x.id !== b.id);
    if (b.status === 'in') S.house[b.roomId] = Object.assign({}, S.house[b.roomId], { dirty: false });
    else if (b.status === 'out' && b.to === today() && !busy) S.house[b.roomId] = Object.assign({}, S.house[b.roomId], { dirty: true });
  }
  // every booking can be corrected, old ones too; what changed is written in Recent activity
  function updateBooking(id, d) {
    const b = booking(id); check(b, 'Booking not found.');
    const next = Object.assign({}, b, d, { guest: Object.assign({}, b.guest, d.guest || {}) });
    validStay(next);
    const moved = next.roomId !== b.roomId || next.from !== b.from || next.to !== b.to, been = b.status === 'in' || b.status === 'out';
    if (been) check(next.from <= today(), 'The guest has already arrived; the check-in date can\'t be in the future.');
    if (b.status === 'out' && next.to !== b.to) check(next.to <= today(), 'The guest has already left; the check-out date can\'t be in the future.');
    if (moved && (been || b.status === 'reserved')) { const c = clash(next.roomId, next.from, next.to, id); check(!c, `${room(next.roomId).no} is not free: ${c}`); }
    if (b.status === 'in' && next.roomId !== b.roomId) {
      const occ = S.bookings.find(x => x.roomId === next.roomId && x.status === 'in' && x.id !== id);
      check(!occ, `${room(next.roomId).no} still has ${occ ? occ.guest.name : ''} checked in.`);
    }
    const g = {}; for (const k of ['name', 'phone', 'email', 'city', 'address', 'idType', 'idNo']) g[k] = String(next.guest[k] || '').trim();
    const v = { adults: +next.adults, children: +next.children || 0, roomId: next.roomId, from: next.from, to: next.to, fromTime: timeIn(next), toTime: timeOut(next), rate: Math.round(+next.rate), discount: Math.round(+next.discount || 0),
      source: next.source, otaRef: (next.otaRef || '').trim(), notes: (next.notes || '').trim(), status: b.status };
    if (been) {                     // the real arrival and leaving times follow the dates
      const hm = ts => new Date(ts).toTimeString().slice(0, 5);
      const re = (ts, day, time) => { const dd = day || iso(new Date(ts)), tt = time || hm(ts); return dd === iso(new Date(ts)) && tt === hm(ts) ? ts : atTime(dd, tt); };
      if (b.checkedInAt) v.checkedInAt = re(b.checkedInAt, next.from !== b.from ? next.from : '', d.inTime);
      if (b.checkedOutAt) v.checkedOutAt = re(b.checkedOutAt, next.to !== b.to ? next.to : '', d.outTime);
      check((v.checkedInAt || 0) <= Date.now(), 'The arrival time is in the future.');
      check((v.checkedOutAt || 0) <= Date.now(), 'The check-out time is in the future.');
      check(!v.checkedOutAt || !v.checkedInAt || v.checkedOutAt >= v.checkedInAt, 'The check-out is before the guest checked in.');
    } else if (b.status === 'reserved' && d.past) markStay(Object.assign(v, { id }), d);
    // what changed, for the owner
    const diff = [], ch = (label, a, z, show = true) => { if (String(a ?? '') !== String(z ?? '')) diff.push(show ? `${label} ${a || '–'} → ${z || '–'}` : label); };
    ch('name', b.guest.name, g.name); ch('mobile', b.guest.phone, g.phone);
    ch('room', room(b.roomId).no, room(v.roomId).no); ch('dates', `${fmt(b.from)} – ${fmt(b.to)}`, `${fmt(v.from)} – ${fmt(v.to)}`);
    ch('check-in time', time12(timeIn(b)), time12(timeIn(v))); ch('check-out time', time12(timeOut(b)), time12(timeOut(v)));
    ch('rate', inr(b.rate), inr(v.rate)); ch('discount', inr(b.discount || 0), inr(v.discount));
    if (b.status !== v.status) diff.push(`marked ${STATUS[v.status].toLowerCase()}`);
    if (been) { ch('arrived', b.checkedInAt && stamp(b.checkedInAt), v.checkedInAt && stamp(v.checkedInAt)); ch('left', b.checkedOutAt && stamp(b.checkedOutAt), v.checkedOutAt && stamp(v.checkedOutAt)); }
    ch('address', b.guest.address, g.address, false); ch('city', b.guest.city, g.city, false); ch('email', b.guest.email, g.email, false);
    ch('ID proof', `${b.guest.idType || ''} ${b.guest.idNo || ''}`, `${g.idType} ${g.idNo}`, false); ch('guests', pax2(b), pax2(v));
    ch('booked through', b.source, v.source); ch('booking-site ID', b.otaRef, v.otaRef, false); ch('notes', b.notes, v.notes, false);
    if (!diff.length) return b;
    if (b.status === 'in' && v.roomId !== b.roomId) { S.house[b.roomId] = Object.assign({}, S.house[b.roomId], { dirty: true }); S.house[v.roomId] = Object.assign({}, S.house[v.roomId], { dirty: false }); }
    const came = b.status !== v.status;
    Object.assign(b, v, { guest: Object.assign({}, b.guest, g) });
    if (came) houseAfter(b);
    save(`Edited ${b.ref} (${b.guest.name}): ${diff.join(', ')}`);
    return b;
  }
  const pax2 = b => `${b.adults}+${b.children || 0}`;
  function checkIn(id, d = {}) {
    const b = booking(id); check(b && b.status === 'reserved', 'This booking is not waiting to check in.');
    const t = today();
    check(b.from <= t, `This stay starts on ${fmtW(b.from)}. Change the dates first to check in today.`);
    if (b.from < t) { // came a day late: charge from today
      check(b.to > t, 'The stay dates have passed. Change the dates first.');
      b.from = t;
    }
    const occ = S.bookings.find(x => x.roomId === b.roomId && x.status === 'in' && x.id !== id);
    check(!occ, `${room(b.roomId).no} still has ${occ ? occ.guest.name : ''} checked in. Check them out or move this guest.`);
    if (d.guest) Object.assign(b.guest, d.guest);
    if (d.adults) b.adults = +d.adults;
    if (d.children !== undefined) b.children = +d.children || 0;
    if (+d.advance > 0) b.payments.push({ id: uid('p'), amt: Math.round(+d.advance), method: d.method || 'Cash', at: Date.now(), note: 'At check-in' });
    b.status = 'in'; b.checkedInAt = Date.now();
    S.house[b.roomId] = Object.assign({}, S.house[b.roomId], { dirty: false });
    save(`Checked in ${b.ref}: ${b.guest.name} to ${room(b.roomId).no}`);
    return b;
  }
  // the stay's last day for a guest who left at `at`: nights follow the real check-out date, at least one
  function leaveOn(b, at) {
    const min = x => Math.floor(x / 6e4), d = Number.isFinite(at) ? iso(new Date(at)) : '';
    check(d, 'Choose the check-out date and time.');
    check(min(at) <= min(Date.now()), 'The check-out time is in the future.');
    check(d >= b.from && (!b.checkedInAt || min(at) >= min(b.checkedInAt)), 'The check-out is before the guest checked in.');
    if (b.checkedOutAt && d === iso(new Date(b.checkedOutAt))) return b.to;   // only the time was corrected
    const to = d > b.from ? d : addDays(b.from, 1);
    const c = to > b.to && S.bookings.find(x => x.id !== b.id && x.roomId === b.roomId && ['in', 'out'].includes(x.status) && overlaps(b.to, to, x.from, x.to));
    check(!c, `${room(b.roomId).no} was taken by ${c ? `${c.guest.name} (${fmt(c.from)} – ${fmt(c.to)}, ${c.ref})` : ''} then.`);
    return to;
  }
  const stamp = ts => new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  function changeCheckOut(id, at) {
    const b = booking(id); check(b && b.status === 'out', 'This guest has not checked out.');
    const to = leaveOn(b, at), was = b.checkedOutAt;
    b.to = to; b.checkedOutAt = at;
    save(`Check-out of ${b.ref} changed from ${stamp(was)} to ${stamp(at)}: ${b.guest.name}`);
    return b;
  }
  function checkOut(id, d = {}) {
    const b = booking(id); check(b && b.status === 'in', 'This guest is not checked in.');
    const at = d.at === undefined ? Date.now() : d.at;
    b.to = leaveOn(b, at);
    if (+d.pay > 0) b.payments.push({ id: uid('p'), amt: Math.round(+d.pay), method: d.method || 'Cash', at: Date.now(), note: 'At check-out' });
    b.status = 'out'; b.checkedOutAt = at;
    S.house[b.roomId] = Object.assign({}, S.house[b.roomId], { dirty: true });
    const bl = bill(b);
    save(`Checked out ${b.ref}: ${b.guest.name} from ${room(b.roomId).no}, ${stamp(at)}` + (bl.due > 0 ? `, ${inr(bl.due)} still due` : ''));
    return b;
  }
  function cancel(id, reason, noShow) {
    const b = booking(id); check(b && b.status === 'reserved', 'Only bookings that have not checked in can be cancelled.');
    b.status = noShow ? 'noshow' : 'cancelled'; b.cancelledAt = Date.now(); b.cancelReason = (reason || '').trim();
    save(`${noShow ? 'No-show' : 'Cancelled'} ${b.ref}: ${b.guest.name}` + (b.cancelReason ? ` (${b.cancelReason})` : ''));
    return b;
  }
  // for false or test entries: the booking and its payments go for good; one line stays in Recent activity so the owner can see it
  function erase(id, reason) {
    const b = booking(id); check(b, 'Booking not found.');
    const paid = bill(b).paid, why = (reason || '').trim();
    S.bookings = S.bookings.filter(x => x.id !== id);
    save(`Erased ${b.ref}: ${b.guest.name}, ${room(b.roomId).no}, ${fmt(b.from)} – ${fmt(b.to)}, ${STATUS[b.status].toLowerCase()}, ${inr(paid)} paid` + (why ? ` (${why})` : ''));
  }
  const payAt = day => { check(!day || day <= today(), 'The payment date is in the future.'); return !day || day === today() ? Date.now() : atTime(day, '12:00'); };
  const onDay = day => day && day !== today() ? `, dated ${fmt(day)}` : '';
  function addPayment(id, amt, method, note, day) {
    const b = booking(id); check(b, 'Booking not found.'); check(+amt > 0, 'Enter the amount.');
    b.payments.push({ id: uid('p'), amt: Math.round(+amt), method: method || 'Cash', at: payAt(day), note: (note || '').trim() });
    save(`Payment ${inr(amt)} (${method}) for ${b.ref}: ${b.guest.name}${onDay(day)}`);
  }
  function refund(id, amt, method, note, day) {
    const b = booking(id); check(b, 'Booking not found.'); check(+amt > 0, 'Enter the refund amount.');
    const paid = bill(b).paid; check(+amt <= paid, `Only ${inr(paid)} has been paid on this booking.`);
    b.payments.push({ id: uid('p'), amt: -Math.round(+amt), method: method || 'Cash', at: payAt(day), note: (note || 'Refund').trim(), refund: true });
    save(`Refund ${inr(amt)} (${method}) on ${b.ref}: ${b.guest.name}${onDay(day)}`);
  }
  function removePayment(id, pid) {
    const b = booking(id); const p = b && b.payments.find(x => x.id === pid); check(p, 'Payment not found.');
    b.payments = b.payments.filter(x => x.id !== pid);
    save(`Removed payment ${inr(p.amt)} (${p.method}) from ${b.ref}`);
  }
  function addExtra(id, label, amt) {
    const b = booking(id); check(b, 'Booking not found.'); check(label && +amt, 'Enter the item and amount.');
    b.extras.push({ id: uid('x'), t: label.trim(), amt: Math.round(+amt), at: Date.now() });
    save(`Added ${label} ${inr(amt)} to ${b.ref}`);
  }
  function removeExtra(id, xid) {
    const b = booking(id); const x = b && b.extras.find(e => e.id === xid); check(x, 'Item not found.');
    b.extras = b.extras.filter(e => e.id !== xid);
    save(`Removed ${x.t} from ${b.ref}`);
  }
  function setDiscount(id, amt) { const b = booking(id); check(b, 'Booking not found.'); b.discount = Math.max(0, Math.round(+amt || 0)); save(`Discount ${inr(b.discount)} on ${b.ref}`); }
  function markClean(roomId, dirty = false) { S.house[roomId] = Object.assign({}, S.house[roomId], { dirty }); save(`${room(roomId).no} marked ${dirty ? 'for cleaning' : 'clean'}`); }
  function block(roomId, from, to, reason) {
    check(to >= from, 'The end date is before the start date.');
    const b = S.bookings.find(x => x.roomId === roomId && ACTIVE.includes(x.status) && overlaps(from, addDays(to, 1), x.from, x.to));
    check(!b, `${room(roomId).no} has a booking then: ${b ? b.guest.name + ', ' + b.ref : ''}`);
    S.house[roomId] = Object.assign({}, S.house[roomId], { block: { from, to, reason: (reason || '').trim() } });
    save(`Blocked ${room(roomId).no} ${fmt(from)} – ${fmt(to)}${reason ? ': ' + reason : ''}`);
  }
  function unblock(roomId) { const h = S.house[roomId]; if (h) delete h.block; save(`Unblocked ${room(roomId).no}`); }

  function saveSettings(patch) { Object.assign(S.settings, patch); save('Settings changed'); }
  function saveRooms(list) {
    const nos = list.map(r => r.no.trim().toUpperCase());
    check(nos.every(Boolean), 'Every room needs a number.');
    check(new Set(nos).size === nos.length, 'Two rooms have the same number.');
    for (const r of S.rooms) if (!list.find(x => x.id === r.id)) check(!S.bookings.some(b => b.roomId === r.id && ACTIVE.includes(b.status)), `${r.no} has upcoming bookings; move them first.`);
    S.rooms = list.map(r => ({ id: r.id || uid('r'), no: r.no.trim(), type: r.type }));
    save('Rooms changed: ' + S.rooms.map(r => r.no).join(', '));
  }

  /* ---------- PIN ---------- */
  async function hash(s) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ef-hotel:' + s));
    return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const idKey = id => String(id || '').trim().replace(/\s+/g, ' ').toLowerCase();
  async function setLogin(id, pass) {
    check(/^[a-z0-9 ._-]{3,30}$/.test(idKey(id)), 'The ID needs 3 to 30 letters, numbers or spaces.');
    check(String(pass).length >= 4, 'Use at least 4 characters for the password.');
    S.settings.loginId = idKey(id); S.settings.passHash = await hash(idKey(id) + ':' + pass); save('Reception login changed'); await flush();
  }
  async function loginOk(id, pass) { return idKey(id) === S.settings.loginId && (await hash(idKey(id) + ':' + pass)) === S.settings.passHash; }

  /* ---------- backup ---------- */
  function exportJson() { S.backupAt = Date.now(); save('Backup downloaded'); return JSON.stringify({ app: 'elementa-hotel', at: new Date().toISOString(), state: S }, null, 1); }
  async function importJson(text) {
    const o = JSON.parse(text);
    const st = o && o.app === 'elementa-hotel' ? o.state : null;
    check(st && Array.isArray(st.bookings) && Array.isArray(st.rooms), 'This is not an Elementa front-desk backup file.');
    await idbPut('snap-before-restore-' + Date.now(), clone(S));
    S = st; migrate(); save(`Restored a backup file (${st.bookings.length} bookings)`); await flush();
  }
  async function wipe() { const { loginId, passHash } = S.settings; S = blank(); Object.assign(S.settings, { loginId, passHash }); save('All data cleared'); await flush(); }

  /* ---------- sample data (for showing the system; removable) ---------- */
  function sample() {
    const names = ['Rohit Sharma', 'Priya Malik', 'Aman Goel', 'Neha Dahiya', 'Vikas Rathi', 'Simran Kaur', 'Arjun Mehta', 'Kavya Jain', 'Rahul Yadav', 'Pooja Saini',
      'Deepak Hooda', 'Anjali Verma', 'Sandeep Dhankhar', 'Meera Arora', 'Karan Bhatia', 'Ritu Chauhan', 'Manish Gupta', 'Sneha Kapoor', 'Nitin Sangwan', 'Isha Khanna'];
    let rnd = 7; const R = n => { rnd = (rnd * 9301 + 49297) % 233280; return Math.floor(rnd / 233280 * n); };
    const t = today(), made = [];
    for (const r of S.rooms) {
      let d = addDays(t, -45 + R(4));
      while (d < addDays(t, 20)) {
        const n = 1 + R(3), from = d, to = addDays(d, n);
        if (R(10) < 7 && !clash(r.id, from, to)) {
          const src = set().sources[R(7)], rate = typeOf(r).rate - (R(4) === 0 ? 500 : 0);
          const g = names[R(names.length)];
          made.push({ r, from, to, g, src, rate, adults: 1 + R(3), children: R(3) === 0 ? 1 : 0 });
        }
        d = addDays(to, R(3));
      }
    }
    for (const m of made) {
      const gi = names.indexOf(m.g);   // the same guest keeps the same number, so returning guests show up
      const b = createBooking({ guest: { name: m.g, phone: '98' + String(12345678 + gi * 3141597).slice(-8), city: ['Sonipat', 'Delhi', 'Panipat', 'Gurugram', 'Rohtak'][gi % 5] },
        adults: m.adults, children: m.children, roomId: m.r.id, from: m.from, to: m.to, rate: m.rate, source: m.src, sample: true,
        advance: R(2) ? m.rate : 0, method: set().methods[R(3)], paidAt: parse(m.from).getTime() - 86400e3 * (1 + R(5)) + (10 + R(10)) * 36e5 + R(60) * 6e4 });
      if (m.from <= t) Object.assign(b.guest, { idType: 'Aadhaar', idNo: 'XXXX XXXX ' + String(1000 + gi * 37).slice(-4) });
      b.createdAt = parse(m.from).getTime() - 86400e3 * (2 + R(20));
      if (m.to <= t) {          // stays that have ended
        if (R(12) === 0) { b.status = 'cancelled'; b.cancelledAt = b.createdAt + 864e5; continue; }
        b.status = 'out'; b.checkedInAt = parse(m.from).getTime() + (12 + R(6)) * 36e5 + R(60) * 6e4; b.checkedOutAt = parse(m.to).getTime() + (9 + R(3)) * 36e5 + R(60) * 6e4;
        if (R(3) === 0) b.extras.push({ id: uid('x'), t: 'Food & drinks', amt: 400 + R(12) * 100, at: b.checkedOutAt });
        const due = bill(b).due; if (due > 0) b.payments.push({ id: uid('p'), amt: due, method: set().methods[R(3)], at: b.checkedOutAt, note: 'At check-out' });
      } else if (m.from < t || (m.from === t && R(2))) {   // in house now
        b.status = 'in'; b.checkedInAt = Math.min(Date.now() - 6e4, parse(m.from).getTime() + 13 * 36e5);
      }
    }
    for (const r of S.rooms) if (!S.bookings.some(b => b.roomId === r.id && b.status === 'in') && R(4) === 0) S.house[r.id] = Object.assign({}, S.house[r.id], { dirty: true });
    save(`Loaded ${made.length} sample bookings`);
    return made.length;
  }
  function clearSample() {
    const n = S.bookings.filter(b => b.sample).length;
    S.bookings = S.bookings.filter(b => !b.sample);
    for (const r of S.rooms) if (S.house[r.id]) S.house[r.id].dirty = false;
    save(`Removed ${n} sample bookings`);
    return n;
  }

  /* ---------- reports ---------- */
  function report(from, to) {       // inclusive night range
    const days = dayList(from, to), stays = S.bookings;
    const live = b => ['reserved', 'in', 'out'].includes(b.status);
    const roomNights = days.length * S.rooms.length;
    const blockedNights = S.rooms.reduce((s, r) => s + days.filter(d => blockOf(r.id, d)).length, 0);
    const sellable = roomNights - blockedNights;
    let sold = 0, revenue = 0;
    const byType = {}, byRoom = {}, bySource = {}, byDay = days.map(d => ({ d, sold: 0, revenue: 0 }));
    for (const r of S.rooms) byRoom[r.id] = { no: r.no, type: r.type, nights: 0, revenue: 0 };
    for (const t of Object.keys(set().types)) byType[t] = { name: set().types[t].name, nights: 0, revenue: 0, rooms: S.rooms.filter(r => r.type === t).length };
    const inPeriod = [];
    for (const b of stays) {
      if (!live(b)) continue;
      const n = days.filter(d => covers(b, d));
      if (!n.length) continue;
      inPeriod.push(b);
      const r = room(b.roomId), rev = n.length * b.rate;
      sold += n.length; revenue += rev;
      if (byRoom[b.roomId]) { byRoom[b.roomId].nights += n.length; byRoom[b.roomId].revenue += rev; }
      if (r && byType[r.type]) { byType[r.type].nights += n.length; byType[r.type].revenue += rev; }
      const s = bySource[b.source] = bySource[b.source] || { nights: 0, revenue: 0, stays: 0 };
      s.nights += n.length; s.revenue += rev; s.stays++;
      for (const x of byDay) if (covers(b, x.d)) { x.sold++; x.revenue += b.rate; }
    }
    const t0 = parse(from).getTime(), t1 = parse(addDays(to, 1)).getTime();
    const payments = [], byMethod = {};
    for (const b of stays) for (const p of b.payments || []) if (p.at >= t0 && p.at < t1) {
      payments.push({ b, p }); byMethod[p.method] = (byMethod[p.method] || 0) + p.amt;
    }
    const extras = [];
    for (const b of stays) for (const x of b.extras || []) if (x.at >= t0 && x.at < t1 && b.status !== 'cancelled') extras.push({ b, x });
    const made = stays.filter(b => b.createdAt >= t0 && b.createdAt < t1);
    const cancelled = stays.filter(b => (b.status === 'cancelled' || b.status === 'noshow') && b.from >= from && b.from <= to);
    const arrivals = stays.filter(b => b.checkedInAt >= t0 && b.checkedInAt < t1).length;
    const departures = stays.filter(b => b.checkedOutAt >= t0 && b.checkedOutAt < t1).length;
    const dues = stays.filter(b => (b.status === 'out' || b.status === 'in') && bill(b).due > 0);
    return {
      from, to, days: days.length, roomNights, sellable, blockedNights, sold, revenue,
      occupancy: sellable ? sold / sellable : 0, adr: sold ? revenue / sold : 0, revpar: sellable ? revenue / sellable : 0,
      collected: payments.reduce((s, x) => s + x.p.amt, 0), payments, byMethod, extras, extrasTotal: extras.reduce((s, e) => s + e.x.amt, 0),
      byType, byRoom, bySource, byDay, stays: inPeriod.sort((a, b) => a.from < b.from ? -1 : 1), made, cancelled, arrivals, departures, dues,
      guests: inPeriod.reduce((s, b) => s + (+b.adults || 0) + (+b.children || 0), 0),
    };
  }

  return {
    load, on, save, flush, snapshots, restoreSnapshot, get state() { return S; },
    today, addDays, nights, dayList, parse, iso, fmt, fmtW, fmtL, time12, timeIn, timeOut, tight, inr, digits, uid,
    rooms, room, typeOf, booking, forRoom, STATUS, ACTIVE, clash, freeRooms, roomState, blockOf, bill,
    createBooking, updateBooking, checkIn, checkOut, changeCheckOut, leaveOn, cancel, erase, addPayment, refund, removePayment, addExtra, removeExtra, setDiscount,
    markClean, block, unblock, saveSettings, saveRooms, setLogin, loginOk, exportJson, importJson, wipe, sample, clearSample, report,
    settings: set,
  };
})();
