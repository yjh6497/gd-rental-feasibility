// V월드(국토교통부 공간정보 오픈플랫폼) 중계 — 사업지 추천·도유지·시군유지 화면용
// GET /api/vworld?op=...
//   emd      &lawd=51110                         시군의 읍면동 목록 (이름·코드·중심·범위)
//   parcels  &lat&lng&r[&minArea][&jm]           반경 안 필지 (연속지적도 + 용도지역)
//   parcels  &emd=51110101[&minArea][&jm]        읍면동 전체 필지 (법정동 코드로 페이지 단위 조회)
//   detail   &pnus=a,b,c[&lite=1]                토지특성(지금 쓰임·도로·공시지가) + 토지이용계획 + 소유
//   geocode  &addr=                              주소 → 좌표
//   lookup   &addrs=a|b|c                        지번 주소 → 필지(도형·면적·공시지가)
//   own      &lat&lng&r | &emd=                  토지소유정보로 국·공유지 찾기
// 인증키: 환경변수 VWORLD_KEY (없으면 501). V월드 키는 발급할 때 등록한 사이트 주소(도메인)와 함께 보내야 해서
// VWORLD_DOMAIN(기본: 배포 주소)도 함께 보냅니다.
import { send, checkPass } from './_lib.js';

const KEY = () => process.env.VWORLD_KEY || '';
const DOMAIN = () => process.env.VWORLD_DOMAIN || 'https://gd-rental-feasibility.vercel.app';
const BASE = 'https://api.vworld.kr';
const BUDGET_MS = 50000;     // 이 시간이 지나면 새 페이지를 더 받지 않고 받은 만큼만 돌려줌 (함수 제한 60초)
const sleep = ms => new Promise(s => setTimeout(s, ms));

export class VErr extends Error { constructor(msg, status = 502) { super(msg); this.status = status; } }

// ---------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------
const ERR_MSG = [
  [/INVALID_KEY|INCORRECT_KEY|NOT_REGISTERED|UNAVAILABLE_KEY|키/i, 'V월드 인증키가 맞지 않거나, 이 사이트 주소(도메인)로 발급된 키가 아닙니다. vworld.kr 인증키 관리에서 서비스 URL을 확인하세요.'],
  [/OVER_REQUEST_LIMIT|LIMIT|한도|초과/i, 'V월드 일일 호출 한도를 넘었습니다. 내일 다시 하거나 V월드에 한도 상향을 신청하세요.'],
];
function vMsg(code, text) {
  const s = `${code || ''} ${text || ''}`;
  for (const [re, m] of ERR_MSG) if (re.test(s)) return m;
  return 'V월드 오류: ' + (text || code || '원인 미상');
}
export async function getJSON(url, tries = 3) {
  let last;
  for (let t = 0; t < tries; t++) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetch(url, { signal: ac.signal, headers: { Referer: DOMAIN() } });
      const txt = await r.text();
      if (r.status >= 500 || r.status === 429) throw new Error('V월드 서버 응답 ' + r.status);
      try { return JSON.parse(txt); }
      catch { throw new Error(/<(html|xml|\?xml)/i.test(txt) ? 'V월드가 JSON이 아닌 응답을 보냈습니다: ' + txt.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) : 'V월드 응답을 읽지 못했습니다'); }
    } catch (e) { last = e; if (e instanceof VErr) throw e; }
    finally { clearTimeout(tm); }
    await sleep(500 * (t + 1) + Math.random() * 300);
  }
  throw new VErr(last && last.name === 'AbortError' ? 'V월드 응답이 너무 늦습니다(20초).' : (last && last.message) || 'V월드에 연결하지 못했습니다');
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

