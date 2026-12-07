// 주변 입지 조사 중계 — 사업지 추천 「주변 입지 조사」·주변 시설 가점
// GET /api/area?lat&lng[&pnu=19자리][&r=500][&only=fac,bus,hosp,mart,...]
//   fac    V월드 도시계획시설 학교(LT_C_UPISUQ155)·공원(LT_C_UPISUQ153), 초등학교 통학구역(LT_C_DESCH)·중학교 학교군(LT_C_DMSCH)
//          → { elem, mid, high:{name,d}, park:{name,d,area}, desch, dmsch, schPlan:[이름], parkPlan:개수 }
//   bus    국토교통부 TAGO 버스정류소(좌표 근처)          → [{name,d}] 가까운 순
//   hosp   국립중앙의료원 병·의원 위치                     → [{name,kind,d}] 가까운 순
//   mart   소상공인시장진흥공단 상가(상권) 2km 대형마트·백화점 → [{name,kind,d}] 가까운 순
//   store  상가(상권) 반경 r 안 업소                       → { total, daily, by:[[업종,개수]] }
//   pop    행정안전부 법정동 주민등록 인구·세대(pnu 필요)   → { found, ym, now:{name,pop,hh}, prev:{pop,hh} }
//   apt    국토교통부 공동주택 단지 목록·기본정보(같은 법정동, pnu 필요) → [{name,hh,dong,use:'YYYYMMDD',sale}]
//   school 교육부 초중등학교 위치(반경 2km)                → [{name,lv,d}] 가까운 순
// 응답: { lat, lng, r, <항목>: { ok:true, data } | { ok:false, error } } — 항목 하나가 실패해도 나머지는 그대로.
// 인증키: fac은 VWORLD_KEY, 나머지는 DATA_GO_KR_KEY. 고른 항목에 필요한 키가 하나도 없으면 501.
import { send, checkPass } from './_lib.js';
import { vdata, vdataBox } from './vworld.js';

const BUDGET_MS = 45000;
const ALL = ['fac', 'bus', 'hosp', 'mart', 'store', 'pop', 'apt', 'school'];
const NEED = { fac: 'VWORLD_KEY' };   // 나머지는 DATA_GO_KR_KEY
const sleep = ms => new Promise(s => setTimeout(s, ms));

// ---------------------------------------------------------------------
// 거리 (경위도 → 그 자리 기준 미터 평면 근사)
// ---------------------------------------------------------------------
const KY = 110540, kxAt = lat => 111320 * Math.cos(lat * Math.PI / 180);
const distM = (lat, lng, la2, ln2) => Math.hypot((ln2 - lng) * kxAt(lat), (la2 - lat) * KY);
const circleBox = (lat, lng, r) => { const dy = r / KY, dx = r / kxAt(lat); return [lng - dx, lat - dy, lng + dx, lat + dy]; };
const polys = g => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
// 점 → 도형 최단거리(m). 도형 안이면 0. 점·선 도형도 처리
export function geomDist(lat, lng, g) {
  if (!g) return Infinity;
  if (g.type === 'Point') return distM(lat, lng, g.coordinates[1], g.coordinates[0]);
  if (g.type === 'MultiPoint') return Math.min(...g.coordinates.map(c => distM(lat, lng, c[1], c[0])));
  const kx = kxAt(lat), P = polys(g);
  if (P.some(p => p[0] && inRing(lng, lat, p[0]) && !p.slice(1).some(h => inRing(lng, lat, h)))) return 0;
  const rings = P.length ? P.flat() : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
  let best = Infinity;
  for (const r of rings) for (let i = 0; i + 1 < r.length; i++) {
    const ax = (r[i][0] - lng) * kx, ay = (r[i][1] - lat) * KY, bx = (r[i + 1][0] - lng) * kx, by = (r[i + 1][1] - lat) * KY;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy); if (d < best) best = d;
  }
  return best;
}
const P_ = (pr, ...ks) => { for (const k of ks) if (pr && pr[k] !== undefined && pr[k] !== null && String(pr[k]).trim() !== '') return String(pr[k]).trim(); return ''; };
const byD = (a, b) => a.d - b.d;

