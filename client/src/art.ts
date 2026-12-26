import * as THREE from 'three';

/** 新畫面風格：0 關閉、1 完整、0.5 精簡（低畫質時少算細節）。所有加上材質的 shader 共用 */
export const ART = { value: 0 };
const KEY = 'lastdawn:look';
/** 新畫面預設開啟，玩家可在畫面設定換回原本 */
export const wantArt = () => localStorage.getItem(KEY) !== 'old';
export const setArt = (on: boolean) => localStorage.setItem(KEY, on ? 'new' : 'old');
const ANGLE = 'lastdawn:angle';
/** 視角與畫面風格分開選；沒選過時沿用該風格原本的視角 */
export const wantTilt = () => { const v = localStorage.getItem(ANGLE); return v ? v === '45' : wantArt(); };
export const setTilt = (on: boolean) => localStorage.setItem(ANGLE, on ? '45' : '0');
/** 自由視角：在上面的視角之外再轉多少、鏡頭俯角（弧度） */
const ORBIT = 'lastdawn:orbit';
export const PITCH = { base: Math.atan2(19, 14.5), min: 0.55, max: 1.35 };
export const loadOrbit = (): { spin: number; pitch: number } => {
  try { const v = JSON.parse(localStorage.getItem(ORBIT) ?? ''); if (Number.isFinite(v.spin) && Number.isFinite(v.pitch)) return { spin: v.spin, pitch: Math.max(PITCH.min, Math.min(PITCH.max, v.pitch)) }; } catch { /* 沒有設定過 */ }
  return { spin: 0, pitch: PITCH.base };
};
export const saveOrbit = (o: { spin: number; pitch: number }) => localStorage.setItem(ORBIT, JSON.stringify(o));