// ---------------------------------------------------------------------
// 2D 데이터 API 2.0 (연속지적도·용도지역·행정경계)
// ---------------------------------------------------------------------
export async function vdata(layer, { box, point, attr, page = 1, size = 1000, geometry = true } = {}) {
  const p = new URLSearchParams({ service: 'data', request: 'GetFeature', version: '2.0', data: layer, key: KEY(), domain: DOMAIN(), format: 'json', crs: 'EPSG:4326', size: String(size), page: String(page), geometry: String(geometry), attribute: 'true' });
  if (box) p.set('geomFilter', `BOX(${box.map(v => (+v).toFixed(7)).join(',')})`);
  else if (point) p.set('geomFilter', `POINT(${(+point[0]).toFixed(7)} ${(+point[1]).toFixed(7)})`);
  if (attr) p.set('attrFilter', attr);
  const j = await getJSON(`${BASE}/req/data?${p}`);
  const r = j.response || {};
  if (r.status === 'NOT_FOUND') return { features: [], total: 0, pages: 0 };
  if (r.status !== 'OK') throw new VErr(vMsg(r.error && r.error.code, r.error && r.error.text) + ` (${layer})`);
  const fc = (r.result && r.result.featureCollection) || {};
  return { features: fc.features || [], total: +((r.record && r.record.total) || 0), pages: +((r.page && r.page.total) || 1) };
}
// 여러 페이지: 첫 페이지로 전체 페이지 수를 알고 나머지를 나눠 받음 (상한·시간 예산 안에서)
export async function vdataAll(layer, opt, { maxPages = 10, conc = 3, deadline = Infinity } = {}) {
  const first = await vdata(layer, { ...opt, page: 1 });
  const want = Math.min(first.pages, maxPages), feats = [first.features];
  let missed = 0;
  if (want > 1) {
    const pages = Array.from({ length: want - 1 }, (_, i) => i + 2);
    const got = await pool(pages, conc, async pg => {
      if (Date.now() > deadline) { missed++; return []; }
      try { return (await vdata(layer, { ...opt, page: pg })).features; }
      catch (e) { if (/인증키|한도/.test(e.message)) throw e; missed++; return []; }
    });
    feats.push(...got);
  }
  return { features: feats.flat(), total: first.total, pages: first.pages, truncated: first.pages > maxPages || missed > 0, missed };
}
// BOX는 한 번에 2㎢까지라 넓은 범위는 칸으로 나눠 받고, 칸 경계에 걸친 도형은 한 번만 남김
const TILE_KM2 = 1.9;
export function boxTiles(box) {
  const W = (box[2] - box[0]) * kxAt((box[1] + box[3]) / 2), H = (box[3] - box[1]) * KY, side = Math.sqrt(TILE_KM2) * 1000;
  const nx = Math.max(1, Math.ceil(W / side)), ny = Math.max(1, Math.ceil(H / side)), dx = (box[2] - box[0]) / nx, dy = (box[3] - box[1]) / ny, out = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) out.push([box[0] + i * dx, box[1] + k * dy, box[0] + (i + 1) * dx, box[1] + (k + 1) * dy]);
  return out;
}
const featKey = f => { const pr = f.properties || {}; if (pr.pnu) return 'p' + pr.pnu; const c = JSON.stringify(f.geometry && f.geometry.coordinates).slice(0, 120); return Object.values(pr).join('|') + c; };
export async function vdataBox(layer, box, { attr, maxPages = 5, deadline = Infinity } = {}) {
  const tiles = boxTiles(box), seen = new Set(), feats = [];
  let total = 0, truncated = false;
  const got = await pool(tiles, 3, async b => {
    if (Date.now() > deadline) { truncated = true; return null; }
    try { return await vdataAll(layer, { box: b, attr }, { maxPages, conc: 2, deadline }); }
    catch (e) { if (/인증키|한도/.test(e.message)) throw e; truncated = true; return null; }
  });
  for (const r of got) if (r) { total += r.total; truncated = truncated || r.truncated; for (const f of r.features) { const k = featKey(f); if (!seen.has(k)) { seen.add(k); feats.push(f); } } }
  return { features: feats, total, pages: tiles.length, truncated, tiles: tiles.length };
}
// 읍면동 전체: 범위 없이 emdCd 속성으로(공식 예시), 안 되면 PNU 앞자리로
async function vdataEmd(layer, code, { maxPages, deadline, pnuLike = false }) {
  try { return await vdataAll(layer, { attr: `emdCd:=:${code.slice(0, 8)}` }, { maxPages, conc: 4, deadline }); }
  catch (e) { if (/인증키|한도/.test(e.message) || !pnuLike) throw e; }
  return vdataAll(layer, { attr: `pnu:like:${code}` }, { maxPages, conc: 4, deadline });
}