// ---------------------------------------------------------------------
// 공공데이터포털 공통: JSON이든 XML이든 item 목록으로
// ---------------------------------------------------------------------
const xtag = (xml, n) => { const m = xml.match(new RegExp('<' + n + '>([\\s\\S]*?)</' + n + '>')); return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : ''; };
function xmlItems(xml) {
  return (xml.match(/<item>[\s\S]*?<\/item>/g) || []).map(b => {
    const o = {}; for (const m of b.slice(6, -7).matchAll(/<([A-Za-z_][\w]*)>([\s\S]*?)<\/\1>/g)) o[m[1]] = m[2].replace(/<!\[CDATA\[|\]\]>/g, '').trim(); return o;
  });
}
const arr = v => Array.isArray(v) ? v : v ? [v] : [];
function errText(code, msg, status) {
  if (/SERVICE_KEY_IS_NOT_REGISTERED|등록되지 않은|NOT_REGISTERED/i.test(msg + code)) return '이 자료는 아직 활용신청(승인)되지 않았습니다';
  if (/LIMITED|초과|한도/i.test(msg + code)) return '공공데이터포털 일일 호출 한도를 넘었습니다';
  return msg || code || ('응답 ' + status);
}
// → { items:[…], total }
export async function dg(url, { deadline = Infinity, tries = 3 } = {}) {
  let last;
  for (let t = 0; t < tries && Date.now() < deadline; t++) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.max(3000, Math.min(15000, deadline - Date.now())));
    try {
      const r = await fetch(url, { signal: ac.signal }); const txt = await r.text();
      if (r.status === 429 || r.status >= 500 || /요청제한|LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND/i.test(txt.slice(0, 600))) throw new Error('잠시 요청이 몰렸습니다(' + r.status + ')');
      if (/^\s*[{[]/.test(txt)) {
        const j = JSON.parse(txt);
        const root = j.response || j.Response || j;
        const h = root.header || j.header || {};
        const code = String(h.resultCode ?? (j.resultCode ?? '')), msg = String(h.resultMsg || j.resultMsg || '');
        if (code === '10' || code === '03') return { items: [], total: 0 };   // 자료 없음
        if (code && !/^0+$|^INFO-000$/.test(code)) return { error: errText(code, msg, r.status) };
        const body = root.body || j.body || (root.items ? root : {});
        // 목록은 body.items.item(하나면 객체) 또는 body.items, 단건 조회는 body.item
        const items = body.items && !Array.isArray(body.items) ? arr(body.items.item) : body.items ? arr(body.items) : arr(body.item);
        return { items, total: +(body.totalCount || items.length) || 0 };
      }
      const code = xtag(txt, 'resultCode') || xtag(txt, 'returnReasonCode'), msg = xtag(txt, 'resultMsg') || xtag(txt, 'returnAuthMsg') || xtag(txt, 'errMsg');
      if ((code && !/^0+$/.test(code)) || (!r.ok && !code)) return { error: errText(code, msg, r.status) };
      const items = xmlItems(txt);
      return { items, total: +(xtag(txt, 'totalCount') || items.length) || 0 };
    } catch (e) { last = e; }
    finally { clearTimeout(tm); }
    await sleep(400 * (t + 1) + Math.random() * 300);
  }
  return { error: last && last.name === 'AbortError' ? '응답이 너무 늦습니다' : (last && last.message) || '시간 안에 받지 못했습니다' };
}
const DG = 'https://apis.data.go.kr';
const qs = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

