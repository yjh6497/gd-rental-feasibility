// 사업지 추천 → 선택 필지 3D 배치 (Three.js + postprocessing + Tweakpane, 보고서 이미지는 three-gpu-pathtracer)
// 「3D 배치 보기」를 누를 때만 불러옵니다. 라이브러리 주소는 index.html의 importmap에 있습니다.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer, RenderPass, EffectPass, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { Pane } from 'tweakpane';

const REDUCE = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const FLOOR_H = 2.9, DEPTH = 13;            // 층고(m), 판상형 동 깊이(m)
let V = null;                               // 열린 보기 하나

// CSS 토큰(light-dark 포함)을 실제 색으로
function cssColor(name, fb) {
  const el = document.createElement('i'); el.style.color = `var(${name})`; el.style.display = 'none'; document.body.appendChild(el);
  const c = getComputedStyle(el).color; el.remove();
  try { return new THREE.Color(c.startsWith('rgb') ? c : fb); } catch { return new THREE.Color(fb); }
}
// 경위도 → 필지 중심 기준 미터(동쪽 +x, 남쪽 +z)
function project(rings) {
  const all = rings.flat(), lng0 = all.reduce((a, p) => a + p[0], 0) / all.length, lat0 = all.reduce((a, p) => a + p[1], 0) / all.length;
  const k = Math.PI / 180 * 6378137, kx = k * Math.cos(lat0 * Math.PI / 180);
  return { lat0, rings: rings.map(r => r.map(p => [(p[0] - lng0) * kx, -(p[1] - lat0) * k])) };
}
const inRing = (x, z, r) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) o = !o; } return o; };
const inside = (x, z, rings) => rings.some(r => inRing(x, z, r));

