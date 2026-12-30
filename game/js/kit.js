// The drawing kit: a handful of simple shapes, drawn many times each, with two flat tones and an ink line around them, like a 1930s cartoon cel.
// Everything that moves is put down again every frame: kit.begin(), put(...), hose(...), kit.end(). One draw call per shape and one for its ink.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;
export const INK = '#1d1512';
const cache = new Map(); export const rgb = (c) => { let v = cache.get(c); if (!v) { const k = new THREE.Color(c); v = [k.r, k.g, k.b]; cache.set(c, v); } return v; };
export const shared = { uPx: { value: new THREE.Vector2(1280, 720) }, uLine: { value: 2.1 }, uSun: { value: new THREE.Vector3(-0.45, 0.78, 0.44).normalize() }, uShade: { value: new THREE.Color('#8a6a86') }, uBoil: { value: 0 }, uGloom: { value: 0 }, uGlow: { value: new THREE.Vector3(0, 0, 0) } };
const GRAIN = `
uniform vec2 uPx; uniform float uGloom; uniform float uBoil;
float hash(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p+34.345); return fract(p.x*p.y); }
vec3 film(vec3 c){ vec2 q = gl_FragCoord.xy/uPx; float v = length((q-vec2(.5,.47))*vec2(1.0,.92)); c *= 1.0 - smoothstep(.42,.80,v)*.62; float g = hash(floor(gl_FragCoord.xy*.75)+uBoil*7.0); c += (g-.5)*.035; c = mix(c, c*vec3(.42,.44,.62), uGloom); return c; }
`;
const LIGHT = `uniform vec3 uSun; uniform vec3 uShade; vec3 tone(vec3 c, vec3 n){ float l = dot(normalize(n), uSun); float t = smoothstep(.02,.09,l); float hi = smoothstep(.90,.93,l)*.10; return mix(c*uShade*1.18, c, t) + hi; }`;