// ---------------------------------------------------------------------
// 도형 계산 (경위도 → 그 자리 기준 미터 평면으로 근사)
// ---------------------------------------------------------------------
const KY = 110540, kxAt = lat => 111320 * Math.cos(lat * Math.PI / 180);
const polys = g => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
function ringArea(r, kx) { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * kx * q[1] * KY - q[0] * kx * p[1] * KY; } return a / 2; }
function ringCentroid(r) {
  let a = 0, cx = 0, cy = 0; const x0 = r[0][0], y0 = r[0][1];
  for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n], px = p[0] - x0, py = p[1] - y0, qx = q[0] - x0, qy = q[1] - y0, f = px * qy - qx * py; a += f; cx += (px + qx) * f; cy += (py + qy) * f; }
  if (Math.abs(a) < 1e-18) { const n = r.length; return [r.reduce((s, p) => s + p[0], 0) / n, r.reduce((s, p) => s + p[1], 0) / n]; }
  return [x0 + cx / (3 * a), y0 + cy / (3 * a)];
}
function hull(pts) {   // 볼록 껍질 (monotone chain)
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function minRectArea(pts) {   // 가장 작은 둘러싼 직사각형 넓이 (볼록 껍질의 각 변 방향으로 회전)
  const h = hull(pts); if (h.length < 3) return 0;
  let best = Infinity;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of h) { const u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    best = Math.min(best, (x1 - x0) * (y1 - y0));
  }
  return best;
}
function simplify(r, tolM, kx) {   // 더글러스-포이커 (미터 기준)
  if (r.length <= 4) return r;
  const keep = new Uint8Array(r.length); keep[0] = keep[r.length - 1] = 1;
  const st = [[0, r.length - 1]], t2 = tolM * tolM;
  while (st.length) {
    const [i, j] = st.pop(); let md = -1, mk = -1;
    const ax = r[i][0] * kx, ay = r[i][1] * KY, bx = r[j][0] * kx, by = r[j][1] * KY, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    for (let k = i + 1; k < j; k++) {
      const px = r[k][0] * kx, py = r[k][1] * KY;
      let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px, ey = ay + t * dy - py, d = ex * ex + ey * ey;
      if (d > md) { md = d; mk = k; }
    }
    if (md > t2) { keep[mk] = 1; st.push([i, mk], [mk, j]); }
  }
  const out = r.filter((_, k) => keep[k]);
  return out.length >= 4 ? out : r;
}
const r6 = v => Math.round(v * 1e6) / 1e6;
// 지오메트리 → 면적(㎡)·중심·대표 외곽선·반듯한 정도
export function shapeOf(geom, tolM = 0.3) {
  const P = polys(geom).filter(p => p && p[0] && p[0].length >= 3);
  if (!P.length) return null;
  const lat0 = P[0][0][0][1], kx = kxAt(lat0);
  let area = 0, big = null, bigA = -1;
  for (const p of P) {
    const a = Math.abs(ringArea(p[0], kx)) - p.slice(1).reduce((s, h) => s + Math.abs(ringArea(h, kx)), 0);
    area += a; if (a > bigA) { bigA = a; big = p[0]; }
  }
  const c = ringCentroid(big), rect = minRectArea(big.map(q => [q[0] * kx, q[1] * KY]));
  const xs = big.map(q => q[0]), ys = big.map(q => q[1]);
  return {
    area: Math.round(area * 10) / 10, lng: r6(c[0]), lat: r6(c[1]),
    fill: rect > 0 ? Math.round(Math.min(1, bigA / rect) * 100) / 100 : 0,
    ring: simplify(big, tolM, kx).map(q => [r6(q[0]), r6(q[1])]),
    bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  };
}
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
const inPolys = (x, y, P) => P.some(p => inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h)));
function bboxOf(P) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) for (const q of p[0]) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; } return [a, b, c, d]; }
const circleBox = (lat, lng, r) => { const dy = r / KY, dx = r / kxAt(lat); return [lng - dx, lat - dy, lng + dx, lat + dy]; };
const distM = (lat, lng, la2, ln2) => Math.hypot((ln2 - lng) * kxAt(lat), (la2 - lat) * KY);

// ---------------------------------------------------------------------
// 코드·지목
// ---------------------------------------------------------------------
// 강원특별자치도 출범(2023.6)으로 시군 코드가 42xxx → 51xxx. V월드 자료가 아직 옛 코드면 바꿔 다시 찾음
const altCode = c => /^51/.test(c) ? '42' + c.slice(2) : /^42/.test(c) ? '51' + c.slice(2) : '';
// 연속지적도 지번 끝 글자(지목 부호). 화면은 주차장을 '주'로 씀(부호 '차')
const JM_CODE = { 대: '대', 대지: '대', 잡종지: '잡', 전: '전', 답: '답', 과수원: '과', 목장용지: '목', 임야: '임', 광천지: '광', 염전: '염', 공장용지: '장', 학교용지: '학', 주차장: '주', 주유소용지: '주', 창고용지: '창', 도로: '도', 철도용지: '철', 제방: '제', 하천: '천', 구거: '구', 유지: '유', 양어장: '양', 수도용지: '수', 공원: '공', 체육용지: '체', 유원지: '원', 종교용지: '종', 사적지: '사', 묘지: '묘' };
export const jmOf = jibun => { const m = String(jibun || '').match(/([가-힣])\s*$/); const c = m ? m[1] : ''; return c === '차' ? '주' : c; };
// 공동주택 부지로 쓰기 어려운 지목 — 서버에서 미리 뺌
const JM_DROP = new Set(['도', '철', '제', '천', '구', '유', '수', '공', '사', '묘', '종', '광', '염', '양']);
const JM_RANK = j => ['대', '잡', '장', '학', '주', '창'].includes(j) ? 0 : ['전', '답', '과', '목'].includes(j) ? 1 : j === '임' ? 2 : 3;

