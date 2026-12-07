// 국토교통부 아파트 매매·분양권 전매 실거래가 중계 (공공데이터포털) — 분양가 탭 "주변 시세" 추정
// GET /api/trade?lawd=51110&months=12&newer=10           아파트 매매: 준공 newer년 이내(fresh) / 전체(all)
// GET /api/trade?lawd=51110&months=24&kind=silv          분양권·입주권 전매: 분양권(fresh) / 분양권+입주권(all)
// 응답: { lawd, kind, months:[YYYYMM…], newer, count, errors:[…],
//         fresh:{cnt,med,p25,p75}, all:{cnt,med,p25,p75},   ← 전용 3.3㎡당 만원
//         complexes:[{name,dong,by,gbn,n,last,py}] }         ← 많이(분양권은 최근) 거래된 단지, py = 3.3㎡당 중앙값
// 해제된 거래(cdealType)는 뺍니다. 인증키: DATA_GO_KR_KEY (없으면 501)
import { send, checkPass } from './_lib.js';
import { tag, num, ymList, pool } from './rent.js';

const EP = {
  apt:  ['RTMSDataSvcAptTrade',  'getRTMSDataSvcAptTrade',  '아파트 매매'],
  silv: ['RTMSDataSvcSilvTrade', 'getRTMSDataSvcSilvTrade', '분양권 전매'],
};
const PY = 3.305785;   // 1평(3.3㎡)
const sleep = ms => new Promise(s => setTimeout(s, ms));

async function fetchMonth(key, kind, lawd, ym) {
  const [svc, op, label] = EP[kind], out = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://apis.data.go.kr/1613000/${svc}/${op}?serviceKey=${encodeURIComponent(key)}&LAWD_CD=${lawd}&DEAL_YMD=${ym}&pageNo=${page}&numOfRows=1000`;
    let r, xml = '', code = '', msg = '';
    for (let t = 0; t < 4; t++) {   // 초당 요청 제한이면 잠깐 쉬고 다시
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000);
      try { r = await fetch(url, { signal: ac.signal }); xml = await r.text(); }
      catch (e) { if (t === 3) throw new Error(`${label} ${ym}: ${e.name === 'AbortError' ? '응답 지연' : '연결 실패'}`); await sleep(500 * (t + 1)); continue; }
      finally { clearTimeout(tm); }
      code = tag(xml, ['resultCode']); msg = tag(xml, ['resultMsg', 'returnAuthMsg']) || '';
      if (!/요청제한|LIMITED|429/i.test(msg + r.status)) break;
      await sleep(400 * (t + 1) + Math.random() * 300);
    }
    if (!r || !r.ok || (code && !/^0+$/.test(code))) {
      throw new Error(`${label} ${ym}: ${/등록되지 않은|SERVICE_KEY_IS_NOT_REGISTERED/i.test(msg) ? '이 자료는 아직 활용신청(승인)되지 않았습니다' : msg || (r && r.status) || '원인 미상'}`);
    }
    const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    for (const b of blocks) {
      const area = num(tag(b, ['excluUseAr', '전용면적'])), amt = num(tag(b, ['dealAmount', '거래금액']));
      if (!(area > 0) || !(amt > 0)) continue;
      if (/O/i.test(tag(b, ['cdealType', '해제여부']))) continue;   // 해제된 계약
      const y = tag(b, ['dealYear', '년']), m = tag(b, ['dealMonth', '월']);
      out.push({
        name: tag(b, ['aptNm', '단지', '아파트']), dong: tag(b, ['umdNm', '법정동']), area, amt,
        py: amt / area * PY,
        built: +tag(b, ['buildYear', '건축년도']) || 0,
        gbn: tag(b, ['ownershipGbn', '구분']),   // 분양권 전매: 분 / 입
        ym: y && m ? `${y}${String(m).padStart(2, '0')}` : ym,
      });
    }
    const total = num(tag(xml, ['totalCount']));
    if (out.length >= total || blocks.length < 1000) break;
  }
  return out;
}

const q_ = (s, p) => { if (!s.length) return 0; const i = (s.length - 1) * p, a = Math.floor(i), b = Math.ceil(i); return s[a] + (s[b] - s[a]) * (i - a); };
function stat(rows) {
  const s = rows.map(r => r.py).sort((a, b) => a - b);
  return { cnt: s.length, med: Math.round(q_(s, 0.5)), p25: Math.round(q_(s, 0.25)), p75: Math.round(q_(s, 0.75)) };
}
const isBun = g => /분/.test(g || '');
function complexes(rows, silv) {
  const m = new Map();
  for (const r of rows) {
    const k = r.name + '|' + r.dong;
    const c = m.get(k) || { name: r.name || '(단지명 없음)', dong: r.dong, by: 0, g: new Set(), rows: [], last: '' };
    c.rows.push(r); if (r.built > c.by) c.by = r.built; if (r.ym > c.last) c.last = r.ym;
    if (r.gbn) c.g.add(isBun(r.gbn) ? '분양권' : '입주권');
    m.set(k, c);
  }
  return [...m.values()].map(c => ({ name: c.name, dong: c.dong, by: c.by || '', gbn: [...c.g].sort().reverse().join('·'), n: c.rows.length, last: c.last, py: stat(c.rows).med }))
    .sort((a, b) => silv ? (b.last.localeCompare(a.last) || b.n - a.n) : (b.n - a.n || b.by - a.by))
    .slice(0, 12);
}

export default async function handler(req, res) {
  if (!checkPass(req, res)) return;
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) return send(res, 501, { error: '서버에 공공데이터포털 인증키(DATA_GO_KR_KEY)가 없습니다. 주변 시세를 직접 넣어 주세요.' });
  const q = new URL(req.url, 'http://x').searchParams;
  const lawd = (q.get('lawd') || '').trim();
  if (!/^\d{5}$/.test(lawd)) return send(res, 400, { error: '시군구 코드(LAWD_CD)는 숫자 5자리입니다.' });
  const kind = q.get('kind') === 'silv' ? 'silv' : 'apt';
  const months = Math.min(36, Math.max(1, parseInt(q.get('months') || (kind === 'silv' ? '24' : '12'), 10) || 12));
  const newer = Math.min(30, Math.max(1, parseInt(q.get('newer') || '10', 10) || 10));
  const yms = ymList(months), errors = [];
  const rows = (await pool(yms.map(ym => () => fetchMonth(key, kind, lawd, ym).catch(e => { errors.push(e.message); return []; })), 3)).flat();

  let fresh, all, pick;
  if (kind === 'silv') {
    const bun = rows.filter(r => isBun(r.gbn));
    fresh = stat(bun); all = stat(rows); pick = bun.length ? bun : rows;
  } else {
    const y0 = new Date().getFullYear() - newer, nw = rows.filter(r => r.built && r.built >= y0);
    fresh = stat(nw); all = stat(rows); pick = nw.length >= 5 ? nw : rows;
  }
  // 같은 조회는 Vercel CDN에 12시간 (접근코드를 쓰지 않고, 빠진 달이 없을 때만)
  if (!process.env.APP_PASSCODE && !errors.length) res.setHeader('Cache-Control', 'public, s-maxage=43200, stale-while-revalidate=86400');
  send(res, 200, { lawd, kind, months: yms, newer, count: rows.length, errors, fresh, all, complexes: complexes(pick, kind === 'silv') });
}
