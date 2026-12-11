// Client portal: "จดลูกค้า" + sales summary. Shows only for clinics with clinics.lead_log on (037_client_leads.sql).
// Everything goes through the client_leads_get / client_lead_save / client_lead_delete functions.
(() => {
const ST = [['booked', 'จองแล้ว'], ['came', 'มาแล้ว'], ['bought', 'ซื้อแล้ว'], ['lost', 'ไม่ซื้อ']];
const WHY = ['แพง', 'ไกล', 'ขอคิดก่อน', 'กลัวเจ็บ', 'เงียบหาย'];
const ERR = {phone: 'ใส่เบอร์โทรให้ครบ 9–10 หลัก', service: 'เลือกบริการที่สนใจ', status: 'เลือกว่าตอนนี้ถึงไหนแล้ว',
  amount: 'ใส่ยอดเงินที่ลูกค้าจ่าย', reason: 'เลือกเหตุผลที่ไม่ซื้อ', no_access: 'บัญชีนี้ไม่มีสิทธิ์จดของคลินิกนี้', not_found: 'ไม่พบรายการนี้ อาจถูกลบไปแล้ว'};
const q = id => document.getElementById(id);
const baht = n => '฿' + Math.round(n).toLocaleString('th-TH');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

function stats(list, chats, spend) {
  const n = k => list.filter(r => r.stage >= k).length;
  const revenue = list.reduce((a, r) => a + +r.amount, 0), bought = n(3);
  return {chats, booked: n(1), came: n(2), bought, revenue, cac: bought && spend ? spend / bought : null, roas: spend ? revenue / spend : null};
}
const t = stats([{stage: 3, amount: 100}, {stage: 1, amount: 0}, {stage: 0, amount: 0}], 10, 50);
console.assert(t.booked === 2 && t.came === 1 && t.bought === 1 && t.cac === 50 && t.roas === 2, 'lead stats');

let sb, clinic, D, editing = null, view = 'report';

document.head.insertAdjacentHTML('beforeend', `<style>
main.lead-on>:not(#clinicHead):not(#leadTabs):not(#leadLog):not(#leadSum){display:none!important}
#leadLog,#leadSum{display:grid;gap:16px;width:100%;max-width:520px;justify-self:center}
#leadTabs[hidden],#leadLog[hidden],#leadSum[hidden],#leadLog [hidden]{display:none}
#leadTabs{justify-self:center}#leadTabs button{min-height:36px}
#leadLog fieldset{border:0;margin:0 0 14px;padding:0}
#leadLog legend,#leadLog .lb{display:block;font-weight:600;font-size:14px;margin-bottom:6px;padding:0}
#leadLog input[type=text]{width:100%;min-height:48px;border:1px solid var(--line-2);border-radius:8px;background:var(--surface-2);color:var(--text);padding:0 12px;font:inherit;font-size:18px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips input{position:absolute;opacity:0}
.chips span{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid var(--line-2);border-radius:999px;cursor:pointer}
.chips input:checked+span{background:var(--accent-tint-2);border-color:var(--accent);font-weight:600}
.chips input:focus-visible+span{outline:2px solid var(--accent);outline-offset:2px}
#lSave{width:100%;min-height:50px;border:0;border-radius:10px;background:var(--accent);color:#fff;font:600 16px var(--sans);cursor:pointer}
#lSave:disabled{opacity:.5;cursor:wait}
#lMsg{margin:8px 0 0;font-size:13px;min-height:20px}
.lrow{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:52px;padding:10px 0;border:0;border-top:1px solid var(--line-2);background:none;color:var(--text);font:inherit;text-align:left;cursor:pointer}
.lrow small{display:block;color:var(--text-3)}
.lstep{margin-bottom:10px}.lstep>div{display:flex;justify-content:space-between;gap:8px}
.lbar{height:10px;border-radius:5px;background:var(--tint);overflow:hidden}.lbar i{display:block;height:100%;background:var(--accent)}
.ltwo{display:grid;grid-template-columns:1fr 1fr;gap:12px;font-variant-numeric:tabular-nums}.ltwo b{display:block;font-size:26px}
.ltodo{background:var(--accent-tint-2)}
</style>`);

const chips = (name, items) => `<div class="chips">${items.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}"><span>${esc(l)}</span></label>`).join('')}</div>`;
const pick = name => document.querySelector(`#leadLog [name=${name}]:checked`)?.value;
const setPick = (name, v) => document.querySelectorAll(`#leadLog [name=${name}]`).forEach(x => x.checked = x.value === v);