// 용도지역(도시·관리·농림·자연환경보전) 폴리곤 → 필지 중심이 들어가는 용도지역 이름
const ZONE_LAYERS = ['LT_C_UQ111', 'LT_C_UQ112', 'LT_C_UQ113', 'LT_C_UQ114'];
const zoneName = pr => pr.uname || pr.prpos_area_nm || pr.dgm_nm || pr.name || '';
const zoneRank = n => /주거|상업|공업|녹지|관리지역|농림|자연환경/.test(n) && !/^도시지역$/.test(n) ? 0 : 1;   // 세부 이름 우선
async function zonesIn(box, deadline, emdCode) {
  const out = [];
  await pool(ZONE_LAYERS, 2, async L => {
    try {
      const r = emdCode ? await vdataEmd(L, emdCode, { maxPages: 5, deadline }) : await vdataBox(L, box, { maxPages: 3, deadline });
      r.features.forEach(f => { const P = polys(f.geometry); const n = zoneName(f.properties || {}); if (P.length && n) out.push({ n, P, bb: bboxOf(P), k: zoneRank(n) }); });
    } catch (e) { if (/인증키|한도/.test(e.message)) throw e; /* 한 층을 못 받아도 나머지로 */ }
  });
  return out.sort((a, b) => a.k - b.k);
}
const zoneAt = (Z, x, y) => { for (const z of Z) if (x >= z.bb[0] && x <= z.bb[2] && y >= z.bb[1] && y <= z.bb[3] && inPolys(x, y, z.P)) return z.n; return ''; };

// 읍면동(8자리)·리(10자리) 경계
async function areaOf(code) {
  const [layer, fld] = code.length === 10 ? ['LT_C_ADRI_INFO', 'li_cd'] : ['LT_C_ADEMD_INFO', 'emd_cd'];
  for (const c of [code, altCode(code)].filter(Boolean)) {
    const r = await vdata(layer, { attr: `${fld}:=:${c}`, size: 10 });
    const f = r.features[0];
    if (f) { const pr = f.properties || {}, P = polys(f.geometry), bb = bboxOf(P), s = shapeOf(f.geometry, 20); return { code: c, name: pr.emd_kor_nm || pr.li_kor_nm || pr.full_nm || '', full: pr.full_nm || '', bbox: bb, ring: s ? s.ring : [], lat: s ? s.lat : (bb[1] + bb[3]) / 2, lng: s ? s.lng : (bb[0] + bb[2]) / 2 }; }
  }
  throw new VErr('읍면동 경계를 V월드에서 찾지 못했습니다: ' + code, 404);
}

// ---------------------------------------------------------------------
// op 처리
// ---------------------------------------------------------------------
async function opEmd(q) {
  const lawd = (q.get('lawd') || '').trim();
  if (!/^\d{5}$/.test(lawd)) throw new VErr('시군구 코드는 숫자 5자리입니다.', 400);
  let feats = [];
  for (const c of [lawd, altCode(lawd)].filter(Boolean)) {
    feats = (await vdataAll('LT_C_ADEMD_INFO', { attr: `emd_cd:like:${c}` }, { maxPages: 3 })).features.filter(f => String((f.properties || {}).emd_cd || '').startsWith(c));
    if (feats.length) break;
  }
  const list = feats.map(f => {
    const pr = f.properties || {}, P = polys(f.geometry), bb = bboxOf(P), s = shapeOf(f.geometry, 50), cy = (bb[1] + bb[3]) / 2;
    return { name: pr.emd_kor_nm || '', cd: String(pr.emd_cd || ''), full: pr.full_nm || '', lat: s ? s.lat : cy, lng: s ? s.lng : (bb[0] + bb[2]) / 2,
      w: Math.round((bb[2] - bb[0]) * kxAt(cy)), h: Math.round((bb[3] - bb[1]) * KY), bbox: bb.map(r6) };
  }).filter(x => x.name).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  return { lawd, list };
}

