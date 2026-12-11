// Client portal: three cards counted from the inbox (where chats drop off, why they don't buy, how fast the shop
// answers). Shows only for clinics with clinics.chat_insights on (038_chat_insights.sql). Counts only, no chat text.
(() => {
let want = null;
const n = x => (+x).toLocaleString('th-TH');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const day = t => new Date(t).toLocaleDateString('th-TH', {day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok'});
const wait = m => m == null ? '–' : m < 60 ? `${Math.max(1, m)} นาที` : `${(m / 60).toFixed(1)} ชม.`;
const bar = (name, value, w, hot) => `<div class="ci-row"><div><span>${name}</span><span>${value}</span></div><div class="ci-bar"><i class="${hot ? 'hot' : ''}" style="width:${w}%"></i></div></div>`;

document.head.insertAdjacentHTML('beforeend', `<style>
#chatIns{display:grid;gap:16px}
.ci-row{margin-bottom:10px}.ci-row>div:first-child{display:flex;justify-content:space-between;gap:10px;font-variant-numeric:tabular-nums}
.ci-bar{height:9px;border-radius:5px;background:var(--tint);overflow:hidden}.ci-bar i{display:block;height:100%;background:var(--accent)}.ci-bar i.hot{background:var(--bad)}
.ci-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-bottom:14px}.ci-nums b{display:block;font-size:24px;font-variant-numeric:tabular-nums}
.ci-hours{display:flex;align-items:flex-end;gap:2px;height:80px;margin-top:6px}.ci-hours i{flex:1;background:var(--accent);opacity:.6;border-radius:3px 3px 0 0;min-height:2px}.ci-hours i.hot{background:var(--bad);opacity:1}
</style>`);

function html(d) {
  // main path: each step is a part of the one above, so the biggest fall is where to look first
  const path = [['ทักเข้ามา', d.chats], ['พิมพ์ต่อหลังเพจตอบ', d.replied], ['ได้รู้ราคา', d.priced], ['พิมพ์ต่อหลังรู้ราคา', d.afterPrice]];
  const drops = path.slice(1).map(([name, v], i) => [i + 1, path[i][1] - v]).sort((a, b) => b[1] - a[1]);
  const worst = drops[0][0];
  const ends = [['ให้เบอร์โทร', d.phone], ['ยืนยันนัดในแชท', d.appt], ['ส่งสลิปในแชท', d.slip]].filter(x => x[1] > 0);   // 0 = the shop does it elsewhere, or words we miss
  const most = Math.max(...d.hours.map(h => h[0]), 1), why = d.why.concat(d.silent ? [['ได้ราคาแล้วเงียบไป', d.silent]] : []).sort((a, b) => b[1] - a[1]);
  return `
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
