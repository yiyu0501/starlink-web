import * as THREE from 'three';
import { NOISE } from './glsl.js';

/* 面向鏡頭的粒子（煙、雲、噴氣）。位置全部在 GPU 用「時間函數」算，所以往回捲也會倒帶 */
export function billboards({ count, attrs, vertexBody, fragmentBody, uniforms, blending = THREE.NormalBlending, depthWrite = false }) {
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  g.instanceCount = count;
  for (const [name, size, fill] of attrs) {
    const a = new Float32Array(count * size);
    for (let i = 0; i < count; i++) { const v = fill(i); for (let k = 0; k < size; k++) a[i * size + k] = size === 1 ? v : v[k]; }
    g.setAttribute(name, new THREE.InstancedBufferAttribute(a, size));
  }
  const decl = attrs.map(([n, s]) => `attribute ${s === 1 ? 'float' : 'vec' + s} ${n};`).join('\n');
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite, blending,
    vertexShader: `${NOISE}\n${decl}\nvarying vec2 vUv; varying vec4 vCol; varying float vSeed;\n` + `
${vertexBody.head || ''}
void particle(out vec3 center, out float size, out vec4 col, out float seed){
  center = vec3(0.0); size = 0.0; col = vec4(0.0); seed = 0.0;
  ${vertexBody.main}
}
void main(){
  vec3 center; float size; vec4 col; float seed;
  particle(center, size, col, seed);
  vCol = col; vSeed = seed; vUv = position.xy + 0.5;
  if (size <= 0.0 || col.a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 mv = viewMatrix * vec4(center, 1.0);
  float rot = seed * 6.2831;
  vec2 c = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * position.xy;
  mv.xy += c * size;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `${NOISE}\nvarying vec2 vUv; varying vec4 vCol; varying float vSeed;\n${fragmentBody.head || ''}\nvoid main(){ ${fragmentBody.main} }`,
  });
  // uniform 宣告
  const ud = Object.entries(uniforms).map(([k, u]) => {
    const v = u.value; const t = typeof v === 'number' ? 'float' : v.isVector2 ? 'vec2' : v.isVector3 ? 'vec3' : v.isColor ? 'vec3' : v.isTexture ? 'sampler2D' : 'float';
    return `uniform ${t} ${k};`;
  }).join('\n');
  m.vertexShader = m.vertexShader.replace('varying vec2 vUv;', ud + '\nvarying vec2 vUv;');
  m.fragmentShader = m.fragmentShader.replace('varying vec2 vUv;', ud + '\nvarying vec2 vUv;');
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  return mesh;
}

// 柔軟的雲狀圓點
export const PUFF_FRAG = {
  main: `
  vec2 q = vUv - 0.5; float r = length(q) * 2.0;
  float n = fbm(vec3(vUv * 3.2, vSeed * 17.0));
  float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9);
  if (a * vCol.a < 0.003) discard;
  gl_FragColor = vec4(vCol.rgb * (0.75 + 0.5 * n), a * vCol.a);`
};