const MAX_OUT = 3000;   // 한 번에 돌려줄 필지 상한 (응답 크기·브라우저 부담)
async function opParcels(q, deadline) {
  const minArea = Math.max(0, +q.get('minArea') || 0);
  const pref = new Set(String(q.get('jm') || '').split(',').filter(Boolean));
  const emdCode = (q.get('emd') || '').trim();
  let box, keep, area = null, mode, maxPages;
  if (emdCode) {
    if (!/^\d{8}(\d{2})?$/.test(emdCode)) throw new VErr('읍면동 코드는 숫자 8자리(리는 10자리)입니다.', 400);
    area = await areaOf(emdCode); box = area.bbox; mode = 'emd'; maxPages = 40;
    keep = pr => String(pr.pnu || '').startsWith(area.code);
  } else {
    const lat = +q.get('lat'), lng = +q.get('lng'), r = Math.min(2000, Math.max(50, +q.get('r') || 500));
    if (!isFinite(lat) || !isFinite(lng) || !lat || !lng) throw new VErr('lat·lng가 필요합니다.', 400);
    box = circleBox(lat, lng, r); mode = 'radius'; maxPages = 5;
    keep = (pr, s) => distM(lat, lng, s.lat, s.lng) <= r;
  }
  const [cad, Z] = await Promise.all([
    area ? vdataEmd('LP_PA_CBND_BUBUN', area.code, { maxPages, deadline, pnuLike: true }) : vdataBox('LP_PA_CBND_BUBUN', box, { maxPages, deadline }),
    zonesIn(box, deadline, area && area.code),
  ]);
  let scanned = 0, dropJm = 0, dropSmall = 0;
  const out = [];
  for (const f of cad.features) {
    const pr = f.properties || {}, s = shapeOf(f.geometry);
    if (!s || !pr.pnu || !keep(pr, s)) continue;
    scanned++;
    const jimok = jmOf(pr.jibun);
    if (JM_DROP.has(jimok)) { dropJm++; continue; }
    if (s.area < minArea) { dropSmall++; continue; }
    out.push({ pnu: String(pr.pnu), addr: pr.addr || '', jibun: pr.jibun || '', jimok, area: Math.round(s.area), jiga: +pr.jiga || 0,
      gosi: pr.gosi_year ? `${pr.gosi_year}.${+pr.gosi_month || 1}` : '', zone: zoneAt(Z, s.lng, s.lat), fill: s.fill, lng: s.lng, lat: s.lat, ring: s.ring });
  }
  let parcels = out, cut = 0;
  if (out.length > MAX_OUT) {   // 너무 많으면 고른 지목 → 대·잡종지 등 → 농지 → 임야 순, 같은 무리에선 넓은 땅부터
    out.sort((a, b) => (pref.size ? (pref.has(a.jimok) ? 0 : 1) - (pref.has(b.jimok) ? 0 : 1) : 0) || JM_RANK(a.jimok) - JM_RANK(b.jimok) || b.area - a.area);
    parcels = out.slice(0, MAX_OUT); cut = out.length - MAX_OUT;
  }
  return {
    mode, scanned, total: cad.total, pages: cad.pages, parcels, minArea,
    dropped: { jimok: dropJm, small: dropSmall, over: cut },
    truncated: cad.truncated || cut > 0, partial: cad.truncated, zones: Z.length,
    emd: area ? { code: area.code, name: area.name, full: area.full, bbox: area.bbox.map(r6), ring: area.ring, lat: area.lat, lng: area.lng } : undefined,
  };
}

// 국가중점데이터(NED) 속성 조회 — 응답은 { 이름s: { field: [...] } } 꼴
async function ned(op, params) {
  const p = new URLSearchParams({ key: KEY(), domain: DOMAIN(), format: 'json', numOfRows: '100', pageNo: '1', ...params });
  const j = await getJSON(`${BASE}/ned/data/${op}?${p}`);
  if (j.response && j.response.status && j.response.status !== 'OK') {
    if (j.response.status === 'NOT_FOUND') return [];
    throw new VErr(vMsg(j.response.error && j.response.error.code, j.response.error && j.response.error.text));
  }
  for (const v of Object.values(j)) if (v && typeof v === 'object') {
    if (Array.isArray(v.field)) return v.field;
    if (v.field && typeof v.field === 'object') return [v.field];
    if (v.resultCode && !/^(0+|OK|INFO-000)$/i.test(v.resultCode)) throw new VErr(vMsg(v.resultCode, v.resultMsg));
  }
  return [];
}
const latest = rows => rows.slice().sort((a, b) => String(b.stdrYear || b.lastUpdtDt || '').localeCompare(String(a.stdrYear || a.lastUpdtDt || '')))[0] || null;
async function detailOne(pnu, lite) {
  const d = { pnu };
  const ch = latest(await ned('getLandCharacteristics', { pnu, numOfRows: '20' }));
  if (ch) Object.assign(d, {
    use: ch.ladUseSittnNm || '', road: ch.roadSideCodeNm || '', height: ch.tpgrphHgCodeNm || '', shape: ch.tpgrphFrmCodeNm || '',
    jiga: +ch.pblntfPclnd || 0, jimok: ch.lndcgrCodeNm || '', jmCode: JM_CODE[ch.lndcgrCodeNm] || '', zone1: ch.prposArea1Nm || '', zone2: ch.prposArea2Nm || '',
    area: +ch.lndpclAr || 0, year: ch.stdrYear || '',
  });
  if (lite) return d;
  const [lu, po] = await Promise.all([
    ned('getLandUseAttr', { pnu, numOfRows: '200' }).catch(() => null),
    ned('getPossessionAttr', { pnu, numOfRows: '100' }).catch(() => null),
  ]);
  if (lu) d.plans = [...new Set(lu.filter(x => !/접합/.test(x.cnflcAtNm || '')).map(x => x.prposAreaDstrcCodeNm).filter(Boolean))];
  if (po && po.length) {
    const o = latest(po);
    d.owner = o.posesnSeCodeNm || ''; d.ownCode = o.posesnSeCode || '';
    d.shareN = Math.max(po.length, ...po.map(x => +x.cnrsPsnCo || 0));
    d.ownChg = o.ownshipChgDe || '';
  }
  return d;
}
async function opDetail(q) {
  const pnus = [...new Set(String(q.get('pnus') || '').split(',').map(s => s.trim()).filter(s => /^\d{19}$/.test(s)))].slice(0, 30);
  if (!pnus.length) throw new VErr('pnus(19자리 PNU, 쉼표로 구분)가 필요합니다.', 400);
  const lite = q.get('lite') === '1';
  const errs = [];
  const list = await pool(pnus, 4, p => detailOne(p, lite).catch(e => { if (/인증키|한도/.test(e.message)) throw e; errs.push(e.message); return { pnu: p, error: e.message }; }));
  if (errs.length === list.length) throw new VErr(errs[0]);
  return { list, errors: [...new Set(errs)] };
}