// ---------------------------------------------------------------------
// 항목별
// ---------------------------------------------------------------------
// fac: V월드 도시계획시설. 학교·공원 레이어는 시설 이름과 집행 여부(결정만 된 곳 / 지어진 곳)를 가짐
const FAC_NAME = pr => P_(pr, 'dgm_nm', 'dgmNm', 'name');
const FAC_KIND = pr => [P_(pr, 'atr_nam'), P_(pr, 'scl_nam'), P_(pr, 'mls_nam'), FAC_NAME(pr)].join(' ');
// 미집행(계획만 된) 시설: 집행 여부·단계 속성이 있으면 그 값으로 판단
const FAC_PLAN = pr => { const s = P_(pr, 'exc_nam', 'excut_se', 'exc_se'); return /미집행|미시행|미조성|미설치/.test(s); };
async function partFac(lat, lng, ctx) {
  const dl = ctx.deadline;
  const [sch, park, desch, dmsch] = await Promise.all([
    vdataBox('LT_C_UPISUQ155', circleBox(lat, lng, 2000), { maxPages: 2, deadline: dl }),
    vdataBox('LT_C_UPISUQ153', circleBox(lat, lng, 1200), { maxPages: 2, deadline: dl }),
    vdata('LT_C_DESCH', { point: [lng, lat], size: 5, geometry: false }).catch(() => null),
    vdata('LT_C_DMSCH', { point: [lng, lat], size: 5, geometry: false }).catch(() => null),
  ]);
  const out = { elem: null, mid: null, high: null, park: null, desch: '', dmsch: '', schPlan: [], parkPlan: 0 };
  const keep = (k, name, d, extra) => { if (d <= 2000 && (!out[k] || d < out[k].d)) out[k] = { name, d: Math.round(d), ...extra }; };
  for (const f of sch.features) {
    const pr = f.properties || {}, name = FAC_NAME(pr), d = geomDist(lat, lng, f.geometry);
    if (!/학교|초교|고교/.test(FAC_KIND(pr))) continue;
    if (FAC_PLAN(pr)) { if (d <= 2000 && name && !out.schPlan.includes(name)) out.schPlan.push(name); continue; }
    const s = FAC_KIND(pr);
    if (/초등|초교/.test(s)) keep('elem', name, d);
    else if (/중학/.test(s)) keep('mid', name, d);
    else if (/고등|고교/.test(s)) keep('high', name, d);
  }
  for (const f of park.features) {
    const pr = f.properties || {}; if (!/공원/.test(FAC_KIND(pr))) continue;
    const name = FAC_NAME(pr) || '공원', d = geomDist(lat, lng, f.geometry);
    if (d > 1200) continue;
    if (FAC_PLAN(pr)) { if (d <= 600) out.parkPlan++; continue; }
    if (!out.park || d < out.park.d) out.park = { name, d: Math.round(d), area: Math.round(+P_(pr, 'dgm_ar', 'dgmAr', 'area') || 0) || undefined };
  }
  const zn = r => { const pr = r && r.features[0] && r.features[0].properties; return pr ? P_(pr, 'hakgudo_nm', 'edu_nm', 'sch_nm', 'name', 'nm', 'schl_nm') : ''; };
  out.desch = zn(desch); out.dmsch = zn(dmsch);
  out.schPlan = out.schPlan.slice(0, 5);
  return out;
}

async function partBus(lat, lng, ctx) {
  const r = await dg(`${DG}/1613000/BusSttnInfoInqireService/getCrdntPrxmtSttnList?${qs({ serviceKey: ctx.key, gpsLati: lat, gpsLong: lng, numOfRows: 100, pageNo: 1, _type: 'json' })}`, ctx);
  if (r.error) throw new Error(r.error);
  return r.items.map(s => ({ name: P_(s, 'nodenm', 'nodeNm'), id: P_(s, 'nodeid', 'nodeId'), la: +P_(s, 'gpslati', 'gpsLati'), ln: +P_(s, 'gpslong', 'gpsLong') }))
    .filter(s => s.la && s.ln).map(s => ({ name: s.name || '정류장', d: Math.round(distM(lat, lng, s.la, s.ln)) })).sort(byD).slice(0, 30);
}

async function partHosp(lat, lng, ctx) {
  const r = await dg(`${DG}/B552657/HsptlAsembySearchService/getHsptlMdcncLcinfoInqire?${qs({ serviceKey: ctx.key, WGS84_LON: lng, WGS84_LAT: lat, pageNo: 1, numOfRows: 100 })}`, ctx);
  if (r.error) throw new Error(r.error);
  return r.items.map(h => {
    const la = +P_(h, 'latitude', 'wgs84Lat'), ln = +P_(h, 'longitude', 'wgs84Lon'), km = +P_(h, 'distance');
    return { name: P_(h, 'dutyName'), kind: P_(h, 'dutyDivName', 'dutyDivNam'), d: Math.round(la && ln ? distM(lat, lng, la, ln) : km * 1000) };
  }).filter(h => h.name && isFinite(h.d)).sort(byD).slice(0, 40);
}

