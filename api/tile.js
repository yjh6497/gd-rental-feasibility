// V월드 배경지도(WMTS) 타일 중계 — 사업지 추천·도유지·시군유지 지도 배경
// GET /api/tile?l=white|Satellite|Hybrid|Base|midnight&z=7..19&x&y   → 이미지(png·jpeg)
// 화면은 <image href="/api/tile?..."> 로 부르므로 접근코드 머리글을 보낼 수 없음 → 접근코드 대신
// 다른 사이트에서 끌어 쓰는 것만 막음(Referer가 있으면 같은 주소여야 함).
// 인증키: VWORLD_KEY (없으면 501, 화면은 onerror로 타일만 지움). 키는 경로에 들어갑니다(V월드 WMTS 규격).
import { send } from './_lib.js';

const LAYERS = { white: 'png', Base: 'png', midnight: 'png', Hybrid: 'png', Satellite: 'jpeg' };
const DOMAIN = () => process.env.VWORLD_DOMAIN || 'https://gd-rental-feasibility.vercel.app';
const fail = (res, status, error) => { res.setHeader('Cache-Control', 'no-store'); send(res, status, { error }); };

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams;
  const l = q.get('l') || 'white', z = +q.get('z'), x = +q.get('x'), y = +q.get('y');
  const ext = LAYERS[l];
  if (!ext) return fail(res, 400, 'l은 ' + Object.keys(LAYERS).join('·') + ' 중 하나입니다.');
  if (![z, x, y].every(Number.isInteger) || z < 6 || z > 19 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) return fail(res, 400, 'z(6~19)·x·y가 맞지 않습니다.');
  const ref = req.headers.referer || req.headers.referrer;
  if (ref) { try { if (new URL(ref).host !== req.headers.host) return fail(res, 403, '이 사이트 화면에서만 쓸 수 있습니다.'); } catch { /* 이상한 Referer는 통과 */ } }
  const key = process.env.VWORLD_KEY;
  if (!key) return fail(res, 501, '서버에 V월드 인증키(VWORLD_KEY)가 없습니다.');

  const url = `https://api.vworld.kr/req/wmts/1.0.0/${encodeURIComponent(key)}/${l}/${z}/${y}/${x}.${ext}`;
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { Referer: DOMAIN() } });
    const type = r.headers.get('content-type') || '';
    const buf = Buffer.from(await r.arrayBuffer());
    // 키 오류·범위 밖은 V월드가 XML(ExceptionReport)로 답함 → 이미지가 아니면 실패로
    if (!r.ok || !/^image\//i.test(type)) {
      const txt = buf.toString('utf8', 0, 300).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return fail(res, r.status === 404 ? 404 : 502, 'V월드 타일 오류: ' + (txt.slice(0, 120) || r.status));
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Length', buf.length);
    // 배경지도는 거의 바뀌지 않음 → 브라우저 1주, Vercel CDN 30일
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=604800');
    res.end(buf);
  } catch (e) {
    fail(res, 502, e.name === 'AbortError' ? 'V월드 타일 응답이 너무 늦습니다.' : 'V월드에 연결하지 못했습니다.');
  } finally { clearTimeout(tm); }
}