// 주소 → 좌표 (지번 → 도로명 → 통합검색 순)
export async function geocode(addr, types = ['PARCEL', 'ROAD']) {
  for (const type of types) {
    const p = new URLSearchParams({ service: 'address', request: 'getcoord', version: '2.0', crs: 'EPSG:4326', address: addr, refine: 'true', simple: 'false', format: 'json', type, key: KEY(), domain: DOMAIN() });
    const j = await getJSON(`${BASE}/req/address?${p}`), r = j.response || {};
    if (r.status === 'OK' && r.result && r.result.point) return { lat: +r.result.point.y, lng: +r.result.point.x, refined: (r.refined && r.refined.text) || addr, type };
    if (r.status === 'ERROR') throw new VErr(vMsg(r.error && r.error.code, r.error && r.error.text));
  }
  return null;
}
async function search(query) {
  for (const [type, category] of [['address', 'parcel'], ['address', 'road'], ['place', '']]) {
    const p = new URLSearchParams({ service: 'search', request: 'search', version: '2.0', crs: 'EPSG:4326', size: '1', page: '1', query, type, format: 'json', key: KEY(), domain: DOMAIN() });
    if (category) p.set('category', category);
    const j = await getJSON(`${BASE}/req/search?${p}`), r = j.response || {};
    const it = r.status === 'OK' && r.result && r.result.items && r.result.items[0];
    if (it && it.point) return { lat: +it.point.y, lng: +it.point.x, refined: (it.address && (it.address.parcel || it.address.road)) || it.title || query, type };
  }
  return null;
}
const cleanAddr = a => {
  let s = String(a || '').replace(/\([^)]*\)/g, ' ').replace(/외\s*\d+\s*필지/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/^강원/.test(s)) s = '강원특별자치도 ' + s;
  return s.replace(/^강원도\s/, '강원특별자치도 ');
};
async function opGeocode(q) {
  const addr = (q.get('addr') || '').trim();
  if (!addr) throw new VErr('addr가 필요합니다.', 400);
  const g = (await geocode(cleanAddr(addr))) || (await search(addr.replace(/^강원(특별자치)?도\s*/, '')));
  if (!g) throw new VErr('주소를 찾지 못했습니다: ' + addr, 404);
  return { lat: g.lat, lng: g.lng, refined: g.refined, type: g.type };
}
export function parcelOut(f) {
  const pr = f.properties || {}, s = shapeOf(f.geometry); if (!s) return null;
  return { pnu: String(pr.pnu), vaddr: pr.addr || '', jimok: jmOf(pr.jibun), area: Math.round(s.area), jiga: +pr.jiga || 0, fill: s.fill, lat: s.lat, lng: s.lng, ring: s.ring };
}
async function opLookup(q) {
  const addrs = [...new Set(String(q.get('addrs') || '').split('|').map(s => s.trim()).filter(Boolean))].slice(0, 10);
  if (!addrs.length) throw new VErr('addrs(| 로 구분한 주소)가 필요합니다.', 400);
  const list = await pool(addrs, 3, async addr => {
    try {
      const g = await geocode(cleanAddr(addr), ['PARCEL']);
      if (!g) return { addr, error: '지번 주소를 찾지 못함' };
      const r = await vdata('LP_PA_CBND_BUBUN', { point: [g.lng, g.lat], size: 5 });
      const f = r.features[0]; const p = f && parcelOut(f);
      return p ? { addr, ...p } : { addr, error: '그 위치의 필지 경계 없음', lat: g.lat, lng: g.lng };
    } catch (e) { if (/인증키|한도/.test(e.message)) throw e; return { addr, error: e.message }; }
  });
  return { list };
}

