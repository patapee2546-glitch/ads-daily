// Client portal: poster-style map of the clinic among nearby competitors on Google Maps, plus its brand position.
// Right = more reviews, up = higher rating, the cross is the middle of the competitors. Shows only for clinics that have a row in market_map (041).
(() => {
let want = null;
const n = x => (+x).toLocaleString('th-TH');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// small line icons, one per dot in turn (decoration only)
const ICONS = [
  '<path d="M4 21V8l8-5 8 5v13z" fill="var(--accent-tint-2)"/><path d="M12 9v6M9 12h6" />',
  '<path d="M12 3l2.4 5.6L20 11l-5.600 2.400L12 19l-2.400-5.600L4 11l5.600-2.400z" fill="var(--accent-tint-2)"/>',
  '<path d="M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z" fill="var(--accent-tint-2)"/>',
  '<path d="M12 20S4 15 4 9.500A4 4 0 0112 7a4 4 0 018 2.500C20 15 12 20 12 20z" fill="var(--accent-tint-2)"/>',
  '<path d="M5 19C5 9 11 4 20 4c0 10-5 15-15 15z" fill="var(--accent-tint-2)"/><path d="M5 19l8-8"/>',
  '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" fill="var(--accent-tint-2)"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  '<circle cx="12" cy="12" r="8" fill="var(--accent-tint-2)"/><path d="M8.500 14c2 2.500 5 2.500 7 0M9 9.500h.01M15 9.500h.01"/>',
];
const US = '<circle cx="12" cy="12" r="11" fill="var(--accent)" stroke="none"/><path d="M12 5.500l1.900 4.200 4.600.500-3.400 3.100 1 4.500L12 15.500l-4.100 2.300 1-4.500-3.400-3.100 4.600-.500z" fill="#fff" stroke="none"/>';

function chart(M, wide) {
  const W = wide ? 960 : 360, H = wide ? 640 : 470, cx = W / 2, cy = H / 2, fs = wide ? 15 : 11, size = wide ? 30 : 22;
  const [rating, reviews] = M.us, R = M.rivals;
  const sorted = R.map(r => r[2]).sort((a, b) => a - b), midN = sorted[Math.floor(sorted.length / 2)];
  const midR = R.reduce((a, r) => a + r[1], 0) / R.length;
  const all = [['เรา', rating, reviews], ...R];
  const dx = Math.max(...all.map(r => Math.abs(Math.log(r[2] / midN))), .5) * 1.15, dy = Math.max(...all.map(r => Math.abs(r[1] - midR)), .15) * 1.3;
  const pts = all.map((r, i) => ({name: r[0], rating: r[1], reviews: r[2], me: !i, icon: i ? ICONS[(i - 1) % ICONS.length] : US,
    s: i ? size : size * 1.5, x: cx + Math.log(r[2] / midN) / dx * (cx - size * 1.6), y: cy - (r[1] - midR) / dy * (cy - 70)}));
  // dots that would sit on top of each other are nudged sideways
  pts.forEach((p, i) => pts.slice(0, i).forEach(o => { if (Math.abs(p.x - o.x) < size && Math.abs(p.y - o.y) < size) p.x = o.x + (p.x >= o.x ? size : -size); }));
  // put each name where it covers no icon, no axis word and no earlier name
  const boxes = pts.map(p => [p.x - p.s / 2, p.y - p.s / 2, p.x + p.s / 2, p.y + p.s / 2])
    .concat([[0, cy - fs * 2.2, fs * 8, cy], [W - fs * 8, cy - fs * 2.2, W, cy]]);
  const hit = b => b[0] < 0 || b[2] > W || boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const marks = pts.map(p => {
    const f = p.me ? fs * 1.2 : fs, w = p.name.length * f * .56 + 4, d = p.s / 2;
    const spots = [[0, -d - 5], [0, d + f], [d + w / 2 + 3, f * .35], [-d - w / 2 - 3, f * .35], [0, -d - 5 - f * 1.2], [0, d + f * 2.2], [d + w / 2, -f * .8], [-d - w / 2, -f * .8], [d + w / 2, f * 1.6], [-d - w / 2, f * 1.6], [0, -d - 5 - f * 2.4], [0, d + f * 3.4]];
    const at = ([ox, oy]) => { const x = p.x + ox, y = p.y + oy; return [x, y, [x - w / 2, y - f * .9, x + w / 2, y + f * .25]]; };
    const [tx, ty, box] = spots.map(at).find(a => !hit(a[2])) || at(spots[0]);
    boxes.push(box);
    return `<g><title>${esc(p.name)} ${p.rating.toFixed(1)} ดาว ${n(p.reviews)} รีวิว</title><svg x="${p.x - d}" y="${p.y - d}" width="${p.s}" height="${p.s}" viewBox="0 0 24 24" fill="none" stroke="var(--text-2)" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${p.icon}</svg><text x="${tx}" y="${ty}" class="${p.me ? 'name me' : 'name'}" font-size="${f}">${esc(p.name)}</text></g>`;
  }).join('');
  const tick = [10, 30, 100, 300, 1000, 3000].map(v => [v, cx + Math.log(v / midN) / dx * (cx - size * 1.6)])
    .filter(([, x]) => x > 10 && x < W - 10 && Math.abs(x - cx) > 18)
    .map(([v, x]) => `<line x1="${x}" y1="${cy - 4}" x2="${x}" y2="${cy + 4}"/><text x="${x}" y="${cy + fs + 4}" class="tick" font-size="${fs * .7}">${n(v)}</text>`).join('');
  const q = (x, y, a, t) => `<text x="${x}" y="${y}" class="q" text-anchor="${a}" font-size="${fs * (wide ? .8 : .85)}">${t}</text>`;
  const end = (x, y, a, t, c = '') => `<text x="${x}" y="${y}" class="end ${c}" text-anchor="${a}" font-size="${fs * 1.2}">${t}</text>`;
  return `<svg class="mm-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="แผนที่ตลาด รายละเอียดอยู่ในตารางด้านล่าง">
    <line x1="0" y1="${cy}" x2="${W}" y2="${cy}"/><line x1="${cx}" y1="30" x2="${cx}" y2="${H - 30}"/>${tick}
    ${end(cx, 18, 'middle', '↑ คะแนนสูง')}${end(cx, H - 6, 'middle', '↓ คะแนนต่ำ')}
    ${end(0, cy - 10, 'start', '← รีวิวน้อย', 'bad')}${end(W, cy - 10, 'end', 'รีวิวเยอะ →', 'good')}
    ${q(0, 18, 'start', 'ดี แต่คนรู้จักน้อย')}${q(W, 18, 'end', 'เจ้าตลาด')}${q(0, H - 6, 'start', 'ยังไม่มีคนเชื่อ')}${q(W, H - 6, 'end', 'ดัง แต่คะแนนตาม')}${marks}</svg>`;
}

function draw(M, wide) {
  const [rating, reviews] = M.us, R = M.rivals;
  const sorted = R.map(r => r[2]).sort((a, b) => a - b), midN = sorted[Math.floor(sorted.length / 2)];
  const midR = R.reduce((a, r) => a + r[1], 0) / R.length;
  const rank = 1 + R.filter(r => r[2] > reviews).length;
  const good = rating >= midR - .001, many = reviews >= midN;
  const place = good ? (many ? 'เจ้าตลาด' : 'คะแนนดี แต่คนยังรู้จักน้อย') : (many ? 'คนรู้จักเยอะ แต่คะแนนตาม' : 'ยังตามทั้งคะแนนและรีวิว');
  const todo = many ? (good ? 'เอาคะแนนและจำนวนรีวิวไปใส่ในแอด' : 'ตามแก้เรื่องที่ลูกค้าให้ดาวน้อย')
    : `ขอรีวิวจากลูกค้าจริงเพิ่มอีก ${n(midN - reviews)} รายการ ถึงจะเท่าร้านกลางตลาด`;
  const rows = [['เรา', rating, reviews], ...R].sort((a, b) => b[2] - a[2]).map(r => `<tr class="${r.length < 4 ? 'me' : ''}"><td>${r.length < 4 ? 'ร้านเรา' : esc(r[0])}</td><td>${r[1].toFixed(1)}</td><td>${n(r[2])}</td><td>${r.length < 4 ? '–' : r[3].toFixed(1) + ' กม.'}</td></tr>`).join('');
  const brand = M.brand ? `<h3>จุดยืนของแบรนด์เรา</h3><div class="mm-brand">${[['จุดยืนตอนนี้', ''], ['จุดแข็ง', 'mm-good'], ['ที่ควรแก้', 'mm-bad'], ['ที่ว่างที่ควรยึด', 'mm-gap']].map(([k, c], i) => `<div class="${c}"><b>${k}</b><p>${esc(M.brand[i])}</p></div>`).join('')}</div>` : '';
  const date = new Date(M.as_of).toLocaleDateString('th-TH', {day: 'numeric', month: 'short', year: 'numeric'});
  return `<section class="mm-poster">
    <h2>ร้านเราอยู่ตรงไหนของตลาด</h2><p class="mm-sub">${R.length + 1} ร้านแถว${esc(M.where)} · คะแนนรีวิว × จำนวนรีวิว</p>
    <p class="mm-say"><b>${place}</b> · รีวิวเป็นอันดับ ${rank} จาก ${R.length + 1} ร้าน<br>${todo}</p>
    ${chart(M, wide)}
    ${brand}
    <h3>ตัวเลขของแต่ละร้าน</h3><table class="mm-tbl"><tr><th>ร้าน</th><th>คะแนน</th><th>รีวิว</th><th>ห่าง</th></tr>${rows}</table>
    <p class="mm-foot">คะแนนและรีวิวจาก Google Maps ณ ${date} · ยังไม่ได้เทียบราคา${M.brand ? ' · ส่วนจุดยืนวิเคราะห์จากข้อมูลสาธารณะ เป็นข้อเสนอไว้คุยกัน' : ''}</p></section>`;
}

const css = `<link href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&display=swap" rel="stylesheet"><style>
#mktMap .mm-poster{border:1px solid var(--line);border-radius:18px;background:var(--surface);box-shadow:var(--shadow);padding:24px 18px 16px;font-family:Anuphan,system-ui,sans-serif;font-variant-numeric:tabular-nums}
#mktMap h2{font-size:clamp(24px,5vw,38px);line-height:1.2;margin:0;font-weight:700;letter-spacing:-.01em;color:inherit}
#mktMap h2::after{content:"";display:block;width:96px;height:3px;background:var(--accent);margin-top:10px}
#mktMap .mm-sub{margin:10px 0 0;color:var(--text-3);font-size:15px}
#mktMap .mm-say{margin:14px 0 18px;font-size:16px;line-height:1.6}
#mktMap .mm-map{display:block;width:100%;height:auto;overflow:visible}
#mktMap .mm-map>line{stroke:var(--line-2);stroke-width:1}
#mktMap .mm-map text{fill:var(--text);font-family:Anuphan,system-ui,sans-serif}
#mktMap .mm-map .name{font-weight:600;text-anchor:middle}
#mktMap .mm-map .name.me{font-weight:700;fill:var(--accent)}
#mktMap .mm-map .end{font-weight:700}
#mktMap .mm-map .end.bad{fill:var(--bad)}
#mktMap .mm-map .end.good{fill:var(--ok)}
#mktMap .mm-map .q{fill:var(--text-3);font-weight:700;letter-spacing:.04em}
#mktMap .mm-map .tick{fill:var(--text-3);text-anchor:middle}
#mktMap h3{font-size:18px;margin:26px 0 10px;font-weight:700;color:inherit}
#mktMap .mm-brand{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--line-2);border:1px solid var(--line-2);border-radius:10px;overflow:hidden}
@media (max-width:560px){#mktMap .mm-brand{grid-template-columns:1fr}}
#mktMap .mm-brand div{background:var(--surface-2);padding:12px 14px}
#mktMap .mm-brand b{font-size:13.5px}
#mktMap .mm-brand p{margin:4px 0 0;font-size:15px;line-height:1.55}
#mktMap .mm-brand .mm-good b{color:var(--ok)}
#mktMap .mm-brand .mm-bad b{color:var(--bad)}
#mktMap .mm-brand .mm-gap{background:var(--accent-tint-2)}
#mktMap .mm-brand .mm-gap b{color:var(--text)}
#mktMap .mm-tbl{width:100%;border-collapse:collapse;font-size:14.5px}
#mktMap .mm-tbl th,#mktMap .mm-tbl td{padding:7px 4px;border-bottom:1px solid var(--line-2);text-align:right}
#mktMap .mm-tbl th{color:var(--text-3);font-weight:600;font-size:13px}
#mktMap .mm-tbl th:first-child,#mktMap .mm-tbl td:first-child{text-align:left}
#mktMap .mm-tbl td+td{white-space:nowrap}
#mktMap .mm-tbl tr.me td{font-weight:700;color:var(--accent)}
#mktMap .mm-foot{margin:14px 0 0;color:var(--text-3);font-size:12.5px;border-top:1px solid var(--line-2);padding-top:10px}
#mmTabs{justify-self:center}
#mmTabs button{min-height:36px}
main:not(.mm-on)>#mktMap{display:none}
main.mm-on>:not(#clinicHead):not(#mmTabs):not(#leadTabs):not(#mktMap){display:none!important}
</style>`;

let view = 'report';
function show(v) {
  view = v;
  if (v === 'market') document.querySelector('#leadTabs [data-v=report]')?.click();   // leave the lead-log pages first
  document.getElementById('app').classList.toggle('mm-on', v === 'market');
  document.querySelectorAll('#mmTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
}
document.addEventListener('click', e => { if (e.isTrusted && e.target.closest('#leadTabs button')) show('report'); });

window.marketMap = async (sb, clinic) => {
  want = clinic;
  const app = document.getElementById('app'), drop = () => ['mmTabs', 'mktMap'].forEach(id => document.getElementById(id)?.remove());
  const {data} = await sb.rpc('client_market_map', {p_clinic: clinic});
  if (want !== clinic) return;                       // switched clinic while loading
  drop();
  if (!data?.rivals?.length) { app.classList.remove('mm-on'); return; }
  document.getElementById('clinicHead').insertAdjacentHTML('afterend',
    '<div class="seg" id="mmTabs" role="group" aria-label="หน้า"><button type="button" data-v="report">รายงานแอด</button><button type="button" data-v="market">ตลาดและคู่แข่ง</button></div>');
  const box = document.createElement('div');
  box.id = 'mktMap';
  box.innerHTML = css + draw(data, app.clientWidth > 600);
  document.getElementById('mmTabs').after(box);
  document.getElementById('mmTabs').onclick = e => { const b = e.target.closest('[data-v]'); if (b) show(b.dataset.v); };
  show(view);
};
})();