// 상가(상권): 반경 안 업소 (페이지 1,000개씩)
async function stores(lat, lng, radius, ctx, extra = {}, maxPages = 3) {
  const all = []; let total = 0;
  for (let p = 1; p <= maxPages; p++) {
    const r = await dg(`${DG}/B553077/api/open/sdsc2/storeListInRadius?${qs({ serviceKey: ctx.key, pageNo: p, numOfRows: 1000, radius, cx: lng, cy: lat, type: 'json', ...extra })}`, ctx);
    if (r.error) { if (p === 1 && !/NODATA|없/.test(r.error)) throw new Error(r.error); break; }
    total = r.total; all.push(...r.items);
    if (all.length >= total || r.items.length < 1000) break;
  }
  return { rows: all, total: total || all.length };
}
const MART_RE = /대형 ?마트|백화점|아울렛|복합쇼핑몰|창고형/, MART_BRAND = /이마트|홈플러스|롯데마트|하나로마트|코스트코|트레이더스|메가마트|농협하나로|롯데백화점|현대백화점|신세계/;
async function partMart(lat, lng, ctx) {
  // 종합 소매(중분류)만 받아 대형마트·백화점을 고름
  const { rows } = await stores(lat, lng, 2000, ctx, { indsMclsCd: ctx.martCls || 'G204' }, 3);
  const seen = new Set();
  return rows.map(s => ({ name: P_(s, 'bizesNm'), kind: P_(s, 'indsSclsNm'), cd: P_(s, 'indsSclsCd'), la: +P_(s, 'lat'), ln: +P_(s, 'lon') }))
    .filter(s => s.la && (MART_RE.test(s.kind) || /^G2040[123]$/.test(s.cd) || (MART_BRAND.test(s.name) && !/편의|익스프레스|슈퍼/.test(s.name + s.kind))))
    .map(s => ({ name: s.name, kind: s.kind, d: Math.round(distM(lat, lng, s.la, s.ln)) }))
    .filter(s => s.d <= 2000 && !seen.has(s.name) && seen.add(s.name)).sort(byD).slice(0, 15);
}
const DAILY = /소매|음식|수리|개인서비스|보건|의료|교육/;
async function partStore(lat, lng, ctx) {
  const { rows, total } = await stores(lat, lng, ctx.r, ctx, {}, 3);
  const by = {}; let daily = 0;
  for (const s of rows) {
    const l = P_(s, 'indsLclsNm'), m = P_(s, 'indsMclsNm') || l || '기타';
    by[m] = (by[m] || 0) + 1; if (DAILY.test(l)) daily++;
  }
  const scale = rows.length && total > rows.length ? total / rows.length : 1;   // 3,000곳 넘으면 받은 만큼으로 비율 환산
  return { total, daily: Math.round(daily * scale), by: Object.entries(by).map(([k, n]) => [k, Math.round(n * scale)]).sort((a, b) => b[1] - a[1]) };
}

