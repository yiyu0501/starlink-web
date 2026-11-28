import * as THREE from 'three';
import { SGP4 } from './sgp4.js';
import { TILT, PL } from './content.js';

/* 地球外的真實 Starlink：CelesTrak GP 資料 6,604 顆 → SGP4 推算
   每格只重算一小批，其他在 GPU 上沿各自的軌道平面轉動（被地球擋住的靠深度自動遮掉） */
export const COLS = [[0.35, 0.7, 1.0], [0.0, 0.94, 1.0], [0.99, 0.93, 0.04], [0.92, 0.94, 1.0]];
export const NAMES = ["43°", "53°", "70°", "97.6°"];
const SIM0 = Date.UTC(2026, 10, 27, 12, 0, 0), SPEED = 240;     // 從 2026/11/27 12:00 UTC 起，時間加速 240 倍

export function createSatellites(url) {
  const tl = TILT[3], P = [0, Math.cos(tl), -Math.sin(tl)], EY = [0, -Math.sin(tl), -Math.cos(tl)];
  const toW = v => [v[0] + EY[0] * v[1] + P[0] * v[2], EY[1] * v[1] + P[1] * v[2], EY[2] * v[1] + P[2] * v[2]];
  const recs = [], o6 = [0, 0, 0, 0, 0, 0];
  let data = null, geo = null, attrA, attrB, attrC, cursor = 0, n = 0;
  const U = { uE: { value: new THREE.Vector3() }, uSim: { value: 0 }, uRe: { value: PL[3][4] }, uPx: { value: 3 }, uShow: { value: 0 }, uGc: { value: COLS.map(c => new THREE.Vector3(...c)) } };
  const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec2 aC;
      uniform vec3 uE; uniform float uSim, uRe, uPx, uShow; uniform vec3 uGc[4]; varying float vB; varying vec3 vCol;
      void main(){
        float ang = aB.w*(uSim - aC.x);
        vec3 s = aA.w*(aA.xyz*cos(ang) + aB.xyz*sin(ang)); vec3 P = uE + s;
        vec4 mv = viewMatrix*vec4(P, 1.0);
        vCol = uGc[int(aC.y)];
        vec3 Ls = normalize(-uE); float al = dot(s, Ls);
        float lit = (al < 0.0 && length(s - al*Ls) < uRe) ? 0.16 : 1.0;
        vB = lit*uShow*step(0.001, aA.w);
        gl_PointSize = uPx*clamp(5.0/-mv.z, 0.7, 1.7);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying float vB; varying vec3 vCol; void main(){ float r = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.05,r); gl_FragColor = vec4(vCol*a*a*vB*0.9, 1.0); }`
  }));
  points.frustumCulled = false; points.renderOrder = 3;

  function parse(text) {
    const lines = text.split(/\r?\n/).filter(x => x.trim()), H = lines[0].split(","), ix = k => H.indexOf(k), d2r = Math.PI / 180;
    const I = { ep: ix("EPOCH"), n: ix("MEAN_MOTION"), e: ix("ECCENTRICITY"), i: ix("INCLINATION"), o: ix("RA_OF_ASC_NODE"), w: ix("ARG_OF_PERICENTER"), m: ix("MEAN_ANOMALY"), b: ix("BSTAR") };
    for (let k = 1; k < lines.length; k++) {
      const c = lines[k].split(","); if (c.length < H.length) continue;
      const inc = +c[I.i], g = inc < 48 ? 0 : inc < 60 ? 1 : inc < 80 ? 2 : 3;
      const rec = SGP4.init(+c[I.n] * 2 * Math.PI / 1440, +c[I.e], inc * d2r, +c[I.o] * d2r, +c[I.w] * d2r, +c[I.m] * d2r, +c[I.b]);
      rec.ep = Date.parse(c[I.ep] + (c[I.ep].endsWith("Z") ? "" : "Z")); rec.g = g; recs.push(rec);
    }
    n = recs.length;
  }
  function sync(j, simS) {
    const r = recs[j], t = (SIM0 + simS * 1000 - r.ep) / 60000, A = attrA.array, B = attrB.array, C = attrC.array;
    if (!SGP4.prop(r, t, o6)) { A[j * 4 + 3] = 0; return; }
    const R = toW([o6[0], o6[1], o6[2]]), V = toW([o6[3], o6[4], o6[5]]), rl = Math.hypot(...R);
    const h = [R[1] * V[2] - R[2] * V[1], R[2] * V[0] - R[0] * V[2], R[0] * V[1] - R[1] * V[0]], hl = Math.hypot(...h);
    const w = [h[1] * R[2] - h[2] * R[1], h[2] * R[0] - h[0] * R[2], h[0] * R[1] - h[1] * R[0]], wl = Math.hypot(...w);
    A.set([R[0] / rl, R[1] / rl, R[2] / rl, rl / SGP4.RE * PL[3][4]], j * 4);
    B.set([w[0] / wl, w[1] / wl, w[2] / wl, hl / (rl * rl)], j * 4);
    C.set([simS, r.g], j * 2);
  }
  const ready = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(text => {
    parse(text);
    geo = points.geometry;
    attrA = new THREE.BufferAttribute(new Float32Array(n * 4), 4); attrB = new THREE.BufferAttribute(new Float32Array(n * 4), 4); attrC = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    [attrA, attrB, attrC].forEach(a => a.setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aA', attrA); geo.setAttribute('aB', attrB); geo.setAttribute('aC', attrC);
    for (let j = 0; j < n; j++) sync(j, 0);
    const cnt = [0, 0, 0, 0]; recs.forEach(r => cnt[r.g]++);
    return cnt;
  });
  function update(spaceT, E, show, px) {
    U.uE.value.copy(E); U.uShow.value = show; U.uPx.value = px;
    if (!geo || show < 0.01) return;
    const simS = spaceT * SPEED; U.uSim.value = simS;
    const B = 260; let lo = cursor;
    for (let k = 0; k < B; k++) { sync(cursor, simS); cursor = (cursor + 1) % n; }
    [attrA, attrB, attrC].forEach(a => { a.clearUpdateRanges(); const s = a.itemSize; if (cursor > lo) a.addUpdateRange(lo * s, B * s); else a.addUpdateRange(0, n * s); a.needsUpdate = true; });
  }
  return { points, update, ready, get count() { return n; } };
}
