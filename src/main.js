import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { $, clamp, lerp, sstep } from './util.js';
import { PL, SEQ, TITLES, INFO, REFS, MOONS, LINES } from './content.js';
import { AU } from './audio.js';
import { createLaunch, introState, SEP0, IGN2, FAIR0 } from './launch.js';
import { createSpace, planetPos, moonPos } from './space.js';
import { createSatellites, COLS, NAMES } from './satellites.js';
// 模型已先解壓（tools/decompress-models.mjs），不需要 WebAssembly 解碼器
import urlS1 from './assets/models/falcon9-stage1.plain.glb?url';
import urlUp from './assets/models/falcon9-upper.plain.glb?url';
import urlSl from './assets/models/starlink-v1.plain.glb?url';
import './style.css';

const BASE = import.meta.env.BASE_URL;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* =====================================================================
   一律從開場開始
   ===================================================================== */
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
scrollTo(0, 0);
addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
addEventListener("beforeunload", () => scrollTo(0, 0));

/* =====================================================================
   畫布、後製
   ===================================================================== */
const canvas = $("cv");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
} catch (e) { $("nogl").style.display = "block"; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const DPR = Math.min(devicePixelRatio || 1, 1.5);
const STILL = new URLSearchParams(location.search).has('still');   // 截圖用：固定最高畫質
let scale = STILL ? 1 : 0.85;
renderer.setPixelRatio(DPR * scale);

/* ---------- 載入素材 ---------- */
let loaded = 0; const TOTAL = 20;
const tick = () => { loaded++; $("loadPct").textContent = " " + Math.min(99, Math.round(loaded / TOTAL * 100)) + "%"; };
const TL = new THREE.TextureLoader();
const tex = (f, srgb) => new Promise(res => TL.load(BASE + "textures/" + f, t => {
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; tick(); res(t);
}, undefined, () => { tick(); res(new THREE.Texture()); }));
const gltf = new GLTFLoader();
// 模型內嵌成 data: 網址；直接解碼，不經過 fetch
const model = async u => {
  let buf;
  if (u.startsWith("data:")) { const b64 = atob(u.slice(u.indexOf(",") + 1)); buf = new Uint8Array(b64.length); for (let i = 0; i < b64.length; i++) buf[i] = b64.charCodeAt(i); buf = buf.buffer; }
  else buf = await (await fetch(u)).arrayBuffer();
  const g = await gltf.parseAsync(buf, ""); tick(); return g.scene;
};

const [day, night, clouds, water, milkyRaw, milky, sun, mercury, venus, moon, mars, jupiter, saturn, ring, uranus, neptune, s1, up, sl] = await Promise.all([
  tex("earth_day.jpg"), tex("earth_night.jpg"), tex("earth_clouds.jpg"), tex("earth_water.png"), tex("milkyway.jpg"), tex("milkyway.jpg", 1),
  tex("sun.jpg", 1), tex("mercury.jpg", 1), tex("venus.jpg", 1), tex("moon.jpg", 1), tex("mars.jpg", 1), tex("jupiter.jpg", 1), tex("saturn.jpg", 1),
  tex("saturn_ring.png"), tex("uranus.jpg", 1), tex("neptune.jpg", 1), model(urlS1), model(urlUp), model(urlSl)]);
ring.wrapS = THREE.ClampToEdgeWrapping;

const launch = createLaunch(renderer, { s1, up, sl, tex: { day, night, clouds, milky: milkyRaw } });
const space = createSpace({ tex: { day, night, clouds, water, milky, sun, mercury, venus, moon, mars, jupiter, saturn, ring, uranus, neptune } });
const sats = createSatellites(BASE + "data/starlink_gp_demo_subset_v1.0_20261128.csv");
space.scene.add(sats.points);
sats.ready.then(cnt => {
  $("satKey").innerHTML = `<span>Starlink 軌道傾角</span>` + [1, 0, 2, 3].map(g => `<span><i style="background:rgb(${COLS[g].map(x => Math.round(x * 255)).join(",")})"></i>${NAMES[g]}<b>${cnt[g].toLocaleString()}</b></span>`).join("");
}).catch(err => console.warn("衛星資料載入失敗", err));

/* ---------- 合成：背景（地球、天空）＋前景（火箭、城市）／太陽系 ---------- */
let inSpace = false;
class ScenePass extends Pass {
  constructor() { super(); this.needsSwap = false; }
  render(r, write, read) {
    r.setRenderTarget(read); r.autoClear = false; r.setClearColor(0x000000, 1); r.clear();
    if (inSpace) r.render(space.scene, space.cam);
    else { r.render(launch.bg, launch.bgCam); r.clearDepth(); r.render(launch.fg, launch.fgCam); }
  }
}
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
composer.addPass(new ScenePass());
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.8); composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmt: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uAmt; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 q = vUv - 0.5; float k = 0.0022*uAmt*length(q);
      vec3 c = vec3(texture2D(tDiffuse, vUv + q*k).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - q*k).b);
      c *= mix(1.0, 0.94 + 0.06*sin(vUv.y*uRes.y*1.1), uAmt);
      c *= 0.55 + 0.45*pow(16.0*vUv.x*vUv.y*(1.0-vUv.x)*(1.0-vUv.y), 0.22);
      c += (h(vUv*uRes + fract(uTime)*91.0) - 0.5) * 0.03 * uAmt;
      gl_FragColor = vec4(c, 1.0);
    }`
});
composer.addPass(grade);
composer.addPass(new OutputPass());

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(DPR * scale); composer.setPixelRatio(DPR * scale);
  renderer.setSize(w, h, false); composer.setSize(w, h);
  launch.resize(w, h); space.cam.aspect = w / h; space.cam.updateProjectionMatrix();
  grade.uniforms.uRes.value.set(w * DPR * scale, h * DPR * scale);
}
addEventListener("resize", resize); resize();

/* =====================================================================
   開場時間軸（依捲動進度 p）
   ===================================================================== */
const intro = $("intro");
const STOPS = [0, 0.16, 0.22, 0.32, 0.6, 0.78, 0.85, 0.93, 1];
const AUTO = [[0, 0], [16.5, 0.165], [20, 0.22], [25.5, 0.32], [32.5, 0.6], [37.5, 0.78], [41.5, 0.85], [46, 0.93], [50.5, 1]];
const autoP = t => { for (let i = 0; i < AUTO.length - 1; i++) { const [t0, p0] = AUTO[i], [t1, p1] = AUTO[i + 1]; if (t <= t1) return lerp(p0, p1, clamp((t - t0) / (t1 - t0), 0, 1)); } return 1; };
const TEL = [[0, 0, 0], [6, 148, 0.1], [30, 560, 2.1], [72, 1620, 11.8], [120, 4300, 45], [150, 7900, 72], [162, 7950, 84], [200, 8900, 110]];
const EVS = [["LIFTOFF", 0, 0], ["MAX-Q", 72, 0.3], ["MECO", 150, 0.55], ["STAGE SEP", 155, 0.66], ["SES-1", 162, 0.78], ["SECO", 520, 0.95]];
const track = document.querySelector(".tl .track");
EVS.forEach(([n, , f]) => { const d = document.createElement("div"); d.className = "ev" + (n === "MECO" ? " up" : ""); d.style.left = (f * 100) + "%"; d.innerHTML = `<i></i><span>${n}</span>`; track.appendChild(d); });
const evEls = [...track.querySelectorAll(".ev")];
function telemetry(p) {
  const tm = p < 0.2 ? -10 * (1 - p / 0.2) : (p - 0.2) / 0.7 * 170;
  let spd = 0, alt = 0;
  if (tm > 0) for (let i = 0; i < TEL.length - 1; i++) { const [t0, s0, a0] = TEL[i], [t1, s1, a1] = TEL[i + 1]; if (tm >= t0 && tm <= t1) { const k = (tm - t0) / (t1 - t0); spd = lerp(s0, s1, k); alt = lerp(a0, a1, k); } else if (tm > t1) { spd = s1; alt = a1; } }
  const at = Math.abs(Math.round(tm)), mm = String(Math.floor(at / 60)).padStart(2, "0"), ss = String(at % 60).padStart(2, "0");
  $("clock").textContent = (tm < 0 ? "T- " : "T+ ") + `00:${mm}:${ss}`;
  $("tSpd").textContent = Math.round(spd).toLocaleString(); $("tAlt").textContent = alt < 10 ? alt.toFixed(1) : Math.round(alt);
  $("gSpd").setAttribute("stroke-dasharray", `${207 * clamp(spd / 8900, 0, 1)} 300`);
  $("gAlt").setAttribute("stroke-dasharray", `${207 * clamp(alt / 110, 0, 1)} 300`);
  let f = 0; for (let i = 0; i < EVS.length - 1; i++) { const [, t0, f0] = EVS[i], [, t1, f1] = EVS[i + 1]; if (tm >= t0) f = lerp(f0, f1, clamp((tm - t0) / (t1 - t0), 0, 1)); }
  $("tlFill").style.width = (Math.max(0, f) * 100) + "%";
  evEls.forEach((e, i) => e.classList.toggle("done", tm >= EVS[i][1]));
  const u = clamp((p - SEP0) / (1 - SEP0), 0, 1);
  $("st1").textContent = tm < 0 ? (p > 0.16 ? "IGNITION" : "READY") : p < 0.81 ? "BURN" : p < SEP0 ? "MECO" : u < 0.1 ? "SEP" : u < 0.75 ? "FLIP" : u < 0.84 ? "COAST" : "ENTRY BURN";
  $("st2").textContent = p < IGN2 ? "STANDBY" : p < IGN2 + 0.012 ? "IGNITION" : p < FAIR0 ? "BURN" : "FAIRING SEP";
  let l1 = "", l2 = ""; LINES.forEach(([at2, a, b2]) => { if (p >= at2) { l1 = a; l2 = b2; } });
  const line = l1 ? l1 + "<br>" + l2 : "";
  if ($("capText").innerHTML !== line) $("capText").innerHTML = line;
  $("caption").style.opacity = line ? 1 : 0;
}

/* =====================================================================
   太陽系：鏡頭、卡片、問題卡
   ===================================================================== */
let spaceT = 0, focus = -1, seqPos = -1;
const cam = { ro: new THREE.Vector3(4, 58, 72), ta: new THREE.Vector3(4, 0, 6), fov: 1.25, sx: 0, shell: 0 };
function camTarget(t) {
  if (focus < 0) return { ro: new THREE.Vector3(4, 58, 72), ta: new THREE.Vector3(4, 0, 6), fov: 1.25, sx: 0, shell: 0 };
  const c = planetPos(focus, t), r = PL[focus][4];
  const dist = focus === 0 ? 22 : focus === 4 ? 1.7 : Math.max(2.6, r * 5);
  let dir;
  if (focus === 0) dir = [0.62, 0, 0.78];
  else if (focus === 4) {      // 月球：鏡頭放在月球外側（背對地球），地球當背景，不會跑進地球裡
    const e = planetPos(3, t), ol = Math.hypot(c.x - e.x, c.z - e.z) || 1, sl = Math.hypot(c.x, c.z) || 1;
    const vx = -c.x / sl + 0.7 * (c.x - e.x) / ol, vz = -c.z / sl + 0.7 * (c.z - e.z) / ol, vl = Math.hypot(vx, vz) || 1, a = 0.4;
    dir = [(vx * Math.cos(a) - vz * Math.sin(a)) / vl, 0, (vx * Math.sin(a) + vz * Math.cos(a)) / vl];
  } else { const l = Math.hypot(c.x, c.z) || 1, ts = [-c.x / l, -c.z / l], a = 0.75; dir = [ts[0] * Math.cos(a) - ts[1] * Math.sin(a), 0, ts[0] * Math.sin(a) + ts[1] * Math.cos(a)]; }
  return { ro: new THREE.Vector3(c.x + dir[0] * dist, c.y + dist * (focus === 7 ? 0.6 : 0.3), c.z + dir[2] * dist), ta: c, fov: 1.15, sx: innerWidth > 860 ? 0.3 : 0, shell: focus === 3 ? 1 : 0 };
}
function applyCam() {
  const C = space.cam; C.position.copy(cam.ro); C.lookAt(cam.ta);
  C.fov = 2 * Math.atan(0.5 / cam.fov) * 180 / Math.PI;
  const W = innerWidth, H = innerHeight;
  if (Math.abs(cam.sx) > 0.001) C.setViewOffset(W, H, cam.sx * H, 0, W, H); else C.clearViewOffset();
  C.updateProjectionMatrix(); C.updateMatrixWorld();
}
const _v = new THREE.Vector3();
function project(pt) {
  _v.copy(pt).applyMatrix4(space.cam.matrixWorldInverse); if (_v.z > -0.01) return null;
  _v.copy(pt).project(space.cam); return [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight];
}
const qwrap = $("qcards"), qcards = [];
MOONS.forEach((m, i) => {
  if (!m[3]) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "qcard";
  b.innerHTML = `<small>${m[1]}｜${m[2]}</small><b>${m[3].replace(/↵/g, "<br>")}</b><div class="ans">${(m[8] || "").replace(/↵/g, "<br><br>")}</div>`;
  b.addEventListener("click", e => { e.stopPropagation(); const was = b.classList.contains("open"); qcards.forEach(q => q.el.classList.remove("open")); if (!was) b.classList.add("open"); });
  const ln = document.createElement("div"); ln.className = "qline";
  qwrap.appendChild(ln); qwrap.appendChild(b); qcards.push({ el: b, ln, m, i });
});
function showPanel(i) {
  const p = $("panel"), D = INFO[i] || { nums: [] };
  p.innerHTML = `<h2>${TITLES[i]}</h2>` +
    (D.nums.length ? `<div class="nums" style="grid-template-columns:repeat(${D.nums.length},minmax(0,1fr))">${D.nums.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("")}</div>` : "") +
    (D.bul ? `<ul>${D.bul.map(t => `<li>${t}</li>`).join("")}</ul>` : "") +
    (D.src ? `<a class="src" href="${D.src.u}" target="_blank" rel="noopener">${D.src.t}</a>` : "") +
    (i === 9 ? `<div class="refs">${REFS.map(([g, L]) => `<h4>${g}</h4>` + L.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join("")).join("")}</div>` : "");
  p.classList.remove("on"); void p.offsetWidth; p.classList.add("on");
}
let flyUntil = 0, pending = null, transitionUntil = 0;
const busy = () => performance.now() < Math.max(flyUntil, transitionUntil);
function goPlanet(i) {
  if (busy()) { pending = i; return; }
  focus = i; const k = SEQ.indexOf(i); if (k >= 0) seqPos = k; else if (i < 0) seqPos = -1;
  flyUntil = performance.now() + 1500;
  document.body.classList.toggle("overview", i < 0);
  qcards.forEach(q => q.el.classList.remove("open"));
  if (i < 0) $("panel").classList.remove("on"); else showPanel(i);
}
$("back").addEventListener("click", () => goPlanet(-1));
let downAt = null;
canvas.addEventListener("pointerdown", e => { downAt = [e.clientX, e.clientY]; });
const ray = new THREE.Raycaster();
canvas.addEventListener("click", e => {
  if (!inSpace) return;
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), space.cam);
  const o = ray.ray.origin, d = ray.ray.direction;
  let best = -1, bt = 1e9;
  PL.forEach((pl, i) => {
    const c = planetPos(i, spaceT), oc = o.clone().sub(c), dist = oc.length(), r = Math.max(pl[4] * 1.4, dist * 0.03);
    const b = oc.dot(d), cc = oc.lengthSq() - r * r, h = b * b - cc;
    if (h >= 0) { const t = -b - Math.sqrt(h); if (t > 0 && t < bt) { bt = t; best = i; } }
  });
  if (best >= 0 && best !== focus) goPlanet(best);
});

/* =====================================================================
   模式：開始畫面 → 自動／手動開場 → Link Start → 太陽系
   ===================================================================== */
let warpStart = 0, linking = false, linkT0 = 0, revealed = false;
let started = false, auto = false, autoT = 0, tween = null;
const LINK_END = 4.75;
const setMode = () => { $("mode").textContent = !started ? "STANDBY" : auto ? "AUTO" : "MANUAL"; };
const goManual = () => { if (auto) { auto = false; setMode(); } };
function enterSpace() {
  if (inSpace || linking) return;
  linking = true; revealed = false; goManual(); cancelAnimationFrame(tween);
  linkT0 = performance.now(); transitionUntil = linkT0 + (LINK_END + 0.6) * 1000;
  document.body.classList.add("linking"); $("lk").style.display = "block";
  AU.link();
}
function swapToSpace() {
  inSpace = true; document.body.classList.add("space", "overview");
  focus = -1; seqPos = -1; warpStart = performance.now() + 1e7;
}
function reveal(now) {
  revealed = true;
  cam.ro.set(260, 220, 420); cam.ta.set(4, 0, 6); cam.fov = 1.25; cam.sx = 0; cam.shell = 0;
  warpStart = now - 250;
}
function exitSpace() {
  if (!inSpace) return; inSpace = false;
  document.body.classList.remove("space", "overview", "earth"); $("panel").classList.remove("on");
  qcards.forEach(q => { q.el.classList.remove("on", "open"); q.ln.classList.remove("on"); });
  scrollTo(0, (intro.offsetHeight - innerHeight) * 0.93);
  transitionUntil = performance.now() + 900; AU.toIntro();
}
function stepSpace(dir) {
  if (busy()) return;
  if (dir > 0) { if (seqPos < SEQ.length - 1) goPlanet(SEQ[seqPos + 1]); }
  else { if (focus < 0) exitSpace(); else if (seqPos <= 0) goPlanet(-1); else goPlanet(SEQ[seqPos - 1]); }
}
let wAcc = 0, wLast = 0, wUsed = false;
addEventListener("wheel", e => {
  const now = performance.now();
  if (!started) { e.preventDefault(); return; }
  if (inSpace && e.target.closest && (e.target.closest("#panel") || e.target.closest(".qcard"))) return;
  if (now - wLast > 250) { wAcc = 0; wUsed = false; }
  wLast = now;
  if (inSpace) {
    e.preventDefault();
    if (busy() || wUsed) { wAcc = 0; return; }
    wAcc += e.deltaY;
    const need = (focus < 0 && wAcc < 0) ? 320 : 90;
    if (Math.abs(wAcc) > need) { wUsed = true; stepSpace(Math.sign(wAcc)); wAcc = 0; }
    return;
  }
  if (now < transitionUntil || linking) { e.preventDefault(); return; }
  goManual();
  const max = intro.offsetHeight - innerHeight;
  if (e.deltaY > 0 && scrollY >= max - 2) {
    e.preventDefault(); if (wUsed) return;
    wAcc += e.deltaY; if (wAcc > 320) { wUsed = true; enterSpace(); }
  }
}, { passive: false });
addEventListener("touchmove", () => { if (started && !inSpace) goManual(); }, { passive: true });
function scrollToP(p) {
  const max = intro.offsetHeight - innerHeight, from = scrollY, to = p * max, t0 = performance.now(), dur = 1800 + Math.abs(to - from) / max * 2500;
  cancelAnimationFrame(tween);
  const step = now => { const k = clamp((now - t0) / dur, 0, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; scrollTo(0, lerp(from, to, e)); if (k < 1) tween = requestAnimationFrame(step); };
  tween = requestAnimationFrame(step);
}
addEventListener("keydown", e => {
  if (e.key === "m" || e.key === "M") { toggleSound(); return; }
  if (!started) {
    if (["Shift", "Control", "Alt", "Meta", "Tab", "CapsLock"].includes(e.key)) return;
    e.preventDefault(); start(); return;
  }
  const next = ["ArrowDown", "PageDown", " ", "ArrowRight"].includes(e.key), prev = ["ArrowUp", "PageUp", "ArrowLeft"].includes(e.key);
  if (e.key === "Escape" && inSpace) { goPlanet(-1); return; }
  if (!next && !prev) return;
  e.preventDefault();
  if (e.repeat) return;
  if (inSpace) { stepSpace(next ? 1 : -1); return; }
  if (performance.now() < transitionUntil || linking) return;
  goManual();
  const max = intro.offsetHeight - innerHeight, p = scrollY / max;
  if (next) { if (p >= 0.999) { enterSpace(); return; } const s2 = STOPS.find(x => x > p + 0.005); scrollToP(s2 ?? 1); }
  else { const s2 = [...STOPS].reverse().find(x => x < p - 0.005); scrollToP(s2 ?? 0); }
});
function start() {
  if (started || !document.body.classList.contains("ready")) return;
  started = true; auto = true; autoT = 0;
  scrollTo(0, 0); document.body.classList.add("started"); setMode();
  AU.init(BASE); sndUI();
}
addEventListener("pointerdown", e => { if (!started && e.button === 0 && !(e.target.closest && e.target.closest("#brand, #snd, #mobile"))) start(); });
// 手機、平板：先提示建議用電腦看
if ((matchMedia("(pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 900) || innerWidth < 700) {
  document.body.classList.add("mobile");
  $("mobileGo").addEventListener("click", e => { e.stopPropagation(); document.body.classList.remove("mobile"); });
}
const snd = $("snd");
function sndUI() { snd.classList.toggle("off", AU.muted); snd.textContent = AU.muted ? "♪ MUTED · M" : "♪ SOUND · M"; }
function toggleSound() { AU.toggle(); sndUI(); }
snd.addEventListener("click", e => { e.stopPropagation(); toggleSound(); });

/* ---- Link Start：中心聚光 → 白光炸開 → 七彩光線朝鏡頭衝 → 系統檢查 → 太陽系 ---- */
const lk = $("lk"), lkc = lk.getContext("2d"), sys = $("sys"), sysEls = [...sys.querySelectorAll(".hd, .row")];
const SYS_AT = [2.65, 2.75, 3.05, 3.35];
const RAYS = Array.from({ length: 460 }, () => ({ a: Math.random() * Math.PI * 2, z: Math.random(), w: 0.6 + Math.random() * 1.8, h: Math.random() * 360 }));
const INS = Array.from({ length: 140 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), s: 0.6 + Math.random() }));
function drawLink(now) {
  const L = (now - linkT0) / 1000, W = innerWidth, H = innerHeight, c = lkc, cx = W / 2, cy = H / 2, D = Math.hypot(cx, cy);
  if (lk.width !== W || lk.height !== H) { lk.width = W; lk.height = H; }
  c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, W, H); c.lineCap = "round";
  if (!inSpace && L >= 1.0) swapToSpace();
  if (L < 0.95) {
    const k = sstep(0, 0.95, L), r = lerp(D * 1.2, 22, Math.pow(k, 0.75));
    const g = c.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, "rgba(2,1,10,0)"); g.addColorStop(1, `rgba(2,1,10,${0.4 + 0.58 * k})`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "lighter";
    INS.forEach(st => {
      const f = (((st.r - L * 0.8 * st.s) % 1) + 1) % 1, r1 = f * D, r2 = r1 + (40 + 160 * k) * st.s;
      c.strokeStyle = `rgba(${st.s > 1.2 ? "252,238,10" : "170,240,255"},${0.5 * k * f})`; c.lineWidth = 1 + st.s;
      c.beginPath(); c.moveTo(cx + Math.cos(st.a) * r2, cy + Math.sin(st.a) * r2); c.lineTo(cx + Math.cos(st.a) * r1, cy + Math.sin(st.a) * r1); c.stroke();
    });
    const cg = c.createRadialGradient(cx, cy, 0, cx, cy, 20 + 110 * k);
    cg.addColorStop(0, `rgba(255,255,255,${0.25 + 0.75 * k})`); cg.addColorStop(0.35, `rgba(170,240,255,${0.55 * k})`); cg.addColorStop(1, "rgba(0,240,255,0)");
    c.fillStyle = cg; c.fillRect(0, 0, W, H);
  } else if (L < 1.15) {
    const k = (L - 0.95) / 0.2, r = Math.max(1, D * 1.25 * (1 - Math.pow(1 - k, 3)));
    c.fillStyle = "rgba(2,1,10,0.98)"; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
    g.addColorStop(0, "#fff"); g.addColorStop(0.7, "rgba(220,250,255,.9)"); g.addColorStop(1, "rgba(0,240,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (L < 2.65) {
    const k = (L - 1.15) / 1.5, travel = 0.9 * k + 1.1 * k * k, out = 1 - sstep(0.82, 1, k);
    c.fillStyle = "#02010a"; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "lighter";
    RAYS.forEach(st => {
      const z = 1 - ((((st.z + travel) % 1) + 1) % 1);
      const zz = Math.max(z, 0.03), r1 = D * 0.05 / zz, r2 = D * 0.05 / Math.max(zz - 0.06 - 0.05 * k, 0.012);
      if (r1 > D * 1.2) return;
      const x1 = cx + Math.cos(st.a) * r1, y1 = cy + Math.sin(st.a) * r1, rr2 = Math.min(r2, D * 1.3), x2 = cx + Math.cos(st.a) * rr2, y2 = cy + Math.sin(st.a) * rr2, hue = (st.h + L * 260) % 360;
      c.strokeStyle = `hsla(${hue},100%,60%,${(1 - z) * 0.22 * out})`; c.lineWidth = st.w * (4 + 9 * (1 - z));
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.strokeStyle = `hsla(${hue},100%,68%,${(1 - z) * 0.95 * out})`; c.lineWidth = st.w * (1.2 + 3 * (1 - z));
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    });
    for (let i = 0; i < 4; i++) {
      const f = (k * 2.2 + i / 4) % 1, rr = D * 0.04 / Math.max(1 - f, 0.04);
      c.strokeStyle = `hsla(${(i * 90 + L * 200) % 360},100%,65%,${0.35 * (1 - f) * out})`; c.lineWidth = 2 + 6 * f;
      c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.stroke();
    }
    c.globalCompositeOperation = "source-over";
    const wh = 1 - sstep(0, 0.22, k); if (wh > 0) { c.fillStyle = `rgba(255,255,255,${wh})`; c.fillRect(0, 0, W, H); }
  } else {
    if (sys.style.display !== "grid") sys.style.display = "grid";
    sysEls.forEach((el, i) => { if (L >= SYS_AT[i] && !el.classList.contains("on")) el.classList.add("on"); });
    if (L >= 3.75 && !revealed) reveal(now);
    const k = sstep(3.75, LINK_END, L);
    c.fillStyle = `rgba(2,1,10,${0.95 * (1 - k)})`; c.fillRect(0, 0, W, H);
    c.fillStyle = `rgba(0,240,255,${0.035 * (1 - k)})`; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
    sys.style.opacity = 1 - sstep(3.75, 4.2, L);
  }
  if (L >= LINK_END) {
    linking = false; lk.style.display = "none"; sys.style.display = "none"; sys.style.opacity = "";
    sysEls.forEach(el => el.classList.remove("on")); document.body.classList.remove("linking");
  }
}

/* ---- 特效層：地球特寫時，火箭升空、放出一串衛星 ---- */
const fx = $("fx"), fxc = fx.getContext("2d");
function drawFx() {
  if (fx.width !== innerWidth || fx.height !== innerHeight) { fx.width = innerWidth; fx.height = innerHeight; }
  fxc.clearRect(0, 0, fx.width, fx.height);
  if (!inSpace || focus !== 3 || busy()) return;
  const C = planetPos(3, spaceT), Rr = PL[3][4];
  const u = cam.ro.clone().sub(C).normalize();
  const side = new THREE.Vector3(u.z, 0, -u.x).normalize();
  const base = new THREE.Vector3(u.x * 0.8 - side.x * 0.6, u.y * 0.8 + 0.25, u.z * 0.8 - side.z * 0.6).normalize();
  const tng = new THREE.Vector3(side.x, 0.15, side.z);
  const cyc = (spaceT % 10) / 10;
  const P3 = (s, along) => { const r = Rr * (1 + 0.13 * s); return C.clone().addScaledVector(base, Math.cos(along) * r).addScaledVector(tng, Math.sin(along) * r); };
  if (cyc < 0.35) {
    const k = cyc / 0.35; fxc.strokeStyle = "rgba(255,200,120,.8)"; fxc.lineWidth = 2; fxc.beginPath();
    for (let j = 0; j <= 20; j++) { const kk = k * j / 20, p2 = project(P3(kk, kk * 0.5)); if (!p2) continue; j ? fxc.lineTo(p2[0], p2[1]) : fxc.moveTo(p2[0], p2[1]); }
    fxc.stroke(); const hd = project(P3(k, k * 0.5)); if (hd) { fxc.fillStyle = "#fff"; fxc.shadowColor = "#ffb547"; fxc.shadowBlur = 14; fxc.beginPath(); fxc.arc(hd[0], hd[1], 3.5, 0, 7); fxc.fill(); fxc.shadowBlur = 0; }
  } else if (cyc < 0.95) {
    const k = (cyc - 0.35) / 0.6, fade = 1 - sstep(0.75, 1, k);
    for (let j = 0; j < 24; j++) { const along = 0.5 + j * 0.03 * k * 1.6 + k * 0.6, p2 = project(P3(1, along)); if (!p2) continue;
      fxc.fillStyle = `rgba(160,235,255,${fade})`; fxc.beginPath(); fxc.arc(p2[0], p2[1], 2, 0, 7); fxc.fill(); }
  }
}
function updateCards() {
  const arrived = inSpace && !busy();
  qcards.forEach(q => {
    const on = arrived && q.m[0] === focus;
    q.el.classList.toggle("on", on); q.ln.classList.toggle("on", on);
    if (!on) return;
    const mp = moonPos(q.m, spaceT), pr = project(mp); if (!pr) return;
    const pc = project(planetPos(focus, spaceT));
    const dx = pr[0] - (pc ? pc[0] : pr[0]), dy = pr[1] - (pc ? pc[1] : pr[1]), dl = Math.hypot(dx, dy) || 1;
    const pl = $("panel").getBoundingClientRect().left || innerWidth;
    const bx = clamp(pr[0] + dx / dl * 70 - (dx < 0 ? q.el.offsetWidth : 0), 14, pl - q.el.offsetWidth - 16), by = clamp(pr[1] + dy / dl * 40 - q.el.offsetHeight / 2, 90, innerHeight - q.el.offsetHeight - 70);
    q.el.style.transform = `translate(${bx}px, ${by}px)`;
    const ex = dx < 0 ? bx + q.el.offsetWidth : bx, ey = by + q.el.offsetHeight / 2, ll = Math.hypot(ex - pr[0], ey - pr[1]);
    q.ln.style.width = ll + "px"; q.ln.style.transform = `translate(${pr[0]}px, ${pr[1]}px) rotate(${Math.atan2(ey - pr[1], ex - pr[0])}rad)`;
  });
}

/* =====================================================================
   頁首標誌
   ===================================================================== */
const brand = $("brand"), word = $("word");
let idle = null, shown = true;
function ghostOut() {
  const r = brand.getBoundingClientRect();
  ["#3cff8c", "#00f0ff", "#ff28aa"].forEach((c, i) => {
    const g = brand.cloneNode(true); g.removeAttribute("id"); g.className = "brand ghost"; g.style.left = r.left + "px"; g.style.top = r.top + "px"; g.style.color = c;
    g.querySelector(".word").style.color = c; g.querySelectorAll("path").forEach(p => p.setAttribute("stroke", c));
    document.body.appendChild(g);
    g.animate([{ transform: "translate(0,0)", opacity: .75 }, { transform: `translate(${-(i + 1) * 26}px,0)`, opacity: 0 }], { duration: 650 + i * 120, easing: "cubic-bezier(.2,.7,.2,1)", delay: i * 40 }).onfinish = () => g.remove();
  });
}
function hideBrand() {
  if (!shown) return; shown = false; snd.classList.add("dim");
  if (!reduce) ghostOut();
  brand.classList.remove("glitch-in"); void brand.offsetWidth; brand.classList.add("glitch-out");
  setTimeout(() => { if (!shown) brand.classList.add("hidden"); }, 700);
}
function showBrand() {
  clearTimeout(idle); idle = setTimeout(hideBrand, 6000);
  if (shown) return; shown = true; snd.classList.remove("dim");
  brand.classList.remove("hidden", "glitch-out"); void brand.offsetWidth; brand.classList.add("glitch-in");
}
["mousemove", "pointerdown", "keydown", "touchstart"].forEach(ev => addEventListener(ev, showBrand, { passive: true }));
idle = setTimeout(hideBrand, 6000);
const GLY = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&@<>/\\";
let scr = null;
function scramble() {
  const target = "STARLINK"; let n = 0; clearInterval(scr);
  scr = setInterval(() => {
    n++; const out = target.split("").map((ch, i) => i < n / 2 ? ch : GLY[Math.floor(Math.random() * GLY.length)]).join("");
    word.textContent = out; word.dataset.text = out;
    if (n / 2 >= target.length) { clearInterval(scr); word.textContent = target; word.dataset.text = target; }
  }, 40);
}
word.addEventListener("mouseenter", scramble);
brand.addEventListener("click", e => {
  e.stopPropagation();
  brand.classList.remove("ignite"); void brand.offsetWidth; brand.classList.add("ignite"); scramble();
  setTimeout(() => brand.classList.remove("ignite"), 2400);
});

/* =====================================================================
   主迴圈
   ===================================================================== */
let last = performance.now(), tAcc = 0, frames = 0, ftAcc = 0, lastP = 0, lastDrop = -1e9;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; tAcc += dt;
  frames++; ftAcc += dt;
  if (frames === 90) {     // 依效能自動調整解析度（降了就 15 秒內不再升，避免畫面一閃一閃）
    const avg = ftAcc / 90; frames = 0; ftAcc = 0; const old = scale;
    if (avg > 0.036 && scale > 0.5) { scale -= 0.08; lastDrop = now; }
    else if (avg < 0.014 && scale < 1 && now - lastDrop > 15000) scale += 0.04;
    if (STILL) scale = 1;
    if (old !== scale) resize();
  }
  if (started && auto && !inSpace && !linking) {
    autoT += dt; scrollTo(0, autoP(autoT) * (intro.offsetHeight - innerHeight));
    if (autoT >= AUTO[AUTO.length - 1][0]) enterSpace();
  }
  grade.uniforms.uTime.value = tAcc;
  if (!inSpace) {
    const max = intro.offsetHeight - innerHeight, p = clamp(scrollY / max, 0, 1);
    const s = introState(p);
    if (Math.abs(p - lastP) < 0.1) {
      if (lastP < SEP0 && p >= SEP0) AU.sep();
      if (lastP < IGN2 && p >= IGN2) AU.ign();
      if (lastP < FAIR0 && p >= FAIR0) AU.fairing();
    }
    lastP = p; AU.intro(p, s);
    const sh = s.shake, jit = [Math.sin(tAcc * 53) * sh, Math.sin(tAcc * 61 + 1) * sh, Math.sin(tAcc * 47 + 2) * sh];
    launch.update(p, tAcc, s, jit);
    grade.uniforms.uAmt.value = 1;
    bloom.strength = 0.75; bloom.threshold = 0.85;
    $("fade").style.opacity = 0;
    telemetry(p);
  } else {
    spaceT += dt;
    const T = camTarget(spaceT), k = 1 - Math.exp(-dt * (now < transitionUntil ? 1.6 : 2.4));
    cam.ro.lerp(T.ro, k); cam.ta.lerp(T.ta, Math.min(1, k * 1.4));
    cam.fov += (T.fov - cam.fov) * k; cam.sx += (T.sx - cam.sx) * k; cam.shell += (T.shell - cam.shell) * k;
    applyCam();
    space.update(spaceT);
    sats.update(spaceT, planetPos(3, spaceT), cam.shell, 3.0 * DPR * scale);
    grade.uniforms.uAmt.value = 0.45;
    bloom.strength = 0.7; bloom.threshold = 0.85;
    $("fade").style.opacity = 1 - clamp((now - warpStart - 250) / 900, 0, 1);
    if (!busy() && pending !== null) { const pd = pending; pending = null; goPlanet(pd); }
    updateCards();
    document.body.classList.toggle("earth", focus === 3 && !busy());
  }
  composer.render(dt);
  drawFx();
  if (linking) drawLink(now);
  requestAnimationFrame(frame);
}
document.body.classList.add("ready"); setMode();
requestAnimationFrame(frame);
window.__debug = { enterSpace, goPlanet, start, get state() { return { started, auto, autoT, inSpace, linking, focus, sats: sats.count, scale, p: scrollY / (intro.offsetHeight - innerHeight) }; } };