// 강원특별자치도 출범(2023.6)으로 시군 코드 42xxx → 51xxx. 자료가 옛 코드로 남아 있으면 바꿔 다시 찾음
const altCode = c => /^51/.test(c) ? '42' + c.slice(2) : /^42/.test(c) ? '51' + c.slice(2) : '';
const ymOf = (d, back) => { const x = new Date(d.getFullYear(), d.getMonth() - back, 1); return String(x.getFullYear()) + String(x.getMonth() + 1).padStart(2, '0'); };
// 행안부 API는 조회 기간이 최대 3개월 → 한 달씩. 법정동 10자리 + lv=3(읍면동)으로 받아 그 동 줄만 씀
async function popAt(code, ym, ctx) {
  const r = await dg(`${DG}/1741000/stdgPpltnHhStus/selectStdgPpltnHhStus?${qs({ serviceKey: ctx.key, stdgCd: code, srchFrYm: ym, srchToYm: ym, lv: 3, regSeCd: 1, type: 'JSON', numOfRows: 100, pageNo: 1 })}`, ctx);
  if (r.error) throw new Error(r.error);
  const L = r.items.map(x => ({ name: P_(x, 'stdgNm'), pop: +P_(x, 'totNmprCnt') || 0, hh: +P_(x, 'hhCnt') || 0, cd: P_(x, 'stdgCd') }))
    .filter(x => !x.cd || x.cd.slice(0, 8) === code.slice(0, 8));
  if (!L.length) return null;
  const one = L.find(x => x.cd === code) || L.find(x => x.cd.slice(8) === '00');   // 동 자체 줄이 있으면 그것(리 줄과 겹쳐 세지 않게)
  return one ? { name: one.name, pop: one.pop, hh: one.hh } : { name: L[0].name, pop: L.reduce((a, x) => a + x.pop, 0), hh: L.reduce((a, x) => a + x.hh, 0) };
}
async function partPop(lat, lng, ctx) {
  let code = ctx.bjd; if (!code) return { found: false };
  const now = new Date();
  for (let back = 1; back <= 3; back++) {   // 통계는 다음 달 초에 나옴 → 지난달부터 거꾸로
    const ym = ymOf(now, back);
    let cur = await popAt(code, ym, ctx);
    if (!cur && back === 1 && altCode(code)) { const c2 = altCode(code) + code.slice(5); cur = await popAt(c2, ym, ctx); if (cur) code = c2; }
    if (!cur) continue;
    const prev = await popAt(code, ymOf(now, back + 12), ctx).catch(() => null);
    return { found: true, ym, now: cur, prev: prev ? { pop: prev.pop, hh: prev.hh } : null };
  }
  return { found: false };
}

async function aptList(code, ctx) {
  const r = await dg(`${DG}/1613000/AptListService4/getLegaldongAptList4?${qs({ serviceKey: ctx.key, bjdCode: code, pageNo: 1, numOfRows: 300, _type: 'json' })}`, ctx);
  if (r.error) throw new Error(r.error);
  return r.items.map(a => ({ code: P_(a, 'kaptCode'), name: P_(a, 'kaptName') })).filter(a => a.code);
}
async function partApt(lat, lng, ctx) {
  const code = ctx.bjd; if (!code) return [];
  let L = await aptList(code, ctx);
  if (!L.length && altCode(code)) L = await aptList(altCode(code) + code.slice(5), ctx);
  L = L.slice(0, 40);
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(4, L.length) }, async () => {
    while (i < L.length) {
      const a = L[i++];
      if (Date.now() > ctx.deadline) { out.push({ name: a.name, hh: 0, dong: '', use: '', sale: '' }); continue; }
      const r = await dg(`${DG}/1613000/AptBasisInfoServiceV5/getAphusBassInfoV5?${qs({ serviceKey: ctx.key, kaptCode: a.code, _type: 'json' })}`, { ...ctx, tries: 2 });
      const b = r.items ? r.items[0] || {} : {};
      // 기본정보는 item 하나가 body.item 으로 올 때도 있음 → dg가 못 찾으면 이름만
      out.push({ name: P_(b, 'kaptName') || a.name, hh: +P_(b, 'kaptdaCnt') || 0, dong: P_(b, 'kaptDongCnt'), use: P_(b, 'kaptUsedate').replace(/\D/g, '').slice(0, 8), sale: P_(b, 'codeSaleNm') });
    }
  }));
  return out.sort((a, b) => b.hh - a.hh);
}