// 층마다 창 띠가 있는 외벽 무늬 (한 칸 = 한 층 × 한 세대 폭)
function facadeTex(wall, glass) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#' + wall.getHexString(); g.fillRect(0, 0, 64, 32);
  g.fillStyle = '#' + glass.getHexString(); g.fillRect(6, 9, 52, 15);
  g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, 30, 64, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export function open(box, api) {
  if (V) { V.refresh(); return V; }
  const d = api.get(); if (!d) return null;
  box.innerHTML = `<div class="s3"><div class="s3c"></div><div class="s3p"></div><div class="s3b" hidden></div></div>
<p class="note" id="s3note"></p>`;
  const cv = box.querySelector('.s3c'), pbox = box.querySelector('.s3p'), busy = box.querySelector('.s3b');

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  cv.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 2, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !REDUCE; controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 30; controls.maxDistance = 1500;

  // 색: 페이지 테마에서
  const C = {};
  const readColors = () => Object.assign(C, {
    bg: cssColor('--bg', '#f4f5f8'), panel: cssColor('--panel', '#ffffff'), line: cssColor('--line', '#d9dde7'),
    sky: cssColor('--sky', '#3b6fd8'), mag: cssColor('--mag', '#e0115f'), ink: cssColor('--ink', '#0b1424')
  });
  readColors();
  const dark = () => C.bg.getHSL({}).l < 0.3;

  // 빛: 동지 정오 태양 (고도 = 90 − 위도 − 23.44°), 남쪽(+z)에서
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x6b6f78, 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.4;
  scene.add(sun, sun.target);

  // 바닥·필지·건물
  const groundMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const siteGroup = new THREE.Group(), bldGroup = new THREE.Group(); scene.add(siteGroup, bldGroup);
  const wallMat = () => new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
  const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const badMat = new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true, opacity: 0.85 });
  let tex = null;
  const paint = () => {
    readColors();
    scene.background = C.bg.clone(); groundMat.color = dark() ? new THREE.Color('#2a3346') : new THREE.Color('#c9ccc4');
    const wall = new THREE.Color(dark() ? '#b9c0cc' : '#e4e5e2'), glass = C.sky.clone().lerp(new THREE.Color('#1b2433'), 0.55);
    if (tex) tex.dispose(); tex = facadeTex(wall, glass);
    roofMat.color = wall.clone().multiplyScalar(0.86); badMat.color = C.mag.clone();
  };
  paint();

  // 상태 (Tweakpane과 묶임)
  const P = { n: 4, f: 15, L: 50, gap: 35, auto: true, rot: 0 };
  const M = { far: '', cover: '', hh: '', cost: '', tc: '', dir: '', out: '' };
  let site = null, R0 = 100;

  function setSite(first) {
    const g = api.get(); if (!g) return;
    const pr = project(g.rings); site = { ...g, rings: pr.rings, lat0: pr.lat0 };
    siteGroup.clear();
    const shapeMat = new THREE.MeshStandardMaterial({ color: dark() ? new THREE.Color('#3d5a4a') : new THREE.Color('#a9c4a0'), roughness: 1, side: THREE.DoubleSide });
    site.rings.forEach(r => {
      const sh = new THREE.Shape(r.map(([x, z]) => new THREE.Vector2(x, z)));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), shapeMat); m.rotation.x = Math.PI / 2; m.position.y = 0.05; m.receiveShadow = true; siteGroup.add(m);
      const pts = r.concat([r[0]]).map(([x, z]) => new THREE.Vector3(x, 0.3, z));
      siteGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: C.mag, linewidth: 2 })));
    });
    const all = site.rings.flat(), xs = all.map(p => p[0]), zs = all.map(p => p[1]);
    site.cx = (Math.min(...xs) + Math.max(...xs)) / 2; site.cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    R0 = Math.max(60, Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2);
    // 북쪽 표시
    const n = new THREE.Mesh(new THREE.ConeGeometry(4, 12, 3), new THREE.MeshBasicMaterial({ color: C.ink })); n.rotation.x = -Math.PI / 2; n.position.set(site.cx - R0 * 1.15, 0.5, site.cz - R0 * 1.0); siteGroup.add(n);
    // 태양 고도: 동지 정오
    const alt = (90 - site.lat0 - 23.44) * Math.PI / 180;
    sun.position.set(site.cx + R0 * 0.25, Math.tan(alt) * R0 * 3, site.cz + R0 * 3); sun.target.position.set(site.cx, 0, site.cz);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -R0 * 2.2; sc.right = sc.top = R0 * 2.2; sc.near = 1; sc.far = R0 * 9; sc.updateProjectionMatrix();
    site.alt = Math.round(90 - site.lat0 - 23.44);
    if (first) {
      // 처음 배치: 지금 계획(용적률·건폐율)에서 동 수·층수·길이를 정하고, 가장 긴 필지 변에 맞춰 돌림
      const gfa = g.area * g.far / 100, f = Math.max(3, Math.min(35, g.floors || 15));
      const fp = gfa / f, n0 = Math.max(1, Math.round(fp / (DEPTH * 55)));
      Object.assign(P, { f, n: Math.min(16, n0), L: Math.max(20, Math.min(100, Math.floor(fp / n0 / DEPTH))) });
      const r = site.rings.reduce((a, b) => b.length > a.length ? b : a); let best = 0, ang = 0;
      for (let i = 0; i < r.length - 1; i++) { const dx = r[i + 1][0] - r[i][0], dz = r[i + 1][1] - r[i][1], l = Math.hypot(dx, dz); if (l > best) { best = l; ang = Math.atan2(dz, dx); } }
      let deg = -ang * 180 / Math.PI; while (deg > 90) deg -= 180; while (deg < -90) deg += 180;
      P.rot = Math.abs(deg) <= 45 ? Math.round(deg) : 0;   // 남향에서 너무 틀어지면 정남향
      camera.position.set(site.cx - R0 * 1.3, R0 * 1.25, site.cz + R0 * 1.1); controls.target.set(site.cx, 0, site.cz); controls.update();
    }
  }

  // 동 배치: 회전한 격자(남북으로 줄, 줄 사이 = 동 깊이 + 인동 간격)
  let targets = [];
  function layout() {
    if (P.auto) P.gap = Math.round(0.8 * P.f * FLOOR_H);   // 인동 간격 ≈ 0.8H (조례로 0.5~1.0H)
    const cols = P.n >= 10 ? 3 : P.n >= 5 ? 2 : 1, rows = Math.ceil(P.n / cols);
    const pitchZ = DEPTH + P.gap, pitchX = P.L + 12, a = -P.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    bldGroup.clear(); targets = []; let out = 0;
    const H = P.f * FLOOR_H;
    for (let i = 0; i < P.n; i++) {
      const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, P.n - r * cols);
      const lx = (c - (inRow - 1) / 2) * pitchX, lz = (r - (rows - 1) / 2) * pitchZ;
      const x = site.cx + lx * ca - lz * sa, z = site.cz + lx * sa + lz * ca;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([u, v]) => [x + u * P.L / 2 * ca - v * DEPTH / 2 * sa, z + u * P.L / 2 * sa + v * DEPTH / 2 * ca]);
      const ok = corners.every(([px, pz]) => inside(px, pz, site.rings)); if (!ok) out++;
      // 벽 한 재질(창 무늬) + 지붕 판 따로 — 경로 추적기도 그대로 읽게 다중 재질을 쓰지 않음
      const t = tex.clone(); t.repeat.set(P.L / 7, P.f); t.needsUpdate = true;
      const wl = wallMat(); wl.map = t;
      const geo = new THREE.BoxGeometry(P.L, H, DEPTH); geo.translate(0, H / 2, 0);
      const b = new THREE.Mesh(geo, ok ? wl : badMat);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(P.L + 0.6, 0.6, DEPTH + 0.6), roofMat); roof.position.y = H + 0.3; roof.castShadow = roof.receiveShadow = true; if (ok) b.add(roof); b.position.set(x, 0, z); b.rotation.y = -a; b.castShadow = b.receiveShadow = true;
      b.scale.y = REDUCE ? 1 : 0.02; bldGroup.add(b); targets.push(b);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.18 }));
      b.add(e);
    }
    // 지표: 이 배치의 연면적 → 용적률·건폐율 → 세대수·공사비 (사업지 추천 계산을 그대로 씀)
    const fp = P.n * P.L * DEPTH, far = fp * P.f / site.area * 100, cover = fp / site.area * 100;
    const k = api.calc(far, cover);
    M.far = `${far.toFixed(0)}%  (상한 ${site.rule[2]}%)`; M.cover = `${cover.toFixed(1)}%  (상한 ${site.rule[1]}%)`;
    M.hh = k ? `${k.hh.toLocaleString('ko-KR')}세대` : '-'; M.cost = k ? api.eokTxt(k.direct) : '-'; M.tc = k ? api.eokTxt(k.TC) : '-';
    const dev = Math.abs(P.rot); M.dir = dev <= 15 ? `남향 (편차 ${dev}°)` : dev <= 45 ? `남동·남서향 (편차 ${dev}°)` : `동서향에 가까움 (편차 ${dev}°)`;
    M.out = out ? `${out}동이 대지 밖으로 나감` : '모두 대지 안';
    V.state = { far, cover, out, over: far > site.rule[2] || cover > site.rule[1] };
    const note = box.querySelector('#s3note');
    if (note) note.innerHTML = `그림자는 동지 정오(태양 고도 약 ${site.alt}°) 기준입니다. 층고 ${FLOOR_H}m, 동 깊이 ${DEPTH}m 판상형으로 단순화했고, 인동 간격 자동은 건물 높이의 0.8배입니다(시군 조례로 0.5~1.0배). 빨간 동은 대지 경계를 넘습니다.${V.state.over ? ' <b style="color:var(--mag)">용적률이나 건폐율이 시행령 상한을 넘습니다.</b>' : ''}`;
    if (pane) { syncing = true; pane.refresh(); syncing = false; }
    dirty = 1;
  }

  // 후처리: SMAA(계단 현상 제거) + ACES 톤 + 비네트
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));
  const fx = [new SMAAEffect(), new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new VignetteEffect({ darkness: 0.28, offset: 0.4 })];
  composer.addPass(new EffectPass(camera, ...fx));

  let dirty = 1, live = true, tracing = null;
  controls.addEventListener('change', () => { dirty = 1; });
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = 1;
  }
  const ro = new ResizeObserver(size); ro.observe(cv);
  renderer.setAnimationLoop(() => {
    if (!live || tracing) return;
    if (controls.enableDamping && controls.update()) dirty = 1;
    for (const b of targets) if (b.scale.y < 1) { b.scale.y = Math.min(1, b.scale.y + (1.04 - b.scale.y) * 0.12); dirty = 1; }
    if (!dirty) return; dirty = 0;
    composer.render();
  });

  // Tweakpane
  let pane = null, syncing = false;
  try {
    pane = new Pane({ container: pbox, title: '배치 조정' });
    const re = () => { if (!syncing) layout(); };
    const f1 = pane.addFolder({ title: '동 배치' });
    f1.addBinding(P, 'n', { label: '동 수', min: 1, max: 16, step: 1 }).on('change', re);
    f1.addBinding(P, 'f', { label: '층수', min: 3, max: 35, step: 1 }).on('change', re);
    f1.addBinding(P, 'L', { label: '동 길이 (m)', min: 20, max: 100, step: 1 }).on('change', re);
    f1.addBinding(P, 'auto', { label: '인동 간격 자동' }).on('change', re);
    f1.addBinding(P, 'gap', { label: '인동 간격 (m)', min: 6, max: 90, step: 1 }).on('change', () => { if (syncing) return; P.auto = false; layout(); });
    f1.addBinding(P, 'rot', { label: '회전 (°)', min: -90, max: 90, step: 1 }).on('change', re);
    const f2 = pane.addFolder({ title: '이 배치의 사업 규모' });
    [['far', '용적률'], ['cover', '건폐율'], ['hh', '예상 세대수'], ['cost', '직접공사비'], ['tc', '총사업비'], ['dir', '향'], ['out', '대지 경계']].forEach(([k, l]) => f2.addBinding(M, k, { label: l, readonly: true, interval: 0 }));
    pane.addButton({ title: '이 배치를 계획에 반영' }).on('click', () => { api.apply(V.state.far, V.state.cover); });
    pane.addButton({ title: '보고서용 고품질 이미지' }).on('click', () => trace());
  } catch (e) { pbox.innerHTML = '<p class="note">조정 패널을 불러오지 못했습니다.</p>'; }

  // 보고서용 이미지: 경로 추적(path tracing)으로 그림자·반사를 물리적으로 다시 계산
  async function trace() {
    if (tracing) return;
    busy.hidden = false; busy.innerHTML = '<span class="spin"></span>고품질 이미지 준비 중…';
    tracing = true;
    try {
      const { WebGLPathTracer } = await import('three-gpu-pathtracer');
      const pt = new WebGLPathTracer(renderer);
      pt.tiles.set(1, 1); pt.bounces = 4; pt.minSamples = 1; pt.renderScale = 1;
      const lines = []; scene.traverse(o => { if (o.isLine || o.isLineSegments) { lines.push(o); o.visible = false; } });
      const tm = renderer.toneMapping; renderer.toneMapping = THREE.ACESFilmicToneMapping;
      // 하늘빛(위는 파랗게, 지평선은 밝게)을 환경광으로 — 경로 추적기는 반구광을 쓰지 않음
      const W = 64, Hh = 32, px = new Float32Array(W * Hh * 4);
      for (let y = 0; y < Hh; y++) { const v = y / (Hh - 1), top = [0.42, 0.58, 0.85], hor = [0.92, 0.93, 0.95], gnd = [0.35, 0.34, 0.32];
        const c = v < 0.5 ? top.map((a, i) => a + (hor[i] - a) * (v / 0.5)) : hor.map((a, i) => a + (gnd[i] - a) * ((v - 0.5) / 0.5) ** 0.5);
        for (let x = 0; x < W; x++) px.set([...c, 1], (y * W + x) * 4); }
      const env = new THREE.DataTexture(px, W, Hh, THREE.RGBAFormat, THREE.FloatType); env.mapping = THREE.EquirectangularReflectionMapping; env.flipY = false; env.needsUpdate = true;
      const prevEnv = scene.environment, prevBg = scene.background; scene.environment = env; scene.environmentIntensity = 0.9;
      pt.setScene(scene, camera);
      const N = 120;
      await new Promise(done => {
        const step = () => {
          if (!live) return done();
          pt.renderSample();
          busy.innerHTML = `<span class="spin"></span>경로 추적 ${Math.min(N, Math.floor(pt.samples))}/${N} 샘플`;
          if (pt.samples >= N) return done();
          next();
        };
        const next = () => document.hidden ? setTimeout(step, 16) : requestAnimationFrame(step);   // 다른 탭으로 가도 계속
        next();
      });
      const url = renderer.domElement.toDataURL('image/png');
      renderer.toneMapping = tm; scene.environment = prevEnv; scene.background = prevBg; env.dispose(); lines.forEach(o => { o.visible = true; }); try { pt.dispose(); } catch { /* 라이브러리 정리 오류는 무시 */ }
      busy.innerHTML = `<div class="s3img"><img alt="3D 배치 고품질 렌더" src="${url}"><div class="row" style="margin-top:8px"><a class="btn pri" href="${url}" download="사업지-3D배치.png">PNG 저장</a><button class="btn" type="button" data-s3close>닫기</button></div><p class="note" style="margin:6px 0 0">이미지를 길게 누르거나 오른쪽 클릭해서 복사할 수도 있습니다.</p></div>`;
    } catch (e) {
      busy.innerHTML = `<p class="note">고품질 이미지를 만들지 못했습니다(${String(e.message || e).slice(0, 80)}). 이 기기의 그래픽 성능이 부족할 수 있습니다. <button class="btn" type="button" data-s3close>닫기</button></p>`;
    }
    tracing = null; dirty = 1;
  }
  box.addEventListener('click', e => { if (e.target.closest('[data-s3close]')) { busy.hidden = true; busy.innerHTML = ''; dirty = 1; } });

  // 테마가 바뀌면 다시 칠하기
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const retheme = () => { paint(); setSite(false); layout(); };
  mq.addEventListener && mq.addEventListener('change', retheme);
  new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  V = {
    state: {},
    refresh() { if (!api.get()) return this.close(); setSite(false); layout(); },
    reset() { setSite(true); layout(); },
    close() { live = false; renderer.setAnimationLoop(null); ro.disconnect(); if (pane) pane.dispose(); composer.dispose(); renderer.dispose(); box.innerHTML = ''; V = null; }
  };
  setSite(true); size(); layout();
  return V;
}
export const current = () => V;
