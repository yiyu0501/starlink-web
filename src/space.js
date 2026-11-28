import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { PL, ORB, TILT, MOONS } from './content.js';

/* =====================================================================
   太陽系：每顆星球是報告的一段
   ===================================================================== */
const RN = new THREE.Vector3(0.25, 1.0, 0.15).normalize();      // 土星環的法線

export function planetPos(i, t, out = new THREE.Vector3()) {
  const [, , r, a0, , w] = PL[i];
  if (i === 4) { planetPos(3, t, out); const a = a0 + w * t; return out.add(new THREE.Vector3(Math.cos(a) * r, 0.5 * Math.sin(a * 0.5), Math.sin(a) * r)); }
  const a = a0 + w * t; return out.set(Math.cos(a) * r, 0, Math.sin(a) * r);
}
export function moonPos(m, t, out = new THREE.Vector3()) {
  const [pi, , , , k, , w] = m, c = planetPos(pi, t), R = PL[pi][4] * k, a = MOONS.indexOf(m) * 1.7 + w * t * 0.6;
  if (pi === 7) {
    const u0 = new THREE.Vector3(1, 0, 0), vv = new THREE.Vector3().crossVectors(RN, u0), uu = new THREE.Vector3().crossVectors(vv, RN);
    return out.copy(c).addScaledVector(uu, Math.cos(a) * R).addScaledVector(vv, Math.sin(a) * R);
  }
  return out.set(c.x + Math.cos(a) * R, c.y + Math.sin(a * 1.3) * R * 0.08, c.z + Math.sin(a) * R);
}