// 교육부 전국초중등학교위치표준데이터: 지역으로 거르는 조회 조건이 없어(확인 안 됨) 목록을 받아 강원만 남기고
// 함수 메모리에 하루 둠. cddcNm(시도교육청) 조건을 같이 보내 보고, 무시되면 전국(약 1.2만 곳, 13페이지)을 받음
const SCH_URL = 'https://api.data.go.kr/openapi/tn_pubr_public_elesch_mskul_lc_api';
let SCH = null;   // { at, list:[{name,lv,la,ln}] }
async function schoolList(ctx) {
  if (SCH && Date.now() - SCH.at < 86400e3) return SCH.list;
  const page = p => dg(`${SCH_URL}?${qs({ serviceKey: ctx.key, pageNo: p, numOfRows: 1000, type: 'json', cddcNm: '강원특별자치도교육청' })}`, ctx);
  const first = await page(1);
  if (first.error) throw new Error(first.error);
  const pages = Math.min(15, Math.ceil((first.total || first.items.length) / 1000)), rest = [];
  let i = 2;
  await Promise.all(Array.from({ length: Math.min(4, Math.max(0, pages - 1)) }, async () => {
    while (i <= pages) { const r = await page(i++); if (r.error) throw new Error(r.error); rest.push(...r.items); }
  }));
  const list = [...first.items, ...rest].map(x => ({ name: P_(x, 'schoolNm'), lv: P_(x, 'schoolSe'), la: +P_(x, 'latitude'), ln: +P_(x, 'longitude'), cddc: P_(x, 'cddcNm'), adr: P_(x, 'rdnmadr', 'lnmadr'), op: P_(x, 'operSttus') }))
    .filter(x => x.name && x.la && x.ln && /강원/.test(x.cddc + x.adr) && !/폐교|휴교/.test(x.op));
  SCH = { at: Date.now(), list };
  return list;
}
async function partSchool(lat, lng, ctx) {
  return (await schoolList(ctx)).map(s => ({ name: s.name, lv: s.lv, d: Math.round(distM(lat, lng, s.la, s.ln)) }))
    .filter(s => s.d <= 2000).sort(byD).slice(0, 15);
}

const PARTS = { fac: partFac, bus: partBus, hosp: partHosp, mart: partMart, store: partStore, pop: partPop, apt: partApt, school: partSchool };

export default async function handler(req, res) {
  if (!checkPass(req, res)) return;
  const q = new URL(req.url, 'http://x').searchParams;
  const lat = +q.get('lat'), lng = +q.get('lng');
  if (!isFinite(lat) || !isFinite(lng) || lat < 33 || lat > 39 || lng < 124 || lng > 132) return send(res, 400, { error: 'lat·lng(국내 경위도)가 필요합니다.' });
  const pnu = (q.get('pnu') || '').trim();
  if (pnu && !/^\d{10,19}$/.test(pnu)) return send(res, 400, { error: 'pnu는 숫자 19자리입니다.' });
  const r = Math.min(1500, Math.max(100, +q.get('r') || 500));
  const only = (q.get('only') || '').split(',').map(s => s.trim()).filter(k => PARTS[k]);
  // pnu가 없으면 법정동 단위 항목(인구·공동주택)은 뺌
  const want = (only.length ? only : ALL).filter(k => pnu || !(k === 'pop' || k === 'apt'));
  const vkey = process.env.VWORLD_KEY, dkey = process.env.DATA_GO_KR_KEY;
  const has = k => NEED[k] === 'VWORLD_KEY' ? !!vkey : !!dkey;
  if (!want.some(has)) return send(res, 501, { error: `서버에 ${want.some(k => NEED[k]) && !vkey ? 'V월드 인증키(VWORLD_KEY)' : ''}${want.some(k => !NEED[k]) && !dkey ? (want.some(k => NEED[k]) && !vkey ? '와 ' : '') + '공공데이터포털 인증키(DATA_GO_KR_KEY)' : ''}가 없습니다.` });

  const ctx = { key: dkey, r, bjd: pnu.slice(0, 10), deadline: Date.now() + BUDGET_MS };
  const out = { lat, lng, r };
  await Promise.all(want.map(async k => {
    if (!has(k)) { out[k] = { ok: false, error: `${NEED[k] === 'VWORLD_KEY' ? 'V월드' : '공공데이터포털'} 인증키 없음` }; return; }
    try { out[k] = { ok: true, data: await PARTS[k](lat, lng, ctx) }; }
    catch (e) { out[k] = { ok: false, error: String((e && e.message) || e).slice(0, 160) }; }
  }));
  // 모두 받았으면 하루 캐시 (접근코드를 쓰면 브라우저에만)
  if (want.every(k => out[k].ok)) res.setHeader('Cache-Control', process.env.APP_PASSCODE ? 'private, max-age=3600' : 'public, s-maxage=86400, stale-while-revalidate=86400');
  send(res, 200, out);
}
