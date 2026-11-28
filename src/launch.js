import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { NOISE } from './glsl.js';
import { billboards, PUFF_FRAG } from './particles.js';
import { clamp, lerp, sstep, mix3 } from './util.js';

/* =====================================================================
   開場：霓虹雨夜發射台 → 穿過雲層 → 太空（一二級分離、拋整流罩）
   兩個場景疊著畫：
   - bg：天空、星空、地球（單位：公里，鏡頭在地球表面上方 alt 公里）
   - fg：城市、地面、火箭、煙、雲（單位：公尺）
   ===================================================================== */
export const SEP0 = 0.828, IGN2 = 0.876, FAIR0 = 0.935;
const RE = 6371;                                   // 地球半徑（公里）
const PAD = 3;                                     // 發射台高度
const PIV = new THREE.Vector3(0, 22, 0);           // 一級翻身的支點（重心附近）
const UPPER_Y = 41.65;                             // 二級＋整流罩疊在級間段裡的高度
const FLIPAX = new THREE.Vector3(0.53, 0, -0.84).normalize();
const SUN = new THREE.Vector3(0.85, -0.1, -0.5).normalize();
const R0 = Math.hypot(-52, 80), TH0 = Math.atan2(80, -52);

export function introState(p) {
  const s = {};
  s.flame = sstep(0.16, 0.2, p) * (1 - sstep(0.806, 0.818, p));          // MECO
  s.smoke = sstep(0.16, 0.2, p);
  s.echo = sstep(0.235, 0.25, p) * (1 - sstep(0.29, 0.31, p));
  let y = 0;
  if (p > 0.22) y = Math.pow(clamp((p - 0.22) / 0.1, 0, 1), 1.6) * 12.6;
  if (p > 0.32) y = Math.min(20000, 12.6 + 16 * (Math.exp(20 * (p - 0.32)) - 1));
  s.y = PAD + y;
  s.alt = s.y / 1000 + 100 * sstep(0.67, 0.92, p);                        // 地球（背景）用的高度，公里
  s.vac = sstep(4, 40, s.alt);                                             // 0 = 大氣中，1 = 真空
  s.city = 1 - sstep(1.2, 2.2, s.y / 1000);                                // 城市層
  s.rain = 1 - sstep(300, 1400, s.y);
  // 一二級分離
  const u = clamp((p - SEP0) / (1 - SEP0), 0, 1); s.u = u; s.sep = p > SEP0;
  const drop = p > SEP0 ? 2.5 * sstep(0, 0.08, u) + 18 * u + 110 * Math.pow(Math.max(u - 0.42, 0), 2) + 380 * Math.pow(Math.max(u - 0.7, 0), 2) : 0;
  const side = 14 * u;
  s.o1 = new THREE.Vector3(-0.84 * side, -drop, -0.53 * side);
  s.flip = Math.PI * 0.94 * sstep(0.1, 0.75, u) + 0.05 * sstep(0, 0.1, u);
  s.fins = sstep(0.06, 0.22, u);                                           // 格柵翼展開
  s.puffA = p > SEP0 ? 1 - sstep(0.03, 0.16, u) : 0; s.puffT = clamp(u / 0.16, 0, 1);
  s.rcs = sstep(0.09, 0.12, u) * (1 - sstep(0.42, 0.5, u)) * (u < 0.26 || u > 0.34 ? 1 : 0.2);
  s.entry = sstep(0.84, 0.88, u);                                          // 一級再入燃燒（時間壓縮）
  s.flame2 = sstep(IGN2, IGN2 + 0.012, p);
  s.fair = clamp((p - FAIR0) / (1 - FAIR0), 0, 1);                         // 拋整流罩
  // 鏡頭（相對火箭底部）
  let ro, ta;
  const Y = s.y;
  if (p < 0.16) {
    const a = TH0 - (1 - sstep(0, 0.16, p)) * Math.PI * 2;
    ro = [Math.cos(a) * R0, 3 + 6 * Math.sin(p / 0.16 * Math.PI), Math.sin(a) * R0]; ta = [0, 30, 0];
  } else if (p < 0.32) {
    const k = sstep(0.2, 0.26, p);
    ro = mix3([-52, 3, 80], [-60, 3, 96], k); ta = [0, Math.max(30, Y - PAD + 23), 0];
  } else {
    const relA = [-60, 3 - 16, 96];
    const k1 = sstep(0.32, 0.5, p), k2 = sstep(0.6, 0.76, p), k3 = sstep(0.78, 0.86, p), k4 = sstep(0.925, 1, p);
    const rel = mix3(mix3(mix3(mix3(relA, [-88, 78, 112], k1), [-75, 34, 110], k2), [-54, 46, 84], k3), [-36, 34, 62], k4);
    const tr = mix3(mix3(mix3(mix3([0, 23, 0], [0, 18, 0], k1), [0, 22, 0], k2), [0, 44, 0], k3), [0, 56, 0], k4);
    ro = [rel[0], rel[1] + Y - PAD, rel[2]]; ta = [tr[0], tr[1] + Y - PAD, tr[2]];
  }
  if (p < 0.16) ta[1] += PAD; else if (p >= 0.32) { ro[1] += PAD; ta[1] += PAD; } else ta[1] += PAD;
  s.ro = ro; s.ta = ta;
  s.shake = s.flame * (1 - sstep(0.2, 0.24, p)) * 0.6 + sstep(0.4, 0.45, p) * (1 - sstep(0.5, 0.56, p)) * 0.5
    + sstep(SEP0, SEP0 + 0.004, p) * (1 - sstep(SEP0 + 0.004, SEP0 + 0.02, p)) * 0.35 + sstep(IGN2, IGN2 + 0.006, p) * (1 - sstep(IGN2 + 0.006, IGN2 + 0.03, p)) * 0.3;
  return s;
}

