/* Elementa Farms front desk: reports and Excel. Room revenue counts each night in the period at the stay's rate;
   "collected" is money actually received in the period (by payment date). */
window.HR = (() => {
  const { $, esc, I, toast, when, whenD, typeName, pax, range } = window.APP;
  const { inr, fmt, fmtL, today, addDays } = H;
  let period = 'month', from = today(), to = today();
  const pct = x => Math.round(x * 100) + '%';

  function periodRange() {
    if (period === 'custom') return [from, to, `${fmtL(from)} – ${fmtL(to)}`];
    if (period === 'next30') return [today(), addDays(today(), 29), 'Next 30 days (bookings on the books)'];
    const [a, b, l] = range(period); return [a, b, l];
  }

  function render(el) {
    const [a, b, label] = periodRange();
    const R = H.report(a, b);
    const periods = { today: 'Today', yesterday: 'Yesterday', week: 'This week', month: 'This month', lastmonth: 'Last month', year: 'This year', next30: 'Next 30 days', custom: 'Choose dates' };
    const types = Object.entries(R.byType);
    const daily = R.byDay.length <= 62 ? R.byDay : null;
    const monthly = daily ? null : (() => { const m = {}; for (const x of R.byDay) { const k = x.d.slice(0, 7); m[k] = m[k] || { k, sold: 0, days: 0 }; m[k].sold += x.sold; m[k].days++; } return Object.values(m); })();
    const nRooms = H.rooms().length;
    const bars = daily
      ? `<div class="bars">${daily.map(x => `<div class="b${x.d === today() ? ' today' : ''}" title="${fmt(x.d)}: ${x.sold} of ${nRooms} rooms"><i style="height:${x.sold / nRooms * 100}%"></i></div>`).join('')}</div>
         <div class="bars-x">${daily.map((x, i) => `<span>${daily.length <= 16 || i % Math.ceil(daily.length / 12) === 0 ? H.parse(x.d).getDate() : ''}</span>`).join('')}</div>`
      : `<div class="bars">${monthly.map(m => `<div class="b" title="${m.k}: ${pct(m.sold / (m.days * nRooms))}"><i style="height:${m.sold / (m.days * nRooms) * 100}%"></i></div>`).join('')}</div>
         <div class="bars-x">${monthly.map(m => `<span>${H.parse(m.k + '-01').toLocaleDateString('en-IN', { month: 'short' })}</span>`).join('')}</div>`;
    const srcs = Object.entries(R.bySource).sort((x, y) => y[1].revenue - x[1].revenue);
    const meths = Object.entries(R.byMethod).sort((x, y) => y[1] - x[1]);
    el.innerHTML = `
      <div class="page-head"><div><div class="kicker">${I('chart')} Reports</div><h1>How the rooms <em>are doing</em></h1><div class="sub">${esc(label)}${period !== 'custom' && a !== b ? ` · ${fmt(a)} – ${fmt(b)}` : ''}</div></div>
        <div class="row"><button class="btn gold" type="button" data-xls>${I('down')} Download Excel</button></div></div>
      <div class="toolbar"><div class="seg">${Object.entries(periods).map(([k, l]) => `<button type="button" data-rp="${k}" class="${k === period ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${period === 'custom' ? `<input class="btn sm" type="date" value="${from}" data-rfrom aria-label="From"><input class="btn sm" type="date" value="${to}" data-rto aria-label="To">` : ''}</div>
      <div class="kpis">
        <div class="kpi"><div class="n">${Math.round(R.occupancy * 100)}<small>%</small></div><div class="l">Occupancy</div><div class="c">${R.sold} of ${R.sellable} room-nights${R.blockedNights ? ` · ${R.blockedNights} blocked` : ''}</div></div>
        <div class="kpi"><div class="n">${inr(R.revenue)}</div><div class="l">Room revenue</div><div class="c">Average ${inr(R.adr)} a night · ${inr(R.revpar)} per available room</div></div>
        <div class="kpi"><div class="n">${inr(R.collected)}</div><div class="l">Money received</div><div class="c">${R.payments.length} payment${R.payments.length === 1 ? '' : 's'}${R.extrasTotal ? ` · extras ${inr(R.extrasTotal)}` : ''}</div></div>
        <div class="kpi"><div class="n">${R.stays.length}</div><div class="l">Stays</div><div class="c">${R.guests} guests · ${R.arrivals} check-ins · ${R.departures} check-outs</div></div>
        <div class="kpi"><div class="n">${R.made.length}</div><div class="l">Bookings made</div><div class="c">in this period</div></div>
        <div class="kpi"><div class="n">${R.cancelled.length}</div><div class="l">Cancelled / no-show</div><div class="c">stays due in this period</div></div>
        <div class="kpi"><div class="n">${inr(R.dues.reduce((s, x) => s + H.bill(x).due, 0))}</div><div class="l">Still to collect</div><div class="c">${R.dues.length} guest${R.dues.length === 1 ? '' : 's'} (all dates)</div></div>
        <div class="kpi"><div class="n">${R.sold ? (R.sold / Math.max(1, R.stays.length)).toFixed(1) : '0'}</div><div class="l">Nights per stay</div><div class="c">average length</div></div>
      </div>
      <div class="panel" style="margin-bottom:18px"><div class="panel-head"><h2>${daily ? 'Rooms filled each night' : 'Occupancy by month'}</h2><span class="muted small">out of ${nRooms} rooms</span></div>${bars}</div>
      <div class="grid2" style="margin-bottom:18px">
        <div class="panel"><div class="panel-head"><h2>By room type</h2></div><table class="tbl"><thead><tr><th>Type</th><th class="r">Rooms</th><th class="r">Nights</th><th>Occupancy</th><th class="r">Revenue</th></tr></thead><tbody>
          ${types.map(([k, t]) => { const occ = t.rooms ? t.nights / (t.rooms * R.days) : 0; return `<tr><td><b>${esc(t.name)}</b></td><td class="r num">${t.rooms}</td><td class="r num">${t.nights}</td><td><div class="row" style="flex-wrap:nowrap"><div class="meter" style="flex:1"><i style="width:${Math.min(100, occ * 100)}%"></i></div><span class="num small">${pct(occ)}</span></div></td><td class="r num">${inr(t.revenue)}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="panel"><div class="panel-head"><h2>Money received by method</h2></div><table class="tbl"><thead><tr><th>Paid by</th><th class="r">Amount</th><th class="r">Share</th></tr></thead><tbody>
          ${meths.map(([m, v]) => `<tr><td><b>${esc(m)}</b></td><td class="r num">${inr(v)}</td><td class="r num">${R.collected ? pct(v / R.collected) : '–'}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">No payments in this period.</td></tr>'}</tbody>
          ${meths.length ? `<tfoot><tr><td>Total</td><td class="r num">${inr(R.collected)}</td><td></td></tr></tfoot>` : ''}</table></div>
      </div>
      <div class="grid2" style="margin-bottom:18px">
        <div class="panel"><div class="panel-head"><h2>By room</h2></div><table class="tbl"><thead><tr><th>Room</th><th class="r">Nights</th><th>Occupancy</th><th class="r">Revenue</th></tr></thead><tbody>
          ${Object.values(R.byRoom).map(r => { const occ = r.nights / R.days; return `<tr><td><b>${esc(r.no)}</b> <span class="muted small">${esc(typeName(r.type))}</span></td><td class="r num">${r.nights}</td><td><div class="row" style="flex-wrap:nowrap"><div class="meter" style="flex:1"><i style="width:${Math.min(100, occ * 100)}%"></i></div><span class="num small">${pct(occ)}</span></div></td><td class="r num">${inr(r.revenue)}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="panel"><div class="panel-head"><h2>Where bookings came from</h2></div><table class="tbl"><thead><tr><th>Booked through</th><th class="r">Stays</th><th class="r">Nights</th><th class="r">Revenue</th></tr></thead><tbody>
          ${srcs.map(([s, v]) => `<tr><td><b>${esc(s)}</b></td><td class="r num">${v.stays}</td><td class="r num">${v.nights}</td><td class="r num">${inr(v.revenue)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No stays in this period.</td></tr>'}</tbody></table></div>
      </div>
      <div class="panel-head"><h2>Stays in this period</h2><span class="muted small">${R.stays.length}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Stay</th><th class="r">Rate</th><th class="r">Total</th><th class="r">Paid</th><th class="r">Balance</th><th>Through</th><th>Status</th></tr></thead><tbody>
        ${R.stays.map(x => { const bl = H.bill(x); return `<tr class="click" data-open="${x.id}"><td><b>${x.ref}</b></td><td><b>${esc(x.guest.name)}</b><br><span class="muted small">${esc(x.guest.phone)}</span></td><td>${esc(H.room(x.roomId).no)}</td><td>${fmt(x.from)} – ${fmt(x.to)} · ${bl.nights}n</td><td class="r num">${inr(x.rate)}</td><td class="r num">${inr(bl.total)}</td><td class="r num">${inr(bl.paid)}</td><td class="r num">${bl.due > 0 ? `<b style="color:#A35A12">${inr(bl.due)}</b>` : '–'}</td><td>${esc(x.source)}</td><td><span class="chip ${x.status}">${H.STATUS[x.status]}</span></td></tr>`; }).join('')
        || '<tr><td colspan="10" class="empty" style="padding:24px">No stays in this period.</td></tr>'}</tbody></table></div>`;
    el.querySelectorAll('[data-rp]').forEach(btn => btn.onclick = () => { period = btn.dataset.rp; if (period === 'custom') { const [x, y] = range('month'); from = x; to = y; } render(el); });
    const rf = $('[data-rfrom]', el), rt = $('[data-rto]', el);
    if (rf) rf.onchange = () => { from = rf.value; if (to < from) to = from; render(el); };
    if (rt) rt.onchange = () => { to = rt.value; if (to < from) from = to; render(el); };
    $('[data-xls]', el).onclick = () => reportExcel(R, label);
  }

  /* ---------- Excel ---------- */
  function loadExcelJS() {
    if (window.ExcelJS) return Promise.resolve();
    return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
  }
  const xdate = ts => { const d = new Date(ts); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes())); };
  const xday = s => { const d = H.parse(s); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };
  const RS = '₹#,##0';
  function sheet(wb, name, cols, rows, money = [], dates = {}) {
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = cols.map(([header, key, width]) => ({ header, key, width: width || 16 }));
    rows.forEach(r => ws.addRow(r));
    const h = ws.getRow(1); h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8A6224' } }; h.alignment = { vertical: 'middle' }; h.height = 22;
    money.forEach(k => { ws.getColumn(k).numFmt = RS; });
    Object.entries(dates).forEach(([k, f]) => { ws.getColumn(k).numFmt = f; });
    return ws;
  }
  async function save(wb, name) {
    const buf = await wb.xlsx.writeBuffer();
    const u = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  }
  function csvFallback(rows, name) {
    const text = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const u = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  }
  const stayRow = x => { const bl = H.bill(x), g = x.guest; return { ref: x.ref, status: H.STATUS[x.status], name: g.name, phone: g.phone, email: g.email, city: g.city, address: g.address || '', id: g.idNo ? `${g.idType} ${g.idNo}` : '',
    room: H.room(x.roomId).no, type: typeName(H.room(x.roomId).type), from: xday(x.from), to: xday(x.to), tin: H.time12(H.timeIn(x)), tout: H.time12(H.timeOut(x)), nights: bl.nights, adults: x.adults, children: x.children, rate: x.rate,
    roomt: bl.room, extras: bl.extras, discount: bl.discount, tax: bl.tax, total: bl.total, paid: bl.paid, due: bl.due, source: x.source, ota: x.otaRef || '', booked: xdate(x.createdAt),
    cin: x.checkedInAt ? xdate(x.checkedInAt) : null, cout: x.checkedOutAt ? xdate(x.checkedOutAt) : null, notes: x.notes || '' }; };
  const STAY_COLS = [['Booking', 'ref', 10], ['Status', 'status', 13], ['Guest', 'name', 22], ['Mobile', 'phone', 15], ['Email', 'email', 22], ['City', 'city', 13], ['Address', 'address', 38], ['ID proof', 'id', 22],
    ['Room', 'room', 8], ['Type', 'type', 13], ['Check-in', 'from', 12], ['Check-in time', 'tin', 13], ['Check-out', 'to', 12], ['Check-out time', 'tout', 14], ['Nights', 'nights', 8], ['Adults', 'adults', 8], ['Children', 'children', 9], ['Rate', 'rate', 10],
    ['Room charges', 'roomt', 13], ['Extras', 'extras', 10], ['Discount', 'discount', 10], ['GST', 'tax', 9], ['Total', 'total', 11], ['Paid', 'paid', 11], ['Balance', 'due', 11],
    ['Booked through', 'source', 18], ['Booking-site ID', 'ota', 16], ['Booked on', 'booked', 17], ['Arrived', 'cin', 17], ['Left', 'cout', 17], ['Notes', 'notes', 30]];
  const STAY_MONEY = ['rate', 'roomt', 'extras', 'discount', 'tax', 'total', 'paid', 'due'];
  const STAY_DATES = { from: 'dd-mmm-yyyy', to: 'dd-mmm-yyyy', booked: 'dd-mmm-yyyy hh:mm', cin: 'dd-mmm-yyyy hh:mm', cout: 'dd-mmm-yyyy hh:mm' };
  const payRow = ({ b, p }) => ({ at: xdate(p.at), ref: b.ref, name: b.guest.name, phone: b.guest.phone, room: H.room(b.roomId).no, method: p.method, note: p.note || '', amt: p.amt });
  const PAY_COLS = [['Date & time', 'at', 18], ['Booking', 'ref', 10], ['Guest', 'name', 22], ['Mobile', 'phone', 15], ['Room', 'room', 8], ['Paid by', 'method', 18], ['Note', 'note', 24], ['Amount', 'amt', 12]];

  async function reportExcel(R, label) {
    const btn = $('[data-xls]'); if (btn) btn.disabled = true;
    const name = `Elementa-rooms-${R.from}-to-${R.to}`;
    try { await loadExcelJS(); } catch (e) {
      csvFallback([STAY_COLS.map(c => c[0]), ...R.stays.map(stayRow).map(r => STAY_COLS.map(([, k]) => r[k] instanceof Date ? r[k].toISOString().slice(0, 16).replace('T', ' ') : r[k]))], name + '-stays.csv');
      toast('No internet for Excel, so a CSV of the stays was downloaded instead.', 'bad'); if (btn) btn.disabled = false; return;
    }
    const wb = new ExcelJS.Workbook(); wb.creator = 'Elementa Farms front desk'; wb.created = new Date();
    const sum = wb.addWorksheet('Summary');
    sum.columns = [{ width: 34 }, { width: 22 }];
    const lines = [['Elementa Farms · rooms report', ''], [label, `${fmt(R.from)} – ${fmt(R.to)}`], ['', ''],
      ['Occupancy', R.occupancy], ['Room-nights sold', R.sold], ['Room-nights available', R.sellable], ['Room-nights blocked', R.blockedNights],
      ['Room revenue', R.revenue], ['Average rate a night', Math.round(R.adr)], ['Revenue per available room-night', Math.round(R.revpar)],
      ['Money received', R.collected], ...Object.entries(R.byMethod).map(([m, v]) => ['   ' + m, v]), ['Extras charged', R.extrasTotal],
      ['Stays', R.stays.length], ['Guests', R.guests], ['Check-ins', R.arrivals], ['Check-outs', R.departures], ['Bookings made', R.made.length], ['Cancelled / no-show', R.cancelled.length],
      ['Still to collect (all dates)', R.dues.reduce((s, x) => s + H.bill(x).due, 0)], ['', ''], ['Made', new Date().toLocaleString('en-IN')]];
    lines.forEach(l => sum.addRow(l));
    sum.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF8A6224' } };
    sum.eachRow((row, i) => { const v = row.getCell(2).value, k = String(row.getCell(1).value || '');
      if (k === 'Occupancy') row.getCell(2).numFmt = '0%';
      else if (typeof v === 'number' && /revenue|rate|received|charged|collect|^\s/i.test(k)) row.getCell(2).numFmt = RS; });
    sheet(wb, 'Stays', STAY_COLS, R.stays.map(stayRow), STAY_MONEY, STAY_DATES);
    sheet(wb, 'Payments', PAY_COLS, R.payments.slice().sort((x, y) => x.p.at - y.p.at).map(payRow), ['amt'], { at: 'dd-mmm-yyyy hh:mm' });
    sheet(wb, 'Rooms', [['Room', 'no', 10], ['Type', 'type', 14], ['Nights sold', 'nights', 12], ['Occupancy', 'occ', 12], ['Revenue', 'revenue', 14]],
      Object.values(R.byRoom).map(r => ({ no: r.no, type: typeName(r.type), nights: r.nights, occ: r.nights / R.days, revenue: r.revenue })), ['revenue'], { occ: '0%' });
    sheet(wb, 'Booked through', [['Source', 's', 22], ['Stays', 'stays', 10], ['Nights', 'nights', 10], ['Revenue', 'revenue', 14]],
      Object.entries(R.bySource).map(([s, v]) => ({ s, ...v })), ['revenue']);
    sheet(wb, 'Nights', [['Date', 'd', 14], ['Rooms filled', 'sold', 13], ['Occupancy', 'occ', 12], ['Room revenue', 'revenue', 14]],
      R.byDay.map(x => ({ d: xday(x.d), sold: x.sold, occ: x.sold / H.rooms().length, revenue: x.revenue })), ['revenue'], { d: 'ddd dd-mmm-yyyy', occ: '0%' });
    await save(wb, name + '.xlsx');
    if (btn) btn.disabled = false; toast('Excel downloaded');
  }
  async function paymentsExcel(rows, a, b) {
    const name = `Elementa-payments-${a}-to-${b}`;
    try { await loadExcelJS(); } catch (e) {
      csvFallback([PAY_COLS.map(c => c[0]), ...rows.map(payRow).map(r => PAY_COLS.map(([, k]) => r[k] instanceof Date ? r[k].toISOString().slice(0, 16).replace('T', ' ') : r[k]))], name + '.csv');
      toast('No internet for Excel, so a CSV was downloaded instead.', 'bad'); return;
    }
    const wb = new ExcelJS.Workbook(); wb.creator = 'Elementa Farms front desk';
    const ws = sheet(wb, 'Payments', PAY_COLS, rows.slice().sort((x, y) => x.p.at - y.p.at).map(payRow), ['amt'], { at: 'dd-mmm-yyyy hh:mm' });
    const tot = ws.addRow({ note: 'Total', amt: rows.reduce((s, r) => s + r.p.amt, 0) }); tot.font = { bold: true };
    const by = {}; rows.forEach(r => { by[r.p.method] = (by[r.p.method] || 0) + r.p.amt; });
    sheet(wb, 'By method', [['Paid by', 'm', 22], ['Amount', 'v', 14]], Object.entries(by).map(([m, v]) => ({ m, v })), ['v']);
    await save(wb, name + '.xlsx'); toast('Excel downloaded');
  }

  return { render, paymentsExcel };
})();