/** 行駛中的場景：地面紋理往後移動的距離；其他地圖一律為 0 */
export const SLIDE = { value: 0 };
const NOISE = `
uniform float uArt; varying vec3 vP; varying vec3 vN0; varying vec3 vW;
float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return uArt<.9?vn(p)*.8+.1:vn(p)*.55+vn(p*2.1+7.3)*.3+vn(p*4.3+1.7)*.15; }
`;
/** 依零件的顏色判斷是木頭、石材還是草葉，畫上木紋、石塊與筆觸；不需要貼圖檔 */
const PAINT = `
if(uArt>.1){
  vec3 c=diffuseColor.rgb, a=abs(vN0); bool flat_=a.y>max(a.x,a.z);
  float hi=max(c.r,max(c.g,c.b)), sat=(hi-min(c.r,min(c.g,c.b)))/max(hi,.001);
  float wood=smoothstep(.45,.7,sat)*step(c.g*1.15,c.r)*step(c.b,c.g)*(1.-step(.55,c.r))*step(c.r*.33,c.g), leaf=step(c.r*1.08,c.g)*step(c.b,c.g)*smoothstep(.2,.45,sat), rock=1.-smoothstep(.12,.3,sat);
  vec2 g=flat_?vP.xz:(a.x>a.z?vec2(vP.y,vP.z):vec2(vP.y,vP.x)), cell=floor(vW.xz*.5);
  float s=h21(cell)*37.;
  if(wood>.01){
    float wob=fbm(vec2(g.x*1.3,g.y*3.)+s)*.35, line=vn(vec2(g.x*1.1+s,(g.y+wob*.25)*17.)), fine=vn(vec2(g.x*3.+s,g.y*55.));
    float k=.62+line*.42+fine*.2+fbm(g*2.+s)*.22-.12;
    if(flat_&&vP.y<.2){ float row=floor((g.y+1.)/.495), cut=abs(fract((vW.x+h21(vec2(row,cell.y))*6.)/2.6)-.5)*2.6; k*=mix(.38,1.,smoothstep(.015,.05,cut)); k*=.82+h21(vec2(row+cell.y*4.,floor((vW.x+h21(vec2(row,cell.y))*6.)/2.6+.5)))*.36; }
    c=mix(c,c*k*vec3(.93,.86,.86)+vec3(.008,.004,.004),wood);
  }
  if(rock>.01){
    vec2 q=flat_?vP.xz:(a.x>a.z?vP.zy:vP.xy); float row=floor(q.y/.42), off=h21(vec2(row,s))*.8; vec2 b=vec2(fract(q.x/.72+off)*.72,fract(q.y/.42)*.42);
    float gap=smoothstep(.0,.05,min(min(b.x,.72-b.x),min(b.y,.42-b.y))+(vn(q*9.)-.5)*.03), tone=.78+h21(vec2(floor(q.x/.72+off),row+s))*.3;
    c=mix(c,c*tone*(.7+fbm(q*5.)*.55)*mix(.55,1.,gap)*vec3(1.02,.99,.94),rock);
  }
  if(leaf>.01) c=mix(c,c*(.45+fbm(vW.xz*2.6+vW.y*3.1)*1.05)*vec3(1.05,.92,.8),leaf);
  float mid=1.-max(max(wood,rock),leaf); c*=mix(1.,.72+fbm(g*7.+s)*.5,mid*.8);
  if(!flat_) c*=mix(.42,1.,smoothstep(-.05,.95,vW.y));
  diffuseColor.rgb=c;
}`;
const GROUND = `
if(uArt>.1){
  vec3 base=diffuseColor.rgb; vec2 p=vW.xz+vec2(uSlide,0.); float hi=max(base.r,max(base.g,base.b)), sat=(hi-min(base.r,min(base.g,base.b)))/max(hi,.001);
  float big=fbm(p*.16+3.), mid=fbm(p*.7), fine=fbm(p*4.5), grit=uArt<.9?.5:vn(p*17.), blade=vn(vec2(p.x*9.+vn(p*2.)*3.,p.y*2.6));
  float green=smoothstep(.0,.05,base.g-base.r)*step(base.b,base.g)*smoothstep(.25,.45,sat), mud=1.-smoothstep(.42,.62,big*.7+mid*.35);
  float lum=dot(base,vec3(.3,.59,.11));
  vec3 soil=vec3(.8,.56,.36)*lum*(.8+fine*.8), grass=mix(base,vec3(.62,.82,.31)*lum,.55)*(.42+fine*.7)*(.72+blade*.55);
  vec3 bare=base*(.55+fine*.62)*(.8+mid*.4)*(1.-.18*smoothstep(.55,.75,big));
  vec3 c=mix(bare,mix(grass,soil*.8,mud),green);
  c*=.86+grit*.26; c*=1.-.42*smoothstep(.72,.8,vn(p*2.3+9.))*mix(.7,mud,green);
  diffuseColor.rgb=c;
}`;
/** 室內地板與路面：灰色畫成石板、褐色畫成泥土路、藍色畫成水面 */
const FLOOR = `
if(uArt>.1){
  vec3 c=diffuseColor.rgb; vec2 p=vW.xz; float hi=max(c.r,max(c.g,c.b)), sat=(hi-min(c.r,min(c.g,c.b)))/max(hi,.001);
  float water=step(c.r*1.5,c.b)*step(c.r*1.3,c.g)*smoothstep(.45,.6,sat), tile=(1.-smoothstep(.3,.5,sat))*(1.-water);
  float fine=fbm(p*4.), stain=fbm(p*.5+5.);
  vec2 t=vec2(p.x/1.4+step(1.,mod(p.y/1.4,2.))*.5,p.y/1.4), f=fract(t); float gap=smoothstep(.0,.035,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
  c*=mix(1.,mix(.5,1.,gap)*(.84+h21(floor(t))*.28),tile); c*=(.62+fine*.5)*(.72+stain*.5);
  if(water>.01){ float w=vn(p*vec2(.9,2.2)+fbm(p*.6)*3.); c=mix(c,diffuseColor.rgb*(.55+w*.5)+vec3(.05,.07,.07)*smoothstep(.78,.9,w),water); }
  diffuseColor.rgb=c;
}`;
/** 角色：衣服與皮膚加上淡淡的筆觸，腳邊較暗 */
const BODY = `
if(uArt>.1){
  vec3 w=pow(abs(normalize(vN0)),vec3(6.)); w/=w.x+w.y+w.z; float f=fbm(vP.zy*9.)*w.x+fbm(vP.xz*9.)*w.y+fbm(vP.xy*9.)*w.z, k=floor(vK+.5), near=1.-smoothstep(.004,.016,fwidth(vP.y)); vec2 q=w.z>.5?vP.xy:(w.x>.5?vP.zy:vP.xz);
  if(k<.5) diffuseColor.rgb*=.72+f*.5;
  else if(k<1.5) diffuseColor.rgb*=vec3(.9,.86,.84)+f*vec3(.2,.26,.28);
  else if(k<2.5) diffuseColor.rgb*=(.7+f*.52)*(1.+near*.045*sin(q.x*420.)*sin(q.y*420.));
  else if(k<3.5) diffuseColor.rgb*=(.62+f*.62)*(1.+near*.3*(vn(q*85.)-.5));
  else if(k<4.5) diffuseColor.rgb*=(.7+f*.3)*(.9+near*.22*vn(vec2(q.x*160.,q.y*14.)));
  else diffuseColor.rgb*=(.55+f*.6)*(.72+.6*vn(vec2(q.x*95.,q.y*24.)));
  diffuseColor.rgb*=mix(.62,1.,smoothstep(-.1,1.1,vW.y));
}`;
/** 角色的反光：金屬映出天空與地面，皮革與皮膚有淡淡光澤，邊緣帶一圈天光讓人物從背景浮出來 */
const GLOSS = `
if(uArt>.1){
  vec3 V=normalize(vViewPosition); float k=floor(vK+.5), rim=pow(1.-clamp(dot(normal,V),0.,1.),3.); vec3 sky=vec3(.3), sun=vec3(0.); float spec=0.;
  #if NUM_HEMI_LIGHTS > 0
    sky=hemisphereLights[0].skyColor;
  #endif
  #if NUM_DIR_LIGHTS > 0
    vec3 Ld=directionalLights[0].direction; sun=directionalLights[0].color; float nh=max(dot(normal,normalize(Ld+V)),0.); spec=pow(nh,k>3.5&&k<4.5?38.:k>2.5&&k<3.5?16.:9.)*step(0.,dot(normal,Ld));
  #endif
  float gl=k<.5?.03:k<1.5?.05:k<2.5?.015:k<3.5?.12:k<4.5?.62:.02;
  if(k>3.5&&k<4.5){ vec3 r=reflect(-V,normal); float up=smoothstep(-.35,.75,r.y); outgoingLight=outgoingLight*mix(.5,1.18,up)+diffuseColor.rgb*sky*.32*smoothstep(.35,.85,r.y); }
  outgoingLight+=sun*spec*gl*(.35+diffuseColor.rgb)*.5+sky*rim*(k>3.5&&k<4.5?.16:.1)*(.35+diffuseColor.rgb);
}`;
/** 避難所的牆與家具：每個零件帶有自己的木紋方向與材質（見 models.ts 的 grain） */
const CRAFT = `
if(uArt>.1){
  vec3 c=diffuseColor.rgb; float k=vG.w; bool up=vN0.y>.7;
  if(k<1.5){
    if(vG.z>.5){ float r=vG.y+vn(vP.xz*14.)*.012; c=mix(c,vec3(.56,.36,.17),.35)*(.74+.3*smoothstep(-.4,.7,sin(r*105.)))*(.8+.3*smoothstep(.0,.05,r)); }
    else { vec2 g=vG.xy; float wob=fbm(vec2(g.x*1.4,g.y*3.))*.3, line=vn(vec2(g.x*1.2,(g.y+wob*.22)*22.)), fine=vn(vec2(g.x*3.5,g.y*70.)), knot=vn(vec2(g.x*2.3,g.y*7.));
      c*=(.5+line*.62+fine*.24+fbm(g*2.3)*.2)*(1.-.45*smoothstep(.8,.9,knot))*vec3(1.,.94,.9); }
  } else if(k<2.5){
    vec2 q=up?vP.xz:(abs(vN0.x)>.6?vP.zy:vP.xy); float f=fbm(q*6.+vG.x), spot=vn(q*19.);
    c*=(.55+f*.8)*(.86+spot*.28); c=mix(c,c*vec3(.72,.92,.5),.55*smoothstep(.56,.74,vn(q*2.3+4.))*(up?.8:smoothstep(.9,.1,vW.y)));
  } else if(k<3.5){ vec2 q=up?vP.xz:(abs(vN0.x)>.6?vP.zy:vP.xy); c*=.72+fbm(q*7.)*.36+vn(q*vec2(46.,46.))*.16; }
  else if(k<4.5){
    vec2 cell=floor(vW.xz*.5), g=vP.xz; float s=h21(cell)*37., row=floor((g.y+1.)/.495), at=(vW.x+h21(vec2(row,cell.y))*6.)/2.6, cut=abs(fract(at)-.5)*2.6;
    float wob=fbm(vec2(g.x*1.3,g.y*3.)+s)*.35, line=vn(vec2(g.x*1.1+s,(g.y+wob*.25)*17.)), fine=vn(vec2(g.x*3.+s,g.y*55.));
    float nail=smoothstep(.035,.02,length(vec2(cut-.09,abs(fract((g.y+1.)/.495)*.495-.247)-.14)));
    c*=(.52+line*.5+fine*.24+fbm(g*2.+s)*.2)*mix(.34,1.,smoothstep(.015,.05,cut))*(.8+h21(vec2(row+cell.y*4.,floor(at+.5)))*.4)*(1.-.6*nail)*(.82+fbm(vW.xz*.55)*.36)*vec3(.98,.9,.86);
  } else { totalEmissiveRadiance+=c*.85; }
  if(k<4.5){ if(up) c*=1.16; else c*=mix(.4,1.04,smoothstep(-.05,.85,vW.y)); }
  diffuseColor.rgb=c;
}`;
/** 遮擋半透明：xyz 為玩家位置，w 為 1 時啟用。擋在鏡頭與玩家之間的部分改成網點透明 */
export const SEE = { value: new THREE.Vector4() };
const VEIL = `
if(uSee.w>.5&&vW.y>.45){
  vec3 d=uSee.xyz-cameraPosition; float far=length(d); d/=far; vec3 q=vW-cameraPosition; float t=dot(q,d), r=length(q-d*t);
  if(t<far-1.5&&r<2.1&&fract(52.9829*fract(.06711*floor(gl_FragCoord.x)+.00584*floor(gl_FragCoord.y)))>mix(.2,1.,smoothstep(1.,2.1,r))) discard;
}`;
/** 金屬、布料與塑膠：灰白色不套石磚的紋路 */
const PLAIN = PAINT.replace('rock=1.-smoothstep(.12,.3,sat);', 'rock=0.;');
const CODE = { plain: PLAIN, craft: CRAFT, thing: PAINT, ground: GROUND, floor: FLOOR, body: BODY, drift: PAINT };
/** 讓材質支援新畫面；關閉時完全維持原本的顏色 */
export function paint<T extends THREE.Material>(m: T, kind: keyof typeof CODE = 'thing'): T {
  m.onBeforeCompile = (sh) => {
    const own = kind === 'craft', skin = kind === 'body', veil = own || kind === 'thing' || kind === 'plain';
    sh.uniforms.uArt = ART; if (kind === 'ground') sh.uniforms.uSlide = SLIDE; if (veil) sh.uniforms.uSee = SEE;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN0; varying vec3 vW;' + (own ? '\nattribute vec4 aG; varying vec4 vG;' : skin ? '\nattribute float aK; varying float vK;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (own ? 'vG=aG; ' : skin ? 'vK=aK; ' : '') + 'vP=position; vN0=normal; { vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvW=(modelMatrix*w).xyz;' + (kind === 'drift' ? '\n#ifdef USE_INSTANCING\nvW=w.xyz; vW.x+=mod(instanceMatrix[3].x,64.)-instanceMatrix[3].x;\n#endif\n' : '') + ' }'); // 會移動的景物用自己的座標算紋理，花紋才不會在表面流動
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}${own ? 'varying vec4 vG;' : skin ? 'varying float vK;' : ''}${veil ? 'uniform vec4 uSee;' : ''}${kind === 'ground' ? 'uniform float uSlide;' : ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${veil ? VEIL : ''}${CODE[kind]}`);
    if (skin) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `${GLOSS}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `art:${kind}`;
  return m;
}