// 토지소유정보 WFS — 칸으로 나눠 받고, 한 칸이 상한까지 차면 4칸으로 쪼개 다시 받음
const OWN_KEEP = new Set(['02', '04', '05']);   // 국유지·시,도유지·군유지
const P_ = (pr, ...ks) => { for (const k of ks) if (pr[k] !== undefined && pr[k] !== null && pr[k] !== '') return pr[k]; return ''; };
const OWN_NM = { '00': '일본인·창씨명 등', '01': '개인', '02': '국유지', '03': '외국인·외국공공기관', '04': '시,도유지', '05': '군유지', '06': '법인', '07': '종중', '08': '종교단체', '09': '기타단체' };
const JM_NM = ['', '전', '답', '과수원', '목장용지', '임야', '광천지', '염전', '대', '공장용지', '학교용지', '주차장', '주유소용지', '창고용지', '도로', '철도용지', '제방', '하천', '구거', '유지', '양어장', '수도용지', '공원', '체육용지', '유원지', '종교용지', '사적지', '묘지', '잡종지'];
// 범위(bbox: 위도 먼저) 또는 PNU 앞자리(8자리 이상이면 bbox 무시)로 조회 — 한 번에 1,000줄까지
async function wfsOwn({ b, pnu }) {
  const p = new URLSearchParams({ key: KEY(), domain: DOMAIN(), typename: 'dt_d160', srsName: 'EPSG:4326', maxFeatures: '1000', resultType: 'results', output: 'application/json' });
  if (pnu) p.set('pnu', pnu); else p.set('bbox', `${b[1].toFixed(7)},${b[0].toFixed(7)},${b[3].toFixed(7)},${b[2].toFixed(7)},EPSG:4326`);
  const j = await getJSON(`${BASE}/ned/wfs/getPossessionWFS?${p}`);
  if (j.response && j.response.status === 'ERROR') throw new VErr(vMsg(j.response.error && j.response.error.code, j.response.error && j.response.error.text));
  if (j.exceptions || j.ExceptionReport) throw new VErr('V월드 토지소유정보 오류: ' + JSON.stringify(j.exceptions || j.ExceptionReport).slice(0, 160));
  return j.features || [];
}
// 꽉 찬(1,000줄) 조회를 더 잘게: 범위는 4칸, PNU는 다음 자리(11번째 자리는 일반 1·산 2)
function splitTask(t) {
  if (t.pnu) {
    if (t.pnu.length >= 19) return null;
    const ds = t.pnu.length === 10 ? ['1', '2'] : ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    return ds.map(d => ({ pnu: t.pnu + d, d: t.d + 1 }));
  }
  if (t.d >= 5) return null;
  const [a, b, c, d] = t.b, mx = (a + c) / 2, my = (b + d) / 2;
  return [[a, b, mx, my], [mx, b, c, my], [a, my, mx, d], [mx, my, c, d]].map(x => ({ b: x, d: t.d + 1 }));
}
async function opOwn(q, deadline) {
  const emdCode = (q.get('emd') || '').trim();
  let queue, keep, area = null, center = null, r = 0;
  if (emdCode) {   // 읍면동 전체: 그 읍면동 PNU 앞자리로 (경계 그리기용으로 읍면동 도형도)
    if (!/^\d{8}(\d{2})?$/.test(emdCode)) throw new VErr('읍면동 코드는 숫자 8자리입니다.', 400);
    area = await areaOf(emdCode); keep = pnu => pnu.startsWith(area.code);
    queue = [{ pnu: area.code, d: 0 }];
  } else {
    const lat = +q.get('lat'), lng = +q.get('lng'); r = Math.min(2000, Math.max(100, +q.get('r') || 700));
    if (!isFinite(lat) || !isFinite(lng) || !lat || !lng) throw new VErr('lat·lng가 필요합니다.', 400);
    center = { lat, lng }; keep = (pnu, s) => distM(lat, lng, s.lat, s.lng) <= r;
    const box = circleBox(lat, lng, r), W = (box[2] - box[0]) * kxAt(lat), H = (box[3] - box[1]) * KY;   // 처음 칸: 한 변 약 600m
    const nx = Math.max(1, Math.ceil(W / 600)), ny = Math.max(1, Math.ceil(H / 600)), dx = (box[2] - box[0]) / nx, dy = (box[3] - box[1]) / ny;
    queue = []; for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) queue.push({ b: [box[0] + i * dx, box[1] + k * dy, box[0] + (i + 1) * dx, box[1] + (k + 1) * dy], d: 0 });
  }
  const seen = new Map(); let calls = 0, full = 0, missed = 0;
  const MAX_CALLS = 200;
  while (queue.length) {
    const batch = queue; queue = [];
    await pool(batch, 4, async t => {
      if (Date.now() > deadline || calls >= MAX_CALLS) { missed++; return; }
      calls++;
      let fs;
      try { fs = await wfsOwn(t); } catch (e) { if (/인증키|한도/.test(e.message)) throw e; missed++; return; }
      if (fs.length >= 1000) { const kids = splitTask(t); if (kids) queue.push(...kids); else full++; }
      for (const f of fs) {
        const pr = f.properties || {}, pnu = String(P_(pr, 'pnu', 'PNU'));
        if (!/^\d{19}$/.test(pnu)) continue;
        const c0 = String(P_(pr, 'posesn_se_code', 'posesnSeCode')), code = c0 ? c0.padStart(2, '0') : '', prev = seen.get(pnu);
        if (prev) { prev.rows++; if (!prev.geom && f.geometry) prev.geom = f.geometry; if (!prev.code && code) { prev.code = code; prev.owner = OWN_NM[code] || code; } continue; }
        const jc = +P_(pr, 'lndcgr_code', 'lndcgrCode');
        seen.set(pnu, { pnu, code, owner: OWN_NM[code] || String(P_(pr, 'posesn_se_code_nm', 'posesnSeCodeNm')) || '', jimok: JM_NM[jc] || String(P_(pr, 'lndcgr_code_nm', 'lndcgrCodeNm', 'lnm_lndcgr_smbol')), area: +P_(pr, 'lndpcl_ar', 'lndpclAr') || 0,
          n: +P_(pr, 'cnrs_psn_co', 'cnrsPsnCo') || 0, chg: String(P_(pr, 'ownship_chg_de', 'ownshipChgDe')).replace(/\D/g, '').slice(0, 8), geom: f.geometry, rows: 1 });
      }
    });
  }
  const counts = {}, list = [];
  for (const x of seen.values()) {
    const s = x.geom ? shapeOf(x.geom) : null;   // 도형이 없으면 읍면동 모드에서만(PNU로 판단) 남김
    if (s ? !keep(x.pnu, s) : !(area && keep(x.pnu))) continue;
    const k = x.owner || x.code || '미상'; counts[k] = (counts[k] || 0) + 1;
    if (!OWN_KEEP.has(x.code) && !/국유|도유|군유|시유/.test(x.owner)) continue;
    list.push({ pnu: x.pnu, code: x.code, owner: x.owner, jimok: x.jimok, area: x.area || (s ? Math.round(s.area) : 0), n: x.n, chg: x.chg, ring: s ? s.ring : [] });
  }
  const partial = missed > 0 || full > 0;
  return {
    mode: area ? 'emd' : 'radius', list, counts, total: Object.values(counts).reduce((a, v) => a + v, 0), calls, partial,
    note: partial ? (missed ? `${missed}칸을 시간·호출 한도로 받지 못함` : '필지가 아주 많은 칸은 일부만 받음') : '',
    center: center || (area && { lat: area.lat, lng: area.lng }), r: r || undefined,
    emd: area ? { code: area.code, name: area.name, bbox: area.bbox.map(r6), ring: area.ring, lat: area.lat, lng: area.lng } : undefined,
  };
}

