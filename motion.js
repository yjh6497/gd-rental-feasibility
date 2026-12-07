// 화면 움직임 — Motion(탭 진입·숫자 강조)과 불러오는 중 캐릭터(SVG·CSS)
// 둘 다 CDN에서 늦게 불러오고, 못 불러오거나 '동작 줄이기' 설정이면 조용히 건너뜁니다(화면은 그대로 완성된 상태).
(function () {
  const REDUCE = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const M = () => window.Motion && window.Motion.animate ? window.Motion : null;
  const EASE = [0.2, 0.8, 0.2, 1];

  // 탭에 들어올 때: 패널과 제목을 위에서 아래로 차례대로
  function view(sec) {
    const m = M(); if (REDUCE || !m || !sec) return;
    const items = [...sec.querySelectorAll(':scope > div > .panel, :scope > .panel')].filter(el => el.offsetParent);
    if (!items.length) return;
    m.animate(items, { opacity: [0, 1], transform: ['translateY(14px)', 'translateY(0px)'] }, { duration: 0.45, delay: m.stagger(0.06), ease: EASE });
    const heads = sec.querySelectorAll('.panel > h2');
    m.animate(heads, { opacity: [0.2, 1], letterSpacing: ['0.04em', '-0.005em'] }, { duration: 0.6, delay: m.stagger(0.05, { startDelay: 0.05 }), ease: EASE });
  }
  // 바뀐 숫자: 살짝 튀어 오름
  function pop(el) {
    const m = M(); if (REDUCE || !m || !el) return;
    m.animate(el, { transform: ['scale(1)', 'scale(1.06)', 'scale(1)'] }, { duration: 0.45, ease: 'easeOut' });
  }
  // 목록(후보 카드 등)이 새로 그려질 때 차례대로
  function list(box, sel) {
    const m = M(); if (REDUCE || !m || !box) return;
    const els = box.querySelectorAll(sel || ':scope > *'); if (!els.length) return;
    m.animate([...els].slice(0, 24), { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0px)'] }, { duration: 0.35, delay: m.stagger(0.035), ease: EASE });
  }

  // ---- 불러오는 중: 통통 뛰는 집 캐릭터 + 경과 시간 + 안내 (멈춘 게 아니라는 걸 알 수 있게)
  //  .spin 하나만 있으면 어디든 자동으로 바뀜. 문단 전체가 로딩 안내면 큰 카드, 단추 옆 한 줄이면 작은 캐릭터.
  const HOUSE = mini => `<svg class="hz${mini ? ' mini' : ''}" viewBox="0 0 64 64" aria-hidden="true">
<ellipse class="hz-sh" cx="32" cy="59" rx="15" ry="2.6"/>
${mini ? '' : '<g class="hz-puffs"><circle cx="45" cy="9" r="2.6"/><circle cx="47" cy="9" r="2"/><circle cx="44" cy="9" r="1.6"/></g>'}
<g class="hz-body"><rect class="hz-chim" x="40" y="12" width="6" height="11" rx="1.5"/>
<path class="hz-roof" d="M11 30 L32 11 L53 30 Z"/>
<rect class="hz-wall" x="16" y="27" width="32" height="27" rx="6"/>
<g class="hz-eyes"><ellipse cx="26.5" cy="38" rx="2.3" ry="3"/><ellipse cx="37.5" cy="38" rx="2.3" ry="3"/></g>
<circle class="hz-cheek" cx="22" cy="43.5" r="2.4"/><circle class="hz-cheek" cx="42" cy="43.5" r="2.4"/>
<path class="hz-mouth" d="M29 43.5 Q32 46.5 35 43.5"/></g></svg>`;
  const TIPS = ['자료를 받아 오는 중이에요', '공공데이터포털·V월드에 물어보고 있어요', '필지와 숫자를 하나씩 살펴보는 중이에요', '받은 자료를 정리하는 중이에요, 조금만 기다려 주세요'];
  function mountLoader(el) {
    if (el._hz) return; el._hz = 1;
    const host = el.parentElement; if (!host) return;
    const card = host.tagName === 'P' && !host.closest('.row');
    const anchor = card ? (host.parentElement || host) : host;   // 진행 문구가 바뀌어 다시 그려져도 시간은 이어서 셈
    if (!anchor._t0 || Date.now() - (anchor._last || 0) > 2500) anchor._t0 = Date.now();
    el.classList.add('hzm'); el.innerHTML = HOUSE(!card);
    let sub = null;
    if (card) {
      host.classList.add('loadcard');
      const txt = document.createElement('div'); txt.className = 'lc-txt';
      [...host.childNodes].filter(n => n !== el).forEach(n => txt.appendChild(n));
      sub = document.createElement('small'); sub.className = 'lc-sub';
      const bar = document.createElement('span'); bar.className = 'lc-bar'; bar.setAttribute('aria-hidden', 'true');
      txt.append(sub, bar); host.appendChild(txt);
      host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite');
    } else {
      sub = document.createElement('small'); sub.className = 'lc-sec'; host.appendChild(sub);
    }
    const tick = () => {
      if (!el.isConnected) { clearInterval(iv); if (sub && sub.isConnected) sub.remove(); return; }
      anchor._last = Date.now();
      const s = Math.floor((Date.now() - anchor._t0) / 1000);
      if (card) sub.textContent = s >= 10 ? `${s}초째 · 자료가 많아 조금 걸리고 있어요. 멈춘 게 아니에요.` : `${s}초째 · ${TIPS[Math.floor(s / 3) % TIPS.length]}`;
      else sub.textContent = s >= 2 ? ` · ${s}초째` : '';
    };
    const iv = setInterval(tick, 500); tick();
  }
  function scan(root) { (root.querySelectorAll ? root : document).querySelectorAll('.spin:not(.hzm)').forEach(mountLoader); }
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.classList.contains('spin')) mountLoader(n); else scan(n); } })
    .observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') scan(document); else document.addEventListener('DOMContentLoaded', () => scan(document));

  // 후보 표·지도·강원 순위표: 결과가 새로 나왔을 때만(선택만 바뀐 다시 그리기는 제외) 차례대로
  const sig = {};
  function watch(id, sel, opacityOnly) {
    const box = document.getElementById(id); if (!box) return;
    new MutationObserver(() => {
      const els = box.querySelectorAll(sel); if (!els.length) return;
      const s = els.length + '|' + (els[0].textContent || els[0].getAttribute('data-pk') || '').slice(0, 60);
      if (sig[id] === s) return; sig[id] = s;
      const m = M(); if (REDUCE || !m) return;
      m.animate([...els].slice(0, 30), opacityOnly ? { opacity: [0, 1] } : { opacity: [0, 1], transform: ['translateY(6px)', 'translateY(0px)'] }, { duration: 0.35, delay: m.stagger(0.03), ease: EASE });
    }).observe(box, { childList: true, subtree: true });
  }
  window.addEventListener('DOMContentLoaded', () => {
    watch('stTbl', 'tbody tr'); watch('gwTbl', 'tbody tr'); watch('stMap', 'polygon.cand', true);
  });

  window.FX = { view, pop, list };
  load('https://cdn.jsdelivr.net/npm/motion@11.11.17/dist/motion.js').then(() => view(document.querySelector('.view.on'))).catch(() => {});
})();