export function createLaunch(renderer, assets) {
  const fg = new THREE.Scene(), bg = new THREE.Scene();
  const fgCam = new THREE.PerspectiveCamera(51, 1, 0.5, 60000);
  const bgCam = new THREE.PerspectiveCamera(51, 1, 0.01, 40000);
  const U = { uTime: { value: 0 } };
  const fogU = { uFogColor: { value: new THREE.Color(0x1a0a24) }, uFogDensity: { value: 0.0011 } };
  fg.fog = new THREE.FogExp2(0x1a0a24, 0.0011);

  /* ---------- 環境光源（給金屬與烤漆反光） ---------- */
  {
    const pm = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `${NOISE} varying vec3 d; void main(){ vec3 n = normalize(d); float az = atan(n.x, -n.z);
        vec3 c = mix(vec3(0.02,0.01,0.04), mix(NA, NB, smoothstep(-0.8,0.8,az))*0.9, exp(-abs(n.y)*4.0));
        c += vec3(0.25,0.22,0.35)*smoothstep(0.2,1.0,n.y)*0.4; c += vec3(0.9,0.95,1.0)*smoothstep(0.97,1.0,dot(n, normalize(vec3(-0.6,0.1,0.5))))*4.0;
        gl_FragColor = vec4(c, 1.0); }`
    })));
    fg.environment = pm.fromScene(es, 0.02).texture; fg.environmentIntensity = 1;
  }

  /* ---------- 燈光 ---------- */
  const hemi = new THREE.HemisphereLight(0x3c3456, 0x0a0812, 0.55); fg.add(hemi);
  const rimP = new THREE.DirectionalLight(0xff2aa0, 0.8); rimP.position.set(-1, 0.35, 0.6); fg.add(rimP); fg.add(rimP.target);
  const rimC = new THREE.DirectionalLight(0x18d8ff, 1.0); rimC.position.set(1, 0.25, 0.5); fg.add(rimC); fg.add(rimC.target);
  const sun = new THREE.DirectionalLight(0xfff0dd, 0); fg.add(sun); fg.add(sun.target);
  const flameL = new THREE.PointLight(0xff8a3a, 0, 600, 2); fg.add(flameL);
  const flameL2 = new THREE.PointLight(0xffc080, 0, 300, 2); fg.add(flameL2);
  const floods = [[-34, 2, 26], [28, 2, 30], [4, 2, -38]].map(([x, y, z]) => {
    const l = new THREE.SpotLight(0xe8eeff, 420, 200, 0.4, 0.55, 1.2); l.position.set(x, y, z); l.target.position.set(0, 38, 0);
    fg.add(l); fg.add(l.target);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.2, 4.6) }));
    lamp.position.set(x, y + 0.6, z); lamp.lookAt(0, 38, 0); fg.add(lamp);
    return l;
  });

  /* ---------- 背景：天空、星空、地球 ---------- */
  const skyU = { uAlt: { value: 0 }, uSun: { value: SUN.clone() }, uTime: U.uTime, tMilky: { value: assets.tex.milky } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 64, 32), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${NOISE}
      uniform float uAlt, uTime; uniform vec3 uSun; uniform sampler2D tMilky; varying vec3 vD;
      vec2 sphUV(vec3 q){ return vec2(atan(q.z, q.x)/6.2831853 + 0.5, 0.5 - asin(clamp(q.y,-1.0,1.0))/3.14159265); }
      void main(){
        vec3 d = normalize(vD); float y = d.y, az = atan(d.x, -d.z);
        // 地面：霓虹城市照亮的雨雲
        vec3 c = mix(mix(NA, NB, smoothstep(-0.6, 0.6, az))*0.42, vec3(0.012,0.008,0.03), pow(clamp(y*2.2,0.0,1.0),0.45));
        vec2 cp = d.xz/max(y,0.03)*0.6 + vec2(uTime*0.006, 0.0);
        float cl = fbm(vec3(cp*1.3, 1.0));
        c += mix(NA, NB, cl)*smoothstep(0.42,0.8,cl)*0.22*smoothstep(0.02,0.15,y)*(1.0-smoothstep(0.3,0.75,y));
        c += mix(NA, NB, smoothstep(-0.5,0.5,az))*exp(-max(y,0.0)*14.0)*0.5*(1.0 - smoothstep(0.6, 2.5, uAlt));
        float a1 = smoothstep(1.8, 10.0, uAlt), a2 = smoothstep(12.0, 50.0, uAlt);
        vec3 high = mix(vec3(0.05,0.02,0.10), vec3(0.004,0.004,0.016), clamp(y*1.5,0.0,1.0));
        c = mix(c, high, a1); c = mix(c, vec3(0.0), a2);
        // 星空
        vec3 mw = pow(texture2D(tMilky, sphUV(d)).rgb, vec3(2.2))*0.7;
        vec3 g = floor(d*700.0); mw += vec3(1.0)*step(0.9982, h3(g))*(0.4+1.4*h3(g+3.0));
        c += mw * smoothstep(3.0, 30.0, uAlt);
        // 地平線的大氣光邊（高度越高越往下）
        float dip = -acos(clamp(${RE.toFixed(1)}/(${RE.toFixed(1)}+uAlt), -1.0, 1.0)), hz = sin(dip);
        float band = exp(-pow((y - hz)*60.0, 2.0)) * smoothstep(8.0, 40.0, uAlt);
        float sunSide = max(dot(normalize(vec3(d.x,0.0,d.z)), normalize(vec3(uSun.x,0.0,uSun.z))), 0.0);
        c += mix(NB, NA, smoothstep(-0.3, 0.6, d.x)) * band * (0.9 + 1.6*pow(sunSide, 6.0));
        c += vec3(0.3,0.55,1.0) * exp(-max(y-hz,0.0)*30.0) * step(hz, y) * 0.22 * smoothstep(10.0, 50.0, uAlt);
        // 太陽（雲層以上才看得到）
        float ss = max(dot(d, uSun), 0.0);
        c += vec3(1.0,0.9,0.8)*(pow(ss,2400.0)*40.0 + pow(ss,120.0)*0.45 + pow(ss,14.0)*0.035) * smoothstep(3.0, 20.0, uAlt);
        gl_FragColor = vec4(c, 1.0);
      }`
  }));
  sky.renderOrder = -10; bg.add(sky);

  // 地球：佛州卡納維爾角在正下方，夜晚，太陽剛要從東邊升起
  const lat = 28.5 * Math.PI / 180, lon = -80.6 * Math.PI / 180;
  const upL = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  const eastL = new THREE.Vector3(-Math.sin(lon), 0, -Math.cos(lon)).normalize();
  const northL = new THREE.Vector3().crossVectors(eastL, upL).multiplyScalar(-1).normalize();
  const w2l = new THREE.Matrix3().set(eastL.x, upL.x, -northL.x, eastL.y, upL.y, -northL.y, eastL.z, upL.z, -northL.z);
  const earthU = { tDay: { value: assets.tex.day }, tNight: { value: assets.tex.night }, tCloud: { value: assets.tex.clouds }, uSun: skyU.uSun, uW2L: { value: w2l }, uCam: { value: new THREE.Vector3() } };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(RE, 192, 128), new THREE.ShaderMaterial({
    uniforms: earthU,
    vertexShader: `varying vec3 vN, vP; void main(){ vN = normalize(position); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `${NOISE}
      uniform sampler2D tDay, tNight, tCloud; uniform vec3 uSun, uCam; uniform mat3 uW2L; varying vec3 vN, vP;
      void main(){
        vec3 n = normalize(vN), q = uW2L * n;
        vec2 uv = vec2(atan(-q.z, q.x)/6.2831853 + 0.5, 0.5 + asin(clamp(q.y,-1.0,1.0))/3.14159265);
        float d = dot(n, uSun), lit = max(d, 0.0);
        vec3 day = pow(texture2D(tDay, uv).rgb, vec3(2.2));
        float cl = texture2D(tCloud, uv + vec2(0.0005, 0.0)).r;
        vec3 night = pow(texture2D(tNight, uv).rgb, vec3(2.2));
        vec3 c = day * lit * 1.6;
        c = mix(c, vec3(1.0)*lit*1.5, smoothstep(0.25, 0.9, cl)*0.75);
        float dark = 1.0 - smoothstep(-0.18, 0.05, d);
        // 夜晚城市燈光，帶一點霓虹色
        vec3 lights = night * mix(vec3(1.0,0.78,0.5), mix(NA, NB, h3(floor(q*300.0)))*1.2, 0.35);
        c += lights * 2.4 * (1.0 - cl*0.85) * dark;
        c += day * vec3(1.0,0.4,0.2) * exp(-pow(d*7.0, 2.0)) * 0.3;
        vec3 v = normalize(uCam - vP);
        float fr = pow(1.0 - max(dot(n, v), 0.0), 9.0);
        c += mix(NB, NA, 0.35) * fr * (0.12 + 0.6*smoothstep(-0.2, 0.4, d));
        gl_FragColor = vec4(c, 1.0);
      }`
  }));
  bg.add(earth);

  /* ---------- 地面（濕的柏油，有倒影） ---------- */
  const rs = Math.min(devicePixelRatio || 1, 1.5) * 0.5;
  const ground = new Reflector(new THREE.CircleGeometry(16000, 64), {
    textureWidth: Math.round(innerWidth * rs), textureHeight: Math.round(innerHeight * rs), clipBias: 0.003,
    shader: {
      name: 'WetGround',
      uniforms: { color: { value: new THREE.Color(0x7f7f7f) }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: U.uTime, ...fogU, uFlame: { value: 0 } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv = textureMatrix*vec4(position,1.0); vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `${NOISE}
        uniform sampler2D tDiffuse; uniform float uTime, uFogDensity, uFlame; uniform vec3 uFogColor; varying vec4 vUv; varying vec3 vW;
        void main(){
          float pud = smoothstep(0.42, 0.62, fbm(vW*0.02));
          vec2 rip = vec2(n3(vec3(vW.xz*0.9, uTime*2.2)), n3(vec3(vW.xz*0.9+7.0, uTime*2.2))) - 0.5;
          vec2 off = rip * mix(0.06, 0.012, pud) * vUv.w;
          vec3 refl = texture2DProj(tDiffuse, vUv + vec4(off, 0.0, 0.0)).rgb;
          vec3 asph = vec3(0.018,0.017,0.022) * (0.7 + 0.5*n3(vW*0.6));
          float lines = smoothstep(0.08, 0.0, abs(fract(vW.x*0.02)-0.5)) * step(abs(vW.z), 3000.0) * 0.0;
          vec3 c = asph + refl * mix(0.22, 0.95, pud) + lines;
          float dist = length(cameraPosition - vW);
          c = mix(uFogColor, c, exp(-dist*uFogDensity));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  ground.rotation.x = -Math.PI / 2; fg.add(ground);

  /* ---------- 城市：上千棟大樓 ---------- */
  const city = new THREE.Group(); fg.add(city);
  {
    const N = 1100, rnd = mulberry(7);
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, ...fogU },
      vertexShader: `attribute float aSeed; varying vec3 vW, vN, vL; varying float vSeed; varying vec3 vS;
        void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position,1.0); vW = w.xyz; vL = position; vSeed = aSeed;
          vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${NOISE}
        uniform float uTime, uFogDensity; uniform vec3 uFogColor; varying vec3 vW, vN, vL, vS; varying float vSeed;
        void main(){
          vec3 n = normalize(vN);
          float top = step(0.5, n.y);
          float hor = abs(n.x) > 0.5 ? vL.z*vS.z : vL.x*vS.x;     // 這一面的水平座標（公尺）
          float yy = vL.y * vS.y;
          vec2 g = vec2(hor/3.2, yy/3.6);
          vec2 f = fract(g), id = floor(g);
          float win = step(0.18, f.x)*step(f.x, 0.82)*step(0.25, f.y)*step(f.y, 0.85);
          float on = step(0.72 - 0.2*vSeed, h3(vec3(id, vSeed*91.0 + n.x*3.0 + n.z*7.0)));
          vec3 wc = mix(vec3(1.0,0.72,0.42), vec3(0.6,0.85,1.0), step(0.75, h3(vec3(id.yx, vSeed*13.0))));
          vec3 c = vec3(0.012,0.01,0.02) + vec3(0.03,0.02,0.05)*smoothstep(0.0, 200.0, yy);
          c += wc * win * on * (1.0 - top) * 0.9 * (0.85 + 0.15*sin(uTime*0.7 + id.x*3.1 + id.y));
          // 霓虹直條與屋頂線
          float neon = step(0.78, vSeed) * smoothstep(0.6, 0.0, abs(hor)) * step(yy, vS.y*0.85) * step(vS.y*0.25, yy) * (1.0-top);
          vec3 nc = mix(NA, NB, step(0.89, vSeed));
          c += nc * neon * 3.2 * (0.8 + 0.2*step(0.5, fract(uTime*0.5 + vSeed*9.0)));
          c += mix(NA, NB, fract(vSeed*7.0)) * smoothstep(1.2, 0.0, vS.y - yy) * (1.0-top) * step(0.55, vSeed) * 1.8;
          // 天空的霓虹反射在牆上
          c += mix(NA, NB, smoothstep(-1.0, 1.0, n.x)) * 0.018 * (1.0 - top);
          float dist = length(cameraPosition - vW);
          c = mix(uFogColor, c, exp(-dist*uFogDensity));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const im = new THREE.InstancedMesh(geo, mat, N); const seeds = new Float32Array(N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), tops = [];
    for (let i = 0; i < N; i++) {
      const a = rnd() * Math.PI * 2, r = 520 + Math.pow(rnd(), 0.8) * 3200;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const tall = rnd() < 0.12 ? 1 : 0;
      const h = 15 + Math.pow(rnd(), 2.4) * 130 + tall * (100 + rnd() * 260) * (r > 900 ? 1 : 0.4) + (r > 1800 ? rnd() * 140 : 0);
      const w = 16 + rnd() * 34, d = 16 + rnd() * 34;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.round(a / (Math.PI / 2)) * Math.PI / 2 + (rnd() < 0.3 ? rnd() * 0.6 : 0));
      m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, d)); im.setMatrixAt(i, m4);
      seeds[i] = rnd(); if (h > 120) tops.push(x, h + 1.5, z);
    }
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    city.add(im);
    // 屋頂航空警示燈（閃）
    const bg2 = new THREE.BufferGeometry(); bg2.setAttribute('position', new THREE.Float32BufferAttribute(tops, 3));
    const beacons = new THREE.Points(bg2, new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; varying float vOn; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0);
        vOn = step(0.5, fract(uTime*0.6 + position.x*0.013)); gl_PointSize = clamp(2600.0 / -mv.z, 2.0, 14.0); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vOn; void main(){ float r = length(gl_PointCoord-0.5); gl_FragColor = vec4(vec3(3.0,0.15,0.1)*smoothstep(0.5,0.0,r)*vOn, 1.0); }`
    }));
    city.add(beacons);
  }

  /* ---------- 發射台與勤務塔 ---------- */
  const padG = new THREE.Group(); fg.add(padG);
  {
    const concrete = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.85, metalness: 0.0 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.45, metalness: 0.85 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(34, PAD, 34), concrete); pad.position.y = PAD / 2; padG.add(pad);
    const trench = new THREE.Mesh(new THREE.BoxGeometry(7, 0.2, 7), new THREE.MeshBasicMaterial({ color: 0x020202 })); trench.position.y = PAD + 0.02; padG.add(trench);
    // 鋼骨塔
    const T = new THREE.Vector3(13, 0, 2), H = 86, w = 2.6;
    const beams = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) beams.push([T.x + sx * w, H / 2, T.z + sz * w, 0.5, H, 0.5]);
    for (let y = 4; y < H; y += 5) {
      for (const sz of [-1, 1]) beams.push([T.x, y, T.z + sz * w, w * 2, 0.3, 0.3]);
      for (const sx of [-1, 1]) beams.push([T.x + sx * w, y, T.z, 0.3, 0.3, w * 2]);
    }
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, beams.length + 34);
    const m4 = new THREE.Matrix4(); let k = 0;
    beams.forEach(([x, y, z, sx, sy, sz]) => { m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)); bm.setMatrixAt(k++, m4); });
    for (let y = 6.5; y < H - 2; y += 5) {      // 斜撐
      const qd = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.75);
      m4.compose(new THREE.Vector3(T.x - w, y, T.z), qd, new THREE.Vector3(0.22, 0.22, w * 2.6)); bm.setMatrixAt(k++, m4);
      if (k >= beams.length + 34) break;
    }
    bm.count = k; padG.add(bm);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.4, 1.4), steel); arm.position.set(T.x - 6.3, 62, T.z); padG.add(arm);
    // 塔上的燈條與警示燈
    const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 3.2, 4.0) });
    for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, 0.12), strip); s.position.set(T.x + sx * (w + 0.3), H / 2, T.z + w + 0.3); padG.add(s); }
    const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.2, 0.15) });
    [H + 0.5, 60, 30].forEach(y => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), red); b.position.set(T.x, y, T.z + w); padG.add(b); });
    // 避雷塔
    for (const [x, z] of [[-150, -110], [150, -120], [60, 170]]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.2, 110, 8), steel); t.position.set(x, 55, z); padG.add(t);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), red); b.position.set(x, 110.5, z); padG.add(b);
    }
  }

  /* ---------- 火箭（Space Radar 的 Falcon 9 模型，MIT） ---------- */
  const rocket = new THREE.Group(); fg.add(rocket);
  const paint = (root) => root.traverse(o => {
    if (!o.isMesh) return;
    const c = o.material.color.clone(), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    o.material = new THREE.MeshPhysicalMaterial({ color: c, metalness: l < 0.08 ? 0.55 : 0.08, roughness: l < 0.08 ? 0.5 : 0.32, clearcoat: l > 0.3 ? 0.5 : 0, clearcoatRoughness: 0.25 });
  });
  const s1Pivot = new THREE.Group(); s1Pivot.position.copy(PIV); rocket.add(s1Pivot);
  const s1 = assets.s1; paint(s1); s1.position.copy(PIV).multiplyScalar(-1); s1Pivot.add(s1);
  // 格柵翼：做成以下緣為軸的鉸鏈
  const fins = [];
  s1.updateMatrixWorld(true);
  ['fin-a', 'fin-b', 'fin-c', 'fin-d'].forEach(name => {
    const f = s1.getObjectByName(name); if (!f) return;
    const bb = new THREE.Box3().setFromObject(f); const c = bb.getCenter(new THREE.Vector3());
    const inv = new THREE.Matrix4().copy(s1.matrixWorld).invert(); c.applyMatrix4(inv);
    const r = new THREE.Vector3(c.x, 0, c.z).normalize();
    const hinge = new THREE.Vector3(r.x * 1.93, 43.49, r.z * 1.93);
    const piv = new THREE.Group(); piv.position.copy(hinge); f.parent.add(piv);
    f.position.sub(hinge); piv.add(f);
    fins.push({ piv, axis: new THREE.Vector3(-r.z, 0, r.x) });
  });
  const upper = assets.up; paint(upper); upper.position.y = UPPER_Y; rocket.add(upper);
  const fairA = upper.getObjectByName('fairing-a'), fairB = upper.getObjectByName('fairing-b');
  const fairA0 = fairA.position.clone(), fairB0 = fairB.position.clone();
  // 整流罩裡的 Starlink 衛星堆疊（用 Starlink 模型的本體）
  {
    const body = assets.sl.getObjectByName('body') || assets.sl;
    assets.sl.updateMatrixWorld(true);
    const meshes = []; body.traverse(o => o.isMesh && meshes.push(o));
    const layers = 40, mats = [];
    meshes.forEach(m => {
      const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
      g.computeBoundingBox(); const cc = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-cc.x, -cc.y, -cc.z);
      g.rotateX(Math.PI / 2);
      const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: m.material.color, metalness: 0.4, roughness: 0.45 }), layers * 2);
      const m4 = new THREE.Matrix4(); let k = 0;
      for (let i = 0; i < layers; i++) for (const z of [-0.68, 0.68]) { m4.makeTranslation(0, 14.3 + i * 0.23, z); im.setMatrixAt(k++, m4); }
      upper.add(im); mats.push(im);
    });
  }

  /* ---------- 尾焰 ---------- */
  function plume(len, r0, r1) {
    const g = new THREE.CylinderGeometry(r0, r1, len, 48, 48, true); g.translate(0, -len / 2, 0);
    const u = { uTime: U.uTime, uAmt: { value: 0 }, uVac: { value: 0 }, uLen: { value: len }, uCore: { value: new THREE.Color(1, 0.95, 0.85) }, uOuter: { value: new THREE.Color(1, 0.45, 0.12) } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `${NOISE}
        uniform float uTime, uAmt, uVac, uLen; uniform vec3 uCore, uOuter; varying vec2 vUv; varying vec3 vN, vV;
        void main(){
          float s = 1.0 - vUv.y;                                  // 0 = 噴嘴，1 = 尾端
          float face = pow(abs(dot(normalize(vN), vV)), 1.6);     // 中心較亮，邊緣淡
          float n = fbm(vec3(vUv.x*6.0, s*8.0 - uTime*14.0, uTime*2.0));
          float body = exp(-s*mix(3.2, 1.5, uVac)) * (0.55 + 0.7*n);
          float diamonds = (1.0-uVac) * smoothstep(0.55, 1.0, sin(s*uLen*0.55 - 0.6)) * exp(-s*5.0) * 1.4;
          vec3 c = mix(uCore, uOuter, smoothstep(0.0, 0.45, s));
          c = mix(c, vec3(0.45,0.55,1.0), uVac*smoothstep(0.2, 1.0, s));
          float a = (body + diamonds) * face * uAmt * mix(1.0, 0.35, uVac) * smoothstep(0.0, 0.03, s);
          gl_FragColor = vec4(c * a * 1.7, 1.0);
        }`
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
    return { mesh, u };
  }
  const fl1 = plume(60, 1.45, 4.5), fl1in = plume(18, 1.1, 2.0); fl1in.u.uOuter.value.set(1, 0.85, 0.5);
  fl1.mesh.position.y = 0.2; fl1in.mesh.position.y = 0.2; s1.add(fl1.mesh); s1.add(fl1in.mesh);
  const fl2 = plume(70, 1.3, 14), fl2in = plume(14, 1.2, 2.4);
  fl2.mesh.position.y = 0.05; fl2in.mesh.position.y = 0.05; upper.add(fl2.mesh); upper.add(fl2in.mesh);
  const flE = plume(30, 1.2, 3.2); flE.mesh.position.y = 0.2; s1.add(flE.mesh);        // 再入燃燒（三具引擎）
  const glow = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.5, 1.6), transparent: true, opacity: 0 }));
  glow.position.y = -0.8; s1.add(glow);

  /* ---------- 煙與水氣（可倒帶） ---------- */
  const PS = 63;                                          // 進度 1 單位 ≈ 63 秒
  const smokeU = { uP: { value: 0 }, uTime: U.uTime, uFlame: { value: 0 }, uY: { value: PAD }, uFade: { value: 1 }, ...fogU };
  const rs2 = mulberry(21);
  const yAt = pp => introState(pp).y;
  const NS = 1400;
  const smokeBirth = Array.from({ length: NS }, (_, i) => {
    const kind = i < 700 ? 0 : 1;                       // 0：導焰槽往兩側噴出的水氣；1：沿著飛行路徑留下的煙柱
    const b = kind === 0 ? 0.162 + rs2() * 0.11 : 0.215 + Math.pow(rs2(), 1.6) * 0.21;
    return [b, kind, kind === 1 ? yAt(b) : 0, rs2()];
  });
  const smoke = billboards({
    count: NS,
    attrs: [['aB', 4, i => smokeBirth[i]], ['aR', 4, () => [rs2(), rs2(), rs2(), rs2()]]],
    uniforms: smokeU,
    vertexBody: {
      main: `
      float age = (uP - aB.x) * ${PS}.0; seed = aB.w;
      if (age < 0.0) { size = 0.0; col = vec4(0.0); return; }
      vec3 dir;
      if (aB.y < 0.5) {
        float side = aR.x < 0.5 ? -1.0 : 1.0;
        dir = normalize(vec3(side * (0.6 + aR.y*0.4), 0.0, (aR.z - 0.5)*1.2));
        float dist = 55.0 * (1.0 - exp(-age/3.0)) * (0.6 + aR.w*0.8) + age*2.0;
        center = vec3(0.0, ${PAD}.0, 0.0) + dir*dist + vec3(0.0, 1.5 + age*(2.0 + aR.y*3.0) + dist*0.18, 0.0);
        size = 8.0 + dist*0.55 + age*1.6;
      } else {
        dir = normalize(vec3(aR.x-0.5, 0.0, aR.z-0.5));
        center = vec3(0.0, aB.z - 4.0, 0.0) + dir * (age*1.6 + 2.0) * (0.5 + aR.y) - vec3(0.0, age*0.4, 0.0);
        size = 9.0 + age*3.2;
      }
      center += vec3(sin(uTime*0.15 + aR.x*30.0), 0.0, cos(uTime*0.12 + aR.y*30.0)) * 1.5;
      float life = aB.y < 0.5 ? 70.0 : 55.0;
      float a = smoothstep(0.0, 0.8, age) * (1.0 - smoothstep(life*0.5, life, age)) * uFade;
      // 光照：尾焰（橘）＋城市霓虹
      vec3 fp = vec3(0.0, uY - 2.0, 0.0);
      float fd = length(center - fp);
      vec3 lit = vec3(1.0,0.5,0.18) * uFlame * 900.0/(fd*fd + 400.0)
               + mix(NA, NB, smoothstep(-80.0, 80.0, center.x)) * 0.07 + vec3(0.07,0.065,0.09) + vec3(0.12) * smoothstep(60.0, 0.0, center.y - ${PAD}.0) * (1.0 - smoothstep(0.0, 30.0, fd));
      float dist = length(cameraPosition - center);
      a *= smoothstep(size*0.4, size*1.6, dist);
      col = vec4(vec3(0.8,0.8,0.82) * min(lit, vec3(1.6)), a * 0.32);
      col.rgb = mix(uFogColor, col.rgb, exp(-dist*uFogDensity));`
    },
    fragmentBody: PUFF_FRAG,
  });
  fg.add(smoke);

  /* ---------- 雨 ---------- */
  const NR = 7000, rr = mulberry(3);
  const rainG = new THREE.BufferGeometry(); const rp = new Float32Array(NR * 6), rv = new Float32Array(NR * 2);
  for (let i = 0; i < NR; i++) { const x = rr(), y = rr(), z = rr(); rp.set([x, y, z, x, y, z], i * 6); rv.set([0, 1], i * 2); }
  rainG.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rainG.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array(Array.from({ length: NR * 2 }, (_, k) => k % 2)), 1));
  const rainU = { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uAmt: { value: 1 } };
  const rain = new THREE.LineSegments(rainG, new THREE.ShaderMaterial({
    uniforms: rainU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform vec3 uCam; attribute float aEnd; varying float vA; varying vec3 vC;
      void main(){ vec3 box = vec3(160.0, 110.0, 160.0);
        vec3 p = position*box + vec3(uTime*3.0, -uTime*(32.0 + position.x*10.0), 0.0);
        p = mod(p - uCam + box*0.5, box) - box*0.5 + uCam;
        p += vec3(0.08, -1.0, 0.0) * aEnd * 1.6;
        vec4 mv = modelViewMatrix*vec4(p,1.0); vA = smoothstep(80.0, 6.0, -mv.z);
        vC = mix(vec3(0.55,0.7,0.95), mix(vec3(1.0,0.3,0.7), vec3(0.3,0.9,1.0), position.z), 0.35);
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uAmt; varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * vA * uAmt * 0.32, 1.0); }`
  }));
  rain.frustumCulled = false; fg.add(rain);

  /* ---------- 雲層（約 1.6–2.3 公里） ---------- */
  const cloudU = { uTime: U.uTime, uFade: { value: 1 }, uY: { value: 0 } };
  const deck = (y, top) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000, 1, 1), new THREE.ShaderMaterial({
      uniforms: { ...cloudU, uTop: { value: top } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${NOISE}
        uniform float uTime, uFade, uTop; varying vec3 vW;
        void main(){
          vec2 cp = vW.xz*0.00028 + vec2(uTime*0.004, 0.0);
          float c = fbm(vec3(cp, uTop*3.0)), c2 = fbm(vec3(cp*5.0, 2.0));
          float a = smoothstep(0.35, 0.7, c + (c2-0.5)*0.25);
          vec3 below = mix(NA, NB, smoothstep(0.3, 0.7, fbm(vec3(cp*0.4, 5.0)))) * (0.10 + 0.35*c2);
          vec3 above = vec3(0.10,0.10,0.16)*(0.5+0.7*c2) + mix(NA,NB,0.5)*0.05;
          vec3 col = mix(below, above, uTop);
          float dist = length(cameraPosition.xz - vW.xz);
          a *= uFade * exp(-dist*0.00006) * mix(0.85, 0.95, uTop);
          gl_FragColor = vec4(col, a);
        }`
    }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.frustumCulled = false; return m;
  };
  const deckLo = deck(1650, 0), deckHi = deck(2300, 1); fg.add(deckLo); fg.add(deckHi);
  // 雲層中間的雲團（穿雲用）
  const rc = mulberry(11), NC = 260;
  const clouds = billboards({
    count: NC,
    attrs: [['aP', 4, () => { const a = rc() * 6.283, r = Math.pow(rc(), 0.6) * 2200; return [Math.cos(a) * r, 1650 + rc() * 650, Math.sin(a) * r, 160 + rc() * 380]; }], ['aS', 1, () => rc()]],
    uniforms: { uFade: cloudU.uFade, uTime: U.uTime },
    vertexBody: { main: `seed = aS; center = aP.xyz + vec3(uTime*1.5, 0.0, 0.0); size = aP.w;
      float t = (aP.y - 1650.0)/650.0;
      vec3 c = mix(mix(NA, NB, aS)*0.25, vec3(0.16,0.15,0.22), t);
      float dc = length(cameraPosition - center);
      col = vec4(c, 0.55 * uFade * smoothstep(size*0.15, size*0.9, dc));` },
    fragmentBody: PUFF_FRAG,
  });
  fg.add(clouds);

  /* ---------- 分離噴氣、翻身噴口 ---------- */
  const puffU = { uA: { value: 0 }, uT: { value: 0 }, uRcs: { value: 0 }, uTime: U.uTime, uO: { value: new THREE.Vector3() }, uRcsP: { value: new THREE.Vector3() }, uRcsD: { value: new THREE.Vector3() } };
  const pr = mulberry(5);
  const puffs = billboards({
    count: 90,
    attrs: [['aR', 4, () => [pr(), pr(), pr(), pr()]], ['aI', 1, i => i]],
    uniforms: puffU,
    vertexBody: { main: `seed = aR.w;
      if (aI < 48.0) {     // 級間推桿：一圈往外散的白氣
        float ang = aR.x*6.2831; float R = 1.9 + uT*(8.0 + aR.y*8.0);
        center = uO + vec3(cos(ang)*R, -uT*(3.0+aR.z*4.0), sin(ang)*R);
        size = 1.2 + uT*(5.0 + aR.z*4.0); col = vec4(vec3(0.85,0.9,1.0)*1.2, uA*(1.0-uT*0.6)*0.6);
      } else {             // 冷氣噴口：一小束往外
        float k = fract(aR.x + uTime*2.5);
        center = uRcsP + uRcsD*(0.5 + k*7.0) + (aR.yzw-0.5)*k*1.5;
        size = 0.5 + k*2.4; col = vec4(vec3(0.9,0.95,1.0)*1.4, uRcs*(1.0-k)*0.7);
      }` },
    fragmentBody: PUFF_FRAG,
  });
  fg.add(puffs);

  /* ---------- 每格更新 ---------- */
  const tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  let lastSize = [0, 0];
  function update(p, t, s, shakeJ) {
    U.uTime.value = t;
    const Y = s.y;
    rocket.position.y = Y;
    // 一級：位移、翻身、格柵翼
    s1Pivot.position.copy(PIV).add(s.o1);
    s1Pivot.quaternion.setFromAxisAngle(FLIPAX, s.flip);
    fins.forEach(f => f.piv.quaternion.setFromAxisAngle(f.axis, -Math.PI / 2 * s.fins));
    // 整流罩
    const fk = s.fair, open = sstep(0, 0.3, fk);      // 兩半整流罩：先像花瓣打開，再往兩側、往後飄走
    fairA.position.copy(fairA0).add(tmp.set(open * 2.5 + fk * 22, -fk * fk * 18, fk * 3)); fairA.rotation.z = -(open * 0.45 + fk * 0.5);
    fairB.position.copy(fairB0).add(tmp.set(-open * 2.5 - fk * 22, -fk * fk * 18, -fk * 3)); fairB.rotation.z = open * 0.45 + fk * 0.5;
    fairA.visible = fairB.visible = fk < 0.999;
    // 尾焰
    const fl = s.flame;
    fl1.u.uAmt.value = fl; fl1in.u.uAmt.value = fl * (1 - s.vac * 0.6);
    fl1.u.uVac.value = s.vac; fl1in.u.uVac.value = s.vac;
    fl1.mesh.scale.set(1 + s.vac * 3.5, 1 + s.vac * 0.8, 1 + s.vac * 3.5);
    fl1.mesh.visible = fl > 0.001; fl1in.mesh.visible = fl > 0.001;
    glow.material.opacity = fl * 0.85 * (1 - s.vac * 0.7);
    fl2.u.uAmt.value = s.flame2 * 0.28; fl2in.u.uAmt.value = s.flame2 * 0.7; fl2.u.uVac.value = 1; fl2in.u.uVac.value = 0.6;
    fl2.mesh.visible = fl2in.mesh.visible = s.flame2 > 0.001;
    flE.u.uAmt.value = s.entry; flE.u.uVac.value = 0.5; flE.mesh.visible = s.entry > 0.001;
    flameL.position.set(0, Y - 4, 0); flameL.intensity = fl * 9000 * (1 - s.vac * 0.8);
    flameL2.position.set(0, Y + UPPER_Y - 4, 0); flameL2.intensity = s.flame2 * 1800;
    const gu = ground.material.uniforms; gu.uFlame.value = fl; gu.uTime.value = t;
    // 煙、雨、雲
    smokeU.uP.value = p; smokeU.uFlame.value = fl * (1 - sstep(300, 2000, Y)); smokeU.uY.value = Y; smokeU.uFade.value = 1 - sstep(2500, 6000, Y);
    smoke.visible = p > 0.16 && Y < 8000;
    rainU.uAmt.value = s.rain; rain.visible = s.rain > 0.01;
    cloudU.uFade.value = 1 - sstep(4000, 9000, Y);
    deckLo.visible = deckHi.visible = clouds.visible = Y < 10000;
    city.visible = padG.visible = ground.visible = Y < 1500;
    // 霧：越高越淡
    const fd = 0.0011 * (1 - sstep(200, 2600, Y)) + 0.00002;
    fg.fog.density = fd; fogU.uFogDensity.value = fd; gu.uFogDensity.value = fd;
    // 噴氣
    puffU.uA.value = s.puffA; puffU.uT.value = s.puffT; puffU.uRcs.value = s.rcs;
    puffU.uO.value.set(0, Y + 45 + s.o1.y * 0.5, 0);
    s1Pivot.updateMatrixWorld(true);
    puffU.uRcsP.value.set(0, 43, 0).applyMatrix4(s1.matrixWorld);
    q.setFromRotationMatrix(s1.matrixWorld); puffU.uRcsD.value.set(-0.84, 0, -0.53).applyQuaternion(q);
    puffs.visible = s.puffA > 0.001 || s.rcs > 0.001;
    // 燈光：地面霓虹 → 太空陽光
    const space = sstep(3, 25, s.alt);
    hemi.intensity = 0.7 * (1 - space) + 0.08;
    rimP.intensity = 0.8 * (1 - space * 0.85); rimC.intensity = 1.0 * (1 - space * 0.6);
    rimP.position.set(-1, 0.35, 0.6).add(rocket.position); rimP.target.position.copy(rocket.position);
    rimC.position.set(1, 0.25, 0.5).add(rocket.position); rimC.target.position.copy(rocket.position);
    sun.intensity = 3.2 * space; sun.position.copy(SUN).multiplyScalar(100).add(rocket.position); sun.target.position.copy(rocket.position);
    floods.forEach(l => { l.intensity = 420 * (1 - sstep(200, 600, Y)); });
    fg.environmentIntensity = 0.55 - space * 0.4;
    // 鏡頭
    fgCam.position.set(s.ro[0] + shakeJ[0], s.ro[1] + shakeJ[1], s.ro[2]);
    fgCam.lookAt(s.ta[0] + shakeJ[2], s.ta[1], s.ta[2]);
    bgCam.quaternion.copy(fgCam.quaternion);
    bgCam.position.set(fgCam.position.x / 1000, RE + s.alt + (fgCam.position.y - Y) / 1000, fgCam.position.z / 1000);
    bgCam.near = Math.max(0.002, s.alt * 0.2); bgCam.updateProjectionMatrix();
    sky.position.copy(bgCam.position);
    skyU.uAlt.value = s.alt; earthU.uCam.value.copy(bgCam.position);
    rainU.uCam.value.copy(fgCam.position);
    ground.visible = ground.visible && fgCam.position.y > 0.5;
  }
  function resize(w, h) {
    fgCam.aspect = bgCam.aspect = w / h; fgCam.updateProjectionMatrix(); bgCam.updateProjectionMatrix();
    const rt = ground.getRenderTarget(); rt.setSize(Math.round(w * rs), Math.round(h * rs));
  }
  return { fg, bg, fgCam, bgCam, update, resize, rocketPos: () => rocket.position };
}

export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