const OPS = { emd: opEmd, parcels: opParcels, detail: opDetail, geocode: opGeocode, lookup: opLookup, own: opOwn };
const CACHE = { emd: 86400 * 7, parcels: 21600, detail: 21600, geocode: 86400 * 7, lookup: 86400 * 7, own: 21600 };

export default async function handler(req, res) {
  if (!checkPass(req, res)) return;
  const q = new URL(req.url, 'http://x').searchParams, op = q.get('op') || '';
  const fn = OPS[op];
  if (!fn) return send(res, 400, { error: 'op는 ' + Object.keys(OPS).join('·') + ' 중 하나입니다.' });
  if (!KEY()) return send(res, 501, { error: '서버에 V월드 인증키(VWORLD_KEY)가 없습니다.' });
  const deadline = Date.now() + BUDGET_MS;
  try {
    const out = await fn(q, deadline);
    if (!out.partial && !out.truncated) {   // 같은 조회는 한동안 캐시 → V월드 일일 한도 아낌 (접근코드를 쓰면 브라우저에만)
      const s = CACHE[op] || 3600;
      res.setHeader('Cache-Control', process.env.APP_PASSCODE ? `private, max-age=${Math.min(s, 3600)}` : `public, s-maxage=${s}, stale-while-revalidate=86400`);
    }
    send(res, 200, out);
  } catch (e) {
    send(res, e.status || 502, { error: e.message || 'V월드 조회 실패' });
  }
}