export function createSpace(assets) {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(44, 1, 0.02, 3000);
  const T = assets.tex;
  scene.add(new THREE.AmbientLight(0xffffff, 0.025));
  const sunL = new THREE.PointLight(0xfff4e8, 3.2, 0, 0); scene.add(sunL);

  // 銀河背景
  const milky = new THREE.Mesh(new THREE.SphereGeometry(1500, 64, 32), new THREE.MeshBasicMaterial({ map: T.milky, side: THREE.BackSide, color: new THREE.Color(0.75, 0.75, 0.8), depthWrite: false, fog: false }));
  milky.rotation.set(0.2, 0, 0.1); scene.add(milky);
  {
    const N = 2500, pos = new Float32Array(N * 3), sz = new Float32Array(N);
    for (let i = 0; i < N; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(1400); pos.set(v.toArray(), i * 3); sz[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS; uniform float uTime; varying float vB; void main(){ vB = (0.3 + aS*1.2) * (0.75 + 0.25*sin(uTime*2.0 + aS*40.0)); gl_PointSize = 1.0 + aS*1.8; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying float vB; void main(){ float r = length(gl_PointCoord-0.5); gl_FragColor = vec4(vec3(1.0)*vB*smoothstep(0.5,0.0,r), 1.0); }`
    })));
  }

  // 軌道線
  ORB.forEach((r, i) => {
    const pts = []; for (let k = 0; k <= 256; k++) { const a = k / 256 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
    const c = new THREE.Color(0.99, 0.93, 0.04).lerp(new THREE.Color(0, 0.94, 1), i / 7).multiplyScalar(0.22);
    scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  });

  // 太陽
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(PL[0][4], 96, 64), new THREE.MeshBasicMaterial({ map: T.sun, color: new THREE.Color(1.9, 1.55, 1.2) }));
  scene.add(sunMesh);
  const corona = new THREE.Mesh(new THREE.SphereGeometry(PL[0][4] * 1.9, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: `varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN, vV; void main(){ float f = pow(max(dot(-vN, vV), 0.0), 6.0); gl_FragColor = vec4(vec3(1.0,0.6,0.25)*f*0.55, 1.0); }`
  }));
  scene.add(corona);

  // 星球
  const MAP = { 1: T.mercury, 2: T.venus, 4: T.moon, 5: T.mars, 6: T.jupiter, 7: T.saturn, 8: T.uranus, 9: T.neptune };
  const planets = [sunMesh];
  const holders = [null];
  for (let i = 1; i < PL.length; i++) {
    const holder = new THREE.Group(); scene.add(holder);
    const tilt = new THREE.Group(); tilt.rotation.x = -TILT[i]; holder.add(tilt);
    let mat;
    if (i === 3) mat = earthMaterial(T);
    else mat = new THREE.MeshStandardMaterial({ map: MAP[i], roughness: 1, metalness: 0 });
    const m = new THREE.Mesh(new THREE.SphereGeometry(PL[i][4], 96, 64), mat); tilt.add(m);
    if (i === 2 || i === 5 || i === 8 || i === 9) {      // 有大氣的星球加一圈光暈
      const col = { 2: [1, 0.85, 0.55], 5: [1, 0.6, 0.4], 8: [0.5, 0.8, 1], 9: [0.5, 0.7, 1] }[i];
      tilt.add(atmo(PL[i][4] * 1.04, new THREE.Color(...col), i === 2 ? 0.7 : 0.35));
    }
    if (i === 3) tilt.add(atmo(PL[i][4] * 1.05, new THREE.Color(0.3, 0.6, 1.0), 1.1));
    planets.push(m); holders.push({ holder, tilt, mesh: m });
  }
  // 土星環
  const ringU = { tRing: { value: T.ring }, uSat: { value: new THREE.Vector3() }, uR: { value: PL[7][4] } };
  const rg = new THREE.RingGeometry(PL[7][4] * 1.25, PL[7][4] * 2.35, 160, 1);
  const ring = new THREE.Mesh(rg, new THREE.ShaderMaterial({
    uniforms: ringU, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: `varying vec3 vW, vL; void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D tRing; uniform vec3 uSat; uniform float uR; varying vec3 vW, vL;
      void main(){ float rr = length(vL.xy)/uR; vec4 c = texture2D(tRing, vec2((rr-1.25)/1.1, 0.5));
        vec3 Ls = normalize(-uSat), tos = vW - uSat; float al = dot(tos, Ls); float sr = length(tos - al*Ls);
        float sh = (al < 0.0 && sr < uR) ? 0.12 : 1.0;
        gl_FragColor = vec4(pow(c.rgb, vec3(2.2))*1.5*sh, c.a*0.92); }`
  }));
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), RN);
  scene.add(ring);

  // 衛星（各星球的真實衛星，縮小過）
  const moons = MOONS.map(m => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(m[5], 32, 24), new THREE.MeshStandardMaterial({ map: T.moon, color: new THREE.Color(...m[7]), roughness: 1 }));
    scene.add(mesh); return mesh;
  });

  const tmp = new THREE.Vector3();
  function update(t) {
    PL.forEach((pl, i) => {
      planetPos(i, t, tmp);
      if (i === 0) { sunMesh.rotation.y = t * pl[6]; return; }
      const h = holders[i]; h.holder.position.copy(tmp);
      h.mesh.rotation.y = i === 4 ? (PL[4][3] + PL[4][5] * t) + Math.PI : t * pl[6];
      if (i === 3) h.mesh.material.uniforms.uTime.value = t;
    });
    ringU.uSat.value.copy(holders[7].holder.position); ring.position.copy(holders[7].holder.position);
    MOONS.forEach((m, j) => moonPos(m, t, moons[j].position));
  }
  return { scene, cam, update, planets, holders, earthMesh: holders[3].mesh };
}

function atmo(r, color, k) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.ShaderMaterial({
    uniforms: { uC: { value: color }, uK: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: `varying vec3 vN, vV, vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uC; uniform float uK; varying vec3 vN, vV, vW;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); float lit = smoothstep(-0.3, 0.5, dot(-vN, normalize(vW)));
        gl_FragColor = vec4(uC * f * uK * (0.15 + lit), 1.0); }`
  }));
}

function earthMaterial(T) {
  return new THREE.ShaderMaterial({
    uniforms: { tDay: { value: T.day }, tNight: { value: T.night }, tCloud: { value: T.clouds }, tWater: { value: T.water }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${NOISE}
      uniform sampler2D tDay, tNight, tCloud, tWater; uniform float uTime; varying vec2 vUv; varying vec3 vN, vW;
      void main(){
        vec3 n = normalize(vN), L = normalize(-vW), V = normalize(cameraPosition - vW);
        float d = dot(n, L), lit = max(d, 0.0);
        vec3 alb = pow(texture2D(tDay, vUv).rgb, vec3(2.2));
        vec3 c = alb * (lit*1.7 + 0.004);
        float water = texture2D(tWater, vUv).r;
        float cl = texture2D(tCloud, vec2(fract(vUv.x + uTime*0.002), vUv.y)).r;
        c = mix(c, vec3(1.0)*(lit*1.6 + 0.003), smoothstep(0.2, 0.85, cl)*0.7);
        vec3 H = normalize(L + V);
        c += water*(1.0-cl)*(pow(max(dot(n,H),0.0),180.0)*2.5 + pow(max(dot(n,H),0.0),20.0)*0.06)*smoothstep(-0.08, 0.25, d);
        vec3 night = pow(texture2D(tNight, vUv).rgb, vec3(2.2));
        c += night*vec3(1.0,0.8,0.55)*1.8*(1.0-cl*0.8)*(1.0 - smoothstep(-0.18, 0.06, d));
        c += alb*vec3(1.0,0.45,0.2)*exp(-pow(d*7.0, 2.0))*0.25;
        float fr = pow(1.0 - max(dot(n, V), 0.0), 3.5);
        c += vec3(0.3,0.6,1.0)*fr*smoothstep(-0.25, 0.5, d)*1.5 + vec3(1.0,0.5,0.25)*fr*exp(-pow(d*5.0,2.0))*0.6;
        gl_FragColor = vec4(c, 1.0);
      }`
  });
}