// Normals averaged over corners that share a place: the ink hull must not tear at hard edges.
function soften(g) {
  const p = g.attributes.position; const n = g.attributes.normal; const m = new Map(); const key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); const v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); }
  const s = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = m.get(key(i)); const l = Math.hypot(...v) || 1; s[i * 3] = v[0] / l; s[i * 3 + 1] = v[1] / l; s[i * 3 + 2] = v[2] / l; } g.setAttribute('soft', new THREE.BufferAttribute(s, 3)); return g;
}
const lathe = (pts, seg = 28) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.computeVertexNormals(); return g; };
function roundBox(r = 0.12) { const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4); const p = g.attributes.position; const n = g.attributes.normal; const v = new THREE.Vector3(); const c = new THREE.Vector3(); const h = 0.5 - r; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.set(Math.sign(v.x) * Math.min(0.5, Math.abs(v.x) > 0.3 ? 0.5 : Math.abs(v.x) * 1.52), Math.sign(v.y) * Math.min(0.5, Math.abs(v.y) > 0.3 ? 0.5 : Math.abs(v.y) * 1.52), Math.sign(v.z) * Math.min(0.5, Math.abs(v.z) > 0.3 ? 0.5 : Math.abs(v.z) * 1.52)); c.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z))); v.sub(c); const l = v.length(); if (l > 1e-6) v.multiplyScalar(1 / l); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); n.setXYZ(i, v.x, v.y, v.z); } return g; }
function pie() { const s = new THREE.Shape(); s.moveTo(0, 0); for (let i = 0; i <= 26; i++) { const a = 0.95 + (i / 26) * (Math.PI * 2 - 0.62); s.lineTo(Math.cos(a), Math.sin(a)); } s.lineTo(0, 0); const g = new THREE.ShapeGeometry(s); return g; } // an eye with a slice cut out, like a pie
const SHAPES = {
  ball: () => new THREE.SphereGeometry(1, 20, 14), dome: () => { const g = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2); return g; },
  can: () => new THREE.CylinderGeometry(1, 1, 1, 24), cone: () => new THREE.CylinderGeometry(0.02, 1, 1, 20), cup: () => new THREE.CylinderGeometry(1, 0.7, 1, 20), box: () => new THREE.BoxGeometry(1, 1, 1), soft: () => roundBox(0.16),
  ring: () => new THREE.TorusGeometry(1, 0.13, 8, 28), pie, disc: () => new THREE.CircleGeometry(1, 24),
  plate: () => lathe([[0, 0], [0.5, 0], [0.56, 0.12], [0.98, 0.72], [1, 0.95], [0.93, 0.95], [0.6, 0.38], [0, 0.36]]), rim: () => lathe([[0.76, 0.66], [0.8, 0.72], [0.955, 0.985], [0.955, 1.02], [0.93, 1.02], [0.74, 0.7]]),
  jelly: () => { const pts = [[0, 0], [0.98, 0], [1, 0.12], [0.9, 0.55], [0.72, 0.85], [0.5, 0.98], [0, 1]]; const g = lathe(pts, 40); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const q = 1 + 0.1 * Math.cos(a * 8) * (1 - p.getY(i) * 0.5); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } g.computeVertexNormals(); return g; },
  shard: () => { const g = new THREE.ConeGeometry(1, 0.25, 3); return g; }, bell: () => lathe([[0, 0.02], [0.9, 0], [1, 0], [0.62, 0.35], [0.55, 0.7], [0.35, 0.96], [0, 1]]), hoop: () => new THREE.TorusGeometry(1, 0.045, 6, 40),
};
const VERT = `attribute vec3 tint; varying vec3 vC; varying vec3 vN; void main(){ mat3 m = mat3(instanceMatrix); vec3 s = vec3(dot(m[0],m[0]), dot(m[1],m[1]), dot(m[2],m[2])); vN = m*(normal/s); vC = tint; gl_Position = projectionMatrix*viewMatrix*(instanceMatrix*vec4(position,1.0)); }`;
const FRAG = `${GRAIN}${LIGHT} varying vec3 vC; varying vec3 vN; void main(){ gl_FragColor = vec4(film(tone(vC, vN)), 1.0); }`;
const FLAT = `${GRAIN} varying vec3 vC; varying vec3 vN; void main(){ gl_FragColor = vec4(film(vC), 1.0); }`;
const INKV = `attribute vec3 soft; attribute vec3 tint; attribute float line; uniform vec2 uPx; uniform float uLine; uniform float uBoil; varying vec3 vC; void main(){ mat3 m = mat3(instanceMatrix); vec3 s = vec3(dot(m[0],m[0]), dot(m[1],m[1]), dot(m[2],m[2])); vec3 n = normalize(m*(soft/s)); vec4 p = projectionMatrix*viewMatrix*(instanceMatrix*vec4(position,1.0)); vec4 q = projectionMatrix*viewMatrix*vec4(n,0.0); vec2 d = q.xy*uPx; float l = length(d); d = l > 0.0001 ? d/l : vec2(0.0); float w = uLine*line*(1.0+.22*sin(position.x*5.0+position.y*7.0+uBoil*2.4)); p.xy += d*w*2.0/uPx*p.w; p.z += .0006*p.w; if (line < .01) p = vec4(2.0,2.0,2.0,1.0); vC = vec3(.112,.082,.07); gl_Position = p; }`;
const INKF = `${GRAIN} varying vec3 vC; void main(){ gl_FragColor = vec4(film(vC), 1.0); }`;
const HOSEV = `attribute vec3 p0; attribute vec3 p1; attribute vec3 p2; attribute vec4 look; attribute float rad2; varying vec3 vC; varying vec3 vN;
#ifdef INKED
uniform float uLine; uniform vec2 uPx;
#endif
void main(){ float t = position.y; vec3 a = mix(p0,p1,t); vec3 b = mix(p1,p2,t); vec3 c = mix(a,b,t); vec3 d = normalize(b-a+vec3(1e-5)); vec3 u = normalize(cross(d, abs(d.y) > .9 ? vec3(1.0,0.0,0.0) : vec3(0.0,1.0,0.0))); vec3 w = cross(u,d); float r = mix(look.w, rad2, t); vec3 n = u*position.x + w*position.z;
#ifdef INKED
 vec4 mid = projectionMatrix*viewMatrix*vec4(c,1.0); r += uLine*2.0/uPx.y*mid.w/projectionMatrix[1][1]*1.0; vC = vec3(.112,.082,.07);
#else
 vC = look.xyz;
#endif
 vN = n; gl_Position = projectionMatrix*viewMatrix*vec4(c+n*r,1.0);
#ifdef INKED
 gl_Position.z += .0006*gl_Position.w;
#endif
}`;

const M = new THREE.Matrix4(); const L = new THREE.Matrix4(); const Q = new THREE.Quaternion(); const E = new THREE.Euler(); const P = new THREE.Vector3(); const S = new THREE.Vector3(); const V = new THREE.Vector3(); export const ID = new THREE.Matrix4();
const geo = {}; const shape = (k) => geo[k] || (geo[k] = soften(SHAPES[k]()));
const mats = {}; const mat = (k, o) => mats[k] || (mats[k] = new THREE.ShaderMaterial({ uniforms: shared, ...o }));

