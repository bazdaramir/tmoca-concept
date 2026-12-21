import * as THREE from 'three';
import { ART } from './art.js';

/* ---------- هندسه‌ی مارپیچ ---------- */
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const RI = 4.6, RO = 8.5, RP = 5.85;           // نرده، دیوار، مسیر
export const DROP = 4.2, EYE = 1.6, CEIL = 3.7, TOP = 5.2;
const TH_END = 462 * DEG, TH_FLAT = 428 * DEG, TH_RAIL = 414 * DEG;
export const TH1 = 45 * DEG, STEP = 52 * DEG;
// ارتفاع کف در هر زاویه؛ کمینه‌ی نرم، پس از TH_FLAT تخت می‌شود
const fy = th => { const k = 0.12; const m = -k * Math.log(Math.exp(-th / k) + Math.exp(-TH_FLAT / k)); return -(DROP / TAU) * m; };
export const FY = fy;
export const BOTTOM = fy(TH_END), POOL_Y = BOTTOM - 0.05, POOL_R = 2.3;

class Helix extends THREE.Curve {
  constructor(a, b) { super(); this.a = a; this.b = b; }
  getPoint(t, out = new THREE.Vector3()) { const th = this.a + (this.b - this.a) * t; return out.set(Math.cos(th), fy(th), Math.sin(th)); }
  getPointAt(t, out) { return this.getPoint(t, out); }
  // چارچوب ثابت: محور x شکل = شعاع، محور y شکل = بالا
  computeFrenetFrames(n) {
    const tangents = [], normals = [], binormals = [];
    for (let i = 0; i <= n; i++) { const th = this.a + (this.b - this.a) * i / n;
      tangents.push(new THREE.Vector3(-Math.sin(th), 0, Math.cos(th))); normals.push(new THREE.Vector3(Math.cos(th), 0, Math.sin(th))); binormals.push(new THREE.Vector3(0, 1, 0)); }
    return { tangents, normals, binormals };
  }
}
function sweep(r0, r1, y0, y1, a, b) {
  const s = new THREE.Shape([[r0 - 1, y0], [r1 - 1, y0], [r1 - 1, y1], [r0 - 1, y1]].map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { steps: Math.ceil((b - a) / (2.5 * DEG)), extrudePath: new Helix(a, b) });
  const P = g.attributes.position, N = g.attributes.normal, e = new THREE.Vector3(), f = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {            // نرمال تحلیلی تا سطح خمیده صاف دیده شود
    v.fromBufferAttribute(P, i); e.fromBufferAttribute(P, i + 1).sub(v); f.fromBufferAttribute(P, i + 2).sub(v); n.crossVectors(e, f).normalize();
    for (let j = 0; j < 3; j++) { v.fromBufferAttribute(P, i + j); const L = Math.hypot(v.x, v.z), rx = v.x / L, rz = v.z / L, d = n.x * rx + n.z * rz;
      if (Math.abs(d) > 0.7) N.setXYZ(i + j, Math.sign(d) * rx, 0, Math.sign(d) * rz);
      else if (Math.abs(n.y) > 0.7) N.setXYZ(i + j, 0, Math.sign(n.y), 0); else N.setXYZ(i + j, n.x, n.y, n.z); }
  }
  const K = new Float32Array(P.count * 2), seg = (b - a) / TAU;
  for (let i = 0; i < P.count; i++) { let th = Math.atan2(P.getZ(i), P.getX(i)); while (th < a - 0.02) th += TAU; let best = th, bh = 99;
    for (let t = th; t <= b + 0.02; t += TAU) { const h = P.getY(i) - fy(t), e = Math.min(Math.abs(h - y0), Math.abs(h - y1)); if (e < bh) { bh = e; best = t; } }
    K[i * 2] = P.getY(i) - fy(best) + 1; K[i * 2 + 1] = best; }
  g.setAttribute('aK', new THREE.BufferAttribute(K, 2)); return g;
}
function band(r, a, b, lo, hi, inward = true) {      // دیواره‌ی استوانه‌ای با لبه‌های دلخواه
  const n = Math.ceil((b - a) / (3 * DEG)), pos = [], nor = [], idx = [], s = inward ? -1 : 1;
  for (let i = 0; i <= n; i++) { const th = a + (b - a) * i / n, c = Math.cos(th), z = Math.sin(th);
    pos.push(r * c, lo(th), r * z, r * c, hi(th), r * z); nor.push(s * c, 0, s * z, s * c, 0, s * z);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/* ---------- شیدرهای مشترک ---------- */
const U = {
  uTime: { value: 0 }, uAtr: { value: 0 }, uNoise: { value: null }, uPlaster: { value: null }, uConc: { value: null },
  uPic: { value: [null, null, null] }, uInfo: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uLvl: { value: new THREE.Vector3() },
  uTap: { value: new THREE.Vector4(0, 0, -99, 0) },
};
export const uniforms = U;
const CAUSTIC = /* glsl */`
float caustic(vec2 p,float t){
  vec2 q=p; float c=1.;
  for(int n=0;n<4;n++){ float k=t*(1.-(2.6/float(n+2)));
    q=p+vec2(cos(k-q.x)+sin(k+q.y),sin(k-q.y)+cos(k+q.x));
    c+=1./length(vec2(p.x/(sin(q.x+k)/.0065),p.y/(cos(q.y+k)/.0065))); }
  c=1.17-pow(c/4.,1.4); return pow(abs(c),8.);
}`;
const COMMON = /* glsl */`
uniform float uTime,uAtr; uniform sampler2D uNoise; varying vec3 vWP; varying vec3 vWN;
${CAUSTIC}
vec3 atrium(vec3 P,vec3 N){
  if(uAtr<.002) return vec3(0.);
  vec3 L=vec3(0.,${POOL_Y.toFixed(3)},0.)-P; float d=length(L); L/=d;
  vec2 uv=-L.xz/(-L.y+.32)*7.+20.;
  // روی سطح‌های شعاعی (انتهای دیوار، پهلوی ستون‌ها) نقش آب تک‌بعدی و کشیده می‌شد؛ ارتفاع را بعد دوم می‌گیریم
  vec2 rd=normalize(P.xz+1e-4); uv+=vec2(-rd.y,rd.x)*P.y*2.2*(1.-abs(N.y))*(1.-smoothstep(.1,.7,abs(dot(rd,N.xz))));
  float lam=clamp(dot(N,L)*1.1+.2,0.,1.);
  float c=caustic(mod(uv,6.2832)-250.,uTime*.55+4.)*smoothstep(.02,.42,-L.y)*step(N.y,.6);
  float r=length(P.xz), m=mix(.3,1.,smoothstep(6.6,4.4,r));
  vec3 col=vec3(1.,.83,.58)*c*lam*1.5/(1.+.012*d*d)*m;
  vec3 S=vec3(0.,${(TOP + 1).toFixed(2)},0.)-P; float sd=length(S); S/=sd;
  col+=vec3(1.,.9,.74)*clamp(dot(N,S),0.,1.)*pow(max(S.y,0.),1.6)*4.5/(sd*sd)*m;
  col+=vec3(.8,.73,.62)*.02*m;
  return col*uAtr;
}`;
const SURF = /* glsl */`
uniform sampler2D uPlaster,uConc; varying vec2 vK;
// رویه‌ی دیوار: نقشه‌ی نرمال و رنگ، بدون درز روی استوانه (گرادیان تحلیلی)
vec3 surf(sampler2D m,vec3 P,vec3 N,float tile,out vec3 T,out vec3 B){
  vec2 q,dx,dy; vec3 Px=dFdx(P),Py=dFdy(P);
  if(abs(N.y)>.5){ T=vec3(1.,0.,0.); B=vec3(0.,0.,1.); q=P.xz/tile; dx=Px.xz/tile; dy=Py.xz/tile; }
  else { B=vec3(0.,1.,0.); T=normalize(cross(B,N)); float r=length(P.xz); float cyl=step(.985,abs(dot(normalize(vec3(P.x,0.,P.z)),N)));
    float rep=max(1.,floor(6.28318*r/tile+.5)); float s=mix(1./tile,rep/(6.28318*max(r,.1)),cyl);
    q=vec2(mix(dot(P,T)/tile,atan(P.z,P.x)/6.28318*rep*sign(dot(T,vec3(-P.z,0.,P.x))),cyl),P.y/tile);
    dx=vec2(dot(Px,T)*s,Px.y/tile); dy=vec2(dot(Py,T)*s,Py.y/tile); }
  return textureGrad(m,q,dx,dy).rgb;
}`;
function structural({ color, rough = 0.95, bounce = 0.5, kind = '', relief = 1, tile = 1.7, floor = false, side = THREE.FrontSide }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK; varying vec2 vK; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK; vWP=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);');
    let fs = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + SURF + (floor ? FLOOR : ''));
    const face = side === THREE.DoubleSide ? '*(gl_FrontFacing?1.:-1.)' : '';
    if (kind) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 WN=normalize(vWN)${face},sT,sB; float sAO=1.;
      { vec3 s1=surf(${kind === 'concrete' ? 'uConc' : 'uPlaster'},vWP,WN,${tile.toFixed(2)},sT,sB); vec2 g=(s1.xy-.5)*${relief.toFixed(2)};
        ${kind === 'plaster' ? 'vec3 t2,b2; vec3 s2=surf(uPlaster,vWP+vec3(.31,.17,.23),WN,.53,t2,b2); g+=(s2.xy-.5)*' + (relief * 0.35).toFixed(2) + ';' : ''}
        WN=normalize(WN+sT*g.x+sB*g.y); normal=normalize((viewMatrix*vec4(WN,0.)).xyz);
        diffuseColor.rgb*=${kind === 'concrete' ? '.62+.76*s1.b' : '.9+.2*s1.b'};
        if(vK.x>.5){ float h=vK.x-1.; sAO=mix(.42,1.,1.-exp(-max(h-.08,0.)*4.2))*mix(.4,1.,1.-exp(-max(${CEIL}-h,0.)*3.6));
          ${kind === 'plaster' ? `float j=abs(fract((vK.y-${(TH1 + STEP / 2).toFixed(4)})/${STEP.toFixed(5)}+.5)-.5)*${(STEP * RO).toFixed(3)}; float pw=fwidth(vK.y)*${RO.toFixed(1)}; sAO*=1.-.72*smoothstep(.006+pw,.003,j); diffuseColor.rgb*=1.+.10*smoothstep(.016+pw,.007,j);` : ''} }
        diffuseColor.rgb*=sAO; }`);
    fs = fs.replace('#include <emissivemap_fragment>', '');
    fs = fs.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      totalEmissiveRadiance+=atrium(vWP,${kind ? 'WN' : 'normalize(vWN)' + face})*${bounce.toFixed(2)}*${kind ? 'sAO*(.55+.9*diffuseColor.g)' : '1.'}; ${floor ? 'if(vWN.y>.5) totalEmissiveRadiance+=mirror(vWP);' : ''}`);
    if (floor) fs = fs.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { vec3 a=textureLod(uNoise,vWP.xz*.23,0.).rgb,b=textureLod(uNoise,vWP.xz*1.3,0.).rgb; roughnessFactor=clamp(.4+(a.r-.5)*.5,.2,.9); diffuseColor.rgb*=.72+.4*a.g+.16*b.b; }`);
    s.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => [kind, relief, tile, floor, bounce, side].join('|');
  return m;
}
// بازتاب تقلبی و سبک کف: پرتو آینه‌ای با استوانه‌ی دیوار برخورد داده می‌شود و تصویر مات سه تابلوی روشن را می‌خواند
const FLOOR = /* glsl */`
uniform sampler2D uPic[3]; uniform vec4 uInfo[3]; uniform vec3 uLvl;
vec3 pic(int i,vec2 uv,float l){ vec3 c=vec3(0.); if(i==0) c=textureLod(uPic[0],uv,l).rgb; else if(i==1) c=textureLod(uPic[1],uv,l).rgb; else c=textureLod(uPic[2],uv,l).rgb; return c; }
vec3 mirror(vec3 P){
  vec3 V=normalize(P-cameraPosition); vec3 n=textureLod(uNoise,P.xz*.35,0.).rgb-.5;
  vec3 R=normalize(vec3(V.x,-V.y,V.z)+vec3(n.x,0.,n.y)*.07);
  float a=dot(R.xz,R.xz), b=dot(P.xz,R.xz), c=dot(P.xz,P.xz)-${(RO * RO).toFixed(3)};
  float t=(-b+sqrt(max(b*b-a*c,0.)))/a; vec3 H=P+R*t; float th=atan(H.z,H.x); vec3 col=vec3(0.);
  float fres=.13+.55*pow(1.-max(-V.y,0.),3.);
  for(int i=0;i<3;i++){ float lv=i==0?uLvl.x:i==1?uLvl.y:uLvl.z; if(lv<.003) continue;
    float du=th-uInfo[i].x; du=(du-6.28318*floor(du/6.28318+.5))*${RO.toFixed(1)}; float dv=H.y-uInfo[i].y;
    vec2 q=vec2(du/1.25,(dv-.1)/1.75); col+=vec3(1.,.8,.55)*exp(-dot(q,q)*1.7)*.42*lv;
    vec2 h=uInfo[i].zw; float bl=.05+.035*t; float in_=smoothstep(bl,-bl,abs(du)-h.x)*smoothstep(bl,-bl,abs(dv)-h.y);
    if(in_>.001){ vec3 tx=pic(i,clamp(vec2(.5+du/h.x*.5,.5+dv/h.y*.5),.02,.98),4.6); col=mix(col,tx*.95*lv,in_*.85); } }
  col+=vec3(.26,.2,.14)*smoothstep(-.2,2.,H.y-P.y)*smoothstep(3.9,2.4,H.y-P.y); return col*fres*exp(-t*.05);
}`;

const additive = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
const UVV = 'varying vec2 vUv; varying vec3 vN,vV,vW; void main(){vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w;}';

function noiseTexture() {
  const n = 256, d = new Uint8Array(n * n * 4), lay = [];
  const val = (f) => { const g = Array.from({ length: f * f }, Math.random); return (x, y) => { const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), G = (p, q) => g[(q % f) * f + (p % f)]; return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t; }; };
  for (let c = 0; c < 3; c++) lay.push([val(8), val(21), val(55)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) d[(y * n + x) * 4 + c] = c === 3 ? 255 : 255 * (lay[c][0](x, y) * 0.5 + lay[c][1](x, y) * 0.3 + lay[c][2](x, y) * 0.2);
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/* ---------- صحنه ---------- */
export function buildGallery() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#050505'); scene.fog = new THREE.Fog('#050505', 9, 24);
  U.uNoise.value = noiseTexture();
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); flat.needsUpdate = true; U.uPlaster.value = U.uConc.value = flat;
  const tl = new THREE.TextureLoader(), T = (u, k) => tl.loadAsync(u).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; U[k].value = t; });
  const surfaces = Promise.all([T('tex/plaster.webp', 'uPlaster'), T('tex/concrete.webp', 'uConc')]).catch(e => console.warn(e));
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; U.uPic.value = [black, black, black];
  const add = (g, m, p) => { const o = new THREE.Mesh(g, m); (p || scene).add(o); return o; };

  const wall = structural({ color: '#F4EFE6', kind: 'plaster', relief: 0.62, tile: 1.9, bounce: 0.62 });
  const conc = { color: '#aaa69d', kind: 'concrete', relief: 0.9, tile: 1.25 };
  const rail = structural({ ...conc, bounce: 0.42 });
  const floor = structural({ color: '#2B2A28', rough: 0.45, floor: true, bounce: 0.22 });
  const ceil = structural({ color: '#0B0B0C', bounce: 0.12 });
  const drum = structural({ ...conc, bounce: 0.5, side: THREE.DoubleSide });
  const atrCeil = structural({ ...conc, bounce: 0.85, side: THREE.DoubleSide });
  const wood = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.5 });

  scene.add(new THREE.HemisphereLight('#ffeacf', '#3a2f26', 0.4));

  add(sweep(RO, RO + 0.2, -0.4, 3.73, 0, TH_END), wall);
  add(sweep(RI - 0.06, RO + 0.1, -0.4, 0, 0, TH_END), floor);
  add(sweep(RO - 0.012, RO + 0.05, 0, 0.075, 0, TH_END), new THREE.MeshStandardMaterial({ color: '#0d0c0b', roughness: 0.6 }));
  add(sweep(RO - 1.61, RO - 1.565, CEIL - 0.045, CEIL + 0.01, 0, TH_END), new THREE.MeshStandardMaterial({ color: '#141312', roughness: 0.5 }));
  add(sweep(RI - 0.02, RO + 0.1, CEIL, CEIL + 0.08, 0, TH_END), ceil);
  add(sweep(RI - 0.07, RI + 0.07, -0.44, 0.84, 0, TH_RAIL), rail);
  add(sweep(RI - 0.05, RI + 0.05, 0.92, 0.965, 0, TH_RAIL), wood);
  add(band(RI + 0.04, TH_END - TAU, TAU, () => BOTTOM - 0.02, th => fy(th) - 0.3), drum);
  add(band(RI, 0, TAU, th => fy(th) + CEIL, () => TOP), drum);
  const wall2 = structural({ color: '#F4EFE6', kind: 'plaster', relief: 0.62, tile: 1.9, bounce: 1.5, side: THREE.DoubleSide });
  const startW = add(new THREE.PlaneGeometry(RO - RI + 0.2, 4.4), drum); startW.position.set((RI + RO) / 2, 2, 0);
  // ستون‌های بتنی دور آتریوم
  for (const d of [35, 145, 215, 270, 325]) { const c = add(new THREE.BoxGeometry(0.3, TOP - BOTTOM, 0.52), rail), a = d * DEG; c.position.set(Math.cos(a) * 3.95, (TOP + BOTTOM) / 2, Math.sin(a) * 3.95); c.rotation.y = -a; }
  // دیوار انتها
  const e = TH_END, endW = add(new THREE.PlaneGeometry(RO - RI + 0.2, 3.7), wall2); endW.position.set(Math.cos(e) * (RI + RO) / 2, BOTTOM + 1.84, Math.sin(e) * (RI + RO) / 2); endW.rotation.y = -e;

  /* آتریوم */
  const disc = new THREE.Shape().absarc(0, 0, RI + 0.02, 0, TAU); disc.holes.push(new THREE.Path().absarc(0, 0, POOL_R, 0, TAU, true));
  const fl = add(new THREE.ShapeGeometry(disc, 72), floor); fl.rotation.x = -Math.PI / 2; fl.position.y = BOTTOM + 0.004;
  const H = 1.5, cd = new THREE.Shape().absarc(0, 0, RI + 0.1, 0, TAU); cd.holes.push(new THREE.Path([[-H, -H], [-H, H], [H, H], [H, -H]].map(p => new THREE.Vector2(...p))));
  const ac = add(new THREE.ShapeGeometry(cd, 72), atrCeil); ac.rotation.x = Math.PI / 2; ac.position.y = TOP;
  const rim = add(new THREE.LatheGeometry([[POOL_R - 0.02, -0.4], [POOL_R - 0.02, 0.09], [POOL_R + 0.16, 0.09], [POOL_R + 0.16, 0]].map(p => new THREE.Vector2(...p)), 96), structural({ color: '#1b1a19', rough: 0.4, bounce: 0.3, side: THREE.DoubleSide })); rim.position.y = BOTTOM;

  const TH = 9;
  const towerMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: UVV, fragmentShader: `varying vec2 vUv; uniform float uAtr,uTime; ${CAUSTIC}
    void main(){ float h=vUv.y; vec3 c=mix(vec3(.10,.065,.035),vec3(1.05,.8,.5),pow(h,1.7));
      float s=smoothstep(.62,.64,h)*smoothstep(.965,.955,h); float f=abs(fract(vUv.x*5.)-.5); c=mix(c,vec3(2.1,1.8,1.35),s*smoothstep(.30,.26,f));
      c+=vec3(1.,.8,.5)*caustic(mod(vUv*vec2(4.,11.),6.2832)-250.,uTime*.5)*.3*(1.-h);
      gl_FragColor=vec4(c*uAtr,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  for (let i = 0; i < 4; i++) { const w = add(new THREE.PlaneGeometry(H * 2 + 0.06, TH), towerMat), a = i * Math.PI / 2; w.position.set(Math.sin(a) * (H + 0.03), TOP + TH / 2, Math.cos(a) * (H + 0.03)); w.rotation.y = a; }
  const skyM = new THREE.MeshBasicMaterial({ color: '#fff3dc', side: THREE.DoubleSide, fog: false }); const sky = add(new THREE.PlaneGeometry(H * 2 + 0.2, H * 2 + 0.2), skyM); sky.rotation.x = Math.PI / 2; sky.position.y = TOP + TH;

  const shaft = add(new THREE.CylinderGeometry(1.25, 1.75, TOP - POOL_Y + 1, 48, 1, true), additive({ side: THREE.DoubleSide, uniforms: U, vertexShader: UVV,
    fragmentShader: `varying vec2 vUv; varying vec3 vN,vV; uniform float uAtr,uTime; uniform sampler2D uNoise; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2); float n=.6+.8*texture2D(uNoise,vec2(vUv.x*2.,uTime*.006)).r; gl_FragColor=vec4(vec3(1.,.85,.6)*f*n*(.05+.11*vUv.y)*uAtr,1.);} ` }));
  shaft.position.y = (TOP + POOL_Y + 1) / 2; shaft.renderOrder = 6;

  const water = add(new THREE.CircleGeometry(POOL_R, 96), new THREE.ShaderMaterial({ uniforms: U, vertexShader: UVV, fragmentShader: `
    varying vec3 vW; uniform float uTime,uAtr; uniform vec4 uTap; uniform sampler2D uNoise; ${CAUSTIC}
    vec2 wave(vec2 p){ float t=uTime; vec2 g=vec2(0.);
      g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*5.+t*1.1)*.016; g+=vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))*8.-t*1.4)*.013; g+=vec2(.2,-.98)*cos(dot(p,vec2(.2,-.98))*13.+t*1.9)*.009;
      g+=vec2(-.9,.44)*cos(dot(p,vec2(-.9,.44))*21.+t*2.3)*.007; g+=vec2(.44,.9)*cos(dot(p,vec2(.44,.9))*31.-t*2.7)*.005; g+=(texture2D(uNoise,p*1.3-t*.02).rg-.5)*.022;
      float a=t-uTap.z,d=length(p-uTap.xy); if(a>0.&&a<6.) g+=normalize(p-uTap.xy+1e-4)*sin(d*20.-a*13.)*exp(-a*.9)*smoothstep(a*.75+.05,a*.75-.35,d)*.12; return g; }
    void main(){ vec3 V=normalize(vW-cameraPosition); vec2 g=wave(vW.xz); vec3 N=normalize(vec3(-g.x,1.,-g.y)); vec3 R=reflect(V,N); R.y=max(R.y,.02);
      float F=.07+.93*pow(1.-max(dot(-V,N),0.),4.); vec3 c=vec3(.0);
      float t=(${(TOP).toFixed(2)}-vW.y)/R.y; vec2 q=vW.xz+R.xz*t; float b=max(abs(q.x),abs(q.y)); float in_=smoothstep(${H}+.35,${H}-.35,b);
      c+=vec3(1.,.78,.5)*(.03+.5*caustic(mod(q*1.1,6.2832)-250.,uTime*.55)+.35*exp(-max(b-${H},0.)*1.6));
      float a=dot(R.xz,R.xz),B=dot(vW.xz,R.xz),C=dot(vW.xz,vW.xz)-${(RI * RI).toFixed(2)}; float tc=(-B+sqrt(max(B*B-a*C,0.)))/max(a,1e-4); vec3 h=vW+R*tc;
      if(h.y<${TOP.toFixed(1)}){ float th=atan(h.z,h.x); float k=fract((h.y+th/6.28318*${DROP}+20.*${DROP})/${DROP}); float bd=smoothstep(.0,.07,k)*smoothstep(.27,.17,k); float cw=caustic(mod(vec2(th*4.6,h.y)*2.2,6.2832)-250.,uTime*.55); vec3 wl=vec3(.62,.5,.36)*(bd*(.16+.75*cw)+.05+.1*cw); c=mix(wl,c,smoothstep(${(TOP - 1.6).toFixed(1)},${TOP.toFixed(1)},h.y)); }
      c=mix(c,vec3(3.4,2.9,2.15),in_); float sun=smoothstep(2.1,.2,length(vW.xz)); vec3 deep=vec3(.012,.018,.017)+vec3(.10,.085,.055)*sun;
      gl_FragColor=vec4((deep+c*F*1.7)*uAtr,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }));
  water.rotation.x = -Math.PI / 2; water.position.y = POOL_Y;

  /* تابلوها */
  const blackF = new THREE.MeshStandardMaterial({ color: '#121110', roughness: 0.42 });
  const pictures = ART.map((a, i) => {
    const th = TH1 + STEP * i, h = a.ar > 1 ? 1.34 / a.ar : Math.min(1.56, 1.14 / a.ar), w = h * a.ar, mat = 0.085, fr = 0.035, W = w + 2 * (mat + fr), Hh = h + 2 * (mat + fr);
    const g = new THREE.Group(); g.position.set(Math.cos(th) * (RO - 0.045), fy(th) + 1.68, Math.sin(th) * (RO - 0.045)); g.rotation.y = -th - Math.PI / 2; scene.add(g);
    const plane = (pw, ph, m, z, x = 0, y = 0) => { const o = add(new THREE.PlaneGeometry(pw, ph), m, g); o.position.set(x, y, z); return o; };
    // هاله‌ی نور روی دیوار (برای چراغ‌های دورتر) و سایه‌ی نرم قاب
    const halo = plane(4.8, 4.8, additive({ uniforms: { l: { value: 0 }, h: { value: 0 }, f: { value: 0 } }, vertexShader: UVV, fragmentShader: 'varying vec2 vUv; uniform float l,h,f; void main(){ vec2 p=(vUv-.5)*2.; p.y-=.04; float d=dot(p*vec2(1.25,1.),p*vec2(1.25,1.)); float e=exp(-d*4.2)*smoothstep(1.,.45,length(p)); gl_FragColor=vec4(vec3(1.,.8,.54)*e*(l*.16+h*.28+f*.62),1.); }' }), -0.012); halo.renderOrder = 1; halo.geometry = new THREE.PlaneGeometry(4.8, 4.8, 32, 1); { const q = halo.geometry.attributes.position; halo.position.z = 0; for (let k = 0; k < q.count; k++) q.setZ(k, RO - Math.sqrt(RO * RO - q.getX(k) ** 2) - 0.034); } halo.position.z = 0;
    const sh = plane(W * 1.35, Hh * 1.35, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: UVV, uniforms: { s: { value: new THREE.Vector2(W * 1.35, Hh * 1.35) }, b: { value: new THREE.Vector2(W / 2, Hh / 2) } }, fragmentShader: 'varying vec2 vUv; uniform vec2 s,b; void main(){ vec2 p=abs((vUv-.5)*s)-b+.02; float d=length(max(p,0.)); gl_FragColor=vec4(0.,0.,0.,.62*exp(-d*d*130.)); }' }), -0.006, 0, -0.045); sh.renderOrder = 2; { const q0 = W * 1.35, q = (sh.geometry = new THREE.PlaneGeometry(q0, Hh * 1.35, 24, 1)).attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, RO - Math.sqrt(RO * RO - q.getX(k) ** 2) - 0.034); }
    const frame = i % 2 ? wood : blackF;
    { const o = new THREE.Shape([[-W / 2, -Hh / 2], [W / 2, -Hh / 2], [W / 2, Hh / 2], [-W / 2, Hh / 2]].map(p => new THREE.Vector2(...p))), a = W / 2 - fr, b = Hh / 2 - fr;
      o.holes.push(new THREE.Path([[-a, -b], [-a, b], [a, b], [a, -b]].map(p => new THREE.Vector2(...p)))); const f = add(new THREE.ExtrudeGeometry(o, { depth: 0.062, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.007, bevelSegments: 2 }), frame, g); f.position.z = -0.012; }
    const matte = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }), pic = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }), core = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false });
    plane(W - fr, Hh - fr, matte, 0.018); plane(w + 0.012, h + 0.012, core, 0.02); plane(w, h, pic, 0.0215);
    // سایه‌ی لبه‌ی قاب روی پاسپارتو
    const inn = plane(W - fr * 2, Hh - fr * 2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: UVV, uniforms: { s: { value: new THREE.Vector2(W - fr * 2, Hh - fr * 2) } }, fragmentShader: 'varying vec2 vUv; uniform vec2 s; void main(){ vec2 p=vUv*s, q=(1.-vUv)*s; float a=.62*exp(-q.y*34.)+.28*exp(-p.x*60.)+.28*exp(-q.x*60.)+.1*exp(-p.y*70.); gl_FragColor=vec4(.05,.03,.02,min(a,.8)); }' }), 0.026); inn.renderOrder = 3;
    // شماره‌ی وینیلی روی دیوار
    const num = new THREE.MeshStandardMaterial({ color: '#806c56', transparent: true, opacity: 0, roughness: 0.9, depthWrite: false }); { const lx = -W / 2 - 0.36, nb = plane(0.36, 0.36, num, lx * lx / (2 * RO) - 0.04, lx, Hh / 2 - 0.2); nb.rotation.y = -lx / RO; nb.renderOrder = 2; }
    const hit = plane(W + 0.35, Hh + 0.35, new THREE.MeshBasicMaterial({ visible: false }), 0.07); hit.userData.i = i;
    // برچسب
    const label = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }); { const lx = W / 2 + 0.3, lb = plane(0.32, 0.203, label, lx * lx / (2 * RO) - 0.036, lx, -Hh / 2 + 0.22); lb.rotation.y = -lx / RO; }
    // چراغ و پرتو
    const lamp = new THREE.Vector3(0, CEIL - 1.68 - 0.12, 1.55), tgt = new THREE.Vector3(0, -0.05, 0), dir = tgt.clone().sub(lamp), L = dir.length();
    const can = add(new THREE.CylinderGeometry(0.05, 0.065, 0.2, 20), new THREE.MeshStandardMaterial({ color: '#0d0d0d', roughness: 0.6 }), g); can.position.copy(lamp); can.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
    const bulb = add(new THREE.CircleGeometry(0.056, 20), new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }), g); bulb.position.copy(lamp).addScaledVector(dir.clone().normalize(), 0.102); bulb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    const cone = new THREE.CylinderGeometry(0.05, 0.92, L, 40, 1, true);
    const beam = add(cone, additive({ side: THREE.DoubleSide, uniforms: { l: { value: 0 }, uTime: U.uTime, uNoise: U.uNoise }, vertexShader: UVV,
      fragmentShader: 'varying vec2 vUv; varying vec3 vN,vV,vW; uniform float l,uTime; uniform sampler2D uNoise; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),2.6); float n=.65+.7*texture2D(uNoise,vW.xy*.22+uTime*.012).r; gl_FragColor=vec4(vec3(1.,.83,.58)*f*n*pow(vUv.y,1.5)*.17*l*smoothstep(0.,.25,vUv.y),1.); }' }), g);
    beam.position.copy(lamp).addScaledVector(dir, 0.5); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize()); beam.renderOrder = 5;
    g.updateMatrixWorld(true);
    return { i, th, g, w, h, W, H: Hh, pic, matte, core, num, label, halo, beam, bulb, hit, lvl: 0, hover: 0, tex: null, lampW: g.localToWorld(lamp.clone()), tgtW: g.localToWorld(tgt.clone()), avg: new THREE.Color(a.avg) };
  });

  // سه چراغ واقعی؛ تابلوی i همیشه چراغ i%3 را می‌گیرد
  const spots = [0, 1, 2].map(() => { const s = new THREE.SpotLight('#ffd9a6', 0, 9, 0.5, 1, 1.6); scene.add(s, s.target); return s; });

  return { scene, pictures, spots, water, shaft, U, black, surfaces };
}