function build() {
  ['leadTabs', 'leadLog', 'leadSum'].forEach(id => q(id)?.remove());
  q('clinicHead').insertAdjacentHTML('afterend', `
  <div class="seg" id="leadTabs" role="group" aria-label="หน้า"><button type="button" data-v="report">รายงานแอด</button><button type="button" data-v="log">จดลูกค้า</button><button type="button" data-v="sum">ยอดขาย</button></div>
  <div id="leadLog" hidden>
    <form class="card" id="lForm" novalidate>
      <fieldset id="lPhoneBox"><label class="lb" for="lPhone">เบอร์โทรลูกค้า</label><input type="text" id="lPhone" inputmode="numeric" autocomplete="off" placeholder="0812345678"></fieldset>
      <fieldset><legend>สนใจบริการอะไร</legend>${chips('lsvc', D.services.map(s => [s, s]))}</fieldset>
      <fieldset id="lStatus"><legend>ตอนนี้ถึงไหนแล้ว</legend>${chips('lst', ST)}</fieldset>
      <fieldset id="lAmtBox" hidden><label class="lb" for="lAmt">จ่ายเท่าไร (บาท)</label><input type="text" id="lAmt" inputmode="decimal" autocomplete="off"></fieldset>
      <fieldset id="lWhyBox" hidden><legend>ไม่ซื้อเพราะอะไร</legend>${chips('lwhy', WHY.map(w => [w, w]))}</fieldset>
      <button id="lSave">บันทึก</button>
      <p id="lMsg" role="status"></p>
      <button type="button" class="link" id="lCancel" hidden>ยกเลิกการแก้ไข</button>
      <button type="button" class="link err" id="lDel" hidden>ลบรายการนี้</button>
    </form>
    <div class="card"><h2>ล่าสุด</h2><p class="legend">แตะรายการเพื่ออัปเดต เช่น จองแล้วมาจริง</p><div id="lList"></div></div>
    <p class="note">เบอร์โทรเป็นข้อมูลส่วนบุคคล ใช้ติดตามนัดหมายและสรุปยอดของคลินิกเท่านั้น และควรแจ้งลูกค้าว่ามีการจดไว้</p>
  </div>
  <div id="leadSum" hidden></div>`);
  q('leadTabs').onclick = e => { const b = e.target.closest('[data-v]'); if (b) show(b.dataset.v); };
  q('lStatus').onchange = extra;
  q('lForm').onsubmit = save;
  q('lCancel').onclick = () => { reset(); say(''); };
  q('lDel').onclick = del;
  q('lList').onclick = e => { const b = e.target.closest('[data-id]'); if (b) edit(D.recent.find(r => r.id === +b.dataset.id)); };
  editing = null;
}

