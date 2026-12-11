// Client portal: three cards counted from the inbox (where chats drop off, why they don't buy, how fast the shop
// answers). Shows only for clinics with clinics.chat_insights on (038_chat_insights.sql). Counts only, no chat text.
(() => {
let want = null;
const n = x => (+x).toLocaleString('th-TH');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const baht = x => '฿' + Math.round(x).toLocaleString('th-TH');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const day = t => new Date(t).toLocaleDateString('th-TH', {day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok'});
const wait = m => m == null ? '–' : m < 60 ? `${Math.max(1, m)} นาที` : `${(m / 60).toFixed(1)} ชม.`;
const bar = (name, value, w, hot) => `<div class="ci-row"><div><span>${name}</span><span>${value}</span></div><div class="ci-bar"><i class="${hot ? 'hot' : ''}" style="width:${w}%"></i></div></div>`;

// Strength / weakness chart: one dot per service. Right = cheaper chats than the shop's average, up = more of them
// leave a phone number than average. The cross in the middle is the shop's own average, not the market's.
function matrix(S) {
  const list = (S?.list || []).filter(s => s.chats > 0 && s.spend > 0).map(s => ({...s, cost: s.spend / s.chats, rate: s.phone / s.chats * 100})).sort((a, b) => b.spend - a.spend).slice(0, 6);   // more dots than this overlap
  if (list.length < 2) return '';
  const total = k => list.reduce((a, s) => a + s[k], 0), cost = total('spend') / total('chats'), rate = total('phone') / total('chats') * 100;
  const dx = Math.max(...list.map(s => Math.abs(s.cost - cost)), 1) * 1.3, dy = Math.max(...list.map(s => Math.abs(s.rate - rate)), .5) * 1.3;
  const most = Math.max(...list.map(s => s.chats));
  const kind = s => s.rate >= rate ? (s.cost <= cost ? ['จุดแข็ง', 'เพิ่มงบ'] : ['คนสนใจจริง แต่หาแพง', 'ปรับแอดให้ถูกลง'])
    : (s.cost <= cost ? ['ทักเยอะ แต่ไม่ไปต่อ', 'แก้ราคาหรือวิธีตอบแชท'] : ['จุดอ่อน', 'ลดงบหรือเปลี่ยนโปร']);
  const dots = list.map(s => {
    const x = 180 - (s.cost - cost) / dx * 150, y = 180 - (s.rate - rate) / dy * 135, r = 6 + 9 * Math.sqrt(s.chats / most), tx = Math.min(Math.max(x, 42), 318);
    return `<circle cx="${x}" cy="${y}" r="${r}" class="${s.phone < 5 ? 'few' : ''}"><title>${esc(s.name)} ${baht(s.cost)} ต่อแชท ให้เบอร์ ${s.rate.toFixed(1)}%</title></circle><text x="${tx}" y="${y - r - 5}" class="name">${esc(s.name)}</text>`;
  }).join('');
  return `<section class="card"><h2>จุดแข็ง จุดอ่อน ของแต่ละบริการ</h2><p class="legend">วงใหญ่คือคนทักเยอะ เส้นกลางคือค่าเฉลี่ยของร้าน (${baht(cost)} ต่อแชท ให้เบอร์ ${rate.toFixed(1)}%)</p>
    <svg class="ci-map" viewBox="0 0 360 360" role="img" aria-label="กราฟจุดแข็งจุดอ่อนของบริการ รายละเอียดอยู่ในตารางด้านล่าง">
      <line x1="8" y1="180" x2="352" y2="180"/><line x1="180" y1="22" x2="180" y2="338"/>
      <text x="180" y="12" class="end">↑ ให้เบอร์เยอะ</text><text x="180" y="355" class="end">↓ ให้เบอร์น้อย</text>
      <text x="8" y="196" class="end l">← แชทแพง</text><text x="352" y="196" class="end r">แชทถูก →</text>
      <text x="8" y="34" class="q l">คนสนใจจริง แต่หาแพง</text><text x="352" y="34" class="q r">จุดแข็ง</text>
      <text x="8" y="332" class="q l">จุดอ่อน</text><text x="352" y="332" class="q r">ทักเยอะ แต่ไม่ไปต่อ</text>
      ${dots}</svg>
    <div style="overflow-x:auto"><table class="ci-tbl"><thead><tr><th>บริการ</th><th>ค่าแอด</th><th>แชท</th><th>ต่อแชท</th><th>ให้เบอร์</th></tr></thead><tbody>
      ${list.sort((a, b) => b.chats - a.chats).map(s => { const [k, act] = kind(s); return `<tr><td><b>${esc(s.name)}</b><small>${k}: ${act}${s.phone < 5 ? ' (ข้อมูลยังน้อย)' : ''}</small></td><td>${baht(s.spend)}</td><td>${n(s.chats)}</td><td>${baht(s.cost)}</td><td>${n(s.phone)} ราย<small>${s.rate.toFixed(1)}%</small></td></tr>`; }).join('')}</tbody></table></div>
    <p class="legend">วงโปร่งคือได้เบอร์ไม่ถึง 5 ราย ยังสรุปไม่ได้ จำนวนเบอร์นับเฉพาะแชทที่ระบุได้ว่ามาจากแอดไหน จึงอาจต่ำกว่าจริง</p></section>`;
}

document.head.insertAdjacentHTML('beforeend', `<style>
#chatIns{display:grid;gap:16px}
.ci-row{margin-bottom:10px}.ci-row>div:first-child{display:flex;justify-content:space-between;gap:10px;font-variant-numeric:tabular-nums}
.ci-bar{height:9px;border-radius:5px;background:var(--tint);overflow:hidden}.ci-bar i{display:block;height:100%;background:var(--accent)}.ci-bar i.hot{background:var(--bad)}
.ci-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-bottom:14px}.ci-nums b{display:block;font-size:24px;font-variant-numeric:tabular-nums}
.ci-hours{display:flex;align-items:flex-end;gap:2px;height:80px;margin-top:6px}.ci-hours i{flex:1;background:var(--accent);opacity:.6;border-radius:3px 3px 0 0;min-height:2px}.ci-hours i.hot{background:var(--bad);opacity:1}
.ci-map{display:block;width:100%;max-width:520px;margin:12px auto;overflow:visible}.ci-map line{stroke:var(--line-2);stroke-width:1.5}
.ci-map text{fill:var(--text);font-size:11px}.ci-map .name{text-anchor:middle;font-weight:600;font-size:12px}.ci-map .end{text-anchor:middle;fill:var(--text-2)}.ci-map .q{fill:var(--text-3);font-size:10.5px;font-weight:600}.ci-map .l{text-anchor:start}.ci-map .r{text-anchor:end}
.ci-map circle{fill:var(--accent);opacity:.85}.ci-map circle.few{fill:var(--accent-tint-2);stroke:var(--accent);stroke-width:1.5;opacity:1}
.ci-tbl{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;margin-bottom:10px}.ci-tbl th,.ci-tbl td{text-align:right;padding:7px 0 7px 8px;border-bottom:1px solid var(--line-2);vertical-align:top}.ci-tbl th:first-child,.ci-tbl td:first-child{text-align:left;padding-left:0}.ci-tbl small{display:block;color:var(--text-3)}.ci-tbl td+td{white-space:nowrap}
</style>`);

function html(d) {
  // main path: each step is a part of the one above, so the biggest fall is where to look first
  const path = [['ทักเข้ามา', d.chats], ['พิมพ์ต่อหลังเพจตอบ', d.replied], ['ได้รู้ราคา', d.priced], ['พิมพ์ต่อหลังรู้ราคา', d.afterPrice]];
  const drops = path.slice(1).map(([name, v], i) => [i + 1, path[i][1] - v]).sort((a, b) => b[1] - a[1]);
  const worst = drops[0][0];
  const ends = [['ให้เบอร์โทร', d.phone], ['ยืนยันนัดในแชท', d.appt], ['ส่งสลิปในแชท', d.slip]].filter(x => x[1] > 0);   // 0 = the shop does it elsewhere, or words we miss
  const most = Math.max(...d.hours.map(h => h[0]), 1), why = d.why.concat(d.silent ? [['ได้ราคาแล้วเงียบไป', d.silent]] : []).sort((a, b) => b[1] - a[1]);
  return `${matrix(d.services)}
  <section class="card"><h2>ลูกค้าหลุดตรงไหน</h2><p class="legend" style="margin-bottom:12px">จากแชท ${n(d.chats)} ราย ตั้งแต่ ${day(d.from)} ถึง ${day(d.to)}</p>
    <p class="hl">หายมากที่สุดก่อนถึงขั้น "<b>${path[worst][0]}</b>" ${n(drops[0][1])} ราย</p>
    ${path.map(([name, v], i) => bar(name, `<b>${n(v)}</b> ราย (${pct(v, d.chats)}%)`, pct(v, d.chats), i === worst)).join('')}
    ${ends.length ? `<p class="legend" style="margin:14px 0 8px">ปลายทางที่เห็นในแชท</p>${ends.map(([name, v]) => bar(name, `<b>${n(v)}</b> ราย (${pct(v, d.chats)}%)`, pct(v, d.chats))).join('')}` : ''}</section>
  <section class="card"><h2>ทำไมเขาไม่ซื้อ</h2><p class="legend" style="margin-bottom:12px">นับจากคำที่ลูกค้าพิมพ์ เป็นค่าประมาณ คนที่ไม่ได้บอกเหตุผลจะไม่ถูกนับ</p>
    ${why.length ? why.map(([name, v]) => bar(name, `<b>${n(v)}</b> ราย`, pct(v, why[0][1]))).join('') : '<p class="legend">ยังไม่พบคำที่บอกเหตุผล</p>'}</section>
  <section class="card"><h2>ตอบแชทเร็วแค่ไหน</h2>
    <div class="ci-nums">
      <div><b>${wait(d.waitMin)}</b><span class="legend">รอคำตอบแรกจากคน (ค่ากลาง)</span></div>
      <div><b>${n(d.noReply)} ราย</b><span class="legend">ทักเกิน 1 วันแล้วไม่มีคนตอบ</span></div>
      ${d.fast.n >= 20 && d.slow.n >= 20 ? `<div><b>${pct(d.fast.phone, d.fast.n)}% กับ ${pct(d.slow.phone, d.slow.n)}%</b><span class="legend">ให้เบอร์: ตอบใน 5 นาที กับ ตอบช้าเกิน 1 ชม.</span></div>` : ''}
    </div>
    <p class="legend">คนทักตามชั่วโมง แท่งแดงคือช่วงที่ต้องรอเกิน 30 นาที ชี้ที่แท่งเพื่อดูตัวเลข</p>
    <div class="ci-hours">${d.hours.map(([c, w], h) => `<i class="${w > 30 ? 'hot' : ''}" style="height:${c / most * 100}%" title="${h} น. ทัก ${c} ราย รอ ${wait(w)}"></i>`).join('')}</div>
    <div class="axis"><span>0 น.</span><span>6 น.</span><span>12 น.</span><span>18 น.</span><span>23 น.</span></div></section>`;
}

window.chatInsights = async (sb, clinic) => {
  want = clinic;
  const {data} = await sb.rpc('client_chat_insights', {p_clinic: clinic});
  if (want !== clinic) return;
  document.getElementById('chatIns')?.remove();
  if (!data?.chats) return;
  document.querySelector('#app .kpis').insertAdjacentHTML('afterend', `<div id="chatIns">${html(data)}</div>`);
};
})();
