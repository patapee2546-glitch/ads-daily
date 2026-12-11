// Client portal: the clinic among nearby competitors on Google Maps. Right = more reviews, up = higher rating,
// the cross is the middle of the competitors. Shows only for clinics that have a row in market_map (041).
(() => {
let want = null;
const n = x => (+x).toLocaleString('th-TH');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

function draw(M) {
  const [rating, reviews] = M.us, R = M.rivals;
  const sorted = R.map(r => r[2]).sort((a, b) => a - b), midN = sorted[Math.floor(sorted.length / 2)];
  const midR = R.reduce((a, r) => a + r[1], 0) / R.length;
  const all = [['เรา', rating, reviews], ...R];
  const dx = Math.max(...all.map(r => Math.abs(Math.log(r[2] / midN))), .5) * 1.2, dy = Math.max(...all.map(r => Math.abs(r[1] - midR)), .15) * 1.3;
  const pts = all.map((r, i) => ({name: r[0], rating: r[1], reviews: r[2], me: !i, x: 180 + Math.log(r[2] / midN) / dx * 145, y: 180 - (r[1] - midR) / dy * 125}));
  // put each name where it covers no dot and no earlier name
  const boxes = pts.map(p => [p.x - 7, p.y - 7, p.x + 7, p.y + 7]).concat([[8, 184, 80, 200], [280, 184, 352, 200]]);   // the last two are the axis words
  const hit = b => boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const marks = pts.map(p => {
    const w = p.name.length * (p.me ? 7.5 : 5.6), d = p.me ? 11 : 7;
    const spots = [[0, -d - 3], [0, d + 10], [d + w / 2 + 1, 4], [-d - w / 2 - 1, 4], [0, -d - 15], [0, d + 22], [d + w / 2, -9], [-d - w / 2, -9], [d + w / 2, 17], [-d - w / 2, 17], [0, -d - 27], [0, d + 34]];
    const at = ([ox, oy]) => { const cx = Math.min(Math.max(p.x + ox, w / 2), 360 - w / 2); return [cx, p.y + oy, [cx - w / 2, p.y + oy - 9, cx + w / 2, p.y + oy + 2]]; };
    const [tx, ty, box] = spots.map(at).find(s => !hit(s[2])) || at(spots[0]);
    boxes.push(box);
    return `<circle cx="${p.x}" cy="${p.y}" r="${p.me ? 10 : 6}" class="${p.me ? 'me' : ''}"><title>${esc(p.name)} ${p.rating.toFixed(1)} ดาว ${n(p.reviews)} รีวิว</title></circle><text x="${tx}" y="${ty}" class="${p.me ? 'name me' : 'name'}">${esc(p.name)}</text>`;
  }).join('');
  const rank = 1 + R.filter(r => r[2] > reviews).length;
  const good = rating >= midR - .001, many = reviews >= midN;
  const place = good ? (many ? 'เจ้าตลาด' : 'คะแนนดี แต่คนยังรู้จักน้อย') : (many ? 'คนรู้จักเยอะ แต่คะแนนตาม' : 'ยังตามทั้งคะแนนและรีวิว');
  const todo = many ? (good ? 'เอาคะแนนและจำนวนรีวิวไปใส่ในแอด' : 'ตามแก้เรื่องที่ลูกค้าให้ดาวน้อย')
    : `ขอรีวิวจากลูกค้าจริงเพิ่มอีก ${n(midN - reviews)} รายการ ถึงจะเท่าร้านกลางตลาด`;
  const rows = pts.slice().sort((a, b) => b.reviews - a.reviews).map(p => `<tr class="${p.me ? 'me' : ''}"><td>${p.me ? 'ร้านเรา' : esc(p.name)}</td><td>${p.rating.toFixed(1)}</td><td>${n(p.reviews)}</td><td>${p.me ? '–' : (R.find(r => r[0] === p.name)[3]).toFixed(1) + ' กม.'}</td></tr>`).join('');
  return `<section class="card"><h2>ร้านเราอยู่ตรงไหนของตลาด</h2>
    <p class="mm-say"><b>${place}</b> · รีวิวเป็นอันดับ ${rank} จาก ${R.length + 1} ร้าน<br>${todo}</p>
    <svg class="mm-map" viewBox="0 0 360 360" role="img" aria-label="แผนที่ตลาด ${place} รายละเอียดอยู่ในตารางด้านล่าง">
      <line x1="8" y1="180" x2="352" y2="180"/><line x1="180" y1="22" x2="180" y2="338"/>
      <text x="180" y="12" class="end">↑ คะแนนสูง</text><text x="180" y="355" class="end">↓ คะแนนต่ำ</text>
      <text x="8" y="196" class="end l">← รีวิวน้อย</text><text x="352" y="196" class="end r">รีวิวเยอะ →</text>
      <text x="8" y="34" class="q l">ดี แต่คนรู้จักน้อย</text><text x="352" y="34" class="q r">เจ้าตลาด</text>
      <text x="8" y="332" class="q l">ยังไม่มีคนเชื่อ</text><text x="352" y="332" class="q r">ดัง แต่คะแนนตาม</text>${marks}
    </svg>
    <table class="mm-tbl"><tr><th>ร้าน</th><th>คะแนน</th><th>รีวิว</th><th>ห่าง</th></tr>${rows}</table>
    <p class="legend">ข้อมูล Google Maps ของคลินิกแถว${esc(M.where)} ณ ${new Date(M.as_of).toLocaleDateString('th-TH', {day: 'numeric', month: 'short', year: 'numeric'})} · ยังไม่ได้เทียบราคา</p></section>`;
}

const css = `<style>
#mktMap .mm-say{margin:0 0 10px}
#mktMap .mm-map{display:block;width:100%;max-width:520px;margin:0 auto;overflow:visible}
#mktMap .mm-map line{stroke:currentColor;opacity:.5}
#mktMap .mm-map text{font-size:10.5px;fill:currentColor;text-anchor:middle}
#mktMap .mm-map .end{font-weight:700;font-size:11.5px}
#mktMap .mm-map .q{font-size:9.5px;opacity:.6;font-weight:600}
#mktMap .mm-map .l{text-anchor:start}
#mktMap .mm-map .r{text-anchor:end}
#mktMap .mm-map circle{fill:#74808e}
#mktMap .mm-map circle.me{fill:#c23b32}
#mktMap .mm-map .name.me{font-weight:700;font-size:13px}
#mktMap .mm-tbl{width:100%;border-collapse:collapse;margin:12px 0 8px;font-size:14px}
#mktMap .mm-tbl th,#mktMap .mm-tbl td{padding:6px 4px;border-bottom:1px solid rgba(127,127,127,.25);text-align:right}
#mktMap .mm-tbl th:first-child,#mktMap .mm-tbl td:first-child{text-align:left}
#mktMap .mm-tbl td+td{white-space:nowrap}
#mktMap .mm-tbl tr.me td{font-weight:700;color:#c23b32}
</style>`;

window.marketMap = async (sb, clinic) => {
  want = clinic;
  document.getElementById('mktMap')?.remove();
  const {data} = await sb.rpc('client_market_map', {p_clinic: clinic});
  if (want !== clinic || !data?.rivals?.length) return;
  document.getElementById('mktMap')?.remove();
  const box = document.createElement('div');
  box.id = 'mktMap';
  box.innerHTML = css + draw(data);
  document.querySelector('#app .kpis')?.after(box);
};
})();