function show(v) {
  view = v;
  document.querySelectorAll('#leadTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  q('app').classList.toggle('lead-on', v !== 'report');
  q('leadLog').hidden = v !== 'log'; q('leadSum').hidden = v !== 'sum';
}
const extra = () => { q('lAmtBox').hidden = pick('lst') !== 'bought'; q('lWhyBox').hidden = pick('lst') !== 'lost'; };
const say = (text, err) => { q('lMsg').textContent = text; q('lMsg').className = err ? 'err' : ''; };
function reset() { editing = null; q('lForm').reset(); extra(); q('lPhoneBox').hidden = false; q('lCancel').hidden = q('lDel').hidden = true; }
function edit(r) {
  reset(); editing = r;
  q('lPhoneBox').hidden = true; q('lCancel').hidden = q('lDel').hidden = false;
  setPick('lsvc', r.service);
  say(`กำลังแก้ลูกค้าเบอร์ลงท้าย ${r.last4} เลือกสถานะใหม่`);
  q('lForm').scrollIntoView();
}

async function save(e) {
  e.preventDefault();
  const phone = q('lPhone').value.replace(/\D/g, ''), service = pick('lsvc'), status = pick('lst'), reason = pick('lwhy');
  const amount = Number(q('lAmt').value.replace(/[,\s฿]/g, ''));
  const bad = !editing && !/^0\d{8,9}$/.test(phone) ? 'phone' : !service ? 'service' : !status ? 'status'
    : status === 'bought' && !(amount > 0 && amount <= 1e7) ? 'amount' : status === 'lost' && !reason ? 'reason' : null;
  if (bad) return say(ERR[bad], true);
  q('lSave').disabled = true;
  const {data, error} = await sb.rpc('client_lead_save', {p_clinic: clinic, p_service: service, p_status: status,
    p_phone: editing ? null : phone, p_id: editing?.id ?? null, p_amount: status === 'bought' ? amount : null, p_reason: status === 'lost' ? reason : null});
  q('lSave').disabled = false;
  if (error || data.error) return say(error ? 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง' : ERR[data.error] || 'บันทึกไม่สำเร็จ', true);
  reset(); say('บันทึกแล้ว'); refresh();
}
async function del() {
  if (!editing || !confirm(`ลบลูกค้าเบอร์ลงท้าย ${editing.last4} ออกถาวร?`)) return;
  const {data, error} = await sb.rpc('client_lead_delete', {p_clinic: clinic, p_id: editing.id});
  if (error || !data.ok) return say('ลบไม่สำเร็จ ลองใหม่อีกครั้ง', true);
  reset(); say('ลบแล้ว'); refresh();
}

function draw() {
  const label = r => r.reason ? 'ไม่ซื้อ: ' + r.reason : ['ยังไม่จอง', 'จองแล้ว', 'มาแล้ว', 'ซื้อแล้ว ' + baht(r.amount)][r.stage];
  const day = d => new Date(d).toLocaleDateString('th-TH', {day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok'});
  q('lList').innerHTML = D.recent.map(r => `<button type="button" class="lrow" data-id="${r.id}"><span>ลงท้าย ${esc(r.last4)}<small>${esc(r.service)} ${day(r.updated_at)}</small></span><span>${esc(label(r))}</span></button>`).join('')
    || '<p class="legend">ยังไม่มีรายการ เริ่มจดคนแรกได้เลย</p>';

  const s = stats(D.month, +D.ads.chats, +D.ads.spend);
  if (!D.month.length) { q('leadSum').innerHTML = '<div class="card"><h2>เดือนนี้ยังไม่มีข้อมูล</h2><p class="legend">จดลูกค้าที่จองหรือปฏิเสธในแท็บ "จดลูกค้า" แล้วตัวเลขจะขึ้นที่นี่</p></div>'; return; }
  const steps = [['ทักแชท', s.chats], ['จองคิว', s.booked], ['มาที่ร้าน', s.came], ['ซื้อ', s.bought]];
  const top = Math.max(s.chats, s.booked, 1);
  // ponytail: targets are starting guesses; replace with each shop's own average after 2–3 months
  const checks = s.chats && s.booked >= 5 ? [
    [s.booked / s.chats, .20, `ทัก ${s.chats} คน จองแค่ ${s.booked} คน ลองปรับวิธีตอบแชท: บอกราคาให้ชัด แล้วเสนอวันว่างให้เลือก`],
    [s.came / s.booked, .80, `จอง ${s.booked} คน มาจริง ${s.came} คน ลองส่งข้อความเตือนก่อนวันนัด 1 วัน หรือเก็บมัดจำ`],
    ...(s.came ? [[s.bought / s.came, .75, `มาที่ร้าน ${s.came} คน ซื้อ ${s.bought} คน ดูขั้นตอนให้คำปรึกษาและโปรหน้าร้าน`]] : []),
  ].sort((a, b) => a[0] / a[1] - b[0] / b[1]) : null;
  const todo = !checks ? 'ข้อมูลยังน้อย จดให้ได้อย่างน้อย 5 คนที่จองก่อน แล้วระบบจะบอกว่าควรแก้ตรงไหน'
    : checks[0][0] < checks[0][1] ? checks[0][2] : 'ทุกขั้นผ่านเป้าเบื้องต้น';
  const count = (key, vals) => vals.map(v => [v, D.month.filter(r => r[key] === v)]).filter(x => x[1].length);
  const bar = (name, right, w) => `<div class="lstep"><div><span>${name}</span><span>${right}</span></div><div class="lbar"><i style="width:${w}%"></i></div></div>`;
  const svc = count('service', [...new Set(D.month.map(r => r.service))]).map(([v, l]) => [v, l.reduce((a, r) => a + +r.amount, 0), l.filter(r => r.stage === 3).length]).sort((a, b) => b[1] - a[1]);
  const why = count('reason', WHY).sort((a, b) => b[1].length - a[1].length);
  q('leadSum').innerHTML = `
    <div class="card ltodo"><h2>เดือนนี้ควรแก้ตรงนี้ก่อน</h2><p class="sum">${esc(todo)}</p></div>
    <div class="card"><h2>จากคนทัก หายไปตรงไหน (เดือนนี้)</h2>${steps.map(([n, v]) => bar(n, `<b>${v.toLocaleString('th-TH')}</b> คน${s.chats && n !== 'ทักแชท' ? ` <small class="legend">${Math.round(v / s.chats * 100)} จาก 100</small>` : ''}`, v / top * 100)).join('')}</div>
    <div class="card ltwo"><div><span class="legend">ได้ลูกค้า 1 คน ใช้ค่าแอด</span><b>${s.cac ? baht(s.cac) : '–'}</b></div><div><span class="legend">ค่าแอด ฿1 ได้ยอดขาย</span><b>${s.roas != null ? '฿' + s.roas.toFixed(1) : '–'}</b></div>
      <span class="legend" style="grid-column:1/-1">ค่าแอด ${baht(+D.ads.spend)} ยอดขายที่จดไว้ ${baht(s.revenue)} ยังไม่หักต้นทุน และอาจมีลูกค้าบางคนที่ไม่ได้มาจากแอด</span></div>
    <div class="card"><h2>บริการไหนทำเงิน</h2>${svc.map(([v, m, n]) => bar(`${esc(v)} <small class="legend">ซื้อ ${n} คน</small>`, `<b>${baht(m)}</b>`, svc[0][1] ? m / svc[0][1] * 100 : 0)).join('')}</div>
    ${why.length ? `<div class="card"><h2>ทำไมเขาไม่ซื้อ</h2>${why.map(([v, l]) => bar(esc(v), `<b>${l.length}</b> คน`, l.length / why[0][1].length * 100)).join('')}</div>` : ''}`;
}

async function refresh() {
  const id = clinic, {data, error} = await sb.rpc('client_leads_get', {p_clinic: id});
  if (id !== clinic) return;                       // switched clinic while loading
  if (error) { if (q('lMsg')) say('โหลดรายการล่าสุดไม่ได้ ลองรีเฟรชหน้า', true); return; }
  if (!data.enabled) { ['leadTabs', 'leadLog', 'leadSum'].forEach(x => q(x)?.remove()); q('app').classList.remove('lead-on'); D = null; return; }
  const fresh = !q('leadTabs') || q('leadTabs').dataset.clinic !== String(id);
  D = data;
  if (fresh) { build(); q('leadTabs').dataset.clinic = id; show(view); }
  draw();
}

window.leadLog = (client, clinicId) => {
  sb = client;
  if (clinic !== clinicId) { ['leadTabs', 'leadLog', 'leadSum'].forEach(x => q(x)?.remove()); q('app').classList.remove('lead-on'); }
  clinic = clinicId;
  refresh();
};
})();