class Batch {
  constructor(name, max, group, flat) {
    const base = shape(name); this.max = max; this.n = 0; const g = base.clone(); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.line = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('tint', this.tint); g.setAttribute('line', this.line);
    const two = flat || name === 'disc' || name === 'pie'; this.mesh = new THREE.InstancedMesh(g, mat(two ? 'flat' : 'cel', { vertexShader: VERT, fragmentShader: two ? FLAT : FRAG, side: two || name === 'plate' ? THREE.DoubleSide : THREE.FrontSide }), max); this.mesh.frustumCulled = false; group.add(this.mesh); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (!two) { this.ink = new THREE.InstancedMesh(g, mat('ink', { vertexShader: INKV, fragmentShader: INKF, side: THREE.BackSide }), 1); this.ink.instanceMatrix = this.mesh.instanceMatrix; this.ink.frustumCulled = false; group.add(this.ink); }
  }
  add(m, c, line) { const i = this.n; if (i >= this.max) return; this.n++; m.toArray(this.mesh.instanceMatrix.array, i * 16); const t = this.tint.array; t[i * 3] = c[0]; t[i * 3 + 1] = c[1]; t[i * 3 + 2] = c[2]; this.line.array[i] = line; }
  flush() { this.mesh.count = this.n; if (this.ink) this.ink.count = this.n; const f = (a, k) => { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; }; if (this.n) { f(this.mesh.instanceMatrix, 16); f(this.tint, 3); f(this.line, 1); } this.mesh.visible = this.n > 0; if (this.ink) this.ink.visible = this.n > 0; }
}
export class Kit {
  constructor(scale = 1) { this.group = new THREE.Group(); this.b = {}; this.scale = scale; this.maxHose = Math.round(260 * scale); const g = new THREE.InstancedBufferGeometry(); const t = new THREE.CylinderGeometry(1, 1, 1, 9, 10, true); t.translate(0, 0.5, 0); g.index = t.index; g.setAttribute('position', t.attributes.position); this.hp = [0, 1, 2].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.maxHose * 3), 3); g.setAttribute(`p${i}`, a); return a; }); this.hl = new THREE.InstancedBufferAttribute(new Float32Array(this.maxHose * 4), 4); this.hr = new THREE.InstancedBufferAttribute(new Float32Array(this.maxHose), 1); g.setAttribute('look', this.hl); g.setAttribute('rad2', this.hr); this.hg = g; this.hn = 0;
    const a = new THREE.Mesh(g, mat('hose', { vertexShader: HOSEV, fragmentShader: FRAG, side: THREE.DoubleSide })); const b = new THREE.Mesh(g, mat('hoseInk', { vertexShader: HOSEV, fragmentShader: INKF, side: THREE.BackSide, defines: { INKED: 1 } })); a.frustumCulled = b.frustumCulled = false; this.group.add(a, b); }
  begin() { for (const k in this.b) this.b[k].n = 0; this.hn = 0; }
  batch(k) { return this.b[k] || (this.b[k] = new Batch(k, Math.round(({ ball: 900, plate: 260, rim: 260, box: 400, can: 400, soft: 260, shard: 200, pie: 160, cone: 160 }[k] || 120) * this.scale), this.group)); }
  // One shape inside a parent frame. sx, sy, sz are half sizes for round things and full sizes for boxes; angles in radians.
  put(k, parent, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, line = 1) { E.set(rx, ry, rz); L.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(sx, sy, sz)); M.multiplyMatrices(parent, L); this.batch(k).add(M, rgb(color), line); }
  // A rubber hose from a to c, pulled towards b.
  hose(parent, a, b, c, r, color, r2 = r) { const i = this.hn; if (i >= this.maxHose) return; this.hn++; [a, b, c].forEach((p, k) => { V.set(p[0], p[1], p[2]).applyMatrix4(parent).toArray(this.hp[k].array, i * 3); }); const v = rgb(color); const l = this.hl.array; l[i * 4] = v[0]; l[i * 4 + 1] = v[1]; l[i * 4 + 2] = v[2]; l[i * 4 + 3] = r; this.hr.array[i] = r2; }
  end() { for (const k in this.b) this.b[k].flush(); this.hg.instanceCount = this.hn; for (const a of [...this.hp, this.hl, this.hr]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.hn * a.itemSize); a.needsUpdate = true; } }
}
// A frame to stand things in: place, turn, lean, size.
export const frame = (out, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { E.set(rx, ry, rz, 'YXZ'); out.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(s, s, s)); E.order = 'XYZ'; return out; };
export const inside = (out, parent, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { E.set(rx, ry, rz); L.compose(P.set(x, y, z), Q.setFromEuler(E), typeof s === 'number' ? S.set(s, s, s) : S.set(...s)); return out.multiplyMatrices(parent, L); };
// Flat things painted once: floor and walls.
export const painted = (tex, lit = 1) => new THREE.ShaderMaterial({ uniforms: { ...shared, map: { value: tex }, lit: { value: lit } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: `${GRAIN} uniform sampler2D map; uniform float lit; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (c.a < .5) discard; gl_FragColor = vec4(film(c.rgb*lit), 1.0); }` });
// Soft-edged cartoon shadows, all in one call.
export class Shadows {
  constructor(max = 160) { const g = new THREE.CircleGeometry(1, 22); g.rotateX(-Math.PI / 2); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('ink', this.a); this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 ink; varying vec4 vI; void main(){ vI = ink; gl_Position = projectionMatrix*viewMatrix*(instanceMatrix*vec4(position,1.0)); }', fragmentShader: 'varying vec4 vI; void main(){ gl_FragColor = vI; }' }), max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.max = max; this.n = 0; }
  begin() { this.n = 0; }
  add(x, z, rx, rz = rx, a = 0.3, y = 0.012, c = null) { const i = this.n; if (i >= this.max) return; this.n++; M.makeScale(rx, 1, rz).setPosition(x, y + i * 0.0004, z).toArray(this.mesh.instanceMatrix.array, i * 16); const v = c ? rgb(c) : [0.13, 0.07, 0.1]; this.a.array.set([v[0], v[1], v[2], a], i * 4); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; }
}
