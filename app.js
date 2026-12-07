// 공공임대주택 사업성 분석 — 화면
{
const $ = id => document.getElementById(id);
const M = 1e6;
const n0 = v => Math.round(v).toLocaleString('ko-KR');
// 단위 설정 (설정 버튼) — 요약 지표 / 표·입력칸 / 세대별 금액
const UNITS = { '조원': 1e12, '억원': 1e8, '천만원': 1e7, '백만원': 1e6, '만원': 1e4, '천원': 1e3, '원': 1 };
const UDEF = { kpi: '억원', kpiDp: 1, grid: '백만원', gridDp: 0, hh: '원', hhDp: 0 };
let U = Object.assign({}, UDEF, (() => { try { return JSON.parse(localStorage.getItem('fs-units')) || {}; } catch (e) { return {}; } })());
const fmtU = (v, unit, dp) => (v / UNITS[unit]).toLocaleString('ko-KR', { minimumFractionDigits: 0, maximumFractionDigits: dp });
const eok = v => fmtU(v, U.kpi, U.kpiDp) + U.kpi;            // 요약 지표
const mil = v => fmtU(v, U.grid, U.gridDp);                     // 표 숫자 (단위는 머리글에)
const won = v => fmtU(v, U.hh, U.hhDp) + U.hh;                 // 세대별 금액
const NUMF = v => (v === '' || v === null || v === undefined || !isFinite(v)) ? '' : Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 6 });
const numOf = el => parseFloat(String(el.value).replace(/,/g, '')) || 0;
const eokTxt = won => (won / 1e8).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '억원';
const GRID_IN = 1e6;                                            // 상태값 저장 단위(금액)
const pct = (v, d = 1) => v === null || !isFinite(v) ? '산출 불가' : (v * 100).toLocaleString('ko-KR', { maximumFractionDigits: d }) + '%';
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const clone = o => JSON.parse(JSON.stringify(o));

// ---------- 기본 예시 사업 ----------
const DEF = {
  meta: { addr: '', umd: '석사동', name: '춘천 ○○ 통합공공임대 (예시)', lawd: '51110', type: 'tong', period: 30, constr: 2, floor: 15, tbl: '2023', kind: 'house' },
  units: [
    { t: '26형', e: 26, s: 37.5, n: 80, b: 18, mkt: 10000, sd: 1500, sm: 42, cd: 2000, cm: 180000, cnt: 0 },
    { t: '36형', e: 36, s: 50.8, n: 60, b: 24, mkt: 13000, sd: 2500, sm: 50, cd: 2700, cm: 240000, cnt: 0 },
    { t: '44형', e: 44, s: 61.6, n: 40, b: 29, mkt: 16000, sd: 4000, sm: 55, cd: 3300, cm: 300000, cnt: 0 }
  ],
  survey: { sameUmd: false, months: 12, apt: true, rh: true, offi: true, sh: false, band: 5, trim: 10 },
  rent: { rate: 6.0, depRate: 3.0, tong: [10, 15, 25, 25, 15, 10], happy: [30, 20, 30, 10, 10, 0], kukRegion: 1.0, kukSpecial: 'none', youngShare: 50, youngGrade: '101268,2015', buyPct: 50 },
  cost: { direct: 35000, designP: 3, superP: 3, otherP: 5, contP: 3, land: 3000, siteArea: 0, finCost: 500, struct: 0, sash: 0, island: 0, stdAdd: 0 },
  fin: { gov: 13000, loc: 3000, inv: 0, loan: 9000, ink: 3000, bond: 5000, loanRate: 1.0, loanGrace: 30, loanTerm: 45, bondRate: 3.8 },   // 기금: 2026 운용계획(지방공사 시행 통합공공임대 연 1.0%, 30년 거치 15년 상환)
  op: { vac: 3, mgmt: 15000, repairP: 0.4, insP: 0.05, tax: 0, bad: 1, rentStep: 3, rentEvery: 2, costG: 2.0, depYield: 2.5, other: 0 },
  eval: { disc: 4.5, exit: 'hold', appG: 1.5, life: 40, convRate: 3.0 },
  sale: Object.assign({}, FE.SALE_DEF),
  corp: { founder: 'sido', net: 80000, cap: 60000, debt: 90000, bondBal: 30000, loss: '0', eq: 0, eqPrev: 0, exempt: 'none', reg: '70', col: 20000, ins: '5', pubL: '' }
};
let S = store.get('fs-current', null) || clone(DEF);
let projId = store.get('fs-current-id', null);
let SV = null; // 시세 조사 결과

// ---------- 강원특별자치도 시군구 코드(LAWD_CD, 법정동코드 앞 5자리) ----------
const GW = [['51110', '춘천시'], ['51130', '원주시'], ['51150', '강릉시'], ['51170', '동해시'], ['51190', '태백시'], ['51210', '속초시'], ['51230', '삼척시'], ['51720', '홍천군'], ['51730', '횡성군'], ['51750', '영월군'], ['51760', '평창군'], ['51770', '정선군'], ['51780', '철원군'], ['51790', '화천군'], ['51800', '양구군'], ['51810', '인제군'], ['51820', '고성군'], ['51830', '양양군']];

// ---------- 사업지 위치: 강원특별자치도 > 시군구 > 읍면동 ----------
// 춘천시 읍면동: 「춘천시 읍ㆍ면ㆍ동과 리의 명칭 및 관할구역에 관한 조례」(2026.8.13) 별표 1·2
const UMD = {
  '51110': ['교동', '근화동', '낙원동', '봉의동', '사농동', '삼천동', '석사동', '소양로1가', '소양로2가', '소양로3가', '소양로4가', '송암동', '신동', '약사동', '옥천동', '온의동', '요선동', '우두동', '운교동', '조양동', '죽림동', '중도동', '중앙로1가', '중앙로2가', '중앙로3가', '칠전동', '퇴계동', '효자동', '후평동', '신북읍', '남면', '남산면', '동내면', '동면', '동산면', '북산면', '사북면', '서면', '신동면']
};
const umdCache = store.get('fs-umd', {});
const normU = s => String(s || '').replace(/\s/g, '').replace(/동$/, '');
function umdList(code) { return [...new Set([...(UMD[code] || []), ...(umdCache[code] || [])])].sort((a, b) => a.localeCompare(b, 'ko')); }
function locHTML() {
  const list = umdList(S.meta.lawd);
  return `<div class="f"><label>도</label><div><input value="강원특별자치도" readonly aria-label="도" style="background:var(--soft)"></div></div>
<div class="f"><label for="k-meta-lawd">시군구</label><button type="button" class="q" data-h="meta.lawd" aria-expanded="false" aria-label="시군구 넣는 법">?</button><div><select id="k-meta-lawd" data-p="meta.lawd">${GW.map(g => `<option value="${g[0]}">${g[1]}</option>`).join('')}</select></div></div>
<div class="f"><label for="k-meta-umd">읍면동</label><button type="button" class="q" data-h="meta.umd" aria-expanded="false" aria-label="읍면동 넣는 법">?</button><div><select id="k-meta-umd" data-p="meta.umd"><option value="">선택 안 함 (시군구 전체)</option>${list.map(u => `<option>${u}</option>`).join('')}</select></div><div id="umdNote" class="note" style="margin-top:4px">${list.length ? '' : '이 시군의 읍면동 목록은 배포 후 실거래 자료로 채워집니다.'}</div></div>
<div class="f"><label for="k-meta-addr">상세 주소 (지번·도로명, 선택)</label><div><input id="k-meta-addr" data-p="meta.addr" type="text" placeholder="예: 석사동 123-4" autocomplete="off"></div></div>
<div class="f"><label for="lawdShow">시군구 코드 (자동)</label><div><input id="lawdShow" readonly style="background:var(--soft);font-variant-numeric:tabular-nums"></div></div>`;
}
async function loadUmd(code) {
  if (UMD[code] || (umdCache[code] && umdCache[code].length)) return;
  try {
    const j = await api('/api/umd?lawd=' + code);
    if (j.umd && j.umd.length) { umdCache[code] = j.umd; store.set('fs-umd', umdCache); if (S.meta.lawd === code) { buildFields(); fillFields(); } }
  } catch (e) { const n = $('umdNote'); if (n) n.textContent = '읍면동 목록은 서버(실거래가 API) 연결 후 채워집니다. 지금은 시군구 전체로 분석합니다.'; }
}
function rememberUmd(rows) {
  const names = [...new Set(rows.map(x => x.dong).filter(Boolean))];
  if (!names.length) return;
  umdCache[S.meta.lawd] = [...new Set([...(umdCache[S.meta.lawd] || []), ...names])]; store.set('fs-umd', umdCache);
}

// ---------- 입력칸 정의: [경로, 라벨, 단위 또는 선택지, 옵션] ----------
const sel = a => ({ sel: a });
const FIELDS = {
  'f-meta': [
    ['meta.type', '공급 유형', sel([['tong', '통합공공임대'], ['happy', '행복주택'], ['kuk', '국민임대'], ['young', '영구임대'], ['buy', '매입임대'], ['jeonse', '장기전세'], ['custom', '임대료 직접 입력']])],
    ['sale.mode', '공급 방식', sel([['rent', '임대만'], ['mix', '혼합 (임대 + 분양)'], ['sale', '분양만']])],
    ['sale.share', '분양 세대 비율 (혼합일 때)', '%'],
    ['meta.period', '운영 분석 기간', sel([['10', '10년'], ['30', '30년'], ['50', '50년']])],
    ['meta.constr', '공사 기간', '년'],
    ['meta.floor', '동 최고층수', '층'],
    ['meta.tbl', '표준건축비 고시', sel([['2023', '2023.2.1 (현행)'], ['2016', '2016.6.8 (종전)']])],
    ['meta.kind', '주택 구분', sel([['house', '주택(공동주택 등)'], ['semi', '준주택(오피스텔·기숙사 등)'], ['rural', '수도권 외 비도시 읍·면 주택']])]
  ],
  'f-sale': [
    ['sale.price', '분양가 방식', sel([['cap', '분양가상한제 산식 (택지비 + 기본형건축비 + 가산비)'], ['mkt', '주변 시세 (공급 3.3㎡당)']])],
    ['sale.basic', '기본형건축비 (지상층, 공급면적)', '천원/㎡'], ['sale.under', '지하층 건축비 (지상 단가 대비)', '%'], ['sale.addP', '건축비 가산비', '%'],
    ['sale.landAddP', '택지비 가산비', '%'], ['sale.mkt', '주변 시세 (공급 3.3㎡당)', '만원'], ['sale.apply', '분양가 적용률', '%']
  ],
  'f-sale2': [
    ['sale.pDep', '계약금', '%'], ['sale.pMid', '중도금 (공사기간 균등)', '%'], ['sale.pBal', '잔금 (입주 시)', '%'], ['sale.rate0', '초기 분양률', '%'],
    ['sale.unsoldDisc', '미분양분 할인 (입주 시 매각)', '%'], ['sale.sellP', '분양 경비 (매출 대비)', '%'], ['sale.pfRate', '부족 자금 조달 금리', '%'], ['sale.taxP', '법인세 등 (분양 이익 대비)', '%']
  ],
  'f-survey': [
    ['survey.months', '조회 기간', sel([['6', '최근 6개월'], ['12', '최근 12개월'], ['24', '최근 24개월']])],
    ['survey.band', '면적 허용 범위 (±)', '㎡'],
    ['survey.trim', '이상치 제외 (상·하위 각)', '%'],
    ['rent.rate', '시장전환율', '%'],
    ['survey.sameUmd', '같은 읍면동 사례만', 'chk'], ['survey.apt', '아파트', 'chk'], ['survey.rh', '연립·다세대', 'chk'], ['survey.offi', '오피스텔', 'chk'], ['survey.sh', '단독·다가구', 'chk']
  ],
  'f-cost': [
    ['cost.direct', '직접공사비 (실제)', '백만원'], ['cost.designP', '설계비', '%'], ['cost.superP', '감리비', '%'], ['cost.otherP', '부대비 (인입·부담금 등)', '%'],
    ['cost.contP', '예비비', '%'], ['cost.land', '택지비', '백만원'], ['cost.siteArea', '대지면적', '㎡'], ['cost.finCost', '건설 중 금융비용', '백만원']
  ],
  'f-std': [
    ['cost.struct', '구조형식 가산', sel([['0', '벽식 등 (없음)'], ['5', '라멘·무량판 (+5%)'], ['10', '철골철근콘크리트 (+10%)'], ['16', '철골조 (+16%)']])],
    ['cost.sash', '발코니 새시 일괄시공', '%'],
    ['cost.island', '도서지역', sel([['0', '해당 없음'], ['3', '도서지역 (+3%)']])],
    ['cost.stdAdd', '보증수수료·법령개정 등 가산액', '백만원']
  ],
  'f-fin': [
    ['fin.gov', '국고 재정지원', '백만원'], ['fin.loc', '지방비 보조', '백만원'], ['fin.inv', '주택도시기금 출자', '백만원'], ['fin.loan', '주택도시기금 융자', '백만원'],
    ['fin.ink', '지자체 현물출자 (토지 등)', '백만원'], ['fin.bond', '공사채 발행', '백만원'],
    ['fin.loanRate', '기금 융자 금리', '%'], ['fin.loanGrace', '기금 거치기간', '년'], ['fin.loanTerm', '기금 융자기간 (거치 포함)', '년'], ['fin.bondRate', '사채 금리', '%']
  ],
  'f-col': [
    ['corp.reg', '지역', sel([['80', '수도권 과밀억제권역 (80%)'], ['75', '광역시 (75%)'], ['70', '기타지역 (70%)']])],
    ['corp.col', '순담보가격 (대지 담보조사가격)', '백만원'],
    ['corp.ins', '화재보험 가입 약정', sel([['0', '없음'], ['5', '준공 즉시 가입 약정 (+5%p)']])],
    ['corp.pubL', '공공기관 분양토지 담보비율 (선택)', '%']
  ],
  'f-corp': [
    ['corp.founder', '설립 주체', sel([['sido', '시·도 설립 공사 (강원개발공사, 고정)']])],
    ['corp.net', '순자산 (자본총계)', '백만원'], ['corp.cap', '자본금', '백만원'], ['corp.debt', '부채총계', '백만원'], ['corp.bondBal', '기존 사채 잔액', '백만원'],
    ['corp.loss', '3년 이상 연속 당기순손실', sel([['0', '아니오'], ['1', '예']])],
    ['corp.eq', '다른 법인(리츠 등) 출자 예정액', '백만원'], ['corp.eqPrev', '기존 다른 법인 출자 잔액', '백만원'],
    ['corp.exempt', '타당성 검토 면제 사유', sel([['none', '없음'], ['inv', '설립 지자체 투자심사 거침'], ['pre', '예비타당성조사 거침·면제'], ['law', '법령상 의무 사업'], ['nat', '국무회의 확정 국가정책 사업']])]
  ],
  'f-op': [
    ['op.vac', '공가율', '%'], ['op.bad', '대손율 (임대료 대비)', '%'], ['op.mgmt', '사업자 부담 관리·위탁비', '원/세대·월'], ['op.repairP', '수선유지비 (건축비 대비, 연)', '%'],
    ['op.insP', '화재보험료 (건축비 대비, 연)', '%'], ['op.tax', '제세공과금 (연)', '백만원'], ['op.rentStep', '임대료 증액률 (회당)', '%'], ['op.rentEvery', '증액 주기', '년'],
    ['op.costG', '운영비 상승률 (연)', '%'], ['op.depYield', '보증금 운용수익률 (연)', '%'], ['op.other', '부대·복리시설 임대수입 (연)', '백만원']
  ],
  'f-eval': [
    ['eval.disc', '할인율', '%'],
    ['eval.exit', '분석 종료 시 처리', sel([['hold', '계속 보유 (장부가로 평가)'], ['sell', '매각 (감정가 추정)'], ['conv10', '분양전환 — 임대의무 10년 (감정가 이하)'], ['conv5', '분양전환 — 임대의무 5년 (별표 7 산식)']])],
    ['eval.appG', '감정가 상승률 (연)', '%'], ['eval.life', '건축물 내용연수', '년'], ['eval.convRate', '분양전환 이자율 (정기예금 평균)', '%']
  ]
};

// ---------- 넣는 법 / 근거 ----------
const HOW = {
  'meta.lawd': '사업지 시군을 고르면 실거래가 조회용 시군구 코드(법정동코드 앞 5자리)가 자동으로 정해집니다. 강원특별자치도 18개 시군만 다룹니다.',
  'meta.umd': '사업지 읍면동(법정동). 고르면 시세 조사에서 "같은 읍면동 사례만"을 켤 수 있습니다. 춘천시는 조례 별표 목록, 다른 시군은 실거래 자료에 나온 법정동 이름으로 채워집니다.',
  'meta.type': '공급할 공공임대 유형. 임대료 산식과 임대의무기간이 이 선택으로 정해집니다.',
  'meta.period': '임대 운영을 분석할 기간. 통합·국민·행복은 임대의무 30년, 영구 50년, 분양전환형은 10년.',
  'meta.constr': '착공부터 준공(입주)까지 기간. 공사비가 이 기간에 나눠 지출된다고 봅니다.',
  'meta.floor': '가장 높은 동의 최고층수. 표준건축비 단가 구간을 정합니다.',
  'meta.tbl': '입주자모집공고 시점이 2023.2.1 이후면 2023 고시.',
  'meta.kind': '건축물 용도. 기금 지원 대상(국민주택규모 85㎡, 비도시 읍·면 100㎡) 판단에 씁니다.',
  'survey.band': '타입 전용면적에서 몇 ㎡ 차이까지 비슷한 사례로 볼지. 보통 ±5㎡.',
  'survey.trim': '너무 비싸거나 싼 거래를 빼는 비율. 상·하위 각 10%면 가운데 80%만 평균합니다.',
  'rent.rate': '그 지역 실제 전월세 전환율(%). 시세 조사 탭에서 실거래가를 조회하면 같은 단지 전세·월세 거래로 전환율을 추정해 주고, "시장전환율에 적용"으로 바로 넣을 수 있습니다. 한국부동산원 통계값을 직접 넣어도 됩니다.',
  'survey.months': '고시 기준은 최근 1년. 사례가 적으면 24개월로 늘려 보세요.',
  'survey.sh': '단독·다가구는 전용면적이 아니라 건물 연면적으로 신고되어 면적 비교가 부정확합니다. 군 지역처럼 아파트 거래가 적을 때만 보조로 켜세요.',
  'survey.sameUmd': '개요 탭에서 고른 읍면동과 같은 법정동 거래만 씁니다. 사례가 너무 적으면 끄세요(고시 기준은 같거나 인접한 시·군·구).',
  'rent.depRate': '국민·영구임대 임대료 산식의 1년 만기 정기예금 이율(%).',
  'rent.kukRegion': '춘천 같은 도청소재지는 2권역(1.0), 그 밖의 시·군은 3권역(0.85).',
  'rent.kukSpecial': '입주자가 기초생활수급자이거나 주거환경개선사업지구 안 30㎡ 이하일 때만.',
  'rent.youngShare': '전체 세대 중 생계·의료급여 수급자에게 공급할 비율(%).',
  'rent.youngGrade': '사업지 급지. 춘천처럼 도청소재지·인구 30만 이상은 3급지.',
  'rent.buyPct': '매입임대 사업유형별 감정평가금액 대비 비율.',
  'cost.direct': '도급(예정)금액 기준 직접공사비 총액(금액). 기본·실시설계 공사비 내역서 합계를 넣습니다.',
  'cost.designP': '설계비 ÷ 직접공사비(%). 공공발주 건축설계 대가기준으로 산정한 금액의 비율.',
  'cost.superP': '감리비 ÷ 직접공사비(%). 건설사업관리·전기·통신·소방 감리 대가 합계 비율.',
  'cost.otherP': '전기·가스·상수도 인입비, 각종 부담금, 인허가비 등 ÷ 직접공사비(%).',
  'cost.contP': '공사비 증액에 대비한 예비비 비율(%).',
  'cost.siteArea': '사업 부지의 대지면적(㎡). 넣어 두면 아래 "실거래로 토지비 추정"과 강원 지역 비교에서 시군별 토지 실거래 단가 × 대지면적으로 토지비를 계산합니다.',
  'cost.land': '택지 공급가격 또는 감정가(금액). 지자체가 현물출자하는 토지라면 재원 탭 현물출자에도 같은 금액을 넣습니다.',
  'cost.finCost': '공사 기간 중 기금 융자·사채 이자 등(금액).',
  'cost.struct': '구조계산서의 구조형식.', 'cost.sash': '발코니 새시를 일괄 시공하면 그 비용 비율(최대 5%).',
  'cost.island': '도서개발 촉진법상 도서지역이면 선택.', 'cost.stdAdd': '보증수수료, 법령·조례 개정 증감, 음식물 처리시설, 발코니 확장비 등 별표 7 가산 금액 합계.',
  'fin.gov': '국고 보조금(금액). 그해 국토교통부 사업 지침의 호당 지원단가 × 세대수.',
  'fin.loc': '도·시군 보조금(금액). 협약서·예산서 기준.',
  'fin.inv': '주택도시기금 출자(리츠 방식일 때만). 아니면 0.',
  'fin.loan': '주택도시기금 융자(금액). 기금운용계획의 호당 융자한도 × 세대수. 아래 「2026 주택도시기금 기준」에서 타입별 한도로 계산해 넣을 수 있습니다.',
  'fin.ink': '지자체가 토지 등으로 현물출자하는 금액(금액).',
  'fin.bond': '이번 사업으로 새로 발행할 공사채(금액). 분석 기간 동안 차환하며 이자만 내다가 종료 시 상환한다고 봅니다.',
  'fin.loanRate': '그해 기금운용계획의 해당 자금 금리(%). 2026년: 통합공공임대·행복주택·국민임대 연 2.1%, 지자체(지방공사 포함)가 시행하는 통합공공임대·행복주택 연 1.0%.', 'fin.loanGrace': '이자만 내는 기간(년).', 'fin.loanTerm': '거치 포함 전체 융자기간(년). 거치 후 원금 균등 분할상환으로 계산합니다.',
  'fin.bondRate': '공사채 발행 금리(%).',
  'corp.col': '기금이 담보로 잡을 사업대지의 담보조사가격(금액, 선순위 채권이 있으면 뺀 값). 수탁은행 감정·조사 전에는 개별공시지가 × 대지면적으로 보수적으로 추정할 수 있습니다(아래 단추). 사업지 추천에서 땅을 넣으면 자동으로 채워집니다.', 'corp.reg': '강원 등 비수도권 도 지역은 기타지역(70%).',
  'corp.ins': '준공 즉시 화재보험 가입을 약정하면 담보비율 +5%p.', 'corp.pubL': '공공기관에서 분양받은 토지라 수탁은행이 별도 담보비율을 정했으면 입력. 아니면 비움.',
  'corp.founder': '강원개발공사는 강원특별자치도가 세운 시·도 설립 공사라 고정했습니다. 신규투자사업 타당성 검토 기준은 총사업비 500억원 이상입니다.', 'corp.net': '직전 사업연도 결산 자본총계(금액).', 'corp.cap': '직전 연도 결산 자본금(금액).',
  'corp.debt': '직전 연도 결산 부채총계(금액).', 'corp.bondBal': '현재 남아 있는 공사채 잔액(금액).', 'corp.loss': '최근 3개 사업연도 이상 계속 당기순손실이면 "예".',
  'corp.eq': '리츠·SPC 등 다른 법인에 새로 출자할 금액(금액).', 'corp.eqPrev': '이미 다른 법인에 출자한 잔액(금액).', 'corp.exempt': '투자심사를 이미 받았거나 법령상 의무 사업이면 고르세요.',
  'op.vac': '비어 있는 세대 비율(%). 유사 단지 평균 공가율을 넣습니다.', 'op.bad': '받지 못할 임대료 비율(%).',
  'op.mgmt': '관리비 중 임차인이 아니라 사업자가 부담하는 위탁수수료·인건비 등(원/세대·월).', 'op.repairP': '연간 수선유지비 ÷ 건축비(%). 국민임대 고시는 0.4%, 영구임대 0.5%.',
  'op.insP': '연간 화재보험료 ÷ 건축비(%).', 'op.tax': '재산세 등 연간 제세공과(금액). 지방세특례제한법 감면을 반영한 금액.',
  'op.rentStep': '한 번 올릴 때 비율(%). 법 제49조② 한도는 5%.', 'op.rentEvery': '증액 간격(년). 갱신 주기가 2년이면 2. 법상 1년 이내 재증액은 안 됩니다.',
  'op.costG': '운영비 연 상승률(%). 소비자물가 상승률 수준.', 'op.depYield': '받은 임대보증금을 예치·운용해 얻는 수익률(%).',
  'op.other': '상가·어린이집 등 부대·복리시설 연 임대수입(금액).',
  'eval.disc': '현금흐름을 현재가치로 바꾸는 할인율(%). 공사 자금조달 비용이나 투자심사 기준값을 넣습니다.',
  'eval.exit': '분석 기간이 끝날 때 자산을 어떻게 볼지. 임대의무기간 전에는 매각·분양전환이 제한됩니다(법 제50조의2).',
  'eval.appG': '종료 시 감정가를 추정할 연 상승률(%).', 'eval.life': '철근콘크리트조 40년(30~50년).', 'eval.convRate': '분양전환가격 산정용 이자율: 임대시작일과 분양전환 당시 은행 1년 정기예금 평균이자율의 산술평균.'
};
// 드롭다운 선택지 설명: [선택값, 언제 고르나]
const OPT = {
  'meta.type': [
    ['tong', '통합공공임대: 국민·영구·행복을 하나로 합친 현행 주력 유형. 임대료는 시세의 35~90%(소득구간별)이고 그중 35%를 보증금, 나머지를 월세로 환산. 임대의무 30년.'],
    ['happy', '행복주택: 청년·신혼부부·고령자 등 대상. 시세의 60~80%, 보증금 50%. 임대의무 30년.'],
    ['kuk', '국민임대: 종전 방식 사업(통합 전환 전 승인 단지 등). 보증금 = 주택가격 × 20% × 규모계수 × 지역계수. 임대의무 30년.'],
    ['young', '영구임대: 생계·의료급여 수급자 등 최저소득층. 수급자는 ㎡당 고시 단가, 일반은 주택가격 20%. 임대의무 50년.'],
    ['buy', '매입임대: 새로 짓지 않고 기존·신축 주택을 사들여 임대. 감정가 대비 비율로 임대조건 결정.'],
    ['jeonse', '장기전세: 월세 없이 전세로만 공급. 시세 80% 이하. 임대의무 20년.'],
    ['custom', '임대료 직접 입력: 협약서·지침 등으로 임대조건이 이미 정해져 있을 때.']],
  'meta.period': [
    ['10', '10년: 10년 후 분양전환하는 사업이나, 초기 10년 수지만 빠르게 볼 때.'],
    ['30', '30년: 통합·국민·행복주택의 임대의무기간. 대부분 이것.'],
    ['50', '50년: 영구임대의 임대의무기간, 또는 장기 보유를 전제로 볼 때.']],
  'meta.tbl': [
    ['2023', '2023.2.1 고시(현행): 2023년 2월 1일 이후 입주자모집공고 사업. 신규 사업은 이것.'],
    ['2016', '2016.6.8 고시(종전): 그 전에 모집공고한 사업을 재검토하거나 비교할 때.']],
  'meta.kind': [
    ['house', '주택(공동주택 등): 아파트·연립 등. 기금 지원은 국민주택규모(전용 85㎡) 이하.'],
    ['semi', '준주택: 오피스텔·기숙사 등. 주택도시기금법 제9조①1호 다목의 준주택 건설 지원 대상.'],
    ['rural', '수도권 외 비도시 읍·면 주택: 도시지역이 아닌 읍·면이면 국민주택규모가 전용 100㎡까지 인정(주택법 제2조제6호). 강원 군 지역 사업은 해당 여부 확인.']],
  'survey.months': [
    ['6', '최근 6개월: 춘천·원주 시내처럼 거래가 많고 최근 시세 변화를 반영하고 싶을 때.'],
    ['12', '최근 12개월: 행복·통합 고시 기준(최근 1년). 기본값.'],
    ['24', '최근 24개월: 군 지역처럼 거래 사례가 너무 적을 때. 시세가 과거값에 끌릴 수 있음.']],
  'cost.struct': [
    ['0', '벽식 등: 일반 아파트 벽식 구조. 가산 없음.'],
    ['5', '라멘·무량판: 기둥·보 구조나 무량판 구조면 표준건축비 +5%.'],
    ['10', '철골철근콘크리트(SRC): +10%.'],
    ['16', '철골조: +16%.']],
  'cost.island': [
    ['0', '해당 없음: 강원 내륙 사업은 모두 이것.'],
    ['3', '도서지역: 「도서개발 촉진법」상 도서지역이면 +3%.']],
  'corp.reg': [
    ['80', '수도권 과밀억제권역: 담보비율 80%.'],
    ['75', '광역시: 75%.'],
    ['70', '기타지역: 70%. 강원특별자치도 사업은 이것.']],
  'corp.ins': [
    ['0', '없음: 화재보험 가입 약정을 하지 않을 때.'],
    ['5', '준공 즉시 가입 약정: 담보비율 +5%p(기타지역 70% → 75%). 보통 약정하므로 대부분 이것.']],
  'corp.loss': [
    ['0', '아니오: 최근 결산에서 3년 연속 당기순손실이 아닐 때.'],
    ['1', '예: 3개 사업연도 이상 연속 손실이면 공사채 발행 시 행정안전부장관 승인 대상으로 판정.']],
  'corp.exempt': [
    ['none', '없음: 면제 사유가 없음. 총사업비 500억원 이상이면 전문기관 타당성 검토 대상.'],
    ['inv', '설립 지자체 투자심사 거침: 강원특별자치도 투자심사를 이미 받은 사업.'],
    ['pre', '예비타당성조사 거침·면제: 국가 예타를 거쳤거나 면제받은 사업.'],
    ['law', '법령상 의무 사업: 법령에 따라 반드시 추진해야 하는 사업.'],
    ['nat', '국무회의 확정 국가정책 사업: 국가 정책으로 확정되어 추진하는 사업.']],
  'eval.exit': [
    ['hold', '계속 보유: 임대를 계속 운영. 종료 시점 자산을 토지 + 감가상각 후 건물 장부가로 평가. 30·50년 공공임대 기본.'],
    ['sell', '매각: 종료 시 감정가로 판다고 가정. 임대의무기간이 지난 뒤에만 가능.'],
    ['conv10', '분양전환(10년 임대): 임차인에게 감정가 이하로 분양전환. 감정가로 회수한다고 봄.'],
    ['conv5', '분양전환(5년 임대): 시행규칙 별표 7 산식(건설원가와 감정가 평균, 산정가격 상한)으로 회수.']],
  'rent.kukRegion': [
    ['1.15', '1권역(1.15): 수도권 과밀억제권역, 인구 50만 이상 시. 강원에는 해당 없음.'],
    ['1', '2권역(1.0): 그 밖의 수도권·광역시·도청소재지. 강원에서는 춘천시.'],
    ['0.85', '3권역(0.85): 그 밖의 지역. 원주·강릉 등 춘천 외 강원 17개 시군.']],
  'rent.kukSpecial': [
    ['none', '해당 없음: 일반 국민임대.'],
    ['recip', '기초생활수급자: 전용 36㎡ 이하 규모계수 0.75 대신 0.5 적용.'],
    ['improve', '주거환경개선사업지구: 지구 안 전용 30㎡ 이하 규모계수 0.25.']],
  'rent.youngGrade': [
    ['112672,2244', '1급지(서울): 강원 해당 없음.'],
    ['106852,2127', '2급지(광역시·수도권): 강원 해당 없음.'],
    ['101268,2015', '3급지(인구 30만 이상·도청소재지): 강원에서는 춘천시·원주시.'],
    ['96123,1911', '4급지(그 밖의 지역): 강릉 등 나머지 강원 16개 시군.']],
  'rent.buyPct': [
    ['50', '일반·청년·신혼신생아Ⅰ: 감정가 대비 50% 수준.'],
    ['80', '신혼신생아Ⅱ·장기미임대: 80%.'],
    ['90', '전세형: 90%.'],
    ['100', '시행규칙 제31조 단서: 별도 기준으로 100%까지 정하는 경우.']]
};
const LAW = {
  'meta.type': '공공주택 특별법 시행령 제2조(유형), 제54조(임대의무기간: 영구 50, 국민·행복·통합 30, 장기전세 20년)',
  'meta.floor': '시행규칙 별표 7 제2호라목1)가): 건축비는 표준건축비가 상한, 층수는 동별 최고층 기준',
  'meta.kind': '주택법 제2조제5호·제6호, 주택도시기금법 제9조①1호',
  'rent.rate': '행복·통합 고시 제2조·제5조: 시장전환율 = 해당 지역 실제 전월세 전환율',
  'survey.months': '행복·통합 고시 제2조②: 최근 1년간 전세·월세 계약 사례',
  'rent.kukRegion': '국민임대 고시 제2호: 보증금 = 주택가격 × 20/100 × 규모계수 × 지역계수(1.15/1.0/0.85)',
  'rent.kukSpecial': '국민임대 고시 제2호나목: 36㎡ 이하 0.75(수급자 0.5), 초과 전용/36(1.3 상한), 개선지구 30㎡ 이하 0.25',
  'rent.youngShare': '영구임대 고시 제2호: 일반등 보증금 주택가격 × 20%, 임대료 = 주택가격 10% × 정기예금 + 감가상각 + 수선(5/1000) + 보험·기금이자 + 대손 1%',
  'rent.youngGrade': '2026년 영구임대 수급자 고시(제2026-180호): 주거전용 ㎡당 단가',
  'rent.buyPct': '시행규칙 제31조, 매입임대 지침 제15조(50·80·90%)',
  'cost.struct': '별표 7 제2호라목1)나): 라멘 5%, 철골철근콘크리트 10%, 철골조 16%',
  'cost.sash': '별표 7 제2호라목1)바)(1)', 'cost.island': '별표 7 제2호라목1)바)(2)', 'cost.stdAdd': '별표 7 제2호라목1)다)·마)·바)',
  'cost.land': '별표 7 제2호라목2): 공공택지 공급가격 + 선납이자 + 필요적 경비',
  'fin.gov': '공공주택 특별법 제3조의2①③', 'fin.loc': '지방공기업법 제71조의2', 'fin.inv': '주택도시기금 운용 및 관리규정 제43조~제47조',
  'fin.loan': '주택도시기금법 제9조①, 운용 및 관리규정 제24조~제28조', 'fin.ink': '지방공기업법 제53조, 지방재정법 제18조',
  'fin.bond': '지방공기업법 제68조, 시행령 제62조(순자산 4배, 행정안전부장관 승인 기준)',
  'corp.reg': '기금 운용 및 관리규정 별표 1', 'corp.eq': '지방공기업법 제54조, 시행령 제47조의2', 'corp.founder': '지방공기업법 제65조의3, 시행령 제58조의2(500억/300억)',
  'op.rentStep': '공공주택 특별법 제49조②: 5% 이내, 증액 후 1년 이내 재증액 금지',
  'op.repairP': '국민임대 고시 제3호(4/1000), 영구임대 고시 제2호(5/1000)',
  'eval.exit': '공공주택 특별법 제50조의2(매각제한), 시행규칙 별표 7(분양전환가격)',
  'eval.life': '법인세법 시행령 제26조, 시행규칙 별표 5'
};

// ---------- 값 읽기·쓰기 ----------
const getP = p => p.split('.').reduce((o, k) => o[k], S);
const isBlank = p => !!(S._blank && p in S._blank && (p === 'units' || getP(p) === S._blank[p]));
const unblank = p => { if (S._blank) delete S._blank[p]; };
const setP = (p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((o, k) => o[k], S)[last] = v; };
const idOf = p => 'k-' + p.replace(/\./g, '-');

function fieldHTML([p, label, u]) {
  const id = idOf(p);
  if (u === 'chk') return `<div class="f"><label style="display:flex;gap:8px;align-items:center;min-height:42px;color:var(--ink)"><input type="checkbox" id="${id}" data-p="${p}" style="width:20px;min-height:20px"> ${label}</label></div>`;
  let ctl;
  if (u === 'list') ctl = `<input id="${id}" data-p="${p}" list="gwList" inputmode="numeric" autocomplete="off"><datalist id="gwList">${GW.map(g => `<option value="${g[0]}">${g[1]}</option>`).join('')}</datalist>`;
  else if (u && u.sel) ctl = `<select id="${id}" data-p="${p}">${u.sel.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>`;
  else ctl = `<div class="unit"><input id="${id}" data-p="${p}" type="text" inputmode="decimal" autocomplete="off" data-num="1"${u === '백만원' ? ' data-money="1"' : ''}><span>${u === '백만원' ? U.grid : u}</span></div>${u === '백만원' ? `<small class="eok" data-eok="${p}"></small>` : ''}`;
  const q = HOW[p] || LAW[p] || OPT[p] ? `<button type="button" class="q" data-h="${p}" aria-expanded="false" aria-label="${label} 넣는 법과 근거">?</button>` : '';
  return `<div class="f"><label for="${id}">${label}</label>${q}<div>${ctl}</div></div>`;
}
function buildFields() {
  for (const box in FIELDS) $(box).innerHTML = (box === 'f-meta' ? locHTML() : '') + FIELDS[box].map(fieldHTML).join('');
}
function fillFields() {
  document.querySelectorAll('[data-p]').forEach(el => {
    if (el === document.activeElement) return;
    if (isBlank(el.dataset.p)) { if (el.type === 'checkbox') el.checked = false; else el.value = ''; return; }
    const v = getP(el.dataset.p);
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.dataset.money && v !== '' && v !== null && isFinite(v)) el.value = NUMF(+(v * GRID_IN / UNITS[U.grid]).toFixed(6));
    else if (el.dataset.num) el.value = NUMF(v);
    else el.value = v ?? '';
  });
  if (document.activeElement !== $('projName')) $('projName').value = S.meta.name;
  if ($('lawdShow')) $('lawdShow').value = isBlank('meta.lawd') ? '' : S.meta.lawd;
  eokHelpers();
}
// "?" 설명: 버튼 옆에 작은 말풍선으로 띄움 (화면 밖으로 나가지 않게 위치 조정)
let popBtn = null;
function popClose() { document.querySelectorAll('.pop').forEach(p => p.remove()); if (popBtn) popBtn.setAttribute('aria-expanded', 'false'); popBtn = null; }
function popPlace(p, b) {
  const r = b.getBoundingClientRect(), W = Math.min(340, innerWidth - 24); p.style.width = W + 'px';
  const ph = p.offsetHeight; let left = r.left + r.width / 2 - 28; left = Math.max(12, Math.min(left, innerWidth - W - 12));
  const below = r.bottom + 10 + ph < innerHeight || r.top < ph + 20;
  p.style.left = left + scrollX + 'px'; p.style.top = (below ? r.bottom + 10 : r.top - ph - 10) + scrollY + 'px';
  p.classList.toggle('up', !below); p.style.setProperty('--ax', Math.max(14, Math.min(W - 14, r.left + r.width / 2 - left)) + 'px');
}
document.addEventListener('click', e => {
  const b = e.target.closest('.q');
  if (!b) { if (popBtn && !e.target.closest('.pop')) popClose(); return; }
  e.preventDefault();
  const same = popBtn === b; popClose(); if (same) return;
  const f = b.closest('.f'), k = b.dataset.h;
  const p = document.createElement('div'); p.className = 'pop'; p.dataset.h = k; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', '설명'); p.id = 'pop-' + k.replace('.', '-');
  const cur = f ? (f.querySelector('select') || {}).value : undefined;
  const opt = OPT[k] ? `<b style="margin-top:6px">선택지</b><ul class="opts">${OPT[k].map(([v, t]) => `<li${v === cur ? ' class="on"' : ''}>${v === cur ? '✓ ' : ''}${t}</li>`).join('')}</ul>` : '';
  p.innerHTML = `<button type="button" class="pop-x" aria-label="닫기">×</button>` + (HOW[k] ? `<b>넣는 법</b>${HOW[k]}` : '') + opt + (LAW[k] ? `<b style="margin-top:6px">근거</b>${LAW[k]}` : '');
  document.body.appendChild(p); popPlace(p, b); b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-controls', p.id); popBtn = b;
  p.querySelector('.pop-x').addEventListener('click', () => { const bb = popBtn; popClose(); if (bb) bb.focus(); });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && popBtn) { const bb = popBtn; popClose(); bb.focus(); } });
addEventListener('resize', () => { const p = document.querySelector('.pop'); if (p && popBtn) popPlace(p, popBtn); });
document.addEventListener('click', e => { if (e.target.closest('.tabs button,.subtabs button')) popClose(); }, true);

// ---------- 세대 타입 표 ----------
const UCOLS = [['t', 'text'], ['e', 'number'], ['s', 'number'], ['n', 'number'], ['b', 'number']];
function unitTable() {
  $('unitTbl').tBodies[0].innerHTML = S.units.map((u, i) => `<tr>${UCOLS.map(([k, ty]) => `<td><input type="${ty}" step="any" data-u="${i}" data-c="${k}" value="${isBlank('units') && k !== 't' && u[k] === 0 ? '' : u[k]}" aria-label="${i + 1}번 타입 ${k}"></td>`).join('')}<td><button class="btn" data-del="${i}" aria-label="${i + 1}번 타입 삭제">×</button></td></tr>`).join('');
}
$('addUnit').addEventListener('click', () => { S.units.push({ t: '59형', e: 59, s: 80, n: 20, b: 35, mkt: 20000, sd: 5000, sm: 60, cd: 4000, cm: 350000, cnt: 0 }); unitTable(); update(); });
$('unitTbl').addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (!d || S.units.length < 2) return; S.units.splice(+d.dataset.del, 1); unitTable(); update(); });

// ---------- 입력 이벤트 ----------
document.addEventListener('input', onEdit); document.addEventListener('change', onEdit);
function onEdit(e) {
  const t = e.target;
  if (t.dataset.p) {
    let v = t.type === 'checkbox' ? t.checked : t.dataset.num ? String(t.value).replace(/,/g, '') : t.value;
    const cur = getP(t.dataset.p);
    if (t.type === 'number' || t.dataset.num || (typeof cur === 'number' && t.tagName === 'SELECT')) v = parseFloat(v) || 0;
    if (t.dataset.money && t.value !== '') v = v * UNITS[U.grid] / GRID_IN;
    else if (t.dataset.money) v = t.dataset.p === 'corp.pubL' ? '' : 0;
    setP(t.dataset.p, v); unblank(t.dataset.p);
    if (t.dataset.p === 'meta.lawd' && e.type === 'change') { S.meta.umd = ''; buildFields(); fillFields(); loadUmd(S.meta.lawd); }
    if (e.type === 'change' && /^(eval\.exit|meta\.type|meta\.period|fin\.)/.test(t.dataset.p)) setTimeout(() => showLaw(false), 0);
    if (t.dataset.p === 'meta.type' && e.type === 'change') { const d = FE.DUTY[v]; if (d) { S.meta.period = d >= 50 ? 50 : 30; } if (v === 'buy') S.meta.period = 10; fillFields(); }
  } else if (t.dataset.u !== undefined) {
    S.units[+t.dataset.u][t.dataset.c] = t.type === 'number' ? (parseFloat(t.value) || 0) : t.value; unblank('units');
  } else if (t.dataset.mix !== undefined) {
    S.rent[t.dataset.mix][+t.dataset.i] = numOf(t);
  } else if (t.dataset.mk !== undefined) {
    S.units[+t.dataset.mk][t.dataset.c] = numOf(t);
  } else if (t.id === 'projName') { S.meta.name = t.value; }
  else return;
  if (SV && t.dataset.p && /^(survey|rent\.rate)/.test(t.dataset.p)) processSurvey();
  update(t);
}

// ---------- 공용 그리기 ----------
function bars(el, rows, max) {
  el.innerHTML = rows.map(r => { const tot = r.p.reduce((a, p) => a + Math.max(0, p.v), 0) || 1;
    return `<div class="brow"><span>${r.l}</span><div class="track">${r.p.map(p => { const tip = `${p.n || r.l}: ${eok(p.v)}${r.p.length > 1 ? ` (${(p.v / tot * 100).toFixed(1)}%)` : ''}`; return `<i class="${p.c}" style="width:${max > 0 ? Math.max(0, p.v / max * 100) : 0}%" data-tip="${tip}" tabindex="0" aria-label="${tip}"></i>`; }).join('')}</div><span class="v">${r.v}</span></div>`; }).join('');
}
const big = items => items.map(([l, v, c]) => `<div class="${c || ''}"><small>${l}</small><b data-k="${l}">${v}</b></div>`).join('');
const chk = list => list.map(x => `<p class="warn ${x[0]}">${x[1]}${x[2] ? `<br><small>${x[2]}</small>` : ''}</p>`).join('');

// ---------- 계산·화면 갱신 ----------
let R = null;
// 공급 방식에 따라 쓰지 않는 칸은 막음 — 분양 세대 비율은 '혼합'일 때만 의미가 있음
function syncLocks() {
  const el = $('k-sale-share'); if (!el) return;
  const on = S.sale.mode === 'mix' && !isBlank('sale.mode'), f = el.closest('.f');
  el.disabled = !on;
  el.placeholder = on ? '예: 50' : S.sale.mode === 'sale' && !isBlank('sale.mode') ? '분양만: 전 세대 분양' : '혼합일 때만 입력';
  if (f) { f.style.opacity = on ? '' : '.55'; f.title = on ? '' : '공급 방식을 "혼합"으로 고르면 넣을 수 있습니다'; }
  if (!on && document.activeElement !== el) el.value = '';
  if (on && el.value === '' && !isBlank('sale.share')) el.value = NUMF(S.sale.share);   // 혼합으로 바꾸면 저장된 비율을 다시 보여 줌
}
function update(src) {
  R = FE.run(S);
  syncLocks();
  renderOv(); renderSvTable(src); renderRn(src); renderSl(); renderTc(); renderEst(); renderFd(); renderColHelp(); renderFundHelp(); renderEv(); renderStrip(); tweenNums(); eokHelpers();
  if ($('v-ev').classList.contains('imp')) renderImprove();
  store.set('fs-current', S);
}

function renderOv() {
  if (isBlank('units') || isBlank('cost.direct')) {
    $('ovBig').innerHTML = '';
    $('ovSum').innerHTML = `<p class="note" style="margin-top:0">아직 계산할 값이 없습니다. 아래 순서로 넣으면 요약이 나타납니다.</p><ol style="margin:6px 0 0;padding-left:20px;font-size:15px;line-height:1.9"><li${isBlank('meta.lawd') ? '' : ' style="color:var(--mute);text-decoration:line-through"'}>시군구·공급 유형·기간 (이 탭)</li><li${isBlank('units') ? '' : ' style="color:var(--mute);text-decoration:line-through"'}>세대 타입 (이 탭 아래 표)</li><li>시세 조사 → 임대료 (2·3번 탭)</li><li${isBlank('cost.direct') ? '' : ' style="color:var(--mute);text-decoration:line-through"'}>직접공사비·택지비 (5번 탭) — 또는 「사업지 추천」에서 땅을 골라 한 번에</li><li>재원 (6번 탭)</li></ol>`;
    return;
  }
  const { Rn, Fd, Ev } = R, C = R.Cfull || R.C, Hd = FE.headline(R), g = isBlank('meta.lawd') ? null : GW.find(x => x[0] === S.meta.lawd), Ax = R.ALL ? '합산' : '공사 관점';
  $('ovBig').innerHTML = big([['총사업비', eok(C.TC)], ['세대수', n0(C.hh) + '세대' + (R.ALL ? ` (분양 ${n0(R.SL.hh)})` : '')], [Ax + ' NPV', eok(Hd.npv), Hd.npv >= 0 ? 'pos' : 'neg'], [Ax + ' IRR', pct(Hd.irr), Hd.irr !== null && Hd.irr >= S.eval.disc / 100 ? 'pos' : 'neg']]);
  $('ovSum').innerHTML = `<table><tbody>
<tr><td>위치</td><td>강원특별자치도 ${g ? g[1] : ''} ${S.meta.umd || ''} ${S.meta.addr || ''} ${g ? `<small style="color:var(--mute)">(${S.meta.lawd})</small>` : '<span style="color:var(--mute)">시군구를 고르세요</span>'}</td></tr>
<tr><td>공급 유형</td><td>${FE.TYPE_NAME[S.meta.type]} · 임대의무 ${FE.DUTY[S.meta.type] || '해당 유형 기준'}${FE.DUTY[S.meta.type] ? '년' : ''}</td></tr>
${R.ALL ? `<tr><td>공급 방식</td><td>${SL_TXT[R.ALL.mode]} · 분양 ${n0(R.SL.hh)}세대 / 임대 ${n0(C.hh - R.SL.hh)}세대 · 분양 이익 ${eok(R.SL.profit)}</td></tr>` : ''}
<tr><td>분석 기간</td><td>공사 ${S.meta.constr}년 + 운영 ${S.meta.period}년${(FE.DUTY[S.meta.type] || 0) > S.meta.period ? ` <button type="button" class="lawflag" data-lawopen style="margin-left:6px;padding:2px 8px">⚠ 임대의무 ${FE.DUTY[S.meta.type]}년보다 짧음</button>` : ''}</td></tr>
<tr><td>주택공급면적 합계</td><td>${n0(C.area)}㎡</td></tr>
<tr><td>임대보증금 합계 / 연 임대료</td><td>${eok(Rn.depTotal)} / ${eok(Rn.annual)}</td></tr>
<tr><td>공사 자체자금 (부족분)</td><td>${eok(Fd.own)}</td></tr>
<tr><td>연평균 운영수지 (NOI)</td><td>${eok(Ev.avgNOI)}</td></tr>
<tr><td>투자금 회수</td><td>${Ev.payback ? `${Ev.payback}년차 (운영 ${Ev.payback - Ev.Cy}년차)` : '분석 기간 안에 회수 안 됨'}</td></tr></tbody></table>`;
}

// 시세 조사
function renderSvTable(src) {
  if (src && src.dataset && src.dataset.mk !== undefined) return;
  $('mktTbl').tBodies[0].innerHTML = S.units.map((u, i) => {
    const s = SV && SV.per[i];
    return `<tr><td>${u.t}<br><small style="color:var(--mute)">${u.e}㎡</small></td><td class="n">${s ? s.cnt : (u.cnt || '-')}</td><td class="n">${s ? n0(s.dep) : n0(u.sd)}만</td><td class="n">${s ? n0(s.mon) : n0(u.sm)}만</td><td><div class="unit"><input type="text" inputmode="decimal" autocomplete="off" data-num="1" data-mk="${i}" data-c="mkt" value="${NUMF(u.mkt)}" aria-label="${u.t} 전세 환산 시세"><span>만원</span></div><small class="eok">= ${eokTxt(u.mkt * 1e4)}</small>${s ? `<small style="color:var(--mute)">조회값 ${n0(s.conv)}만원</small>` : ''}</td></tr>`;
  }).join('');
}
// 실거래로 전월세전환율 추정: 같은 단지·같은 면적의 전세 중앙값과 월세 거래를 짝지어
// 전환율 = 월세 × 12 ÷ (전세보증금 − 월세보증금)
function estRate() {
  if (!SV || !SV.rows) return null;
  const med = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const g = {};
  SV.rows.forEach(x => { if (!(x.area > 0) || !(x.deposit >= 0)) return; const k = (x.name || '') + '|' + (x.dong || '') + '|' + Math.round(x.area); (g[k] = g[k] || []).push(x); });
  const rates = []; let groups = 0;
  for (const k in g) {
    const js = g[k].filter(x => !x.monthly).map(x => x.deposit), ws = g[k].filter(x => x.monthly > 0);
    if (!js.length || !ws.length) continue;
    const J = med(js); let used = 0;
    ws.forEach(w => { const gap = J - w.deposit; if (gap > 0) { const r = w.monthly * 12 / gap * 100; if (r >= 0.5 && r <= 20) { rates.push(r); used++; } } });
    if (used) groups++;
  }
  if (!rates.length) return null;
  return { rate: med(rates), n: rates.length, groups };
}
function processSurvey() {
  if (!SV) return;
  const r = S.rent.rate / 100, band = S.survey.band, trim = S.survey.trim / 100;
  SV.per = S.units.map(u => {
    const um = S.survey.sameUmd && S.meta.umd ? normU(S.meta.umd) : '';
    let a = SV.rows.filter(x => x.area > 0 && Math.abs(x.area - u.e) <= band && (!um || normU(x.dong) === um)).map(x => ({ ...x, conv: x.deposit + (r > 0 ? x.monthly * 12 / r : 0) }));
    a.sort((p, q) => p.conv - q.conv);
    const cut = Math.floor(a.length * trim); if (a.length - 2 * cut >= 3) a = a.slice(cut, a.length - cut);
    const avg = k => a.length ? a.reduce((s, x) => s + x[k], 0) / a.length : 0;
    return { cnt: a.length, conv: avg('conv'), dep: avg('deposit'), mon: avg('monthly'), list: a };
  });
  drawSurvey(); renderSvTable();
  const by = {};
  SV.per.flatMap(p => p.list).forEach(x => { const k = x.type + ' · ' + (x.name || x.dong); (by[k] = by[k] || []).push(x.conv); });
  const top = Object.entries(by).sort((a, b) => b[1].length - a[1].length).slice(0, 8);
  $('svList').innerHTML = top.length ? `<h2 style="margin-top:14px">사례가 많은 단지</h2><table><tbody>${top.map(([k, v]) => `<tr><td>${k}</td><td class="n">${v.length}건</td><td class="n">${n0(v.reduce((a, b) => a + b, 0) / v.length)}만원</td></tr>`).join('')}</tbody></table>` : '<p class="warn">면적 범위 안 사례가 없습니다. 범위나 기간을 늘려 보세요.</p>';
  const er = estRate(); SV.est = er;
  $('svList').insertAdjacentHTML('beforeend', er
    ? `<h2 style="margin-top:14px">실거래 기반 전월세전환율</h2><p>추정 <b>${er.rate.toFixed(2)}%</b> <small style="color:var(--mute)">(같은 단지·같은 면적 전세–월세 ${er.n}쌍, ${er.groups}개 단지 묶음의 중앙값)</small> · 현재 입력 ${S.rent.rate}%</p><div class="row"><button class="btn" id="btnRate">시장전환율에 적용</button></div><p class="note">전환율 = 월세 × 12 ÷ (같은 단지 전세 중앙값 − 그 월세의 보증금). 0.5~20% 밖 값은 뺐습니다.</p>`
    : `<p class="note" style="margin-top:14px">같은 단지·면적의 전세와 월세 거래가 짝지어지지 않아 전환율을 추정하지 못했습니다. 조회 기간을 늘리거나 한국부동산원 통계값을 넣으세요.</p>`);
}
document.addEventListener('click', e => {
  if (e.target.id !== 'btnRate' || !SV || !SV.est) return;
  S.rent.rate = +SV.est.rate.toFixed(2); fillFields(); processSurvey(); update();
});
const svFig = $('svFig');
function drawSurvey() {
  if (!SV) { svFig.innerHTML = '<p class="note">조회하면 사례가 여기에 점으로 찍힙니다.</p>'; return; }
  const W = svFig.clientWidth || 600, H = svFig.clientHeight || 300, L = 54, B = 28, T = 10, Rr = 10;
  const pts = SV.rows.filter(x => x.area > 0).map(x => ({ x: x.area, y: x.deposit + (S.rent.rate > 0 ? x.monthly * 12 / (S.rent.rate / 100) : 0), t: x.type }));
  if (!pts.length) { svFig.innerHTML = '<p class="note">조회 결과가 없습니다.</p>'; return; }
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y).sort((a, b) => a - b);
  const xmax = Math.min(120, Math.max(...xs, ...S.units.map(u => u.e)) + 5), ymax = ys[Math.floor(ys.length * 0.98)] * 1.1 || 1;
  const X = v => L + (v / xmax) * (W - L - Rr), Y = v => H - B - Math.min(1, v / ymax) * (H - B - T);
  const col = { '아파트': 'var(--sky)', '연립다세대': '#f0a020', '오피스텔': 'var(--mag)', '단독다가구': 'var(--ok)' };
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = ymax * i / 4; g += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${n0(v / 10000)}억</text>`; }
  for (let v = 0; v <= xmax; v += W < 520 ? 40 : 20) g += `<text x="${X(v)}" y="${H - 8}" text-anchor="middle">${v}</text>`;
  S.units.forEach(u => { g += `<rect x="${X(u.e - S.survey.band)}" y="${T}" width="${X(u.e + S.survey.band) - X(u.e - S.survey.band)}" height="${H - B - T}" fill="var(--soft)" opacity=".7"/>`; });
  pts.forEach(p => { g += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="2.6" fill="${col[p.t] || 'var(--mute)'}" opacity=".75"/>`; });
  S.units.forEach((u, i) => { const s = SV.per && SV.per[i]; if (s && s.cnt) g += `<line x1="${X(u.e - S.survey.band)}" x2="${X(u.e + S.survey.band)}" y1="${Y(s.conv)}" y2="${Y(s.conv)}" stroke="var(--ink)" stroke-width="2.5"/><text x="${X(u.e)}" y="${Y(s.conv) - 7}" text-anchor="middle">${u.t}</text>`; });
  svFig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="면적별 전세 환산 금액 분포">${g}</svg>`;
}
new ResizeObserver(() => { drawSurvey(); drawEv(); }).observe(document.body);

const pass = () => store.get('fs-pass', '');
async function api(path, opt = {}) {
  const r = await fetch(path, { ...opt, headers: { 'Content-Type': 'application/json', 'x-passcode': pass(), ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || ('서버 오류 ' + r.status)), { status: r.status });
  return j;
}
$('btnFetch').addEventListener('click', async () => {
  const types = ['apt', 'rh', 'offi', 'sh'].filter(t => S.survey[t]).join(',');
  if (!types) { $('svMsg').textContent = '조회할 주택유형을 하나 이상 체크하세요.'; return; }
  if (isBlank('meta.lawd')) { $('svMsg').textContent = '사업 개요 탭에서 시군구를 먼저 고르세요.'; return; }
  if (!/^\d{5}$/.test(S.meta.lawd)) { $('svMsg').textContent = '개요 탭에서 시군구 코드(숫자 5자리)를 먼저 넣으세요.'; return; }
  $('svMsg').textContent = '국토교통부 실거래가를 조회하는 중입니다… (월·유형별로 나눠 불러 10~30초 걸릴 수 있습니다)';
  try {
    const j = await api(`/api/rent?lawd=${S.meta.lawd}&months=${S.survey.months}&types=${types}`);
    SV = { rows: j.rows }; rememberUmd(j.rows);
    $('svMsg').textContent = `${j.months[j.months.length - 1]}~${j.months[0]} 계약 ${n0(j.count)}건을 받았습니다.` + (j.errors.length ? ` 일부 실패: ${j.errors.slice(0, 2).join(' / ')}` : '') + ' 결과가 맞으면 "임대시세로 적용"을 누르세요.';
    processSurvey();
  } catch (e) {
    $('svMsg').textContent = e.status === 401 ? '접근코드가 필요합니다. 위쪽 "접근코드"를 눌러 넣어 주세요.'
      : !hasServer || !e.status ? '실거래가 자동 조회는 정식 사이트(배포 후)에서만 됩니다. 지금은 “타입별 임대시세” 표에 주변 시세를 직접 넣어 주세요.'
      : e.status === 501 ? '서버에 국토교통부 API 키(DATA_GO_KR_KEY)가 아직 설정되지 않았습니다. Vercel 환경변수에 넣은 뒤 다시 배포하세요.'
      : `조회하지 못했습니다 (${e.message || '원인 미상'}). 오른쪽 표에 시세를 직접 넣어도 됩니다.`;
  }
});
$('btnApply').addEventListener('click', () => {
  if (!SV || !SV.per) { $('svMsg').textContent = '먼저 실거래가를 조회하세요.'; return; }
  SV.per.forEach((p, i) => { if (p.cnt) { const u = S.units[i]; u.mkt = Math.round(p.conv); u.sd = Math.round(p.dep); u.sm = Math.round(p.mon); u.cnt = p.cnt; } });
  $('svMsg').textContent = '조회 결과를 타입별 임대시세로 적용했습니다. 사례가 0건인 타입은 기존 값을 유지했습니다.';
  update();
});

// 임대수입
function renderRn(src) {
  const t = S.meta.type, Rr = S.rent;
  $('rnTitle').textContent = FE.TYPE_NAME[t] + ' 임대료 산정 조건';
  if (!(src && src.closest && (src.closest('#f-rent') || src.closest('#mixBox')))) {
    const F = [['rent.rate', '시장전환율', '%']];
    if (t === 'kuk' || t === 'young') F.push(['rent.depRate', '1년 만기 정기예금 이율', '%']);
    if (t === 'kuk') F.push(['rent.kukRegion', '지역계수 (권역)', sel([['1.15', '1권역 — 과밀억제권역·인구 50만 이상 (1.15)'], ['1', '2권역 — 그 밖의 수도권·광역시·도청소재지 (1.0)'], ['0.85', '3권역 — 기타 (0.85)']])], ['rent.kukSpecial', '규모계수 특례', sel([['none', '해당 없음'], ['recip', '기초생활수급자 (36㎡ 이하 0.5)'], ['improve', '주거환경개선사업지구 30㎡ 이하 (0.25)']])]);
    if (t === 'young') F.push(['rent.youngShare', '수급자 공급 비율', '%'], ['rent.youngGrade', '수급자 급지 (2026년 고시)', sel([['112672,2244', '1급지 — 서울'], ['106852,2127', '2급지 — 광역시·수도권'], ['101268,2015', '3급지 — 인구 30만 이상·도청소재지'], ['96123,1911', '4급지 — 그 밖의 지역']])]);
    if (t === 'buy') F.push(['rent.buyPct', '매입임대 사업유형', sel([['50', '일반·청년·신혼신생아Ⅰ (50%)'], ['80', '신혼신생아Ⅱ·장기미임대 (80%)'], ['90', '전세형 (90%)'], ['100', '시행규칙 제31조 단서 (100%)']])]);
    $('f-rent').innerHTML = F.map(fieldHTML).join('');
    let mix = '';
    if (t === 'tong' || t === 'happy') {
      const G = t === 'tong' ? FE.TONG : FE.HAPPY;
      mix = `<h2 style="margin-top:14px">${t === 'tong' ? '입주자 소득구간 구성' : '공급대상 구성'} (%)</h2><table class="tbl"><thead><tr><th>${t === 'tong' ? '소득구간' : '공급대상'}</th><th class="n">계수</th><th>비율</th></tr></thead><tbody>${G.map((g, i) => `<tr><td>${g[0]}</td><td class="n">${g[1].toFixed(2)}</td><td><div class="unit"><input type="number" step="any" data-mix="${t}" data-i="${i}" value="${Rr[t][i]}" aria-label="${g[0]} 비율"><span>%</span></div></td></tr>`).join('')}</tbody></table><p class="note">예상 입주자 구성 비율을 넣으면 가중평균 계수로 계산합니다. ${t === 'tong' ? '통합공공임대 고시 제3조·제4조·제5조: 보증금 = 시세 × 계수 × 35%, 임대료 = 시세 × 계수 × 65% × 시장전환율.' : '행복주택 고시 제3조·제4조·제5조: 보증금 = 시세 × 계수 × 50%, 임대료 = 보증금 × 시장전환율.'}</p>`;
    }
    if (t === 'custom') mix = `<h2 style="margin-top:14px">타입별 임대조건 직접 입력</h2><table class="tbl"><thead><tr><th>타입</th><th>보증금 (만원)</th><th>월임대료 (원)</th></tr></thead><tbody>${S.units.map((u, i) => `<tr><td>${u.t}</td><td><input type="text" inputmode="decimal" autocomplete="off" data-num="1" data-mk="${i}" data-c="cd" value="${NUMF(u.cd)}" aria-label="${u.t} 보증금"></td><td><input type="text" inputmode="decimal" autocomplete="off" data-num="1" data-mk="${i}" data-c="cm" value="${NUMF(u.cm)}" aria-label="${u.t} 월임대료"></td></tr>`).join('')}</tbody></table>`;
    $('mixBox').innerHTML = mix;
    fillFields();
  }
  const Rn = R.Rn;
  $('rnBig').innerHTML = big([['임대보증금 합계', eok(Rn.depTotal)], ['연 임대료 합계', eok(Rn.annual)], ['세대당 평균 월임대료', won(Rn.annual / 12 / Math.max(1, R.C.hh))]]);
  $('rnTbl').innerHTML = `<thead><tr><th>타입</th><th class="n">세대</th><th class="n">임대시세</th><th class="n">보증금</th><th class="n">월임대료</th><th>비고</th></tr></thead><tbody>${Rn.rows.map((x, i) => `<tr><td>${x.t}</td><td class="n">${x.n}</td><td class="n">${n0(S.units[i].mkt)}만</td><td class="n">${won(x.dep)}</td><td class="n">${won(x.mon)}</td><td>${x.note}</td></tr>`).join('')}</tbody>`;
  $('rnNote').textContent = { tong: '통합공공임대 고시 원문 기준. 표준임대료 식이 연액이라 12로 나눴습니다.', happy: '행복주택 고시 원문 기준.', kuk: '국민임대 고시 원문 기준. 주택가격·건축비·기금은 총사업비·재원 탭 값을 공급면적 비율로 나눠 씁니다.', young: '영구임대 고시와 2026년 수급자 고시 원문 기준. 일반등은 주택가격으로 산정합니다.', buy: '매입임대 지침 제15조. 시세 조사의 평균 보증금·월세를 감정평가 시중 임대료로 봅니다.', jeonse: '시행규칙 제30조: 인근 2~3개 단지 전세 평균의 80%. 전세 환산 시세를 평균 전세금으로 봅니다.', custom: '타입별로 직접 넣은 임대조건입니다.' }[t];
}

// 총사업비
function renderTc() {
  const C = R.Cfull || R.C;
  $('tcBig').innerHTML = big([['총사업비', eok(C.TC)], ['세대당 사업비', eok(C.TC / Math.max(1, C.hh))], ['표준건축비 상한', eok(C.stdCap)], ['실제 건축비 / 상한', pct(C.bldReal / C.stdCap, 0), C.bldReal > C.stdCap ? 'neg' : 'pos']]);
  const parts = [['직접공사비', C.direct, 'c2'], ['설계·감리', C.design + C.sup, 'c4'], ['부대비·예비비', C.other + C.cont, 'c6'], ['택지비', C.land, 'c1'], ['금융비용', C.fin, 'c3']];
  bars($('tcBars'), [{ l: '총사업비', v: eok(C.TC), p: parts.map(p => ({ c: p[2], v: p[1], n: p[0] })) }, { l: '표준건축비 상한', v: eok(C.stdCap), p: [{ c: 'c5', v: C.stdCap }] }, { l: '인정 건축비', v: eok(C.bldAllowed), p: [{ c: 'c5', v: C.bldAllowed }] }], Math.max(C.TC, C.stdCap));
  const row = (a, b, c = '') => `<tr><td>${a}</td><td class="n">${b}</td><td class="n" style="color:var(--mute)">${c}</td></tr>`;
  $('tcTbl').innerHTML = `<thead><tr><th>항목</th><th class="n">${U.grid}</th><th class="n">비고</th></tr></thead><tbody>
${row('직접공사비', mil(C.direct))}${row('설계비', mil(C.design), S.cost.designP + '%')}${row('감리비', mil(C.sup), S.cost.superP + '%')}${row('부대비', mil(C.other), S.cost.otherP + '%')}${row('예비비', mil(C.cont), S.cost.contP + '%')}
${row('<b>실제 건축비</b>', '<b>' + mil(C.bldReal) + '</b>')}${row('택지비', mil(C.land))}${row('건설 중 금융비용', mil(C.fin))}${row('<b>총사업비</b>', '<b>' + mil(C.TC) + '</b>', '세대당 ' + mil(C.TC / Math.max(1, C.hh)))}
${row('표준건축비 (지상, 단가 × 공급면적)', mil(C.std), S.units.map((u, i) => u.t + ' ' + n0(C.per[i] / 1000) + '천원/㎡').join(', '))}${row('지하층 (단가 × 63%)', mil(C.base))}${row('구조·새시·도서·기타 가산', mil(C.stdAdd))}
${row('<b>표준건축비 상한</b>', '<b>' + mil(C.stdCap) + '</b>', '별표 7 제2호라목1)')}${row('인정 건축비 (실제와 상한 중 작은 값)', mil(C.bldAllowed))}${row('최초 주택가격 (인정 건축비 + 택지비)', mil(C.house), '별표 7 제2호가목1)')}
${row('최초 임대보증금 합계 상한 (주택가격 − 기금 융자)', mil(C.house - S.fin.loan * M), '시행령 제44조③')}</tbody>`;
}

// 재원
function renderFd() {
  const { C, Rn, Fd } = R, F = S.fin, K = S.corp;
  $('fdBig').innerHTML = big([['공공 지원 (재정·기금)', eok(Fd.gov + Fd.loc + Fd.inv + Fd.loan)], ['공사 부담 (자체+사채)', eok(Fd.own + Fd.bond), Fd.own < 0 ? 'neg' : ''], ['공사 자체자금', eok(Fd.own), Fd.own < 0 ? 'neg' : '']]);
  const parts = [['국고', Fd.gov, 'c2'], ['지방비', Fd.loc, 'c2'], ['기금 출자', Fd.inv, 'c4'], ['기금 융자', Fd.loan, 'c4'], ['임대보증금', Fd.dep, 'c3'], ['현물출자', Fd.ink, 'c1'], ['사채', Fd.bond, 'c6'], ['자체자금', Math.max(0, Fd.own), 'c5']];
  bars($('fdBars'), [{ l: '총사업비', v: eok(C.TC), p: [{ c: 'c1', v: C.TC }] }, { l: '재원', v: eok(C.TC), p: parts.map(p => ({ c: p[2], v: p[1], n: p[0] })) }], C.TC);
  $('fdLegend').innerHTML = parts.filter(p => p[1] > 0).map(p => `<span><i class="${p[2]}"></i>${p[0]} ${pct(p[1] / C.TC, 0)}</span>`).join('');
  const L = [], ok = (a, b) => L.push(['ok', a, b]), ng = (a, b) => L.push(['', a, b]), info = (a, b) => L.push(['info', a, b]);
  if (Fd.own < 0) ng(`재원 합계가 총사업비보다 ${eok(-Fd.own)} 많습니다. 사채나 보조금을 줄이세요.`, '');
  const maxE = Math.max(...S.units.map(u => u.e)), semi = S.meta.kind === 'semi', lim = S.meta.kind === 'rural' ? 100 : 85;
  if (Fd.inv + Fd.loan > 0) {
    if (semi) ok('준주택 건설은 기금 주택계정 출자·융자 대상입니다.', '주택도시기금법 제9조①1호다목');
    else if (maxE <= lim) ok(`최대 전용 ${maxE}㎡ — 국민주택규모(${lim}㎡ 이하)라 기금 출자·융자 대상입니다.`, '주택도시기금법 제9조①1호가목, 주택법 제2조제5호·제6호');
    else ng(`전용 ${maxE}㎡ 타입이 국민주택규모(${lim}㎡)를 넘습니다. 해당 타입은 국민주택 건설자금 대상이 아닙니다.`, '주택도시기금법 제9조①1호가목');
  }
  if (Fd.loan > 0) {
    const pub = parseFloat(K.pubL), r = Math.min(100, (isFinite(pub) ? pub : +K.reg) + +K.ins), cap = K.col * M * r / 100;
    (Fd.loan <= cap ? ok : ng)(`기금 융자 ${eok(Fd.loan)} / 대지 담보한도 ${eok(cap)} (순담보가격 × ${r}%)${Fd.loan > cap ? ' — 차액은 HUG·주택금융신용보증기금 보증서 등 다른 담보 필요' : ''}`, '기금 운용 및 관리규정 제24조·제27조, 별표 1');
  }
  const depCap = C.house - Fd.loan;
  (Rn.depTotal <= depCap ? ok : ng)(`임대보증금 합계 ${eok(Rn.depTotal)} / 상한 ${eok(depCap)} (주택가격 − 기금 융자)`, '공공주택 특별법 시행령 제44조③ (상호전환 시 최초 보증금 상한)');
  if (Fd.ink > 0) ok(`지자체 현물출자 ${eok(Fd.ink)} — 법령 근거가 있을 때만 출자할 수 있고 미리 지방의회 의결을 받아야 합니다.`, '지방공기업법 제53조①, 지방재정법 제18조');
  if (Fd.loc > 0) ok(`지방비 보조 ${eok(Fd.loc)} — 보조금·장기대부 가능. 예산 편성 전 투자심사 대상인지 확인.`, '지방공기업법 제71조의2, 지방재정법 제37조');
  if (Fd.bond > 0) {
    const lim2 = K.net * M * 4, after = (K.bondBal + F.bond) * M;
    (after <= lim2 ? ok : ng)(`사채 잔액(발행 후) ${eok(after)} / 한도 ${eok(lim2)} (주택사업 공사: 순자산 × 4배)`, '지방공기업법 제68조①, 시행령 제62조②1호');
    const dr = K.net > 0 ? (K.debt + F.bond) / K.net : Infinity, why = [];
    if (dr >= 2) why.push(`발행 예정액 포함 부채비율 ${pct(dr, 0)}`); if (K.loss === '1') why.push('3년 이상 연속 당기순손실'); if (F.bond * M >= 300e8) why.push('발행 예정액 300억 원 이상');
    if (why.length) ng('지자체장 승인 전에 행정안전부장관 승인이 필요합니다: ' + why.join(', ') + '.', '지방공기업법 제68조③, 시행령 제62조④');
    else ok(`지자체장 승인으로 발행 가능 (발행 예정액 포함 부채비율 ${pct(dr, 0)}).`, '지방공기업법 제68조①, 시행령 제62조④');
  }
  if (K.eq > 0) {
    const dr0 = K.net > 0 ? K.debt / K.net : Infinity, rr = dr0 < 1 ? 0.5 : dr0 < 2 ? 0.25 : 0.1, lim3 = K.cap * M * rr;
    ((K.eq + K.eqPrev) * M <= lim3 ? ok : ng)(`다른 법인 출자 합계 ${eok((K.eq + K.eqPrev) * M)} / 한도 ${eok(lim3)} (부채비율 ${pct(dr0, 0)} → 자본금의 ${rr * 100}%)`, '지방공기업법 제54조④, 시행령 제47조의2⑥');
    if (K.eq * M <= 1e8) ok('출자액 1억 원 이하 — 출자 타당성 검토 제외(지자체장·의회 보고).', '지방공기업법 제54조③, 시행령 제47조의2④');
    else ng('지자체장 승인, 전문기관 출자 타당성 사전검토, 의회 의결이 필요합니다(투자심사 등을 거친 사업은 제외).', '지방공기업법 제54조①~③, 시행령 제47조의2①');
  }
  const th = 500e8; // 시·도 설립 공사(강원개발공사) 고정
  if (C.TC >= th) { if (K.exempt === 'none') ng(`총사업비 ${eok(C.TC)} — ${th / 1e8}억 원 이상이라 신규 투자사업 타당성 검토 후 지자체장 보고·의회 의결이 필요합니다.`, '지방공기업법 제65조의3, 시행령 제58조의2'); else ok('타당성 검토 면제 사유가 있습니다. 제외 대상 확인요구서를 지자체장에게 내고 의회에 보고하세요.', '지방공기업법 제65조의3②, 시행령 제58조의2④'); }
  else ok(`총사업비 ${eok(C.TC)} — ${th / 1e8}억 원 미만이라 신규 투자사업 타당성 검토 대상이 아닙니다.`, '지방공기업법 시행령 제58조의2①');
  if ((Fd.loc + Fd.ink) > 0 && C.TC >= 500e8) info('지자체 부담이 있는 총사업비 500억 원 이상 신규사업은 투자심사 전 전문기관 타당성조사 대상입니다.', '지방재정법 제37조의2');
  $('fdChk').innerHTML = chk(L);
}

// 수익성
function renderEv() {
  const { Ev, C } = R, d = S.eval.disc / 100;
  $('evTitle').textContent = `수익성 — 공사 ${Ev.Cy}년 + 운영 ${Ev.N}년`;
  $('evBig').innerHTML = big([
    ['공사 관점 NPV', eok(Ev.npvEq), Ev.npvEq >= 0 ? 'pos' : 'neg'], ['공사 관점 IRR', pct(Ev.irrEq), Ev.irrEq !== null && Ev.irrEq >= d ? 'pos' : 'neg'],
    ['투자금 회수', Ev.payback ? `운영 ${Ev.payback - Ev.Cy}년차` : '기간 내 미회수', Ev.payback ? 'pos' : 'neg'],
    ['사업 전체 NPV', eok(Ev.npvProj), Ev.npvProj >= 0 ? 'pos' : 'neg'], ['사업 전체 IRR', pct(Ev.irrProj)], ['최저 DSCR', Ev.minDSCR === null ? '부채상환 없음' : Ev.minDSCR.toFixed(2) + '배', Ev.minDSCR !== null && Ev.minDSCR < 1 ? 'neg' : 'pos']
  ]);
  const L = [], duty = FE.DUTY[S.meta.type];
  L.push(['info', `공사 관점: 공사가 낸 돈(공사기간 지출 − 보조금·기금·현물·사채) 대비 운영수지·보증금·부채상환·종료가치. 국고·지방비·기금 출자는 상환 의무가 없는 외부 재원으로 봅니다. 사업 전체 관점: 총사업비 전체 대비 운영수지와 종료가치(보조금 포함 사업 자체의 수익성).`, '']);
  if (S.eval.exit !== 'hold' && duty && Ev.N < duty) L.push(['', `${FE.TYPE_NAME[S.meta.type]}은 임대의무기간 ${duty}년 안에는 매각·분양전환이 제한됩니다. 분석 기간 ${Ev.N}년에서 ${S.eval.exit === 'sell' ? '매각' : '분양전환'} 가정은 법적으로 맞지 않습니다.`, '공공주택 특별법 제50조의2, 시행령 제54조']);
  if (S.eval.exit.startsWith('conv') && ['tong', 'happy', 'kuk', 'young', 'jeonse'].includes(S.meta.type)) L.push(['', `${FE.TYPE_NAME[S.meta.type]}은 분양전환공공임대 유형이 아닙니다. 분양전환 시나리오는 분양전환형 공공임대·매입임대에 쓰세요.`, '시행령 제2조, 제54조']);
  if (S.op.rentStep > 5) L.push(['', '임대료 증액률이 5%를 넘습니다(법 제49조② 한도).', '공공주택 특별법 제49조②']);
  if (S.op.rentEvery < 1) L.push(['', '증액 후 1년 이내 재증액은 할 수 없습니다.', '공공주택 특별법 제49조②']);
  if (Ev.minDSCR !== null && Ev.minDSCR < 1) L.push(['', `운영수지로 원리금을 다 갚지 못하는 해가 있습니다(최저 DSCR ${Ev.minDSCR.toFixed(2)}). 보증금 운용·재정지원 확대나 상환 조건 조정이 필요합니다.`, '']);
  L.push(['info', `종료 시 처리: ${Ev.exitNote} — 자산가치 ${eok(Ev.value)}에서 보증금 반환 ${eok(Ev.rows[Ev.rows.length - 1].depEnd)}, 기금 잔액 ${eok(Ev.rows[Ev.rows.length - 1].loanBal)}, 사채 ${eok(R.Fd.bond)}를 뺍니다.`, '']);
  if (R.ALL) { L.unshift(['info', `${SL_TXT[R.ALL.mode]}: 위 지표와 그래프는 <b>임대분</b>(공급면적 ${pct(1 - R.SL.fS)})만 계산한 값입니다. 분양을 더한 합산은 NPV ${eok(R.ALL.npv)} · IRR ${pct(R.ALL.irr)} (임대 ${eok(R.ALL.rentNpv)} + 분양 ${eok(R.ALL.saleNpv)}). 민감도는 합산 기준입니다.`, '']); $('evTitle').textContent += ' · 임대분'; }
  $('evChk').innerHTML = chk(L);
  drawEv(); renderSens(); renderCF();
}
const evFig = $('evFig');
function drawEv() {
  if (!R) return;
  const Ev = R.Ev, W = evFig.clientWidth || 600, H = evFig.clientHeight || 300, Lm = 62, B = 26, T = 12, Rm = 12;
  let cp = 0; const cumP = Ev.proj.map(v => cp += v), cumE = Ev.cum;
  const all = cumP.concat(cumE), mn = Math.min(0, ...all), mx = Math.max(0, ...all);
  const X = t => Lm + t / Ev.T * (W - Lm - Rm), Y = v => T + (mx - v) / ((mx - mn) || 1) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = mn + (mx - mn) * i / 4; g += `<line x1="${Lm}" x2="${W - Rm}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${Lm - 6}" y="${Y(v) + 4}" text-anchor="end">${n0(v / 1e8)}억</text>`; }
  g += `<line x1="${Lm}" x2="${W - Rm}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink)" stroke-width="1.2"/>`;
  g += `<rect x="${X(0)}" y="${T}" width="${X(Ev.Cy) - X(0)}" height="${H - T - B}" fill="var(--soft)" opacity=".8"/><text x="${(X(0) + X(Ev.Cy)) / 2}" y="${H - B - 6}" text-anchor="middle">공사</text>`;
  const step = W < 520 ? 10 : 5;
  for (let t = 0; t <= Ev.T; t += step) g += `<text x="${X(t)}" y="${H - 7}" text-anchor="middle">${t}년</text>`;
  const path = (arr, c) => `<polyline pathLength="1" fill="none" stroke="${c}" stroke-width="2.6" points="${arr.map((v, t) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>`;
  const area = `${X(0)},${Y(0)} ` + cumE.map((v, t) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(' ') + ` ${X(cumE.length - 1)},${Y(0)}`;
  g += `<defs><clipPath id="cpUp"><rect x="0" y="0" width="${W}" height="${Y(0)}"/></clipPath><clipPath id="cpDn"><rect x="0" y="${Y(0)}" width="${W}" height="${H}"/></clipPath></defs>`
    + `<g class="shade"><polygon class="gain" clip-path="url(#cpUp)" points="${area}"/><polygon class="loss" clip-path="url(#cpDn)" points="${area}"/></g>`;
  g += path(cumP, 'var(--sky)') + path(cumE, 'var(--mag)');
  if (Ev.payback) {
    const px = X(Ev.payback), py = Y(cumE[Ev.payback]), lab = `운영 ${Ev.payback - Ev.Cy}년차 회수`, right = px > W - 120;
    g += `<g class="pb"><line class="pbline" x1="${px}" x2="${px}" y1="${T}" y2="${H - B}"/><circle cx="${px}" cy="${py}" r="5.5" fill="var(--mag)" stroke="var(--panel)" stroke-width="2"/><text x="${px + (right ? -8 : 8)}" y="${T + 14}" text-anchor="${right ? 'end' : 'start'}" style="fill:var(--ink);font-weight:600">${lab}</text></g>`;
  } else g += `<text x="${W - Rm}" y="${T + 14}" text-anchor="end" style="fill:var(--mag);font-weight:600">분석 기간 안에 회수 안 됨</text>`;
  const bw = (W - Lm - Rm) / Math.max(1, Ev.T);
  for (let t = 0; t <= Ev.T; t++) g += `<rect class="hov" x="${(X(t) - bw / 2).toFixed(1)}" y="${T}" width="${bw.toFixed(1)}" height="${H - T - B}" data-tip="${t === 0 ? '착공 전' : t <= Ev.Cy ? `공사 ${t}년차` : `운영 ${t - Ev.Cy}년차`} 누적 현금흐름&#10;공사 관점: ${eok(cumE[t] || 0)}&#10;사업 전체: ${eok(cumP[t] || 0)}"/>`;
  evFig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="누적 현금흐름">${g}</svg>`;
}
function renderSens() {
  const s = FE.sensitivity(S), base = s.base.npvEq;
  const span = Math.max(1, ...s.rows.map(r => Math.max(Math.abs(r.low - base), Math.abs(r.high - base))));
  $('sens').innerHTML = `<p class="note" style="margin-top:0">기준 NPV ${eok(base)} · IRR ${pct(s.base.irrEq)}</p>` + s.rows.map(r => {
    const lo = Math.min(r.low, r.high) - base, hi = Math.max(r.low, r.high) - base;
    return `<div class="brow sens"><span>${r.name}</span><div style="position:relative;height:24px;background:var(--soft);border-radius:6px"><i style="position:absolute;top:0;bottom:0;left:50%;width:1px;background:var(--ink)"></i><i class="c3" style="position:absolute;top:3px;bottom:3px;right:50%;width:${Math.abs(Math.min(0, lo)) / span * 50}%"></i><i class="c5" style="position:absolute;top:3px;bottom:3px;left:50%;width:${Math.max(0, hi) / span * 50}%"></i></div><span class="v">${eok(r.low)} ~ ${eok(r.high)}</span></div>`;
  }).join('');
}
let CSV = '';
function renderCF() {
  const Ev = R.Ev, op = Ev.rows.filter(r => r.phase === '운영');
  const show = op.filter((r, i) => Ev.N <= 30 || i < 10 || (r.k % 5 === 0) || i === op.length - 1);
  const head = ['구분', '연차', '임대료', '보증금 운용', '기타', '수입 계', '관리·위탁', '수선유지', '특별수선충당', '보험·제세', '대손', '운영비 계', '운영수지(NOI)', '기금 이자', '기금 원금', '사채 이자', '보증금 증감', '공사 현금흐름', '회계 손익', '누적(공사)'];
  const f = v => mil(v);
  const line = r => r.phase === '공사' ? ['공사', r.t + '년', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', f(r.eq), '', f(Ev.cum[r.t])] :
    r.phase === '종료' ? ['종료', r.t + '년', '자산가치 ' + f(r.value), '', '', '', '', '', '', '', '', '', '', '', '기금 잔액 ' + f(r.loanBal), '사채 ' + f(r.bondBal), '보증금 반환 ' + f(r.depEnd), f(r.eq), '', f(Ev.cum[Ev.T])] :
      ['운영', r.k + '년차', f(r.rentInc), f(r.depInc), f(r.other), f(r.income), f(r.mgmt), f(r.repair), f(r.special), f(r.ins + r.tax), f(r.bad), f(r.opex), f(r.NOI), f(r.lInt), f(r.lPrin), f(r.bInt), f(r.dDep), f(r.eq), f(r.pl), f(Ev.cum[r.t])];
  const all = Ev.rows.filter(r => r.phase !== '운영').slice(0, Ev.Cy).concat(op, Ev.rows.filter(r => r.phase === '종료'));
  const vis = Ev.rows.filter(r => r.phase === '공사').concat(show, Ev.rows.filter(r => r.phase === '종료'));
  $('cfTbl').innerHTML = `<thead><tr>${head.map((h, i) => `<th class="${i > 1 ? 'n' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${vis.map(r => `<tr>${line(r).map((c, i) => `<td class="${i > 1 ? 'n' : ''}${typeof c === 'string' && c.startsWith('-') ? ' neg' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
  CSV = [head.join('\t')].concat(all.map(r => line(r).join('\t'))).join('\n');
  $('csvMsg').textContent = `단위: ${U.grid}. ${Ev.N > 30 ? '화면에는 10년차까지와 5년 단위만 보이고, 복사하면 전체 연도가 들어갑니다.' : ''}`;
}
$('btnCSV').addEventListener('click', async () => { try { await navigator.clipboard.writeText(CSV); $('csvMsg').textContent = '전체 연도 표를 복사했습니다. 엑셀에 붙여넣으세요. (단위: ' + U.grid + ')'; } catch (e) { $('csvMsg').textContent = '복사가 막혔습니다. 브라우저 권한을 확인하세요.'; } });

// ---------- 저장·불러오기·비교 ----------
function summary() {
  const { C, Fd, Ev, Rn } = R, g = GW.find(x => x[0] === S.meta.lawd);
  return { name: S.meta.name, region: g ? g[1] : S.meta.lawd, type: FE.TYPE_NAME[S.meta.type], period: S.meta.period, hh: C.hh, TC: C.TC, perHH: C.TC / Math.max(1, C.hh), pub: Fd.gov + Fd.loc + Fd.inv + Fd.loan, own: Fd.own + Fd.bond, dep: Rn.depTotal, rent: Rn.annual, npvEq: Ev.npvEq, irrEq: Ev.irrEq, npvProj: Ev.npvProj, payback: Ev.payback ? Ev.payback - Ev.Cy : null, avgNOI: Ev.avgNOI, dscr: Ev.minDSCR };
}
const LOCAL = 'fs-projects';
let serverOK = false;
async function saveProject() {
  const body = { id: projId, data: S, summary: summary() };
  try {
    if (!serverOK) throw new Error('local');
    const j = await api('/api/projects', { method: 'POST', body: JSON.stringify(body) });
    projId = j.id; store.set('fs-current-id', projId);
    flash(`사업을 저장했습니다 (${new Date(j.savedAt).toLocaleString('ko-KR')}).`);
  } catch (e) {
    const all = store.get(LOCAL, {}); projId = projId || 'l' + Date.now().toString(36); store.set('fs-current-id', projId);
    all[projId] = { id: projId, savedAt: new Date().toISOString(), data: clone(S), summary: { ...summary(), id: projId, savedAt: new Date().toISOString(), local: true } };
    store.set(LOCAL, all);
    flash(e.message === 'local' ? '사업을 이 브라우저에 저장했습니다.' : `서버 저장 실패(${e.message}) — 이 브라우저에 대신 저장했습니다.`);
  }
  loadList();
}
function flash(t) { $('status').innerHTML = t; toast(t); setTimeout(health, 6000); }
$('btnSave').addEventListener('click', saveProject);
// 새 사업: 사업마다 다른 입력(위치·유형·세대·공사비·재원·공사 재무)은 비우고, 고시값·시장 가정(전환율·운영비율·할인율·기본형건축비 등)은 기본값을 둠.
// 빈칸은 내부값 0(또는 첫 선택지)으로 계산하고 화면에만 비워 보임 → S._blank[경로] = 비울 때의 값. 값이 바뀌면 자동으로 보임.
const BLANK_NUM = ['meta.period', 'meta.constr', 'meta.floor', 'sale.share', 'sale.mkt', 'cost.direct', 'cost.land', 'cost.siteArea', 'cost.finCost', 'fin.gov', 'fin.loc', 'fin.inv', 'fin.loan', 'fin.ink', 'fin.bond', 'fin.loanRate', 'fin.loanGrace', 'fin.loanTerm', 'fin.bondRate', 'corp.net', 'corp.cap', 'corp.debt', 'corp.bondBal', 'corp.eq', 'corp.eqPrev', 'corp.col', 'op.other'];
const BLANK_SEL = ['meta.lawd', 'meta.umd', 'meta.addr', 'meta.type', 'sale.mode', 'corp.reg', 'corp.ins', 'corp.loss', 'corp.exempt'];
function newProject() {
  S = clone(DEF);
  BLANK_NUM.forEach(p => setP(p, 0)); S.meta.umd = ''; S.meta.addr = ''; S.meta.name = '';
  S.units = [{ t: '', e: 0, s: 0, n: 0, b: 0, mkt: 0, sd: 0, sm: 0, cd: 0, cm: 0, cnt: 0 }];
  S._blank = { units: 1 }; [...BLANK_NUM, ...BLANK_SEL].forEach(p => { S._blank[p] = getP(p); });
  projId = null; store.set('fs-current-id', null); SV = null; boot();
  goTab('ov'); setTimeout(() => { const el = $('k-meta-lawd'); if (el) el.focus(); }, 50);
  toast('새 사업입니다. 시군구부터 차례로 넣으세요. 시장전환율·운영비율·할인율 같은 기준값은 기본값이 들어 있습니다.');
}
$('btnNew').addEventListener('click', newProject);
$('btnExport').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ app: 'public-housing-feasibility', v: 1, data: S }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (S.meta.name || '사업') + '.json'; a.click(); URL.revokeObjectURL(a.href);
});
$('fileImport').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text()); S = Object.assign(clone(DEF), j.data || j); projId = null; boot(); flash('파일을 불러왔습니다.'); } catch (err) { flash('불러올 수 없는 파일입니다.'); }
  e.target.value = '';
});
let LIST = [];
async function loadList() {
  let list = [];
  if (serverOK) { try { list = (await api('/api/projects')).list; } catch (e) { $('cpMsg').textContent = '서버 목록을 불러오지 못했습니다: ' + e.message; } }
  const loc = Object.values(store.get(LOCAL, {})).map(x => x.summary);
  LIST = list.concat(loc);
  const S_ = v => v === null || v === undefined ? '-' : v;
  $('cpTbl').innerHTML = LIST.length ? `<thead><tr><th></th><th>사업명</th><th>지역·유형</th><th class="n">세대</th><th class="n">총사업비</th><th class="n">공사 NPV</th><th class="n">공사 IRR</th><th class="n">회수</th><th>저장</th><th></th></tr></thead><tbody>${LIST.map((p, i) => `<tr><td><input type="checkbox" data-pick="${i}" aria-label="${p.name} 비교 선택" style="width:20px;min-height:20px"></td><td>${p.name}</td><td>${p.region} · ${p.type}</td><td class="n">${n0(p.hh)}</td><td class="n">${eok(p.TC)}</td><td class="n${p.npvEq < 0 ? ' neg' : ''}">${eok(p.npvEq)}</td><td class="n">${pct(p.irrEq)}</td><td class="n">${p.payback ? '운영 ' + p.payback + '년차' : '-'}</td><td>${p.local ? '이 브라우저' : '서버'} · ${new Date(p.savedAt).toLocaleDateString('ko-KR')}</td><td><button class="btn" data-open="${i}">불러오기</button> <button class="btn" data-rm="${i}">삭제</button></td></tr>`).join('')}</tbody>` : '<tbody><tr><td>저장된 사업이 없습니다. 위쪽 "사업 저장"을 누르면 여기에 쌓입니다.</td></tr></tbody>';
}
$('cpTbl').addEventListener('click', async e => {
  const o = e.target.closest('[data-open]'), rm = e.target.closest('[data-rm]');
  if (o) {
    const p = LIST[+o.dataset.open];
    try {
      const full = p.local ? store.get(LOCAL, {})[p.id] : await api('/api/projects?id=' + p.id);
      S = Object.assign(clone(DEF), full.data); projId = p.id; store.set('fs-current-id', projId); SV = null; boot(); flash(`"${p.name}"을 불러왔습니다.`);
    } catch (err) { $('cpMsg').textContent = '불러오지 못했습니다: ' + err.message; }
  }
  if (rm) {
    const p = LIST[+rm.dataset.rm];
    if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = '정말 삭제'; return; }
    try { if (p.local) { const all = store.get(LOCAL, {}); delete all[p.id]; store.set(LOCAL, all); } else await api('/api/projects?id=' + p.id, { method: 'DELETE' }); loadList(); } catch (err) { $('cpMsg').textContent = '삭제하지 못했습니다: ' + err.message; }
  }
});
$('btnReload').addEventListener('click', loadList);
$('btnCompare').addEventListener('click', () => {
  const picks = [...document.querySelectorAll('[data-pick]:checked')].map(x => LIST[+x.dataset.pick]);
  const cur = { ...summary(), name: S.meta.name + ' (현재 화면)' };
  const cols = picks.length ? picks : [cur];
  const rows = [['지역', p => p.region], ['공급 유형', p => p.type], ['운영 기간', p => p.period + '년'], ['세대수', p => n0(p.hh)], ['총사업비', p => eok(p.TC)], ['세대당 사업비', p => eok(p.perHH)], ['공공 지원(재정·기금)', p => eok(p.pub)], ['공사 부담(자체·사채)', p => eok(p.own)], ['보증금 합계', p => eok(p.dep)], ['연 임대료', p => eok(p.rent)], ['연평균 운영수지', p => eok(p.avgNOI)], ['공사 관점 NPV', p => eok(p.npvEq)], ['공사 관점 IRR', p => pct(p.irrEq)], ['사업 전체 NPV', p => eok(p.npvProj)], ['투자금 회수', p => p.payback ? '운영 ' + p.payback + '년차' : '미회수'], ['최저 DSCR', p => p.dscr === null || p.dscr === undefined ? '-' : (+p.dscr).toFixed(2) + '배']];
  $('cmpTbl').innerHTML = `<thead><tr><th>지표</th>${cols.map(p => `<th class="n">${p.name}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, f]) => `<tr><td>${l}</td>${cols.map(p => `<td class="n">${f(p)}</td>`).join('')}</tr>`).join('')}</tbody>`;
});

// 설정 (단위·소수점)
const uOpts = (sel, keys) => keys.map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${k}</option>`).join('');
const dOpts = sel => [0, 1, 2, 3].map(k => `<option value="${k}"${k === +sel ? ' selected' : ''}>${k}자리</option>`).join('');
function openSettings() {
  $('setBody').innerHTML = `
<div class="grid"><div class="f"><label for="u-kpi">요약 지표 단위</label><div><select id="u-kpi">${uOpts(U.kpi, ['조원', '억원', '천만원', '백만원', '만원'])}</select></div></div>
<div class="f"><label for="u-kpiDp">요약 지표 소수점</label><div><select id="u-kpiDp">${dOpts(U.kpiDp)}</select></div></div>
<div class="f"><label for="u-grid">표·입력칸 단위</label><div><select id="u-grid">${uOpts(U.grid, ['억원', '천만원', '백만원', '만원', '천원', '원'])}</select></div></div>
<div class="f"><label for="u-gridDp">표 소수점</label><div><select id="u-gridDp">${dOpts(U.gridDp)}</select></div></div>
<div class="f"><label for="u-hh">세대별 금액 단위 (보증금·월임대료)</label><div><select id="u-hh">${uOpts(U.hh, ['백만원', '만원', '천원', '원'])}</select></div></div>
<div class="f"><label for="u-hhDp">세대별 금액 소수점</label><div><select id="u-hhDp">${dOpts(U.hhDp)}</select></div></div></div>
<p class="note" id="uPrev"></p>`;
  const prev = () => { const t = { kpi: $('u-kpi').value, kpiDp: +$('u-kpiDp').value, grid: $('u-grid').value, gridDp: +$('u-gridDp').value, hh: $('u-hh').value, hhDp: +$('u-hhDp').value };
    const v = R ? R.C.TC : 43515500000, m = R ? R.Rn.rows[0].mon : 192563;
    $('uPrev').innerHTML = `미리보기 — 총사업비 <b>${fmtU(v, t.kpi, t.kpiDp)}${t.kpi}</b> · 표와 입력칸 <b>${fmtU(v, t.grid, t.gridDp)}</b> ${t.grid} · 월임대료 <b>${fmtU(m, t.hh, t.hhDp)}${t.hh}</b>`; return t; };
  $('setBody').oninput = prev; $('setBody').onchange = prev; prev();
  $('setDlg').classList.add('on'); $('u-kpi').focus();
}
$('btnSet').addEventListener('click', openSettings);
$('setCancel').addEventListener('click', () => $('setDlg').classList.remove('on'));
$('setReset').addEventListener('click', () => { U = Object.assign({}, UDEF); applyUnits(); });
$('setOk').addEventListener('click', () => {
  U = { kpi: $('u-kpi').value, kpiDp: +$('u-kpiDp').value, grid: $('u-grid').value, gridDp: +$('u-gridDp').value, hh: $('u-hh').value, hhDp: +$('u-hhDp').value };
  applyUnits();
});
function applyUnits() {
  try { localStorage.setItem('fs-units', JSON.stringify(U)); } catch (e) {}
  $('setDlg').classList.remove('on');
  buildFields(); fillFields(); update(); loadList();
  flash(`단위를 바꿨습니다 — 요약 ${U.kpi}, 표·입력 ${U.grid}, 세대별 ${U.hh}. 저장된 값은 그대로이고 보이는 단위만 바뀝니다.`);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.dialog.on').forEach(d => d.classList.remove('on')); });

// 접근코드
$('btnPass').addEventListener('click', () => { $('passIn').value = pass(); $('passDlg').classList.add('on'); $('passIn').focus(); });
$('passCancel').addEventListener('click', () => $('passDlg').classList.remove('on'));
$('passOk').addEventListener('click', () => { store.set('fs-pass', $('passIn').value); $('passDlg').classList.remove('on'); health(); loadList(); });

let hasServer = false;
async function health() {
  try {
    const r = await fetch('/api/health'); const j = await r.json();
    serverOK = j.store; hasServer = true; hasGemini = !!j.gemini;
    $('btnPass').hidden = !j.passcode;
    $('status').innerHTML = `<span>실거래가 API <b>${j.rentApi ? '연결됨' : '미설정'}</b></span><span>사업 저장소 <b>${j.store ? '연결됨' : '브라우저 저장'}</b></span><span>V월드 <b>${j.vworld ? '연결됨' : '미설정'}</b></span>${j.passcode ? `<span>접근코드 <b>${pass() ? '입력됨' : '필요'}</b></span>` : ''}`;
  } catch (e) { serverOK = false; $('status').innerHTML = '서버 없음 — 계산은 되고, 저장은 이 브라우저에 합니다.'; }
}

// ---------- 두 갈래(사업성 분석 / 사업지 분석)와 탭 ----------
const SITE_TABS = ['st', 'go', 'gu', 'rg'], lastTab = { feas: 'ov', site: 'st' };
function setMode(m) {
  document.body.dataset.mode = m; document.querySelector('.tabs').dataset.mode = m;
  document.querySelectorAll('.modes button').forEach(x => x.setAttribute('aria-selected', x.dataset.mode === m));
}
document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => {
  const m = b.dataset.mode; if (document.body.dataset.mode === m) return;
  const t = document.querySelector(`.tabs button[data-v="${lastTab[m]}"]`); if (t) t.click();
}));
setMode('feas');
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  const m = SITE_TABS.includes(b.dataset.v) ? 'site' : 'feas'; setMode(m); lastTab[m] = b.dataset.v;
  document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + b.dataset.v));
  enterView(b.dataset.v);
  if (b.dataset.v === 'ev') drawEv(); if (b.dataset.v === 'sv') drawSurvey(); if (b.dataset.v === 'cp') loadList();
  try { history.replaceState(null, '', '#' + b.dataset.v); } catch (e) {}
}));

// ---------- 법령 근거 ----------
$('lawBox').innerHTML = `<h2>분석 근거 (2026.11.20 현행, 법령 MCP·고시 원문 확인)</h2>
<article><h3>임대료</h3><p>공공주택 특별법 제49조(임대조건, 증액 5% 이내·1년 내 재증액 금지), 시행령 제44조(표준임대료 상한, 상호전환 시 최초 보증금 ≤ 건설원가 − 기금 융자금), 제45조(보증금 분할납부). 통합공공임대 고시(제2024-720호): 보증금 = 시세 × 소득구간 계수 × 35/100, 임대료 = 시세 × 계수 × 65/100 × 시장전환율, 계수 0.35~0.90. 행복주택 고시(제2025-152호): 보증금 = 시세 × 공급대상 계수 × 50/100, 임대료 = 보증금 × 시장전환율, 계수 0.60~0.80. 국민임대 고시(제2025-150호): 보증금 = 주택가격 × 20/100 × 규모계수 × 지역계수, 임대료 = 감가상각(50년·잔존 10%) + 수선(4/1000) + 보험·기금이자 + 자기자금이자 50%. 영구임대 고시(제2025-151호)와 2026년 수급자 고시(제2026-180호, ㎡당 단가). 매입임대 지침 제15조(50·80·90%), 시행규칙 제30조(장기전세 80%)·제31조.</p></article>
<article><h3>총사업비·건축비</h3><p>시행규칙 별표 7: 주택가격 = 건축비 + 택지비, 건축비는 표준건축비가 상한(동별 최고층 기준), 구조형식 5·10·16%, 지하층 63%, 새시 5% 이내, 도서지역 3% 등 가산. 공공건설임대주택 표준건축비 고시 제2023-64호 원문 단가.</p></article>
<article><h3>재원</h3><p>공공주택 특별법 제3조의2(세출예산 반영, 주택도시기금 우선 배정). 주택도시기금법 제9조(출자·융자 용도), 주택도시기금 운용 및 관리규정(담보비율 별표 1, 융자금 지급 제28조, 리츠 출자 제43조~제47조). 지방공기업법 제53조(지자체 현금·현물 출자), 제54조·시행령 제47조의2(다른 법인 출자 한도), 제65조의3·시행령 제58조의2(신규 투자사업 타당성 검토 500억/300억), 제68조·시행령 제62조(사채 한도 순자산 4배, 행정안전부장관 승인 기준), 제71조의2(보조금·장기대부). 지방재정법 제18조(출자·출연 제한), 제37조(투자심사), 제37조의2(500억 이상 타당성조사).</p></article>
<article><h3>운영·종료</h3><p>시행령 제54조(임대의무기간: 영구 50년, 국민·행복·통합 30년, 장기전세 20년, 분양전환형 10·6·5년), 법 제50조의2(매각제한). 시행령 제57조⑤(특별수선충당금: 영구·국민·행복·통합·장기전세는 표준건축비의 1만분의 4를 사용검사 1년 후부터 매달 적립). 시행규칙 별표 7(분양전환가격: 10년은 감정가 이하, 5년은 건설원가·감정가 산술평균이되 산정가격 − 감가상각비 상한). 법인세법 시행령 제26조·시행규칙 별표 5(정액법, 철근콘크리트 40년).</p></article>
<article><h3>시세 조사</h3><p>행복·통합 고시 제2조: 같거나 인접한 시·군·구, 규모·생활여건이 비슷한 대표 주택, 최근 1년 전세·월세 계약 사례, 시장전환율로 전액 보증금 환산. 데이터: 국토교통부 아파트·연립다세대·오피스텔 전월세 실거래가 API(공공데이터포털, LAWD_CD 5자리 + 계약년월).</p></article>
<article><h3>분석 방법의 단순화</h3><p>공사비는 공사기간에 균등 지출, 보증금은 준공 연도에 일시 수령 후 증액분만 추가 수령, 기금 융자는 거치 후 원금 균등상환, 사채는 차환하며 이자만 내다 종료 시 상환, 국고·지방비·기금 출자는 상환 의무 없는 외부 재원으로 봅니다. 법인세는 반영하지 않았습니다.</p></article>`;

// ---------- 시작 ----------
function boot() {
  S.corp.founder = 'sido';
  if (!GW.some(g => g[0] === S.meta.lawd)) S.meta.lawd = '51110';
  if (S.meta.umd === undefined) S.meta.umd = '';
  if (S.survey.sameUmd === undefined) S.survey.sameUmd = false;
  if (S.survey.sh === undefined) S.survey.sh = false;
  if (S.cost.siteArea === undefined) S.cost.siteArea = 0;
  S.sale = Object.assign({}, FE.SALE_DEF, S.sale || {});
  buildFields(); fillFields(); unitTable(); SV = null; drawSurvey();
  $('svList').innerHTML = '';
  update(); health().then(() => { loadList(); loadUmd(S.meta.lawd); });
  const h = (location.hash || '').slice(1); const b = document.querySelector(`.tabs button[data-v="${h}"]`); if (b) b.click();
}

// ---------- 법령 제한 경고창: 매각·분양전환 ----------
const iGa = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? '이' : '가'); };
const payReal = (pay, N) => pay !== null && pay < N;   // 종료 시점 잔존가치로만 회수되는 경우는 회수로 보지 않음
const payTxt = (pay, N) => pay === null ? '<span style="color:var(--mag)">미회수</span>' : pay >= N ? '<span style="color:#b86e00" title="분석 마지막 해의 건물·토지 잔존가치를 더해야 회수됩니다">종료 시 잔존가치로만</span>' : `운영 ${pay}년차`;
const eunNeun = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? '은' : '는'); };
function lawIssues() {
  const t = S.meta.type, ex = S.eval.exit, duty = FE.DUTY[t] || 0, N = S.meta.period, nm = FE.TYPE_NAME[t], F = S.fin, L = [];
  const conv = ex === 'conv10' || ex === 'conv5', sale = conv || ex === 'sell';
  if (!sale && duty && N < duty)
    L.push({ k: 'period', t: `분석 기간 ${N}년이 임대의무기간 ${duty}년보다 짧습니다`, b: `${eunNeun(nm)} ${duty}년 동안 임대해야 하고 그 전에는 팔 수 없습니다. 지금 결과는 ${N}년 뒤 건물·토지를 장부가로 돌려받는다고 계산해서 실제보다 좋게 나옵니다. 남은 ${duty - N}년 동안의 운영 적자와 빚 상환이 빠져 있습니다.`, l: '공공주택 특별법 제50조의2①, 시행령 제54조①' });
  if (conv && ['tong', 'happy', 'kuk', 'young', 'jeonse'].includes(t))
    L.push({ k: 'law', t: `${eunNeun(nm)} 분양전환할 수 없습니다`, b: `분양전환은 처음부터 "분양전환공공임대주택"으로 계획한 경우에만 할 수 있습니다. ${eunNeun(nm)} 임대의무기간 ${duty}년 동안 팔 수 없습니다.`, l: '공공주택 특별법 제50조의2①, 시행령 제2조①제5호·제54조①' });
  else if (ex === 'sell' && duty && N < duty)
    L.push({ k: 'law', t: `임대의무기간 ${duty}년 안에는 팔 수 없습니다`, b: `분석 기간 ${N}년이 끝나는 시점은 아직 임대의무기간입니다. 예외는 LH·도·시 같은 다른 공공주택사업자에게 의무와 함께 넘기는 경우뿐입니다.`, l: '공공주택 특별법 제50조의2①·②제1호, 시행령 제54조①' });
  else if (conv && duty && N < duty)
    L.push({ k: 'law', t: `임대의무기간 ${duty}년 전에는 분양전환할 수 없습니다`, b: '임대의무기간의 절반이 지난 분양전환공공임대주택에서 임차인과 합의한 경우 등만 예외입니다.', l: '공공주택 특별법 제50조의2②제2호, 시행령 제54조②' });
  if (sale && L.length) {
    if (F.gov > 0) L.push({ k: 'money', t: '국비 보조금 반환 위험', b: '국비 보조로 지은 재산을 팔려면 국토교통부 승인을 받아야 합니다. 승인 없이 팔면 보조금 반환 명령 대상입니다.', l: '보조금 관리에 관한 법률 제35조' });
    if (F.loc > 0) L.push({ k: 'money', t: '지방비 보조금 반환 위험', b: '도·시 보조금으로 지은 재산도 지자체장 승인 없이 팔면 반환 명령 대상입니다. 출자라면 협약 조건을 따릅니다.', l: '지방자치단체 보조금 관리에 관한 법률 제21조' });
    if (F.inv > 0 || F.loan > 0) L.push({ k: 'money', t: '주택도시기금 출자·융자 조건 확인', b: '기금 지원은 임대 운영을 전제로 합니다. 분양·매각 시 융자 상환이나 출자금 회수 조건, 공모 지원 자격 유지 여부를 HUG·국토부에 먼저 확인해야 합니다.', l: '주택도시기금법 제9조, 그해 기금 업무편람·공모 지침' });
  }
  return L;
}
let lawSeen = '';
function lawFixPeriod() { const d = FE.DUTY[S.meta.type] || 0; if (!d || S.meta.period >= d) return 0; return [10, 30, 50].find(v => v >= d) || 50; }
function showLaw(force) {
  const L = lawIssues(), sig = L.map(x => x.t).join('|');
  if (!L.length) { lawSeen = ''; $('lawDlg').classList.remove('on'); return; }
  if (!force && sig === lawSeen) return;
  lawSeen = sig;
  const hasLaw = L.some(x => x.k === 'law'), fixN = lawFixPeriod();
  $('lawTitle').textContent = hasLaw ? '법령상 할 수 없는 계획입니다' : '분석 기간을 확인하세요';
  $('lawHold').textContent = hasLaw ? `법에 맞게 고치기 (계속 보유${fixN ? ` · ${fixN}년` : ''})` : `임대의무 ${FE.DUTY[S.meta.type]}년에 맞추기 (${fixN}년 분석)`;
  $('lawBody').innerHTML = L.map(x => `<div class="li ${x.k === 'law' ? '' : 'money'}"><b>${x.t}</b>${x.b}<small>근거: ${x.l}</small></div>`).join('');
  $('lawDlg').classList.add('on'); $('lawHold').focus();
}
$('lawHold').addEventListener('click', () => { S.eval.exit = 'hold'; const fn = lawFixPeriod(); if (fn) S.meta.period = fn; lawSeen = ''; $('lawDlg').classList.remove('on'); fillFields(); update(); });
$('lawKeep').addEventListener('click', () => $('lawDlg').classList.remove('on'));
$('lawDlg').addEventListener('keydown', e => { if (e.key === 'Escape') $('lawDlg').classList.remove('on'); });
document.addEventListener('click', e => { if (e.target.closest('#lawFlag,[data-lawopen]')) showLaw(true); });

// ---------- 토지 실거래 단가 (국토교통부 토지 매매 실거래가) ----------
const landKey = code => ['land', code, 12].join('|');
async function landGet(code, fresh) {
  const c = store.get(landKey(code), null);
  if (!fresh && c && Date.now() - c.at < RG_TTL) return c.d;
  const d = await api(`/api/land?lawd=${code}&months=12`);
  if (!d.errors || !d.errors.length) { try { store.set(landKey(code), { at: Date.now(), d }); } catch (e) {} }
  return d;
}
const landUnit = d => d && d.resDae && d.resDae.cnt >= 5 ? { v: d.resDae.med, how: '주거지역·대지', cnt: d.resDae.cnt } : d && d.res && d.res.cnt >= 5 ? { v: d.res.med, how: '주거지역 전체', cnt: d.res.cnt } : null;
async function landEstimate() {
  if (isBlank('meta.lawd')) { $('landBox').innerHTML = '<p class="warn">사업 개요 탭에서 시군구를 먼저 고르세요.</p>'; return; }
  const box = $('landBox'), name = (GW.find(g => g[0] === S.meta.lawd) || [])[1];
  box.innerHTML = `<p class="note"><span class="spin"></span>${name} 토지 매매 실거래(최근 12개월) 조회 중…</p>`;
  try {
    const d = await landGet(S.meta.lawd), u = landUnit(d);
    if (!u) { box.innerHTML = `<p class="warn">${name}의 주거지역 토지 거래가 5건 미만이라 단가를 내지 못했습니다. 감정가나 공급가격을 직접 넣어 주세요.</p>`; return; }
    const area = S.cost.siteArea, land = area * u.v;
    box.innerHTML = `<div class="warn info" style="margin-top:10px"><b>${name} 토지 실거래 단가 (${u.how}, ${n0(u.cnt)}건 중앙값)</b><br>㎡당 <b>${n0(u.v / 1e4)}만원</b> <small>(가운데 50%: ${n0((d.resDae && u.how === '주거지역·대지' ? d.resDae : d.res).p25 / 1e4)}만 ~ ${n0((d.resDae && u.how === '주거지역·대지' ? d.resDae : d.res).p75 / 1e4)}만원)</small>`
      + (area > 0 ? `<br>대지면적 ${n0(area)}㎡ × ㎡당 ${n0(u.v / 1e4)}만원 = <b>${eokTxt(land)}</b> <button class="btn sm" id="landApply" data-v="${Math.round(land / M)}" style="margin-left:6px">택지비에 적용</button>` : '<br>대지면적을 넣으면 토지비를 바로 계산합니다.')
      + `<br><small>실거래 단가는 시세 참고값입니다. 공공택지 공급가격·감정가가 있으면 그 값을 쓰세요. 개발 전 토지는 조성비가 따로 듭니다.</small></div>`;
  } catch (e) {
    box.innerHTML = `<p class="warn">${!hasServer || !e.status ? '토지 실거래 조회는 정식 사이트(배포 후)에서만 됩니다.' : e.message}</p>`;
  }
}
document.addEventListener('click', e => {
  if (e.target.id === 'landEst') landEstimate();
  if (e.target.id === 'landApply') { S.cost.land = +e.target.dataset.v; fillFields(); update(); toast('토지 실거래 단가로 택지비를 넣었습니다.'); }
});

// ---------- 강원 지역 비교: 같은 사업을 18개 시군에 놓아 보기 ----------
const RG_TTL = 7 * 864e5;
let RG = null, rgStop = false;
const rgKey = (code, types, areas) => ['rg', code, S.survey.months, types, areas, S.survey.band].join('|');
function rgCoef(s, code) {   // 시군에 따라 바뀌는 고시 계수
  s.rent.kukRegion = code === '51110' ? 1 : 0.85;                                       // 국민임대 지역계수: 도청소재지 2권역
  s.rent.youngGrade = ['51110', '51130'].includes(code) ? '101268,2015' : '96123,1911'; // 영구임대 수급자 급지: 춘천·원주 3급지
}
function rgMarket(rows, r) {
  const band = S.survey.band, trim = S.survey.trim / 100;
  return S.units.map(u => {
    let a = rows.filter(x => x.area > 0 && Math.abs(x.area - u.e) <= band).map(x => x.deposit + (r > 0 ? x.monthly * 12 / r : 0)).sort((p, q) => p - q);
    const cut = Math.floor(a.length * trim); if (a.length - 2 * cut >= 3) a = a.slice(cut, a.length - cut);
    return { cnt: a.length, conv: a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0 };
  });
}
const landSet = (s, land) => { if (land && S.cost.siteArea > 0) s.cost.land = Math.round(S.cost.siteArea * land.v / M); };
function rgCalc(code, rows, land) {
  const s = clone(S); s.meta.lawd = code; s.meta.umd = ''; rgCoef(s, code); landSet(s, land);
  const mk = rgMarket(rows, s.rent.rate / 100), cnt = mk.reduce((a, m) => a + m.cnt, 0);
  if (mk.some(m => m.cnt < 3)) return { code, cnt, mk, thin: true };
  s.units.forEach((u, i) => { u.mkt = Math.round(mk[i].conv); });
  const R = FE.run(s), E = R.Ev;
  let need = 0;
  if (E.npvEq < 0) {        // 손익 0까지 필요한 추가 무상지원(억원 단위로 탐색)
    let lo = 0, hi = R.C.TC / M;
    const ok = x => { const t = clone(s); t.fin.gov += x; return FE.run(t).Ev.npvEq >= 0; };
    if (!ok(hi)) need = null; else { for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } need = hi * M; }
  }
  return { code, cnt, mk, s, npv: E.npvEq, irr: E.irrEq, pay: E.payback ? E.payback - E.Cy : null, rent: R.Rn.annual / 12 / Math.max(1, R.C.hh), dep: R.Rn.depTotal / Math.max(1, R.C.hh), need, law: false };
}
async function rgRun(fresh) {
  const types = ['apt', 'rh', 'offi', 'sh'].filter(t => S.survey[t]).join(',') || 'apt';
  const areas = [...new Set([...S.units.map(u => u.e), ...REC_E])].sort((a, b) => a - b).join(',');
  const rowsBy = {}, landBy = {}; let landErr = '';
  rgStop = false; $('rgStop').hidden = false; $('rgRun').disabled = $('rgFresh').disabled = true;
  const out = [], fails = [];
  for (let i = 0; i < GW.length; i++) {
    if (rgStop) break;
    const [code, name] = GW[i], key = rgKey(code, types, areas);
    $('rgMsg').textContent = `${name} 시세 조회 중 (${i + 1}/${GW.length})`; $('rgBar').style.width = (i / GW.length * 100) + '%';
    let rows = null; const c = store.get(key, null);
    if (!fresh && c && Date.now() - c.at < RG_TTL) rows = c.rows;
    else {
      try { const j = await api(`/api/rent?lawd=${code}&months=${S.survey.months}&types=${types}&areas=${areas}&band=${S.survey.band}`); rows = j.rows; if (!j.errors.length) { try { store.set(key, { at: Date.now(), rows }); } catch (e) {} } }
      catch (e) { fails.push(name); if (!hasServer || !e.status) { $('rgMsg').textContent = '실거래 시세 조회는 정식 사이트(배포 후)에서만 됩니다.'; break; } continue; }
    }
    let land = null;
    if (S.cost.siteArea > 0) { try { land = landUnit(await landGet(code, fresh)); } catch (e) { landErr = e.message; } }
    rowsBy[code] = rows; landBy[code] = land; out.push({ name, land, ...rgCalc(code, rows, land) });
  }
  $('rgBar').style.width = '100%'; $('rgStop').hidden = true; $('rgRun').disabled = $('rgFresh').disabled = false;
  RG = { out, fails, types, at: new Date(), landErr, rowsBy, landBy, rec: out.map(o => ({ name: o.name, base: o, ...recCalc(o.code, rowsBy[o.code], landBy[o.code]) })) };
  if (out.length) $('rgMsg').textContent = `${out.length}개 시군 계산 완료` + (fails.length ? ` · 조회 실패: ${fails.join(', ')}` : '') + (rgStop ? ' · 중지됨' : '');
  rgDraw();
}
function rgDraw() {
  if (!RG || !RG.out.length) { $('rgSum').innerHTML = '<p class="note" style="margin:0">"18개 시군 비교 실행"을 누르면 시군마다 실거래 시세를 받아 계산합니다. 처음에는 1~2분 걸리고, 같은 조건은 7일 동안 바로 다시 보여 줍니다.</p>'; $('rgTbl').innerHTML = ''; $('rgNote').textContent = ''; return; }
  const ok = RG.out.filter(x => !x.thin), rec = ok.filter(x => payReal(x.pay, S.meta.period)), pos = ok.filter(x => x.npv >= 0);
  ok.sort((a, b) => b.npv - a.npv);
  const best = ok.find(x => x.cnt >= 10 * S.units.length) || ok[0], mx = Math.max(1, ...ok.map(x => Math.abs(x.npv)));
  $('rgSum').innerHTML = `<div class="rgsum"><div class="${rec.length ? 'pos' : 'neg'}"><small>투자금 회수 가능 (분석 기간 안)</small><br><b>${rec.length}곳</b></div><div class="${pos.length ? 'pos' : 'neg'}"><small>최종 손익 0 이상</small><br><b>${pos.length}곳</b></div>${best ? `<div><small>가장 나은 곳 (사례 충분한 시군 중)</small><br><b>${best.name}</b> <span class="note">${eok(best.npv)}</span></div>` : ''}</div>`
    + (rec.length ? '' : `<p class="warn" style="margin-top:0">지금 계획 조건으로는 강원 18개 시군 어디에서도 분석 기간 안에 투자금을 회수하지 못합니다. 오른쪽 "손익 0까지 필요한 추가 지원"이 가장 작은 곳이 협의 여지가 큰 곳입니다.</p>`);
  const head = `<thead><tr><th>시군</th><th class="n">사례</th>${S.units.map(u => `<th class="n">${u.t} 시세</th>`).join('')}${S.cost.siteArea > 0 ? '<th class="n">토지 ㎡당</th>' : ''}<th class="n">세대당 월 임대료</th><th>최종 손익 (공사)</th><th class="n">연 수익률</th><th class="n">투자금 회수</th><th class="n">손익 0까지 필요한 추가 지원</th><th></th></tr></thead>`;
  const row = x => x.thin
    ? `<tr><td>${x.name}</td><td class="n">${x.cnt}</td><td colspan="${S.units.length + 6 + (S.cost.siteArea > 0 ? 1 : 0)}" class="note">면적이 비슷한 거래가 3건 미만이라 판단을 보류합니다 (조회 기간을 24개월로 늘려 보세요)</td></tr>`
    : `<tr class="${payReal(x.pay, S.meta.period) ? 'ok' : ''} ${x.code === S.meta.lawd ? 'cur' : ''}"><td><b>${x.name}</b>${x.code === S.meta.lawd ? ' <small class="note">현재</small>' : ''}</td><td class="n">${n0(x.cnt)}${x.cnt < 10 * S.units.length ? ' <small style="color:#b86e00" title="사례가 적어 시세가 크게 흔들릴 수 있습니다">⚠ 적음</small>' : ''}</td>${x.mk.map(m => `<td class="n">${n0(m.conv)}만</td>`).join('')}${S.cost.siteArea > 0 ? `<td class="n">${x.land ? n0(x.land.v / 1e4) + '만' : '<span class="note">입력값</span>'}</td>` : ''}<td class="n">${won(x.rent)}</td>`
      + `<td><div style="display:flex;align-items:center;gap:8px"><div class="nbar"><i class="z"></i><i style="${x.npv >= 0 ? `left:50%;width:${x.npv / mx * 50}%;background:var(--ok)` : `right:50%;width:${-x.npv / mx * 50}%;background:var(--mag)`}"></i></div><span class="${x.npv < 0 ? 'neg' : ''}" style="color:${x.npv < 0 ? 'var(--mag)' : 'var(--ok)'}">${eok(x.npv)}</span></div></td>`
      + `<td class="n">${pct(x.irr)}</td><td class="n">${payTxt(x.pay, S.meta.period)}</td><td class="n">${x.need === 0 ? '—' : x.need === null ? '총사업비 이상' : eok(x.need)}</td><td><button class="btn sm" data-rg="${x.code}">이 시군으로 적용</button></td></tr>`;
  $('rgTbl').innerHTML = head + '<tbody>' + ok.map(row).join('') + RG.out.filter(x => x.thin).map(row).join('') + '</tbody>';
  rgRecDraw();
  $('rgNote').textContent = `시세: 국토교통부 전월세 실거래(최근 ${S.survey.months}개월, ${RG.types.replace('apt', '아파트').replace('rh', '연립다세대').replace('offi', '오피스텔').replace('sh', '단독다가구')}), 타입 면적 ±${S.survey.band}㎡, 시장전환율 ${S.rent.rate}%. 국민임대 지역계수·영구임대 급지는 시군에 맞춰 바꿨습니다. ${S.cost.siteArea > 0 ? (RG.landErr ? `토지비: 실거래 조회 실패(${RG.landErr}) — 입력한 택지비 그대로.` : `토지비: 시군별 토지 매매 실거래 ㎡당 중앙값(주거지역) × 대지면적 ${n0(S.cost.siteArea)}㎡.`) : '토지비: 모든 시군 같은 값(대지면적을 넣으면 시군별 실거래 단가로 계산).'} ${RG.at.toLocaleString('ko-KR')} 기준.`;
}
$('rgRun').addEventListener('click', () => rgRun(false));
$('rgFresh').addEventListener('click', () => rgRun(true));
$('rgStop').addEventListener('click', () => { rgStop = true; });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rg]'); if (!b || !RG) return;
  const x = RG.out.find(o => o.code === b.dataset.rg); if (!x || x.thin) return;
  S.meta.lawd = x.code; S.meta.umd = ''; unblank('meta.lawd'); rgCoef(S, x.code); S.units.forEach((u, i) => { u.mkt = Math.round(x.mk[i].conv); u.cnt = x.mk[i].cnt; });
  SV = null; buildFields(); fillFields(); update(); toast(`${x.name} 시세로 바꿨습니다. 개요·수익성 탭에서 확인하세요.`); rgDraw();
});

// ---------- 숫자 입력칸: 세 자리마다 쉼표, 금액은 억원 환산을 작게 ----------
function eokHelpers() {
  document.querySelectorAll('.eok[data-eok]').forEach(el => {
    const v = getP(el.dataset.eok);
    el.textContent = U.grid === '억원' || v === '' || v === null || !isFinite(v) ? '' : '= ' + eokTxt(v * GRID_IN);
  });
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset || !t.dataset.num) return;
  const raw = t.value, pos = t.selectionStart ?? raw.length;
  const digitsBefore = raw.slice(0, pos).replace(/[^\d.-]/g, '').length;
  const clean = raw.replace(/[^\d.-]/g, '');
  if (clean === '' || clean === '-' || /\.\d*$/.test(clean) && clean.endsWith('.')) return;
  const [ip, dp] = clean.split('.');
  const neg = ip.startsWith('-'), ipd = ip.replace('-', '');
  const fmt = (neg ? '-' : '') + (ipd ? Number(ipd).toLocaleString('ko-KR') : '0') + (dp !== undefined ? '.' + dp : '');
  if (fmt === raw) return;
  t.value = fmt;
  let k = 0, c = 0; while (c < fmt.length && k < digitsBefore) { if (/[\d.-]/.test(fmt[c])) k++; c++; }
  try { t.setSelectionRange(c, c); } catch (er) {}
  const row = t.closest('td'); const s = row && row.querySelector('.eok:not([data-eok])'); if (s && t.dataset.c === 'mkt') s.textContent = "= " + eokTxt(numOf(t) * 1e4);
}, true);

// ---------- 수익성 개선 시뮬레이션: 기본 입력은 그대로, 조정값만 얹어 비교 ----------
const ADJ0 = { l2g: 0, grant: 0, land: false, cost: 0, mkt: 0, shop: null, rate: null, vac: null };
let ADJ = { ...ADJ0 };
const LEVERS = [
  { k: 'l2g', t: '기금 융자 → 무상 보조로 전환', u: '억원', min: 0, max: () => S.fin.loan / 100, step: 0.5, d: '빌린 돈(기금 융자)을 국비·도비 보조로 바꿉니다. 이자와 원금 상환이 줄어듭니다.' },
  { k: 'grant', t: '무상 보조 추가 (국비·도비·시비)', u: '억원', min: 0, max: () => Math.ceil(R.C.TC / 1e8), step: 0.5, d: '공사가 낼 자체자금을 보조금으로 대신합니다.' },
  { k: 'land', t: '토지를 지자체 현물출자로 처리', tg: true, d: () => `토지비 ${eok(S.cost.land * M)}를 공사 돈이 아니라 도·시가 현물로 넣는 것으로 봅니다.` },
  { k: 'cost', t: '공사비 절감', u: '%', min: 0, max: () => 30, step: 0.5, d: '직접공사비를 줄입니다(설계 최적화, 공법 변경 등).' },
  { k: 'mkt', t: '임대 시세 변화', u: '%', min: -20, max: () => 30, step: 1, d: '주변 시세가 오르거나 내리는 경우. 공공임대 임대료는 시세 대비 비율이 법으로 정해져 있어 임대료를 마음대로 올릴 수는 없습니다.' },
  { k: 'shop', t: '상가·부대시설 임대수입 (연)', u: '억원', min: 0, max: () => 5, step: 0.05, base: () => S.op.other / 100, d: '상가·어린이집 등에서 1년에 받는 임대료입니다.' },
  { k: 'rate', t: '기금 융자 금리', u: '%', min: 0, max: () => 5, step: 0.05, base: () => S.fin.loanRate, d: '제로에너지 인증 우대 등으로 금리가 낮아지는 경우.' },
  { k: 'vac', t: '공가율 (빈 집 비율)', u: '%', min: 0, max: () => 20, step: 0.5, base: () => S.op.vac, d: '입주 홍보·관리로 빈 집을 줄이는 경우.' }
];
const levVal = L => L.tg ? ADJ[L.k] : (ADJ[L.k] === null ? L.base() : ADJ[L.k]);
function adjState(adj, base) {
  const s = clone(base || S), a = adj;
  const mv = Math.min(a.l2g * 100, s.fin.loan); s.fin.loan -= mv; s.fin.gov += mv;
  s.fin.gov += a.grant * 100;
  if (a.land) s.fin.ink += s.cost.land;
  s.cost.direct *= 1 - a.cost / 100;
  if (a.mkt) s.units.forEach(u => { u.mkt *= 1 + a.mkt / 100; });
  if (a.shop !== null) s.op.other = a.shop * 100;
  if (a.rate !== null) s.fin.loanRate = a.rate;
  if (a.vac !== null) s.op.vac = a.vac;
  return s;
}
function levSolve(L) {   // 다른 조정은 그대로 두고 이 항목만으로 손익 0이 되는 값
  if (L.tg) return null;
  const at = v => FE.run(adjState({ ...ADJ, [L.k]: v })).Ev.npvEq;
  const better = L.k === 'rate' || L.k === 'vac' ? -1 : 1;   // 금리·공가율은 낮출수록 좋음
  let lo = L.min, hi = L.max();
  const goodEnd = better > 0 ? hi : lo, badEnd = better > 0 ? lo : hi;
  if (at(badEnd) >= 0) return { ok: true, v: badEnd, already: true };
  if (at(goodEnd) < 0) return { ok: false };
  let a = badEnd, b = goodEnd;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (at(m) >= 0) b = m; else a = m; }
  const st = L.step, v = better > 0 ? Math.ceil(b / st) * st : Math.floor(b / st) * st;
  return { ok: true, v: +v.toFixed(4) };
}
const fmtLev = (L, v) => L.tg ? (v ? '적용' : '안 함') : `${L.k === 'mkt' && v > 0 ? '+' : ''}${(+v).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}${L.u}`;
function impPieces() {
  const A = FE.run(S), B = FE.run(adjState(ADJ)), d = S.eval.disc / 100;
  const pb = E => E.payback ? `운영 ${E.payback - E.Cy}년차` : '미회수';
  const row = (lbl, a, b, fa, better) => { const diff = b - a; const cls = Math.abs(diff) < 1e-9 ? '' : (better(diff) ? 'up' : 'dn'); return `<tr><td>${lbl}</td><td class="n">${fa(a)}</td><td class="n"><b class="${cls}">${fa(b)}</b></td></tr>`; };
  const cmp = `<table class="cmp"><thead><tr><th></th><th class="n">지금</th><th class="n">조정 후</th></tr></thead><tbody>`
    + row('최종 손익 (공사, 지금 가치)', A.Ev.npvEq, B.Ev.npvEq, eok, x => x > 0)
    + row('연 수익률 (공사)', A.Ev.irrEq ?? -1, B.Ev.irrEq ?? -1, v => v === -1 ? '산출 불가' : pct(v), x => x > 0)
    + `<tr><td>투자금 회수</td><td class="n">${pb(A.Ev)}</td><td class="n"><b class="${B.Ev.payback && !A.Ev.payback ? 'up' : ''}">${pb(B.Ev)}</b></td></tr>`
    + row('1년 빚 갚을 여력 (최저)', A.Ev.minDSCR ?? 99, B.Ev.minDSCR ?? 99, v => v === 99 ? '빚 없음' : v.toFixed(2) + '배', x => x > 0)
    + row('공사 자체자금', A.Fd.own, B.Fd.own, eok, x => x < 0)
    + row('연평균 운영수지', A.Ev.avgNOI, B.Ev.avgNOI, eok, x => x > 0)
    + `</tbody></table>`;
  const ok = B.Ev.npvEq >= 0, changed = JSON.stringify(ADJ) !== JSON.stringify(ADJ0);
  const verdict = `<p class="${ok ? 'warn ok' : 'warn'}" style="margin:12px 0 0">${ok ? `조정 후 최종 손익 <b>${eok(B.Ev.npvEq)}</b>: 손익 0 이상입니다.` : `아직 <b>${eok(-B.Ev.npvEq)}</b> 손해입니다. 왼쪽 항목의 "손익 0이 되는 값"을 눌러 보세요.`}${B.Ev.minDSCR !== null && B.Ev.minDSCR < 1 ? ' 다만 1년 빚 갚을 여력이 1배 미만이라 매년 현금은 모자랍니다.' : ''}</p>`;
  const hints = {};
  LEVERS.forEach(L => { const sol = levSolve(L); hints[L.k] = L.tg ? '' : !sol ? '' : sol.already ? '<span class="no">이 항목 없이도 손익 0 이상</span>' : sol.ok ? `<button type="button" data-solve="${L.k}" data-v="${sol.v}">손익 0이 되는 값 ${fmtLev(L, sol.v)} 적용</button>` : '<span class="no">이 항목만으로는 손익 0 불가</span>'; });
  return { res: cmp + verdict, hints, changed };
}
function impRefresh() {
  if (!$('impResBody')) return renderImprove();
  const P = impPieces(); $('impResBody').innerHTML = P.res;
  LEVERS.forEach(L => { const el = $('hint-' + L.k); if (el) el.innerHTML = P.hints[L.k]; });
  $('impApply').disabled = $('impReset').disabled = !P.changed;
}
function renderImprove() {
  const box = $('evImprove'); if (!box || !R) return;
  const P = impPieces();
  const levers = LEVERS.map(L => {
    const v = levVal(L), hint = P.hints[L.k];
    const ctl = L.tg ? `<label class="tg"><input type="checkbox" data-lev="${L.k}" ${v ? 'checked' : ''} style="width:20px;min-height:20px"> ${L.t}</label>`
      : `<div class="lh"><b>${L.t}</b><span class="val" id="lv-${L.k}">${fmtLev(L, v)}</span></div><input type="range" data-lev="${L.k}" min="${L.min}" max="${L.max()}" step="${L.step}" value="${v}" aria-label="${L.t}">`;
    return `<div class="lever">${ctl}<div class="hint"><span>${typeof L.d === 'function' ? L.d() : L.d}</span><span id="hint-${L.k}">${hint}</span></div></div>`;
  }).join('');
  box.innerHTML = `<h2>수익성 개선 시뮬레이션</h2><p class="note" style="margin-top:0">입력한 사업은 그대로 두고 아래 항목만 바꿔 보며 결과를 비교합니다. 마음에 들면 "이 조정을 사업에 적용"을 누르세요.</p>
<div class="imp-grid"><div>${levers}</div><div class="imp-res"><h2 style="font-size:17px">결과 비교</h2><div id="impResBody">${P.res}</div>
<div class="row"><button class="btn pri" id="impApply" ${P.changed ? '' : 'disabled'}>이 조정을 사업에 적용</button><button class="btn" id="impReset" ${P.changed ? '' : 'disabled'}>조정 초기화</button></div>
<p class="note">공공임대 임대료 상한, 기금 지원 한도, 보조금 협의 가능 여부는 실제 협의 결과에 따라 달라집니다.</p></div></div>`;
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset || !t.dataset.lev) return;
  const L = LEVERS.find(x => x.k === t.dataset.lev);
  ADJ[L.k] = L.tg ? t.checked : parseFloat(t.value);
  if (!L.tg) { const sp = $('lv-' + L.k); if (sp) sp.textContent = fmtLev(L, ADJ[L.k]); }
  clearTimeout(impRefresh._t); impRefresh._t = setTimeout(impRefresh, 50);
}, true);
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.lev && e.target.type === 'checkbox') impRefresh(); }, true);
document.addEventListener('click', e => {
  const s = e.target.closest('[data-solve]'); if (s) { ADJ[s.dataset.solve] = parseFloat(s.dataset.v); renderImprove(); const n = document.querySelector(`[data-lev="${s.dataset.solve}"]`); if (n) n.focus(); return; }
  if (e.target.id === 'impReset') { ADJ = { ...ADJ0 }; renderImprove(); }
  if (e.target.id === 'impApply') { S = adjState(ADJ); ADJ = { ...ADJ0 }; buildFields(); fillFields(); update(); renderImprove(); toast('조정한 값을 사업에 적용했습니다. 재원·총사업비·운영 가정 탭에 반영됐습니다.'); }
  const sb = e.target.closest('.subtabs [data-sub]'); if (sb) {
    document.querySelectorAll('.subtabs [data-sub]').forEach(b => b.setAttribute('aria-selected', b === sb));
    $('v-ev').classList.toggle('imp', sb.dataset.sub === 'imp');
    if (sb.dataset.sub === 'imp') renderImprove(); else drawEv();
  }
});

// ---------- 문서로 자동 입력 (Gemini) ----------
let DOC = null, hasGemini = false;
const DOC_LBL = { hh: '총 세대수', site_area: '대지면적', name: '사업명', sgg: '시군', umd: '읍면동', addr: '상세 주소', type: '공급 유형', constr: '공사 기간', floor: '최고 층수', direct_won: '직접공사비', design_won: '설계비', supervision_won: '감리비', other_won: '부대비(인건비·관리비 등)', contingency_won: '예비비', land_won: '토지비', fincost_won: '건설 중 금융비용', gov_won: '국고 보조', loc_won: '지방비 보조·출자', inv_won: '주택도시기금 출자', loan_won: '주택도시기금 융자', ink_won: '지자체 현물출자', bond_won: '공사채 발행', loan_rate_pct: '기금 융자 금리', other_annual_won: '상가·부대시설 연 임대수입' };
const fileB64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
const fileText = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsText(f); });
const xmlText = xml => xml.replace(/<\/hp:tc>|<\/w:tc>/g, ' | ').replace(/<\/hp:tr>|<\/w:tr>/g, '\n').replace(/<\/hp:p>|<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');
async function docPayload(f) {
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (ext === 'hwp') throw new Error('한글(.hwp) 파일은 바로 읽을 수 없습니다. 한글에서 "다른 이름으로 저장"으로 HWPX나 PDF로 저장해 올려 주세요.');
  if (ext === 'pdf') { if (f.size > 3e6) throw new Error('PDF가 3MB를 넘습니다. 필요한 쪽만 따로 저장해 올려 주세요.'); return { name: f.name, mime: 'application/pdf', data: await fileB64(f) }; }
  if (ext === 'xlsx' || ext === 'xls') {
    const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs');
    const wb = XLSX.read(await f.arrayBuffer());
    return { name: f.name, text: wb.SheetNames.map(n => `## 시트: ${n}\n` + XLSX.utils.sheet_to_csv(wb.Sheets[n], { blankrows: false })).join('\n\n') };
  }
  if (ext === 'hwpx' || ext === 'docx') {
    const JSZip = (await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm')).default;
    const z = await JSZip.loadAsync(await f.arrayBuffer());
    const names = Object.keys(z.files).filter(n => ext === 'hwpx' ? /^Contents\/section\d+\.xml$/i.test(n) : n === 'word/document.xml').sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (!names.length) throw new Error('문서 본문을 찾지 못했습니다.');
    let t = ''; for (const n of names) t += xmlText(await z.file(n).async('string')) + '\n';
    return { name: f.name, text: t };
  }
  return { name: f.name, text: await fileText(f) };
}
function docRows(res) {
  const F = {}; (res.fields || []).forEach(x => { if (x && x.key && x.value !== '' && x.value != null) F[x.key] = x; });
  const num = k => F[k] ? parseFloat(String(F[k].value).replace(/[^\d.\-]/g, '')) : NaN;
  const rows = [], add = (key, lbl, cur, val, set) => rows.push({ key, lbl, cur, val, set, quote: F[key] ? F[key].quote || '' : '', on: String(cur) !== String(val) });
  if (F.name) add('name', DOC_LBL.name, S.meta.name, F.name.value, s => { s.meta.name = F.name.value; });
  if (F.sgg) { const g = GW.find(g => String(F.sgg.value).includes(g[1].slice(0, 2))); if (g) add('sgg', DOC_LBL.sgg, (GW.find(x => x[0] === S.meta.lawd) || [])[1], g[1], s => { s.meta.lawd = g[0]; if (s._blank) delete s._blank['meta.lawd']; }); }
  if (F.umd) add('umd', DOC_LBL.umd, S.meta.umd, F.umd.value, s => { s.meta.umd = String(F.umd.value).trim(); });
  if (F.addr) add('addr', DOC_LBL.addr, S.meta.addr, F.addr.value, s => { s.meta.addr = F.addr.value; });
  if (F.type && FE.TYPE_NAME[F.type.value]) add('type', DOC_LBL.type, FE.TYPE_NAME[S.meta.type], FE.TYPE_NAME[F.type.value], s => { s.meta.type = F.type.value; const d = FE.DUTY[s.meta.type]; if (d) s.meta.period = d >= 50 ? 50 : 30; });
  if (!isNaN(num('constr'))) add('constr', DOC_LBL.constr, S.meta.constr + '년', num('constr') + '년', s => { s.meta.constr = Math.max(1, Math.round(num('constr'))); });
  if (!isNaN(num('site_area'))) add('site_area', '대지면적', n0(S.cost.siteArea || 0) + '㎡', n0(num('site_area')) + '㎡', s => { s.cost.siteArea = num('site_area'); });
  if (!isNaN(num('floor'))) add('floor', DOC_LBL.floor, S.meta.floor + '층', num('floor') + '층', s => { s.meta.floor = Math.round(num('floor')); });
  if (res.units && res.units.length) {
    const hhDoc = num('hh'), seen = {};
    let U2 = res.units.filter(u => u && u.e > 0).filter(u => { const k = u.e + '|' + (u.s || ''); if (seen[k]) return false; seen[k] = 1; return true; });
    if (U2.length === 1 && !(U2[0].n > 0) && hhDoc > 0) U2[0].n = hhDoc;   // 타입이 하나인데 세대수가 따로 적힌 경우
    U2 = U2.filter(u => u.n > 0);
    if (U2.length) add('units', '세대 타입', S.units.map(u => `${u.t} ${u.e}㎡ ${u.n}세대`).join(', '), U2.map(u => `${u.t || Math.round(u.e) + '형'} ${u.e}㎡(공급 ${u.s || '?'}㎡) ${u.n}세대`).join(', '),
      s => { s.units = U2.map((u, i) => ({ ...(S.units[i] || S.units[0]), t: /\d/.test(u.t || '') ? u.t : Math.round(u.e) + '형', e: +u.e, s: +(u.s || u.e * 1.4), n: Math.round(u.n), b: +(u.b || 0), cnt: 0 })); });
  }
  const W = k => num(k), M6 = v => Math.round(v / 1e6 * 100) / 100;
  const direct = !isNaN(W('direct_won')) ? W('direct_won') : S.cost.direct * M;
  const money = (k, path) => { if (isNaN(W(k))) return; add(k, DOC_LBL[k], eokTxt(getP(path) * M), eokTxt(W(k)), s => { const p = path.split('.'); s[p[0]][p[1]] = M6(W(k)); }); };
  money('direct_won', 'cost.direct');
  const pctOf = (k, path, base) => { if (isNaN(W(k))) return; const v = W(k) / base * 100; add(k, DOC_LBL[k] + ' (비율로 입력)', (+getP(path)).toFixed(2) + '%', `${eokTxt(W(k))} → ${v.toFixed(2)}%`, s => { const p = path.split('.'); s[p[0]][p[1]] = +v.toFixed(3); }); };
  pctOf('design_won', 'cost.designP', direct); pctOf('supervision_won', 'cost.superP', direct); pctOf('other_won', 'cost.otherP', direct);
  const subs = [W('design_won'), W('supervision_won'), W('other_won')].map(v => isNaN(v) ? 0 : v).reduce((a, b) => a + b, 0);
  pctOf('contingency_won', 'cost.contP', direct + subs);
  money('land_won', 'cost.land'); money('fincost_won', 'cost.finCost');
  if (!isNaN(W('direct_won'))) {   // 사업비 내역이 있는 문서인데 빠진 항목은 0으로 (기본 예시값이 남지 않게)
    [['design_won', 'cost.designP', '%'], ['supervision_won', 'cost.superP', '%'], ['other_won', 'cost.otherP', '%'], ['contingency_won', 'cost.contP', '%'], ['fincost_won', 'cost.finCost', '']].forEach(([k, path, u]) => {
      if (!isNaN(W(k)) || !getP(path)) return;
      add(k + '_zero', DOC_LBL[k], u ? (+getP(path)).toFixed(2) + '%' : eokTxt(getP(path) * M), '문서에 없음 → 0', s => { const p = path.split('.'); s[p[0]][p[1]] = 0; });
    });
  }
  money('gov_won', 'fin.gov'); money('loc_won', 'fin.loc'); money('inv_won', 'fin.inv'); money('loan_won', 'fin.loan'); money('ink_won', 'fin.ink'); money('bond_won', 'fin.bond');
  if (!isNaN(num('loan_rate_pct'))) add('loan_rate_pct', DOC_LBL.loan_rate_pct, S.fin.loanRate + '%', num('loan_rate_pct') + '%', s => { s.fin.loanRate = num('loan_rate_pct'); });
  money('other_annual_won', 'op.other');
  return rows;
}
function docOpen() {
  $('docBody').innerHTML = `<p class="note" style="margin-top:0">사업계획서·검토보고서·내역서를 올리면 AI(Claude, 없으면 Gemini)가 사업명, 위치, 세대 타입, 공사비, 재원을 찾아 줍니다. 찾은 값은 바로 들어가지 않고, 아래에서 확인한 뒤 고른 항목만 적용됩니다.</p>
<div class="doc-drop" id="docDrop">PDF · 엑셀(xlsx) · 한글(hwpx) · 워드(docx) 파일을 여기에 끌어다 놓거나 "파일 고르기"를 누르세요.</div>
${hasGemini ? '' : '<p class="warn">서버에 문서 읽기용 AI 키(ANTHROPIC_API_KEY 또는 GEMINI_API_KEY)가 아직 없습니다. 관리자가 Vercel 환경변수에 넣어야 쓸 수 있습니다.</p>'}
<p class="note">Claude API로 보낸 문서는 기본적으로 모델 학습에 쓰이지 않습니다. Gemini 무료 키로 처리되면 구글이 서비스 개선에 쓸 수 있으니, 대외비 문서는 Claude 키나 결제가 연결된 키로만 처리하세요.</p>`;
  $('docApply').hidden = true; $('docDlg').classList.add('on'); $('docPick').focus();
}
async function docRun(f) {
  $('docBody').innerHTML = `<p><span class="spin"></span><b>${f.name}</b> 읽는 중… (보통 10~40초)</p>`;
  $('docApply').hidden = true;
  try {
    const payload = await docPayload(f);
    const res = await api('/api/extract', { method: 'POST', body: JSON.stringify(payload) });
    DOC = { rows: docRows(res), res, name: f.name };
    if (!DOC.rows.length) { $('docBody').innerHTML = `<p class="warn">「${f.name}」에서 입력할 만한 값을 찾지 못했습니다.</p>`; return; }
    $('docBody').innerHTML = `<p class="note" style="margin-top:0">「${f.name}」에서 찾은 값입니다 (${res.model}). 근거 문장을 보고 맞는 항목만 체크된 채로 두세요.</p>
<div class="scroll"><table id="docTbl"><thead><tr><th></th><th>항목</th><th>지금 값</th><th>문서 값</th><th>근거 (문서 원문)</th></tr></thead><tbody>${DOC.rows.map((r, i) => `<tr class="${r.on ? '' : 'same'}"><td><input type="checkbox" data-docrow="${i}" ${r.on ? 'checked' : ''} aria-label="${r.lbl} 적용" style="width:18px;min-height:18px"></td><td>${r.lbl}</td><td>${r.cur ?? ''}</td><td><b>${r.val}</b></td><td class="q">${(r.quote || '').replace(/</g, '&lt;')}</td></tr>`).join('')}</tbody></table></div>
${(res.notes || []).length ? `<div class="warn info" style="margin-top:12px"><b>참고</b><br>${res.notes.map(n => String(n).replace(/</g, '&lt;')).join('<br>')}</div>` : ''}
<p class="note">시세·임대 조건·운영 가정은 문서 대신 시세 조사 탭과 기본값을 씁니다. 적용 뒤에도 각 탭에서 고칠 수 있습니다.</p>`;
    $('docApply').hidden = false; $('docApply').focus();
  } catch (e) {
    $('docBody').innerHTML = `<p class="warn">${!hasServer || !e.status && /fetch|Failed|NetworkError/i.test(e.message) ? '문서 자동 입력은 정식 사이트(배포 후)에서만 됩니다.' : e.message}</p>`;
  }
}
$('btnDoc').addEventListener('click', docOpen);
$('docPick').addEventListener('click', () => $('docFile').click());
$('docClose').addEventListener('click', () => $('docDlg').classList.remove('on'));
$('docDlg').addEventListener('keydown', e => { if (e.key === 'Escape') $('docDlg').classList.remove('on'); });
$('docFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) docRun(f); });
$('docDlg').addEventListener('dragover', e => { e.preventDefault(); const d = $('docDrop'); if (d) d.classList.add('on'); });
$('docDlg').addEventListener('dragleave', () => { const d = $('docDrop'); if (d) d.classList.remove('on'); });
$('docDlg').addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) docRun(f); });
$('docApply').addEventListener('click', () => {
  if (!DOC) return;
  const s = clone(S); let n = 0;
  document.querySelectorAll('[data-docrow]').forEach(c => { if (c.checked) { DOC.rows[+c.dataset.docrow].set(s); n++; } });
  if (!n) { toast('적용할 항목을 하나 이상 고르세요.'); return; }
  S = s; SV = null; buildFields(); fillFields(); unitTable(); update(); loadUmd(S.meta.lawd);
  $('docDlg').classList.remove('on'); toast(`문서에서 ${n}개 항목을 넣었습니다. 시세 조사부터 차례로 확인하세요.`);
});

// ---------- 지역별 추천 사업안: 시군 시세에 맞춰 유형·주력 평형을 바꿔 가며 최선안 탐색 ----------
const REC_E = [26, 36, 46, 59];                 // 후보 주력 평형(주거전용㎡)
const REC_T = ['tong', 'happy'];                // 후보 공급 유형: 시세 연동 신규 공급 유형 (국민·영구는 통합공공임대로 일원화)
function mktFor(rows, e, r) {
  const band = S.survey.band, trim = S.survey.trim / 100;
  let a = rows.filter(x => x.area > 0 && Math.abs(x.area - e) <= band).map(x => x.deposit + (r > 0 ? x.monthly * 12 / r : 0)).sort((p, q) => p - q);
  const n0_ = a.length, cut = Math.floor(a.length * trim); if (a.length - 2 * cut >= 3) a = a.slice(cut, a.length - cut);
  return { cnt: n0_, conv: a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0 };
}
const REC_OPT = Object.assign({ max: 60, dem: 30, fund: true, dscr: 0 }, store.get('fs-recopt', {}));   // 한 평형 최대 비율(%), 수요 한도(1년 거래 건수 대비 %)
// 정부·지자체 지원 제안 기준 (그해 공모 지침·협약에 맞게 화면에서 고침)
const SUP0 = { unit: 11167, invP: 39, loanP: 41, pyR: 0.5355, special: 800, locMatch: 100, locCap: 8000, genLoan: 0, landInKind: false };
const SUP = Object.assign({}, SUP0, store.get('fs-recsup', {}));
const pyOf = e => Math.round(e * SUP.pyR * 10) / 10;            // 기준평형(평): 전용 31㎡ → 16.6평 비율
function supportFor(units, landM) {                               // 백만원 단위로 돌려줌
  const baseCost = units.reduce((a, u) => a + u.n * pyOf(u.e) * SUP.unit / 1000, 0);   // 기준사업비 = 호수 × 기준평형 × 평당 단가
  const inv = baseCost * SUP.invP / 100, loanPub = baseCost * SUP.loanP / 100, nH = units.reduce((a, u) => a + u.n, 0);
  return { baseCost, inv: Math.round(inv), loan: Math.round(loanPub + SUP.genLoan * nH), gov: SUP.special, loc: Math.round(Math.min(inv * SUP.locMatch / 100, SUP.locCap)), ink: SUP.landInKind ? landM : 0 };
}
function applySupport(s) { const p = supportFor(s.units, s.cost.land); s.fin.inv = p.inv; s.fin.loan = p.loan; s.fin.gov = p.gov; s.fin.loc = p.loc; s.fin.ink = p.ink; s._sup = p; return s; }
function recState(code, land, t, mix) {   // mix: [{e, sz, b, mk, n}]
  const U0 = S.units, eA = U0.reduce((a, u) => a + u.e * u.n, 0) || 1, s = clone(S);
  s.meta.lawd = code; s.meta.umd = ''; s.meta.addr = ''; s.meta.type = t; s.meta.period = Math.max(s.meta.period, FE.DUTY[t] >= 50 ? 50 : 30); s.eval.exit = 'hold'; rgCoef(s, code); landSet(s, land);
  s.units = mix.map(m => ({ ...U0[0], t: `${m.e}형`, e: m.e, s: m.sz, n: m.n, b: m.b, mkt: Math.round(m.mk.conv), cnt: m.mk.cnt }));
  const eT = mix.reduce((a, m) => a + m.n * m.e, 0);
  if (REC_OPT.fund) applySupport(s);
  else ['gov', 'loc', 'inv', 'loan'].forEach(k => { s.fin[k] = Math.round(S.fin[k] * eT / eA); });   // 지원 단가는 평당 단가 × 평형 → 전용면적 합계에 비례
  return s;
}
// 재원 구성 최적화: 지원은 제안 기준의 최대치로 받고, 기금 융자(한도 안)·공사채·자체자금 비중을 조정
function fundOpt(s0) {
  const L0 = s0.fin.loan, K = S.corp, bondCap = Math.max(0, K.net * 4 - K.bondBal);   // 공사채: 순자산 4배 이내(지방공기업법 시행령 제62조 기준)
  const base = FE.run(s0);
  let best = { s: s0, R: base };
  const okD = R => !REC_OPT.dscr || (R.Ev.minDSCR === null || R.Ev.minDSCR >= REC_OPT.dscr);
  for (let i = 0; i <= 20; i++) {
    const L = L0 * i / 20;
    const s1 = clone(s0); s1.fin.loan = Math.round(L); s1.fin.bond = 0;
    const own0 = FE.run(s1).Fd.own / M;                       // 사채 없이 남는 공사 자체자금(백만원)
    const bMax = Math.max(0, Math.min(bondCap, own0));
    for (let j = 0; j <= 10; j++) {
      const s = clone(s1); s.fin.bond = Math.round(bMax * j / 10);
      const R = FE.run(s);
      if (R.Fd.own < -1e6 || !okD(R)) continue;
      if (!best.ok || R.Ev.npvEq > best.R.Ev.npvEq) best = { s, R, ok: true };
    }
  }
  const sl = clone(best.s); const hadInk = sl.fin.ink >= sl.cost.land; sl.fin.ink = Math.max(sl.fin.ink, sl.cost.land);   // 토지 현물출자를 받으면?
  const landGain = !hadInk && sl.cost.land > 0 ? FE.run(sl).Ev.npvEq - best.R.Ev.npvEq : 0;
  return { s: best.s, R: best.R, base, ok: !!best.ok, landGain, bondCap };
}
function recCalc(code, rows, land, opt = {}) {   // opt.noCur: 지금 세대 구성은 비교용으로만 (사업지 추천)
  if (!rows) return { none: true };
  const U0 = S.units, hh0 = U0.reduce((a, u) => a + u.n, 0) || 1, eA = U0.reduce((a, u) => a + u.e * u.n, 0) || 1;
  const supply0 = U0.reduce((a, u) => a + u.s * u.n, 0), sR = supply0 / eA, bR = U0.reduce((a, u) => a + u.b * u.n, 0) / eA;
  const yr = 12 / Math.max(1, S.survey.months), maxK = Math.max(1, Math.floor(REC_OPT.max / 10));
  const sizes = REC_E.map(e => ({ e, sz: Math.round(e * sR * 10) / 10, b: Math.round(e * bR * 10) / 10, mk: mktFor(rows, e, S.rent.rate / 100) })).filter(x => x.mk.cnt >= 5);
  const perE = sizes.map(x => ({ e: x.e, ...x.mk }));
  const ev = (t, mix) => { const s = recState(code, land, t, mix), R = FE.run(s), n = mix.reduce((a, m) => a + m.n, 0); return { t, mix, n, npv: R.Ev.npvEq, irr: R.Ev.irrEq, pay: R.Ev.payback ? R.Ev.payback - R.Ev.Cy : null, rent: R.Rn.annual / 12 / n }; };
  let best = null, bestSingle = null, tried = 0, blocked = 0;
  // 면적 비율을 10% 단위로 나눠 모든 평형 구성을 계산 (한 평형 최대 비율·수요 한도 안에서)
  const walk = (i, left, acc) => {
    if (i === sizes.length - 1) { if (left > maxK) return; tryMix([...acc, left]); return; }
    for (let k = 0; k <= Math.min(left, maxK); k++) walk(i + 1, left - k, [...acc, k]);
  };
  const tryMix = shares => {
    const mix = [];
    for (let i = 0; i < sizes.length; i++) if (shares[i]) {
      const x = sizes[i], n = Math.round(supply0 * shares[i] / 10 / x.sz);
      if (n < 1) return;
      if (n > x.mk.cnt * yr * REC_OPT.dem / 100) { blocked++; return; }       // 그 평형 1년 거래 대비 너무 많이 공급하면 제외
      mix.push({ ...x, n, share: shares[i] * 10 });
    }
    if (!mix.length) return;
    for (const t of REC_T) {
      const r = ev(t, mix); tried++;
      if (!best || r.npv > best.npv) best = r;
      if (mix.length === 1 && (!bestSingle || r.npv > bestSingle.npv)) bestSingle = r;
    }
  };
  if (sizes.length) walk(0, 10, []);
  // 현재 세대 구성도 후보로
  const mks = U0.map(u => mktFor(rows, u.e, S.rent.rate / 100));
  let cur = null;
  if (mks.every(m => m.cnt >= 3)) for (const t of REC_T) {
    const s = clone(S); s.meta.lawd = code; s.meta.umd = ''; s.meta.addr = ''; s.meta.type = t; s.meta.period = Math.max(s.meta.period, 30); s.eval.exit = 'hold'; rgCoef(s, code); landSet(s, land); if (REC_OPT.fund) applySupport(s);
    s.units.forEach((u, i) => { u.mkt = Math.round(mks[i].conv); u.cnt = mks[i].cnt; });
    const R = FE.run(s), r = { t, s, cur: true, mix: U0.map((u, i) => ({ e: u.e, sz: u.s, n: u.n, mk: mks[i] })), n: hh0, npv: R.Ev.npvEq, irr: R.Ev.irrEq, pay: R.Ev.payback ? R.Ev.payback - R.Ev.Cy : null, rent: R.Rn.annual / 12 / hh0 };
    tried++; if (!cur || r.npv > cur.npv) cur = r;
  }
  if (cur && !opt.noCur && (!best || cur.npv >= best.npv)) best = cur;
  if (!best) return { none: true, blocked };
  if (!best.s) best.s = recState(code, land, best.t, best.mix);
  if (REC_OPT.fund) {
    const fo = fundOpt(best.s);
    if (fo.ok) { best.fundBase = best.npv; best.s = fo.s; best.npv = fo.R.Ev.npvEq; best.irr = fo.R.Ev.irrEq; best.pay = fo.R.Ev.payback ? fo.R.Ev.payback - fo.R.Ev.Cy : null; best.dscr = fo.R.Ev.minDSCR; best.landGain = fo.landGain; best.own = fo.R.Fd.own; }
    else best.fundFail = true;
  }
  const main = best.mix.slice().sort((a, b) => b.n - a.n)[0];
  best.e = main.e; best.mk = main.mk;
  const deep = perE.slice().sort((a, b) => b.cnt - a.cnt)[0], rich = perE.slice().sort((a, b) => b.conv / b.e - a.conv / a.e)[0];
  return { best, bestSingle, cur, tried, blocked, perE, deep, rich };
}
function recWhy(x) {
  const b = x.best, nm = FE.TYPE_NAME[b.t], parts = [];
  const byM2 = x.perE.slice().sort((p, q) => q.conv / q.e - p.conv / p.e).map(m => `${m.e}㎡ ${n0(m.conv / m.e)}만`).join(' > ');
  if (byM2) parts.push(`㎡당 전세 환산 시세: ${byM2}.`);
  if (b.cur) parts.push('지금 세대 구성을 유지하는 편이 가장 낫습니다.');
  else parts.push(`한 평형 최대 ${REC_OPT.max}%, 평형별 공급은 1년 거래의 ${REC_OPT.dem}% 이내 조건에서 손익이 가장 큰 구성입니다.`);
  if (x.bestSingle && !b.cur && b.mix.length > 1) { const d = b.npv - x.bestSingle.npv; parts.push(`한 평형만 짓는 최선안(${x.bestSingle.mix[0].e}㎡)보다 ${d >= 0 ? eok(d) + ' 낫습니다' : eok(-d) + ' 불리하지만 수요 한도 때문에 섞었습니다'}.`); }
  const d0 = x.base.thin ? NaN : b.npv - x.base.npv;
  parts.push(`공급 유형은 ${iGa(nm)} 유리합니다${isFinite(d0) && Math.abs(d0) >= 5e6 ? ` (지금 사업안보다 ${d0 >= 0 ? eok(d0) + ' 개선' : eok(-d0) + ' 불리'})` : ''}.`);
  if (REC_OPT.fund && b.s._sup) {
    const p = b.s._sup;
    parts.push(`지원 제안: 기준사업비 ${eokTxt(p.baseCost * M)}(호수 × 기준평형 × 평당 ${n0(SUP.unit)}천원) 기준 국비 출자 ${SUP.invP}% ${eokTxt(p.inv * M)}, 기금 융자 ${SUP.loanP}%${SUP.genLoan ? ' + 호당 ' + eokTxt(SUP.genLoan * M) : ''} 한도 ${eokTxt(p.loan * M)}, 도비 ${SUP.locMatch}% 매칭 ${eokTxt(p.loc * M)}${p.loc >= SUP.locCap ? '(상한)' : ''}, 특화시설 국비 ${eokTxt(p.gov * M)}${SUP.landInKind ? `, 토지 현물출자 ${eokTxt(p.ink * M)}` : ''}.`);
  }
  if (REC_OPT.fund && b.fundBase !== undefined) {
    const F = b.s.fin, d = b.npv - b.fundBase;
    parts.push(`재원은 기금 융자 ${eokTxt(F.loan * M)}(금리 ${F.loanRate}%)·공사채 ${eokTxt(F.bond * M)}(${F.bondRate}%)로 공사 자체자금을 ${eokTxt(Math.max(0, b.own))}까지 줄이는 구성이 가장 낫습니다${Math.abs(d) >= 5e6 ? ` (융자를 한도까지만 쓰고 사채를 안 쓸 때보다 ${eok(d)} 개선)` : ''}. 빌린 돈 금리가 할인율 ${S.eval.disc}%보다 낮기 때문입니다${b.dscr !== null && b.dscr !== undefined && b.dscr < 1 ? `. 다만 1년 빚 갚을 여력이 ${b.dscr.toFixed(2)}배라 매년 현금은 모자랍니다` : ''}.`);
    if (b.landGain > 5e6) parts.push(`토지를 도·시 현물출자로 받으면 손익이 ${eok(b.landGain)} 더 좋아집니다(협의 필요).`);
  } else if (b.fundFail) parts.push(`1년 빚 갚을 여력 ${REC_OPT.dscr}배 조건을 맞추는 재원 구성이 없어 지금 재원 비율을 썼습니다.`);
  if (b.npv < 0) parts.push('그래도 손해라 무상 지원 확대나 융자 축소가 함께 필요합니다.');
  return parts.join(' ');
}
function rgRecDraw() {
  if (!RG || !RG.rec) { $('rgRecSum').innerHTML = ''; $('rgRec').innerHTML = ''; return; }
  const L = RG.rec.filter(x => !x.none).sort((a, b) => b.best.npv - a.best.npv), none = RG.rec.filter(x => x.none);
  const rec = L.filter(x => payReal(x.best.pay, x.best.s.meta.period)), top = L.find(x => x.best.mk.cnt >= 10) || L[0];
  const ctl = `<div class="row" style="margin:0 0 12px;gap:14px"><label style="display:flex;gap:6px;align-items:center">한 평형 최대 <input type="text" inputmode="decimal" id="recMax" value="${REC_OPT.max}" style="width:4.5em;min-height:34px;text-align:right">%</label><label style="display:flex;gap:6px;align-items:center">평형별 공급 ≤ 1년 거래의 <input type="text" inputmode="decimal" id="recDem" value="${REC_OPT.dem}" style="width:4.5em;min-height:34px;text-align:right">%</label><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="recFund" ${REC_OPT.fund ? 'checked' : ''} style="width:18px;min-height:18px"> 재원 구성도 최적화</label><label style="display:flex;gap:6px;align-items:center">1년 빚 갚을 여력 ≥ <input type="text" inputmode="decimal" id="recDscr" value="${REC_OPT.dscr}" style="width:4em;min-height:34px;text-align:right">배</label><button class="btn sm" id="recRe">다시 계산</button></div>
<details class="guide" style="margin:0 0 12px"><summary>지원 제안 기준 (그해 공모 지침·협약에 맞게 고치세요)</summary>
<div class="grid3" style="margin-top:10px">${[['unit', '평당 지원단가 (천원/평)'], ['invP', '국비(기금) 출자 비율 (%)'], ['loanP', '기금 융자 비율 (%)'], ['pyR', '기준평형 계수 (평 ÷ 전용㎡)'], ['special', '특화시설 국비 지원금 (백만원)'], ['locMatch', '도비 매칭 (국비 출자 대비 %)'], ['locCap', '도비 상한 (백만원)'], ['genLoan', '일반 기금 융자 추가 (호당 백만원)']].map(([k, l]) => `<label style="display:block">${l}<input type="text" inputmode="decimal" data-sup="${k}" value="${SUP[k]}" style="margin-top:4px;text-align:right"></label>`).join('')}
<label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-sup="landInKind" ${SUP.landInKind ? 'checked' : ''} style="width:18px;min-height:18px"> 토지를 도·시 현물출자로 받는 협의안</label></div>
<p class="note">기본값: 국토부 ′26년 하반기 특화주택 공모 설명회(평당 11,167천원, 출자 39%·융자 41%, 전용 31㎡ = 16.6평), 강원형 청년 채움 도비 상한 80억, 특화시설 국비 최대 8억. 일반 기금 융자(호당 5,500만원 등)는 공모 융자와 중복될 수 있어 기본 0입니다.</p></details>`;
  $('rgRecSum').innerHTML = ctl + `<div class="rgsum"><div class="${rec.length ? 'pos' : 'neg'}"><small>추천안으로 투자금 회수 가능</small><br><b>${rec.length}곳</b></div>${top ? `<div><small>가장 나은 추천안 (거래 10건 이상)</small><br><b>${top.name}</b> <span class="note">${FE.TYPE_NAME[top.best.t]} ${top.best.mix.map(m => m.e + '㎡ ' + m.n).join('·')}세대 · ${eok(top.best.npv)}</span></div>` : ''}</div>`
    + `<p class="note" style="margin-top:0">시군마다 26·36·46·59㎡ 평형을 면적 10% 단위로 섞은 모든 구성 × 공급 유형 2가지(통합공공임대·행복주택), 그리고 지금 세대 구성까지 계산해 공사 손익이 가장 큰 평형 구성을 고르고, 재원은 아래 지원 기준으로 받을 수 있는 국비 출자·기금 융자·도비 매칭·특화시설 국비를 평형 구성에 맞춰 다시 계산하고, 융자·공사채·자체자금 비중을 손익이 가장 좋게 맞췄습니다(공사채는 순자산 4배 이내). 주택공급면적 합계는 지금 사업과 같게 두고, 국비·기금 지원은 실제 기준(평당 단가 × 평형)처럼 전용면적 합계에 비례하게 잡았습니다.</p>`;
  const head = '<thead><tr><th>시군</th><th>추천 사업안</th><th class="n">세대당 월 임대료</th><th>최종 손익 (공사)</th><th class="n">투자금 회수</th><th>판단 근거</th><th></th></tr></thead>';
  const mx = Math.max(1, ...L.map(x => Math.abs(x.best.npv)));
  $('rgRec').innerHTML = head + '<tbody>' + L.map(x => { const b = x.best; return `<tr class="${payReal(b.pay, b.s.meta.period) ? 'ok' : ''}"><td><b>${x.name}</b>${b.mk.cnt < 10 ? ' <small style="color:#b86e00">⚠ 거래 적음</small>' : ''}</td><td class="plan"><b>${FE.TYPE_NAME[b.t]} · 총 ${b.n}세대</b>${b.cur ? '지금 세대 구성 유지: ' : ''}${b.mix.map(m => `${m.e}㎡ ${m.n}세대`).join(' · ')}<small style="display:block;color:var(--mute);margin-top:4px;white-space:normal;max-width:260px">재원 · 국비 보조 ${eokTxt(b.s.fin.gov * M)} · 국비(기금) 출자 ${eokTxt(b.s.fin.inv * M)} · 도비 ${eokTxt(b.s.fin.loc * M)}${b.s.fin.ink ? ` · 토지 현물 ${eokTxt(b.s.fin.ink * M)}` : ''} · 융자 ${eokTxt(b.s.fin.loan * M)} · 사채 ${eokTxt(b.s.fin.bond * M)}</small></td><td class="n">${won(b.rent)}</td>`
    + `<td><div style="display:flex;align-items:center;gap:8px"><div class="nbar"><i class="z"></i><i style="${b.npv >= 0 ? `left:50%;width:${b.npv / mx * 50}%;background:var(--ok)` : `right:50%;width:${-b.npv / mx * 50}%;background:var(--mag)`}"></i></div><span style="color:${b.npv < 0 ? 'var(--mag)' : 'var(--ok)'}">${eok(b.npv)}</span></div></td>`
    + `<td class="n">${payTxt(b.pay, b.s.meta.period)}</td><td class="why">${recWhy(x)}</td><td><button class="btn sm pri" data-recapply="${x.base.code}">사업개요부터 적용</button></td></tr>`; }).join('')
    + none.map(x => `<tr><td>${x.name}</td><td colspan="6" class="note">후보 평형 거래가 적거나 수요 한도에 걸려 추천할 구성이 없습니다 (조회 기간을 24개월로 늘리거나 수요 한도를 높여 보세요)</td></tr>`).join('') + '</tbody>';
}
document.addEventListener('click', e => {
  const t = e.target.closest('.rgtabs [data-rgv]');
  if (t) { document.querySelectorAll('.rgtabs [data-rgv]').forEach(b => b.setAttribute('aria-selected', b === t)); $('rgSame').hidden = t.dataset.rgv !== 'same'; $('rgRecBox').hidden = t.dataset.rgv !== 'rec'; return; }
  const a = e.target.closest('[data-recapply]'); if (!a || !RG) return;
  const x = RG.rec.find(r => r.base.code === a.dataset.recapply); if (!x || x.none) return;
  const nm = x.name, b = x.best;
  S = clone(b.s); S.meta.name = `${nm} ${FE.TYPE_NAME[b.t]} ${b.mix.map(m => m.e).join('·')}㎡ ${b.n}세대 (추천 구성)`; SV = null; projId = null; store.set('fs-current-id', null);
  buildFields(); fillFields(); unitTable(); update(); loadUmd(S.meta.lawd); showLaw(false);
  goTab('ov'); toast(`${nm} 추천 사업안을 사업 개요부터 넣었습니다. 각 탭을 확인한 뒤 "사업 저장"을 누르세요.`);
});

document.addEventListener('click', e => {
  if (e.target.id !== 'recRe' || !RG || !RG.rowsBy) return;
  REC_OPT.max = Math.min(100, Math.max(10, parseFloat($('recMax').value) || 60)); REC_OPT.dem = Math.min(1000, Math.max(1, parseFloat($('recDem').value) || 30)); REC_OPT.fund = $('recFund').checked; REC_OPT.dscr = Math.max(0, parseFloat($('recDscr').value) || 0); store.set('fs-recopt', REC_OPT);
  document.querySelectorAll('[data-sup]').forEach(i => { SUP[i.dataset.sup] = i.type === 'checkbox' ? i.checked : (parseFloat(String(i.value).replace(/,/g, '')) || 0); }); store.set('fs-recsup', SUP);
  RG.rec = RG.out.map(o => ({ name: o.name, base: o, ...recCalc(o.code, RG.rowsBy[o.code], RG.landBy[o.code]) })); rgRecDraw(); toast('조건을 바꿔 추천 구성을 다시 계산했습니다.');
});

// ---------- 그래프 말풍선: 막대·곡선에 올리면 금액 표시 ----------
const tipEl = document.createElement('div'); tipEl.id = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl);
function tipShow(el, x, y) {
  tipEl.textContent = el.getAttribute('data-tip').replace(/&#10;/g, '\n'); tipEl.classList.add('on');
  const r = tipEl.getBoundingClientRect(); let l = x + 14, t = y + 14;
  if (l + r.width > innerWidth - 8) l = x - r.width - 14; if (t + r.height > innerHeight - 8) t = y - r.height - 14;
  tipEl.style.left = Math.max(8, l) + 'px'; tipEl.style.top = Math.max(8, t) + 'px';
}
const tipHide = () => tipEl.classList.remove('on');
document.addEventListener('mousemove', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) tipShow(el, e.clientX, e.clientY); else tipHide(); });
document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (!el) return; const r = el.getBoundingClientRect(); tipShow(el, r.left + r.width / 2, r.bottom); });
document.addEventListener('focusout', tipHide);
document.addEventListener('touchstart', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { const p = e.touches[0]; tipShow(el, p.clientX, p.clientY - 40); } else tipHide(); }, { passive: true });
addEventListener('scroll', tipHide, { passive: true });

// ---------- 쉬운 사용: 요약 띠·판정, 단계 이동, 숫자 움직임 ----------
const REDUCE = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const STEPS = ['ov', 'sv', 'rn', 'sl', 'tc', 'fd', 'ev'];
const STEP_NAME = { ov: '사업 개요', sv: '시세 조사', rn: '임대수입', sl: '분양 수입', tc: '총사업비', fd: '재원 조달', ev: '수익성' };
function goTab(v) { const b = document.querySelector(`.tabs button[data-v="${v}"]`); if (b) { b.click(); window.scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' }); } }
function renderStrip() {
  if (isBlank('meta.lawd') || isBlank('units') || isBlank('cost.direct')) {
    const todo = [isBlank('meta.lawd') && '시군구', isBlank('units') && '세대 타입', isBlank('cost.direct') && '직접공사비'].filter(Boolean).join(' · ');
    $('strip').innerHTML = `<span class="verdict mid" style="cursor:default">입력 전</span><div class="it"><small>먼저 넣을 것</small><b style="font-size:16px">${todo}</b></div>`;
    return;
  }
  if (R.ALL) return renderStripAll();
  const { C, Fd, Ev } = R, d = S.eval.disc / 100;
  let v, cls, why;
  const LI = lawIssues();
  if (LI.some(x => x.k === 'law')) { v = '법령상 불가'; cls = 'neg'; why = '분석 종료 시 처리(매각·분양전환)가 임대의무기간 규정에 맞지 않습니다. 계속 보유로 바꾸거나 경고 내용을 확인하세요.'; }
  else if (LI.some(x => x.k === 'period')) { v = '기간 재검토'; cls = 'mid'; why = '분석 기간이 임대의무기간보다 짧아 손익이 실제보다 좋게 나옵니다.'; }
  else if (Fd.own < 0) { v = '재원 초과'; cls = 'mid'; why = '재원 합계가 총사업비보다 많습니다. 재원 조달 탭을 확인하세요.'; }
  else if (Ev.npvEq >= 0 && Ev.irrEq !== null && Ev.irrEq >= d) { v = '사업성 양호'; cls = ''; why = '공사 관점 NPV가 0 이상이고 IRR이 할인율을 넘습니다.'; }
  else if (Ev.npvProj >= 0) { v = '재원 보완 필요'; cls = 'mid'; why = '사업 전체로는 수익이 나지만 공사 부담분은 손실입니다. 재정·기금 지원을 늘리거나 조건을 조정해 보세요.'; }
  else { v = '사업성 부족'; cls = 'neg'; why = '사업 전체 NPV도 0 미만입니다. 임대료·사업비·지원 조건을 다시 보세요.'; }
  const it = (l, val, c) => `<div class="it ${c || ''}"><small>${l}</small><b data-k="s-${l}">${val}</b></div>`;
  $('strip').innerHTML = `<button type="button" class="verdict ${cls}" id="verdict" title="${why}" aria-label="판정: ${v}. ${why} 수익성 탭으로 이동">${v}</button>`
    + it('총사업비', eok(C.TC)) + it('공사 자체자금', eok(Fd.own), Fd.own < 0 ? 'neg' : '')
    + it('공사 NPV', eok(Ev.npvEq), Ev.npvEq >= 0 ? 'pos' : 'neg') + it('공사 IRR', pct(Ev.irrEq), Ev.irrEq !== null && Ev.irrEq >= d ? 'pos' : 'neg')
    + it('투자금 회수', Ev.payback ? `운영 ${Ev.payback - Ev.Cy}년차` : '미회수', Ev.payback ? '' : 'neg')
    + (LI.length ? `<button type="button" class="lawflag" id="lawFlag">${LI.some(x => x.k === 'law') ? '⚠ 법령상 불가 계획' : '⚠ 분석 기간 확인'}</button>` : '');
}
document.addEventListener('click', e => { if (e.target.closest('#verdict')) goTab('ev'); });
const prevNum = {};
function tweenNums() {
  const re = /-?\d[\d,]*(\.\d+)?/;
  document.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k, txt = el.textContent, old = prevNum[k];
    prevNum[k] = txt;
    if (old === undefined || old === txt) return;
    el.classList.remove('chg'); void el.offsetWidth; el.classList.add('chg'); if (window.FX) FX.pop(el);
    const m = txt.match(re), om = old.match(re);
    if (REDUCE || !m || !om) return;
    const to = +m[0].replace(/,/g, ''), from = +om[0].replace(/,/g, ''), dec = m[1] ? m[1].length - 1 : 0, comma = m[0].includes(',') || Math.abs(to) >= 1000;
    if (!isFinite(to) || !isFinite(from) || from === to) return;
    const fmt = n => comma ? n.toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : n.toFixed(dec);
    const t0 = performance.now(), D = 420;
    const step = t => { const p = Math.min(1, (t - t0) / D), e2 = 1 - Math.pow(1 - p, 3); if (!el.isConnected) return; el.textContent = txt.replace(m[0], fmt(from + (to - from) * e2)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function enterView(v) {
  const sec = $('v-' + v); if (!sec) return;
  sec.classList.remove('enter'); void sec.offsetWidth; sec.classList.add('enter');
  clearTimeout(sec._et); sec._et = setTimeout(() => sec.classList.remove('enter'), 1300);
  if (window.FX) FX.view(sec);
  const i = STEPS.indexOf(v); $('progBar').style.width = (i < 0 ? 100 : (i + 1) / STEPS.length * 100) + '%';
}
STEPS.forEach((v, i) => {
  const sec = $('v-' + v); if (!sec) return;
  const nav = document.createElement('div'); nav.className = 'stepnav';
  nav.innerHTML = (i ? `<button type="button" class="btn" data-go="${STEPS[i - 1]}">이전 단계</button>` : '')
    + (i < STEPS.length - 1 ? `<button type="button" class="btn pri nx" data-go="${STEPS[i + 1]}">다음 단계: ${STEP_NAME[STEPS[i + 1]]}</button>` : `<button type="button" class="btn pri nx" id="btnSave2">사업 저장</button>`);
  sec.after(nav);   // 단계 이동 단추는 탭 영역 밖(바로 아래)에 — 따라 내려오는 결과 패널(sticky)이 단추를 덮지 않게
});
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) goTab(g.dataset.go); if (e.target.id === 'btnSave2') saveProject(); });
// 안내 상자: 접어 두면 다음에도 접힌 채로
const guideState = store.get('fs-guide', {});
document.querySelectorAll('.view').forEach(sec => { const g = sec.querySelector('details.guide'); if (!g) return; if (guideState[sec.id] === 0) g.open = false; g.addEventListener('toggle', () => { guideState[sec.id] = g.open ? 1 : 0; store.set('fs-guide', guideState); }); });
let toastT;
function toast(t) { const el = $('toast'); el.innerHTML = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800); }
// ======================================================================
// 분양 수입 탭 + V월드 사업지 추천 탭
// ======================================================================
Object.assign(HOW, {
  'sale.mode': '임대만: 기존과 같습니다. 혼합: 각 타입 세대수에 분양 비율을 곱한 만큼 분양하고 나머지는 임대합니다. 사업비·재원 입력값은 "전체를 임대로 할 때" 기준이고, 임대분 공급면적 비율만큼만 임대 계산에 들어갑니다. 분양만: 재원(국고·기금 등)은 쓰지 않습니다.',
  'sale.share': '혼합일 때 전체 세대 중 분양 세대 비율. 타입마다 같은 비율로 나눕니다.',
  'sale.price': '분양가상한제 산식은 택지비 + 건축비(기본형건축비 + 가산비)입니다. 공공택지에서 공급하는 공동주택은 상한제 대상입니다. 주변 시세 방식은 3.3㎡당 시세 × 공급면적으로 계산합니다.',
  'sale.basic': '「분양가상한제 적용주택의 기본형건축비 및 가산비용」 고시의 지상층 건축비(주택공급면적 ㎡당, 천원). 2026.9.15 고시 기준 대표값(16~25층·전용 60~85㎡ 보도 기준)이 ㎡당 2,328천원입니다. 층수·면적별 표로 다시 확인하세요.',
  'sale.under': '지하층 건축비를 지상층 단가의 몇 %로 볼지. 고시의 지하층 건축비 표 값이 있으면 그 비율로 바꾸세요. 세대당 지하㎡(세대 타입 표)에 곱합니다.',
  'sale.addP': '건축비 가산비(구조형식·친환경·인텔리전트·법정초과 등)를 기본형건축비 대비 %로 넣습니다.',
  'sale.landAddP': '택지비 가산비(택지 관련 제세공과금, 기간이자 등)를 택지비 대비 %로 넣습니다. 택지비 자체는 총사업비 탭 값을 공급면적 비율로 나눠 씁니다.',
  'sale.mkt': '주변 신축 아파트의 공급면적 3.3㎡당 분양가·시세(만원). "분양권 거래로 시세 추정"은 최근 분양한 단지의 전매 거래가(분양가 + 웃돈)로, "아파트 매매 실거래로 시세 추정"은 기존 아파트 매매가로 추정합니다. 신규 분양가에는 분양권 쪽이 더 가깝습니다.',
  'sale.apply': '정한 분양가에 곱할 비율. 상한가보다 낮게 분양하거나(예: 90%) 민감도를 볼 때 씁니다.',
  'sale.pDep': '계약 시 받는 비율. 공사 첫해에 들어온다고 봅니다.',
  'sale.pMid': '중도금. 공사기간 동안 해마다 같은 금액으로 들어온다고 봅니다.',
  'sale.pBal': '잔금. 입주(준공 다음 해)에 들어온다고 봅니다. 계약금 + 중도금 + 잔금 = 100%가 되게 넣으세요.',
  'sale.rate0': '분양 공고 때 팔리는 비율. 나머지는 입주 때 할인해 판다고 봅니다.',
  'sale.unsoldDisc': '초기에 안 팔린 세대를 입주 때 몇 % 깎아 팔지.',
  'sale.sellP': '분양 대행·광고·모델하우스·분양보증 수수료 등. 들어온 분양대금에 비례해 나간다고 봅니다.',
  'sale.pfRate': '분양 대금이 사업비보다 늦게 들어와 모자라는 돈을 PF·사채로 빌린다고 보고 그 잔액에 매년 붙이는 이자율.',
  'sale.taxP': '분양 이익에 대한 법인세 등. 임대 계산처럼 반영하지 않으려면 0으로 두세요.'
});
LAW['sale.price'] = '주택법 제57조(주택의 분양가격 제한 등), 같은 법 시행령 제60조·제61조, 「공동주택 분양가격의 산정 등에 관한 규칙」';
LAW['sale.basic'] = '「분양가상한제 적용주택의 기본형건축비 및 가산비용」 국토교통부 고시 (2026.9.15 개정분부터 입주자모집 승인 신청분 적용)';

const SL_TXT = { rent: '임대만', mix: '혼합 (임대 + 분양)', sale: '분양만' };
function renderSl() {
  if (!$('v-sl')) return;
  const sp = FE.splitUnits(S), live = !!R.SL;
  const SL = R.SL || FE.sale(S, R.C, { sl: sp.sl, nS: S.units.map(u => u.n), nR: S.units.map(() => 0), fS: 1 });
  $('slOff').innerHTML = live ? '' : `<p class="warn info" style="margin-top:0">공급 방식이 <b>임대만</b>이라 이 탭은 수익성에 들어가지 않습니다. 아래는 <b>전부 분양한다면</b>의 참고값입니다. <button class="btn sm" data-salemode="mix" style="margin-left:6px">혼합으로 바꾸기</button> <button class="btn sm" data-salemode="sale">분양만으로 바꾸기</button></p>`;
  $('slBig').innerHTML = big([
    ['분양 세대', n0(SL.hh) + '세대'], ['분양 매출', eok(SL.rev)], ['분양분 사업비', eok(SL.costS)],
    ['분양 이익', eok(SL.profit), SL.profit >= 0 ? 'pos' : 'neg'], ['매출 대비 이익률', pct(SL.margin), SL.margin >= 0 ? 'pos' : 'neg'], ['최대 자금 부족', eok(SL.peak)]
  ]);
  const capPy = r => r.cap / (r.s / FE.PY), mktPy = r => r.mkt / (r.s / FE.PY);
  $('slTbl').innerHTML = `<thead><tr><th>타입</th><th class="n">분양 세대</th><th class="n">상한가 (세대)</th><th class="n">시세가 (세대)</th><th class="n">적용 분양가</th><th class="n">3.3㎡당</th></tr></thead><tbody>${SL.rows.map(r => `<tr><td>${r.t}</td><td class="n">${n0(r.n)}</td><td class="n">${eokTxt(r.cap)}<br><small style="color:var(--mute)">${n0(capPy(r) / 1e4)}만/3.3㎡</small></td><td class="n">${eokTxt(r.mkt)}<br><small style="color:var(--mute)">${n0(mktPy(r) / 1e4)}만/3.3㎡</small></td><td class="n"><b>${eokTxt(r.price)}</b></td><td class="n">${n0(r.py / 1e4)}만원</td></tr>`).join('')}</tbody>`;
  $('slCf').innerHTML = `<thead><tr><th>연도</th><th class="n">분양대금 유입</th><th class="n">사업비·경비</th><th class="n">이자</th><th class="n">순현금 (${U.grid})</th></tr></thead><tbody>${SL.lines.map(l => `<tr><td>${l.t}년차${l.t <= R.Ev.Cy ? ' (공사)' : ' (입주)'}</td><td class="n">${mil(l.inc)}</td><td class="n">${mil(l.out)}</td><td class="n">${mil(l.int || 0)}</td><td class="n${l.net < 0 ? ' neg' : ''}">${mil(l.net)}</td></tr>`).join('')}</tbody>`;
  const L = [], sl = sp.sl, sum = sl.pDep + sl.pMid + sl.pBal;
  if (Math.abs(sum - 100) > 0.01) L.push(['', `계약금·중도금·잔금 합이 ${sum}%입니다. 100%가 되게 고치세요.`, '']);
  const over = SL.rows.filter(r => r.n > 0 && r.price > r.cap * 1.0001);
  if (over.length) L.push(['', `${over.map(r => r.t).join(', ')} 분양가가 상한제 산식 금액보다 높습니다. 공공택지 등 분양가상한제 적용 주택이면 상한가를 넘겨 분양할 수 없습니다.`, '주택법 제57조']);
  const hi = SL.rows.filter(r => r.n > 0 && r.price > r.mkt * 1.05);
  if (hi.length) L.push(['', `${hi.map(r => r.t).join(', ')} 분양가가 주변 시세보다 5% 넘게 높습니다. 분양률 가정을 낮춰 보세요.`, '']);
  if (SL.profit < 0) L.push(['', `분양분만 따로 보면 ${eok(-SL.profit)} 손실입니다. 분양가, 분양 비율, 사업비를 다시 보세요.`, '']);
  else if (live && R.ALL.rentOn) L.push(['info', `분양 이익 ${eok(SL.profit)}이 임대 부문 공사 NPV ${eok(R.ALL.rentNpv)}을 보전합니다. 합산 NPV ${eok(R.ALL.npv)}.`, '']);
  L.push(['info', `분양분 사업비 = 총사업비 × 분양 세대 공급면적 비율 ${pct(SL.fS)}. 공사비는 공사기간에 고르게 나가고, 계약금은 공사 첫해, 중도금은 공사기간, 잔금과 미분양분은 입주한 해에 들어온다고 봅니다.`, '']);
  $('slChk').innerHTML = chk(L);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-salemode]'); if (!b) return;
  S.sale.mode = b.dataset.salemode; fillFields(); update(); toast(`공급 방식을 ${SL_TXT[S.sale.mode]}으로 바꿨습니다.`);
});
// 아파트 매매 실거래로 분양 시세 추정
document.addEventListener('click', async e => {
  if (e.target.id === 'btnTrade') {
    if (isBlank('meta.lawd')) { $('tradeBox').innerHTML = '<p class="warn">사업 개요 탭에서 시군구를 먼저 고르세요.</p>'; return; }
    const box = $('tradeBox'), name = (GW.find(g => g[0] === S.meta.lawd) || [])[1];
    box.innerHTML = `<p class="note"><span class="spin"></span>${name} 아파트 매매 실거래(최근 12개월) 조회 중…</p>`;
    try {
      const d = await api(`/api/trade?lawd=${S.meta.lawd}&months=12&newer=10`);
      const q = d.fresh.cnt >= 5 ? d.fresh : d.all, how = d.fresh.cnt >= 5 ? `준공 ${d.newer}년 이내` : '전체 (신축 거래가 적음)';
      if (!q.cnt) { box.innerHTML = d.errors.length ? `<p class="warn">공공데이터포털 조회가 ${d.errors.length}개월 실패했습니다. 잠시 뒤 다시 눌러 주세요.</p>` : '<p class="warn">거래가 없습니다.</p>'; return; }
      const er = S.units.reduce((a, u) => a + u.e * u.n, 0) / Math.max(1, S.units.reduce((a, u) => a + u.s * u.n, 0));   // 전용/공급
      const sup = Math.round(q.med * er);
      box.innerHTML = `<div class="warn info" style="margin-top:10px"><b>${name} 아파트 매매 ${how} ${n0(q.cnt)}건 중앙값</b><br>전용 3.3㎡당 <b>${n0(q.med)}만원</b> <small>(가운데 50%: ${n0(q.p25)}~${n0(q.p75)}만)</small><br>공급면적 기준 환산(전용/공급 ${er.toFixed(2)}) <b>${n0(sup)}만원</b> <button class="btn sm" id="tradeApply" data-v="${sup}" style="margin-left:6px">주변 시세에 적용</button>${d.complexes.length ? `<br><small>거래 많은 단지: ${d.complexes.slice(0, 5).map(c => `${c.name}(${c.by}) ${n0(c.py)}만`).join(' · ')}</small>` : ''}<br><small>기존 주택 매매가는 신규 분양가와 다릅니다. 인근 최근 분양 단지 분양가가 있으면 그 값을 쓰세요.</small></div>`;
    } catch (err) { box.innerHTML = `<p class="warn">${!hasServer || !err.status ? '실거래 조회는 정식 사이트(배포 후)에서만 됩니다. 주변 시세를 직접 넣어 주세요.' : err.message}</p>`; }
  }
  // 분양권 전매: 최근 분양한 단지의 실제 거래가(분양가 + 웃돈) → 신규 분양가 추정에 가장 가까운 자료
  if (e.target.id === 'btnSilv') {
    if (isBlank('meta.lawd')) { $('tradeBox').innerHTML = '<p class="warn">사업 개요 탭에서 시군구를 먼저 고르세요.</p>'; return; }
    const box = $('tradeBox'), name = (GW.find(g => g[0] === S.meta.lawd) || [])[1];
    box.innerHTML = `<p class="note"><span class="spin"></span>${name} 아파트 분양권 전매 실거래(최근 24개월) 조회 중…</p>`;
    try {
      const d = await api(`/api/trade?lawd=${S.meta.lawd}&months=24&kind=silv`);
      const q = d.fresh.cnt ? d.fresh : d.all, how = d.fresh.cnt ? '분양권' : '입주권 (분양권 거래 없음)';
      if (!q.cnt && d.errors.length) { box.innerHTML = `<p class="warn">공공데이터포털 조회가 ${d.errors.length}개월 실패했습니다(${String(d.errors[0]).replace(/</g, '&lt;')}). 잠시 뒤 다시 눌러 주세요.</p>`; return; }
      if (!q.cnt) { box.innerHTML = `<p class="warn">${name}에는 최근 24개월 분양권·입주권 거래가 없습니다. 최근 분양 단지가 없다는 뜻이니 "아파트 매매 실거래" 신축 값이나 인근 시군 분양가를 참고하세요.</p>`; return; }
      const mu = typeof mixUnits === 'function' ? mixUnits() : S.units;
      const er = mu.reduce((a, u) => a + u.e * u.n, 0) / Math.max(1, mu.reduce((a, u) => a + u.s * u.n, 0));   // 전용/공급
      const sup = Math.round(q.med * er), few = q.cnt < 5;
      box.innerHTML = `<div class="warn ${few ? '' : 'info'}" style="margin-top:10px"><b>${name} ${how} 전매 ${n0(q.cnt)}건 중앙값</b>${few ? ' <b style="color:var(--mag)">(5건 미만 — 참고만)</b>' : ''}<br>전용 3.3㎡당 <b>${n0(q.med)}만원</b> <small>(가운데 50%: ${n0(q.p25)}~${n0(q.p75)}만)</small><br>공급면적 기준 환산(전용/공급 ${er.toFixed(2)}) <b>${n0(sup)}만원</b> <button class="btn sm" id="tradeApply" data-v="${sup}" style="margin-left:6px">주변 시세에 적용</button>${d.complexes.length ? `<br><small>단지별: ${d.complexes.slice(0, 6).map(c => `${c.name}(${c.dong}, ${c.gbn || '-'} ${c.n}건, 최근 ${String(c.last).slice(0, 4)}.${String(c.last).slice(4)}) ${n0(c.py)}만`).join(' · ')}</small>` : ''}${d.errors.length ? `<br><small style="color:var(--mag)">${d.errors.length}개월은 조회에 실패해 빠졌습니다. 잠시 뒤 다시 누르면 채워질 수 있습니다.</small>` : ''}<br><small>분양권 거래가는 분양가에 웃돈(프리미엄)이 붙은 값입니다. 분양가 상한을 넘을 수 없는 공공택지 사업이면 상한가와 비교해 보세요.</small></div>`;
    } catch (err) { box.innerHTML = `<p class="warn">${!hasServer || !err.status ? '실거래 조회는 정식 사이트(배포 후)에서만 됩니다. 주변 시세를 직접 넣어 주세요.' : err.message}</p>`; }
  }
  if (e.target.id === 'tradeApply') { S.sale.mkt = +e.target.dataset.v; fillFields(); update(); toast('주변 시세를 넣었습니다.'); }
});

// 혼합·분양일 때 요약 띠
function renderStripAll() {
  const A = R.ALL, d = S.eval.disc / 100, SL = R.SL, LI = lawIssues();
  let v, cls, why;
  if (A.npv >= 0 && A.irr !== null && A.irr >= d) { v = '사업성 양호'; cls = ''; why = '임대·분양 합산 NPV가 0 이상이고 IRR이 할인율을 넘습니다.'; }
  else if (A.rentOn && SL.profit > 0) { v = '분양으로 일부 보전'; cls = 'mid'; why = '분양 이익이 나지만 임대 손실을 다 메우지 못합니다. 분양 비율이나 재원을 조정해 보세요.'; }
  else { v = '사업성 부족'; cls = 'neg'; why = '합산 NPV가 0 미만입니다.'; }
  const it = (l, val, c) => `<div class="it ${c || ''}"><small>${l}</small><b data-k="s-${l}">${val}</b></div>`;
  $('strip').innerHTML = `<button type="button" class="verdict ${cls}" id="verdict" title="${why}" aria-label="판정: ${v}. ${why}">${v}</button>`
    + it('공급', SL_TXT[A.mode]) + it('총사업비', eok(A.TC)) + it('분양 이익', eok(SL.profit), SL.profit >= 0 ? 'pos' : 'neg')
    + it('합산 NPV', eok(A.npv), A.npv >= 0 ? 'pos' : 'neg') + it('합산 IRR', pct(A.irr), A.irr !== null && A.irr >= d ? 'pos' : 'neg')
    + (A.rentOn ? it('임대 NPV', eok(A.rentNpv), A.rentNpv >= 0 ? 'pos' : 'neg') : '')
    + (LI.length ? `<button type="button" class="lawflag" id="lawFlag">${LI.some(x => x.k === 'law') ? '⚠ 법령상 불가 계획' : '⚠ 분석 기간 확인'}</button>` : '');
}

// ---------------------------------------------------------------------
// V월드 사업지 추천
// ---------------------------------------------------------------------
const GW_XY = { '51110': [37.8813, 127.7298], '51130': [37.3422, 127.9202], '51150': [37.7519, 128.8761], '51170': [37.5247, 129.1143], '51190': [37.1641, 128.9856], '51210': [38.2070, 128.5918], '51230': [37.4500, 129.1653], '51720': [37.6971, 127.8888], '51730': [37.4918, 127.9851], '51750': [37.1837, 128.4617], '51760': [37.3708, 128.3903], '51770': [37.3807, 128.6608], '51780': [38.1466, 127.3132], '51790': [38.1063, 127.7082], '51800': [38.1100, 127.9897], '51810': [38.0697, 128.1707], '51820': [38.3806, 128.4678], '51830': [38.0754, 128.6190] };
const JIMOK = [['대', '대지'], ['잡', '잡종지'], ['전', '밭'], ['답', '논'], ['임', '임야'], ['장', '공장용지'], ['학', '학교용지'], ['주', '주차장'], ['창', '창고용지'], ['과', '과수원'], ['목', '목장용지']];
const ST0 = { costM: 'basic', base: 'white', r: 500, hh: 0, jm: ['대', '잡', '전', '답', '장', '학', '주', '창'], zone: 'res', maxJiga: 0, far: 0, cover: 20, landX: 1.5, unitCost: 2700000, effP: 85, underP: 40 };
let ST = Object.assign({}, ST0, store.get('fs-site', {}));
const stLawd = () => (GW.some(g => g[0] === ST.lawd) ? ST.lawd : '');   // 사업지 추천 시군 — 강원 18개 시군 중 직접 고름(기본값 없음)
const stName = () => (GW.find(g => g[0] === stLawd()) || [])[1] || '';
let SITE = { center: null, parcels: [], detail: {}, picked: new Set(), demo: false, msg: '' };
const stSave = () => store.set('fs-site', ST);
// 세대 타입이 아직 없으면(새 사업 등) 규모 계산용 기본 구성: 59형(공급 80㎡, 지하 35㎡) — 목표 세대수 기본 100
const DEF_MIX = [{ t: '59형', e: 59, s: 80, n: 1, b: 35, mkt: 0, sd: 0, sm: 0, cd: 0, cm: 0, cnt: 0 }];
const mixUnits = () => S.units.some(u => u.n > 0 && u.s > 0) ? S.units : DEF_MIX;
const curHH = () => S.units.reduce((a, u) => a + (+u.n || 0), 0) || 100;
const zoneOk = z => ST.zone === 'all' ? true : ST.zone === 'resplus' ? /주거|관리|녹지/.test(z) : /주거/.test(z);
function needArea(zone) {   // 목표 세대수를 짓는 데 필요한 대지(㎡)
  const rule = FE.zoneRule(zone) || [0, 60, 250], far = ST.far || rule[2];
  const mu = mixUnits(), perHH = mu.reduce((a, u) => a + u.s * u.n, 0) / Math.max(1, mu.reduce((a, u) => a + u.n, 0));
  return (ST.hh || curHH()) * perHH / (ST.effP / 100) / (far / 100);
}
// ---------------------------------------------------------------------
// 배점 (사업지 추천 → '배점 조정'에서 바꿈, 이 브라우저에 기억)
//  base: 기본 5항목 비중 — 합계를 100점으로 환산해 씀
//  lv:   항목 안 분류별 수준(그 항목 만점의 %)
//  adj:  가점·감점(점수 그대로 더함)
// ---------------------------------------------------------------------
const W0 = {
  base: { zone: 30, area: 25, jiga: 20, jimok: 15, shape: 10 },
  lv: {
    zone: { res23: 100, res1: 83, resEx: 50, plan: 50, natGreen: 33, comm: 33, otherMg: 17, other: 0 },
    area: { fit: 100, near: 60, far: 20 },
    jimok: { dae: 100, jap: 87, bldg: 67, farm: 47, forest: 20, other: 0 },
    shape: { good: 100, mid: 60, bad: 20 }
  },
  adj: { pubOwn: 10, manyOwners: -5, greenbelt: -25, military: -5, heritage: -5, noRoad: -10,
    vacant: 12, farmUse: 5, parking: 6, sport: 0, school: -15, apt: -30, bldg: -20, house: -15, hard: -25, pubFac: -15, forestUse: -5, unknown: -3 },
  // 주변 시설 가점: 시설별 거리 구간(가까운 구간부터) 점수 — FAC_TIER의 구간과 짝
  fac: { elem0: 8, elem1: 5, elem2: 2, mid0: 3, mid1: 1, park0: 4, park1: 2, bus0: 4, bus1: 2, mart0: 4, mart1: 2, hosp0: 3, hosp1: 1 }
};
const W_LABEL = {
  base: { zone: '용도지역', area: '면적 (목표 세대수에 맞는 정도)', jiga: '공시지가 (낮을수록)', jimok: '지목', shape: '모양 (반듯한 정도)' },
  lv: {
    zone: { res23: '제2·3종일반주거', res1: '제1종일반주거·준주거', resEx: '전용주거', plan: '계획관리', natGreen: '자연녹지', comm: '상업지역', otherMg: '그 밖의 관리·녹지', other: '그 밖(공업·농림 등)' },
    area: { fit: '필요 대지의 80~160%', near: '50~80% 또는 160~300%', far: '그 밖' },
    jimok: { dae: '대', jap: '잡종지', bldg: '공장·학교·주차장·창고', farm: '전·답·과수원·목장', forest: '임야', other: '그 밖' },
    shape: { good: '반듯함 70% 이상', mid: '50~70%', bad: '50% 미만' }
  },
  adj: { pubOwn: '국·공유지 (공공 소유)', manyOwners: '공유자 6명 이상', greenbelt: '개발제한구역', military: '군사시설보호구역', heritage: '문화유산 보호구역', noRoad: '도로 접면 없음 (맹지)',
    vacant: '지금 쓰임: 빈 땅 (나지)', farmUse: '지금 쓰임: 농지', parking: '지금 쓰임: 주차장', sport: '지금 쓰임: 운동장', school: '지금 쓰임: 학교 용지', apt: '지금 쓰임: 공동주택',
    bldg: '지금 쓰임: 상가·업무·주상복합', house: '지금 쓰임: 단독주택', hard: '지금 쓰임: 공원·도로·하천 등', pubFac: '지금 쓰임: 공공시설 용지', forestUse: '지금 쓰임: 임야', unknown: '지금 쓰임 확인 안 됨' },
  fac: { elem0: '초등학교 500m 안', elem1: '초등학교 1km 안', elem2: '초등학교 1.5km 안', mid0: '중학교 1km 안', mid1: '중학교 2km 안', park0: '공원 300m 안', park1: '공원 600m 안',
    bus0: '버스정류장 200m 안', bus1: '버스정류장 400m 안', mart0: '대형마트 1km 안', mart1: '대형마트 2km 안', hosp0: '병·의원 500m 안', hosp1: '병·의원 1km 안' }
};
const deepMerge = (a, b) => { const o = JSON.parse(JSON.stringify(a)); for (const k in b || {}) { if (o[k] && typeof o[k] === 'object' && typeof b[k] === 'object') o[k] = deepMerge(o[k], b[k]); else if (k in o && isFinite(+b[k])) o[k] = +b[k]; } return o; };
const SW = () => deepMerge(W0, ST.w || {});
// 기본 항목 만점 (비중 합계를 100점으로 환산)
function baseMax(w) { const t = Object.values(w.base).reduce((a, v) => a + Math.max(0, v), 0) || 1; const m = {}; for (const k in w.base) m[k] = Math.max(0, w.base[k]) * 100 / t; return m; }
const zoneLv = (z, L) => /제[23]종일반주거/.test(z) ? L.res23 : /제1종일반주거|준주거/.test(z) ? L.res1 : /전용주거/.test(z) ? L.resEx : /계획관리/.test(z) ? L.plan : /자연녹지/.test(z) ? L.natGreen : /상업/.test(z) ? L.comm : /관리|녹지/.test(z) ? L.otherMg : L.other;
const zoneScore = z => { const w = SW(); return baseMax(w).zone * zoneLv(z, w.lv.zone) / 100; };   // 다른 곳(필지 걸러내기 등) 호환

// 점수 = 기본 5항목(합계 100점, 배점 조정 반영) + 가점·감점(상세 확인 뒤)
// p.parts: [{ n:항목, s:점수, m:만점(가감점은 없음), t:설명 }]
function scoreAll(site = SITE) {   // site: { parcels, detail } — 화면의 SITE 또는 강원 전체 탐색의 시군별 자료
  const ps = site.parcels, SITE_ = site, w = SW(), bm = baseMax(w), A = w.adj, r1 = v => Math.round(v * 10) / 10;
  const jg = ps.map(p => p.jiga).filter(v => v > 0).sort((a, b) => a - b);
  const rank = v => jg.length > 1 ? jg.findIndex(x => x >= v) / (jg.length - 1) : 0.5;
  ps.forEach(p => {
    const d = SITE_.detail[p.pnu] || {}, zone = d.zone1 || p.zone, jm = d.jmCode || (d.jimok ? d.jimok.slice(0, 1) : p.jimok);   // jmCode: 지목 부호(공장용지→장, 주차장→주)
    const parts = [], add = (n, s, m, t) => { if (m === 0) return; parts.push({ n, s: r1(s), m: m === null ? null : r1(m), t }); };   // 비중 0인 기본 항목은 빼고 보여 줌
    add('용도지역', bm.zone * zoneLv(zone, w.lv.zone) / 100, bm.zone, zone || '미확인');
    const need = needArea(zone), q = p.area / need;
    const aLv = q >= 0.8 && q <= 1.6 ? w.lv.area.fit : (q >= 0.5 && q < 0.8) || (q > 1.6 && q <= 3) ? w.lv.area.near : w.lv.area.far;
    add('면적', bm.area * aLv / 100, bm.area, `필요 대지의 ${Math.round(q * 100)}%`);
    add('공시지가', p.jiga > 0 ? bm.jiga * (1 - rank(p.jiga)) : bm.jiga * 0.4, bm.jiga, p.jiga > 0 ? `후보 중 ${Math.round(rank(p.jiga) * 100)}% 위치 (낮을수록 높은 점수)` : '공시지가 없음');
    const J = w.lv.jimok, jLv = jm === '대' ? J.dae : jm === '잡' ? J.jap : ['장', '학', '주', '창'].includes(jm) ? J.bldg : ['전', '답', '과', '목'].includes(jm) ? J.farm : jm === '임' ? J.forest : J.other;
    add('지목', bm.jimok * jLv / 100, bm.jimok, jm || '미확인');
    const sLv = p.fill >= 0.7 ? w.lv.shape.good : p.fill >= 0.5 ? w.lv.shape.mid : w.lv.shape.bad;
    add('모양', bm.shape * sLv / 100, bm.shape, `반듯한 정도 ${Math.round((p.fill || 0) * 100)}%`);
    // 가점·감점 (상세 확인 뒤에만)
    if (d.owner) { if (/국유|도유|시유|군유|시,도|시ㆍ도|군유지|공유지/.test(d.owner)) add('소유', A.pubOwn, null, d.owner + ' (공공 소유)'); else add('소유', 0, null, d.owner); }
    if (d.shareN > 5) add('공유자', A.manyOwners, null, `${d.shareN}명`);
    const plans = (d.plans || []).join(' ');
    if (/개발제한/.test(plans)) add('규제', A.greenbelt, null, '개발제한구역');
    if (/군사/.test(plans)) add('규제', A.military, null, '군사시설보호');
    if (/문화재|문화유산|국가유산/.test(plans)) add('규제', A.heritage, null, '문화유산 보호');
    if (/맹지|접면없음/.test(d.road || '')) add('도로', A.noRoad, null, '도로 접면 없음');
    // 토지이용상황(V월드 토지특성): 지금 땅이 어떻게 쓰이는지 — 이미 건물이 있으면 매입·철거·이주 부담이 큼
    const use = d.use || '';
    if (use) {
      if (/나지/.test(use)) add('지금 쓰임', A.vacant, null, `빈 땅 (${use})`);
      else if (/^(전|답|과수원|목장)/.test(use) || /전답|과수원|목장/.test(use)) add('지금 쓰임', A.farmUse, null, `농지 (${use}, 형질변경 필요)`);
      else if (jm === '학' || /학교/.test(use)) add('지금 쓰임', A.school, null, `학교 용지 (${use})`);
      else if (/주차장/.test(use)) add('지금 쓰임', A.parking, null, `건물 없는 시설 (${use})`);
      else if (/운동장/.test(use)) add('지금 쓰임', A.sport, null, '운동장 (공공 체육시설일 수 있음)');
      else if (/아파트|연립|다세대/.test(use)) add('지금 쓰임', A.apt, null, `공동주택 있음 (${use})`);
      else if (/주상|상업|업무|공업|숙박|위락/.test(use)) add('지금 쓰임', A.bldg, null, `건물 있음 (${use})`);
      else if (/단독|주거기타|주거용/.test(use)) add('지금 쓰임', A.house, null, `주택 있음 (${use})`);
      else if (/공원|도로|하천|구거|철도|묘지|골프장|위험|유해/.test(use)) add('지금 쓰임', A.hard, null, `개발이 어려운 용도 (${use})`);
      else if (/공공용지|학교/.test(use)) add('지금 쓰임', A.pubFac, null, `공공시설 용지 (${use})`);
      else if (/자연림|조림|임야|토지임야/.test(use)) add('지금 쓰임', A.forestUse, null, `임야 (${use}, 개발행위허가 부담)`);
      else add('지금 쓰임', 0, null, use);
    } else if (d.pnu) add('지금 쓰임', A.unknown, null, '확인 안 됨 (V월드 자료 없음)');
    const fd = (SITE_.fac || {})[p.pnu];   // 「주변 시설 확인」 뒤에만
    if (fd) facParts(fd, w).forEach(([n, s, t]) => add(n, s, null, t));
    const s = parts.reduce((a, x) => a + x.s, 0);
    p.score = Math.max(0, Math.min(100, Math.round(s))); p.parts = parts; p.zoneX = zone; p.jmX = jm; p.need = need;
    p.why = parts.map(x => x.m ? `${x.n} ${x.s}/${x.m}` : `${x.t} ${x.s > 0 ? '+' : ''}${x.s || ''}`.trim());   // 글자 요약 (강원 전체 탐색 저장용)
  });
}
// ---------------------------------------------------------------------
// 주변 시설 가점: 초등·중학교, 공원, 버스정류장, 대형마트, 병·의원까지 거리 (구간별 점수는 배점 조정 ④)
// 자료: V월드 도시계획시설(학교 LT_C_UPISUQ155·공원 LT_C_UPISUQ153), 초등학교 통학구역(LT_C_DESCH),
//       TAGO 버스정류소, 상가(상권) 대형마트, 국립중앙의료원 병·의원 — /api/area?only=fac,bus,hosp,mart
// ---------------------------------------------------------------------
const FAC_TIER = {   // [키, 이름, 거리 구간(m)]
  elem: ['초등학교', [500, 1000, 1500]], mid: ['중학교', [1000, 2000]], park: ['공원', [300, 600]],
  bus: ['버스정류장', [200, 400]], mart: ['대형마트', [1000, 2000]], hosp: ['병·의원', [500, 1000]]
};
// 받은 자료 → 시설별 가장 가까운 거리
function facDist(j) {
  const ok = k => j[k] && j[k].ok, f = ok('fac') ? j.fac.data : {};
  const hospL = ok('hosp') ? j.hosp.data : [];
  return {
    elem: f.elem ? f.elem.d : ok('fac') ? Infinity : null, mid: f.mid ? f.mid.d : ok('fac') ? Infinity : null,
    park: f.park ? f.park.d : ok('fac') ? Infinity : null,
    bus: ok('bus') ? (j.bus.data[0] ? j.bus.data[0].d : Infinity) : null,
    mart: ok('mart') ? (j.mart.data[0] ? j.mart.data[0].d : Infinity) : null,
    hosp: ok('hosp') ? (hospL[0] ? hospL[0].d : Infinity) : null,
    names: { elem: [f.elem && f.elem.name, f.desch].filter(Boolean).join(' · '), mid: [f.mid && f.mid.name, f.dmsch].filter(Boolean).join(' · '), park: f.park ? f.park.name : '', bus: ok('bus') && j.bus.data[0] ? j.bus.data[0].name : '', mart: ok('mart') && j.mart.data[0] ? j.mart.data[0].name : '', hosp: hospL[0] ? hospL[0].name : '' }
  };
}
// 거리 → [이름, 점수, 설명] 목록 (자료를 못 받은 시설은 빠짐)
function facParts(fd, w = SW()) {
  if (!fd) return [];
  const F = w.fac, out = [];
  for (const k of Object.keys(FAC_TIER)) {
    const d = fd[k]; if (d === null || d === undefined) continue;
    const [nm, tiers] = FAC_TIER[k], pts = tiers.map((_, i) => +F[`${k}${i}`] || 0);
    const i = tiers.findIndex(t => d <= t), s = i < 0 ? 0 : pts[i];
    const nmx = fd.names && fd.names[k] ? ` · ${fd.names[k]}` : '';
    out.push([nm, s, d === Infinity ? `${tiers[tiers.length - 1] >= 1000 ? tiers[tiers.length - 1] / 1000 + 'km' : tiers[tiers.length - 1] + 'm'} 안에 없음` : `${n0(d)}m${nmx}`]);
  }
  return out;
}
const pCenter = p => { const r = p.ring || [], n = r.length || 1; return { lat: r.reduce((a, q) => a + q[1], 0) / n, lng: r.reduce((a, q) => a + q[0], 0) / n }; };
// 주변 시설 거리 꼬리표: 초등·중학·공원·버스·마트·병의원 (가까울수록 초록, 가점 구간 밖은 주황, 없으면 회색)
const fmtD = d => d >= 1000 ? (Math.round(d / 100) / 10) + 'km' : Math.round(d / 10) * 10 + 'm';
const FAC_SHORT = [['elem', '초등'], ['mid', '중학'], ['park', '공원'], ['bus', '버스'], ['mart', '마트'], ['hosp', '병의원']];
function facChips(fd) {
  if (!fd) return '';
  return `<div class="fchips">${FAC_SHORT.map(([k, l]) => {
    const d = fd[k]; if (d === null || d === undefined) return '';
    const t = FAC_TIER[k][1], lv = d === Infinity ? 3 : d <= t[0] ? 0 : d <= t[t.length - 1] ? 1 : 2;
    const nm = fd.names && fd.names[k] ? ': ' + String(fd.names[k]).replace(/"/g, '') : '';
    return `<span class="fc l${lv}" title="${FAC_TIER[k][0]}${nm}"><b>${l}</b>${d === Infinity ? '없음' : fmtD(d)}</span>`;
  }).join('')}</div>`;
}
async function facFetch(lat, lng) { return facDist(await api(`/api/area?lat=${(+lat).toFixed(6)}&lng=${(+lng).toFixed(6)}&only=fac,bus,hosp,mart`)); }
const facBtn = (attr, txt = '거리 보기') => `<button class="btn sm" ${attr}>${txt}</button>`;
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-facone],[data-facgw],[data-facpub]'); if (!b || b.disabled) return;
  if (b.dataset.facone && SITE.demo) { toast('예시 필지라 주변 시설 거리를 확인할 수 없습니다. 정식 사이트에서 실제 필지로 하세요.'); return; }
  b.disabled = true; b.innerHTML = '<span class="spin"></span>확인 중';
  try {
    if (b.dataset.facone) {   // 사업지 추천 후보
      const p = SITE.parcels.find(q => q.pnu === b.dataset.facone); if (!p) return;
      const c = pCenter(p); SITE.fac = SITE.fac || {}; SITE.fac[p.pnu] = await facFetch(c.lat, c.lng); scoreAll(); stDraw();
    } else if (b.dataset.facgw) {   // 강원 전체 탐색
      const x = GWS && GWS.rows.find(r => r.pnu === b.dataset.facgw); if (!x) return;
      x.fd = await facFetch(x.lat, x.lng); store.set('fs-gwscan', GWS); gwDraw();
    } else {   // 도유지·시·군유지 확인한 필지
      const [scope, addr] = b.dataset.facpub.split('|'), x = PUB[scope].res[addr]; if (!x) return;
      x.fd = await facFetch(x.lat, x.lng);
      const box = scope === 'go' ? $('goRes') : $('guRes'); pubResDraw(PUB[scope].lastAddrs || [addr], box, scope);
    }
  } catch (err) { b.disabled = false; b.textContent = '다시 시도'; toast(!hasServer || !err.status ? '주변 시설 거리는 정식 사이트(배포 후)에서 확인할 수 있습니다.' : err.message); }
});
// 확인한 필지들의 거리를 한꺼번에 (도유지·시·군유지 「확인」 뒤)
async function pubFac(L, box) {
  const todo = L.filter(x => x.pnu && x.lat && !x.fd); if (!todo.length) return;
  let n = 0;
  const msg = document.createElement('p'); msg.className = 'note'; msg.innerHTML = `<span class="spin"></span>주변 시설(학교·공원·버스·대형마트·병의원) 거리 확인 중… 0/${todo.length}`; box.prepend(msg);
  await pool(todo, 2, async x => { try { x.fd = await facFetch(x.lat, x.lng); } catch { /* 이 필지는 단추로 다시 */ } n++; const t = msg.querySelector('.lc-txt') || msg; if (t.firstChild && t.firstChild.nodeType === 3) t.firstChild.textContent = `주변 시설(학교·공원·버스·대형마트·병의원) 거리 확인 중… ${n}/${todo.length}`; });
}

async function stFac() {
  if (SITE.demo) { $('stMsg').textContent = '예시 필지라 주변 시설을 확인할 수 없습니다. 정식 사이트에서 실제 필지로 하세요.'; return; }
  SITE.fac = SITE.fac || {};
  const top = filtered().slice(0, 10).filter(p => !SITE.fac[p.pnu]);
  if (!top.length) { toast('상위 10곳은 이미 주변 시설을 확인했습니다.'); return; }
  let done = 0; const fails = [];
  await pool(top, 2, async p => {
    $('stMsg').innerHTML = `<span class="spin"></span>주변 시설(학교·공원·버스·대형마트·병의원) 확인 중… ${done}/${top.length}`;
    const c = pCenter(p);
    try { const j = await api(`/api/area?lat=${c.lat.toFixed(6)}&lng=${c.lng.toFixed(6)}&only=fac,bus,hosp,mart`); SITE.fac[p.pnu] = facDist(j); ['fac', 'bus', 'hosp', 'mart'].forEach(k => { if (j[k] && !j[k].ok) fails.push(k); }); }
    catch (e) { fails.push(e.message); }
    done++;
  });
  scoreAll(); stDraw();
  $('stMsg').textContent = `상위 ${top.length}곳의 주변 시설 가점을 반영했습니다.` + (fails.length ? ` 일부 자료를 받지 못했습니다(${[...new Set(fails)].slice(0, 3).join(', ')}).` : '');
}
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } })); }
document.addEventListener('click', e => { if (e.target.id === 'stFac') stFac(); });

// 배점 조정 패널
function swHTML() {
  const w = SW(), bm = baseMax(w), changed = JSON.stringify(w) !== JSON.stringify(W0);
  const num = (path, v, unit) => `<span class="unit" style="width:104px;display:inline-flex"><input type="number" step="any" data-sw="${path}" value="${v}" style="min-height:32px;padding:4px 6px"><span>${unit}</span></span>`;
  const row = (label, path, v, unit, extra = '') => `<tr><td>${label}</td><td class="n">${num(path, v, unit)}</td><td class="n" style="color:var(--mute);font-size:12.5px">${extra}</td></tr>`;
  let h = `<details class="guide swbox"${ST.swOpen ? ' open' : ''}><summary>배점 조정${changed ? ' <b style="color:#b86e00">(바꾼 배점 적용 중)</b>' : ''}</summary>
<p class="note" style="margin:6px 0">바꾸면 바로 순위가 다시 매겨지고 이 브라우저에 기억됩니다. 강원 전체 탐색도 같은 배점을 씁니다.</p>
<div class="swgrid"><div><h4>① 기본 항목 비중 <small>합계를 100점으로 환산</small></h4><table><tbody>
${Object.keys(W0.base).map(k => row(W_LABEL.base[k], `base.${k}`, w.base[k], '', `→ ${Math.round(bm[k] * 10) / 10}점`)).join('')}</tbody></table></div>
<div><h4>② 분류별 수준 <small>그 항목 만점의 %</small></h4>${['zone', 'area', 'jimok', 'shape'].map(g => `<table style="margin-bottom:8px"><thead><tr><th colspan="3">${W_LABEL.base[g]} (만점 ${Math.round(bm[g] * 10) / 10}점)</th></tr></thead><tbody>
${Object.keys(W0.lv[g]).map(k => row(W_LABEL.lv[g][k], `lv.${g}.${k}`, w.lv[g][k], '%', `= ${Math.round(bm[g] * w.lv[g][k] / 10) / 10}점`)).join('')}</tbody></table>`).join('')}</div>
<div><h4>③ 가점·감점 <small>"건물·소유·규제 확인" 뒤 반영, 점수 그대로 더함</small></h4><table><tbody>
${Object.keys(W0.adj).map(k => row(W_LABEL.adj[k], `adj.${k}`, w.adj[k], '점')).join('')}</tbody></table>
<h4 style="margin-top:12px">④ 주변 시설 가점 <small>"주변 시설 확인" 뒤 반영, 가까운 구간 하나만</small></h4><table><tbody>
${Object.keys(W0.fac).map(k => row(W_LABEL.fac[k], `fac.${k}`, w.fac[k], '점')).join('')}</tbody></table></div></div>
<div class="row"><button class="btn" id="swReset"${changed ? '' : ' disabled'}>기본값으로</button><span class="note" style="margin:0">총점은 0~100점으로 자릅니다. 공시지가는 후보 필지들 사이의 순위로 매깁니다.</span></div></details>`;
  return h;
}
function swApply() { if (SITE.parcels && SITE.parcels.length) { scoreAll(); stDraw(); } const b = $('swBox'); if (b) b.innerHTML = swHTML(); }
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.sw) return;
  const ks = t.dataset.sw.split('.'), w = JSON.parse(JSON.stringify(ST.w || {}));
  let o = w; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]] = o[ks[i]] || {};
  o[ks[ks.length - 1]] = parseFloat(t.value) || 0;
  ST.w = w; stSave(); swApply();
});
document.addEventListener('click', e => { if (e.target.id === 'swReset') { ST.w = {}; stSave(); swApply(); toast('배점을 기본값으로 되돌렸습니다.'); } });
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('swbox')) { ST.swOpen = e.target.open; stSave(); } }, true);

document.querySelectorAll('.tabs button[data-v="st"]').forEach(btn => btn.addEventListener('click', () => { const bx = $('swBox'); if (bx) bx.innerHTML = swHTML(); }));
// 평가 칸: 기본 5항목은 '점수/만점' 막대, 가점·감점은 +/− 표시
function partsHTML(p) {
  const parts = p.parts || [];
  if (!parts.length) return (p.why || []).join(' · ');
  const base = parts.filter(x => x.m), adj = parts.filter(x => !x.m);
  const col = r => r >= 0.8 ? 'var(--ok)' : r >= 0.5 ? 'var(--sky)' : r >= 0.3 ? '#f0a020' : 'var(--mag)';
  return `<div class="sparts">${base.map(x => `<span class="sp" title="${x.n}: ${String(x.t).replace(/"/g, '')}"><i style="width:${Math.round(x.s / x.m * 100)}%;background:${col(x.s / x.m)}"></i><b>${x.n}</b> ${x.s}/${x.m}</span>`).join('')}</div>`
    + `<div class="sadj">${base.map(x => `<small>${x.n}: ${x.t}</small>`).join(' · ')}</div>`
    + (adj.length ? `<div class="sadj">${adj.map(x => `<span class="${x.s > 0 ? 'plus' : x.s < 0 ? 'minus' : ''}">${x.n} ${x.s > 0 ? '+' + x.s : x.s < 0 ? '−' + Math.abs(x.s) : '±0'} <small>${x.t}</small></span>`).join('')}</div>` : '<div class="sadj"><small>가점·감점은 "건물·소유·규제 확인" 뒤에 반영됩니다</small></div>');
}
// 이미 건물이 있거나(공동주택·상가·주택) 개발이 어려운(공원·도로·하천 등) 땅 — 토지이용상황 기준
const BUILT_RE = /아파트|연립|다세대|주상|상업|업무|공업|숙박|위락|단독|주거기타|주거용|공원|도로|하천|구거|철도|묘지|골프장|위험|유해|공공용지|학교/;
const isSchool = (p, site) => (p.jmX || p.jimok) === '학' && /운동장|학교/.test((site.detail[p.pnu] || {}).use || '');
const isBuilt = (p, site = SITE) => BUILT_RE.test((site.detail[p.pnu] || {}).use || '');
function filtered(withBuilt, site = SITE, noBuilt = ST.noBuilt) {
  return site.parcels.filter(p => (!p.jmX || ST.jm.includes(p.jmX)) && zoneOk(p.zoneX || '') && (!ST.maxJiga || !p.jiga || p.jiga <= ST.maxJiga) && p.area >= p.need * 0.3 && (withBuilt || !noBuilt || (!isBuilt(p, site) && !isSchool(p, site))))
    .sort((a, b) => b.score - a.score);
}
function demoParcels(lat, lng, r) {   // 서버가 없을 때 화면을 확인하기 위한 예시 필지 (실제 땅 아님)
  let seed = Math.round(lat * 1e4 + lng * 1e3); const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540, out = [], zones = ['제2종일반주거지역', '제3종일반주거지역', '제1종일반주거지역', '자연녹지지역', '계획관리지역', '일반상업지역'];
  for (let i = 0; i < 140; i++) {
    const ang = rnd() * Math.PI * 2, dist = Math.sqrt(rnd()) * r * 0.92, w = 30 + rnd() * 120, h = 30 + rnd() * 110;
    const cx = lng + Math.cos(ang) * dist / kx, cy = lat + Math.sin(ang) * dist / ky, dx = w / 2 / kx, dy = h / 2 / ky;
    const jm = ['대', '대', '대', '잡', '전', '답', '임', '장'][Math.floor(rnd() * 8)], zone = zones[Math.floor(rnd() * zones.length)];
    out.push({ pnu: 'DEMO' + String(i).padStart(4, '0'), addr: `(예시) 강원특별자치도 ${(GW.find(g => g[0] === stLawd()) || [])[1]} 예시동 ${100 + i}`, jibun: String(100 + i), jimok: jm, area: Math.round(w * h), jiga: Math.round((250000 + rnd() * 900000) / 1000) * 1000, gosi: '2026.1', zone, fill: 1, lng: cx, lat: cy, ring: [[cx - dx, cy - dy], [cx + dx, cy - dy], [cx + dx, cy + dy], [cx - dx, cy + dy], [cx - dx, cy - dy]] });
  }
  return out;
}
let emdList = null;
async function stEmd() {
  if (!stLawd()) return (emdList = []);
  const key = 'fs-emd-' + stLawd(), c = store.get(key, null);
  if (c && c.length) return (emdList = c);
  try { const j = await api('/api/vworld?op=emd&lawd=' + stLawd()); emdList = j.list; store.set(key, j.list); }
  catch (e) { emdList = []; }
  return emdList;
}
async function stForm() {
  const name = stName(), same = stLawd() === S.meta.lawd || isBlank('meta.lawd');
  if ($('stForm') && !$('stForm').innerHTML) $('stForm').innerHTML = `<p class="note"><span class="spin"></span>${name} 읍면동 목록을 받는 중…</p>`;
  const list = await stEmd();
  const opts = (list.length ? list.map(x => x.name) : umdList(stLawd()));
  const cur = same ? (S.meta.umd || '') : (ST.umd || '');
  $('stForm').innerHTML = `
<div class="f"><label for="stLawd">시군</label><div><select id="stLawd">${stLawd() ? '' : '<option value="" selected>시군을 고르세요 (강원 18개 시군)</option>'}${GW.map(g => `<option value="${g[0]}"${g[0] === stLawd() ? ' selected' : ''}>${g[1]}</option>`).join('')}</select></div>${same ? '' : `<small class="eok" style="text-align:left">사업 개요는 ${(GW.find(g => g[0] === S.meta.lawd) || [])[1]} · 사업지를 넣으면 ${name}으로 바뀝니다</small>`}</div>
<div class="f"><label for="stUmd">${name} 읍면동 (중심)</label><div><select id="stUmd"><option value="">시군 중심 (시청·군청 부근)</option>${opts.map(o => `<option${o === cur ? ' selected' : ''}>${o}</option>`).join('')}</select></div></div>
<div class="f"><label for="stAddr">또는 주소로 중심 잡기</label><div style="display:flex;gap:6px"><input id="stAddr" placeholder="${name} 뒤 주소 (예: ○○동 123-4)" value="${same ? (S.meta.addr || '').replace(/"/g, '') : ''}"><button class="btn" id="stGeo" type="button">찾기</button></div></div>
<div class="f"><label for="stR">찾을 범위</label><div><select id="stR">${[300, 500, 800, 1000, 1500].map(v => `<option value="${v}"${ST.scope !== 'emd' && v === ST.r ? ' selected' : ''}>반경 ${v >= 1000 ? v / 1000 + 'km' : v + 'm'}</option>`).join('')}<option value="emd"${ST.scope === 'emd' ? ' selected' : ''}>고른 읍면동 전체</option></select></div>${ST.scope === 'emd' ? '<small class="eok" style="text-align:left">읍면동 경계 안 필지를 모두 받습니다. 넓은 읍·면은 30초 넘게 걸릴 수 있어요</small>' : ''}</div>
<div class="f"><label for="stHH">목표 세대수</label><div class="unit"><input id="stHH" inputmode="numeric" value="${ST.hh || curHH()}"><span>세대</span></div></div>
<div class="f"><label for="stZone">용도지역</label><div><select id="stZone"><option value="res"${ST.zone === 'res' ? ' selected' : ''}>주거지역만</option><option value="resplus"${ST.zone === 'resplus' ? ' selected' : ''}>주거 + 관리·녹지</option><option value="all"${ST.zone === 'all' ? ' selected' : ''}>전체</option></select></div></div>
<div class="f"><label for="stJiga">공시지가 상한 (0이면 제한 없음)</label><div class="unit"><input id="stJiga" inputmode="numeric" value="${NUMF(ST.maxJiga)}" data-num="1"><span>원/㎡</span></div></div>
<div class="f" style="grid-column:1/-1"><label>지목</label><div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px">${JIMOK.map(([k, t]) => `<label style="display:flex;gap:5px;align-items:center;color:var(--ink)"><input type="checkbox" data-jm="${k}" ${ST.jm.includes(k) ? 'checked' : ''} style="width:18px;min-height:18px">${t}</label>`).join('')}</div></div>
<div class="f" style="grid-column:1/-1"><label style="display:flex;gap:8px;align-items:center;color:var(--ink);font-size:15px"><input type="checkbox" id="stNoBuilt" ${ST.noBuilt ? 'checked' : ''} style="width:18px;min-height:18px"><b style="font-weight:600">건물 있는 땅·공원·도로 빼기</b> <span style="color:var(--mute);font-size:13px">— 아파트·상가·주택이 있거나 공원·도로·하천인 땅을 목록에서 뺍니다. 지금 쓰임은 "건물·소유·규제 확인"으로 알 수 있어, 켜면 자동으로 확인합니다.</span></label></div>`;
}
async function stCenter() {
  const umd = $('stUmd') ? $('stUmd').value : '';
  if (umd && emdList) {
    const x = emdList.find(e => e.name === umd);
    if (x && $('stR') && $('stR').value === 'emd' && x.cd) {   // 읍면동 전체: 경계 범위 가운데를 중심으로
      const b = x.bbox, lat = b ? (b[1] + b[3]) / 2 : x.lat, lng = b ? (b[0] + b[2]) / 2 : x.lng;
      return { lat, lng, label: `${umd} 전체`, emd: x.cd, bbox: b, w: x.w, h: x.h };
    }
    if (x) {
      const big = (x.w || 0) > 3000 || (x.h || 0) > 3000, o = GW_XY[stLawd()];
      // 넓은 읍·면·동은 경계 가운데가 산이나 농지일 수 있음 → 그 안에 시청·군청이 있으면 그 부근(시가지)을 중심으로
      if (big && o && Math.abs(o[0] - x.lat) * 110540 < (x.h || 0) / 2 && Math.abs(o[1] - x.lng) * 88000 < (x.w || 0) / 2) return { lat: o[0], lng: o[1], label: `${umd} 시가지 (${stLawd().startsWith('517') || stLawd().startsWith('518') ? '군청' : '시청'} 부근)` };
      return { lat: x.lat, lng: x.lng, label: umd, big };
    }
  }
  if (!stLawd()) return null;
  const [lat, lng] = GW_XY[stLawd()];
  return { lat, lng, label: umd ? `${umd} (중심 좌표를 몰라 시군 중심 사용)` : '시군 중심' };
}
async function stRun(center) {
  const box = $('stMsg'), rv = $('stR').value; ST.hh = numOf($('stHH'));
  if (rv === 'emd') ST.scope = 'emd'; else { ST.scope = 'r'; ST.r = +rv || ST.r || 500; }
  stSave();
  const emd = center.emd || '';   // 읍면동 코드(8자리)가 있으면 그 읍면동 전체, 없으면(지도 클릭·주소·다른 탭에서 넘어옴) 반경
  SITE = { center, parcels: [], detail: {}, picked: new Set(), demo: false, emd: emd ? { code: emd, bbox: center.bbox } : null };
  box.innerHTML = emd ? `<span class="spin"></span>${center.label} 필지·용도지역을 V월드에서 받는 중… (넓은 읍·면은 30초 넘게 걸릴 수 있어요)`
    : `<span class="spin"></span>${center.label} 반경 ${ST.r}m 필지·용도지역을 V월드에서 받는 중…`;
  try {
    const jm = encodeURIComponent(ST.jm.join(','));
    const j = await api(emd ? `/api/vworld?op=parcels&emd=${emd}&minArea=300&jm=${jm}` : `/api/vworld?op=parcels&lat=${center.lat}&lng=${center.lng}&r=${ST.r}&minArea=300&jm=${jm}`);
    SITE.parcels = j.parcels;
    if (j.emd) SITE.emd = j.emd;
    const dr = j.dropped || {}, cut = dr.over ? ` <b>후보가 많아 고른 지목·넓은 땅 순으로 ${n0(j.parcels.length)}개만 받았습니다 (조건에 맞는 땅 ${n0(j.parcels.length + dr.over)}개).</b>` : '';
    box.innerHTML = emd
      ? `${center.label.replace(/ 전체$/, '')} 필지 ${n0(j.scanned)}개를 받아 도로·하천 등(${n0(dr.jimok || 0)}개)과 300㎡ 미만(${n0(dr.small || 0)}개)을 빼고 ${n0(j.parcels.length)}개를 평가했습니다.${cut}${j.partial ? ` <b>필지가 아주 많아 V월드에서 일부(${n0(j.total)}개 중 ${n0(j.scanned)}개)만 받았습니다. 반경으로 나눠 찾아보세요.</b>` : ''} 지도의 빈 곳을 누르면 그곳을 중심으로 반경 ${ST.r}m를 다시 찾습니다.`
      : `필지 ${n0(j.scanned)}개를 받아 300㎡ 이상 ${n0(j.parcels.length)}개를 평가했습니다.${j.truncated ? ' <b>필지가 많아 일부만 받았습니다. 반경을 줄이세요.</b>' : ''}${center.big ? ' <b>넓은 읍·면이라 경계 가운데가 시가지가 아닐 수 있습니다.</b>' : ''} 지도의 빈 곳을 누르면 그곳을 중심으로 다시 찾습니다.`;
  } catch (e) {
    SITE.parcels = demoParcels(center.lat, center.lng, emd ? Math.max(center.w || 0, center.h || 0, 1000) / 2 : ST.r); SITE.demo = true;
    box.innerHTML = `<b style="color:var(--mag)">예시 필지입니다(실제 땅 아님).</b> ${!hasServer || !e.status ? 'V월드 조회는 정식 사이트(배포 후)에서만 됩니다.' : e.status === 501 ? '서버에 V월드 인증키(VWORLD_KEY)가 없습니다.' : 'V월드 조회 실패: ' + e.message} 화면 사용법을 확인하는 용도로만 쓰세요.`;
  }
  scoreAll(); stDraw();
  if (ST.noBuilt && !SITE.demo) stDetail();   // 건물 빼기가 켜져 있으면 바로 지금 쓰임 확인
}
// 상세(토지이용상황·소유·규제)를 반영하면 순위가 바뀌어 새로 올라온 필지도 확인해야 함
// → 상위 10위가 모두 확인될 때까지 20필지씩 최대 4번 반복
async function stDetail() {
  if (SITE.demo) { toast('예시 필지에는 소유·규제 정보가 없습니다.'); return; }
  let done = 0, err = '';
  for (let round = 0; round < 4; round++) {
    const top = filtered().slice(0, 20).filter(p => !SITE.detail[p.pnu]);
    if (!top.length || (round > 0 && filtered().slice(0, 10).every(p => SITE.detail[p.pnu]))) break;
    $('stMsg').innerHTML = `<span class="spin"></span>토지이용상황·소유·토지이용계획 확인 중… (${done + top.length}필지째)`;
    try {
      const j = await api('/api/vworld?op=detail&pnus=' + top.map(p => p.pnu).join(','));
      j.list.forEach(d => { SITE.detail[d.pnu] = d; }); done += j.list.length;
    } catch (e) { err = e.message; break; }
    scoreAll();
  }
  const built = filtered().slice(0, 10).filter(p => /아파트|연립|다세대|상업|업무|단독|주거기타|공업/.test((SITE.detail[p.pnu] || {}).use || '')).length;
  $('stMsg').textContent = err ? '상세 조회 실패: ' + err : done ? `${done}필지 상세를 반영해 점수를 다시 매겼습니다. 상위 10위 중 건물이 있는 땅 ${built}곳.` : '상위 필지는 이미 모두 확인했습니다.';
  scoreAll(); stDraw();
}
const pCol = s => s >= 75 ? 'var(--ok)' : s >= 55 ? 'var(--sky)' : s >= 40 ? '#f0a020' : '#9aa6c2';
// ---- 지도: 웹 메르카토르(배경지도 타일과 같은 좌표) ----
const TS = 256;
const mx = (lng, z) => (lng + 180) / 360 * TS * 2 ** z;
const my = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TS * 2 ** z; };
const mLng = (x, z) => x / (TS * 2 ** z) * 360 - 180;
const mLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (TS * 2 ** z)))) * 180 / Math.PI;
const BASES = [['white', '일반 지도'], ['Satellite', '위성'], ['off', '지도 끄기']];
function stDraw() {
  const list = filtered(), top = list.slice(0, 30), c = SITE.center;
  if (!c) { $('stMap').innerHTML = '<p class="note">조건을 정하고 "후보지 찾기"를 누르세요.</p>'; $('stTbl').innerHTML = ''; stCalc(); return; }
  const W = Math.max(300, $('stMap').clientWidth || 600), H = Math.min(600, Math.max(380, Math.round(W * 0.68)));
  const base = SITE.demo ? 'off' : (ST.base || 'white');
  // 반경 원이 화면 짧은 변에 들어오도록 확대 단계(소수) 결정
  const eb = SITE.emd && SITE.emd.bbox, cosL = Math.cos(c.lat * Math.PI / 180);   // 읍면동 전체: 경계 범위가 화면에 들어오게
  const z0 = eb ? Math.log2(156543.03392 * cosL / Math.max((eb[2] - eb[0]) * 111320 * cosL / (W * 0.92), (eb[3] - eb[1]) * 110540 / (H * 0.92), 0.05))
    : Math.log2(156543.03392 * cosL * Math.min(W, H) / (2.15 * ST.r));
  const z = Math.max(9, Math.min(19, z0 + (SITE.zAdj || 0))), vc = SITE.vc || c;   // 확대 보정·보기 중심 (지도 버튼·휠·끌기)
  SITE.zAdj = z - z0;
  const mpp = 156543.03392 * Math.cos(c.lat * Math.PI / 180) / 2 ** z, cx = mx(vc.lng, z), cy = my(vc.lat, z);
  const X = lng => W / 2 + mx(lng, z) - cx, Y = lat => H / 2 + my(lat, z) - cy;
  SITE.view = { W, H, toLL: (x, y) => ({ lng: mLng(cx + x - W / 2, z), lat: mLat(cy + y - H / 2, z) }) };
  let g = '';
  if (base !== 'off') {   // 배경지도 타일 (서버 /api/tile 중계)
    const zi = Math.min(19, Math.floor(z)), s = 2 ** (z - zi), tw = TS * s;
    const x0 = Math.floor((cx - W / 2) / tw), x1 = Math.floor((cx + W / 2) / tw), y0 = Math.floor((cy - H / 2) / tw), y1 = Math.floor((cy + H / 2) / tw);
    const layers = base === 'Satellite' ? ['Satellite', 'Hybrid'] : [base];
    layers.forEach(l => { for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) g += `<image href="/api/tile?l=${l}&z=${zi}&x=${tx}&y=${ty}" x="${(tx * tw - cx + W / 2).toFixed(1)}" y="${(ty * tw - cy + H / 2).toFixed(1)}" width="${tw.toFixed(1)}" height="${tw.toFixed(1)}" preserveAspectRatio="none" onerror="this.remove()"/>`; });
    if (base === 'white') g += `<rect width="${W}" height="${H}" fill="var(--panel)" opacity=".25"/>`;   // 후보가 더 잘 보이게 배경을 살짝 흐리게
  } else {
    SITE.parcels.forEach(p => { if (!top.includes(p)) g += `<polygon points="${p.ring.map(q => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' ')}" fill="var(--soft)" stroke="var(--line)" stroke-width=".5" data-pk="${p.pnu}" style="cursor:pointer"/>`; });
  }
  if (SITE.emd) {   // 읍면동 경계 (없으면 범위 사각형)
    const er = SITE.emd.ring && SITE.emd.ring.length ? SITE.emd.ring : eb ? [[eb[0], eb[1]], [eb[2], eb[1]], [eb[2], eb[3]], [eb[0], eb[3]]] : [];
    if (er.length) g += `<polygon points="${er.map(q => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--navy)" stroke-width="2" stroke-dasharray="7 5" opacity=".75" style="pointer-events:none"/>`;
  } else g += `<circle cx="${X(c.lng)}" cy="${Y(c.lat)}" r="${ST.r / mpp}" fill="none" stroke="var(--navy)" stroke-width="1.5" stroke-dasharray="6 5" opacity=".7"/>`;
  // 후보 필지: 점수 색으로 진하게, 테두리 두껍게
  top.slice().reverse().forEach(p => {
    const pk = SITE.picked.has(p.pnu), col = pCol(p.score), pts = p.ring.map(q => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' ');
    g += `<polygon class="cand" points="${pts}" data-pk="${p.pnu}" fill="${col}" fill-opacity="${base === 'Satellite' ? 0.35 : 0.55}" stroke="${pk ? 'var(--mag)' : col}" stroke-width="${pk ? 4 : 2.2}" stroke-linejoin="round" style="cursor:pointer"><title>${top.indexOf(p) + 1}위 · ${p.addr} · ${p.jmX || ''} · ${n0(p.area)}㎡ · ${p.zoneX || '용도지역 미확인'} · ${p.score}점</title></polygon>`;
  });
  // 1~10위 번호 배지 (필지가 작아도 보이게 원형 배지)
  top.slice(0, 10).forEach((p, i) => {
    const bx = X(p.lng), by = Y(p.lat), col = SITE.picked.has(p.pnu) ? 'var(--mag)' : pCol(p.score);
    g += `<g class="badge" data-pk="${p.pnu}" style="cursor:pointer"><circle cx="${bx}" cy="${by}" r="12" fill="#fff" stroke="${col}" stroke-width="3"/><text x="${bx}" y="${by + 4.5}" text-anchor="middle" style="font:800 13px 'Red Hat Display',sans-serif;fill:#0b1424;stroke:none">${i + 1}</text></g>`;
  });
  g += `<g style="pointer-events:none"><circle cx="${X(c.lng)}" cy="${Y(c.lat)}" r="6" fill="var(--mag)" stroke="#fff" stroke-width="2"/><text x="${X(c.lng) + 10}" y="${Y(c.lat) - 9}" style="font-weight:700;fill:#0b1424;stroke:#fff;stroke-width:4px;paint-order:stroke">${c.label}</text></g>`;
  const bar = 100 / mpp;
  g += `<g style="pointer-events:none"><rect x="10" y="${H - 34}" width="${bar + 20}" height="24" rx="4" fill="#fff" opacity=".85"/><line x1="20" x2="${20 + bar}" y1="${H - 16}" y2="${H - 16}" stroke="#0b1424" stroke-width="3"/><text x="20" y="${H - 21}" style="fill:#0b1424;stroke:none;font-size:11px">100m</text></g>`;
  if (base !== 'off') g += `<text x="${W - 8}" y="${H - 8}" text-anchor="end" style="font-size:11px;fill:#333;stroke:#fff;stroke-width:3px;paint-order:stroke;pointer-events:none">배경지도 © V월드</text>`;
  $('stMap').innerHTML = `<div class="row" style="margin:0 0 8px">${SITE.demo ? '<span class="note" style="margin:0">예시 필지라 배경지도는 표시하지 않습니다.</span>' : BASES.map(([k, t]) => `<button type="button" class="btn sm${base === k ? ' pri' : ''}" data-base="${k}">${t}</button>`).join('')}</div>`
    + `<div class="mapwrap" style="position:relative;overflow:hidden;border-radius:6px"><svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" style="cursor:crosshair;background:var(--soft);display:block;touch-action:none" role="img" aria-label="후보 필지 지도">${g}</svg>`
    + `<div class="mapctl"><button type="button" data-zoom="1" aria-label="확대" title="확대">＋</button><button type="button" data-zoom="-1" aria-label="축소" title="축소">－</button><button type="button" data-zoom="0" aria-label="처음 보기로" title="처음 보기로 (찾은 반경 전체)">맞춤</button></div>`
    + `<a class="mapnaver" href="${naverAt(vc.lat, vc.lng, Math.round(z))}" target="_blank" rel="noopener noreferrer">네이버 지도에서 보기 ↗</a></div>`
    + `<div class="legend" style="margin-top:6px"><span><i style="background:var(--ok)"></i>75점 이상</span><span><i style="background:var(--sky)"></i>55~74</span><span><i style="background:#f0a020"></i>40~54</span><span><i style="background:#9aa6c2"></i>40 미만</span><span><i style="background:#fff;box-shadow:inset 0 0 0 2px var(--mag)"></i>고른 필지</span><span>번호 = 순위 · 필지·번호를 누르면 선택 · 끌어서 이동 · 휠·＋−로 확대·축소 · 빈 곳을 (끌지 않고) 누르면 그곳 중심으로 다시 찾기</span></div>`;
  $('stTbl').innerHTML = top.length ? `<thead><tr><th></th><th>#</th><th>주소</th><th>지목</th><th class="n">면적</th><th>용도지역</th><th class="n">공시지가</th><th class="n">점수</th><th>주변 시설 거리</th><th>평가</th></tr></thead><tbody>${top.map((p, i) => { const d = SITE.detail[p.pnu]; return `<tr data-row="${p.pnu}"><td><input type="checkbox" data-pk="${p.pnu}" ${SITE.picked.has(p.pnu) ? 'checked' : ''} aria-label="${p.addr} 선택" style="width:18px;min-height:18px"></td><td>${i + 1}</td><td style="white-space:normal;min-width:180px">${p.addr} ${naverLink(p.addr)}${d && d.use ? `<br><small style="color:var(--mute)">${d.use} · ${d.road || ''} · ${d.height || ''}</small>` : ''}</td><td>${p.jmX || '-'}</td><td class="n">${n0(p.area)}㎡</td><td>${p.zoneX || '<span style="color:var(--mute)">미확인</span>'}</td><td class="n">${p.jiga ? n0(p.jiga / 1e4) + '만/㎡' : '-'}</td><td class="n"><b style="color:${pCol(p.score)}">${p.score}</b></td><td style="min-width:150px">${SITE.fac && SITE.fac[p.pnu] ? facChips(SITE.fac[p.pnu]) : facBtn(`data-facone="${p.pnu}"`)}</td><td style="white-space:normal;font-size:13px;color:var(--mute);min-width:200px">${partsHTML(p)}${d && d.plans && d.plans.length ? `<br>${d.plans.slice(0, 4).join(', ')}` : ''}</td></tr>`; }).join('')}</tbody>` : '<tbody><tr><td>조건에 맞는 필지가 없습니다. 반경을 넓히거나 지목·용도지역 조건을 풀어 보세요.</td></tr></tbody>';
  const hidden = ST.noBuilt ? filtered(true).length - list.length : 0, unchecked = list.filter(p => !SITE.detail[p.pnu]).length;
  $('stCount').textContent = `조건에 맞는 필지 ${n0(list.length)}개 중 상위 ${top.length}개` + (hidden ? ` · 건물 있는 땅 등 ${n0(hidden)}개 뺌` : '') + (ST.noBuilt && unchecked ? ` · 지금 쓰임 미확인 ${n0(unchecked)}개 포함` : '');
  stCalc();
}
function stParams() {
  const ps = SITE.parcels.filter(p => SITE.picked.has(p.pnu));
  if (!ps.length) return null;
  const area = ps.reduce((a, p) => a + p.area, 0), main = ps.reduce((a, p) => p.area > a.area ? p : a, ps[0]);
  const jiga = ps.reduce((a, p) => a + (p.jiga || 0) * p.area, 0) / area;
  const zone = (SITE.detail[main.pnu] || {}).zone1 || main.zoneX || main.zone || '';
  const rule = FE.zoneRule(zone) || ['미확인', 60, 250];
  return { ps, main, zone, rule, P: { area, jiga, far: ST.far || rule[2], cover: Math.min(ST.cover, rule[1]), landX: ST.landX, unitCost: ST.unitCost, effP: ST.effP, underP: ST.underP } };
}
function stApplyState(x, raw) {   // raw: 추천 계산 중 — 추천 구성을 쓰지 않음
  const rec = !raw && recLive();
  const custom = !raw && ST.mixMode === 'custom' && customUnits().length;
  const base = rec ? { ...S, units: recUnits(SITE.rec) } : custom ? { ...S, units: customUnits() } : mixUnits() === DEF_MIX ? { ...S, units: DEF_MIX.map(u => ({ ...u, n: ST.hh || 100 })) } : S;   // 타입 비율 기준 (추천 구성 > 사업 개요 > 기본 59형)
  const sc = FE.siteScale(base, x.P), s = clone(S);
  sc.direct = costByMethod(ST.costM || 'basic', sc.gfa, sc.supply, sc.under, x.P.unitCost);   // 공사비 기준(기본형건축비·조달청·직접 단가)
  s.meta.jiga = Math.round(x.P.jiga || 0);   // 평균 개별공시지가(원/㎡) — 기금 담보 추정 등에 씀
  if (x.P.jiga > 0) { s.corp.col = Math.round(x.P.area * x.P.jiga / M); if (s._blank) delete s._blank['corp.col']; }   // 순담보가격 추정 = 공시지가 × 대지면적
  s.units = sc.units; s.cost.siteArea = Math.round(x.P.area); s.cost.land = Math.round(sc.land / M); s.cost.direct = Math.round(sc.direct / M); s.meta.floor = sc.floors;
  const code = stLawd(), moved = code !== S.meta.lawd || isBlank('meta.lawd');
  if (s._blank) ['meta.lawd', 'meta.umd', 'meta.addr', 'meta.floor', 'cost.siteArea', 'cost.land', 'cost.direct', 'units'].forEach(k => delete s._blank[k]);
  if (moved) { s.meta.lawd = code; s.meta.umd = ''; rgCoef(s, code); s.units.forEach(u => { u.cnt = 0; }); }
  if (rec) {   // 추천 구성: 평형별 시세·거래 건수와 공급 유형까지 같이 넣음
    const ru = recUnits(SITE.rec); s.units.forEach(u => { const m = ru.find(z => z.e === u.e); if (m) { u.mkt = m.mkt; u.cnt = m.cnt; } });
    if (SITE.rec.fin) {   // 추천안의 재원(지원 제안·기금·사채)도 함께 — 세대수가 조금 달라지면 비율로 맞춤
      const kk = s.units.reduce((a, u) => a + u.n, 0) / Math.max(1, SITE.rec.units0);
      Object.entries(SITE.rec.fin).forEach(([k2, v]) => { s.fin[k2] = /Rate|Grace|Term/.test(k2) ? v : Math.round(v * kk); if (s._blank) delete s._blank['fin.' + k2]; });
    }
    s.meta.type = SITE.rec.t; s.meta.period = Math.max(+s.meta.period || 0, FE.DUTY[SITE.rec.t] >= 50 ? 50 : 30);
    if (s._blank) ['meta.type', 'meta.period'].forEach(k => delete s._blank[k]);
  }
  const a = String(x.main.addr || '').replace(/^\(예시\)\s*/, '').replace(/^강원(특별자치)?도\s*\S+[시군]\s*/, '');
  s.meta.addr = a + (x.ps.length > 1 ? ` 외 ${x.ps.length - 1}필지` : '');
  const um = a.split(/\s+/)[0]; if (um && umdList(stLawd()).some(u => normU(u) === normU(um))) s.meta.umd = um;
  return { s, sc, moved };
}
function stCalc() {
  const box = $('stCalc'); if (!box) return;
  const x = stParams();
  if (!x) { box.innerHTML = '<p class="note" style="margin-top:0">지도나 표에서 필지를 고르면 그 땅으로 지을 수 있는 규모와 사업비를 계산합니다.</p>'; st3dSync(); return; }
  const { s, sc } = stApplyState(x), Rx = FE.run(s), H = FE.headline(Rx), Cx = Rx.Cfull || Rx.C;
  const inp = (id, l, v, u, h) => `<div class="f"><label for="${id}">${l}</label><div class="unit"><input id="${id}" data-st="${id}" inputmode="decimal" value="${NUMF(v)}"><span>${u}</span></div>${h ? `<small class="eok">${h}</small>` : ''}</div>`;
  box.innerHTML = `<p style="margin-top:0"><b>${x.main.addr}</b>${x.ps.length > 1 ? ` 외 ${x.ps.length - 1}필지` : ''} ${x.ps.map(p => naverLink(p.addr, x.ps.length > 1 ? p.addr.split(' ').pop() : '')).join(' ')} · 합계 <b>${n0(x.P.area)}㎡</b> · ${x.zone || '용도지역 미확인'} · 평균 공시지가 ${n0(x.P.jiga / 1e4)}만원/㎡${SITE.demo ? ' <b style="color:var(--mag)">(예시 필지)</b>' : ''}</p>
<div class="grid3">${inp('far', '계획 용적률', x.P.far, '%', `${x.rule[0]} 상한 ${x.rule[2]}% (시행령, 조례 확인)`)}${inp('cover', '계획 건폐율', x.P.cover, '%', `상한 ${x.rule[1]}% · 아파트는 보통 15~25%`)}${inp('landX', '토지비 = 공시지가 ×', x.P.landX, '배', '보상·매입가 수준')}<div class="f"><label for="stCostM">공사비 기준</label><div><select id="stCostM">${COST_M.map(([k, t]) => `<option value="${k}"${(ST.costM || 'basic') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div><small class="eok" style="text-align:left">기본형건축비 ${eokTxt(costByMethod('basic', sc.gfa, sc.supply, sc.under))} · 조달청 ${eokTxt(costByMethod('pps', sc.gfa, sc.supply, sc.under))} · 단가 ${eokTxt(costByMethod('unit', sc.gfa, sc.supply, sc.under, x.P.unitCost))}</small></div>${inp('unitCost', '공사비 단가 (직접 입력일 때, 연면적)', x.P.unitCost, '원/㎡', '지상+지하 연면적 ㎡당 직접공사비')}${inp('effP', '지상 연면적 중 주택공급면적', x.P.effP, '%', '')}${inp('underP', '지하 연면적 (지상 대비)', x.P.underP, '%', '주차장 등')}</div>
<h3 style="margin:14px 0 6px;font-size:16px">세대 구성</h3><div id="stRecBox">${stRecHTML(sc)}</div>
<div class="big" style="margin-top:12px">${big([['지상 연면적', n0(sc.gfa) + '㎡'], [recLive() ? `세대수 (추천 · ${FE.TYPE_NAME[SITE.rec.t]})` : ST.mixMode === 'custom' ? '세대수 (직접 입력 구성)' : '세대수 (사업 개요 타입 비율)', n0(sc.hh) + '세대'], ['층수 (용적률 ÷ 건폐율)', sc.floors + '층'], ['토지비', eok(sc.land)], ['직접공사비', eok(sc.direct)], ['총사업비', eok(Cx.TC)], [recLive() && SITE.rec.fin ? '합산 NPV (추천 재원 포함)' : '합산 NPV (현재 가정)', eok(H.npv), H.npv >= 0 ? 'pos' : 'neg']])}</div>
<p class="note">세대 타입 비율·임대료·재원·분양 조건은 지금 입력값을 그대로 씁니다. 재원(국고·기금)은 세대수가 바뀐 만큼 다시 넣어야 합니다. 건폐율·용적률은 시행령 상한이 기본이라 시군 조례·지구단위계획으로 낮아질 수 있습니다.</p>
<div class="row"><button class="btn pri" id="stApply">이 사업지로 사업 설정</button><button class="btn" id="st3dOpen">3D 배치 보기</button><button class="btn" id="stLocRun">주변 입지 조사</button><button class="btn" id="stClear">선택 해제</button></div>`;
  st3dSync();
}
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.id === 'stFind' && $('stR') && $('stR').value === 'emd' && !($('stUmd') || {}).value) { toast('「고른 읍면동 전체」는 읍면동을 먼저 고르세요.'); $('stUmd') && $('stUmd').focus(); return; }
  if (t.id === 'stFind' && $('stR') && $('stR').value === 'emd' && !(emdList || []).some(x => x.name === $('stUmd').value && x.cd)) { toast('이 읍면동의 경계 정보를 받지 못해 전체 조회를 할 수 없습니다. 반경으로 찾아 주세요.'); return; }
  if (t.id === 'stFind') { const c = await stCenter(); if (!c) { toast('먼저 시군을 고르세요. 강원 18개 시군 어디든 찾을 수 있고, 한꺼번에 보려면 아래 「강원 전체 탐색」을 쓰세요.'); $('stLawd') && $('stLawd').focus(); return; } stRun(c); }
  if (t.id === 'stGeo') {
    const a = $('stAddr').value.trim(), name = (GW.find(g => g[0] === stLawd()) || [])[1];
    if (!a) return;
    $('stMsg').innerHTML = '<span class="spin"></span>주소를 찾는 중…';
    try { const j = await api('/api/vworld?op=geocode&addr=' + encodeURIComponent(`강원특별자치도 ${name} ${a}`)); stRun({ lat: j.lat, lng: j.lng, label: j.refined }); }
    catch (err) { $('stMsg').textContent = !hasServer || !err.status ? '주소 검색은 정식 사이트(배포 후)에서만 됩니다. 읍면동을 골라 "후보지 찾기"를 누르세요.' : err.message; }
  }
  if (t.id === 'stDetail') stDetail();
  if (t.id === 'stClear') { SITE.picked.clear(); stDraw(); }
  if (t.id === 'stApply') {
    const x = stParams(); if (!x) return;
    const { s, sc, moved } = stApplyState(x);
    S = s; if (moved) SV = null; buildFields(); fillFields(); unitTable(); update();
    if (moved) loadUmd(S.meta.lawd);
    toast(`사업지를 넣었습니다: ${stName()} ${n0(x.P.area)}㎡, ${n0(sc.hh)}세대, 토지비 ${eok(sc.land)}.` + (recLive() ? ` 추천 세대 구성·공급 유형(${FE.TYPE_NAME[SITE.rec.t]})·평형별 시세까지 넣었습니다. 재원 조달 탭을 확인하세요.` : moved ? ' 시군이 바뀌었으니 시세 조사부터 다시 하세요.' : ' 재원 조달 탭을 다시 확인하세요.'));
    goTab('ov');
  }
  const bb = t.closest && t.closest('[data-base]');
  if (bb) { ST.base = bb.dataset.base; stSave(); stDraw(); return; }
  const badge = t.closest && t.closest('#stMap .badge');
  if (badge) { const id = badge.dataset.pk; SITE.picked.has(id) ? SITE.picked.delete(id) : SITE.picked.add(id); stDraw(); return; }
  const svgMap = t.closest && !t.closest('polygon') && t.closest('#stMap svg');
  if (svgMap && SITE.dragged) { SITE.dragged = false; return; }
  if (svgMap && SITE.view) {   // 지도 빈 곳 클릭 → 그 지점을 중심으로 다시 찾기
    const r = svgMap.getBoundingClientRect(), p = SITE.view.toLL((e.clientX - r.left) * SITE.view.W / r.width, (e.clientY - r.top) * SITE.view.H / r.height);
    stRun({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6), label: '지도에서 고른 곳' });
    return;
  }
  const pk = t.closest && t.closest('polygon[data-pk]');
  if (pk) { const id = pk.dataset.pk; SITE.picked.has(id) ? SITE.picked.delete(id) : SITE.picked.add(id); stDraw(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches && t.matches('#stTbl input[data-pk]')) { t.checked ? SITE.picked.add(t.dataset.pk) : SITE.picked.delete(t.dataset.pk); stDraw(); }
  if (t.dataset && t.dataset.jm) { ST.jm = [...document.querySelectorAll('[data-jm]:checked')].map(x => x.dataset.jm); stSave(); if (SITE.center) { scoreAll(); stDraw(); } }
  if (t.id === 'stLawd') { ST.lawd = t.value; ST.umd = ''; stSave(); emdList = null; SITE = { center: null, parcels: [], detail: {}, picked: new Set(), demo: false }; $('stMsg').textContent = ''; stForm().then(stDraw); }
  if (t.id === 'stUmd') { ST.umd = t.value; stSave(); }
  if (t.id === 'stZone') { ST.zone = t.value; stSave(); if (SITE.center) { scoreAll(); stDraw(); } }
  if (t.id === 'stNoBuilt') { ST.noBuilt = t.checked; stSave(); if (SITE.center) { stDraw(); if (ST.noBuilt && !SITE.demo) stDetail(); } }
  if (t.id === 'stJiga') { ST.maxJiga = numOf(t); stSave(); if (SITE.center) stDraw(); }
  if (t.id === 'stHH') { ST.hh = numOf(t); stSave(); if (SITE.center) { scoreAll(); stDraw(); } }
  if (t.dataset && t.dataset.st) { ST[t.dataset.st] = numOf(t); stSave(); stCalc(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'stAddr') $('stGeo').click(); });
// ---------------------------------------------------------------------
// 주변 입지 조사 (api/area.js — 공공데이터포털: 공동주택 단지·기본정보, 주민등록 인구·세대,
// 상가(상권), 병·의원, 버스정류소, 초중등학교 위치, 강원교육청 학교개황)
// ---------------------------------------------------------------------
const LOC = {};   // 필지 묶음 → 조사 결과 (이 화면에서만 기억)
const LOC_R = 500;
function locKey() { const x = stParams(); return x ? x.ps.map(p => p.pnu).sort().join(',') : ''; }
function locSync() {   // 선택이 바뀌면: 이미 조사한 땅이면 다시 그리고, 아니면 안내
  const pn = $('stLocPanel'); if (!pn) return;
  const k = locKey(); if (!k) { pn.hidden = true; return; }
  if (LOC[k]) { pn.hidden = false; locDraw(LOC[k]); } else if (!pn.hidden) $('stLoc').innerHTML = '<p class="note" style="margin:0">선택한 필지가 바뀌었습니다. 「주변 입지 조사」를 누르면 이 땅 기준으로 다시 조사합니다.</p>';
}
function locCenter(x) { const r = x.main.ring || [], n = r.length || 1; return { lat: r.reduce((a, p) => a + p[1], 0) / n, lng: r.reduce((a, p) => a + p[0], 0) / n }; }
async function locRun() {
  const x = stParams(); if (!x) return;
  const pn = $('stLocPanel'), box = $('stLoc'), k = locKey(); pn.hidden = false;
  pn.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
  if (SITE.demo) { box.innerHTML = '<p class="note" style="margin:0">예시 필지라 입지 조사를 할 수 없습니다. 정식 사이트에서 실제 필지를 고르세요.</p>'; return; }
  box.innerHTML = '<p class="note" style="margin:0"><span class="spin"></span>주변 공동주택·인구·상가·병의원·버스·학교를 조사하는 중… (10~20초)</p>';
  const c = locCenter(x);
  try {
    const j = await api(`/api/area?lat=${c.lat.toFixed(6)}&lng=${c.lng.toFixed(6)}&pnu=${x.main.pnu}&r=${LOC_R}`);
    j.addr = x.main.addr; LOC[k] = j; if (locKey() === k) locDraw(j);
  } catch (err) {
    box.innerHTML = `<p class="note" style="margin:0">${!hasServer || !err.status ? '입지 조사는 정식 사이트(배포 후)에서만 됩니다.' : err.message}</p>`;
  }
}
// 입지 점수: 항목별 점수/만점. 못 받은 항목은 빼고 100점으로 환산
function locScore(j) {
  const it = [], ok = k => j[k] && j[k].ok;
  const fe = ok('fac') ? j.fac.data.elem : null, se = ok('school') ? j.school.data.find(s => /초등/.test(s.lv + s.name)) : null;
  if (ok('school') || ok('fac')) {
    const e = se || fe, dm = e ? e.d : 1e9, nm = se ? se.name : (ok('fac') && j.fac.data.desch) || '초등학교';
    it.push(['초등학교 거리', dm <= 500 ? 25 : dm <= 1000 ? 18 : dm <= 1500 ? 10 : 3, 25, e ? `${nm} ${n0(dm)}m` : '가까운 초등학교 없음']);
  }
  if (ok('bus')) {
    const b = j.bus.data, dm = b.length ? b[0].d : 1e9, n = b.filter(s => s.d <= 500).length;
    it.push(['버스정류장', dm <= 200 ? 15 : dm <= 400 ? 10 : dm <= 800 ? 5 : 0, 15, b.length ? `가장 가까운 ${b[0].name} ${n0(dm)}m · 500m 안 ${n}곳` : '주변 정류장 없음']);
  }
  if (ok('hosp')) {
    const n = j.hosp.data.filter(h => h.d <= 1000).length;
    it.push(['병·의원 (1km)', n >= 10 ? 15 : n >= 5 ? 11 : n >= 1 ? 7 : 0, 15, `${n}곳`]);
  }
  if (ok('store')) {
    const n = j.store.data.total;
    it.push([`상가 (${j.r}m)`, n >= 200 ? 15 : n >= 80 ? 11 : n >= 20 ? 7 : 3, 15, `${n0(n)}곳 · 생활밀착 ${j.store.data.daily}곳`]);
  }
  if (ok('pop') && j.pop.data.found && j.pop.data.prev) {
    const a = j.pop.data.now.hh, b = j.pop.data.prev.hh, g = b ? (a - b) / b * 100 : 0;
    it.push(['세대수 1년 변화', g >= 2 ? 15 : g >= 0 ? 11 : g >= -2 ? 6 : 2, 15, `${g >= 0 ? '+' : ''}${g.toFixed(1)}% (${n0(b)} → ${n0(a)}세대)`]);
  }
  if (ok('apt')) {
    const L = j.apt.data, y = new Date().getFullYear(), fresh = L.filter(a => a.use && y - +a.use.slice(0, 4) <= 10).length;
    it.push(['주변 아파트 (같은 동)', Math.min(15, (L.length ? 12 : 6) + (fresh ? 3 : 0)), 15, L.length ? `${L.length}단지 ${n0(L.reduce((s, a) => s + a.hh, 0))}세대 · 10년 이내 준공 ${fresh}단지` : '공동주택 단지 없음 (주거지 미형성)']);
  }
  const got = it.reduce((a, x) => a + x[1], 0), max = it.reduce((a, x) => a + x[2], 0);
  return { it, score: max ? Math.round(got / max * 100) : null };
}
function locDraw(j) {
  const box = $('stLoc'); if (!box) return;
  const sc = locScore(j), fail = ['apt', 'pop', 'store', 'hosp', 'bus', 'school', 'fac', 'mart'].filter(k => j[k] && !j[k].ok);
  const NM = { apt: '공동주택', pop: '인구·세대', store: '상가', hosp: '병·의원', bus: '버스정류소', school: '학교 위치', fac: '학교·공원·통학구역(V월드)', mart: '대형마트' };
  const fp = facParts(facDist(j)), fsum = fp.reduce((a, x) => a + x[1], 0);
  const tbl = (head, rows) => rows.length ? `<div class="scroll"><table class="tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="note">자료 없음</p>';
  const sec = [];
  if (j.school && j.school.ok) sec.push(['학교 (가까운 순)', tbl(['학교', '구분', '거리', '학생 · 학급'], j.school.data.map(s => [s.name, s.lv || '', n0(s.d) + 'm', s.stu ? `${n0(s.stu)}명 · ${s.cls || '-'}학급` : '-']))]);
  if (j.fac && j.fac.ok) { const f = j.fac.data; sec.push(['통학구역 · 학교 (도시계획시설)', `<p style="margin:0 0 6px">초등학교 통학구역 <b>${f.desch || '확인 안 됨'}</b> · 중학교 학교군 <b>${f.dmsch || '확인 안 됨'}</b></p>` + tbl(['시설', '거리'], [['초등학교', f.elem ? n0(f.elem.d) + 'm' : '2km 안에 없음'], ['중학교', f.mid ? n0(f.mid.d) + 'm' : '2km 안에 없음'], ['고등학교', f.high ? n0(f.high.d) + 'm' : '2km 안에 없음']]) + (f.schPlan && f.schPlan.length ? `<p class="note">계획만 된(미집행) 학교: ${f.schPlan.join(', ')}</p>` : '')]);
    sec.push(['공원 (도시계획시설, 지어진 곳)', f.park ? `<p style="margin:0">가장 가까운 <b>${f.park.name}</b> ${n0(f.park.d)}m${f.park.area ? ` · ${n0(f.park.area)}㎡` : ''}${f.parkPlan ? ` · 600m 안 미집행 공원 ${f.parkPlan}곳` : ''}</p>` : '<p class="note">1.2km 안에 지어진 공원 없음</p>']); }
  if (j.mart && j.mart.ok) sec.push(['대형마트·백화점 (2km 안)', tbl(['이름', '종류', '거리'], j.mart.data.map(m => [m.name, m.kind || '', n0(m.d) + 'm']))]);
  if (j.bus && j.bus.ok) sec.push(['버스정류소', tbl(['정류소', '거리'], j.bus.data.slice(0, 6).map(s => [s.name, n0(s.d) + 'm']))]);
  if (j.hosp && j.hosp.ok) sec.push(['병·의원 (가까운 순)', tbl(['이름', '종류', '거리'], j.hosp.data.slice(0, 8).map(h => [h.name, h.kind || '', n0(h.d) + 'm']))]);
  if (j.store && j.store.ok) sec.push([`상가 업종 (${j.r}m 안)`, j.store.data.by.length ? `<div class="loc-bars">${j.store.data.by.slice(0, 8).map(([k, n]) => `<div><span>${k}</span><i style="width:${Math.max(4, n / j.store.data.by[0][1] * 100)}%"></i><b>${n0(n)}</b></div>`).join('')}</div>` : '<p class="note">상가 없음</p>']);
  if (j.pop && j.pop.ok && j.pop.data.found) { const p = j.pop.data; sec.push([`인구·세대 (${p.now.name || '법정동'})`, `<p style="margin:0">${p.ym.slice(0, 4)}년 ${+p.ym.slice(4)}월 인구 <b>${n0(p.now.pop)}명</b>, <b>${n0(p.now.hh)}세대</b> (세대당 ${p.now.hh ? (p.now.pop / p.now.hh).toFixed(2) : '-'}명)${p.prev ? ` · 1년 전 ${n0(p.prev.pop)}명, ${n0(p.prev.hh)}세대` : ''}</p>`]); }
  if (j.apt && j.apt.ok) sec.push(['같은 법정동 공동주택', tbl(['단지', '세대', '동', '사용승인', '분양/임대'], j.apt.data.slice(0, 10).map(a => [a.name, a.hh ? n0(a.hh) : '-', a.dong || '-', a.use ? `${a.use.slice(0, 4)}.${a.use.slice(4, 6)}` : '-', a.sale || '-']))]);
  box.innerHTML = `<div class="loc-top"><div class="loc-score"><small>입지 점수</small><b>${sc.score ?? '-'}</b><span>/ 100</span></div>
<table class="tbl loc-it"><tbody>${sc.it.map(([l, g, m, w]) => `<tr><th>${l}</th><td class="sp-c"><b>${g}</b>/${m}</td><td>${w}</td></tr>`).join('')}</tbody></table></div>
${fp.length ? `<h3 style="font-size:15px;margin:14px 0 6px">사업지 추천 주변 시설 가점 <b style="color:var(--ok)">+${Math.round(fsum * 10) / 10}점</b> <small class="note" style="font-weight:400">배점 조정 ④ 기준</small></h3><div class="sadj">${fp.map(([n, g, t]) => `<span class="${g > 0 ? 'plus' : ''}">${n} ${g > 0 ? '+' + g : '±0'} <small>${t}</small></span>`).join('')}</div>` : ''}
${fail.length ? `<p class="note">받지 못한 자료: ${fail.map(k => `${NM[k]} (${j[k].error})`).join(' · ')} — 점수는 받은 항목만으로 100점 환산했습니다.</p>` : ''}
<div class="loc-grid">${sec.map(([h, b]) => `<section><h3>${h}</h3>${b}</section>`).join('')}</div>
<p class="note">기준점: ${j.addr || '선택 필지'} 중심. 학교·버스·병의원 거리는 직선거리입니다. 출처: 국토교통부 공동주택 단지·기본정보, 행정안전부 주민등록 인구·세대, 소상공인시장진흥공단 상가(상권), 국립중앙의료원 병·의원, 국토교통부 TAGO 버스정류소, 교육부 초중등학교 위치, 강원특별자치도교육청 학교개황.</p>`;
}
document.addEventListener('click', e => { if (e.target.id === 'stLocRun') locRun(); });

// ---------------------------------------------------------------------
// 3D 배치 보기 (site3d.js — 누를 때만 Three.js 등을 불러옴)
// ---------------------------------------------------------------------
let S3 = null, s3t = 0;
const S3API = {
  get() {
    const x = stParams(); if (!x) return null;
    const { sc } = stApplyState(x);
    return { rings: x.ps.map(p => p.ring), area: x.P.area, far: x.P.far, cover: x.P.cover, rule: x.rule, floors: sc.floors, hh: sc.hh };
  },
  calc(far, cover) {
    const x = stParams(); if (!x) return null;
    x.P.far = far; x.P.cover = cover;
    const { s, sc } = stApplyState(x), Rx = FE.run(s), Cx = Rx.Cfull || Rx.C;
    return { hh: sc.hh, direct: sc.direct, TC: Cx.TC };
  },
  apply(far, cover) {
    ST.far = Math.round(far); ST.cover = Math.round(cover * 10) / 10; stSave(); stCalc();
    toast(`3D 배치를 계획에 넣었습니다: 용적률 ${ST.far}%, 건폐율 ${ST.cover}%.`);
  },
  eokTxt
};
function st3dSync() {   // 선택 필지·계획이 바뀌면 열린 3D 보기도 따라감
  const pn = $('st3dPanel'); if (!pn) return;
  locSync();
  if (!stParams()) { pn.hidden = true; if (S3 && S3.current()) S3.current().close(); return; }
  clearTimeout(s3t); s3t = setTimeout(() => { if (S3 && S3.current()) S3.current().refresh(); }, 150);
}
document.addEventListener('click', async e => {
  if (e.target.id !== 'st3dOpen') return;
  const pn = $('st3dPanel'); pn.hidden = false;
  const box = $('st3d');
  if (!S3) box.innerHTML = '<p class="note"><span class="spin"></span>3D 도구(Three.js) 불러오는 중…</p>';
  try { S3 = S3 || await import('./site3d.js'); S3.open(box, S3API); }
  catch (err) { box.innerHTML = `<p class="note">3D 보기를 열지 못했습니다(${String(err.message || err).slice(0, 90)}). 브라우저가 WebGL을 지원하는지 확인하세요.</p>`; }
  pn.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
});
document.querySelectorAll('.tabs button[data-v="st"]').forEach(b => b.addEventListener('click', () => { stForm(); setTimeout(stDraw, 0); }));

// ---------------------------------------------------------------------
// 강원 전체 탐색: 18개 시군 시청·군청 부근을 차례로 훑어 시군별 빈 땅 상위 후보를 모음
// 조건(용도지역·지목·목표 세대수·공시지가 상한)은 사업지 추천 입력칸 값을 그대로 씀. 건물 있는 땅·공원·도로는 늘 뺌.
// ---------------------------------------------------------------------
let GWS = store.get('fs-gwscan', null), gwStop = false;
async function gwOne(i, r, rows) {   // 시군 하나 탐색 → rows에 상위 3곳(없으면 '없음' 한 줄)
  const [code, name] = GW[i], [lat, lng] = GW_XY[code];
  $('gwMsg').innerHTML = `<span class="spin"></span>${name} 필지 받는 중 (${i + 1}/${GW.length})`;
  const j = await api(`/api/vworld?op=parcels&lat=${lat}&lng=${lng}&r=${r}&minArea=500`);
  const site = { parcels: j.parcels, detail: {} };
  scoreAll(site);
  // 상위 후보의 지금 쓰임만 가볍게 확인(lite) → 건물 있는 땅을 빼면 새로 올라오는 후보도 확인 (최대 2번, 30필지)
  // 소유·토지이용계획은 '지도에서 보기'로 그 땅을 열 때 확인 — V월드가 몰린 요청을 끊어서 호출을 줄임
  for (let round = 0; round < 2 && !gwStop; round++) {
    const list = filtered(false, site, true), todo = list.slice(0, 15).filter(p => !site.detail[p.pnu]);
    if (!todo.length || (round > 0 && list.slice(0, 5).every(p => site.detail[p.pnu]))) break;
    $('gwMsg').innerHTML = `<span class="spin"></span>${name} 상위 후보 지금 쓰임 확인 중 (${i + 1}/${GW.length})`;
    const d = await api('/api/vworld?op=detail&lite=1&pnus=' + todo.map(p => p.pnu).join(','));
    d.list.forEach(x => { site.detail[x.pnu] = x; });
    scoreAll(site);
  }
  const best = filtered(false, site, true).filter(p => site.detail[p.pnu]).slice(0, 3);   // 지금 쓰임까지 확인된 땅만
  best.forEach((p, k) => { const d = site.detail[p.pnu] || {}; rows.push({ code, name, k: k + 1, pnu: p.pnu, addr: p.addr, area: p.area, zone: p.zoneX, jm: p.jmX, use: d.use || '', owner: d.owner || '', jiga: p.jiga, score: p.score, lat: p.lat, lng: p.lng, why: p.why.join(' · '), parts: p.parts }); });
  if (!best.length) rows.push({ code, name, none: true, scanned: j.scanned, trunc: j.truncated });
}
async function gwRun() {
  if (!hasServer) { $('gwMsg').textContent = '강원 전체 탐색은 정식 사이트(배포 후)에서만 됩니다.'; return; }
  gwStop = false; $('gwRun').disabled = true; $('gwStop').hidden = false;
  if ($('stHH')) ST.hh = numOf($('stHH')); stSave();
  const r = +$('gwR').value, rows = [], t0 = Date.now();
  let fails = [];
  GWS = { at: Date.now(), r, rows, fails, done: 0 };
  const tryOne = async i => {
    try { await gwOne(i, r, rows); return true; }
    catch (e) {
      GWS.lastErr = e.message;
      if (e.status === 501 || e.status === 401) GWS.stopMsg = e.status === 401 ? '접근코드가 필요합니다. 위쪽 "접근코드"를 눌러 넣어 주세요.' : '서버에 V월드 인증키(VWORLD_KEY)가 없어 탐색할 수 없습니다.';
      else if (!e.status) GWS.stopMsg = '서버에 연결하지 못했습니다: ' + e.message;
      return false;
    }
  };
  for (let i = 0; i < GW.length && !gwStop && !GWS.stopMsg; i++) {
    $('gwBar').style.width = (i / GW.length * 100) + '%';
    if (!(await tryOne(i))) fails.push(i);
    GWS.done = i + 1; store.set('fs-gwscan', GWS); gwDraw();
    if (i < GW.length - 1 && !gwStop) await new Promise(ok => setTimeout(ok, 1500));   // 시군 사이 쉬기 (V월드 부담 줄이기)
  }
  // V월드가 연달아 받은 요청을 끊는 경우가 있어, 실패한 시군은 잠깐 쉬었다가 한 번 더
  if (fails.length && !gwStop && !GWS.stopMsg) {
    $('gwMsg').innerHTML = `<span class="spin"></span>실패한 ${fails.length}개 시군을 잠시 뒤 다시 조회합니다…`;
    await new Promise(ok => setTimeout(ok, 8000));
    const again = [];
    for (const i of fails) { if (gwStop) { again.push(i); continue; } if (!(await tryOne(i))) again.push(i); store.set('fs-gwscan', GWS); gwDraw(); }
    fails = again;
  }
  GWS.fails = fails.map(i => GW[i][1]); store.set('fs-gwscan', GWS);
  $('gwBar').style.width = '100%'; $('gwRun').disabled = false; $('gwStop').hidden = true;
  if (GWS.stopMsg) { $('gwMsg').textContent = GWS.stopMsg; gwDraw(); return; }
  const found = rows.filter(x => !x.none).length;
  $('gwMsg').textContent = `${GWS.done}개 시군에서 빈 땅 후보 ${found}곳을 찾았습니다 (${Math.round((Date.now() - t0) / 1000)}초)` + (GWS.fails.length ? ` · 실패: ${GWS.fails.join(', ')} — 다시 실행해 보세요` : '') + (gwStop ? ' · 중지됨' : '');
  gwDraw();
}
function gwDraw() {
  const box = $('gwTbl'); if (!box) return;
  if (!GWS || !GWS.rows.length) { box.innerHTML = ''; return; }
  const gi = c => GW.findIndex(g => g[0] === c); GWS.rows.sort((p, q) => gi(p.code) - gi(q.code) || (p.k || 0) - (q.k || 0));
  const ok = GWS.rows.filter(x => !x.none), best = ok.slice().sort((a, b) => b.score - a.score).slice(0, 5);
  const sumBox = $('gwSum');
  if (sumBox) sumBox.innerHTML = best.length ? `<div class="rgsum" style="margin:10px 0"><div><small style="color:var(--mute)">강원 전체 상위 5</small><br>${best.map((x, i) => `<button class="btn sm" data-gwgo="${x.pnu}" style="margin:4px 6px 0 0">${i + 1}. ${x.name} ${x.addr.replace(/^강원(특별자치)?도\s*\S+[시군]\s*/, '')} · ${n0(x.area)}㎡ · ${x.score}점</button>`).join('')}</div></div>` : '';
  box.innerHTML = `<thead><tr><th>시군</th><th>#</th><th>주소 · 지금 쓰임 · 소유</th><th>지목</th><th class="n">면적</th><th>용도지역</th><th class="n">공시지가</th><th class="n">점수</th><th>주변 시설 거리</th><th>평가</th><th></th></tr></thead><tbody>${GWS.rows.map(x => x.none
    ? `<tr><td><b>${x.name}</b></td><td></td><td colspan="9" style="color:var(--mute)">시청·군청 반경 ${GWS.r >= 1000 ? GWS.r / 1000 + 'km' : GWS.r + 'm'} 안에 조건에 맞는 빈 땅이 없습니다 (필지 ${n0(x.scanned || 0)}개 조회${x.trunc ? ', 일부만 받음' : ''}). 읍면동을 바꿔 사업지 추천으로 찾아보세요.</td></tr>`
    : `<tr data-row="${x.pnu}"><td>${x.k === 1 ? `<b>${x.name}</b>` : ''}</td><td>${x.k}</td><td style="white-space:normal;min-width:220px">${x.addr.replace(/^강원(특별자치)?도\s*/, '')}<br><small style="color:var(--mute)">${x.use || '<span style="color:#b86e00">지금 쓰임 확인 안 됨</span>'}${x.owner ? ' · ' + x.owner : ''}</small></td><td>${x.jm || '-'}</td><td class="n">${n0(x.area)}㎡</td><td>${x.zone || '-'}</td><td class="n">${x.jiga ? n0(x.jiga / 1e4) + '만/㎡' : '-'}</td><td class="n"><b style="color:${pCol(x.score)}">${x.score}</b></td><td style="min-width:150px">${x.fd ? facChips(x.fd) : facBtn(`data-facgw="${x.pnu}"`)}</td><td style="min-width:260px">${partsHTML(x)}</td><td><button class="btn sm" data-gwgo="${x.pnu}">지도에서 보기</button></td></tr>`).join('')}</tbody>`;
  if ($('gwAt')) $('gwAt').textContent = `${new Date(GWS.at).toLocaleString('ko-KR')} 탐색 · 반경 ${GWS.r >= 1000 ? GWS.r / 1000 + 'km' : GWS.r + 'm'} · ${GWS.done}/${GW.length}개 시군`;
}
document.addEventListener('click', async e => {
  if (e.target.id === 'gwRun') gwRun();
  if (e.target.id === 'gwStop') { gwStop = true; e.target.disabled = true; setTimeout(() => { e.target.disabled = false; }, 1500); }
  const go = e.target.closest && e.target.closest('[data-gwgo]');
  if (go && GWS) {   // 그 시군으로 바꿔 그 필지를 중심으로 다시 찾고 선택
    const x = GWS.rows.find(r => r.pnu === go.dataset.gwgo); if (!x) return;
    ST.lawd = x.code; ST.umd = ''; stSave(); emdList = null;
    await stForm();
    $('stR').value = '500';
    await stRun({ lat: x.lat, lng: x.lng, label: x.addr.replace(/^강원(특별자치)?도\s*\S+[시군]\s*/, '') });
    SITE.picked = new Set([x.pnu]); stDraw();
    $('stMap').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
  }
});
document.querySelectorAll('.tabs button[data-v="st"]').forEach(b => b.addEventListener('click', () => setTimeout(gwDraw, 0)));

// ---------------------------------------------------------------------
// 강원 도유지 분석 · 시·군유지 분석 (사업지 분석)
//  도유지: 강원특별자치도 「공유재산 및 관리현황」(2026.5.15, 일반재산 토지 8,924필지) — data/gw-doyuji.json
//  시군유지: V월드 토지소유정보(WFS, 소유구분 '군유지' = 시·군 소유) 반경 조회 + 시군 공개 목록(동해·영월)
//  고른 필지 → 주소로 필지 찾기(V월드) → 토지특성·소유·규제(V월드) → 사업지 추천과 같은 점수
// ---------------------------------------------------------------------
const PUB = { doyu: null, gunyu: null, go: { sel: new Set(), res: {}, grp: '' }, gu: { sel: new Set(), res: {}, list: null } };
const PUB_F = Object.assign({ goGun: -1, goJm: ['대', '잡종지', '전', '답', '과수원', '목장용지', '공장용지', '창고용지', '주차장', '학교용지'], goMin: 1000, goLease: 'all', goNoSan: true,
  guLawd: 'all', guUmd: '', guR: 700, guOwn: ['군유지', '국유지'], guMin: 1000 }, store.get('fs-pub', {}));
if (!PUB_F.v2) { PUB_F.guLawd = 'all'; PUB_F.v2 = 1; }
if (!PUB_F.v3) { if (!PUB_F.guOwn.includes('국유지')) PUB_F.guOwn.push('국유지'); PUB_F.v3 = 1; }   // 국유지 분석: 국유지도 기본으로   // 예전 기본값(춘천) → 강원 전체
const pubSave = () => store.set('fs-pub', PUB_F);
const guRn = () => PUB_F.guR === 'emd' ? 700 : (+PUB_F.guR || 700);   // 시·군유지 반경(m) — 「읍면동 전체」면 강원 전체 탐색은 700m
const JM_BAD = /도로|하천|구거|제방|유지|공원|묘지|철도|수도용지|사적지|종교용지/;
const gunOf = addr => { const g = GW.find(([, n]) => String(addr).startsWith(n)); return g ? g[0] : ''; };
async function pubLoad(kind) {
  if (PUB[kind]) return PUB[kind];
  const r = await fetch(kind === 'doyu' ? 'data/gw-doyuji.json' : 'data/gw-gunyuji.json'); if (!r.ok) throw new Error('목록 파일을 불러오지 못했습니다 (' + r.status + ')');
  return (PUB[kind] = await r.json());
}
// 고른 필지(주소) → 필지·토지특성 → 점수
async function pubCheck(addrs, box, scope) {
  const st = PUB[scope], todo = addrs.filter(a => !st.res[a]).slice(0, 10);
  if (!todo.length) return pubResDraw(addrs, box, scope);
  box.innerHTML = `<p class="note"><span class="spin"></span>${todo.length}필지를 V월드에서 찾고 토지특성·소유·규제를 확인하는 중…</p>`;
  try {
    const j = await api('/api/vworld?op=lookup&addrs=' + encodeURIComponent(todo.join('|')));
    const found = j.list.filter(x => x.pnu);
    const det = found.length ? await api('/api/vworld?op=detail&pnus=' + found.map(x => x.pnu).join(',')) : { list: [] };
    j.list.forEach(x => { st.res[x.addr] = { ...x, d: det.list.find(d => d.pnu === x.pnu) || null }; });
    pubResDraw(addrs, box, scope); await pubFac(todo.map(a => st.res[a]).filter(Boolean), box);
  } catch (e) { box.innerHTML = `<p class="note">${!hasServer || !e.status ? '필지 확인은 정식 사이트(배포 후)에서만 됩니다.' : e.message}</p>`; return; }
  pubResDraw(addrs, box, scope);
}
function pubScore(list) {   // 사업지 추천과 같은 점수(배점 조정 반영)
  const site = { parcels: list.filter(x => x.pnu).map(x => ({ pnu: x.pnu, addr: x.vaddr || x.addr, area: x.area, jiga: (x.d && x.d.jiga) || x.jiga, fill: x.fill || 0.6, ring: x.ring, jimok: x.jimok, zone: (x.d && x.d.zone1) || '' })), detail: {} };
  list.forEach(x => { if (x.d) site.detail[x.pnu] = x.d; });
  site.fac = {}; list.forEach(x => { if (x.fd) site.fac[x.pnu] = x.fd; });   // 주변 시설 가점도 사업지 추천과 같게
  scoreAll(site); return site.parcels;
}
function pubResDraw(addrs, box, scope) {
  const st = PUB[scope], L = addrs.map(a => st.res[a]).filter(Boolean), ps = pubScore(L); st.lastAddrs = addrs;
  if (!L.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<h3 style="font-size:16px;margin:14px 0 6px">확인한 필지 (사업지 추천 점수)</h3><div class="scroll"><table class="tbl"><thead><tr><th>소재지</th><th>지목 · 지금 쓰임</th><th class="n">면적</th><th>용도지역</th><th class="n">공시지가</th><th>소유</th><th class="n">점수</th><th>주변 시설 거리</th><th>평가</th><th></th></tr></thead><tbody>${L.map(x => {
    if (!x.pnu) return `<tr><td>${x.addr}</td><td colspan="9" style="color:var(--mute)">${x.error || '필지를 찾지 못했습니다'}</td></tr>`;
    const p = ps.find(q => q.pnu === x.pnu) || {}, d = x.d || {};
    return `<tr><td style="white-space:normal;min-width:160px">${x.addr} ${naverLink('강원특별자치도 ' + x.addr)}</td><td>${d.jimok || x.jimok || '-'}${d.use ? `<br><small style="color:var(--mute)">${d.use}${d.road ? ' · ' + d.road : ''}</small>` : ''}</td><td class="n">${n0(x.area)}㎡</td><td>${d.zone1 || '-'}</td><td class="n">${d.jiga || x.jiga ? n0((d.jiga || x.jiga) / 1e4) + '만/㎡' : '-'}</td><td>${d.owner || '-'}</td><td class="n"><b style="color:${pCol(p.score || 0)}">${p.score ?? '-'}</b></td><td style="min-width:150px">${x.fd ? facChips(x.fd) : facBtn(`data-facpub="${scope}|${x.addr}"`)}</td><td style="white-space:normal;font-size:13px;min-width:220px">${p.parts ? partsHTML(p) : ''}</td><td><button class="btn sm" data-pubgo="${x.pnu}" data-scope="${scope}">사업지 추천에서 보기</button></td></tr>`;
  }).join('')}</tbody></table></div><p class="note">점수는 사업지 추천과 같은 기준(배점 조정 포함)입니다. 공시지가 항목은 확인한 필지끼리 비교합니다. 「사업지 추천에서 보기」를 누르면 그 땅을 중심으로 주변 후보와 함께 다시 찾고, 사업 규모·사업비·3D 배치·주변 입지까지 이어서 볼 수 있습니다.</p>`;
}
async function pubGo(pnu, scope) {
  const x = Object.values(PUB[scope].res).find(r => r.pnu === pnu); if (!x) return;
  const code = gunOf(x.addr) || PUB_F.guLawd;
  goTab('st'); ST.lawd = code; ST.umd = ''; stSave(); emdList = null;
  await stForm(); $('stR').value = '500';
  await stRun({ lat: x.lat, lng: x.lng, label: x.addr.replace(/^\S+[시군]\s*/, '') });
  SITE.picked = new Set([pnu]); stDraw();
  $('stMap').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pubgo]'); if (b) pubGo(b.dataset.pubgo, b.dataset.scope); });

// ---- 공용 지도: V월드 배경지도(/api/tile) 위에 필지 도형·점 (도유지·시·군유지 분석) ----
// F: [{ ring:[[lng,lat]...] | lat,lng, r(점 반지름 px), fill, stroke, op, w, attr:'data-..="..."', title, label }]
const PUB_BASE = Object.assign({ go: 'white', gu: 'white' }, store.get('fs-pubbase', {}));
function pubMap(F, scope, o = {}) {
  // 크기: 사업지 추천 지도처럼 지금 화면(패널) 폭에 맞춤 — 창 크기를 바꾸면 다시 그림
  const hostW = (($(PM_HOST[scope]) || {}).clientWidth) || ((document.querySelector(PM_PANEL[scope]) || {}).clientWidth || 0) || 880;
  const W = o.W || Math.max(300, Math.min(1600, Math.round(hostW))), H = o.H || Math.min(680, Math.max(360, Math.round(W * 0.6))), base = PUB_BASE[scope] || 'white';
  const pts = F.flatMap(f => f.ring && f.ring.length ? f.ring : isFinite(f.lat) && f.lat ? [[f.lng, f.lat]] : []);
  if (!pts.length) return '<p class="note">지도에 그릴 위치가 없습니다.</p>';
  const lo = [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1]))], hi = [Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
  if (o.fit) { lo[0] = Math.min(lo[0], o.fit[0]); lo[1] = Math.min(lo[1], o.fit[1]); hi[0] = Math.max(hi[0], o.fit[2]); hi[1] = Math.max(hi[1], o.fit[3]); }
  const span = (a, b) => Math.max(1e-9, b - a);
  let z = Math.floor(Math.log2(Math.min(W * 0.86 / span(mx(lo[0], 0), mx(hi[0], 0)), H * 0.86 / span(my(hi[1], 0), my(lo[1], 0)))));
  z = Math.max(7, Math.min(o.maxZ || 18, z));
  let cLng = (lo[0] + hi[0]) / 2, cLat = (lo[1] + hi[1]) / 2;
  const Vw = PUB_VIEW[scope]; if (Vw) { z = Math.max(7, Math.min(19, Vw.z)); cLng = Vw.lng; cLat = Vw.lat; }   // 확대·끌기로 바꾼 보기
  PUB_MAPS[scope] = { F, o, W, H, z, c: [cLng, cLat] };
  const cx = mx(cLng, z), cy = my(cLat, z);
  const X = lng => mx(lng, z) - cx + W / 2, Y = lat => my(lat, z) - cy + H / 2;
  let g = '';
  if (base !== 'off') {
    const x0 = Math.floor((cx - W / 2) / TS), x1 = Math.floor((cx + W / 2) / TS), y0 = Math.floor((cy - H / 2) / TS), y1 = Math.floor((cy + H / 2) / TS);
    (base === 'Satellite' ? ['Satellite', 'Hybrid'] : [base]).forEach(l => { for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) g += `<image href="/api/tile?l=${l}&z=${z}&x=${tx}&y=${ty}" x="${(tx * TS - cx + W / 2).toFixed(1)}" y="${(ty * TS - cy + H / 2).toFixed(1)}" width="${TS}" height="${TS}" preserveAspectRatio="none" onerror="this.remove()"/>`; });
    if (base === 'white') g += `<rect width="${W}" height="${H}" fill="var(--panel)" opacity=".3"/>`;
  }
  const pick = f => f.attr ? ` ${f.attr} style="cursor:pointer"` : '';
  const cardKey = PUB_CARD && PUB_CARD.scope === scope ? PUB_CARD.key : null;
  F.filter(f => f.ring && f.ring.length).forEach(f => {
    if (cardKey && f.key === cardKey) f = { ...f, stroke: 'var(--ink)', w: 3.5, op: 0.75 };   // 카드를 연 필지 강조
    if (f.dot) {   // 화면에서 너무 작은 필지만 점으로 함께 표시 (확대하면 경계만)
      const xs = f.ring.map(q => X(q[0])), ys = f.ring.map(q => Y(q[1])), sz = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      if (sz < 9) g += `<circle cx="${(xs.reduce((a, v) => a + v, 0) / xs.length).toFixed(1)}" cy="${(ys.reduce((a, v) => a + v, 0) / ys.length).toFixed(1)}" r="3.5" fill="${f.fill}" stroke="#fff" stroke-width="1"${pick(f)}/>`;
    }
    g += `<polygon points="${f.ring.map(([a, b]) => `${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join(' ')}" fill="${f.fill || 'var(--mag)'}" fill-opacity="${f.op ?? 0.5}" stroke="${f.stroke || f.fill || 'var(--mag)'}" stroke-width="${f.w || 1.5}" stroke-linejoin="round"${pick(f)}>${f.title ? `<title>${f.title}</title>` : ''}</polygon>`; });
  F.filter(f => !(f.ring && f.ring.length) && f.lat).forEach(f => { g += `<circle cx="${X(f.lng).toFixed(1)}" cy="${Y(f.lat).toFixed(1)}" r="${f.r || 5}" fill="${f.fill || 'var(--mag)'}" fill-opacity="${f.op ?? 0.75}" stroke="${f.stroke || '#fff'}" stroke-width="${f.w || 1.5}"${pick(f)}>${f.title ? `<title>${f.title}</title>` : ''}</circle>`; });
  F.filter(f => f.label).forEach(f => { const p = f.ring && f.ring.length ? f.ring.reduce((a, q) => [a[0] + q[0] / f.ring.length, a[1] + q[1] / f.ring.length], [0, 0]) : [f.lng, f.lat];
    g += `<text x="${(X(p[0]) + (f.r || 4) + 3).toFixed(1)}" y="${(Y(p[1]) + 4).toFixed(1)}" style="font:600 12px 'IBM Plex Sans KR',sans-serif;fill:#0b1424;stroke:#fff;stroke-width:3.5px;paint-order:stroke;pointer-events:none">${f.label}</text>`; });
  if (o.center) g += `<circle cx="${X(o.center.lng)}" cy="${Y(o.center.lat)}" r="${o.center.rm ? o.center.rm / (156543.03392 * Math.cos(o.center.lat * Math.PI / 180) / 2 ** z) : 0}" fill="none" stroke="var(--navy)" stroke-width="1.5" stroke-dasharray="6 5" opacity=".7"/><circle cx="${X(o.center.lng)}" cy="${Y(o.center.lat)}" r="5" fill="var(--ink)" stroke="#fff" stroke-width="2"/>`;
  const mpp = 156543.03392 * Math.cos(cLat * Math.PI / 180) / 2 ** z, nice = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].find(m => m / mpp >= 70) || 50000;
  g = `<g class="pm-g">${g}</g>`;
  g += `<g style="font:12px 'IBM Plex Sans KR',sans-serif"><rect x="8" y="${H - 30}" width="${nice / mpp + 16}" height="22" rx="4" fill="#fff" opacity=".85"/><line x1="16" y1="${H - 14}" x2="${16 + nice / mpp}" y2="${H - 14}" stroke="#0b1424" stroke-width="2"/><text x="16" y="${H - 18}" fill="#0b1424">${nice >= 1000 ? nice / 1000 + 'km' : nice + 'm'}</text></g>`;
  const bb = [['white', '일반'], ['Satellite', '위성'], ['off', '끄기']].map(([k, t]) => `<button type="button" class="btn sm${base === k ? ' pri' : ''}" data-pubbase="${scope}:${k}" aria-pressed="${base === k}">${t}</button>`).join('');
  const zb = `<div class="pm-zoom" role="group" aria-label="지도 확대·축소"><button type="button" data-pubzoom="${scope}:in" aria-label="확대" title="확대 (휠 위로)">＋</button><button type="button" data-pubzoom="${scope}:out" aria-label="축소" title="축소 (휠 아래로)">－</button><button type="button" data-pubzoom="${scope}:fit" aria-label="전체 맞춤" title="처음 보기로">맞춤</button></div>`;
  return `<div class="pm" data-pubmap="${scope}"><div class="pub-mapbar"><span class="note" style="margin:0">배경지도</span><span class="seg">${bb}</span>${o.legend || ''}<span class="note" style="margin:0 0 0 auto;font-size:12px">휠·＋－로 확대, 끌어서 이동</span></div><div class="pm-box"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.aria || '지도'}" style="width:100%;height:auto;display:block;background:var(--soft);border:1px solid var(--line);border-radius:6px;overflow:hidden;touch-action:none;cursor:grab">${g}</svg>${zb}${cardInMap(scope, X, Y, W, H)}</div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pubbase]'); if (!b) return;
  const [sc, k] = b.dataset.pubbase.split(':'); PUB_BASE[sc] = k; store.set('fs-pubbase', PUB_BASE); pubRe(sc);
});
const PUB_VIEW = {}, PUB_MAPS = {};
const PM_HOST = { go: 'goMap', gu: 'guMap', gup: 'guPubMap' }, PM_PANEL = { go: '#goBox', gu: '#guBox', gup: '#guBox' };
let pmResizeT = 0;
window.addEventListener('resize', () => { clearTimeout(pmResizeT); pmResizeT = setTimeout(() => { Object.keys(PUB_MAPS).forEach(sc => { const el = document.querySelector(`[data-pubmap="${sc}"]`), m = PUB_MAPS[sc]; if (el && el.offsetParent && Math.abs(el.clientWidth - m.W) > 24) pubRe(sc); }); }, 250); });
const lngOf = (x, z) => x / (TS * 2 ** z) * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (TS * 2 ** z)))) * 180 / Math.PI;
function pubRe(scope) { const m = PUB_MAPS[scope], el = document.querySelector(`[data-pubmap="${scope}"]`); if (m && el) el.outerHTML = pubMap(m.F, scope, m.o); }
function pubZoom(scope, dz, sx, sy) {
  const m = PUB_MAPS[scope]; if (!m) return;
  const z0 = m.z, nz = Math.max(7, Math.min(19, z0 + dz)); if (nz === z0) return;
  let cx = mx(m.c[0], z0), cy = my(m.c[1], z0); const k = 2 ** (nz - z0);
  if (sx != null) { const wx = cx + (sx - m.W / 2), wy = cy + (sy - m.H / 2); cx = wx * k - (sx - m.W / 2); cy = wy * k - (sy - m.H / 2); } else { cx *= k; cy *= k; }
  PUB_VIEW[scope] = { z: nz, lng: lngOf(cx, nz), lat: latOf(cy, nz) }; pubRe(scope);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pubzoom]'); if (!b) return;
  const [sc, a] = b.dataset.pubzoom.split(':');
  if (a === 'fit') { delete PUB_VIEW[sc]; pubRe(sc); } else pubZoom(sc, a === 'in' ? 1 : -1);
});
let pmWheelT = 0;
document.addEventListener('wheel', e => {
  const svg = e.target.closest && e.target.closest('[data-pubmap] svg'); if (!svg) return;
  e.preventDefault(); if (Date.now() - pmWheelT < 180) return; pmWheelT = Date.now();
  const sc = svg.closest('[data-pubmap]').dataset.pubmap, m = PUB_MAPS[sc], r = svg.getBoundingClientRect();
  pubZoom(sc, e.deltaY < 0 ? 1 : -1, (e.clientX - r.left) * m.W / r.width, (e.clientY - r.top) * m.H / r.height);
}, { passive: false });
let pmDrag = null, pmMoved = false;
document.addEventListener('pointerdown', e => {
  const svg = e.target.closest && e.target.closest('[data-pubmap] svg'); if (!svg || e.button !== 0) return;
  const sc = svg.closest('[data-pubmap]').dataset.pubmap, r = svg.getBoundingClientRect(), m = PUB_MAPS[sc];
  pmDrag = { sc, x0: e.clientX, y0: e.clientY, k: m.W / r.width, g: svg.querySelector('.pm-g'), svg }; pmMoved = false;
});
document.addEventListener('pointermove', e => {
  if (!pmDrag) return;
  const dx = (e.clientX - pmDrag.x0) * pmDrag.k, dy = (e.clientY - pmDrag.y0) * pmDrag.k;
  if (!pmMoved && Math.hypot(dx, dy) < 5) return;
  pmMoved = true; pmDrag.svg.style.cursor = 'grabbing'; if (pmDrag.g) pmDrag.g.setAttribute('transform', `translate(${dx.toFixed(1)},${dy.toFixed(1)})`);
});
document.addEventListener('pointerup', e => {
  if (!pmDrag) return; const D = pmDrag; pmDrag = null;
  if (!pmMoved) return;
  const m = PUB_MAPS[D.sc], dx = (e.clientX - D.x0) * D.k, dy = (e.clientY - D.y0) * D.k;
  const cx = mx(m.c[0], m.z) - dx, cy = my(m.c[1], m.z) - dy;
  PUB_VIEW[D.sc] = { z: m.z, lng: lngOf(cx, m.z), lat: latOf(cy, m.z) }; pubRe(D.sc);
  setTimeout(() => { pmMoved = false; }, 0);
});
document.addEventListener('click', e => { if (pmMoved && e.target.closest && e.target.closest('[data-pubmap]')) { e.stopPropagation(); e.preventDefault(); pmMoved = false; } }, true);   // 끌기 끝의 클릭은 필지 고르기로 치지 않음
// ---- 지도 정보 카드: 필지(또는 읍면동 원)를 누르면 그 자리에 뜨고, 확대·이동해도 그 필지를 따라감 ----
let PUB_CARD = null;   // { scope, key, lat, lng }
const ringC = r => { const n = r.length || 1; return { lat: r.reduce((a, q) => a + q[1], 0) / n, lng: r.reduce((a, q) => a + q[0], 0) / n }; };
const cRow = (k, v) => v === undefined || v === null || v === '' ? '' : `<tr><th>${k}</th><td>${v}</td></tr>`;
const cBtns = (key, scope, sel, extra = '') => `<div class="pc-act">
<button type="button" class="btn sm${sel ? '' : ' pri'}" data-cardsel="${scope}">${sel ? '확인 대상에서 빼기' : '확인 대상에 넣기'}</button>
<button type="button" class="btn sm" data-cardchk="${scope}">점수·주변 시설 보기</button>
<button type="button" class="btn sm" data-cardgo="${scope}">사업지 추천에서 보기</button>${extra}</div>`;
function cardHTML(scope, key) {
  if (scope === 'go' && key.startsWith('emd:')) {   // 읍면동 원
    const k = key.slice(4), L = (PUB.go.L || []).filter(r => r[0].startsWith(k + ' '));
    return `<div class="pc-h"><b>${k}</b><small>도유지 모아 보기</small></div><table>${cRow('필지', n0(L.length) + '필지')}${cRow('면적 합계', n0(L.reduce((s, r) => s + r[4], 0)) + '㎡')}${cRow('대부중', n0(L.filter(r => r[7]).length) + '필지')}${cRow('가장 큰 필지', L.length ? (L.slice().sort((a, b) => b[4] - a[4])[0][0].replace(k + ' ', '') + ' · ' + n0(Math.max(...L.map(r => r[4]))) + '㎡') : '')}</table>
<div class="pc-act"><button type="button" class="btn sm pri" data-cardemd="${k}">이 읍면동 필지 경계 보기</button></div>`;
  }
  if (scope === 'go') {
    const r = (PUB.go.L || []).find(x => x[0] === key) || (PUB.doyu && PUB.doyu.rows.find(x => x[0] === key)); if (!r) return '';
    const g = GEO[key] || {};
    return `<div class="pc-h"><b>${r[0]}</b><small>도유지 · 일반재산</small></div><table>
${cRow('실지목', r[2] + (r[3] && r[3] !== r[2] ? ` <small>(공부 ${r[3]})</small>` : ''))}${cRow('면적', n0(r[4]) + '㎡' + (r[5] && r[5] !== r[4] ? ` <small>(공부 ${n0(r[5])}㎡)</small>` : '') + (g.area && Math.abs(g.area - r[4]) > r[4] * 0.05 ? ` <small>· 지적도 ${n0(g.area)}㎡</small>` : ''))}
${cRow('대부', r[7] ? '<b style="color:#b86e00">대부중</b> (지금 빌려준 땅)' : '미대부')}${cRow('공시지가', g.jiga ? (g.jiga >= 1e5 ? (Math.round(g.jiga / 1e3) / 10).toLocaleString('ko-KR') + '만원/㎡' : n0(g.jiga) + '원/㎡') : '')}${cRow('재산관리관', r[6].replace(/^강원특별자치도\s*/, ''))}${cRow('PNU', g.pnu ? `<small>${g.pnu}</small>` : '')}</table>
${cBtns(key, 'go', PUB.go.sel.has(key), `<a class="btn sm" href="${naverSearch('강원특별자치도 ' + r[0])}" target="_blank" rel="noopener noreferrer">네이버 지도 ↗</a>`)}`;
  }
  if (scope === 'gu') {
    const x = PUB.gu.list && PUB.gu.list.list.find(q => q.pnu === key); if (!x) return '';
    const c = ringC(x.ring || []), gun = x.gun || (GW.find(g => g[0] === PUB_F.guLawd) || [])[1] || '';
    return `<div class="pc-h"><b>${pnuAddr(x.pnu, gun)}</b><small>${x.owner || x.code}</small></div><table>
${cRow('소유', x.owner)}${cRow('지목', x.jimok)}${cRow('면적', n0(x.area) + '㎡')}${cRow('공유자', x.n ? x.n + '명' : '')}${cRow('소유권 변동', ymd(x.chg))}${cRow('PNU', `<small>${x.pnu}</small>`)}</table>
${cBtns(key, 'gu', PUB.gu.sel.has(key), c.lat ? `<a class="btn sm" href="${naverAt(c.lat, c.lng, 17)}" target="_blank" rel="noopener noreferrer">네이버 지도 ↗</a>` : '')}`;
  }
  if (scope === 'gup') {
    const G = PUB.gunyu, name = (GW.find(g => g[0] === PUB_F.guLawd) || [])[1] || '', L = G && G.lists[name], r = L && L.find(q => q[0] === key); if (!r) return '';
    return `<div class="pc-h"><b>${r[0]}</b><small>${name} 공개 시·군유지</small></div><table>${cRow('지목', r[1])}${cRow('면적', n0(r[2]) + '㎡')}${cRow('대부', r[4] ? (r[3] ? '<b style="color:var(--ok)">대부 가능</b>' : '대부 불가') : '')}</table>
${cBtns(key, 'gup', !!(PUB.gu.selA && PUB.gu.selA.has(key)), `<a class="btn sm" href="${naverSearch('강원특별자치도 ' + r[0])}" target="_blank" rel="noopener noreferrer">네이버 지도 ↗</a>`)}`;
  }
  return '';
}
// pubMap이 그릴 때 카드도 함께 (그 필지 위치에)
function cardInMap(scope, X, Y, W, H) {
  if (!PUB_CARD || PUB_CARD.scope !== scope) return '';
  const body = cardHTML(scope, PUB_CARD.key); if (!body) return '';
  const x = X(PUB_CARD.lng), y = Y(PUB_CARD.lat); if (!(x > -20 && x < W + 20 && y > -20 && y < H + 20)) return '';
  const below = y < H * 0.45, hx = x < W * 0.3 ? '0%' : x > W * 0.7 ? '-100%' : '-50%';
  return `<div class="pm-card" role="dialog" aria-label="필지 정보" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%;transform:translate(${hx},${below ? '14px' : 'calc(-100% - 14px)'})"><button type="button" class="pc-x" data-cardx aria-label="닫기">×</button>${body}</div>`;
}
function openCard(scope, key, lat, lng, ring) {
  PUB_CARD = { scope, key, lat, lng };
  // 그 필지가 지금 화면에서 작게(60px 미만) 보이면 그 필지로 확대·이동
  const m = PUB_MAPS[scope];
  if (m && isFinite(lat) && !String(key).startsWith('emd:')) {   // 읍면동 원은 확대하지 않음
    const pts = ring && ring.length ? ring : [[lng, lat]];
    const xs = pts.map(q => mx(q[0], m.z)), ys = pts.map(q => my(q[1], m.z)), size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    if (size < 60) {
      let z = 17;
      if (ring && ring.length) { const w0 = Math.max(1e-9, Math.max(...pts.map(q => mx(q[0], 0))) - Math.min(...pts.map(q => mx(q[0], 0)))), h0 = Math.max(1e-9, Math.max(...pts.map(q => my(q[1], 0))) - Math.min(...pts.map(q => my(q[1], 0)))); z = Math.floor(Math.log2(Math.min(m.W * 0.28 / w0, m.H * 0.28 / h0))); }
      z = Math.max(14, Math.min(18, z, m.z + 6));
      const zz = Math.max(z, m.z);
      PUB_VIEW[scope] = { z: zz, lng, lat: latOf(my(lat, zz) - m.H * 0.12, zz) };   // 필지를 가운데보다 조금 아래에 → 위에 뜨는 카드가 지도 안에 들어옴
    }
  }
  pubRe(scope);
}
// 목록 표의 「지도」 단추: 지도로 올라가 그 필지를 크게 + 카드
async function focusParcel(scope, key) {
  if (scope === 'go') {
    if (!GEO[key]) { try { await geoParcels([key]); } catch (e) { toast(!hasServer || !e.status ? '필지 위치는 정식 사이트(배포 후)에서 찾을 수 있습니다.' : e.message); return; } }
    const g = GEO[key]; if (!g || !g.ring) { toast('이 필지의 위치를 V월드에서 찾지 못했습니다.'); return; }
    PUB.go.mapMode = 'parcel'; PUB.go.focus = key;
    await goMapDraw();   // 목록 101번째 이후 필지도 지도에 함께
    openCard('go', key, g.lat, g.lng, g.ring);
  } else if (scope === 'gu') {
    const x = PUB.gu.list && PUB.gu.list.list.find(q => q.pnu === key); if (!x) return; const c = ringC(x.ring || []);
    openCard('gu', key, c.lat, c.lng, x.ring);
  }
  const el = document.querySelector(`[data-pubmap="${scope}"]`); if (el) el.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'center' });
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-focus]'); if (!b) return; const [sc, k] = b.dataset.focus.split('|'); focusParcel(sc, k); });
function closeCard() { if (!PUB_CARD) return; const sc = PUB_CARD.scope; PUB_CARD = null; document.querySelectorAll('.pm-card').forEach(el => el.remove()); }
// 사업지 추천으로 넘어가 그 땅을 중심으로 다시 찾기 (도유지·국유지 공용)
async function stOpenAt(addr, lat, lng, pnu, code) {
  code = code || gunOf(addr) || (PUB_F.guLawd !== 'all' ? PUB_F.guLawd : '');
  if (!code || !lat) { toast('위치를 몰라 사업지 추천으로 넘길 수 없습니다. 「점수·주변 시설 보기」로 먼저 위치를 찾으세요.'); return; }
  goTab('st'); ST.lawd = code; ST.umd = ''; stSave(); emdList = null;
  await stForm(); $('stR').value = '500';
  await stRun({ lat, lng, label: String(addr).replace(/^\S+[시군]\s*/, '') });
  if (pnu) { SITE.picked = new Set([pnu]); stDraw(); }
  $('stMap').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
}
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('[data-cardx],[data-cardsel],[data-cardchk],[data-cardgo],[data-cardemd]'); if (!t || !PUB_CARD) return;
  e.stopPropagation();
  const { scope, key } = PUB_CARD;
  if (t.hasAttribute('data-cardx')) { closeCard(); return; }
  if (t.dataset.cardemd) { PUB.go.emd = t.dataset.cardemd; PUB.go.grp = ''; PUB.go.mapMode = 'parcel'; closeCard(); goDraw(); return; }
  if (t.dataset.cardsel) {
    if (scope === 'go') goSelToggle(key);
    else if (scope === 'gu') guToggle(key, !PUB.gu.sel.has(key));
    else { const S_ = PUB.gu.selA = PUB.gu.selA || new Set(); if (!S_.has(key) && S_.size >= 10) { toast('한 번에 10필지까지 확인할 수 있습니다.'); return; } S_.has(key) ? S_.delete(key) : S_.add(key); guDraw(); }
    return;
  }
  if (t.dataset.cardchk) {   // 고른 목록에 넣고 바로 확인
    if (scope === 'go') { if (!PUB.go.sel.has(key)) goSelToggle(key); pubCheck([...PUB.go.sel], $('goRes'), 'go'); $('goRes').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' }); }
    else if (scope === 'gu') { if (!PUB.gu.sel.has(key)) guToggle(key, true); guCheck(); $('guRes').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' }); }
    else { const S_ = PUB.gu.selA = PUB.gu.selA || new Set(); S_.add(key); pubCheck([...S_], $('guRes'), 'gu'); $('guRes').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' }); }
    return;
  }
  if (t.dataset.cardgo) {
    if (scope === 'go') { const g = GEO[key] || {}; stOpenAt(key, g.lat, g.lng, g.pnu); }
    else if (scope === 'gu') { const x = PUB.gu.list.list.find(q => q.pnu === key), c = ringC(x.ring || []); stOpenAt(pnuAddr(x.pnu, x.gun || (GW.find(g => g[0] === PUB_F.guLawd) || [])[1] || ''), c.lat, c.lng, x.pnu, x.code5 || (PUB_F.guLawd !== 'all' ? PUB_F.guLawd : '')); }
    else { const G = PUB.gunyu, name = (GW.find(g => g[0] === PUB_F.guLawd) || [])[1] || '', r = G.lists[name].find(q => q[0] === key); stOpenAt(r[0], r[4], r[5], '', PUB_F.guLawd); }
  }
}, true);
// 지도 빈 곳을 누르거나 Esc → 카드 닫기
document.addEventListener('click', e => { if (!PUB_CARD) return; const inMap = e.target.closest && e.target.closest('[data-pubmap] svg'); if (inMap && !e.target.closest('[data-gomap],[data-gupk],[data-guaddrpt],[data-goemd]')) closeCard(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && PUB_CARD) closeCard(); });

const legendHTML = items => `<span class="pub-leg">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</span>`;
// 읍면동 중심 좌표 (V월드 읍면동 경계, 시군별로 한 번 받아 브라우저에 기억)
async function emdOf(code) {
  const k = 'fs-emd-' + code, c = store.get(k, null); if (c && c.length) return c;
  const j = await api('/api/vworld?op=emd&lawd=' + code); store.set(k, j.list); return j.list;
}
// 주소 → 필지 도형 (도유지 목록용, 브라우저에 기억)
const GEO = store.get('fs-geo-doyu', {});
async function geoParcels(addrs, onProg) {
  const todo = [...new Set(addrs)].filter(a => !GEO[a]), parts = [];
  for (let i = 0; i < todo.length; i += 10) parts.push(todo.slice(i, i + 10));
  let done = 0;
  await pool(parts, 2, async part => {
    const j = await api('/api/vworld?op=lookup&addrs=' + encodeURIComponent(part.join('|')));
    j.list.forEach(x => { GEO[x.addr] = x.pnu ? { pnu: x.pnu, lat: x.lat, lng: x.lng, area: x.area, jiga: x.jiga, fill: x.fill, jimok: x.jimok, vaddr: x.vaddr, ring: x.ring } : { err: x.error || '못 찾음' }; });
    try { store.set('fs-geo-doyu', GEO); } catch { /* 저장 공간 부족이면 이번 화면에서만 */ }
    done += part.length; if (onProg) onProg(done, todo.length);
  });
}

// 도유지 지도: ① 읍면동 분포(읍면동 중심에 원, 크기 = 면적 합계) ② 필지 모양(목록 위 30필지)
async function goMapDraw() {
  const box = $('goMap'); if (!box || !PUB.go.L) return;
  if (PUB.go._sig !== (PUB.go.mapMode || 'parcel') + '|' + PUB.go.L.length + '|' + (PUB.go.grp || '') + '|' + (PUB.go.emd || '')) { delete PUB_VIEW.go; PUB.go.lim = 100; PUB.go._sig = (PUB.go.mapMode || 'parcel') + '|' + PUB.go.L.length + '|' + (PUB.go.grp || '') + '|' + (PUB.go.emd || ''); }
  const mode = PUB.go.mapMode || 'parcel', L = PUB.go.L, lim = PUB.go.lim || 100;
  const tabs = `<div class="row" style="margin:0 0 8px"><span class="seg"><button class="btn${mode === 'parcel' ? ' pri' : ''}" data-gomode="parcel" aria-pressed="${mode === 'parcel'}">필지 모양 (실제 지번 경계)</button><button class="btn${mode === 'dist' ? ' pri' : ''}" data-gomode="dist" aria-pressed="${mode === 'dist'}">읍면동 분포 (원 = 면적 합계)</button></span><span class="note" id="goMapMsg" style="margin:0"></span></div>`;
  if (mode === 'dist') {
    const codes = [...new Set(L.map(r => GW[r[1]] && GW[r[1]][0]).filter(Boolean))], need = codes.filter(c => !store.get('fs-emd-' + c, null));
    if (need.length) {
      box.innerHTML = tabs + '<p class="note"><span class="spin"></span>읍면동 위치를 받는 중… (처음 한 번만)</p>';
      try { await pool(need, 3, c => emdOf(c)); } catch (e) { box.innerHTML = tabs + `<p class="note">${!hasServer || !e.status ? '지도는 정식 사이트(배포 후)에서 나옵니다.' : e.message}</p>`; return; }
      if (!$('goMap')) return;
    }
    const grp = {};
    L.forEach(r => { const t = r[0].split(' '), k = t[0] + ' ' + t[1]; (grp[k] = grp[k] || { k, gun: t[0], emd: t[1], n: 0, a: 0, lease: 0 }).n++; grp[k].a += r[4]; grp[k].lease += r[7]; });
    const G = Object.values(grp), top = G.slice().sort((a, b) => b.a - a.a).slice(0, 8).map(x => x.k);
    const F = [];
    G.forEach(x => {
      const code = (GW.find(g => g[1] === x.gun) || [])[0], u = (store.get('fs-emd-' + code, []) || []).find(e => e.name === x.emd);
      if (!u) return;
      const on = PUB.go.emd === x.k;
      F.push({ lat: u.lat, lng: u.lng, r: Math.max(4, Math.min(26, Math.sqrt(x.a) / 28)), fill: on ? 'var(--ink)' : 'var(--mag)', op: on ? 0.9 : 0.55, stroke: '#fff', w: on ? 3 : 1.5,
        attr: `data-goemd="${x.k}" data-ll="${u.lat},${u.lng}"`, title: `${x.k}: ${x.n}필지 ${n0(x.a)}㎡ (대부중 ${x.lease})`, label: top.includes(x.k) || on ? `${x.emd} ${(Math.round(x.a / 1e3) / 10).toLocaleString('ko-KR')}만㎡` : '' });
    });
    box.innerHTML = tabs + pubMap(F, 'go', { aria: '도유지 읍면동 분포 지도', legend: legendHTML([['var(--mag)', '원 크기 = 조건에 맞는 도유지 면적 합계']]) })
      + `<p class="note" style="margin:6px 0 0">원을 누르면 그 읍면동 도유지만 아래 목록에 나옵니다${PUB.go.emd ? ` (지금: <b>${PUB.go.emd}</b> <button class="linkbtn" data-goemd="">해제</button>)` : ''}. 읍면동 중심에 모아 그린 것이라 실제 필지 위치는 「필지 모양」에서 보세요.</p>`;
    return;
  }
  const all = PUB.go.shown || [], rows = all.slice(0, lim), fr = PUB.go.focus && !rows.some(r => r[0] === PUB.go.focus) && all.find(r => r[0] === PUB.go.focus); if (fr) rows.push(fr);
  const miss = rows.map(r => r[0]).filter(a => !GEO[a]);
  if (miss.length) {
    box.innerHTML = tabs + `<p class="note" id="goMapLoad"><span class="spin"></span>필지 경계를 V월드에서 받는 중… 0/${miss.length} (한 번 받은 필지는 기억해 두어 다음엔 바로 나옵니다)</p>`;
    try { await geoParcels(miss, (n, t) => { const el = $('goMapLoad'), tx = el && (el.querySelector('.lc-txt') || el); if (tx && tx.firstChild && tx.firstChild.nodeType === 3) tx.firstChild.textContent = `필지 경계를 V월드에서 받는 중… ${n}/${t} (한 번 받은 필지는 기억해 두어 다음엔 바로 나옵니다)`; }); } catch (e) { box.innerHTML = tabs + `<p class="note">${!hasServer || !e.status ? '필지 지도는 정식 사이트(배포 후)에서 나옵니다.' : e.message}</p>`; return; }
    if (!$('goMap')) return;
  }
  const F = [], bad = [];
  rows.forEach(r => {
    const g = GEO[r[0]]; if (!g || !g.ring) { bad.push(r[0]); return; }
    const sel = PUB.go.sel.has(r[0]), col = r[7] ? '#e08a00' : 'var(--mag)';
    F.push({ key: r[0], ring: g.ring, dot: true, fill: col, op: sel ? 0.8 : 0.5, stroke: sel ? 'var(--ink)' : col, w: sel ? 3 : 1.5, attr: `data-gomap="${r[0]}" data-ll="${g.lat},${g.lng}"`, title: `${r[0]} · ${r[2]} · ${n0(r[4])}㎡${r[7] ? ' · 대부중' : ''}` });
  });
  box.innerHTML = tabs + pubMap(F, 'go', { aria: '도유지 필지 지도', legend: legendHTML([['var(--mag)', '미대부'], ['#e08a00', '대부중']]) })
    + (all.length > rows.length ? `<div class="row" style="margin:6px 0 0"><button class="btn" data-gomore="1">${Math.min(100, all.length - rows.length)}필지 더 그리기</button><span class="note" style="margin:0">지금 ${rows.length} / 목록 ${all.length}필지 (면적 큰 순)</span></div>` : '')
    + (bad.length ? `<p class="note" style="margin:6px 0 0">위치를 못 찾은 필지 ${bad.length}곳: ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? ' …' : ''}</p>` : '');
}
function goSelToggle(addr) {
  const s = PUB.go.sel;
  if (!s.has(addr) && s.size >= 10) { toast('한 번에 10필지까지 확인할 수 있습니다.'); return; }
  s.has(addr) ? s.delete(addr) : s.add(addr);
  const cb = document.querySelector(`[data-gosel="${CSS.escape(addr)}"]`); if (cb) cb.checked = s.has(addr);
  const b = $('goCheck'); if (b) { b.disabled = !s.size; b.textContent = `고른 필지 확인 (${s.size}/10)`; } const c = $('goClear'); if (c) c.disabled = !s.size;
  goMapDraw();
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-gomode],[data-goemd],[data-gomap],[data-gomore]'); if (!t) return;
  if (t.dataset.gomode) { PUB.go.mapMode = t.dataset.gomode; goMapDraw(); }
  else if (t.dataset.gomore) { PUB.go.lim = (PUB.go.lim || 100) + 100; goMapDraw(); }
  else if (t.dataset.goemd !== undefined && t.dataset.ll) { const [la, ln] = t.dataset.ll.split(',').map(Number); openCard('go', 'emd:' + t.dataset.goemd, la, ln); }
  else if (t.dataset.goemd !== undefined) { PUB.go.emd = PUB.go.emd === t.dataset.goemd ? '' : t.dataset.goemd; PUB.go.grp = ''; goDraw(); }
  else if (t.dataset.gomap) { const [la, ln] = (t.dataset.ll || '').split(',').map(Number); openCard('go', t.dataset.gomap, la, ln, (GEO[t.dataset.gomap] || {}).ring); }
});

// ---- 강원 도유지 분석 ----
async function goDraw() {
  const box = $('goBox'); if (!box) return;
  let D; try { D = await pubLoad('doyu'); } catch (e) { box.innerHTML = `<p class="note">${e.message}</p>`; return; }
  const F = PUB_F, rows = D.rows;
  const jmAll = Object.entries(rows.reduce((o, r) => { o[r[2] || '-'] = (o[r[2] || '-'] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]);
  const pass = r => (F.goGun < 0 || r[1] === F.goGun) && (!PUB.go.emd || r[0].startsWith(PUB.go.emd + ' ')) && F.goJm.includes(r[2]) && r[4] >= F.goMin && (F.goLease === 'all' || (F.goLease === 'free' ? !r[7] : r[7])) && !(F.goNoSan && / 산 ?\d/.test(r[0]));
  const L = rows.filter(pass), grpKey = r => r[0].replace(/\s+(산\s*)?\d[\d-]*(\s*\(.*\))?$/, '');
  const groups = Object.values(L.reduce((o, r) => { const k = grpKey(r); const g = (o[k] = o[k] || { k, n: 0, a: 0, gun: r[1], free: 0, max: 0 }); g.n++; g.a += r[4]; if (!r[7]) g.free++; g.max = Math.max(g.max, r[4]); return o; }, {})).sort((a, b) => b.a - a.a);
  const one = F.goGun >= 0, gName = one ? D.gun[F.goGun] : '';
  const byGun = D.gun.map((g, i) => { const x = L.filter(r => r[1] === i); return { g, n: x.length, a: x.reduce((s, r) => s + r[4], 0) }; });
  const maxA = Math.max(1, ...byGun.map(x => x.a));
  const shown = (PUB.go.grp ? L.filter(r => grpKey(r) === PUB.go.grp) : L).slice().sort((a, b) => b[4] - a[4]).slice(0, 200);
  PUB.go.L = L; PUB.go.shown = shown;
  const sel = PUB.go.sel;
  box.innerHTML = `<p class="note" style="margin-top:0">${D.src}. 도가 가진 일반재산(팔거나 빌려줄 수 있는 재산) 토지입니다. 행정재산(청사·도로 등)은 들어 있지 않습니다. 출처: 강원특별자치도 사전정보공표(재산정책과), 공공누리 제4유형.</p>
<div class="grid3" style="align-items:end">
<div class="f"><label for="goGun">시군</label><div><select id="goGun"><option value="-1">강원 전체 (18개 시군)</option>${D.gun.map((g, i) => `<option value="${i}"${F.goGun === i ? ' selected' : ''}>${g}</option>`).join('')}</select></div></div>
<div class="f"><label for="goMin">최소 면적</label><div class="unit"><input id="goMin" inputmode="decimal" value="${F.goMin}"><span>㎡</span></div></div>
<div class="f"><label for="goLease">대부(임대) 상태</label><div><select id="goLease"><option value="all"${F.goLease === 'all' ? ' selected' : ''}>전체</option><option value="free"${F.goLease === 'free' ? ' selected' : ''}>미대부만 (지금 빌려준 곳 없음)</option><option value="lease"${F.goLease === 'lease' ? ' selected' : ''}>대부중만</option></select></div></div>
</div>
<fieldset class="jmset"><legend>실지목 (실제 쓰임 기준 지목)</legend>${jmAll.map(([k, n]) => `<label class="chip${JM_BAD.test(k) ? ' bad' : ''}"><input type="checkbox" data-gojm="${k}"${F.goJm.includes(k) ? ' checked' : ''}> ${k} <small>${n0(n)}</small></label>`).join('')}<label class="chip"><input type="checkbox" id="goNoSan"${F.goNoSan ? ' checked' : ''}> 산 지번 빼기</label></fieldset>
<div class="big" style="margin:10px 0">${big([['조건에 맞는 도유지', n0(L.length) + '필지'], ['면적 합계', n0(L.reduce((s, r) => s + r[4], 0)) + '㎡'], ['미대부', n0(L.filter(r => !r[7]).length) + '필지'], ['1만㎡ 이상', n0(L.filter(r => r[4] >= 10000).length) + '필지']])}</div>
<h3 style="font-size:16px;margin:14px 0 6px">도유지 지도${PUB.go.emd ? ` — ${PUB.go.emd}` : ''}</h3><div id="goMap" class="pub-map"></div>
<div class="pub-cols${one ? ' one' : ''}" style="margin-top:14px">${one ? '' : `<section><h3>시군별 면적</h3><div class="loc-bars">${byGun.map(x => `<div style="grid-template-columns:4.5em minmax(0,1fr) 7.5em"><span>${x.g}</span><i style="width:${Math.max(x.a ? 2 : 0, x.a / maxA * 100)}%"></i><b>${(Math.round(x.a / 1e3) / 10).toLocaleString('ko-KR')}만㎡ · ${x.n}</b></div>`).join('')}</div></section>`}
<section><h3>모여 있는 곳 (같은 동·리 합계)${one ? ` — ${gName} ${groups.length}곳` : ''}</h3><p class="note" style="margin:0 0 6px">한 동·리 안에 도유지가 여러 필지면 합쳐서 쓸 수 있는지 볼 만합니다. 누르면 아래 표가 그 동·리만 보입니다.</p><div class="scroll" style="max-height:${one ? 420 : 340}px"><table class="tbl"><thead><tr><th>동·리</th><th class="n">필지</th><th class="n">면적 합계</th>${one ? '<th class="n">미대부</th><th class="n">가장 큰 필지</th><th style="min-width:40%">면적 비중</th>' : ''}</tr></thead><tbody>${groups.slice(0, one ? 80 : 40).map(g => `<tr class="${PUB.go.grp === g.k ? 'on' : ''}"><td><button class="linkbtn" data-gogrp="${g.k}">${one ? g.k.replace(gName + ' ', '') : g.k}</button></td><td class="n">${g.n}</td><td class="n">${n0(g.a)}㎡</td>${one ? `<td class="n">${g.free}</td><td class="n">${n0(g.max)}㎡</td><td><span class="gbar"><i style="width:${Math.max(2, g.a / (groups[0] ? groups[0].a : 1) * 100)}%"></i></span></td>` : ''}</tr>`).join('') || '<tr><td colspan="6">조건에 맞는 도유지가 없습니다.</td></tr>'}</tbody></table></div></section></div>
<h3 style="font-size:16px;margin:16px 0 6px">도유지 목록 ${PUB.go.grp ? `— ${PUB.go.grp} <button class="linkbtn" data-gogrp="">전체 보기</button>` : `(면적 큰 순, 위 200필지)`}</h3>
<div class="row" style="margin:0 0 6px"><button class="btn pri" id="goCheck"${sel.size ? '' : ' disabled'}>고른 필지 확인 (${sel.size}/10)</button><button class="btn" id="goClear"${sel.size ? '' : ' disabled'}>선택 비우기</button><span class="note" style="margin:0">고르면 V월드에서 용도지역·공시지가·지금 쓰임·규제를 찾아 사업지 추천 점수를 매깁니다.</span></div>
<div class="scroll" style="max-height:520px"><table class="tbl"><thead><tr><th></th><th>소재지</th><th>실지목</th><th>공부지목</th><th class="n">실면적</th><th>대부</th><th>재산관리관</th></tr></thead><tbody>${shown.map(r => `<tr><td><input type="checkbox" data-gosel="${r[0]}"${sel.has(r[0]) ? ' checked' : ''} aria-label="${r[0]} 고르기" style="width:18px;min-height:18px"></td><td style="white-space:normal">${r[0]} <button type="button" class="btn sm" data-focus="go|${r[0]}" title="지도에서 이 필지를 크게 보기">지도</button> ${naverLink('강원특별자치도 ' + r[0])}</td><td class="nw">${r[2]}</td><td class="nw">${r[3] !== r[2] ? r[3] : ''}</td><td class="n nw">${n0(r[4])}㎡</td><td class="nw">${r[7] ? '<b style="color:#b86e00">대부중</b>' : '미대부'}</td><td style="font-size:12.5px;color:var(--mute)">${r[6].replace(/^강원특별자치도\s*/, '')}</td></tr>`).join('') || '<tr><td colspan="7">조건에 맞는 도유지가 없습니다. 최소 면적을 낮추거나 지목을 더 고르세요.</td></tr>'}</tbody></table></div>
<div id="goRes"></div>`;
  if (sel.size) pubResDraw([...sel], $('goRes'), 'go');
  goMapDraw();
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'goGun') { PUB_F.goGun = +t.value; PUB.go.grp = ''; PUB.go.emd = ''; }
  else if (t.id === 'goMin') PUB_F.goMin = numOf(t);
  else if (t.id === 'goLease') PUB_F.goLease = t.value;
  else if (t.id === 'goNoSan') PUB_F.goNoSan = t.checked;
  else if (t.dataset && t.dataset.gojm) { const k = t.dataset.gojm; PUB_F.goJm = t.checked ? [...new Set([...PUB_F.goJm, k])] : PUB_F.goJm.filter(x => x !== k); }
  else if (t.dataset && t.dataset.gosel) { const k = t.dataset.gosel; if (t.checked && PUB.go.sel.size >= 10) { t.checked = false; toast('한 번에 10필지까지 확인할 수 있습니다.'); return; } t.checked ? PUB.go.sel.add(k) : PUB.go.sel.delete(k); const b = $('goCheck'); if (b) { b.disabled = !PUB.go.sel.size; b.textContent = `고른 필지 확인 (${PUB.go.sel.size}/10)`; } $('goClear').disabled = !PUB.go.sel.size; return; }
  else return;
  pubSave(); goDraw();
});
document.addEventListener('click', e => {
  const g = e.target.closest && e.target.closest('[data-gogrp]'); if (g) { PUB.go.grp = g.dataset.gogrp; if (g.dataset.gogrp) PUB.go.mapMode = 'parcel'; goDraw(); return; }
  if (e.target.id === 'goCheck') pubCheck([...PUB.go.sel], $('goRes'), 'go');
  if (e.target.id === 'goClear') { PUB.go.sel.clear(); goDraw(); }
});
document.querySelectorAll('.tabs button[data-v="go"]').forEach(b => b.addEventListener('click', () => goDraw()));

// ---- 시·군유지 분석 ----
// 시·군유지 강원 전체: 18개 시군 시청·군청 부근을 차례로 조회해 한 표·한 지도로 (중지 가능)
let guStop = false;
async function guRunAll() {
  delete PUB_VIEW.gu; PUB_CARD = null;
  const F = PUB_F, codes = GW.map(g => g[0]), all = [], counts = {}, fails = [];
  guStop = false; PUB.gu.sel.clear(); PUB.gu.addr = {};
  const btn = $('guRun'); if (btn) btn.disabled = true;
  const st = $('guStopBtn'); if (st) st.hidden = false;
  for (let i = 0; i < codes.length && !guStop; i++) {
    const code = codes[i], name = GW[i][1], [lat, lng] = GW_XY[code];
    const m = $('guMsg'); if (m) m.innerHTML = `<span class="spin"></span>${name} 시·군유지 찾는 중 (${i + 1}/18) · 지금까지 ${n0(all.length)}필지`;
    try {
      const [j] = await Promise.all([api(`/api/vworld?op=own&lat=${lat}&lng=${lng}&r=${guRn()}`), emdOf(code).catch(() => null)]);   // 읍면동 이름(카드·표)용 목록도 함께
      j.list.forEach(x => { x.gun = name; x.code5 = code; all.push(x); });
      Object.entries(j.counts || {}).forEach(([k, v]) => { counts[k] = (counts[k] || 0) + v; });
    } catch (e) { fails.push(name); if (!hasServer || !e.status) { if ($('guMsg')) $('guMsg').textContent = '공유지 찾기는 정식 사이트(배포 후)에서만 됩니다.'; break; } }
  }
  PUB.gu.list = { all: true, list: all, counts, total: Object.values(counts).reduce((a, v) => a + v, 0), r: guRn(), partial: guStop || fails.length > 0, note: fails.length ? `${fails.join('·')} 받지 못함` : guStop ? '중간에 멈춤' : '' };
  if (btn) btn.disabled = false;
  guDraw();
}
function guAllMap(rows) {
  const col = x => x.code === '05' ? 'var(--mag)' : x.code === '04' ? 'var(--sky)' : '#8a7a2e';
  const F = rows.map(x => { const r = x.ring || [], n = r.length || 1; return { lat: r.reduce((a, q) => a + q[1], 0) / n, lng: r.reduce((a, q) => a + q[0], 0) / n, r: Math.max(3, Math.min(11, Math.sqrt(x.area) / 16)), fill: PUB.gu.sel.has(x.pnu) ? 'var(--ink)' : col(x), op: 0.75, stroke: '#fff', w: 1, attr: `data-gupk="${x.pnu}" data-ll="${ringC(x.ring || []).lat},${ringC(x.ring || []).lng}"`, title: `${x.gun} · ${x.owner} · ${x.jimok || ''} ${n0(x.area)}㎡` }; });
  GW.forEach(([c, n]) => { const [lat, lng] = GW_XY[c]; F.push({ lat, lng, r: 0.1, label: n, fill: 'transparent', stroke: 'transparent' }); });
  return pubMap(F, 'gu', { aria: '강원 전체 국유지·공유지 지도', fit: [127.05, 37.0, 129.4, 38.62], legend: legendHTML([['var(--mag)', '시·군유지(군유지)'], ['var(--sky)', '도유지'], ['#8a7a2e', '국유지']]) });
}

const OWN_KIND = [['군유지', '시·군 소유 (군유지)'], ['시,도유지', '도 소유 (시,도유지)'], ['국유지', '국유지']];
let guEmd = {};
async function guDraw() {
  const box = $('guBox'); if (!box) return;
  const F = PUB_F, code = F.guLawd, isAll = code === 'all', name = isAll ? '강원 전체' : (GW.find(g => g[0] === code) || [])[1] || '';
  if (!isAll && !guEmd[code]) { try { const k = 'fs-emd-' + code, c = store.get(k, null); guEmd[code] = c && c.length ? c : (await api('/api/vworld?op=emd&lawd=' + code)).list; store.set(k, guEmd[code]); } catch { guEmd[code] = []; } }
  let G = null; try { G = await pubLoad('gunyu'); } catch { /* 공개 목록 없음 */ }
  const pubList = !isAll && G && G.lists[name];
  const R = PUB.gu.list, okOwn = x => F.guOwn.some(k => x.owner.replace(/\s/g, '') === k || (k === '군유지' && x.code === '05') || (k === '시,도유지' && x.code === '04') || (k === '국유지' && x.code === '02'));
  const rows = R ? R.list.filter(x => okOwn(x) && x.area >= F.guMin && !JM_BAD.test(x.jimok)) .sort((a, b) => b.area - a.area) : [];
  box.innerHTML = `<p class="note" style="margin-top:0">V월드 토지소유정보에서 소유구분이 「군유지」인 땅(시·군·구 또는 읍면동 소유 — 시유지 포함)을 찾아 지도에 그립니다. 「강원 전체」는 18개 시군 시청·군청 부근을 차례로 조회하고(1~3분), 시군을 고르면 그 시군의 읍면동을 중심으로 찾습니다.${pubList ? ` ${name}는 시·군이 공개한 시·군유지 목록도 아래에 지도와 함께 있습니다.` : ''}</p>
<div class="grid3" style="align-items:end">
<div class="f"><label for="guLawd">시군</label><div><select id="guLawd"><option value="all"${isAll ? ' selected' : ''}>강원 전체 (18개 시군)</option>${GW.map(([c, n]) => `<option value="${c}"${c === code ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div>
<div class="f"${isAll ? ' hidden' : ''}><label for="guUmd">읍면동 (중심)</label><div><select id="guUmd"><option value="">${name}청 부근</option>${(guEmd[code] || []).map(u => `<option value="${u.cd}"${u.cd === F.guUmd ? ' selected' : ''}>${u.name}</option>`).join('')}</select></div></div>
<div class="f"><label for="guR">${isAll ? '반경 (시군마다 시청·군청 중심)' : '찾을 범위'}</label><div><select id="guR">${[500, 700, 1000, 1500].map(r => `<option value="${r}"${guRn() === r && (isAll || F.guR !== 'emd') ? ' selected' : ''}>반경 ${r >= 1000 ? r / 1000 + 'km' : r + 'm'}</option>`).join('')}${isAll ? '' : `<option value="emd"${F.guR === 'emd' ? ' selected' : ''}>고른 읍면동 전체</option>`}</select></div></div>
<div class="f"><label for="guMin">최소 면적</label><div class="unit"><input id="guMin" inputmode="decimal" value="${F.guMin}"><span>㎡</span></div></div>
</div>
<fieldset class="jmset"><legend>소유 구분</legend>${OWN_KIND.map(([k, t]) => `<label class="chip"><input type="checkbox" data-guown="${k}"${F.guOwn.includes(k) ? ' checked' : ''}> ${t}</label>`).join('')}</fieldset>
<div class="row"><button class="btn pri" id="guRun">${isAll ? '강원 18개 시군 공유지 찾기' : '공유지 찾기'}</button><button class="btn" id="guStopBtn" hidden>중지</button><span class="note" id="guMsg" style="margin:0">${R ? `${R.emd ? `${R.emd.name || '읍면동'} 전체` : `반경 ${R.r}m 안`} ${n0(R.total)}필지 중 조건에 맞는 <b>${rows.length}필지</b> (도로·하천 등 제외)${R.counts ? ` · 소유별: ${Object.entries(R.counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${n0(v)}`).join(', ')}` : ''}${R.partial ? ` · <b style="color:#b86e00">일부만 받음${R.note ? ' (' + R.note + ')' : ''}</b>` : ''}` : ''}</span></div>
${R ? `<div class="pub-map" id="guMap">${R.all ? guAllMap(rows) : guMapHTML(R, rows)}</div>${R.all ? guGunSum(rows) : ''}
<div class="row" style="margin:8px 0 6px"><button class="btn pri" id="guCheck"${PUB.gu.sel.size ? '' : ' disabled'}>고른 필지 확인 (${PUB.gu.sel.size}/10)</button><span class="note" style="margin:0">지도나 표에서 고르세요.</span></div>
<div class="scroll" style="max-height:480px"><table class="tbl"><thead><tr><th></th>${R.all ? '<th>시군</th>' : ''}<th>필지 (PNU)</th><th>소유</th><th>지목</th><th class="n">면적</th><th class="n">공유자</th><th>소유권 변동일</th></tr></thead><tbody>${rows.slice(0, 200).map(x => `<tr><td><input type="checkbox" data-gusel="${x.pnu}"${PUB.gu.sel.has(x.pnu) ? ' checked' : ''} aria-label="${x.pnu} 고르기" style="width:18px;min-height:18px"></td>${R.all ? `<td>${x.gun}</td>` : ''}<td>${pnuText(x.pnu)} <button type="button" class="btn sm" data-focus="gu|${x.pnu}" title="지도에서 이 필지를 크게 보기">지도</button></td><td>${x.owner || x.code}</td><td>${x.jimok || '-'}</td><td class="n">${n0(x.area)}㎡</td><td class="n">${x.n || '-'}</td><td>${ymd(x.chg) || '-'}</td></tr>`).join('') || '<tr><td colspan="7">조건에 맞는 공유지가 없습니다. 반경을 넓히거나 최소 면적을 낮추세요.</td></tr>'}</tbody></table></div>` : ''}
<div id="guRes"></div>
${pubList ? `<h3 style="font-size:16px;margin:18px 0 6px">${name} 공개 시·군유지 목록 <small class="note" style="font-weight:400">${G.note}</small></h3>${guPubTable(pubList)}` : ''}`;
  if (PUB.gu.sel.size && PUB.gu.addr) pubResDraw([...PUB.gu.sel].map(p => PUB.gu.addr[p]).filter(Boolean), $('guRes'), 'gu');
}
const emdName = pnu => { const s = String(pnu), L = store.get('fs-emd-' + s.slice(0, 5), []) || []; const e = L.find(x => String(x.cd) === s.slice(0, 8)); return e ? e.name : ''; };
const pnuAddr = (pnu, gun) => { const s = String(pnu); return [gun, emdName(s), (s.slice(10, 11) === '2' ? '산 ' : '') + (+s.slice(11, 15)) + (+s.slice(15) ? '-' + (+s.slice(15)) : '')].filter(Boolean).join(' '); };
const ymd = v => /^\d{8}$/.test(String(v)) ? `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}.${String(v).slice(6)}` : (v || '');
const pnuText = p => { const s = String(p); return s.length === 19 ? `${s.slice(10, 11) === '2' ? '산 ' : ''}${+s.slice(11, 15)}${+s.slice(15) ? '-' + +s.slice(15) : ''} <small style="color:var(--mute)">${s}</small>` : s; };
function guPubTable(L) {
  const rows = L.filter(r => r[2] >= PUB_F.guMin && !JM_BAD.test(r[1])).sort((a, b) => b[2] - a[2]).slice(0, 150);
  const pts = L.filter(r => r[4] && r[2] >= PUB_F.guMin && !JM_BAD.test(r[1])), selA = PUB.gu.selA || new Set();
  const map = pts.length ? `<div class="pub-map" id="guPubMap">${pubMap(pts.map(r => ({ lat: r[4], lng: r[5], r: Math.max(3.5, Math.min(14, Math.sqrt(r[2]) / 18)), fill: selA.has(r[0]) ? 'var(--ink)' : r[3] ? 'var(--ok)' : '#9aa6c2', op: 0.8, stroke: '#fff', w: selA.has(r[0]) ? 2.5 : 1, attr: `data-guaddrpt="${r[0]}" data-ll="${r[4]},${r[5]}"`, title: `${r[0]} · ${r[1]} · ${n0(r[2])}㎡ · 대부 ${r[3] ? '가능' : '불가'}` })), 'gup', { aria: '공개 시·군유지 지도', maxZ: 16, legend: legendHTML([['var(--ok)', '대부 가능'], ['#9aa6c2', '대부 불가'], ['var(--ink)', '고른 땅']]) })}</div><p class="note" style="margin:4px 0 8px">점을 누르면 확인할 필지로 고릅니다. 점 크기 = 면적.</p>` : '<p class="note">이 목록에는 좌표가 없어 지도 대신 표로만 봅니다. 고른 필지는 「확인」에서 위치를 찾습니다.</p>';
  return map + `<div class="scroll" style="max-height:420px"><table class="tbl"><thead><tr><th></th><th>소재지</th><th>지목</th><th class="n">면적</th><th>대부 가능</th></tr></thead><tbody>${rows.map(r => `<tr><td><input type="checkbox" data-guaddr="${r[0]}"${PUB.gu.selA && PUB.gu.selA.has(r[0]) ? ' checked' : ''} aria-label="${r[0]} 고르기" style="width:18px;min-height:18px"></td><td>${r[0]} ${naverLink('강원특별자치도 ' + r[0])}</td><td>${r[1]}</td><td class="n">${n0(r[2])}㎡</td><td>${r[4] ? (r[3] ? '가능' : '불가') : '-'}</td></tr>`).join('')}</tbody></table></div><div class="row"><button class="btn" id="guPubCheck">고른 공개 목록 필지 확인</button></div>`;
}
function guMapHTML(R, rows) {
  const on = new Set(rows.map(x => x.pnu));
  const col = x => x.code === '05' || /군유/.test(x.owner) ? 'var(--mag)' : x.code === '04' || /도유/.test(x.owner) ? 'var(--sky)' : '#8a7a2e';
  const F = R.list.filter(x => x.ring && x.ring.length).map(x => on.has(x.pnu)
    ? { key: x.pnu, ring: x.ring, fill: col(x), op: PUB.gu.sel.has(x.pnu) ? 0.85 : 0.45, stroke: PUB.gu.sel.has(x.pnu) ? 'var(--ink)' : col(x), w: PUB.gu.sel.has(x.pnu) ? 3 : 1.2, attr: `data-gupk="${x.pnu}" data-ll="${ringC(x.ring || []).lat},${ringC(x.ring || []).lng}"`, title: `${x.owner || ''} ${x.jimok || ''} ${n0(x.area)}㎡` }
    : { ring: x.ring, fill: '#9aa6c2', op: 0.12, stroke: '#9aa6c2', w: 0.5, title: `${x.owner || ''} ${n0(x.area)}㎡ (조건 밖)` });
  const leg = legendHTML([['var(--mag)', '시·군유지(군유지)'], ['var(--sky)', '도유지'], ['#8a7a2e', '국유지'], ['#9aa6c2', '조건 밖']]);
  if (R.emd) {   // 읍면동 전체: 경계선을 맨 아래에 그리고 경계 범위에 맞춤
    const b = R.emd.bbox, er = R.emd.ring && R.emd.ring.length ? R.emd.ring : b ? [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]] : null;
    if (er) F.unshift({ ring: er, fill: 'none', op: 0, stroke: 'var(--navy)', w: 2, title: `${R.emd.name || '읍면동'} 경계` });
    return pubMap(F, 'gu', { aria: '시·군유지 지도', fit: b, legend: leg });
  }
  const d = R.r / 110540, e = R.r / (111320 * Math.cos(R.center.lat * Math.PI / 180));
  return pubMap(F, 'gu', { aria: '시·군유지 지도', center: { ...R.center, rm: R.r }, fit: [R.center.lng - e, R.center.lat - d, R.center.lng + e, R.center.lat + d], legend: legendHTML([['var(--mag)', '시·군유지(군유지)'], ['var(--sky)', '도유지'], ['#8a7a2e', '국유지'], ['#9aa6c2', '조건 밖']]) });
}
async function guRun() {
  delete PUB_VIEW.gu; PUB_CARD = null;
  const F = PUB_F, code = F.guLawd, u = (guEmd[code] || []).find(x => x.cd === F.guUmd), xy = GW_XY[code];
  const c = u ? { lat: u.lat, lng: u.lng } : { lat: xy[0], lng: xy[1] }, emd = F.guR === 'emd';
  if (emd && !u) { $('guMsg').textContent = '「고른 읍면동 전체」는 읍면동을 먼저 고르세요.'; return; }
  $('guMsg').innerHTML = `<span class="spin"></span>V월드 토지소유정보를 받는 중… (${emd ? `${u.name} 전체를 나눠 받아` : '범위를 칸으로 나눠 받아'} 1~2분 걸릴 수 있어요)`;
  try {
    const j = await api(emd ? `/api/vworld?op=own&emd=${u.cd}` : `/api/vworld?op=own&lat=${c.lat}&lng=${c.lng}&r=${guRn()}`);
    PUB.gu.list = { ...j, center: j.center || c, r: emd ? 0 : guRn() }; PUB.gu.sel.clear(); PUB.gu.addr = {};
    guDraw();
  } catch (e) { $('guMsg').textContent = !hasServer || !e.status ? '공유지 찾기는 정식 사이트(배포 후)에서만 됩니다.' : e.message; }
}
// 고른 PNU → 주소를 몰라도 확인할 수 있게: 도형 중심 좌표로 필지·토지특성 조회
async function guCheck() {
  const st = PUB.gu, pick = st.list.list.filter(x => st.sel.has(x.pnu));
  const box = $('guRes');
  box.innerHTML = '<p class="note"><span class="spin"></span>토지특성·소유·규제를 확인하는 중…</p>';
  try {
    const det = await api('/api/vworld?op=detail&pnus=' + pick.map(x => x.pnu).join(','));
    st.addr = st.addr || {};
    pick.forEach(x => {
      const r = x.ring || [], n = r.length || 1, lat = r.reduce((a, q) => a + q[1], 0) / n, lng = r.reduce((a, q) => a + q[0], 0) / n;
      const name = x.gun || (GW.find(g => g[0] === PUB_F.guLawd) || [])[1] || '', a = pnuAddr(x.pnu, name) + (emdName(x.pnu) ? '' : ` (${x.pnu.slice(5, 10)})`);
      const bw = r.length ? (Math.max(...r.map(q => q[0])) - Math.min(...r.map(q => q[0]))) * 111320 * Math.cos(lat * Math.PI / 180) : 1, bh = r.length ? (Math.max(...r.map(q => q[1])) - Math.min(...r.map(q => q[1]))) * 110540 : 1;
      st.addr[x.pnu] = a;
      st.res[a] = { addr: a, pnu: x.pnu, area: x.area, jimok: x.jimok, ring: r, lat, lng, fill: Math.min(1, x.area / Math.max(1, bw * bh)), d: det.list.find(d => d.pnu === x.pnu) || null };
    });
  } catch (e) { box.innerHTML = `<p class="note">${e.message}</p>`; return; }
  pubResDraw(pick.map(x => st.addr[x.pnu]), box, 'gu');
  await pubFac(pick.map(x => st.res[st.addr[x.pnu]]).filter(Boolean), box);
  pubResDraw(pick.map(x => st.addr[x.pnu]), box, 'gu');
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'guLawd') { PUB_F.guLawd = t.value; PUB_F.guUmd = ''; PUB.gu.list = null; PUB.gu.sel.clear(); }
  else if (t.id === 'guUmd') PUB_F.guUmd = t.value;
  else if (t.id === 'guR') PUB_F.guR = t.value === 'emd' ? 'emd' : +t.value;
  else if (t.id === 'guMin') PUB_F.guMin = numOf(t);
  else if (t.dataset && t.dataset.guown) { const k = t.dataset.guown; PUB_F.guOwn = t.checked ? [...new Set([...PUB_F.guOwn, k])] : PUB_F.guOwn.filter(x => x !== k); }
  else if (t.dataset && t.dataset.gusel) { guToggle(t.dataset.gusel, t.checked, t); return; }
  else if (t.dataset && t.dataset.guaddr) { PUB.gu.selA = PUB.gu.selA || new Set(); const k = t.dataset.guaddr; if (t.checked && PUB.gu.selA.size >= 10) { t.checked = false; toast('한 번에 10필지까지 확인할 수 있습니다.'); return; } t.checked ? PUB.gu.selA.add(k) : PUB.gu.selA.delete(k); guDraw(); return; }
  else return;
  pubSave(); guDraw();
});
function guGunSum(rows) {
  const by = GW.map(([c, n]) => { const L = rows.filter(x => x.gun === n); return { n, cnt: L.length, a: L.reduce((s, x) => s + x.area, 0) }; }), mx_ = Math.max(1, ...by.map(x => x.a));
  return `<h3 style="font-size:15px;margin:12px 0 6px">시군별 (조건에 맞는 공유지, 시청·군청 반경 ${(PUB.gu.list && PUB.gu.list.r) >= 1000 ? PUB.gu.list.r / 1000 + 'km' : ((PUB.gu.list && PUB.gu.list.r) || guRn()) + 'm'})</h3><div class="loc-bars" style="max-width:640px">${by.map(x => `<div style="grid-template-columns:4.5em minmax(0,1fr) 8em"><span>${x.n}</span><i style="width:${Math.max(x.a ? 2 : 0, x.a / mx_ * 100)}%;background:var(--mag)"></i><b>${(Math.round(x.a / 1e3) / 10).toLocaleString('ko-KR')}만㎡ · ${x.cnt}</b></div>`).join('')}</div>`;
}
function guToggle(pnu, on, el) {
  const st = PUB.gu; if (on && st.sel.size >= 10) { if (el) el.checked = false; toast('한 번에 10필지까지 확인할 수 있습니다.'); return; }
  on ? st.sel.add(pnu) : st.sel.delete(pnu);
  const m = $('guMap'); if (m && st.list) { const rows = [...new Set([...m.querySelectorAll('[data-gupk]')].map(p => p.dataset.gupk))], L = st.list.list.filter(x => rows.includes(x.pnu)); m.innerHTML = st.list.all ? guAllMap(L) : guMapHTML(st.list, L); }
  const cb = document.querySelector(`[data-gusel="${pnu}"]`); if (cb) cb.checked = on;
  const b = $('guCheck'); if (b) { b.disabled = !st.sel.size; b.textContent = `고른 필지 확인 (${st.sel.size}/10)`; }
}
document.addEventListener('click', e => {
  if (e.target.id === 'guRun') { PUB_F.guLawd === 'all' ? guRunAll() : guRun(); }
  if (e.target.id === 'guStopBtn') { guStop = true; e.target.disabled = true; }
  const pt = e.target.closest && e.target.closest('[data-guaddrpt]'); if (pt) { const [la, ln] = (pt.dataset.ll || '').split(',').map(Number); openCard('gup', pt.dataset.guaddrpt, la, ln); return; }
  if (e.target.id === 'guCheck') guCheck();
  if (e.target.id === 'guPubCheck') { const s = [...(PUB.gu.selA || [])]; if (!s.length) { toast('공개 목록에서 필지를 고르세요.'); return; } pubCheck(s, $('guRes'), 'gu'); }
  const pk = e.target.closest && e.target.closest('[data-gupk]'); if (pk) { const [la, ln] = (pk.dataset.ll || '').split(',').map(Number); const x = PUB.gu.list && PUB.gu.list.list.find(q => q.pnu === pk.dataset.gupk); openCard('gu', pk.dataset.gupk, la, ln, x && x.ring); }
});
document.querySelectorAll('.tabs button[data-v="gu"]').forEach(b => b.addEventListener('click', () => guDraw()));

// ---------------------------------------------------------------------
// 개략공사비 (설계 전): ① 기본형건축비 기준 ② 조달청 공공임대 실적 ③ 직접 입력 단가
// ---------------------------------------------------------------------
// 조달청 공공건축물 공사비 정보(2026.8.6 공개, 2015~2025 발주 1,226건) 요약
//  idx: 전체 건축물 ㎡당 총공사비 중앙값(만원, 발주연도별) — 연도 보정용
//  cases: 공공임대 실적 [사업명, 발주연도, 연면적㎡, 총공사비 만원/㎡(관급자재·부가세 포함)]
const PPS = {
  src: '조달청 공공건축물 공사비 정보 (2026.8.6)',
  idx: { 2015: 202, 2016: 212, 2017: 205, 2018: 226, 2019: 226, 2020: 243, 2021: 253, 2022: 294, 2023: 319, 2024: 329, 2025: 324 },
  cases: [['제주 첨단과학기술단지 A23 공공임대', 2017, 89153, 178], ['울산 율동지구 국민임대', 2019, 36699, 152], ['정읍 공공실버주택', 2019, 7821, 186], ['안산 선부동 공공임대', 2019, 13887, 174]]
};
function ppsRange() {   // 최근 연도로 보정한 ㎡당 단가 (만원/㎡ 연면적)
  const top = Math.max(...Object.keys(PPS.idx).map(Number));
  const list = PPS.cases.map(c => ({ name: c[0], y: c[1], area: c[2], raw: c[3], v: c[3] * PPS.idx[top] / PPS.idx[c[1]] }));
  const v = list.map(x => x.v).sort((a, b) => a - b), mid = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
  return { lo: v[0], mid, hi: v[v.length - 1], top, list };
}
// 기본형건축비 기준 건축비 (원): 지상(주택공급면적) + 지하층(지상 단가 × 비율) × (1 + 가산비) — 분양 수입 탭의 기본형건축비·지하 비율·가산비를 같이 씀
function basicCost(supply, under) {
  const sl = Object.assign({}, FE.SALE_DEF, S.sale || {}), b = sl.basic * 1000;
  return (b * supply + b * sl.under / 100 * under) * (1 + sl.addP / 100);
}
const COST_M = [['basic', '기본형건축비 기준'], ['pps', '조달청 공공임대 실적 (중간값)'], ['unit', '직접 입력 단가']];
function costByMethod(m, gfa, supply, under, unitCost) {
  if (m === 'basic') return basicCost(supply, under);
  if (m === 'pps') return (gfa + under) * ppsRange().mid * 1e4;
  return (gfa + under) * unitCost;
}
// 총사업비 탭: 세대 타입으로 면적을 잡아 세 기준을 나란히 보여 주고 고른 값을 직접공사비에 넣음
function renderEst() {
  const box = $('estBox'); if (!box) return;
  const supply = S.units.reduce((a, u) => a + (+u.s || 0) * (+u.n || 0), 0), under = S.units.reduce((a, u) => a + (+u.b || 0) * (+u.n || 0), 0);
  if (!supply) { box.innerHTML = '<p class="note">세대 타입(공급면적·세대수)을 넣으면 개략공사비를 계산해 드립니다.</p>'; return; }
  const gfa = supply / 0.85, tot = gfa + under, pr = ppsRange(), sl = Object.assign({}, FE.SALE_DEF, S.sale || {});
  const cur = isBlank('cost.direct') ? 0 : S.cost.direct * M;
  const rows = [
    ['기본형건축비 기준', basicCost(supply, under), `${n0(sl.basic)}천원/㎡ × 공급 ${n0(supply)}㎡ + 지하 ${n0(under)}㎡ × ${sl.under}% · 가산비 ${sl.addP}% (분양 수입 탭 값)`, true],
    ['조달청 실적 · 낮음', tot * pr.lo * 1e4, `${n0(pr.lo)}만원/㎡ × 연면적 ${n0(tot)}㎡`],
    ['조달청 실적 · 중간', tot * pr.mid * 1e4, `${n0(pr.mid)}만원/㎡ × 연면적 ${n0(tot)}㎡`, true],
    ['조달청 실적 · 높음', tot * pr.hi * 1e4, `${n0(pr.hi)}만원/㎡ × 연면적 ${n0(tot)}㎡`]
  ];
  box.innerHTML = `<h2 style="margin-top:18px">개략공사비 (설계 전)</h2>
<p class="note" style="margin-top:0">세대 타입으로 면적을 잡습니다: 주택공급면적 ${n0(supply)}㎡ → 지상 연면적 약 ${n0(gfa)}㎡(공급 ÷ 0.85) + 지하 ${n0(under)}㎡(세대당 지하 × 세대수) = <b>연면적 약 ${n0(tot)}㎡</b>. 금액은 관급자재·간접비·이윤·부가세를 포함한 공사비(설계·감리·부대비·예비비 제외)입니다.</p>
<div class="scroll"><table><thead><tr><th>기준</th><th class="n">공사비</th><th class="n">연면적 ㎡당</th><th class="n">세대당</th><th>계산</th><th></th></tr></thead><tbody>
${rows.map(([l, v, how, rec]) => `<tr${rec ? ' style="font-weight:600"' : ''}><td>${l}${rec && l.startsWith('기본형') ? ' <small style="color:var(--ok)">권장</small>' : ''}</td><td class="n">${eokTxt(v)}</td><td class="n">${n0(v / tot / 1e4)}만</td><td class="n">${eokTxt(v / Math.max(1, S.units.reduce((a, u) => a + (+u.n || 0), 0)))}</td><td style="font-size:12.5px;color:var(--mute);white-space:normal;min-width:220px">${how}</td><td><button class="btn sm" data-est="${Math.round(v / M)}">직접공사비에 적용</button></td></tr>`).join('')}
<tr><td>지금 입력값</td><td class="n">${cur ? eokTxt(cur) : '-'}</td><td class="n">${cur ? n0(cur / tot / 1e4) + '만' : '-'}</td><td class="n">${cur ? eokTxt(cur / Math.max(1, S.units.reduce((a, u) => a + (+u.n || 0), 0))) : '-'}</td><td style="font-size:12.5px;color:var(--mute)">직접공사비 칸</td><td></td></tr>
</tbody></table></div>
<details class="guide" style="margin-top:10px"><summary>조달청 실적 근거 (${PPS.src})</summary><p class="note" style="margin:6px 0">공공임대 실적 ${PPS.cases.length}건의 연면적 ㎡당 총공사비를 ${pr.top}년 기준으로 보정했습니다(전체 1,226건의 발주연도별 ㎡당 공사비 중앙값 비율). 사례가 적고 수도권·지방 섞여 있어 범위 확인용입니다.</p>
<table><thead><tr><th>사업</th><th class="n">발주</th><th class="n">연면적</th><th class="n">당시 ㎡당</th><th class="n">${pr.top}년 환산</th></tr></thead><tbody>${pr.list.map(c => `<tr><td>${c.name}</td><td class="n">${c.y}</td><td class="n">${n0(c.area)}㎡</td><td class="n">${n0(c.raw)}만</td><td class="n">${n0(c.v)}만</td></tr>`).join('')}</tbody></table></details>
${(() => { const g = rows[0][1] / rows[2][1] - 1; return Math.abs(g) > 0.15 ? `<p class="warn">기본형건축비 기준이 조달청 실적(중간)보다 <b>${Math.round(Math.abs(g) * 100)}% ${g < 0 ? '낮습니다' : '높습니다'}</b>. 기본형건축비는 분양가 상한용 표준 건축비라 부대토목·조경·인입·관급자재 일부가 빠져 있을 수 있습니다. 보고할 때는 두 값을 범위로 함께 보여 주고, 「7. 수익성」 민감도(공사비 ±10%)로 영향도 확인하세요.</p>` : ''; })()}
<p class="note">공사 자체 최근 발주 실적(계약금액 ÷ 연면적)이 있으면 그 값이 가장 정확합니다. 그때는 직접공사비 칸에 바로 넣으세요.</p>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-est]'); if (!b) return;
  S.cost.direct = +b.dataset.est; unblank('cost.direct'); fillFields(); update();
  toast(`직접공사비에 ${eokTxt(S.cost.direct * M)}을 넣었습니다.`);
});
document.addEventListener('change', e => {
  if (e.target.id === 'stCostM') { ST.costM = e.target.value; stSave(); stCalc(); }
});

// ---------------------------------------------------------------------
// 사업지 추천 → 추천 세대 구성: 그 시군 전월세 실거래(시세·거래량)로 평형 구성과 공급 유형을 고름
// (강원 지역 비교의 '지역별 추천 사업안'과 같은 계산을, 고른 땅의 주택공급면적에 맞춰 돌림)
// ---------------------------------------------------------------------
async function stRentRows(code) {   // 강원 지역 비교와 같은 캐시를 씀
  const types = ['apt', 'rh', 'offi', 'sh'].filter(t => S.survey[t]).join(',') || 'apt';
  const areas = [...new Set([...mixUnits().map(u => u.e), ...REC_E])].sort((a, b) => a - b).join(',');
  const key = rgKey(code, types, areas), c = store.get(key, null);
  if (c && Date.now() - c.at < RG_TTL) return c.rows;
  const j = await api(`/api/rent?lawd=${code}&months=${S.survey.months}&types=${types}&areas=${areas}&band=${S.survey.band}`);
  if (!j.errors.length) { try { store.set(key, { at: Date.now(), rows: j.rows }); } catch (e) {} }
  return j.rows;
}
async function stRecommend() {
  const x = stParams(); if (!x) return;
  const box = $('stRecBox'), code = stLawd(), name = stName();
  box.innerHTML = `<p class="note"><span class="spin"></span>${name} 전월세 실거래로 평형별 시세·거래량을 받아 세대 구성을 계산하는 중…</p>`;
  let rows;
  try { rows = await stRentRows(code); }
  catch (e) { box.innerHTML = `<p class="warn">${!hasServer || !e.status ? '추천 구성은 정식 사이트(배포 후)에서만 됩니다(실거래 조회 필요).' : '실거래 조회 실패: ' + e.message}</p>`; return; }
  // 이 땅의 주택공급면적에 맞춘 임시 사업으로 계산 (지금 사업은 건드리지 않음)
  const P = { ...x.P, unitCost: x.P.unitCost }, mu = mixUnits(), supply = x.P.area * P.far / 100 * P.effP / 100;
  const k = supply / Math.max(1, mu.reduce((a, u) => a + u.s * u.n, 0));
  const keep = S;
  try {
    S = clone(S); S.units = mu.map(u => ({ ...u, n: Math.max(1, Math.round(u.n * k)) })); S.meta.lawd = code;
    // 새 사업처럼 비어 있는 칸(금리·기간 등)은 기본값으로 계산 (0으로 계산하면 근거가 엉뚱해짐)
    if (S._blank) Object.keys(S._blank).forEach(p => { if (p === 'units' || !isBlank(p)) return; const v = p.split('.').reduce((o, q) => o && o[q], DEF); if (v !== undefined) setP(p, v); });
    delete S._blank;
    const { sc } = stApplyState(x, true); S.cost.direct = Math.round(sc.direct / M); S.cost.land = Math.round(sc.land / M);
    // 땅이 크고 거래가 적은 시군은 수요 한도(1년 거래의 n%)에 모두 걸릴 수 있음 → 한도를 단계적으로 풀어 봄
    const dem0 = REC_OPT.dem; let r, demUsed = dem0;
    try { for (const d of [dem0, 60, 100, 1e6].filter((v, i, a) => v >= dem0 && a.indexOf(v) === i)) { REC_OPT.dem = d; r = recCalc(code, rows, null, { noCur: true }); demUsed = d; if (!r.none) break; } }
    finally { REC_OPT.dem = dem0; }
    if (r.none) { SITE.rec = null; box.innerHTML = `<p class="warn">${name}에 평형별 비교에 쓸 전월세 거래가 부족합니다(평형마다 최근 ${S.survey.months}개월 5건 이상 필요). 지금 사업의 타입 비율로 계산합니다.</p>`; return; }
    r.base = { thin: true };
    // 사업 개요의 세대 구성과 비교 (같은 재원 기준: 재원 조정 전 손익끼리)
    const fb = r.best.fundBase !== undefined ? r.best.fundBase : r.best.npv;
    const cmp = r.cur ? ` 사업 개요의 세대 구성(${mixUnits().map(u => u.e + '㎡').join('·')})으로 지으면 손익 ${eok(r.cur.npv)}으로, 추천 구성(${eok(fb)})${fb >= r.cur.npv ? `이 ${eok(fb - r.cur.npv)} 유리합니다.` : `보다 ${eok(r.cur.npv - fb)} 유리합니다. 수요 한도(거래량) 때문에 추천 구성이 손익은 조금 낮을 수 있습니다.`}` : ' 사업 개요의 세대 구성은 평형별 거래가 적어 비교하지 못했습니다.';
    const relax = demUsed !== dem0 ? ` <b style="color:#b86e00">이 땅 규모(${n0(S.units.reduce((a, u) => a + u.n, 0))}세대 안팎)가 ${stName()} 평형별 거래량에 비해 커서, 수요 한도를 1년 거래의 ${dem0}%에서 ${demUsed >= 1e6 ? '제한 없음으' : demUsed + '%'}로 풀어 계산했습니다. 공실·분양 위험이 크니 세대수를 줄이거나 공급 유형을 다시 검토하세요.</b>` : '';
    const F = r.best.s && r.best.s.fin;
    SITE.rec = { fin: F ? { gov: F.gov, loc: F.loc, inv: F.inv, loan: F.loan, ink: F.ink, bond: F.bond, loanRate: F.loanRate, loanGrace: F.loanGrace, loanTerm: F.loanTerm, bondRate: F.bondRate } : null, units0: S.units.reduce((a, u) => a + u.n, 0), code, pnus: [...SITE.picked].sort().join(','), t: r.best.t, cur: false, dem: demUsed, mix: r.best.mix.map(m => ({ e: m.e, sz: m.sz, b: m.b, n: m.n, share: m.share, mk: m.mk })), npv: r.best.npv, why: recWhy(r).replace(`1년 거래의 ${dem0}% 이내`, `1년 거래의 ${demUsed >= 1e6 ? '(제한 없음)' : demUsed + '%'} 이내`) + cmp + relax, perE: r.perE, months: S.survey.months };
  } catch (e) { box.innerHTML = '<p class="warn">추천 계산 오류: ' + e.message + '</p>'; return; }
  finally { S = keep; }
  ST.mixMode = 'rec'; stSave(); stCalc();
}
// 추천 구성을 세대 타입 형태로 (비율만 쓰고 세대수는 땅 규모에 맞춰 다시 맞춤)
const recUnits = rec => rec.mix.map(m => ({ ...(S.units[0] || DEF_MIX[0]), t: `${m.e}형`, e: m.e, s: m.sz, b: m.b, n: m.n, mkt: Math.round(m.mk.conv), cnt: m.mk.cnt }));
const recLive = () => SITE.rec && ST.mixMode === 'rec' && SITE.rec.code === stLawd() && SITE.rec.pnus === [...SITE.picked].sort().join(',');
function stRecHTML(sc) {
  const mode = ST.mixMode || 'cur', curName = mixUnits() === DEF_MIX ? '기본 59형' : mixUnits().map(u => u.e + '㎡').join('·');
  const R = SITE.rec && SITE.rec.code === stLawd() && SITE.rec.pnus === [...SITE.picked].sort().join(',') ? SITE.rec : null;
  const radio = (v, t) => `<label style="display:flex;gap:6px;align-items:center;color:var(--ink)"><input type="radio" name="stMix" value="${v}" ${mode === v ? 'checked' : ''}>${t}</label>`;
  let h = `<div class="row" style="margin:0 0 8px;gap:6px 16px">${radio('rec', `추천 구성${R ? ` (${FE.TYPE_NAME[R.t]})` : ''}`)}${radio('cur', `사업 개요의 세대 타입 (${curName})`)}${radio('custom', '직접 입력')}</div>`;
  // 직접 입력: 전용·공급면적·면적 비율
  if (mode === 'custom') {
    const cm = customMix(), tot = cm.reduce((a, m) => a + (+m.share || 0), 0);
    h += `<div class="scroll"><table class="tbl"><thead><tr><th>타입명</th><th>주거전용㎡</th><th>주택공급㎡</th><th>면적 비율 %</th><th class="n">세대수 (이 땅)</th><th></th></tr></thead><tbody>
${cm.map((m, i) => { const u = sc.units[i]; return `<tr><td>${m.e}형</td><td><input type="number" step="any" data-cm="${i}" data-c="e" value="${m.e}" aria-label="${i + 1}번 전용면적"></td><td><input type="number" step="any" data-cm="${i}" data-c="s" value="${m.s}" aria-label="${i + 1}번 공급면적"></td><td><input type="number" step="any" data-cm="${i}" data-c="share" value="${m.share}" aria-label="${i + 1}번 면적 비율"></td><td class="n">${u ? n0(u.n) : '-'}</td><td>${cm.length > 1 ? `<button class="btn sm" data-cmdel="${i}" aria-label="${i + 1}번 타입 삭제">×</button>` : ''}</td></tr>`; }).join('')}
</tbody></table></div>
<div class="row"><button class="btn sm" id="cmAdd">타입 추가</button><span class="note" style="margin:0">면적 비율 합계 ${n0(tot)}%${Math.abs(tot - 100) > 0.5 ? ' — 합이 100%가 아니어도 비율대로 나눕니다' : ''}. 공급면적을 비우면 전용 × 1.36으로 봅니다. 평형별 시세는 「2. 시세 조사」에서 넣거나 추천 계산 값이 있으면 그 값을 씁니다.</span></div>`;
    return h;
  }
  if (mode === 'cur') return h + `<p class="note" style="margin-top:0">사업 개요 탭의 세대 타입 비율(${curName})을 이 땅 규모에 맞춰 나눕니다.</p>`;
  // 추천 구성
  if (SITE.demo) return h + '<p class="note" style="margin-top:0">예시 필지라 추천 세대 구성은 계산하지 않습니다.</p>';
  if (!R) return h + `<p class="note" style="margin-top:0">이 땅이 있는 ${stName()}의 전월세 실거래(평형별 시세·거래량)로 <b>평형 구성과 공급 유형을 추천</b>합니다.</p><div class="row" style="margin-top:6px"><button class="btn pri" id="stRec">시세·수요로 세대 구성 추천</button></div>`;
  const tot = sc.units.reduce((a, u) => a + u.n, 0);
  const shareTot = R.mix.reduce((a, m) => a + m.n * m.sz, 0) || 1;
  R.mix.forEach(m => { if (!m.share) m.share = Math.round(m.n * m.sz / shareTot * 100); });
  const perE = [...new Set([...R.perE.map(p => p.e), ...R.mix.map(m => m.e)])].sort((a, b) => a - b)
    .map(e => R.perE.find(p => p.e === e) || { e, ...(R.mix.find(m => m.e === e).mk || { cnt: 0, conv: 0 }) });
  return h + `<div class="row" style="margin:0 0 8px"><button class="btn sm" id="stRec">다시 계산</button><button class="btn sm" id="recToCustom">이 구성을 직접 입력으로 가져와 고치기</button></div>
<div class="scroll"><table><thead><tr><th>평형 (전용)</th><th class="n">공급면적</th><th class="n">비율</th><th class="n">세대수 (이 땅)</th><th class="n">전세 환산 시세</th><th class="n">㎡당 시세</th><th class="n">최근 ${R.months}개월 거래</th></tr></thead><tbody>
${perE.map(p => { const m = R.mix.find(z => z.e === p.e), u = m ? sc.units.find(z => z.e === p.e) : null; return `<tr${m ? ' style="font-weight:600"' : ' style="color:var(--mute)"'}><td>${p.e}㎡${m ? '' : ' (안 씀)'}</td><td class="n">${m ? m.sz + '㎡' : '-'}</td><td class="n">${m ? m.share + '%' : '0%'}</td><td class="n">${u ? n0(u.n) : '-'}</td><td class="n">${n0(p.conv)}만</td><td class="n">${n0(p.conv / p.e)}만</td><td class="n">${n0(p.cnt)}건</td></tr>`; }).join('')}
</tbody></table></div>
<p class="note"><b>근거</b> ${R.why}</p>
<p class="note">비교 조건: 평형 후보 ${REC_E.join('·')}㎡, 한 평형 최대 ${REC_OPT.max}%, 평형별 공급은 최근 1년 거래의 ${R.dem && R.dem !== REC_OPT.dem ? (R.dem >= 1e6 ? '(한도 없음, 완화됨)' : R.dem + '% (완화됨)') : REC_OPT.dem + '%'} 이내(수요 한도), 공급 유형 ${REC_T.map(t => FE.TYPE_NAME[t]).join('·')} 중 공사 관점 손익이 가장 큰 안. 이 땅 규모에 맞춰 총 ${n0(tot)}세대로 나눴습니다.</p>`;
}
// 직접 입력 세대 구성 (면적 비율 기준) — 처음엔 사업 개요의 타입 비율로 채움
function customMix() {
  if (!Array.isArray(ST.customMix) || !ST.customMix.length) {
    const mu = mixUnits(), at = mu.reduce((a, u) => a + u.s * u.n, 0) || 1;
    ST.customMix = mu.map(u => ({ e: u.e, s: u.s, share: Math.round(u.s * u.n / at * 100) }));
  }
  return ST.customMix;
}
function customUnits() {   // 면적 비율 → 상대 세대수 (siteScale이 땅 규모에 맞춰 다시 늘림)
  const src = [...(SITE.rec ? SITE.rec.perE || [] : [])], cur = S.units || [];
  return customMix().filter(m => +m.e > 0 && +m.share > 0).map(m => {
    const s = +m.s > 0 ? +m.s : Math.round(m.e * 1.36 * 10) / 10;
    const mk = cur.find(u => Math.abs(u.e - m.e) <= 1 && u.mkt) || null, pe = src.find(p => Math.abs(p.e - m.e) <= S.survey.band);
    return { ...(cur[0] || DEF_MIX[0]), t: `${m.e}형`, e: +m.e, s, n: Math.max(1, Math.round(m.share * 100 / s)), b: 0, mkt: mk ? mk.mkt : pe ? Math.round(pe.conv) : 0, cnt: mk ? mk.cnt : pe ? pe.cnt : 0 };
  });
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.cm !== undefined) { const m = customMix()[+t.dataset.cm]; m[t.dataset.c] = parseFloat(t.value) || 0; stSave(); stCalc(); }
});
document.addEventListener('click', e => {
  const t = e.target;
  if (t.id === 'cmAdd') { customMix().push({ e: 59, s: 80, share: 20 }); stSave(); stCalc(); }
  const d = t.closest && t.closest('[data-cmdel]'); if (d) { customMix().splice(+d.dataset.cmdel, 1); stSave(); stCalc(); }
  if (t.id === 'recToCustom' && SITE.rec) { ST.customMix = SITE.rec.mix.map(m => ({ e: m.e, s: m.sz, share: m.share || 0 })); ST.mixMode = 'custom'; stSave(); stCalc(); }
});
document.addEventListener('click', e => { if (e.target.id === 'stRec') stRecommend(); });
document.addEventListener('change', e => { if (e.target.name === 'stMix') { ST.mixMode = e.target.value; stSave(); stCalc(); } });

// ---------------------------------------------------------------------
// 네이버 지도 연결 (주소 검색 / 좌표 보기) — 새 탭으로 열기
// ---------------------------------------------------------------------
const naverSearch = addr => 'https://map.naver.com/p/search/' + encodeURIComponent(String(addr || '').replace(/^\(예시\)\s*/, ''));
// 네이버 지도 c= 좌표는 웹 메르카토르(EPSG:3857) 미터값
const naverAt = (lat, lng, z) => {
  const R = 6378137, x = R * (+lng) * Math.PI / 180, y = R * Math.log(Math.tan(Math.PI / 4 + (+lat) * Math.PI / 360));
  return `https://map.naver.com/p?c=${x.toFixed(4)},${y.toFixed(4)},${Math.max(6, Math.min(20, z || 16))},0,0,0,dh`;
};
const naverLink = (addr, label) => /^\(예시\)/.test(String(addr)) ? '' : `<a class="naver" href="${naverSearch(addr)}" target="_blank" rel="noopener noreferrer" title="네이버 지도에서 ${String(addr).replace(/"/g, '')} 보기">${label ? label + ' ' : ''}네이버 지도 ↗</a>`;
// 지도 확대·축소: 버튼(±1단계), 휠(±0.5단계, 마우스 위치 기준)
function mapZoom(dz, px, py) {
  if (!SITE.view) return;
  const before = px !== undefined ? SITE.view.toLL(px, py) : null;
  SITE.zAdj = dz === 0 ? 0 : (SITE.zAdj || 0) + dz;
  if (dz === 0) SITE.vc = null;
  stDraw();
  if (before && dz) {   // 마우스 아래 지점이 그대로 있도록 보기 중심을 옮김
    const after = SITE.view.toLL(px, py), vc = SITE.vc || SITE.center;
    SITE.vc = { lat: vc.lat + before.lat - after.lat, lng: vc.lng + before.lng - after.lng }; stDraw();
  }
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-zoom]'); if (b) { e.preventDefault(); mapZoom(+b.dataset.zoom); } });
document.addEventListener('wheel', e => {
  const svg = e.target.closest && e.target.closest('#stMap svg'); if (!svg || !SITE.view) return;
  e.preventDefault();
  const r = svg.getBoundingClientRect();
  clearTimeout(mapZoom.t); mapZoom.acc = (mapZoom.acc || 0) + (e.deltaY < 0 ? 0.5 : -0.5);
  mapZoom.t = setTimeout(() => { const d = mapZoom.acc; mapZoom.acc = 0; mapZoom(d, (e.clientX - r.left) * SITE.view.W / r.width, (e.clientY - r.top) * SITE.view.H / r.height); }, 60);
}, { passive: false });
// 끌어서 이동: 끄는 동안은 그림만 옮기고, 놓으면 그 위치로 다시 그림
let mapDrag = null;
document.addEventListener('pointerdown', e => {
  const svg = e.target.closest && e.target.closest('#stMap svg'); if (!svg || !SITE.view || e.button !== 0) return;
  mapDrag = { svg, x: e.clientX, y: e.clientY, moved: false };
});
document.addEventListener('pointermove', e => {
  if (!mapDrag) return;
  const dx = e.clientX - mapDrag.x, dy = e.clientY - mapDrag.y;
  if (!mapDrag.moved && Math.hypot(dx, dy) < 5) return;
  mapDrag.moved = true; mapDrag.svg.style.transform = `translate(${dx}px,${dy}px)`; mapDrag.svg.style.cursor = 'grabbing';
});
document.addEventListener('pointerup', e => {
  if (!mapDrag) return;
  const d = mapDrag; mapDrag = null;
  if (!d.moved) return;
  const r = d.svg.getBoundingClientRect(), k = SITE.view.W / r.width;
  const dx = (e.clientX - d.x) * k, dy = (e.clientY - d.y) * k;
  SITE.vc = SITE.view.toLL(SITE.view.W / 2 - dx, SITE.view.H / 2 - dy);
  SITE.dragged = true; setTimeout(() => { SITE.dragged = false; }, 50);
  stDraw();
});

// ---------------------------------------------------------------------
// 2026년도 주택도시기금 운용계획 — 임대주택 융자조건 (단위: 호당 만원, 연 %)
//  통합공공임대·행복주택·국민임대자금: 연 2.1%, 30년 거치 15년 상환
//  통합공공임대·행복주택: 지자체(지방공사 포함)가 사업시행자인 경우 연 1.0%
//  건축물 에너지효율 1등급 이상 예비인증 +10%, 제로에너지 건축물 인증 +20%, 모듈러 공법 +10% (중복 최대 30%)
// ---------------------------------------------------------------------
const FUND26 = {
  src: '2026년도 주택도시기금 운용계획 Ⅳ. 융자조건',
  tong: { name: '통합공공임대주택자금', rate: 2.1, local: 1.0, grace: 30, repay: 15, lim: [[20, 3799], [30, 5493], [40, 7599], [50, 9705], [60, 11766], [70, 9949], [80, 11054], [85, 12529]] },
  happy: { name: '행복주택자금', rate: 2.1, local: 1.0, grace: 30, repay: 15, lim: [[60, 6968]], limLH: 7816 },
  kuk: { name: '국민임대주택자금', rate: 2.1, local: null, grace: 30, repay: 15, lim: [[35, 5370], [45, 7403], [60, 10317]] }
};
const FUND_OPT = Object.assign({ local: true, cert: 0 }, store.get('fs-fund26', {}));   // cert: 가산율(%) — 0·10·20·30
function fund26(s = S) {
  const f = FUND26[s.meta.type]; if (!f) return null;
  const k = 1 + Math.min(30, +FUND_OPT.cert || 0) / 100;
  const rows = s.units.filter(u => u.n > 0).map(u => { const b = f.lim.find(([e]) => u.e <= e); return { e: u.e, n: u.n, per: b ? Math.round(b[1] * k) : 0, band: b ? b[0] : null }; });
  const total = rows.reduce((a, r) => a + r.per * r.n, 0) / 100;   // 만원 → 백만원
  const rate = FUND_OPT.local && f.local !== null ? f.local : f.rate;
  return { f, rows, total: Math.round(total), rate, grace: f.grace, term: f.grace + f.repay, k };
}
function renderFundHelp() {
  const box = $('fundHelp'); if (!box) return;
  const x = fund26();
  if (!x) { box.innerHTML = `<p class="note">2026 기금 융자 기준은 통합공공임대·행복주택·국민임대에 있습니다. 지금 공급 유형(${FE.TYPE_NAME[S.meta.type] || '-'})은 기금운용계획의 해당 융자 한도를 직접 확인해 넣으세요.</p>`; return; }
  const { f, rows } = x, over = rows.filter(r => !r.per);
  const cur = isBlank('fin.loan') ? null : +S.fin.loan;
  box.innerHTML = `<details class="guide fund26" open><summary>2026 주택도시기금 기준 — ${f.name}</summary>
<table class="tbl" style="margin-top:8px"><thead><tr><th>타입 (전용)</th><th class="n">세대</th><th class="n">호당 한도</th><th class="n">융자 한도</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.e}㎡${r.band ? ` <small style="color:var(--mute)">(${r.band}㎡ 이하 구간)</small>` : ''}</td><td class="n">${n0(r.n)}</td><td class="n">${r.per ? n0(r.per) + '만원' : '<span style="color:var(--mag)">대상 아님</span>'}</td><td class="n">${eokTxt(r.per * r.n * 1e4)}</td></tr>`).join('')}
<tr><th colspan="3">합계</th><th class="n">${eokTxt(x.total * M)}</th></tr></tbody></table>
<div class="row" style="margin:8px 0 4px;gap:8px 16px;align-items:center">
${f.local !== null ? `<label style="display:flex;gap:6px;align-items:center;color:var(--ink)"><input type="checkbox" id="fundLocal" ${FUND_OPT.local ? 'checked' : ''} style="width:18px;min-height:18px"> 지방공사가 사업시행자 (연 ${f.local.toFixed(1)}%)</label>` : ''}
<label style="display:flex;gap:6px;align-items:center;color:var(--ink)">한도 가산 <select id="fundCert" style="width:auto;min-height:36px">${[[0, '없음'], [10, '에너지효율 1등급 이상 예비인증 또는 모듈러 +10%'], [20, '제로에너지 건축물 인증 +20%'], [30, '중복 최대 +30%']].map(([v, t]) => `<option value="${v}"${+FUND_OPT.cert === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
<p style="margin:6px 0">금리 <b>연 ${x.rate.toFixed(1)}%</b> · <b>${x.grace}년 거치 ${f.repay}년 상환</b> (전체 ${x.term}년)${f.limLH ? ` · LH 시행 호당 ${n0(f.limLH)}만원` : ''}${cur !== null ? ` · 지금 넣은 융자 ${eokTxt(cur * M)}` : ''}</p>
${over.length ? `<p class="note" style="color:var(--mag)">전용 ${over.map(r => r.e + '㎡').join(', ')}는 ${f.name} 한도 구간 밖이라 융자 대상이 아닙니다.</p>` : ''}
<div class="row"><button class="btn pri" id="fundApply">2026 기준으로 융자·금리·기간 넣기</button></div>
<p class="note">출처: ${FUND26.src}. 국고 재정지원·기금 출자 단가는 운용계획이 아니라 그해 국토교통부 사업 지침에서 정하므로 따로 넣으세요. 기금 융자는 담보(대지)와 보증 한도 안에서 실행됩니다.</p></details>`;
}
document.addEventListener('change', e => {
  if (e.target.id === 'fundLocal') { FUND_OPT.local = e.target.checked; store.set('fs-fund26', FUND_OPT); renderFundHelp(); }
  if (e.target.id === 'fundCert') { FUND_OPT.cert = +e.target.value; store.set('fs-fund26', FUND_OPT); renderFundHelp(); }
});
document.addEventListener('click', e => {
  if (e.target.id !== 'fundApply') return;
  const x = fund26(); if (!x) return;
  S.fin.loan = x.total; S.fin.loanRate = x.rate; S.fin.loanGrace = x.grace; S.fin.loanTerm = x.term;
  ['fin.loan', 'fin.loanRate', 'fin.loanGrace', 'fin.loanTerm'].forEach(k => unblank(k));
  fillFields(); update();
  toast(`2026 기금 기준을 넣었습니다: 융자 ${eokTxt(x.total * M)}, 연 ${x.rate.toFixed(1)}%, ${x.grace}년 거치 ${x.f.repay}년 상환.`);
});

// ---------------------------------------------------------------------
// 기금 융자 담보: 순담보가격 추정 단추 (공시지가 × 대지면적 / 택지비)
// ---------------------------------------------------------------------
function renderColHelp() {
  const box = $('colHelp'); if (!box) return;
  const area = +S.cost.siteArea || 0, jiga = +S.meta.jiga || 0, land = isBlank('cost.land') ? 0 : +S.cost.land || 0;
  const byJiga = area && jiga ? Math.round(area * jiga / M) : 0, cur = isBlank('corp.col') ? 0 : +S.corp.col || 0;
  const btn = (v, t, note) => `<button class="btn sm" data-col="${v}">${t} <b>${eokTxt(v * M)}</b></button>${note ? `<small style="color:var(--mute)">${note}</small>` : ''}`;
  const parts = [];
  if (byJiga) parts.push(btn(byJiga, '공시지가 × 대지면적', `${n0(jiga / 1e4)}만원/㎡ × ${n0(area)}㎡`));
  else if (area) parts.push(`<span class="note" style="margin:0">공시지가를 모릅니다 — 「사업지 추천」에서 땅을 고르면 채워집니다.</span>`);
  if (land) parts.push(btn(land, '택지비(매입가)로', '감정가에 가까울 때만'));
  box.innerHTML = parts.length ? `<div class="row" style="margin-top:4px;gap:6px 10px;align-items:center">${parts.join('')}</div><p class="note" style="margin-top:4px">순담보가격은 원래 기금 수탁은행의 담보조사가격입니다. 조사 전에는 공시지가 기준이 보수적인 추정이고(보통 감정가보다 낮음), 지금 값은 ${cur ? eokTxt(cur * M) : '비어 있음'}입니다.</p>` : '<p class="note" style="margin-top:4px">대지면적(5. 총사업비 탭)이나 사업지를 넣으면 순담보가격 추정 단추가 나옵니다.</p>';
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-col]'); if (!b) return;
  S.corp.col = +b.dataset.col; unblank('corp.col'); fillFields(); update();
  toast(`순담보가격에 ${eokTxt(S.corp.col * M)}을 넣었습니다.`);
});

rgDraw();
boot();
enterView((document.querySelector('.tabs button[aria-selected=true]') || {}).dataset?.v || 'ov');
}

// 표 줄에 마우스를 올리면 지도에서 그 필지를 강조
document.addEventListener('mouseover', e => {
  const tr = e.target.closest && e.target.closest('#stTbl tr[data-row]');
  document.querySelectorAll('#stMap .hl').forEach(x => x.classList.remove('hl'));
  if (!tr) return;
  const poly = document.querySelector('#stMap polygon.cand[data-pk="' + tr.dataset.row + '"]');
  if (poly) { poly.classList.add('hl'); poly.parentNode.insertBefore(poly, poly.parentNode.querySelector('.badge')); }   // 번호 배지 아래, 다른 필지 위
});