export const floorMat = (color: string) => paint(new THREE.MeshLambertMaterial({ color }), 'floor');

let soft: THREE.MeshBasicMaterial | null = null;
const blob = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** 物件腳下的柔和暗影，讓家具與牆貼著地面 */
function shade() {
  if (!soft) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x2 = c.getContext('2d')!, g = x2.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, '#000c'); g.addColorStop(0.55, '#0007'); g.addColorStop(1, '#0000');
    x2.fillStyle = g; x2.fillRect(0, 0, 64, 64);
    soft = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }
  return soft;
}
/** 一次畫出許多擺設的暗影 */
export function contacts(at: { x: number; z: number }[]): THREE.InstancedMesh {
  const o = new THREE.InstancedMesh(blob, shade(), at.length), m = new THREE.Matrix4();
  at.forEach((p, i) => o.setMatrixAt(i, m.makeScale(1.7, 1, 1.7).setPosition(p.x, 0.07, p.z))); o.renderOrder = 1; return o;
}
export function contact(w: number, d: number, x = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(blob, shade()); m.scale.set(w, 1, d); m.position.set(x, 0.115, z); m.renderOrder = 1; return m;
}

const ghost = new THREE.MeshBasicMaterial({ color: '#d9843c', depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });
/** 角色被牆或樹擋住時顯示剪影：先畫剪影，再畫角色本身，才不會蓋到自己 */
export function outline(root: THREE.Object3D) {
  if (root.userData.ghosts) return;
  const list: THREE.Mesh[] = []; root.userData.ghosts = list;
  root.traverse((o) => { if (o instanceof THREE.Mesh) list.push(o); });
  root.userData.ghosts = list.map((o) => { const g = new THREE.Mesh(o.geometry, ghost); g.renderOrder = 2; o.renderOrder = 3; g.onBeforeRender = () => { if (g.geometry !== o.geometry) g.geometry = o.geometry; }; o.add(g); return g; });
}
export const showOutline = (root: THREE.Object3D, on: boolean) => { for (const g of (root.userData.ghosts ?? []) as THREE.Mesh[]) g.visible = on; };
