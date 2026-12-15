/* Heat Run — rendu 3D temps réel (three.js r128).
   Low-poly façon années 2000 : ville la nuit, pluie, sodium, bitume mouillé, bloom.
   Expose window.G3 = { ok, race, drive, show }. */
(function(){
'use strict';
function fail(){window.G3={ok:false};}
if(!window.THREE)return fail();
let MAXV=256;try{const c=document.createElement('canvas'),g=c.getContext('webgl')||c.getContext('experimental-webgl');if(!g)return fail();MAXV=g.getParameter(g.MAX_VERTEX_UNIFORM_VECTORS)||256;const lc=g.getExtension('WEBGL_lose_context');if(lc)lc.loseContext();}catch(e){return fail();}
const T=THREE;
const CW=5.2,LW=2.9;          // longueur d'une case (le long de la route) : assez pour une voiture + un espace, même à l'intérieur d'un virage ; largeur d'une voie
const BG=0x07080e;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const rr=(a,b)=>a+rnd()*(b-a);

/* ---------- textures générées ---------- */
function ctex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=4;return t;}
const GLOW=ctex(64,64,(k)=>{const g=k.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.2,'rgba(255,255,255,.55)');g.addColorStop(.55,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=g;k.fillRect(0,0,64,64);});
function winCanvas(s,dim){const c=document.createElement('canvas');c.width=128;c.height=256;const k=c.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,128,256);let q=s;const r=()=>(q=(q*16807)%2147483647)/2147483647;
  for(let y=6;y<250;y+=16)for(let x=5;x<122;x+=13){const v=r();if(v<(dim?.22:.36)){k.fillStyle=v<.05?'#9fe9df':v<.27?'#ffad55':'#ffe2a8';k.globalAlpha=(dim?.25:.4)+r()*.6;k.fillRect(x,y,8,9);}}
  k.globalAlpha=1;return c;}
const WINC=[1,2,3,4,5].map(i=>winCanvas(i*7919,false)),WIND=[6,7,8].map(i=>winCanvas(i*7919,true));
function winTex(w,h,dim){const t=new T.CanvasTexture((dim?WIND:WINC)[Math.floor(rnd()*(dim?3:5))]);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(Math.max(1,Math.round(w/4.5)),Math.max(1,h/11));return t;}
const DRAW0=(()=>{try{const st=localStorage.getItem('heatrun-style');return !st||st==='dessin';}catch(e){return true;}})();
const STRIPE=ctex(64,16,(k)=>{for(let x=-16;x<64;x+=16){k.fillStyle='#f2f2f2';k.fillRect(0,0,64,16);}for(let x=-16;x<80;x+=16){k.fillStyle='#ff8a1e';k.beginPath();k.moveTo(x,16);k.lineTo(x+8,16);k.lineTo(x+16,0);k.lineTo(x+8,0);k.fill();}});
STRIPE.wrapS=T.RepeatWrapping;
const CURB=ctex(32,8,(k)=>{k.fillStyle='#e8e8e8';k.fillRect(0,0,32,8);k.fillStyle='#d42435';k.fillRect(0,0,16,8);});CURB.wrapS=T.RepeatWrapping;
const CHECK=ctex(64,64,(k)=>{for(let y=0;y<8;y++)for(let x=0;x<8;x++){k.fillStyle=(x+y)%2?'#eee':'#111';k.fillRect(x*8,y*8,8,8);}});CHECK.wrapS=CHECK.wrapT=T.RepeatWrapping;
const CHEV=ctex(64,32,(k)=>{k.fillStyle='#111';k.fillRect(0,0,64,32);k.fillStyle='#ffc23a';for(let x=4;x<64;x+=20){k.beginPath();k.moveTo(x,4);k.lineTo(x+10,16);k.lineTo(x,28);k.lineTo(x+6,28);k.lineTo(x+16,16);k.lineTo(x+6,4);k.fill();}});
function textTex(txt,col,w,h,font,bg){return ctex(w,h,(k)=>{if(bg){k.fillStyle=bg;k.fillRect(0,0,w,h);}k.font=font;k.textAlign='center';k.textBaseline='middle';k.lineWidth=6;k.strokeStyle='rgba(0,0,0,.6)';k.strokeText(txt,w/2,h/2+2);k.fillStyle=col;k.fillText(txt,w/2,h/2+2);});}
// reflets de ville pour la peinture
const ENV=new T.CubeTexture([0,1,2,3,4,5].map(i=>{const c=document.createElement('canvas');c.width=c.height=128;const k=c.getContext('2d');
  if(i===2){k.fillStyle='#04050a';k.fillRect(0,0,128,128);const g=k.createRadialGradient(64,64,0,64,64,60);g.addColorStop(0,'#3a2a1a');g.addColorStop(1,'#04050a');k.fillStyle=g;k.fillRect(0,0,128,128);}
  else if(i===3){k.fillStyle='#120e0b';k.fillRect(0,0,128,128);}
  else{const g=k.createLinearGradient(0,0,0,128);g.addColorStop(0,'#05060b');g.addColorStop(.5,'#2a1d12');g.addColorStop(.62,'#0b0b0e');g.addColorStop(1,'#0a0a0c');k.fillStyle=g;k.fillRect(0,0,128,128);
    for(let n=0;n<55;n++){k.fillStyle=rnd()<.75?'#ffb347':'#9fe9df';k.globalAlpha=.3+rnd()*.7;k.fillRect(rnd()*128,30+rnd()*48,1+rnd()*3,1+rnd()*2);}k.globalAlpha=1;}
  return c;}));ENV.needsUpdate=true;

/* ---------- matériaux ---------- */
const MC={};const M=(k,f)=>MC[k]||(MC[k]=f());
/* ---------- style « BD néon encrée » : lumière en aplats, contours à l'encre ---------- */
let INK=true;try{INK=localStorage.getItem('heatrun-style')!=='classic';}catch(e){}
/* ---------- style « dessin » : noir et blanc encré sur papier, le rouge seul garde sa couleur ---------- */
const DRAW=DRAW0;
const DRAW_SHADER={uniforms:{tDiffuse:{value:null},tDepth:{value:null},cn:{value:.1},cf:{value:600},dbg:{value:0},res:{value:new T.Vector2(1280,720)},time:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform sampler2D tDepth;uniform float cn,cf,dbg;
  float W(vec2 uv){float d=texture2D(tDepth,uv).x;return -((cf-cn)*d-cf)/(cn*cf);}uniform vec2 res;uniform float time;varying vec2 vUv;
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
  float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
  float L(vec2 uv){return lu(texture2D(tDiffuse,uv).rgb);}
  void main(){
    {vec4 c4=texture2D(tDiffuse,vUv);if(c4.a<.5){gl_FragColor=vec4(c4.rgb,1.);return;}}
    vec2 px=gl_FragCoord.xy,tx=1./res;
    // le trait tremble un peu, et change par à-coups comme une animation dessinée (4 images/s)
    float fr=floor(time*4.);
    vec2 wob=(vec2(vn(px*.03+fr*7.1),vn(px*.03+31.7+fr*3.3))-.5)*.7*tx;
    vec2 uv=vUv+wob;
    vec3 c=texture2D(tDiffuse,uv).rgb;float l=lu(c);
    // contours au crayon (Sobel sur la luminosité, deux épaisseurs)
    float red0=smoothstep(.3,.6,(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)))/max(max(c.r,max(c.g,c.b)),1e-3))*step(c.g*2.,c.r);
    // contours : Sobel sur une image adoucie, trait net
    float e=0.;for(int k=1;k<=1;k++){vec2 d=tx*float(k);
      float a=L(uv+vec2(-d.x,d.y)),b=L(uv+vec2(0,d.y)),cc=L(uv+d),dd=L(uv-vec2(d.x,0)),ff=L(uv+vec2(d.x,0)),g=L(uv-d),h=L(uv-vec2(0,d.y)),ii=L(uv+vec2(d.x,-d.y));
      float gx=-a-2.*dd-g+cc+2.*ff+ii,gy=a+2.*b+cc-g-2.*h-ii;e=max(e,sqrt(gx*gx+gy*gy));}
    // traits « Freestyle » : bords et plis des formes 3D, lus dans la profondeur (1/z est linéaire sur un plan)
    float w0=W(uv),wl=W(uv-vec2(tx.x,0)),wr=W(uv+vec2(tx.x,0)),wd=W(uv-vec2(0,tx.y)),wu=W(uv+vec2(0,tx.y));
    float lap=max(abs(wl+wr-2.*w0),abs(wd+wu-2.*w0))/max(w0,1e-6);
    float gd=max(abs(wr-wl),abs(wu-wd))/max(w0,1e-6);
    float ge=max(smoothstep(.0015,.005,lap),smoothstep(.12,.3,gd));
    // trait épais (≈2,5 px) sur la silhouette des voitures et objets, comme le trait Freestyle des décors cuits
    vec2 t2=tx*2.;float s0=W(uv),sl=W(uv-vec2(t2.x,0)),sr=W(uv+vec2(t2.x,0)),sd=W(uv-vec2(0,t2.y)),su=W(uv+vec2(0,t2.y));
    float sil=smoothstep(.1,.22,max(max(abs(sl-s0),abs(sr-s0)),max(abs(sd-s0),abs(su-s0)))/max(s0,1e-6));
    float edge=max(max(smoothstep(.22,.42,e)*(1.-.6*red0),ge),sil)*.95;
    if(dbg>.5){gl_FragColor=vec4(vec3(1.-ge),1.);return;}
    // échelle de valeurs franche, comme le rendu Blender : papier / gris clair / gris moyen hachuré / gris foncé / presque noir
    float t=l+(vn(px*.01+fr*.3)-.5)*.02;
    vec2 q=px;float hp=max(4.,res.y/180.);
    float h1=clamp(1.-smoothstep(.0,.22,abs(fract((q.x+q.y)/hp)-.5)*2.-.78),0.,1.);
    float h2=clamp(1.-smoothstep(.0,.22,abs(fract((q.x-q.y)/(hp*.9))-.5)*2.-.8),0.,1.);
    vec3 paper=vec3(.922,.902,.851)*(.985+.015*h21(px));
    vec3 ink3=vec3(.031,.031,.035);
    float b1=smoothstep(.62,.58,t),b2=smoothstep(.4,.36,t),b3=smoothstep(.17,.14,t),b4=smoothstep(.075,.06,t);
    float fill=mix(1.,.8,b1);fill=mix(fill,.6,b2);fill=mix(fill,.36,b3);fill=mix(fill,.17,b4);
    vec3 g=paper*fill;
    // hachures : simples sur le gris clair, croisées sur le gris moyen et le gris foncé, juste un peu plus sombres que le fond
    float hs=b1*(1.-b2)*h1*.3+b2*(1.-b4)*max(h1,h2)*.42;
    g*=1.-hs;
    g=mix(g,ink3,edge);
    float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sat=(mx-mn)/max(mx,1e-3);
    float red=smoothstep(.18,.38,sat)*smoothstep(.04,.12,mx);
    // teinte d'origine, valeur dessinée : la couleur se pose comme un feutre sur le dessin
    // couleur posée comme un lavis sur le papier, ombrée par paliers de hachures comme dans Blender
    vec3 hue=c/max(mx,1e-3);vec3 acc=mix(paper,hue*.95,.72);
    float a1=smoothstep(.42,.38,mx),a2=smoothstep(.22,.18,mx),a3=smoothstep(.07,.05,mx);
    acc*=mix(1.,.82,a1);acc=mix(acc,ink3,a1*(1.-a2)*h1*.55);acc=mix(acc,ink3,a2*max(h1,h2)*.7);acc=mix(acc,acc*.35,a2);acc=mix(acc,ink3*1.5,a3);
    acc=mix(acc,ink3,edge);
    gl_FragColor=vec4(mix(g,acc,red),1.);}`};
const INKSNAP=`vec3 inkD=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
  float inkB=max(.03,dot(diffuseColor.rgb,vec3(.3,.59,.11)));float inkL=dot(inkD,vec3(.3,.59,.11))/inkB;
  float inkS=inkL<.12?.16:inkL<.45?.4:inkL<1.1?.85:1.3;inkD*=inkS/max(inkL,1e-3);`;
// plusieurs retouches de shader sur un même matériau (encre + courbure de la piste) : on les enchaîne au lieu de s'écraser
function addPatch(m,name,fn){const P=m.userData.patchFns||(m.userData.patchFns={});P[name]=fn;
  m.onBeforeCompile=sh=>{for(const k of Object.keys(P).sort())P[k](sh);};m.customProgramCacheKey=()=>Object.keys(P).sort().join('+')+m.type;m.needsUpdate=true;}
function inkMat(m){if(!m||m.userData.ink)return;m.userData.ink=1;if(!(m.isMeshLambertMaterial||m.isMeshPhongMaterial))return;
  const ph=m.isMeshPhongMaterial;
  addPatch(m,'ink',sh=>{const f=sh.fragmentShader;
    const a=ph?'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;'
             :'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
    if(f.indexOf(a)<0)return;
    sh.fragmentShader=f.replace(a,INKSNAP+(ph?'vec3 inkP=reflectedLight.directSpecular+reflectedLight.indirectSpecular;inkP*=step(.22,dot(inkP,vec3(.33)))*1.4;vec3 outgoingLight=inkD+inkP+totalEmissiveRadiance;'
                                           :'vec3 outgoingLight=inkD+totalEmissiveRadiance;'));});}
const ACC=m=>{m.userData.accent=1;return m;};
function drawMat(m){if(!m||m.userData.drawn||m.userData.accent)return;m.userData.drawn=1;
  const gr=c=>{if(!c)return;const l=c.r*.3+c.g*.59+c.b*.11;c.setRGB(l,l,l);};gr(m.color);gr(m.emissive);gr(m.specular);
  // textures et couleurs de sommets : passées en gris dans le shader, pour que seul ce qui est marqué « accent » reste en couleur
  if((m.map&&m.map!==GLOW)||m.vertexColors||m.emissiveMap){const tr=m.transparent||m.alphaTest>0;addPatch(m,'draw',sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#ifdef USE_EMISSIVEMAP\n\ttotalEmissiveRadiance*=emissiveMapTexelToLinear(texture2D(emissiveMap,vUv,9.)).rgb;\n#endif\n\ttotalEmissiveRadiance=vec3(dot(totalEmissiveRadiance,vec3(.3,.59,.11)));').replace('#include <map_fragment>',m.map&&!tr?'#ifdef USE_MAP\n\tvec4 texelColor=mapTexelToLinear(texture2D(map,vUv,9.));diffuseColor.rgb*=vec3(dot(texelColor.rgb,vec3(.3,.59,.11)));\n#endif':'#include <map_fragment>')
      .replace('#include <color_fragment>','#include <color_fragment>\n\t'+(tr&&m.map?'diffuseColor.rgb=vec3(step(.45,dot(diffuseColor.rgb,vec3(.3,.59,.11)))*.9+.05);':'diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11)));'));});}}
function inkScene(root,v){if(v)v.lights=[];root.traverse(o=>{if(v&&o.isLight)v.lights.push(o);if(!o.material)return;
  if(DRAW&&v&&v.shadow&&o.isMesh&&!o.isInstancedMesh&&!Array.isArray(o.material)){const m=o.material,solid=!m.transparent&&!m.isMeshBasicMaterial;o.receiveShadow=solid;o.castShadow=solid&&!o.userData.out;if(o.castShadow){const d=shadowDepthFor(m);if(d)o.customDepthMaterial=d;}}const ms=Array.isArray(o.material)?o.material:[o.material];
  if(DRAW)ms.forEach(drawMat);if(o.isMesh)ms.forEach(inkMat);});}
const OUTM=new T.MeshBasicMaterial({color:0x07050c,side:T.BackSide});
function inkOutline(g,w){w=w||.035;const list=[];g.traverse(o=>{if(o.isMesh&&o.material&&!Array.isArray(o.material)&&!o.material.transparent&&!o.material.isMeshBasicMaterial&&!o.userData.out)list.push(o);});
  for(const o of list){const ge=o.geometry;if(!ge)continue;if(!ge.boundingBox)ge.computeBoundingBox();const bb=ge.boundingBox,sz=new T.Vector3(),c=new T.Vector3();bb.getSize(sz);bb.getCenter(c);
    const sc=new T.Vector3(1+2*w/Math.max(sz.x,.04),1+2*w/Math.max(sz.y,.04),1+2*w/Math.max(sz.z,.04));
    const ol=new T.Mesh(ge,OUTM);ol.userData.out=1;ol.scale.copy(sc);ol.position.set(c.x*(1-sc.x),c.y*(1-sc.y),c.z*(1-sc.z));ol.renderOrder=-1;o.add(ol);}}
const mGlass=()=>M('glass',()=>new T.MeshPhongMaterial({color:0x07090f,shininess:140,specular:0xaaaaaa,envMap:ENV,reflectivity:.7,combine:T.MixOperation}));
const mTire=()=>M('tire',()=>new T.MeshLambertMaterial({color:0x0a0a0c}));
const mRim=()=>M('rim',()=>new T.MeshPhongMaterial({color:0xc8ccd6,shininess:90,specular:0xffffff,envMap:ENV,reflectivity:.5,combine:T.MixOperation}));
const mHead=()=>M('head',()=>new T.MeshBasicMaterial({color:0xfff1c4}));
const mTail=()=>M('tail',()=>{const m=new T.MeshBasicMaterial({color:0xff1f33});m.userData.accent=1;return m;});
const mDark=()=>M('dark',()=>new T.MeshLambertMaterial({color:0x101114}));
const mChrome=()=>M('chrome',()=>new T.MeshPhongMaterial({color:0x8a8e98,shininess:120,specular:0xffffff,envMap:ENV,reflectivity:.8,combine:T.MixOperation}));
const mWhite=()=>M('white',()=>new T.MeshPhongMaterial({color:0xeeeeee,shininess:60}));
const mAmber=()=>M('amber',()=>new T.MeshBasicMaterial({color:0xffa31a}));
const mWalk=()=>M('walk',()=>new T.MeshPhongMaterial({color:0x2a2b31,shininess:30,specular:0x222222}));
const mEdge=()=>M('edge',()=>new T.MeshBasicMaterial({color:0xd8d2c0}));
const mDash=()=>M('dash',()=>new T.MeshBasicMaterial({color:0xbfc2c8}));
const mPole=()=>M('pole',()=>new T.MeshLambertMaterial({color:0x2a2c33}));
function paintMat(col){const c=new T.Color(col),h={};c.getHSL(h);c.setHSL(h.h,Math.min(h.s,.85),Math.min(h.l,.42));// teinte gardée, pas de peinture « fluo » qui sature la lumière
  return new T.MeshPhongMaterial({color:c,shininess:90,specular:0x4a4a4a,envMap:ENV,reflectivity:.2,combine:T.MixOperation});}

// style dessin : traînées rouges des feux arrière sur le bitume mouillé (bandes cassées, en fondu, sans contour)
const WET=ctex(64,256,(k,w,h)=>{k.clearRect(0,0,w,h);let sd=7;const r=()=>(sd=(sd*9301+49297)%233280)/233280;
  for(let i=0;i<9;i++){const x=6+r()*52,lw=2+r()*5;let y=0;while(y<h){const len=8+r()*40,gap=3+r()*14;const a=(1-y/h)*(.55+r()*.45);
    k.fillStyle=`rgba(215,12,16,${Math.min(1,a*1.3).toFixed(3)})`;k.fillRect(x+(r()-.5)*2,y,lw,len);y+=len+gap;}}});
// traînées des feux arrière : invisibles à l'arrêt, elles s'allongent quand la voiture va vite (vitesse mesurée au rendu)
const TAILT=ctex(128,16,(k,w,h)=>{const g=k.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(255,40,50,0)');g.addColorStop(.75,'rgba(255,40,50,.55)');g.addColorStop(1,'rgba(255,90,90,1)');k.fillStyle=g;k.fillRect(0,h*.3,w,h*.4);});
function tailTrail(g,xr,W,y){const m=ACC(new T.MeshBasicMaterial({map:TAILT,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
  const ge=M('tailG',()=>{const q=new T.PlaneGeometry(1,.22);q.translate(-.5,0,0);return q;}),ge2=M('tailG2',()=>{const q=new T.PlaneGeometry(1,.22);q.translate(-.5,0,0);q.rotateX(Math.PI/2);return q;});
  const wp=new T.Vector3(),parts=[];
  const upd=()=>{const ud=g.userData,now=performance.now();if(ud._tt===now)return;const dtt=ud._tt?(now-ud._tt)/1000:0;ud._tt=now;g.getWorldPosition(wp);
    let v=0;if(ud._tp&&dtt>0&&dtt<.5){v=wp.distanceTo(ud._tp)/dtt;if(v>140)v=0;}ud._tp=(ud._tp||new T.Vector3()).copy(wp);if(ud.trailV!=null)v=ud.trailV;ud._tv=(ud._tv||0)+(v-(ud._tv||0))*Math.min(1,dtt*6);
    const k=Math.max(0,Math.min(1,(ud._tv-12)/14)),len=.2+Math.min(3,ud._tv*.06);m.opacity=k*.65;for(const p of parts)p.scale.x=len;};
  for(const z of[-1,1])for(const q of[ge]){const p=new T.Mesh(q,m);p.position.set(xr-.02,y,z*(W*.36));p.renderOrder=3;p.onBeforeRender=upd;p.frustumCulled=false;g.add(p);parts.push(p);}}
// phares : deux faisceaux en triangle (cônes ouverts) qui partent des phares vers l'avant
function carBeams(m){const L=m.userData.L||4,W=m.userData.W||1.9;
  // triangle de lumière posé au sol devant chaque phare (pas de volume dans l'air)
  const ge=M('beamG2',()=>{const q=new T.BufferGeometry(),D=7.5,S=1.35;
    q.setAttribute('position',new T.Float32BufferAttribute([0,0,0, D,0,-S, D,0,S],3));
    q.setAttribute('color',new T.Float32BufferAttribute([.55,.53,.47, 0,0,0, 0,0,0],3));return q;});
  const mt=M('beamM2',()=>new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));
  for(const z of[-1,1]){const c=new T.Mesh(ge,mt);c.position.set(L/2-.1,.04,z*W*.3);c.renderOrder=2;m.add(c);}return m;}
function $tc(t){const s=Math.floor(t),p=n=>String(n).padStart(2,'0');return '23:47:'+p(12+s)+':'+p(Math.floor((t%1)*24));}
function glowSprite(col,s,op){const m=new T.Sprite(new T.SpriteMaterial({map:GLOW,color:col,transparent:true,opacity:op==null?1:op,blending:T.AdditiveBlending,depthWrite:false}));m.scale.set(s,s,1);return m;}
function glowDecal(col,w,d,op){const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:GLOW,color:col,transparent:true,opacity:op,blending:T.AdditiveBlending,depthWrite:false}));m.rotation.x=-Math.PI/2;return m;}
function box(w,h,d,m,x,y,z){const o=new T.Mesh(new T.BoxGeometry(w,h,d,w>3?Math.min(120,Math.ceil(w/2)):1,1,d>20?Math.min(40,Math.ceil(d/6)):1),m);o.position.set(x||0,y||0,z||0);return o;}

/* ---------- voitures (avant = +x) : carrosseries galbées, kits « tuning » ---------- */
const SPEC={
  std:   {L:3.75,W:1.8, H:.5, b0:.24,wr:.34,nose:.42,cab:[1.35,.38,-.25,.58,.45],duck:.02,tum:.12},
  muscle:{L:4.15,W:1.9, H:.56,b0:.25,wr:.35,nose:.62,cab:[1.25,.36,-.65,.52,.45],duck:.04,tum:.08},
  coupe: {L:3.85,W:1.78,H:.46,b0:.22,wr:.33,nose:.36,cab:[1.15,.33,-.35,.62,.85],duck:.06,tum:.14},
  pickup:{L:4.35,W:2.0, H:.7, b0:.42,wr:.42,nose:.82,cab:[1.25,.55,.55,.25,.08],duck:0,tum:.06},
  ghost: {L:4.25,W:1.84,H:.5, b0:.23,wr:.34,nose:.4,cab:[1.7,.38,-.25,.52,.5],duck:.02,tum:.1},
  nitro: {L:3.35,W:1.74,H:.54,b0:.25,wr:.33,nose:.42,cab:[1.45,.44,-.4,.52,.15],duck:0,tum:.12},
  super: {L:4.25,W:2.0, H:.42,b0:.2, wr:.33, nose:.22,cab:[1.15,.28,-.25,.78,.8],duck:.08,tum:.18}};
// modèles Blender : gabarit de secours (avant chargement, fantômes) pris sur la voiture codée la plus proche
SPEC.roadster=SPEC.coupe;SPEC.brutus=SPEC.muscle;SPEC.hatch=SPEC.std;SPEC.mini4x4=SPEC.pickup;SPEC.bulle=SPEC.nitro;SPEC.taxi=SPEC.ghost;SPEC.camionnette=SPEC.pickup;SPEC.bombee=SPEC.coupe;SPEC.bus=SPEC.pickup;SPEC.citadine=SPEC.nitro;SPEC.monospace=SPEC.pickup;SPEC['break']=SPEC.ghost;SPEC.carree=SPEC.carree||SPEC.std;
const DECAL={};
function decalTex(kind,col){const k=kind+col;if(DECAL[k])return DECAL[k];
  const t=ctex(512,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle=col;g.strokeStyle=col;
    if(kind==='heat'){g.font='italic 900 74px Arial';g.textBaseline='middle';g.fillText('HEAT',150,62);for(let i=0;i<3;i++){g.beginPath();g.moveTo(20+i*30,110);g.lineTo(60+i*30,14);g.lineTo(78+i*30,14);g.lineTo(38+i*30,110);g.fill();}g.fillRect(150,100,330,10);}
    else if(kind==='zig'){g.lineWidth=12;g.beginPath();g.moveTo(0,90);for(let x=0;x<=512;x+=64)g.lineTo(x,(x/64)%2?36:90);g.stroke();g.lineWidth=4;g.beginPath();g.moveTo(0,112);g.lineTo(512,112);g.stroke();}
    else if(kind==='pin'){g.fillRect(0,40,512,6);g.fillRect(0,54,420,3);}
    else if(kind==='num'){g.beginPath();g.arc(256,64,52,0,7);g.fill();g.globalCompositeOperation='destination-out';g.font='900 64px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('01',256,68);g.globalCompositeOperation='source-over';g.fillRect(0,58,180,10);g.fillRect(332,58,180,10);}
    else if(kind==='band'){g.fillRect(0,30,512,46);g.globalCompositeOperation='destination-out';for(let x=-40;x<512;x+=70){g.beginPath();g.moveTo(x,76);g.lineTo(x+30,76);g.lineTo(x+60,30);g.lineTo(x+30,30);g.fill();}g.globalCompositeOperation='source-over';}
    else if(kind==='turbo'){g.font='italic 900 60px Arial';g.textBaseline='middle';g.fillText('TURBO',40,64);g.fillRect(250,56,240,8);}
    else if(kind==='plate'){g.fillStyle='#f2f2ea';g.fillRect(0,0,w,h);g.fillStyle='#14161c';g.font='bold 86px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('HR·77·N',256,68);g.lineWidth=8;g.strokeStyle='#14161c';g.strokeRect(6,6,w-12,h-12);}
  });return DECAL[k]=t;}
function decal(tex,w,h,op){return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshPhongMaterial({map:tex,shininess:60,specular:0x333333,transparent:true,opacity:op==null?1:op,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));}
function contrast(col){const c=new T.Color(col);return (c.r*.3+c.g*.59+c.b*.11)>.55?'#111318':'#f4f4f4';}
function creased(geo,ang){if(geo.index)geo=geo.toNonIndexed();const p=geo.attributes.position.array,n=p.length/9,fn=new Float32Array(n*3),map=new Map(),c=Math.cos(ang||.7);
  const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();
  for(let f=0;f<n;f++){A.fromArray(p,f*9);B.fromArray(p,f*9+3);C.fromArray(p,f*9+6);B.sub(A);C.sub(A);B.cross(C);const l=B.length()||1;fn[f*3]=B.x/l;fn[f*3+1]=B.y/l;fn[f*3+2]=B.z/l;
    for(let k=0;k<3;k++){const i=f*9+k*3,key=Math.round(p[i]*500)+'|'+Math.round(p[i+1]*500)+'|'+Math.round(p[i+2]*500);let L=map.get(key);if(!L)map.set(key,L=[]);L.push(f);}}
  const nr=new Float32Array(p.length);
  for(let f=0;f<n;f++)for(let k=0;k<3;k++){const i=f*9+k*3,key=Math.round(p[i]*500)+'|'+Math.round(p[i+1]*500)+'|'+Math.round(p[i+2]*500);let x=0,y=0,z=0;
    for(const g of map.get(key)){const d=fn[f*3]*fn[g*3]+fn[f*3+1]*fn[g*3+1]+fn[f*3+2]*fn[g*3+2];if(d>c){x+=fn[g*3];y+=fn[g*3+1];z+=fn[g*3+2];}}
    const l=Math.hypot(x,y,z)||1;nr[i]=x/l;nr[i+1]=y/l;nr[i+2]=z/l;}
  geo.setAttribute('normal',new T.BufferAttribute(nr,3));return geo;}
function deform(geo,fn,ang){const p=geo.attributes.position;for(let i=0;i<p.count;i++){const v=fn(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,v[0],v[1],v[2]);}p.needsUpdate=true;return creased(geo,ang);}
function extr(sh,depth,bev,segs){const d=depth-2*bev;const g=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:segs||3,steps:1,curveSegments:8});g.translate(0,0,-d/2);return g;}
function prof(pts,depth,mat,bev){const sh=new T.Shape();pts.forEach((p,i)=>i?sh.lineTo(p[0],p[1]):sh.moveTo(p[0],p[1]));return new T.Mesh(extr(sh,depth,bev,2),mat);}
const mCarbon=()=>M('carbon',()=>new T.MeshPhongMaterial({color:0x15161a,shininess:90,specular:0x555555}));
const mMesh=()=>M('ic',()=>new T.MeshPhongMaterial({color:0x9aa0aa,shininess:60,specular:0xffffff,map:ctex(64,32,(k)=>{k.fillStyle='#777';k.fillRect(0,0,64,32);k.fillStyle='#ccc';for(let y=2;y<32;y+=4)k.fillRect(0,y,64,2);})}));
const mDRL=()=>M('drl',()=>new T.MeshBasicMaterial({color:0xe8f4ff}));
function makeWheel(r,tw,rimMat,style,cal,side){
  const w=new T.Group(),sp=new T.Group();sp.rotation.x=Math.PI/2;w.add(sp);w.userData.sp=sp;
  const tire=new T.Mesh(new T.CylinderGeometry(r,r,tw,22),mTire());sp.add(tire);
  const s=side;   // +1 : face extérieure vers +z ; en local (axe y), extérieur = -y quand side=+1
  const out=s*(tw/2+.004);
  const lip=new T.Mesh(new T.CylinderGeometry(r*.78,r*.78,.02,22),rimMat);lip.position.y=out;sp.add(lip);
  const dish=new T.Mesh(new T.CylinderGeometry(r*.66,r*.66,.022,22),mDark());dish.position.y=out+s*.004;sp.add(dish);
  const n=style==='mesh'?10:style==='deep'?6:5;
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=new T.Mesh(new T.BoxGeometry(style==='mesh'?.022:.05,.02,r*.62),rimMat);b.position.set(Math.cos(a)*r*.33,out+s*.008,Math.sin(a)*r*.33);b.rotation.y=-a+Math.PI/2;sp.add(b);}
  const cap=new T.Mesh(new T.CylinderGeometry(r*.13,r*.13,.03,10),rimMat);cap.position.y=out+s*.012;sp.add(cap);
  if(cal){const c=box(.16,.12,.05,cal,0,0,0);c.position.set(r*.38,r*.28,s*(tw/2-.03));c.rotation.z=-.6;w.add(c);}
  return w;}
/* ---------- voitures modélisées dans Blender (.glb) ----------
   Conventions : +Y en haut, avant vers +X, origine au sol ; roues Wheel_FL/FR/RL/RR (origine au moyeu) ;
   matériaux Paint (remplacé par la couleur du jeu), Glass, Carbon, Chrome, Head, Tail, FlameCore, Tire, Rim. */
const GLB={carree:{url:'modeles/carree.glb',scene:null},roadster:{url:'modeles/roadster.glb',scene:null},brutus:{url:'modeles/brutus.glb',scene:null},pickup:{url:'modeles/pickup.glb',scene:null},hatch:{url:'modeles/hatch.glb',scene:null},mini4x4:{url:'modeles/mini4x4.glb',scene:null},bulle:{url:'modeles/bulle.glb',scene:null},taxi:{url:'modeles/taxi.glb',scene:null},camionnette:{url:'modeles/camionnette.glb',scene:null},bombee:{url:'modeles/bombee.glb',scene:null},bus:{url:'modeles/bus.glb',scene:null},citadine:{url:'modeles/citadine.glb',scene:null},monospace:{url:'modeles/monospace.glb',scene:null},'break':{url:'modeles/break.glb',scene:null},patrouille:{url:'modeles/patrouille.glb',scene:null},banalisee:{url:'modeles/banalisee.glb',scene:null},fourgon:{url:'modeles/fourgon.glb',scene:null},n1:{url:'modeles/n1.glb',scene:null}};let COPN=0;let GLBV=0;
// décors « cuits » dans Blender (piste 2) disponibles : modeles/decor/<nom>_dessin.glb ; bitumes : img/bitume_dessin_<monde>.png
const COOKED=new Set(['abri_vanne','barrage_loin_a','barrage_loin_b','barrage_proche','bollard','boulevard_loin_a','boulevard_loin_b','boulevard_proche','cargo_milieu_a','cargo_milieu_b','cargo_poupe','cargo_proue','corniche_loin_a','corniche_loin_b','corniche_proche','docks_loin_a','docks_loin_b','docks_proche','express_loin_a','express_loin_b','express_proche','grue_portique','indus_loin_a','indus_loin_b','indus_proche','metro_loin_a','metro_loin_b','metro_rame','montagne_loin_a','montagne_loin_b','montagne_proche','passerelle','phare','pin_parasol','pont_loin_a','pont_loin_b','pont_proche','pont_pylone','rocher_a','rocher_b','rocher_c','sapin','sapin_neige','tete_station','tour_prise_eau','tunnel_loin_a','tunnel_loin_b','tunnel_portail','tunnel_proche','ville_loin_a','ville_loin_b','ville_proche']),COOKBIT=['port','centre','hauteurs'];
function loadGLB(){if(!T.GLTFLoader)return;const ld=new T.GLTFLoader();
  if(DRAW)for(const k in DEC)if(COOKED.has(k))DEC[k].url=DEC[k].url.replace(/\.glb$/,'_dessin.glb');
  GLD=ld;if(!DRAW)for(const k in DEC)decLoad(k);
  for(const k in GLB)ld.load(GLB[k].url,gl=>{GLB[k].scene=gl.scene;GLBV++;try{liveDone(k);}catch(e){console.error(e);}try{onGLB();}catch(e){console.error(e);}try{window.dispatchEvent(new Event('g3cars'));}catch(e){}},undefined,e=>console.warn('Heat Run : modèle '+k+' introuvable',e));}
let onGLB=()=>{};
// décors : en style dessin, seuls ceux du monde en cours sont chargés (les textures cuites sont lourdes pour la carte graphique)
let GLD=null;const DECZ={docks:['docks_loin_a','docks_loin_b','docks_proche','grue_portique','passerelle','bollard'],cargo:['cargo_poupe','cargo_milieu_a','cargo_milieu_b','cargo_proue','docks_proche','bollard']};
let decPend=0;
// quand les derniers décors attendus arrivent pendant une course, la piste est reconstruite une fois avec eux
function decDone(){if(--decPend>0)return;if(DRAW&&race.v&&race.T)race.T=null;}
function decLoad(k){const d=DEC[k];if(!d||d.scene||d.busy||!GLD)return;d.busy=1;decPend++;GLD.load(d.url,gl=>{d.busy=0;d.scene=gl.scene;decDone();},undefined,e=>{d.busy=0;console.warn('décor '+k+' introuvable',e);decDone();});}
function decFree(k){const d=DEC[k];if(!d||!d.scene)return;d.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
    ms.forEach(m=>{const c=DECM['C'+m.name];if(c){if(c.map)c.map.dispose();c.dispose();delete DECM['C'+m.name];}for(const t of['map','emissiveMap'])if(m[t])m[t].dispose();m.dispose();});});d.scene=null;}
function useZones(kinds){if(!DRAW)return;const need=new Set();for(const z of kinds)(DECZ[z]||[...(DSET[z]||[]),...(DEXTRA[z]||[])]).forEach(k=>need.add(k));
  for(const k in DEC){if(need.has(k))decLoad(k);else decFree(k);}}
/* ---------- décors modélisés dans Blender (.glb) : tranches de 10,4 m (2 cases), origine au bord de la route ---------- */
// lot 2 : [loin A, loin B, proche] par quartier, et profondeur des tranches côté loin / côté proche
const DSET={indus:['indus_loin_a','indus_loin_b','indus_proche'],pont:['pont_loin_a','pont_loin_b','pont_proche'],ville:['ville_loin_a','ville_loin_b','ville_proche'],
  boulevard:['boulevard_loin_a','boulevard_loin_b','boulevard_proche'],metro:['metro_loin_a','metro_loin_b','ville_proche'],tunnel:['tunnel_loin_a','tunnel_loin_b','tunnel_proche'],express:['express_loin_a','express_loin_b','express_proche'],
  corniche:['corniche_loin_a','corniche_loin_b','corniche_proche'],montagne:['montagne_loin_a','montagne_loin_b','montagne_proche'],barrage:['barrage_loin_a','barrage_loin_b','barrage_proche']};
const DFAR={indus:14.1,pont:2.1,ville:12.7,boulevard:13.7,metro:9,tunnel:1.6,express:6,corniche:5.8,montagne:9.1,barrage:7.4},
      DNEAR={indus:3.6,pont:2.1,ville:3.3,boulevard:3.3,metro:3.3,tunnel:1.6,express:6,corniche:9.2,montagne:7.1,barrage:1.6};
const DEXTRA={metro:['metro_rame','tete_station'],pont:['pont_pylone'],tunnel:['tunnel_portail'],corniche:['phare','pin_parasol','rocher_a','rocher_b','rocher_c'],
  montagne:['sapin','sapin_neige','rocher_a','rocher_b','rocher_c'],barrage:['tour_prise_eau','abri_vanne','sapin','rocher_b']};
const decZoneOK=k=>DSET[k]&&decOK(...DSET[k],...(DEXTRA[k]||[]));
const DEC={};['docks_loin_a','docks_loin_b','docks_proche','grue_portique','passerelle','bollard','cargo_poupe','cargo_milieu_a','cargo_milieu_b','cargo_proue',...new Set([...Object.values(DSET).flat(),...Object.values(DEXTRA).flat()])].forEach(k=>DEC[k]={url:'modeles/decor/'+k+'.glb',scene:null});
const decOK=(...ks)=>ks.every(k=>DEC[k]&&DEC[k].scene);
let DECFIX=true,DECLIT=.3;const DECM={},EDGES=new Map(),INKL=new T.LineBasicMaterial({color:0x07050c});
// matériaux Blender -> matériaux du jeu (ombrage en aplats « encre ») ; arêtes vives tracées en lignes d'encre
const INKM=new T.MeshBasicMaterial({color:0x07050c});INKM.visible=!DRAW;// style dessin : pas de coque d'encre épaisse, les traits fins viennent du filtre
function decMat(om,o){const nm=om&&om.name||'';
  // piste 2 : décor dessiné et « cuit » dans Blender, affiché tel quel, sans lumière ni filtre (alpha 0 = le filtre le saute)
  if(om&&om.emissiveMap&&/_dessin$/.test(nm)){const k='C'+nm;return DECM[k]||(DECM[k]=cookedMat(om.emissiveMap));}
  // version BD : coque d'encre (normales inversées, face avant) et textures dessinées à la main
  if(nm==='Ink')return INKM;
  // textures lues telles quelles (comme nos textures dessinées en code) : sinon le décodage sRGB les assombrit et les sature
  // + une part de la texture en lumière propre (DECLIT), pour que les couleurs tiennent dans la nuit
  // néons et ampoules : allumés (sans ombrage) ; affiches, enseignes, lettres : un peu éclairées d'elles-mêmes
  if(om&&om.map&&(/^Bulb/.test(nm)||(om.emissive&&om.emissive.getHex()))){const k='E'+nm+om.map.uuid;return DECM[k]||(DECM[k]=(()=>{const t=om.map;t.encoding=T.LinearEncoding;t.anisotropy=8;t.needsUpdate=true;const m=new T.MeshBasicMaterial({map:t});m.name=nm;return m;})());}
  if(om&&om.map&&/^(Poster|Sign|Letter|Marquee)/.test(nm)){const k='P'+nm+om.map.uuid;return DECM[k]||(DECM[k]=(()=>{const t=om.map;t.encoding=T.LinearEncoding;t.anisotropy=8;t.needsUpdate=true;return new T.MeshLambertMaterial({map:t,emissive:new T.Color(.6,.6,.6),emissiveMap:t});})());}
  if(om&&om.map){const dm=o&&o.dim||1,k=nm+om.map.uuid+dm;return DECM[k]||(DECM[k]=(()=>{const t=om.map;if(DECFIX){t.encoding=T.LinearEncoding;t.anisotropy=8;t.needsUpdate=true;}
    return new T.MeshLambertMaterial({map:t,color:new T.Color(dm,dm,dm),emissive:new T.Color(DECLIT*dm,DECLIT*dm,DECLIT*dm),emissiveMap:DECLIT>0?t:null});})());}
  if(nm==='Paint'&&o&&o.paint)return M('decP'+o.paint,()=>new T.MeshLambertMaterial({color:new T.Color(o.paint)}));
  return DECM[nm]||(DECM[nm]=(()=>{const c=om&&om.color?om.color.clone().convertLinearToSRGB():new T.Color(0x777777);
    if(/^Lamp/.test(nm))return new T.MeshBasicMaterial({color:c});
    if(nm==='Glass')return new T.MeshPhongMaterial({color:c,shininess:120,specular:0x99aabb,transparent:true,opacity:.55});
    const e=om&&om.emissive&&om.emissive.getHex()?om.emissive.clone().convertLinearToSRGB():null;
    return /Rail|Steel|Yellow/.test(nm)?new T.MeshPhongMaterial({color:c,shininess:50,specular:0x333333,emissive:e||0}):new T.MeshLambertMaterial({color:c,emissive:e||0});})());}
function cookedMat(t){t.encoding=T.LinearEncoding;t.anisotropy=8;t.needsUpdate=true;const m=new T.MeshBasicMaterial({map:t,fog:false,side:T.DoubleSide});m.userData.accent=1;m.userData.cooked=1;
  addPatch(m,'cook',sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n\tgl_FragColor.a=0.;');});return m;}
function decClone(k,o){const src=DEC[k].scene.clone(true);const lines=[];let hull=false;src.traverse(n=>{if(n.isMesh&&n.material&&n.material.name==='Ink')hull=true;});
  src.traverse(n=>{if(!n.isMesh)return;n.material=Array.isArray(n.material)?n.material.map(m=>decMat(m,o)):decMat(n.material,o);
    if(INK&&!hull&&!(o&&o.noInk)&&!/_dessin$/.test(n.material&&n.material.name||'')){let eg=EDGES.get(n.geometry);if(!eg){eg=new T.EdgesGeometry(n.geometry,28);EDGES.set(n.geometry,eg);}lines.push([n,eg]);}});
  for(const [n,eg] of lines){const l=new T.LineSegments(eg,INKL);l.userData.out=1;n.add(l);}
  return src;}
// voitures des décors construits au démarrage : reconstruites dès que leur modèle Blender est chargé
const LIVE=[];
function liveCar(model,color,o){const w=new T.Group(),ud={};w.userData=ud;
  const build=()=>{if(ud._in)w.remove(ud._in);const c=makeCar(model,color,o);w.add(c);for(const k in ud)delete ud[k];Object.assign(ud,c.userData);ud._in=c;};
  build();if(GLB[model]&&!GLB[model].scene)LIVE.push({model,build});return w;}
function liveDone(k){for(let i=LIVE.length-1;i>=0;i--)if(LIVE[i].model===k){try{LIVE[i].build();}catch(e){console.error(e);}LIVE.splice(i,1);}}
const STREET=['pickup','hatch','mini4x4','bulle'],CIVIL=['taxi','camionnette','bombee','bus','citadine','monospace','break'];
const GLBMAT={Glass:()=>mGlass(),Carbon:()=>mCarbon(),Chrome:()=>mChrome(),Tire:()=>mTire(),Rim:()=>mRim(),Tail:()=>mTail(),Head:()=>mHead(),FlameCore:()=>mAmber()};
function makeGLBCar(src0,color,o){
  const g=new T.Group(),P=(o&&(o.keepPaint||o.cop))?paintMat(color):ACC(paintMat(color)),src=src0.clone(true);
  let red=null,blue=null;const own=m=>{const c=m.color?m.color.clone().convertLinearToSRGB():new T.Color(0x333333);return new T.MeshPhongMaterial({color:c,shininess:60,specular:0x333333});};
  const ownC={};src.traverse(n=>{if(n.isMesh){const om=n.material,nm=om&&om.name;
    if(nm==='LightRed'){if(!red){red=new T.MeshBasicMaterial({color:0xff2030});red.userData.accent=1;}n.material=red;}
    else if(nm==='LightBlue')n.material=blue||(blue=ACC(new T.MeshBasicMaterial({color:0x2050ff})));
    else if(nm==='Paint')n.material=o.keepPaint?(ownC.Paint||(ownC.Paint=own(om))):P;
    else if(nm==='Stripe')n.material=ownC.Stripe||(ownC.Stripe=ACC(own(om)));
    else if(GLBMAT[nm])n.material=GLBMAT[nm]();
    else n.material=ownC[nm]||(ownC[nm]=own(om));}});
  src.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(src),L=bb.max.x-bb.min.x,W=bb.max.z-bb.min.z,top=bb.max.y;
  const wheels=[];
  for(const k of['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']){const w0=src.getObjectByName(k);if(!w0)continue;
    // même montage que makeWheel : la roue tourne avec sp.rotation.y (axe de l'essieu), braque avec w.rotation.y
    const w=new T.Group(),sp=new T.Group(),inner=new T.Group();w.position.copy(w0.position);sp.rotation.x=Math.PI/2;inner.rotation.x=-Math.PI/2;
    w0.parent.remove(w0);w0.position.set(0,0,0);inner.add(w0);sp.add(inner);w.add(sp);w.userData.sp=sp;g.add(w);wheels.push(w);}
  g.add(src);
  tailTrail(g,bb.min.x,W,Math.max(.5,Math.min(.85,top*.55)));let glow=null;if(o.glow){glow=glowDecal(o.glow,L*1.4,W*2.3,.45);glow.position.y=.03;g.add(glow);}
  const shd=new T.Mesh(new T.PlaneGeometry(L*1.15,W*1.3),new T.MeshBasicMaterial({map:GLOW,color:0x000000,transparent:true,opacity:.85,depthWrite:false}));shd.rotation.x=-Math.PI/2;shd.position.y=.012;g.add(shd);
  g.userData={L,W,wheels,glow,bar:red&&blue?[red,blue]:null,paint:P,top};
  if(INK&&!DRAW)inkOutline(g);
  return g;}
function makeCar(model,color,o){
  if(o&&o.cop&&o.copm&&GLB[o.copm]&&GLB[o.copm].scene)return makeGLBCar(GLB[o.copm].scene,color,Object.assign({},o,{keepPaint:1}));
  if(o&&o.cop){const cops=(o.van?['fourgon']:['patrouille','banalisee','patrouille','fourgon']).filter(k=>GLB[k].scene);if(cops.length)return makeGLBCar(GLB[cops[(COPN++)%cops.length]].scene,color,Object.assign({},o,{keepPaint:1}));}
  if(GLB[model]&&GLB[model].scene)return makeGLBCar(GLB[model].scene,color,o||{});
  o=o||{};const S=SPEC[model]||SPEC.std,g=new T.Group(),P=(o.keepPaint||o.cop)?paintMat(color):ACC(paintMat(color)),parts=o.parts||[],has=p=>parts.includes(p);
  const {L,W,H,b0}=S,wide=has('chassis'),wr=S.wr*(has('pneus')?1.03:1),top=b0+H,yb=b0+.03;
  const [cl,ch,cx,fr,rk]=S.cab,wx=L/2-.78*(L/3.75)**.5,ar=wr+.035;
  // --- profil latéral avec passages de roues
  const sh=new T.Shape(),aa=Math.asin(Math.min(.99,(wr-yb)/ar));
  sh.moveTo(-L/2+.14,yb);
  for(const x of[-wx,wx]){sh.lineTo(x-ar*Math.cos(aa),yb);sh.absarc(x,wr,ar,Math.PI+aa,-aa,true);}
  sh.lineTo(L/2-.16,yb);sh.quadraticCurveTo(L/2+.02,yb,L/2+.02,yb+.1);
  const yN=b0+H*S.nose,xw=cx+cl/2+fr;
  sh.lineTo(L/2,yN-.04);sh.quadraticCurveTo(L/2-.02,yN,L/2-.12,yN+.01);
  sh.quadraticCurveTo(xw+(L/2-xw)*.35,top+.01,xw,top);
  const xr=-L/2+.22;
  if(model==='pickup'){sh.lineTo(-L/2,top);}
  else{sh.lineTo(xr,top+S.duck);sh.quadraticCurveTo(-L/2+.02,top+S.duck,-L/2+.01,top-.1);}
  sh.lineTo(-L/2,yb+.12);sh.quadraticCurveTo(-L/2,yb,-L/2+.14,yb);
  const bg=extr(sh,W,.06,3);
  const hw=W/2;
  deform(bg,(x,y,z)=>{const u=Math.max(0,Math.min(1,(y-(b0+H*.42))/(H*.62)));let k=1-S.tum*u*u;
    const fx=(x-(L/2-.75))/.75;if(fx>0)k*=1-.09*fx*fx;const rx=((-L/2+.5)-x)/.5;if(rx>0)k*=1-.05*rx*rx;return[x,y,z*k];});
  const body=new T.Mesh(bg,P);g.add(body);
  // passages de roues (intérieur sombre)
  for(const x of[-wx,wx])g.add(box(ar*1.9,ar*1.1,W-.5,mDark(),x,wr+.08,0));
  g.add(box(L-.4,.08,W-.3,mDark(),0,b0+.02,0));
  // --- habitacle vitré + toit
  const xf=xw,xrf=cx+cl/2-fr*.15,xrr=cx-cl/2+rk*.25,xb=cx-cl/2-rk;
  const cs=new T.Shape();cs.moveTo(xb,top-.02);cs.lineTo(xf,top-.02);cs.quadraticCurveTo(xf-(xf-xrf)*.45,top+ch*.78,xrf,top+ch);cs.lineTo(xrr,top+ch);cs.quadraticCurveTo(xb+(xrr-xb)*.4,top+ch*.85,xb,top-.02);
  const cw=W*(1-S.tum)-.12,tap=.24;
  const tg=(geo)=>deform(geo,(x,y,z)=>[x,y,z*(1-tap*Math.max(0,Math.min(1,(y-top)/ch)))]);
  const glass=has('plaques')?M('glassT',()=>new T.MeshPhongMaterial({color:0x020204,shininess:160,specular:0xcccccc,envMap:ENV,reflectivity:.85,combine:T.MixOperation})):mGlass();
  g.add(new T.Mesh(tg(extr(cs,cw,.03,2)),glass));
  const rs=new T.Shape();rs.moveTo(xrr-.03,top+ch-.03);rs.lineTo(xrf+.02,top+ch-.03);rs.lineTo(xrf-.04,top+ch+.035);rs.lineTo(xrr+.02,top+ch+.035);
  const roof=new T.Mesh(extr(rs,cw*(1-tap)+.04,.02,2),has('moteur')?mCarbon():P);g.add(roof);
  // montants de pare-brise
  for(const z of[-1,1]){const p=box(.06,ch*1.05,.05,P,0,0,0);p.position.set((xf+xrf)/2,top+ch/2,z*(cw/2)*(1-tap/2));p.rotation.z=Math.atan2(xf-xrf,ch);g.add(p);}
  // rétroviseurs
  for(const z of[-1,1])g.add(box(.14,.08,.12,P,xf-.12,top+.1,z*(cw/2+.08)));
  // --- face avant
  const fz=W/2-.3;
  g.add(box(.05,.14,W*.42,mDark(),L/2+.01,yb+.14,0));                                   // calandre basse
  if(has('radiateur')){g.add(box(.04,.13,W*.5,mMesh(),L/2+.025,yb+.14,0));for(const z of[-.22,.22])g.add(box(.26,.025,.2,mDark(),L/2-.55,yN+.02,z));}
  g.add(box(.26,.025,W*(wide?1.06:.94),mCarbon(),L/2-.05,yb-.005,0));                  // lame avant
  for(const z of[-1,1]){const hl=box(.05,.06,.42,mHead(),L/2-.02,yN-.05,z*fz);hl.rotation.y=z*.18;g.add(hl);
    g.add(box(.03,.018,.36,mDRL(),L/2+.005,yN-.11,z*fz));
    const gs=glowSprite(0xfff3d0,.9,.35);gs.position.set(L/2+.1,yN-.05,z*fz);g.add(gs);}
  // --- arrière
  const ty=model==='pickup'?top-.2:top-.07;
  g.add(box(.04,.035,W*.86,mTail(),-L/2-.005,ty,0));
  for(const z of[-1,1])g.add(box(.05,.08,.34,mTail(),-L/2-.01,ty-.04,z*(W/2-.3)));
  g.add(box(.3,.07,W*.7,mCarbon(),-L/2+.1,yb+.02,0));                                     // diffuseur
  const ex=has('moteur')?[-.32,-.18,.18,.32]:has('turbo')?[.3]:[-.28,.28];
  for(const z of ex){const e=new T.Mesh(new T.CylinderGeometry(has('turbo')?.075:.05,has('turbo')?.075:.05,.2,12),mChrome());e.rotation.z=Math.PI/2;e.position.set(-L/2-.02,yb+.06,z);g.add(e);
    const d=new T.Mesh(new T.CircleGeometry(has('turbo')?.055:.035,12),mDark());d.position.set(-L/2-.121,yb+.06,z);d.rotation.y=-Math.PI/2;g.add(d);}
  // --- roues
  const rimMat=has('pneus')?M('rimG',()=>new T.MeshPhongMaterial({color:0xd8a536,shininess:110,specular:0xffffff,envMap:ENV,reflectivity:.4,combine:T.MixOperation}))
    :model==='ghost'||model==='super'?mCarbon():mRim();
  const style=model==='muscle'||model==='pickup'?'deep':model==='coupe'||model==='ghost'?'mesh':'five';
  const cal=has('pneus')||model==='super'||model==='nitro'?M('cal',()=>new T.MeshLambertMaterial({color:0xc01822})):null;
  const tw=(has('pneus')?.32:.27)*(model==='pickup'?1.25:1),wz=W/2-.04+(wide?.07:0);
  const wheels=[];
  for(const x of[wx,-wx])for(const s of[-1,1]){const w=makeWheel(wr,tw,rimMat,style,cal,s);w.position.set(x,wr,s*wz);g.add(w);wheels.push(w);}
  // --- kit large (chassis renforcé) : élargisseurs, bas de caisse, canards
  if(wide){for(const x of[-wx,wx])for(const z of[-1,1]){const f=new T.Mesh(new T.CylinderGeometry(ar+.06,ar+.06,.18,16,1,true,Math.PI/2,Math.PI),M('flare'+color,()=>{const m=P.clone();m.side=T.DoubleSide;return m;}));f.rotation.x=Math.PI/2;f.position.set(x,wr,z*(W/2+.02));g.add(f);}
    for(const z of[-1,1]){g.add(box(wx*2-ar*2.1,.09,.08,mCarbon(),0,yb+.03,z*(W/2+.03)));for(const k of[0,1])g.add(box(.16,.02,.12,mCarbon(),L/2-.12-k*.03,yb+.12+k*.07,z*(W/2-.02)));}}
  // --- aileron
  const wing=(span,h,gt)=>{const y=top+h;g.add(box(gt?.46:.38,.045,W*span,gt?mCarbon():P,-L/2+.3,y,0));
    for(const z of[-1,1]){g.add(box(.07,h,.05,mDark(),-L/2+.34,top+h/2,z*W*.3));if(gt)g.add(box(.5,.18,.03,mCarbon(),-L/2+.3,y-.03,z*W*span/2));}};
  if(has('moteur'))wing(1.02,model==='pickup'?.12:.4,true);
  else if(model==='std'&&o.spoiler)wing(.94,.3);
  else if(model==='nitro')wing(1,.42);
  else if(model==='super')wing(1.04,.32,true);
  else if(model==='coupe')g.add(box(.18,.04,W*.86,P,-L/2+.16,top+S.duck+.02,0));
  // --- prise d'air capot (turbo / muscle)
  if(has('turbo')||model==='muscle'){const sc=box(.7,.11,.52,P,L/2-.95,top+.04,0);g.add(sc);g.add(box(.04,.07,.42,mDark(),L/2-.6,top+.05,0));}
  // --- liveries
  const lc=o.livery||contrast(color),dx0=-wx+ar,dx1=wx-ar,dl=dx1-dx0,dh=Math.min(.26,H*.5),dy=b0+H*.22;
  const side=(kind,c,len,y,hh,x0,op)=>{for(const z of[-1,1]){const d=decal(decalTex(kind,c),len,hh,op);d.position.set(x0,y,z*(W/2+.006));if(z<0)d.rotation.y=Math.PI;g.add(d);}};
  const lv={std:'heat',nitro:'zig',coupe:'pin',super:'num',ghost:'pin',pickup:'band',muscle:null}[model];
  if(lv&&!o.cop)side(lv,model==='nitro'?'#2effc0':model==='ghost'?'#b388ff':model==='coupe'?'#d4a640':lc,dl*1.05,lv==='pin'?b0+H*.38:dy,lv==='pin'?dh*.8:dh,(dx0+dx1)/2,lv==='pin'?.9:.92);
  if(has('turbo'))side('turbo',lc,.7,b0+H*.42,.17,wx-ar-.45,.95);
  if(model==='muscle'||o.stripes){for(const z of[-.17,.17]){const s1=box(L*.97,.012,.14,mWhite(),0,0,z);s1.position.y=top+.012;g.add(s1);}}
  if(has('plaques')){const pf=decal(decalTex('plate'),.42,.11);pf.position.set(L/2+.035,yb+.22,0);pf.rotation.y=Math.PI/2;g.add(pf);const pr=decal(decalTex('plate'),.42,.11);pr.position.set(-L/2-.03,ty-.17,0);pr.rotation.y=-Math.PI/2;g.add(pr);}
  // --- spécifiques
  if(model==='pickup'){g.add(box(.12,.5,W*.92,mChrome(),L/2+.12,b0+.25,0));for(const z of[-.5,.5])g.add(box(.3,.07,.07,mChrome(),L/2+.06,b0+.52,z));
    const bed=-L/2+.95;for(const z of[-1,1])g.add(box(1.7,.3,.08,P,bed,top+.15,z*(W/2-.08)));g.add(box(.09,.3,W-.1,P,-L/2+.06,top+.15,0));
    g.add(box(.12,.08,cw*.8,mDark(),xrf-.05,top+ch+.08,0));for(let i=-2;i<=2;i++){const b=glowSprite(0xfff1c4,.45,.5);b.position.set(xrf+.02,top+ch+.08,i*.18);g.add(b);}}
  if(model==='super')for(const z of[-1,1])g.add(box(.7,.18,.05,mDark(),-.25,b0+.26,z*(W/2+.01)));
  // --- options
  tailTrail(g,-L/2,W,b0+.45);let glow=null;if(o.glow){glow=glowDecal(o.glow,L*1.4,W*2.3,.45);glow.position.y=.03;g.add(glow);}
  let bar=null;
  if(o.cop){bar=[new T.MeshBasicMaterial({color:0xff2030}),new T.MeshBasicMaterial({color:0x2050ff})];g.add(box(.3,.12,.5,bar[0],cx,top+ch+.15,-.28));g.add(box(.3,.12,.5,bar[1],cx,top+ch+.15,.28));
    g.add(box(L*.6,.02,W*.9,mWhite(),cx+.2,top+.05,0));}
  const shd=new T.Mesh(new T.PlaneGeometry(L*1.15,W*1.3),new T.MeshBasicMaterial({map:GLOW,color:0x000000,transparent:true,opacity:.85,depthWrite:false}));shd.rotation.x=-Math.PI/2;shd.position.y=.012;g.add(shd);
  g.userData={L,W,wheels,glow,bar,paint:P,top:top+ch};
  if(INK&&!DRAW)inkOutline(g);
  return g;
}
function makeGhost(model){const S=SPEC[model]||SPEC.std,g=new T.Group();
  const mat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.14,depthWrite:false});
  const b=box(S.L,.75,S.W,mat,0,.62,0);g.add(b);
  const e=new T.LineSegments(new T.EdgesGeometry(b.geometry),new T.LineDashedMaterial({color:0xffffff,dashSize:.3,gapSize:.2,transparent:true,opacity:.75}));e.position.copy(b.position);e.computeLineDistances();g.add(e);
  g.userData={mat,line:e.material};return g;}
function setGhostColor(gh,col){gh.userData.mat.color.set(col);gh.userData.line.color.set(col);}

/* ---------- décor ---------- */
function makeLamp(w){const g=new T.Group();w=w||{};const hd=w.head||0xffd9a0;
  g.add(box(.14,5.6,.14,mPole(),0,2.8,0));
  g.add(box(.1,.1,1.6,mPole(),0,5.55,.8));
  g.add(box(.32,.14,.5,M('lhead'+hd,()=>new T.MeshBasicMaterial({color:hd})),0,5.45,1.55));
  const s=glowSprite(w.lamp||0xffa040,4.2,.9);s.position.set(0,5.3,1.55);g.add(s);
  const pool=glowDecal(w.pool||0xff8a2a,7,9,.2);pool.position.set(0,.025,2.6);g.add(pool);
  return g;}
/* ---------- les 3 mondes de course, un par acte de la Liste noire ----------
   port : docks, sodium orange, brume brune, petite pluie
   centre : la ville néon sous la pluie (le décor d'origine), avec la station de métro
   hauteurs : voie express, corniche au-dessus de la mer, flancs de montagne ; ciel d'aube, pas de pluie */
const WORLDS={
  port:    {bg:0x0e0a08,fog:.017,sky:0x6e5a46,gnd:0x0c0806,hemiI:.72,key:0xffa060,keyI:.5,lamp:0xffa040,head:0xffd9a0,pool:0xff8a2a,pt:0xffa24a,rain:.6,gr:0x0d0c0b},
  centre:  {bg:0x07080e,fog:.013,sky:0x46526e,gnd:0x0b0806,hemiI:.75,key:0x7a9cc4,keyI:.45,lamp:0xffa040,head:0xffd9a0,pool:0xff8a2a,pt:0xffa24a,rain:1,gr:0x0b0c0f},
  hauteurs:{bg:0x2b1e3a,fog:.012,sky:0xa08cc8,gnd:0x2a1a1c,hemiI:.9,key:0xff9a66,keyI:.75,lamp:0xfff0d0,head:0xfff4e0,pool:0xffd2a0,pt:0xffd8b0,rain:0,gr:0x16131c}};
const ROCKG=new T.IcosahedronGeometry(1,0);
// texte vertical (enseignes « drapeau »)
function vTextTex(txt,col,bg){const n=txt.length;return ctex(64,64*n,(k,w,h)=>{k.fillStyle=bg;k.fillRect(0,0,w,h);k.font='700 50px Chakra Petch, sans-serif';k.textAlign='center';k.textBaseline='middle';k.fillStyle=col;k.shadowColor=col;k.shadowBlur=10;[...txt].forEach((ch,i)=>k.fillText(ch,32,32+i*64));});}
// poutre fine entre deux points (amarres, câbles)
function beam(p1,p2,th,m){const d=new T.Vector3().subVectors(p2,p1),L=d.length();const o=new T.Mesh(new T.BoxGeometry(L,th,th),m);o.position.copy(p1).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d.normalize());return o;}
function rock(m,x,y,z,sx,sy,sz){const o=new T.Mesh(ROCKG,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rr(-.3,.3),rnd()*3,rr(-.3,.3));return o;}
function pine(h,m,snow){const g=new T.Group();g.add(box(.25,h*.3,.25,M('trunk',()=>new T.MeshLambertMaterial({color:0x3a2618})),0,h*.15,0));
  for(let k=0;k<3;k++){const c=new T.Mesh(new T.ConeGeometry(h*(.32-k*.07),h*.42,7),m);c.position.y=h*(.32+k*.2);g.add(c);}
  if(snow){const c=new T.Mesh(new T.ConeGeometry(h*.1,h*.14,7),snow);c.position.y=h*.86;g.add(c);}return g;}
function parasol(h,m){const g=new T.Group();g.add(box(.22,h,.22,M('trunk',()=>new T.MeshLambertMaterial({color:0x3a2618})),0,h/2,0));
  const c=new T.Mesh(new T.SphereGeometry(1,8,5),m);c.scale.set(h*.45,h*.16,h*.4);c.position.y=h;g.add(c);return g;}
// fond lointain de chaque monde (ne se courbe pas, suit la caméra)
function makeSky(k){const g=new T.Group();
  if(k==='port'){const y=new T.MeshLambertMaterial({color:0x3a2a1c});
    for(let i=0;i<9;i++){const x=i*44-190,zz=-rr(80,110),h=rr(22,30);for(const dz of[-4,4]){g.add(box(1.2,h,1.2,y,x-6,h/2,zz+dz));g.add(box(1.2,h,1.2,y,x+6,h/2,zz+dz));}
      g.add(box(16,2,10,y,x,h+1,zz));g.add(box(2,2,40,y,x,h+3,zz+12));const r=glowSprite(0xff2020,3,.9);r.position.set(x,h+5,zz+30);g.add(r);}
    for(let i=0;i<20;i++){const w=rr(14,30),h=rr(6,14),b=makeBuilding(w,h,10,true);b.position.set(i*22-210,0,-rr(60,75));g.add(b);}
    const hz=glowSprite(0xff8a30,260,.25);hz.position.set(0,6,-140);g.add(hz);}
  else if(k==='hauteurs'){const mm=new T.MeshLambertMaterial({color:0x3a2a4a}),mm2=new T.MeshLambertMaterial({color:0x51385a});
    for(let i=0;i<14;i++){const h=rr(40,90),r=rr(40,70),c=new T.Mesh(new T.ConeGeometry(r,h,5),i%2?mm:mm2);c.position.set(i*38-260,h/2-20,-rr(150,200));c.rotation.y=rnd()*3;g.add(c);}
    for(let i=0;i<260;i++){const s=glowSprite(rnd()<.8?0xffb35a:0x9fe9df,rr(1,2.6),rr(.4,.9));s.position.set(rr(-260,260),-rr(18,26),-rr(70,140));g.add(s);}
    const sun=glowSprite(0xff9a50,320,.55);sun.material.fog=false;sun.position.set(60,-10,-260);g.add(sun);
    const sun2=glowSprite(0xffd090,90,.7);sun2.material.fog=false;sun2.position.set(60,-6,-255);g.add(sun2);}
  else{seed=99;for(let i=0;i<34;i++){const w=rr(10,22),h=rr(18,60),b=makeBuilding(w,h,12,true);b.position.set(i*13-200,0,-rr(70,110));g.add(b);}}
  g.traverse(o=>{if(o.material){const cl=m=>{const c=m.clone();c.userData.noBend=1;return c;};o.material=Array.isArray(o.material)?o.material.map(cl):cl(o.material);}});
  return g;}
function setWorld(k){const w=WORLDS[k]||WORLDS.centre,v=race.v;k=WORLDS[k]?k:'centre';race.wk=k;race.W=w;
  v.scene.background.setHex(w.bg);v.scene.fog.color.setHex(w.bg);v.scene.fog.density=w.fog;
  if(race.hemi){race.hemi.color.setHex(w.sky);race.hemi.groundColor.setHex(w.gnd);race.hemi.intensity=w.hemiI;}
  if(race.key){race.key.color.setHex(w.key);race.key.intensity=w.keyI;}
  race.lights.forEach(l=>l.color.setHex(w.pt));race.rain.visible=w.rain>0;race.rain.material.opacity=.32*w.rain;
  race.fogBox.material.color.setHex(w.bg).multiplyScalar(.6);
  race.skies=race.skies||{};for(const s in race.skies)race.skies[s].visible=false;
  if(!race.skies[k]){race.skies[k]=makeSky(k);v.scene.add(race.skies[k]);}race.sky=race.skies[k];race.sky.visible=true;}
const NEONS=[0xff2e88,0x2ee6ff,0xffb347,0xb388ff,0x7cff6b];
// style dessin : façade claire, fenêtres tracées à l'encre (au lieu des fenêtres lumineuses floutées en points)
const WDRAW=[0,1,2].map(v=>ctex(128,128,(k)=>{k.fillStyle='#d6d1c6';k.fillRect(0,0,128,128);k.strokeStyle='#1a1a1c';k.lineWidth=3;
  for(let r=0;r<3;r++)for(let c=0;c<2;c++){const x=14+c*58,y=10+r*40,w=42,h=26;k.fillStyle=(r+c+v)%3===0?'#efeae0':(r*2+c+v)%4===1?'#8c8880':'#55534f';k.fillRect(x,y,w,h);k.strokeRect(x,y,w,h);k.beginPath();k.moveTo(x+w/2,y);k.lineTo(x+w/2,y+h);k.stroke();}
  k.fillStyle='#1a1a1c';k.fillRect(0,124,128,4);}));
function winTexD(w,h){const t=new T.CanvasTexture(WDRAW[Math.floor(rnd()*3)].image);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(Math.max(1,Math.round(w/4.5)),Math.max(1,h/11));return t;}
function makeBuilding(w,h,d,dim){
  const g=new T.Group();
  if(DRAW){const fm=ACC(new T.MeshLambertMaterial(dim?{color:0xd2cdc2}:{color:0xffffff,map:winTexD(w,h)})),sm=dim?fm:ACC(new T.MeshLambertMaterial({color:0xdedad2,map:winTexD(d,h)}));
    const b=new T.Mesh(new T.BoxGeometry(w,h,d),[sm,sm,M('roofD',()=>new T.MeshLambertMaterial({color:0x8a877f})),M('roofD',()=>new T.MeshLambertMaterial({color:0x8a877f})),fm,fm]);b.position.y=h/2;g.add(b);
    if(rnd()<.25&&h>10){const ant=box(.08,rr(1.5,4),.08,mDark(),rr(-w/4,w/4),h+1.2,0);g.add(ant);}
    return g;}
  const mat=new T.MeshLambertMaterial({color:0x0e0f13,emissive:0xffffff,emissiveMap:winTex(w,h,dim)});
  const side=new T.MeshLambertMaterial({color:0x0b0c10,emissive:0x777777,emissiveMap:winTex(d,h,true)});
  const top=M('roof',()=>new T.MeshLambertMaterial({color:0x14151a}));
  const b=new T.Mesh(new T.BoxGeometry(w,h,d),[side,side,top,top,mat,mat]);b.position.y=h/2;g.add(b);
  if(!dim&&rnd()<.3){const c=NEONS[Math.floor(rnd()*NEONS.length)],sw=Math.min(w*.7,6);const n=box(sw,.55,.12,new T.MeshBasicMaterial({color:c}),0,Math.min(h-1.2,rr(3,7)),d/2+.08);g.add(n);
    const gl=glowSprite(c,sw*1.4,.35);gl.position.copy(n.position);gl.position.z+=.3;g.add(gl);}
  if(rnd()<.25&&h>10){const ant=box(.08,rr(1.5,4),.08,mDark(),rr(-w/4,w/4),h+1.2,0);g.add(ant);const red=glowSprite(0xff2020,1.1,.9);red.position.set(ant.position.x,h+2.2+ant.geometry.parameters.height/2-1,0);g.add(red);}
  return g;}
function makeRain(n,sx,sy,sz){const pos=new Float32Array(n*6),vel=[];
  for(let i=0;i<n;i++){const x=(rnd()-.5)*sx,y=rnd()*sy,z=(rnd()-.5)*sz;pos.set([x,y,z,x-.06,y-.7,z+.03],i*6);vel.push(20+rnd()*10);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));
  const m=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x9fb2d0,transparent:true,opacity:.32,depthWrite:false}));m.frustumCulled=false;m.userData={vel,sy};return m;}
function stepRain(r,dt){const p=r.geometry.attributes.position.array,v=r.userData.vel,sy=r.userData.sy;
  for(let i=0;i<v.length;i++){const d=v[i]*dt;let y=p[i*6+1]-d;if(y<0)y+=sy;p[i*6+1]=y;p[i*6+4]=y-.7;}
  r.geometry.attributes.position.needsUpdate=true;}

/* ---------- moteur de rendu partagé ---------- */
function makeView(canvas,opt){
  const r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:!!(opt&&opt.keep)});
  r.setClearColor(BG,1);
  const v={r,canvas,scene:new T.Scene(),cam:new T.PerspectiveCamera(opt&&opt.fov||40,1,.1,600),w:0,h:0,comp:null,bloom:null};
  v.scene.background=new T.Color(BG);v.scene.fog=new T.FogExp2(BG,opt&&opt.fog||.016);
  if(T.EffectComposer&&T.UnrealBloomPass&&!(opt&&opt.noBloom)&&!DRAW){
    v.comp=new T.EffectComposer(r);v.comp.addPass(new T.RenderPass(v.scene,v.cam));
    v.bloom=new T.UnrealBloomPass(new T.Vector2(256,256),(opt&&opt.bloom||.7)*.75,.4,.9);{const hm=v.bloom.materialHighPassFilter;if(hm){hm.fragmentShader=hm.fragmentShader.replace(/}\s*$/,'vec4 q=gl_FragColor;gl_FragColor=(q.r<1e4&&q.g<1e4&&q.b<1e4&&q.r>=0.&&q.g>=0.&&q.b>=0.)?min(q,vec4(8.)):vec4(0.);}');hm.needsUpdate=true;}}v.comp.addPass(v.bloom);}
  if(DRAW&&T.EffectComposer&&T.ShaderPass){if(!v.comp){v.comp=new T.EffectComposer(r);v.comp.addPass(new T.RenderPass(v.scene,v.cam));}
    v.draw=new T.ShaderPass(DRAW_SHADER);v.comp.addPass(v.draw);
    for(const rt of[v.comp.renderTarget1,v.comp.renderTarget2]){rt.depthTexture=new T.DepthTexture();rt.depthTexture.type=T.UnsignedIntType;}}
  v.size=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return false;if(w!==v.w||h!==v.h){v.w=w;v.h=h;const pr=Math.min(1.5,devicePixelRatio||1);r.setPixelRatio(pr);r.setSize(w,h,false);if(v.comp){v.comp.setPixelRatio(pr);v.comp.setSize(w,h);}if(v.draw)v.draw.uniforms.res.value.set(w*pr,h*pr);v.cam.aspect=w/h;v.cam.updateProjectionMatrix();}return true;};
  v.render=()=>{if(v.draw){const u=v.draw.uniforms;u.time.value=performance.now()/1000;u.tDepth.value=v.comp.readBuffer.depthTexture;u.cn.value=v.cam.near;u.cf.value=v.cam.far;}if(INK&&((v.ik=(v.ik||0)+1)%30===1))inkScene(v.scene,v);if(DRAW){const gr=c=>{if(c&&c.isColor){const l=c.r*.3+c.g*.59+c.b*.11;c.setRGB(l,l,l);}};gr(v.scene.background);if(v.scene.fog)gr(v.scene.fog.color);if(v.lights)for(const o of v.lights){gr(o.color);gr(o.groundColor);if(o.userData.draw)continue;if(o.isPointLight||o.isSpotLight)o.intensity=Math.min(o.intensity,.25);}
    if(!v.drawRig){v.drawRig=new T.Group();const hm=new T.HemisphereLight(0xffffff,0x6a6a6a,v.shadow?.42:.55),dl=new T.DirectionalLight(0xffffff,v.shadow?1:.75);hm.userData.draw=dl.userData.draw=1;dl.position.set(-30,60,40);v.drawRig.add(hm,dl);v.scene.add(v.drawRig);v.sun=dl;
      if(v.shadow){r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;dl.castShadow=true;dl.shadow.mapSize.set(1024,1024);const c=dl.shadow.camera;c.left=-48;c.right=48;c.top=48;c.bottom=-48;c.near=1;c.far=220;dl.shadow.bias=-.0006;dl.shadow.normalBias=.04;v.drawRig.add(dl.target);}}
    if(v.shadow&&v.sun){const cam=v.cam,dir=new T.Vector3();cam.getWorldDirection(dir);const k=dir.y<-.05?-cam.position.y/dir.y:40,tg=cam.position.clone().addScaledVector(dir,Math.min(k,90));
      v.sun.target.position.copy(tg);v.sun.position.copy(tg).add(new T.Vector3(-36,72,48));v.sun.target.updateMatrixWorld();}}if(v.comp)v.comp.render();else r.render(v.scene,v.cam);};
  return v;}
function addLights(scene,n){
  scene.add(new T.HemisphereLight(0x46526e,0x0b0806,.75));
  const moon=new T.DirectionalLight(0x7a9cc4,.45);moon.position.set(-20,40,30);scene.add(moon);
  const pool=[];for(let i=0;i<n;i++){const l=new T.PointLight(0xffa24a,1.7,26,2);scene.add(l);pool.push(l);}return pool;}
function placeLights(pool,lamps,cx,cz){
  const near=lamps.map(l=>({l,d:Math.abs(l.x-cx)+Math.abs(l.z-cz)*.3})).sort((a,b)=>a.d-b.d);
  pool.forEach((p,i)=>{const n=near[i];if(n){p.position.set(n.l.x,n.l.y,n.l.z);p.visible=true;}else p.visible=false;});}

/* =====================================================================
   COURSE : plateau en 3D, vue trois-quarts arrière
   ===================================================================== */
const race={v:null,T:null,NL:0,R:null,safe:0};
// sécurité : si l'image de course sort blanche, on coupe les effets un par un (flou lumineux, virages, puis vue 2D)
// recherche du coupable : on masque des moitiés de scène jusqu'à trouver l'objet qui blanchit l'image
const matSig=m=>m.type+(m.map?'+map':'')+(m.transparent?'+tr':'')+(m.blending===T.AdditiveBlending?'+add':'')+(m.vertexColors?'+vc':'');
race.badSigs=[];try{race.badSigs=JSON.parse(localStorage.getItem('heatrun-gfxbad')||'[]');}catch(e){}
const SAFE=new Map();
race.applyBad=root=>{if(!race.badSigs.length)return;root.traverse(o=>{if(!o.material||Array.isArray(o.material))return;const m=o.material;if(m.userData.safe||!race.badSigs.includes(matSig(m)))return;
  if(o.isMesh){let q=SAFE.get(m);if(!q){q=new T.MeshBasicMaterial({color:m.color?m.color.clone():0xffffff,map:m.map||null,transparent:m.transparent,opacity:m.opacity,side:m.side,depthWrite:m.depthWrite,blending:m.blending});q.userData.safe=1;bendMat(q);SAFE.set(m,q);}o.material=q;}
  else{o.visible=false;o.userData.banned=1;}});};
race.white=()=>{const v=race.v,gl=v.r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,px=new Uint8Array(4);let n=0,m=0;
  for(const fx of[.15,.5,.85])for(const fy of[.2,.5,.8]){gl.readPixels(Math.floor(W*fx),Math.floor(H*fy),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);m++;if((px[0]>228&&px[1]>228&&px[2]>228)||(DRAW&&px[0]<10&&px[1]<10&&px[2]<10))n++;}return n>=m-1;};
race.probe=()=>{const v=race.v,rd=()=>{BEND.u.uBend.value=BEND.off?0:1;v.render();BEND.u.uBend.value=0;return race.white();};
  const L=[];v.scene.traverse(o=>{if(o.material&&o.visible&&!o.userData.banned){let p=o.parent,ok=true;while(p){if(!p.visible)ok=false;p=p.parent;}if(ok)L.push(o);}});
  const found=[];const set=k=>L.forEach((o,i)=>o.visible=i<=k);
  for(let round=0;round<4;round++){set(-1);if(rd()){found.push('scène vide');break;}
    set(L.length-1);if(!rd())break;
    let lo=0,hi=L.length-1;while(lo<hi){const mid=(lo+hi)>>1;set(mid);if(rd())hi=mid;else lo=mid+1;}
    const o=L[lo],m=o.material,sg=matSig(m);found.push(sg+' ('+o.type+')');if(!race.badSigs.includes(sg))race.badSigs.push(sg);
    set(L.length-1);race.applyBad(v.scene);}
  set(L.length-1);race.applyBad(v.scene);const fixed=!rd();
  try{localStorage.setItem('heatrun-gfxbad',JSON.stringify(race.badSigs));const d=race.diag();d.found=found;d.fixed=fixed;d.level=race.safe;localStorage.setItem('heatrun-gfxdiag',JSON.stringify(d));}catch(e){}
  return fixed;};
race.errs=[];
race.diag=()=>{const v=race.v,gl=v&&v.r.getContext();const d={};try{const e=gl.getExtension('WEBGL_debug_renderer_info');d.gpu=e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);d.maxV=gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS);d.maxF=gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS);d.vtex=gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS);d.webgl2=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext;}catch(e){}d.errs=race.errs.slice(0,4);return d;};
{const ce=console.error;console.error=function(...a){try{const t=a.map(x=>String(x&&x.message||x)).join(' ');if(/WebGL|shader|THREE/i.test(t)&&race.errs.length<6)race.errs.push(t.slice(0,240));}catch(e){}return ce.apply(console,a);};}
race.applySafe=()=>{const v=race.v;if(race.safe>=1&&v)v.comp=null;BEND.off=race.safe>=2;race.off=race.safe>=3;};
race.check=()=>{const v=race.v,gl=v.r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,px=new Uint8Array(4);let n=0,m=0;
  for(const fx of[.15,.5,.85])for(const fy of[.2,.5,.8]){gl.readPixels(Math.floor(W*fx),Math.floor(H*fy),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);m++;if((px[0]>228&&px[1]>228&&px[2]>228)||(DRAW&&px[0]<10&&px[1]<10&&px[2]<10))n++;}
  if(n>=m-1){race.bad=(race.bad||0)+1;if(race.bad>=2){race.bad=0;if(race.safe>=1&&race.safe<3&&!race.probed){race.probed=1;let ok=false;try{ok=race.probe();}catch(e){}if(ok){if(race.onSafe)try{race.onSafe(race.safe,true);}catch(e){}return;}}race.probed=0;race.safe++;try{localStorage.setItem('heatrun-gfx',race.safe);}catch(e){}race.applySafe();race.R=null;if(race.onSafe)try{race.onSafe(race.safe);}catch(e){}}}else race.bad=0;};
race.init=(canvas)=>{const v=race.v=makeView(canvas,{fov:38,fog:.013});let light=false;try{light=localStorage.getItem('heatrun-light')==='1';}catch(e){}v.shadow=DRAW&&!light;
  race.lights=addLights(v.scene,5);race.rain=makeRain(1400,90,26,46);v.scene.add(race.rain);
  race.world=new T.Group();v.scene.add(race.world);race.carG=new T.Group();v.scene.add(race.carG);
  race.camX=0;race.last=performance.now();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();race.errs.push('contexte WebGL perdu');race.lost=1;try{localStorage.setItem('heatrun-light','1');}catch(_){}if(race.onLost)try{race.onLost();}catch(_){}});
  canvas.addEventListener('webglcontextrestored',()=>{race.lost=0;race.R=null;});
  try{race.safe=Math.min(3,+localStorage.getItem('heatrun-gfx')||0);}catch(e){race.safe=0;}race.applySafe();
  // fond lointain fixe (suit la caméra en x)
  race.hemi=v.scene.children.find(o=>o.isHemisphereLight);race.key=v.scene.children.find(o=>o.isDirectionalLight);race.anim=[];
  const flame=ACC(new T.MeshBasicMaterial({color:0x7fd8ff,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));
  race.flame=new T.Group();for(const z of[-.4,.4]){const c=new T.Mesh(new T.ConeGeometry(.16,1.3,8),flame);c.rotation.z=Math.PI/2;c.position.set(-.65,0,z);race.flame.add(c);}
  const fg=glowSprite(0x6fd0ff,2.6,.8);ACC(fg.material);fg.position.x=-.6;race.flame.add(fg);
  race.ring=glowDecal(0xffffff,5.2,4.2,.22);race.ring.material.userData.noBend=1;race.ring.position.y=.02;v.scene.add(race.ring);
  race.fogBox=new T.Mesh(new T.PlaneGeometry(1,1,80,1),new T.MeshBasicMaterial({color:0x05060a,transparent:true,opacity:.82,depthWrite:false}));race.fogBox.rotation.x=-Math.PI/2;race.fogBox.position.y=.05;v.scene.add(race.fogBox);
  setWorld('centre');
};
/* ---------- VIRAGES : la piste entière est courbée dans le vertex shader ---------- */
// le tracé est échantillonné en BNP points (x, z, hauteur, dégagement gauche/droite codé) ; plus de points si la carte graphique le permet
const BNP=MAXV>=1024?192:MAXV>=512?160:MAXV>=256?128:64;
const BEND={u:{uBend:{value:0},uPath:{value:Array.from({length:BNP},()=>new T.Vector4())},uX0:{value:0},uDX:{value:1}}};
race.BEND=BEND;
const BEND_GLSL=`uniform float uBend;uniform vec4 uPath[${BNP}];uniform float uX0;uniform float uDX;
float bendTh=0.;
float bTanh(float x){float e=exp(2.*clamp(x,-4.,4.));return (e-1.)/(e+1.);}
vec2 bCR(vec2 a,vec2 b,vec2 c,vec2 d,float t){float t2=t*t,t3=t2*t;return .5*((2.*b)+(-a+c)*t+(2.*a-5.*b+4.*c-d)*t2+(-a+3.*b-3.*c+d)*t3);}
vec3 bendP(vec3 p){bendTh=0.;if(uBend<.5)return p;float f=(p.x-uX0)/uDX;float fc=clamp(f,0.,${BNP-1}.0-.001);float fi=floor(fc);int i=int(fi);float t=fc-fi;
  vec4 a=uPath[0];vec4 b=uPath[0];vec4 c=uPath[1];vec4 d=uPath[1];
  for(int k=0;k<${BNP};k++){if(k==i-1)a=uPath[k];if(k==i){b=uPath[k];}if(k==i+1)c=uPath[k];if(k==i+2)d=uPath[k];}
  if(i==0)a=b;if(i+2>${BNP-1})d=c;
  vec2 tb=c.xy-a.xy,tc=d.xy-b.xy;float t0=atan(tb.y,tb.x),t1=atan(tc.y,tc.x),dt=t1-t0;dt-=6.2831853*floor((dt+3.1415927)/6.2831853);
  float th=t0+dt*t;vec2 s=bCR(a.xy,b.xy,c.xy,d.xy,t);float hh=mix(b.z,c.z,t);
  float lL=min(floor(b.w/256.),floor(c.w/256.))/10.,lR=min(mod(b.w,256.),mod(c.w,256.))/10.;
  float ex=(f-fc)*uDX;float az=abs(p.z);float z=az<12.?p.z:sign(p.z)*(12.+9.*bTanh((az-12.)/9.));
  float lim=z>0.?lR:lL;float fl=1.;if(abs(z)>lim){fl=clamp(1.-(abs(z)-lim)/1.5,0.,1.);z=sign(z)*lim;}
  bendTh=th;float cs=cos(th),sn=sin(th);return vec3(s.x+ex*cs-z*sn,(p.y>0.?p.y*fl:p.y)+hh,s.y+ex*sn+z*cs);}
vec3 bendV(vec3 v){float c=cos(bendTh),s=sin(bendTh);return vec3(c*v.x-s*v.z,v.y,s*v.x+c*v.z);}
`;
function bendMat(m){if(!m||m.userData.bendOK||m.userData.noBend)return;m.userData.bendOK=1;
  const t=m.type,lit=/Lambert|Phong|Standard/.test(t),vn=/Phong|Standard/.test(t);
  addPatch(m,'bend',sh=>{Object.assign(sh.uniforms,BEND.u);let v=sh.vertexShader;
    if(t==='SpriteMaterial')v=v.replace('vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );','vec4 bws = modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); bws.xyz = bendP( bws.xyz ); vec4 mvPosition = viewMatrix * bws;');
    else v=v.replace('#include <project_vertex>',`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
vec4 bwp = modelMatrix * mvPosition; bwp.xyz = bendP( bwp.xyz ); mvPosition = viewMatrix * bwp; gl_Position = projectionMatrix * mvPosition;
${lit?'transformedNormal = normalize( mat3( viewMatrix ) * bendV( ( vec4( transformedNormal, 0.0 ) * viewMatrix ).xyz ) );':''}
${vn?'#ifndef FLAT_SHADED\nvNormal = normalize( transformedNormal );\n#endif':''}`);
    if(t!=='SpriteMaterial')v=v.replace('#include <worldpos_vertex>',`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP )
vec4 worldPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
worldPosition = instanceMatrix * worldPosition;
#endif
worldPosition = modelMatrix * worldPosition; worldPosition.xyz = bendP( worldPosition.xyz );
#endif`);
    sh.vertexShader=BEND_GLSL+v;});}
// ombres portées du style dessin : la carte d'ombre doit aussi courber le décor
const SHDM=new Map();
function shadowDepthFor(m){let d=SHDM.get(m);if(d===undefined){d=null;if(m.userData.patchFns&&m.userData.patchFns.bend){d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});bendMat(d);}SHDM.set(m,d);}return d;}
// objets « rigides » (voitures) : ils ne se tordent pas avec la route ; on les place nous-mêmes au bon endroit, tournés selon le cap
const RIG=new Map();
function rigid(o){o.traverse(x=>{if(!x.material)return;const one=m=>{if(!m||m.userData.noBend)return m;let q=RIG.get(m);if(!q){q=m.clone();q.userData=m.userData.accent?{noBend:1,accent:1}:{noBend:1};RIG.set(m,q);}return q;};
  x.material=Array.isArray(x.material)?x.material.map(one):one(x.material);});
  const u=o.userData,sw=m=>m&&RIG.get(m)||m;if(u.bar)u.bar=u.bar.map(sw);if(u.paint)u.paint=sw(u.paint);if(u.mat)u.mat=sw(u.mat);if(u.line)u.line=sw(u.line);}
const RV=new T.Vector3();
function placeRigid(m,lx,lz0,yaw,ox){bendJS(lx,0,lz0,RV,true);m.position.set(RV.x-(ox||0),RV.y,RV.z);m.rotation.y=yaw-RV.th;}
// place libre d'un côté de la route, entre x0 et x1, jusqu'à la profondeur z (négatif = côté loin) : ni pli à l'intérieur du virage, ni dégagement réduit
function sideRoom(x0,x1,z){const az=Math.abs(z),zc=az<12?az:12+9*Math.tanh((az-12)/9),P=BEND.u.uPath.value,X0=BEND.u.uX0.value,DX=BEND.u.uDX.value;
  for(let i=Math.max(0,Math.floor((x0-X0)/DX));i<=Math.min(BNP-1,Math.ceil((x1-X0)/DX));i++){const w=P[i].w,lim=z<0?Math.floor(w/256)/10:(w%256)/10;if(lim<zc-.05)return false;}
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
  for(let x=x0;x<x1;x+=.5){bendJS(x,0,z,a);bendJS(x+.5,0,z,b);bendJS(x,0,0,c);bendJS(x+.5,0,0,d);if((b.x-a.x)*(d.x-c.x)+(b.z-a.z)*(d.z-c.z)<.25*.25)return false;}
  return true;}
// profondeur libre (sans pli ni autre route) d'un côté sur [x0,x1]
function sideDepth(x0,x1,sg,RW){for(let d=14.6;d>=1;d-=.8)if(sideRoom(x0,x1,sg*(RW/2+d)))return RW/2+d;return RW/2+1;}
// un objet rigide (grue, passerelle) a-t-il la place ici ? rect = emprise au sol [x0,x1,z0,z1] dans son repère ;
// la route doit rester droite sous lui, et ni la route ailleurs ni son décor (deep m de profondeur) ne doivent passer dessous
function rigidClear(lx,lz0,yaw,rect,RW,deep,own0){  // le décor courbé autour ne doit pas s'écarter de plus de 0,8 m de l'objet rigide (sinon ils se rentrent dedans)
  const b=bendJS(lx,0,lz0,new T.Vector3(),true),r=yaw-b.th,c=Math.cos(r),s=Math.sin(r),P=BEND.u.uPath.value,X0=BEND.u.uX0.value,DX=BEND.u.uDX.value;
  for(let i=0;i<=6;i++)for(let k=0;k<=6;k++){const px=rect[0]+(rect[1]-rect[0])*i/6,pz=rect[2]+(rect[3]-rect[2])*k/6,wx=b.x+px*c+pz*s,wz=b.z-px*s+pz*c;
    {let lpx=px,lpz=pz;if(Math.abs(yaw-Math.PI)<.01){lpx=-px;lpz=-pz;}const q=bendJS(lx+lpx,0,lz0+lpz,new T.Vector3(),true);const e=Math.hypot(q.x-wx,q.z-wz);if(e>.8){rigidClear.why='courbe '+e.toFixed(2);return false;}}
    for(let j=0;j<BNP;j++){const own=Math.abs(X0+j*DX-lx)<30,lim=own?(own0!=null?own0:RW/2+1):RW/2+deep,ex=P[j].x-wx,ez=P[j].y-wz;if(ex*ex+ez*ez<lim*lim){rigidClear.why=(own?'route ':'autre route ')+Math.sqrt(ex*ex+ez*ez).toFixed(1)+' px '+px+' pz '+pz;return false;}}}
  return true;}
function bendScene(o){o.traverse(x=>{x.frustumCulled=false;const ms=Array.isArray(x.material)?x.material:[x.material];ms.forEach(bendMat);});}
// tracé : la forme vient de trace.js (MAX, lieu, relief) ; repli sur l'ancien zigzag doux si le module manque
function buildPath(Tk,X0,X1,RW){let th,hf=()=>0;
  if(window.HRTrace){const tr=window.HRTrace.build(Tk,{RW,X0,X1,CW});th=tr.th;hf=tr.h;race.turns=tr.turns;}
  else{const turns=[];let cum=0;for(let i=0;i<=Tk.len;i++)if(Tk.t[i]==='virage'){const A=.85+rnd()*.35,s=cum>.3?-1:cum<-.3?1:(rnd()<.5?-1:1);cum+=s*A;turns.push({xc:i*CW+CW/2,A:s*A});}
    const SPAN=24;th=x=>{let a=0;for(const q of turns){const k=(x-(q.xc-SPAN/2))/SPAN;a+=q.A*(k<=0?0:k>=1?1:k*k*(3-2*k));}return a;};race.turns=turns;}
  const DX=(X1-X0)/(BNP-1),P=BEND.u.uPath.value;let px=X0,pz=0,x=X0;const st=.25;
  for(let k=0;k<BNP;k++){const xt=X0+k*DX;while(x<xt-1e-6){const h=Math.min(st,xt-x),a=th(x+h/2);px+=Math.cos(a)*h;pz+=Math.sin(a)*h;x+=h;}P[k].set(px,pz,hf(xt),0);}
  // dégagement de chaque côté : là où un autre bout de la route passe (épingles, lacets), le décor s'arrête et s'aplatit
  const tan=k=>{const a=P[Math.max(0,k-1)],b=P[Math.min(BNP-1,k+1)];return Math.atan2(b.y-a.y,b.x-a.x);};
  const near=(qx,qz,k,d)=>{let m=1e9;const w=(2*d+need)/DX;for(let j=0;j<BNP;j++){if(Math.abs(j-k)<=w)continue;const dx=P[j].x-qx,dz=P[j].y-qz,dd=dx*dx+dz*dz;if(dd<m)m=dd;}return Math.sqrt(m);};
  const need=RW/2+1.5,code=[];
  for(let k=0;k<BNP;k++){const a=tan(k),nx=-Math.sin(a),nz=Math.cos(a),lim=[25.5,25.5];
    [-1,1].forEach((sg,si)=>{for(let d=RW/2+.6;d<=22;d+=.5){if(near(P[k].x+nx*sg*d,P[k].y+nz*sg*d,k,d)<need){lim[si]=Math.max(RW/2+.4,d-1.5);break;}}});
    code.push(Math.round(lim[0]*10)*256+Math.round(lim[1]*10));}
  for(let k=0;k<BNP;k++)P[k].w=code[k];
  BEND.u.uX0.value=X0;BEND.u.uDX.value=DX;}
const BV=new T.Vector3();
const cr=(a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);};
// même calcul que le shader (positions des lampes, de la caméra, des étiquettes)
function bendJS(x,y,z,out,noComp){out=out||BV;if(BEND.off){out.set(x,y,z);out.th=0;return out;}const u=BEND.u,P=u.uPath.value,f=(x-u.uX0.value)/u.uDX.value,fc=Math.min(BNP-1-.001,Math.max(0,f)),i=Math.floor(fc),t=fc-i;
  const b=P[i],c=P[i+1],a=i>0?P[i-1]:b,d=i+2<=BNP-1?P[i+2]:c;
  const t0=Math.atan2(c.y-a.y,c.x-a.x),t1=Math.atan2(d.y-b.y,d.x-b.x);let dt=t1-t0;dt-=2*Math.PI*Math.floor((dt+Math.PI)/(2*Math.PI));const th=t0+dt*t;
  const sx=cr(a.x,b.x,c.x,d.x,t),sz=cr(a.y,b.y,c.y,d.y,t),hh=b.z+(c.z-b.z)*t;
  const lL=Math.min(Math.floor(b.w/256),Math.floor(c.w/256))/10,lR=Math.min(b.w%256,c.w%256)/10;
  const ex=(f-fc)*u.uDX.value,az=Math.abs(z);let zz=noComp||az<12?z:Math.sign(z)*(12+9*Math.tanh((az-12)/9)),fl=1;const lim=zz>0?lR:lL;
  if(!noComp&&Math.abs(zz)>lim){fl=Math.min(1,Math.max(0,1-(Math.abs(zz)-lim)/1.5));zz=Math.sign(zz)*lim;}
  const cs=Math.cos(th),s=Math.sin(th);out.set(sx+ex*cs-zz*s,(y>0?y*fl:y)+hh,sz+ex*s+zz*cs);out.th=th;out.h=hh;return out;}
const lz=(l,NL)=>(l-(NL-1)/2)*LW;
function buildTrack(Tk,NL){
  const W=race.world;while(W.children.length)W.remove(W.children[0]);
  seed=Tk.len*131+NL*17+(Tk.t.indexOf('virage')+3)*7;
  const len=Tk.len,RW=NL*LW,X0=-40,X1=(len+1)*CW+70,XL=X1-X0,xc=(X0+X1)/2;buildPath(Tk,X0-20,X1+20,RW);
  const road=new T.Mesh(new T.PlaneGeometry(XL,RW+.5,Math.ceil(XL/2),1),new T.MeshPhongMaterial({color:0x17181d,shininess:90,specular:0x3a3a40}));road.rotation.x=-Math.PI/2;road.position.set(xc,0,0);W.add(road);
  setWorld(Tk.world);const WD=race.W;
  // pointillés et séparations de cases
  const dashM=mDash();const nd=(len+12)*(NL-1);
  if(nd>0){const dash=new T.InstancedMesh(new T.BoxGeometry(1.5,.02,.12),dashM,nd);const m=new T.Matrix4();let k=0;for(let i=-6;i<len+6;i++)for(let l=1;l<NL;l++){m.makeTranslation(i*CW+CW/2,.02,lz(l-.5,NL));dash.setMatrixAt(k++,m);}W.add(dash);}
  const sepM=M('sep',()=>new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.07,depthWrite:false}));
  const sep=new T.InstancedMesh(new T.PlaneGeometry(.08,RW),sepM,len+1);{const m=new T.Matrix4(),q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0)),s=new T.Vector3(1,1,1);for(let i=0;i<=len;i++){m.compose(new T.Vector3(i*CW,.018,0),q,s);sep.setMatrixAt(i,m);}}W.add(sep);
  race.cells=[];race.hazards=[];
  for(let i=0;i<=len;i++){const cg=new T.Group();cg.position.x=i*CW+CW/2;W.add(cg);race.cells[i]=cg;const k=Tk.t[i];
    if(k==='virage'){
      const ov=new T.Mesh(new T.PlaneGeometry(CW-.15,RW),new T.MeshBasicMaterial({color:0xff2e88,transparent:true,opacity:.14,blending:T.AdditiveBlending,depthWrite:false}));ov.rotation.x=-Math.PI/2;ov.position.y=.016;cg.add(ov);
      const cm=new T.MeshLambertMaterial({map:CURB.clone()});cm.map.needsUpdate=true;cm.map.repeat.set(2,1);
      for(const s of[-1,1])cg.add(box(CW,.09,.5,cm,0,.045,s*(RW/2-.25)));
      // corde (verte) : +1 case si on respecte le MAX ; extérieur (jaune) : MAX +1 ; voies du milieu : MAX du virage
      const inner=(Tk.dir&&Tk.dir[i]>0)?NL-1:0,outer=NL-1-inner;
      for(let l=0;l<NL;l++){const co=l===inner,ex=NL>1&&l===outer,z=lz(l,NL);
        const txt=co?'MAX '+Tk.lim[i]+' · +1':'MAX '+(Tk.lim[i]+(ex?1:0)),col=co?'#7cff6b':ex?'#ffe14d':'#ffe6f1';
        const lab=new T.Mesh(new T.PlaneGeometry(co?LW*1.5:LW*1.15,LW*.58),new T.MeshBasicMaterial({map:textTex(txt,col,co?336:256,128,'700 72px Chakra Petch, sans-serif'),transparent:true,depthWrite:false}));
        lab.rotation.x=-Math.PI/2;lab.position.set(0,.03,z);cg.add(lab);}
      const sign=box(2.2,.9,.1,new T.MeshBasicMaterial({map:CHEV}),0,1.25,-(RW/2+1.2));cg.add(sign);for(const x of[-.8,.8])cg.add(box(.08,1,.08,mDark(),x,.5,-(RW/2+1.2)));
      const sg=glowSprite(0xffb020,2.4,.25);sg.position.set(0,1.25,-(RW/2+.9));cg.add(sg);
    }
    if(Tk.closed[i]>=0){const z=lz(Tk.closed[i],NL);const sm=new T.MeshLambertMaterial({map:STRIPE.clone(),emissive:0x332211});sm.map.needsUpdate=true;sm.map.repeat.set(3,1);
      cg.add(box(CW*.86,.85,.5,sm,0,.45,z-LW*.25));cg.add(box(CW*.86,.85,.5,sm,0,.45,z+LW*.25));
      for(const x of[-1.4,0,1.4]){const c=new T.Mesh(new T.ConeGeometry(.22,.6,10),M('cone',()=>new T.MeshLambertMaterial({color:0xff6a10,emissive:0x331000})));c.position.set(x,.3,z);cg.add(c);}
      const bl=glowSprite(0xffa020,1.6,1);bl.position.set(0,1.05,z);cg.add(bl);race.hazards.push(bl);}
    if(k==='trafic'&&Tk.bus&&Tk.bus[i]===2){}   // arrière du bus : déjà posé depuis la case précédente
    else if(k==='trafic'){const z=lz(Tk.jam[i],NL),isBus=Tk.bus&&Tk.bus[i]===1,civ=CIVIL.filter(m=>m!=='bus');
      const car=makeCar(isBus?'bus':civ[i%civ.length],'#5c5f6b',{keepPaint:1});if(!isBus){const f=Math.min(1,(CW-.5)/(car.userData.L||4));car.scale.setScalar(f);}
      rigid(car);placeRigid(car,cg.position.x+(isBus?CW/2:0),z,isBus?.03:.12,cg.position.x);cg.add(car);
      for(const x of(isBus?[CW/2+3.9,CW/2-3.9]:[1.85,-1.85]))for(const s of[-1,1]){const h=glowSprite(0xffa020,1.1,1);h.position.set(x,.6,z+s*.7);cg.add(h);race.hazards.push(h);}
      const tri=new T.Mesh(new T.ConeGeometry(.3,.5,3),M('tri',()=>new T.MeshBasicMaterial({color:0xff3020})));tri.position.set(-3,.25,z);cg.add(tri);}
    if(k==='arrivee'){const ch=new T.Mesh(new T.PlaneGeometry(CW,RW),new T.MeshLambertMaterial({map:CHECK}));CHECK.repeat.set(2,NL*1.4);ch.rotation.x=-Math.PI/2;ch.position.y=.02;cg.add(ch);
      for(const s of[-1,1])cg.add(box(.3,6,.3,mChrome(),0,3,s*(RW/2+.8)));
      const ban=box(.3,1.3,RW+1.9,new T.MeshBasicMaterial({map:textTex('ARRIVÉE','#ffd27a',512,96,'700 64px Chakra Petch, sans-serif','#14151c')}),0,6,0);cg.add(ban);
      const gl=glowSprite(0xffb347,9,.35);gl.position.set(0,6,0);cg.add(gl);}
  }
  // ---- décor par quartier (ville, pont, tunnel, docks, zone industrielle, voie express)
  const Z=(Tk.zones&&Tk.zones.length?Tk.zones:[{a:0,b:len,k:'ville'}]).map(z=>({x0:z.a*CW,x1:(z.b+1)*CW,k:z.k}));
  Z[0].x0=X0;Z[Z.length-1].x1=X1;
  const zk=x=>{for(const z of Z)if(x>=z.x0&&x<z.x1)return z.k;return Z[Z.length-1].k;};
  const water=M('water',()=>new T.MeshPhongMaterial({color:0x06121c,shininess:140,specular:0x5a7090,envMap:ENV,reflectivity:.25,combine:T.MixOperation}));
  const conc=M('conc',()=>new T.MeshLambertMaterial({color:0x3a3c44}));
  const concD=M('concD',()=>new T.MeshLambertMaterial({color:0x24262c}));
  race.lamps=[];race.anim=[];
  // sol : une moitié de chaque côté de la route, retirée là où le terrain tombe (mer, ravin)
  const gM=new T.MeshPhongMaterial({color:WD.gr,shininess:40,specular:0x222226});
  Z.forEach((z,i)=>{const a=z.x0-(i===0?100:0),b=z.x1+(i===Z.length-1?100:0),L=b-a;
    for(const s of[-1,1]){if((s<0&&(/corniche|cargo|barrage/.test(z.k)||(z.k==='docks'&&decOK('docks_loin_a','docks_loin_b','docks_proche'))))||(s>0&&/montagne|barrage/.test(z.k))||(z.k==='pont'&&decZoneOK('pont')))continue;
      const g=new T.Mesh(new T.PlaneGeometry(L,130,Math.ceil(L/3),12),gM);g.rotation.x=-Math.PI/2;g.position.set((a+b)/2,-.02,s*(RW/2+64.5));W.add(g);}});
  const lamp=(x,far,col)=>{const lp=makeLamp(WD),z=far?-(RW/2+.9):RW/2+.9;lp.position.set(x,0,z);lp.rotation.y=far?0:Math.PI;W.add(lp);race.lamps.push(new T.Vector3(x,5.2,z+(far?1.55:-1.55)));};
  const rail=M('rail',()=>new T.MeshPhongMaterial({color:0x9aa0aa,shininess:120,specular:0xffffff}));
  const glis=(x0,x1,zz)=>{const L=x1-x0;W.add(box(L,.32,.06,rail,(x0+x1)/2,.62,zz));for(let x=x0+1;x<x1;x+=2.5)W.add(box(.1,.7,.1,mPole(),x,.35,zz+Math.sign(zz)*.08));};
  // ---- décors Blender (lots 2 et 3) : tranches de 10,4 m des deux côtés, sans chevauchement ----
  // une tranche ne se pose que si elle a la place (ni pli à l'intérieur d'un virage, ni autre bout de route) ; sinon, en ville, la tranche
  // du trottoir d'en face retournée (basse), et rien dans la nature ; les objets rigides vérifient leur emprise (rigidClear)
  const BIT=Object.assign({port:'img/bitume_port.png',centre:'img/bitume_centre.png',hauteurs:'img/bitume_hauteurs.png'},DRAW?Object.fromEntries(COOKBIT.map(w=>[w,'img/bitume_dessin_'+w+'.jpg'])):{});
  const bitume=(x0,x1)=>{const u=BIT[Tk.world];if(!u)return;race.bit=race.bit||{};const tex=race.bit[u]||(race.bit[u]=new T.TextureLoader().load(u));tex.wrapS=tex.wrapT=T.RepeatWrapping;
    const ck=/dessin/.test(u),bm=M('bit'+u+DECLIT,()=>ck?cookedMat(tex):new T.MeshLambertMaterial({map:tex,emissive:new T.Color(DECLIT,DECLIT,DECLIT),emissiveMap:DECLIT>0?tex:null}));const L2=x1-x0,pl=new T.Mesh(new T.PlaneGeometry(L2,RW+.2,Math.ceil(L2/1.3),2),bm);
    const uv=pl.geometry.attributes.uv,pp=pl.geometry.attributes.position;for(let q=0;q<uv.count;q++)uv.setXY(q,(pp.getX(q)+x0+L2/2)/10.4,ck?(pp.getY(q)+(RW+.2)/2)/(RW+.2):pp.getY(q)/10.4);uv.needsUpdate=true;
    pl.rotation.x=-Math.PI/2;pl.position.set(x0+L2/2,.004,0);W.add(pl);};
  // objets semés (arbres, rochers) : jamais l'un dans l'autre, jamais dans une tranche, seulement là où la place existe
  const sown=[];
  const sow=(keys,nb,x0,x1,z0,z1,y,r)=>{for(let i=0,t=0;i<nb&&t<nb*8;t++){const x=rr(x0,x1),zz=rr(z0,z1);
    if(sown.some(q=>Math.hypot(q[0]-x,q[1]-zz)<q[2]+r))continue;if(!sideRoom(x-r,x+r,zz+Math.sign(zz)*r))continue;
    const g=decClone(keys[Math.floor(rnd()*keys.length)]);g.position.set(x,y,zz);g.rotation.y=rnd()*6.28;const sc=rr(.85,1.2);g.scale.setScalar(sc);W.add(g);sown.push([x,zz,r*sc]);i++;}};
  const CITY=/indus|pont|ville|boulevard|metro|tunnel|express/;
  function decZone(z,first,last){const a=z.x0,b=z.x1,L=b-a,c=(a+b)/2,k=z.k,DS=DSET[k],FD=DFAR[k],ND=DNEAR[k];
    const ta=first?a-3*10.4:a,tb=last?b+3*10.4:b,n=Math.max(1,Math.round((tb-ta)/10.4)),TS=(tb-ta)/n,sx=TS/10.4,farOK=[],DO={};
    for(let j=0;j<n;j++){const x=ta+j*TS;
      const fo=sideRoom(x-1,x+TS+1,-(RW/2+FD));farOK.push(fo);
      if(fo){const f=decClone(DS[j%2],DO);f.position.set(x,0,-RW/2);f.scale.x=sx;W.add(f);}
      else if(CITY.test(k)&&sideRoom(x-1,x+TS+1,-(RW/2+ND))){const q=decClone(DS[2],DO);q.position.set(x+TS,0,-RW/2);q.rotation.y=Math.PI;q.scale.x=sx;W.add(q);}
      if(sideRoom(x-1,x+TS+1,RW/2+ND)){const p=decClone(DS[2],DO);p.position.set(x,0,RW/2);p.scale.x=sx;W.add(p);}}
    bitume(ta,tb);
    // éclairage : seulement des points de lumière (les lampadaires sont dans les modèles)
    if(!/tunnel|metro/.test(k))for(let x=a+6,q=0;x<b;x+=13,q++)race.lamps.push(new T.Vector3(x,5.2,(q%2?1:-1)*(RW/2-.6)));
    if(k==='pont'){W.add(box(tb-ta,.04,260,water,(ta+tb)/2,-7,0));
      const py=[];for(const px of[a+5,b-5])if(rigidClear(px,-(RW/2+2.8),0,[-.8,.8,-.8,.8],RW,3)){const g=decClone('pont_pylone');rigid(g);placeRigid(g,px,-(RW/2+2.8),0,0);W.add(g);py.push(px);}
      if(py.length===2){const zc=-(RW/2+2.8),mid=(py[0]+py[1])/2;W.add(new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(py[0],16,zc),new T.Vector3(mid,-8,zc),new T.Vector3(py[1],16,zc)),24,.09,5,false),mChrome()));
        for(let x=py[0]+3;x<py[1]-2;x+=3){const t=(x-py[0])/(py[1]-py[0]),yA=(1-t)*(1-t)*16+2*t*(1-t)*-8+t*t*16;if(yA>1.6)W.add(box(.05,yA-1.2,.05,mChrome(),x,(yA+1.2)/2,zc));}}}
    if(k==='tunnel'){for(const [px,m] of[[a+.8,1],[b-.8,-1]])if(rigidClear(px,-RW/2,0,[-.8,.8,-8,0],RW,3,RW/2-.3)){const g=decClone('tunnel_portail',DO);g.scale.x=m;rigid(g);placeRigid(g,px,-RW/2,0,0);W.add(g);}
      for(let x=a+5;x<b;x+=14)race.lamps.push(new T.Vector3(x,5,RW/2));const gd=glowDecal(0xff9a30,L,RW*1.2,.12);gd.position.set(c,.02,0);W.add(gd);}
    if(k==='metro'){const nc=Math.min(5,n-1),j0=Math.floor((n-nc)/2);
      for(let j=j0;j<j0+nc;j++)if(farOK[j]){const r=decClone('metro_rame');r.position.set(ta+j*TS,0,-RW/2);r.scale.x=sx;W.add(r);}
      for(const [px,m] of[[a+.9,1],[b-.9,-1]])if(rigidClear(px,-RW/2,0,[-.9,.9,-9,0],RW,3,RW/2-.3)){const g=decClone('tete_station',DO);g.scale.x=m;rigid(g);placeRigid(g,px,-RW/2,0,0);W.add(g);}
      for(let x=a+4;x<b;x+=12)race.lamps.push(new T.Vector3(x,6,0));const gd=glowDecal(0xd8ffe8,L,RW*1.2,.1);gd.position.set(c,.02,0);W.add(gd);}
    if(k==='boulevard'){const NC=[0xffd23f,0xff2e88,0x2ee6ff,0xb388ff];for(let j=0;j<n;j++){const rf=glowDecal(NC[j%4],4,RW*1.2,.28);rf.position.set(ta+j*TS+TS/2,.017,0);W.add(rf);}
      const ord={H:0,G:1,M:2};race.anim.push(now=>{const t=Math.floor(now/160);for(const key in DECM){const m=DECM[key];if(m.name&&/^Bulb_/.test(m.name)){const o=ord[m.name.slice(-1)]||0;m.color.setScalar((o+t)%3===0?.3:1);}}});}
    if(k==='ville'||k==='express'){const d0=k==='ville'?14:7.5;   // silhouette de la ville derrière les tranches
      for(let x=a;x<b-4;){const w=Math.min(rr(8,14),b-x),h=rr(14,34),d=rr(9,13);if(sideRoom(x,x+w,-(RW/2+d0+d))){const bd=makeBuilding(w,h,d,true);bd.position.set(x+w/2,0,-(RW/2+d0+d/2));W.add(bd);}x+=w+rr(1,4);}}
    if(k==='corniche'){W.add(box(tb-ta,.04,200,water,(ta+tb)/2,-2.6,-(RW/2+5.5+100)));
      let ph=null;for(let x=c,t=0;t<10;t++,x+=(t%2?1:-1)*t*4)if(x>a+6&&x<b-6&&rigidClear(x,-(RW/2+13),0,[-5,5,-4,4],RW,5)){ph=x;break;}
      if(ph!=null){const g=decClone('phare');const bm=new T.Mesh(new T.ConeGeometry(2.2,26,16,1,true),new T.MeshBasicMaterial({color:0xfff2c0,transparent:true,opacity:.16,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
        bm.geometry.translate(0,-13,0);bm.rotation.z=Math.PI/2;const piv=new T.Group();piv.position.set(0,10.2,0);piv.add(bm);g.add(piv);rigid(g);placeRigid(g,ph,-(RW/2+13),0,0);g.position.y-=2.6;W.add(g);
        race.anim.push(now=>{piv.rotation.y=now/1400;});sown.push([ph,-(RW/2+13),5.5]);}
      sow(['rocher_a','rocher_b','rocher_c'],Math.round(L/12),a,b,-(RW/2+7),-(RW/2+12),-2.6,1.8);
      sow(['pin_parasol'],Math.round(L/14),a,b,RW/2+10.5,RW/2+18,0,2.4);}
    if(k==='montagne'){W.add(box(tb-ta,.04,120,M('valFloor',()=>new T.MeshLambertMaterial({color:0x1c1820})),(ta+tb)/2,-8,RW/2+7+60));
      sow(['sapin','sapin_neige'],Math.round(L/5),a,b,-(RW/2+9.6),-(RW/2+20),0,1.6);
      sow(['sapin','rocher_a','rocher_b','rocher_c'],Math.round(L/9),a,b,RW/2+9,RW/2+22,-8,1.8);}
    if(k==='barrage'){W.add(box(tb-ta,.04,200,water,(ta+tb)/2,-1.2,-(RW/2+7.2+100)));W.add(box(tb-ta,.04,160,M('valFloor',()=>new T.MeshLambertMaterial({color:0x1c1820})),(ta+tb)/2,-24,RW/2+1.6+80));
      for(let x=c,t=0;t<10;t++,x+=(t%2?1:-1)*t*4)if(x>a+4&&x<b-4&&rigidClear(x,-(RW/2+5),0,[-2,2,-2,3.4],RW,4)){const g=decClone('tour_prise_eau');rigid(g);placeRigid(g,x,-(RW/2+5),0,0);W.add(g);sown.push([x,-(RW/2+5),2.4]);break;}
      for(let x=c+L*.2,t=0;t<10;t++,x+=(t%2?1:-1)*t*4)if(x>a+2&&x<b-8&&rigidClear(x,RW/2,0,[3.9,6.5,1.4,3.3],RW,4)){const g=decClone('abri_vanne');rigid(g);placeRigid(g,x,RW/2,0,0);W.add(g);break;}
      sow(['sapin','rocher_b'],Math.round(L/10),a,b,RW/2+8,RW/2+30,-24,1.8);}
  }
  for(const z of Z){const a=z.x0,b=z.x1,L=b-a,c=(a+b)/2;
    if(decZoneOK(z.k)){decZone(z,Z.indexOf(z)===0,Z.indexOf(z)===Z.length-1);continue;}
    if(z.k==='metro'){
      // la route traverse une station de métro : voie ferrée et quai côté loin, rame à quai, néons blancs
      const tile=M('mtile',()=>new T.MeshLambertMaterial({color:0xd4dde2,emissive:0x4a5256,map:ctex(64,64,(k)=>{k.fillStyle='#e6ecee';k.fillRect(0,0,64,64);k.strokeStyle='#a8a294';k.lineWidth=2;
        for(let j=0;j<4;j++){k.beginPath();k.moveTo(0,j*16);k.lineTo(64,j*16);k.stroke();for(let i=0;i<64;i+=32){const o=j%2?16:0;k.beginPath();k.moveTo(i+o,j*16);k.lineTo(i+o,j*16+16);k.stroke();}}})}));
      const bal=M('ballast',()=>{const t=ctex(64,32,(k)=>{k.fillStyle='#24211e';k.fillRect(0,0,64,32);k.fillStyle='#3d3127';for(let x=4;x<64;x+=16)k.fillRect(x,0,7,32);});t.wrapS=T.RepeatWrapping;return new T.MeshLambertMaterial({map:t});});
      const zR=-(RW/2+2),zQ=-(RW/2+6),zW=-(RW/2+8.6);
      W.add(box(L,.08,3.6,bal,c,.03,zR));W.children[W.children.length-1].material.map.repeat.set(L/4,1);
      for(const dz of[-.72,.72])W.add(box(L,.14,.12,rail,c,.14,zR+dz));
      W.add(box(L,.5,.3,concD,c,.25,-(RW/2+.1)));                                     // muret entre route et voie
      W.add(box(L,1.15,4.4,M('quai',()=>new T.MeshLambertMaterial({color:0x8d8a84,emissive:0x2a2a2c})),c,.575,zQ));
      W.add(box(L,.02,.3,M('qline',()=>new T.MeshBasicMaterial({color:0xffd23f})),c,1.16,zQ+1.9));
      W.add(box(L,5.2,.4,tile,c,2.6,zW));
      W.add(box(L,.45,.05,M('mstripe',()=>new T.MeshBasicMaterial({color:0xff2e88})),c,2.6,zW+.23));
      W.add(box(L,.45,.05,M('mstripe2',()=>new T.MeshBasicMaterial({color:0x2ee6ff})),c,3.15,zW+.23));
      const sign=M('msign',()=>new T.MeshBasicMaterial({map:textTex('CENTRAL','#ffffff',256,64,'700 40px Chakra Petch, sans-serif','#1d2f7a')}));
      const PC=[0xff2e88,0x2ee6ff,0xffb347,0xb388ff,0xffd23f];
      for(let x=a+4,k=0;x<b-2;x+=6,k++){
        if(k%3===1)W.add(box(3.2,.8,.06,sign,x,3.9,zW+.24));
        else{W.add(box(2,2.8,.06,M('post'+k%5,()=>new T.MeshBasicMaterial({color:PC[k%5]})),x,2.9,zW+.24));W.add(box(1.6,.9,.07,M('postd',()=>new T.MeshBasicMaterial({color:0x14151c})),x,3.6,zW+.25));}
        W.add(box(.7,3.9,.7,tile,x+3,3.05,zQ-.6));                                        // piliers du quai
        W.add(box(.3,.3,5.2,concD,x+3,5.1,zQ-.4));                                        // poutres du plafond
        W.add(box(1.8,.08,.18,M('neonW',()=>new T.MeshBasicMaterial({color:0xe8fff2})),x,4.8,zQ));const gl=glowSprite(0xd8ffe8,3,.5);gl.position.set(x,4.7,zQ);W.add(gl);
        if(k%2===0)race.lamps.push(new T.Vector3(x,4.6,zQ+2));}
      // rame à quai, fenêtres éclairées
      const win=M('mwin',()=>{const t=ctex(128,32,(k)=>{k.fillStyle='#1a1c22';k.fillRect(0,0,128,32);for(let x=4;x<128;x+=22){k.fillStyle='#ffe9b8';k.fillRect(x,6,16,18);k.fillStyle='#4a3a2a';if((x/22|0)%3===1)k.fillRect(x+5,12,6,12);}});t.wrapS=T.RepeatWrapping;return new T.MeshBasicMaterial({map:t});});
      const body=M('mbody',()=>new T.MeshPhongMaterial({color:0xa7adb6,emissive:0x30343a,shininess:90,specular:0x888888}));
      const nCar=Math.max(1,Math.floor((L-10)/19));let x0=c-nCar*19/2;
      for(let k=0;k<nCar;k++,x0+=19){const xc2=x0+9.2;W.add(box(18.4,2.9,2.7,body,xc2,1.75,zR));const wb=box(18,1,2.74,win,xc2,2.25,zR);wb.material.map.repeat.set(5,1);W.add(wb);
        W.add(box(18.4,.22,2.76,M('mred',()=>new T.MeshBasicMaterial({color:0xff2e88})),xc2,1.4,zR));W.add(box(18.2,.3,2.5,concD,xc2,3.3,zR));}
      for(const xe of[c-nCar*19/2-.2,c+nCar*19/2-.6]){const h=glowSprite(0xfff1c4,1.6,.9);h.position.set(xe,1.4,zR);W.add(h);}
      // entrées : cadre béton + enseigne MÉTRO au-dessus de la route
      const ms=M('msign2',()=>new T.MeshBasicMaterial({map:textTex('MÉTRO','#ffd23f',256,64,'700 44px Chakra Petch, sans-serif','#14151c')}));
      for(const px of[a+.8,b-.8]){W.add(box(1.6,5.4,9,conc,px,2.7,-(RW/2+4.3)));W.add(box(.1,.9,3.4,ms,px+(px<c?-.85:.85),4.6,-(RW/2+.9)));}   // têtes de station (côté loin seulement : rien ne cache la route)
      W.add(box(L,.22,1.4,mWalk(),c,.11,RW/2+.7));W.add(box(L,1.2,.4,tile,c,.6,RW/2+1.6));
      {const gd=glowDecal(0xd8ffe8,L,RW*1.2,.1);gd.position.set(c,.02,0);W.add(gd);}
      continue;}
    if(z.k==='corniche'){
      // bord de côte : rochers et pins parasols côté caméra, glissière puis falaise et mer côté loin, phare au large
      const rk=M('rock',()=>new T.MeshLambertMaterial({color:0x6a5048,flatShading:true}));
      const sea=M('sea',()=>new T.MeshPhongMaterial({color:0x2a2350,shininess:150,specular:0xffb080,envMap:ENV,reflectivity:.2,combine:T.MixOperation}));
      const pm=M('pinM',()=>new T.MeshLambertMaterial({color:0x2c4a36,flatShading:true}));
      W.add(box(L,.12,1.2,M('grav',()=>new T.MeshLambertMaterial({color:0x4a3e3c})),c,-.04,-(RW/2+.4)));glis(a,b,-(RW/2+.8));
      W.add(box(L,3.4,1.2,rk,c,-1.7,-(RW/2+1.6)));
      for(let x=a;x<b;x+=rr(1.5,3))W.add(rock(rk,x,-rr(.6,1.8),-(RW/2+rr(1.8,3.2)),rr(1,2.2),rr(.8,1.6),rr(.8,1.4)));
      W.add(box(L+.1,.04,200,sea,c,-2.6,-(RW/2+102)));
      for(let i=0;i<Math.floor(L/2);i++){const g=glowDecal(rnd()<.7?0xff9a50:0xffe0c0,rr(.4,1.4),rr(3,7),.28);g.position.set(rr(a,b),-2.56,-rr(RW/2+3,40));W.add(g);}
      {const f=glowDecal(0xffffff,L,1.4,.18);f.position.set(c,-2.55,-(RW/2+3.4));W.add(f);}
      for(let x=a;x<b;x+=rr(2,4))W.add(rock(rk,x,rr(.6,2.2),RW/2+rr(2.4,4),rr(1.2,2.4),rr(1.4,3),rr(1,1.6)));
      for(let x=a+3;x<b;x+=rr(7,12)){const t=parasol(rr(4,6),pm);t.position.set(x,0,RW/2+rr(4.5,7));W.add(t);}
      for(let x=a+5;x<b;x+=16)lamp(x,false);
      {const px=c+rr(-L/4,L/4),pz=-17;W.add(rock(rk,px,-2.4,pz,4,2.2,3.5));
        const tw=M('phare',()=>new T.MeshLambertMaterial({map:ctex(16,64,(k)=>{for(let y=0;y<64;y+=16){k.fillStyle='#eeeae0';k.fillRect(0,y,16,8);k.fillStyle='#c8283a';k.fillRect(0,y+8,16,8);}})}));
        const t=new T.Mesh(new T.CylinderGeometry(.7,1.1,9,10),tw);t.position.set(px,3.8,pz);W.add(t);W.add(box(1.5,1,1.5,M('lant',()=>new T.MeshBasicMaterial({color:0xfff2c0})),px,8.8,pz));
        const gl=glowSprite(0xfff0c0,5,.9);gl.position.set(px,8.8,pz);W.add(gl);
        const beam=new T.Group();beam.position.set(px,8.8,pz);const bm=new T.Mesh(new T.PlaneGeometry(26,2.2),new T.MeshBasicMaterial({map:GLOW,color:0xfff0c0,transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));bm.position.x=13;beam.add(bm);W.add(beam);
        race.anim.push(now=>{beam.rotation.y=now/1400;});}
      continue;}
    if(z.k==='montagne'){
      // flanc de montagne : paroi rocheuse et sapins côté loin, ravin côté caméra
      const rk=M('rockM',()=>new T.MeshLambertMaterial({color:0x4a4250,flatShading:true}));
      const pm=M('sapin',()=>new T.MeshLambertMaterial({color:0x22402e,flatShading:true})),sn=M('neige',()=>new T.MeshLambertMaterial({color:0xf2eef8,flatShading:true}));
      W.add(box(L,.12,1.2,M('grav',()=>new T.MeshLambertMaterial({color:0x4a3e3c})),c,-.04,-(RW/2+.4)));
      for(let x=a;x<b;x+=rr(3,5)){const h=rr(4,8),sz=rr(1.4,2);W.add(rock(rk,x,h*.4,-(RW/2+1.6+sz),rr(2,3),h*.6,sz));}
      for(let x=a;x<b;x+=rr(3,6)){const h=rr(8,12);W.add(rock(rk,x,h*.45,-(RW/2+rr(7,9)),rr(3,5),h*.6,rr(2,3)));}
      for(let x=a+1;x<b;x+=rr(2.5,5)){const t=pine(rr(2.5,4.5),pm,rnd()<.4?sn:null);t.position.set(x,0,-(RW/2+rr(1.2,1.8)));W.add(t);}
      for(let x=a+2;x<b;x+=rr(3,6)){const t=pine(rr(3,5),pm,rnd()<.6?sn:null);t.position.set(x,rr(3.5,6),-(RW/2+rr(5,6.5)));W.add(t);}
      for(let x=a+10;x<b-3;x+=rr(26,34)){W.add(box(.08,1.6,.08,mPole(),x,.8,-(RW/2+.9)));const sg=new T.Mesh(new T.CircleGeometry(.55,3),M('chute',()=>new T.MeshBasicMaterial({map:ctex(64,64,(k)=>{k.fillStyle='#fff';k.fillRect(0,0,64,64);k.fillStyle='#d42435';k.fillRect(0,0,64,64);k.fillStyle='#fff';k.beginPath();k.moveTo(32,14);k.lineTo(54,52);k.lineTo(10,52);k.fill();k.fillStyle='#222';k.beginPath();k.arc(30,40,5,0,7);k.arc(38,44,4,0,7);k.fill();})})));sg.rotation.z=Math.PI/2;sg.position.set(x,1.8,-(RW/2+.85));W.add(sg);}
      // ravin : glissière, balises, cimes des sapins qui dépassent d'en bas
      glis(a,b,RW/2+.6);W.add(box(L,6,.6,rk,c,-3,RW/2+1.1));
      for(let x=a+1;x<b;x+=5){W.add(box(.14,.9,.14,M('bal',()=>new T.MeshLambertMaterial({color:0xeeeeee})),x,.45,RW/2+.35));W.add(box(.16,.14,.16,mAmber(),x,.8,RW/2+.35));}
      W.add(box(L,.04,60,M('vallee',()=>new T.MeshLambertMaterial({color:0x1a1424})),c,-12,RW/2+30));
      for(let x=a;x<b;x+=rr(1.5,3.5)){const t=pine(rr(10,15),pm,null);t.position.set(x,-12,RW/2+rr(3,12));W.add(t);}
      for(let x=a+8;x<b;x+=18)lamp(x,true);
      continue;}
    if(z.k==='cargo'&&decOK('cargo_poupe','cargo_milieu_a','cargo_milieu_b','cargo_proue','docks_proche')){
      // l'« Atlas Noir » modélisé dans Blender : poupe (16 m, château et cheminée), milieux alternés de 10,4 m, proue (14 m) ;
      // chaque morceau porte sa bande de quai, origine au bord de la route ; aux deux bouts, simple quai
      const zi=Z.indexOf(z),ta=zi===0?a-3*10.4:a,tb=zi===Z.length-1?b+3*10.4:b;
      const m=Math.max(1,Math.min(9,Math.floor((L-4-30)/10.4))),HL=30+m*10.4,h0=c-HL/2;
      let x=h0+16;{const g=decClone('cargo_poupe');g.position.set(x,0,-RW/2);W.add(g);}
      for(let j=0;j<m;j++,x+=10.4){const g=decClone(j%2?'cargo_milieu_b':'cargo_milieu_a');g.position.set(x,0,-RW/2);W.add(g);}
      {const g=decClone('cargo_proue');g.position.set(x,0,-RW/2);W.add(g);}
      const quaiV=M('quaiVide',()=>new T.MeshLambertMaterial({color:0x5a5148,emissive:0x1a1714}));
      for(const [q0,q1] of[[ta,h0],[h0+HL,tb]])if(q1-q0>.2){const sl=new T.Mesh(new T.PlaneGeometry(q1-q0,4.2,Math.ceil((q1-q0)/2),1),quaiV);sl.rotation.x=-Math.PI/2;sl.position.set((q0+q1)/2,.12,-(RW/2+2.1));W.add(sl);
        if(decOK('bollard'))for(let xb=q0+2;xb<q1-1;xb+=7.8){const g=decClone('bollard');g.position.set(xb,.12,-(RW/2+3.6));W.add(g);}}
      W.add(box(tb-ta,.04,200,water,(ta+tb)/2,-1.6,-(RW/2+104)));
      {const n=Math.max(1,Math.round((tb-ta)/10.4)),TS=(tb-ta)/n;for(let j=0;j<n;j++){const p=decClone('docks_proche');p.position.set(ta+j*TS,0,RW/2);p.scale.x=TS/10.4;W.add(p);}}
      {const tex=race.bitPort||(race.bitPort=new T.TextureLoader().load('img/bitume_port.png'));tex.wrapS=tex.wrapT=T.RepeatWrapping;
        const bm=M('bitPort'+DECLIT,()=>new T.MeshLambertMaterial({map:tex,emissive:new T.Color(DECLIT,DECLIT,DECLIT),emissiveMap:DECLIT>0?tex:null}));const L2=tb-ta,pl=new T.Mesh(new T.PlaneGeometry(L2,RW+.2,Math.ceil(L2/1.3),2),bm);
        const uv=pl.geometry.attributes.uv,pp=pl.geometry.attributes.position;for(let q=0;q<uv.count;q++)uv.setXY(q,(pp.getX(q)+L2/2)/10.4,(pp.getY(q))/10.4);uv.needsUpdate=true;
        pl.rotation.x=-Math.PI/2;pl.position.set(ta+L2/2,.004,0);W.add(pl);}
      for(let xl=a+6;xl<b;xl+=14)lamp(xl,xl<h0-1||xl>h0+HL+1);   // le long du cargo, les lampadaires passent côté trottoir (pas dans les amarres)
      continue;}
    if(z.k==='cargo'){
      // quai des cargos : on longe un énorme cargo amarré (coque, château, cheminée, conteneurs, passerelle, amarres)
      const qz=-(RW/2+2.1);
      W.add(box(L,1.3,3.4,concD,c,-.55,qz));W.add(box(L,.03,.22,M('qline',()=>new T.MeshBasicMaterial({color:0xffd23f})),c,.11,qz-1.55));
      W.add(box(L,.04,200,water,c,-1.6,-(RW/2+104)));
      const bolM=M('bol',()=>new T.MeshLambertMaterial({color:0xd9a520}));
      const HL=Math.min(L-12,110),hx0=c-HL/2,hx1=c+HL/2,hz=-(RW/2+10.6),hzN=hz+6;
      const red=M('hullR',()=>new T.MeshLambertMaterial({color:0x8a2a22})),blk=M('hullB',()=>new T.MeshLambertMaterial({color:0x3a4a5e,emissive:0x141a22,map:ctex(64,32,(k)=>{k.fillStyle='#3a4a5e';k.fillRect(0,0,64,32);k.fillStyle='#8a4a2c';for(let i=0;i<9;i++){const x=(i*23)%64;k.globalAlpha=.25+(i%3)*.15;k.fillRect(x,0,2+(i%2),10+(i*7)%20);}})}));
      blk.map.wrapS=T.RepeatWrapping;
      W.add(box(HL,2.5,12,red,c,-.35,hz));const up=box(HL,4.6,12,blk,c,3.2,hz);up.material.map.repeat.set(HL/8,1);W.add(up);
      W.add(box(HL,.25,12.1,M('hullW',()=>new T.MeshBasicMaterial({color:0xd8d2c0})),c,.95,hz));W.add(box(HL,.3,12.1,M('hullW',()=>new T.MeshBasicMaterial({color:0xd8d2c0})),c,5.4,hz));
      for(let x=hx0+3;x<hx1-2;x+=3.2){const ph=box(.5,.5,.05,M('hublot',()=>new T.MeshBasicMaterial({color:0xffe2a0})),x,4,hzN+.03);W.add(ph);}
      for(let x=hx0+20;x<hx1-8;x+=24){const f=glowSprite(0xfff0d0,5,.35);f.position.set(x,6,hzN+1.5);W.add(f);const dl=glowDecal(0xfff0d0,8,5,.12);dl.position.set(x,.13,qz);W.add(dl);}
      for(const [m,y,h] of[[red,-.35,2.5],[blk,3.2,4.6]]){const bw=new T.Mesh(new T.CylinderGeometry(6.93,6.93,h,3),m);bw.rotation.y=Math.PI/2;bw.scale.set(1,1,1.5);bw.position.set(hx1+3.46*1.5,y,hz);W.add(bw);}
      {const nm=new T.Mesh(new T.PlaneGeometry(9,1.4),new T.MeshBasicMaterial({map:textTex('ATLAS NOIR','#e8e2d0',512,80,'700 58px Chakra Petch, sans-serif'),transparent:true,depthWrite:false}));nm.position.set(hx1-6,2.9,hzN+.06);W.add(nm);}
      const cast=M('chateau',()=>new T.MeshLambertMaterial({color:0xd8d6d0,emissive:0xffffff,emissiveMap:ctex(64,64,(k)=>{k.fillStyle='#000';k.fillRect(0,0,64,64);for(let y=6;y<64;y+=16)for(let x=4;x<64;x+=10){if((x*y)%7<5){k.fillStyle='#ffd890';k.globalAlpha=.5+((x+y)%3)*.2;k.fillRect(x,y,6,6);}}})}));
      W.add(box(10,8,10,cast,hx0+6,9.5,hz));W.add(box(14,.5,11,M('chateauT',()=>new T.MeshLambertMaterial({color:0xbab6ae})),hx0+6,13.7,hz));
      W.add(box(3,5,3,M('funnel',()=>new T.MeshLambertMaterial({color:0x22252c})),hx0+3,16,hz));W.add(box(3.06,.9,3.06,M('funnelS',()=>new T.MeshBasicMaterial({color:0xff2e88})),hx0+3,17.1,hz));
      {const r=glowSprite(0xff2020,1.4,.9);r.position.set(hx0+8,15.1,hz);W.add(r);const f=glowSprite(0xffe0a0,6,.45);f.position.set(hx0+11.2,10.5,hzN+.4);W.add(f);}
      const cols=[0xb33a2a,0x2a6fb3,0x2f8f4a,0xc79a2a,0x6a3ab3,0x8a8f99];
      for(let x=hx0+13;x<hx1-5;x+=6.3)for(const dz of[-3,0,3]){const st=1+Math.floor(rnd()*3);for(let k=0;k<st;k++){const ci=Math.floor(rnd()*6);W.add(box(6.1,2.5,2.9,M('ctc'+ci,()=>new T.MeshLambertMaterial({color:cols[ci],map:ctex(64,32,(g)=>{g.fillStyle='#fff';g.fillRect(0,0,64,32);g.fillStyle='#0004';for(let i=0;i<64;i+=4)g.fillRect(i,0,2,32);})})),x+3,6.75+k*2.55,hz+dz));}}
      {const gx=hx0+16,ga=Math.atan2(5.3,10),gl=Math.hypot(10,5.3),gm=box(gl,.15,1.1,M('gang',()=>new T.MeshLambertMaterial({color:0x9aa0aa})),gx+5,2.85,hzN+.7);gm.rotation.z=ga;W.add(gm);
        W.add(beam(new T.Vector3(gx,1.2,hzN+1.25),new T.Vector3(gx+10,6.5,hzN+1.25),.05,rail));}
      const rope=M('rope',()=>new T.MeshLambertMaterial({color:0xcfc6a8}));
      for(let x=a+4,k=0;x<b-2;x+=7,k++){W.add(box(.5,.6,.5,bolM,x,.4,qz-1.1));if(x>hx0&&x<hx1)W.add(beam(new T.Vector3(x,.6,qz-1.1),new T.Vector3(x+(k%2?3:-3),5.4,hzN-.2),.06,rope));}
      for(let x=a+6;x<b;x+=14)lamp(x,true);
      // côté caméra : trottoir et hangars bas
      W.add(box(L,.22,3.4,mWalk(),c,.11,RW/2+1.7));W.add(box(L,.06,.1,mEdge(),c,.03,RW/2-.12));W.add(box(L,.06,.1,mEdge(),c,.03,-(RW/2-.12)));
      const corN=M('corN',()=>new T.MeshLambertMaterial({color:0x4e525a,map:ctex(64,64,(g)=>{g.fillStyle='#4e525a';g.fillRect(0,0,64,64);g.fillStyle='#3c3f46';for(let i=0;i<64;i+=6)g.fillRect(i,0,3,64);})}));
      for(let x=a;x<b;){const w=rr(10,18);W.add(box(w,2.2,4,corN,x+w/2,1.1,RW/2+5.6));const g=glowSprite(0xffd090,1.4,.5);g.position.set(x+w/2,1.9,RW/2+3.5);W.add(g);x+=w+rr(1,3);}
      continue;}
    if(z.k==='barrage'){
      // crête du barrage : lac calme côté loin, mur de béton qui plonge côté caméra, vannes qui crachent de l'eau
      const lake=M('lake',()=>new T.MeshPhongMaterial({color:0x2a2a52,shininess:160,specular:0xffb080,envMap:ENV,reflectivity:.25,combine:T.MixOperation}));
      for(const sg of[-1,1]){W.add(box(L,.9,.4,conc,c,.45,sg*(RW/2+.4)));W.add(box(L,.08,.42,M('parT',()=>new T.MeshLambertMaterial({color:0xb8b2a8})),c,.92,sg*(RW/2+.4)));}
      W.add(box(L,3,.8,concD,c,-1.5,-(RW/2+.9)));
      for(let x=a+8;x<b-4;x+=24){const sg=new T.Mesh(new T.PlaneGeometry(4.4,.7),M('damSign',()=>new T.MeshBasicMaterial({map:textTex('BARRAGE DU LAC NOIR','#14151c',512,80,'700 42px Chakra Petch, sans-serif','#e8e2d0')})));sg.position.set(x,.5,-(RW/2+.19));W.add(sg);}
      W.add(box(L+.1,.04,200,lake,c,-1.2,-(RW/2+101)));
      for(let i=0;i<Math.floor(L/1.2);i++){const g=glowDecal(rnd()<.7?0xff9a50:0xffe0c0,rr(.3,1),rr(3,8),.22);g.position.set(rr(a,b),-1.16,-rr(RW/2+2,14));W.add(g);}
      for(let x=a+1;x<b;x+=2.6){const bu=new T.Mesh(new T.SphereGeometry(.28,8,6),M('buoy'+((x/2.6|0)%2),()=>new T.MeshLambertMaterial({color:(x/2.6|0)%2?0xf2f2f2:0xd42435})));bu.position.set(x,-1.05,-(RW/2+7));W.add(bu);}
      W.add(box(L,.04,.04,M('rope',()=>new T.MeshLambertMaterial({color:0xcfc6a8})),c,-1,-(RW/2+7)));
      for(let tx=a+14;tx<b-6;tx+=34){const tz=-8.5;const tw=new T.Mesh(new T.CylinderGeometry(1.6,1.9,3,12),conc);tw.position.set(tx,-.3,tz);W.add(tw);
        W.add(box(3,2.4,3,M('vhouse',()=>new T.MeshLambertMaterial({color:0xcfc8bc})),tx,2.4,tz));W.add(box(3.4,.3,3.4,concD,tx,3.75,tz));
        W.add(box(1.2,.16,Math.abs(tz)-(RW/2+.6)-1.6,concD,tx,.75,(tz+1.6-(RW/2+.6))/2));const g=glowSprite(0xffe0a0,2.4,.8);g.position.set(tx,2.6,tz+1.6);W.add(g);}
      // rive d'en face : bande de terre et sapins
      {const pm=M('sapin',()=>new T.MeshLambertMaterial({color:0x22402e,flatShading:true}));W.add(box(L,1.4,14,M('rive',()=>new T.MeshLambertMaterial({color:0x2a2030})),c,-.9,-34));
        for(let x=a;x<b;x+=rr(1.5,3.5)){const t=pine(rr(3,6),pm,null);t.position.set(x,-.2,-rr(28,38));W.add(t);}}
      // côté caméra : le mur aval qui plonge, abris de vannes, embruns
      W.add(box(L,44,1,M('damF',()=>new T.MeshLambertMaterial({color:0x6a6670,map:ctex(64,64,(k)=>{k.fillStyle='#6a6670';k.fillRect(0,0,64,64);k.fillStyle='#5a5660';for(let y=0;y<64;y+=16)k.fillRect(0,y,64,2);k.fillRect(0,0,2,64);})})),c,-22,RW/2+1.1));
      W.add(box(L,.04,120,M('aval',()=>new T.MeshLambertMaterial({color:0x140f1c})),c,-44,RW/2+60));
      const st=smokeTex(),spr=[];
      for(let x=a+8;x<b-4;x+=16){W.add(box(2.2,1.5,1.6,M('vhouse',()=>new T.MeshLambertMaterial({color:0xcfc8bc})),x,.75,RW/2+1.4));
        for(let k=0;k<6;k++){const sp=new T.Sprite(new T.SpriteMaterial({map:st,color:0xdfe6f0,transparent:true,opacity:0,depthWrite:false}));W.add(sp);spr.push({sp,x,ph:k/6,dz:rr(1.4,2.8)});}}
      race.anim.push(now=>{for(const q of spr){const u=(now/2600+q.ph)%1;q.sp.position.set(q.x+(u-.5)*2,-3+u*11,RW/2+q.dz);const sc=2.5+u*6;q.sp.scale.set(sc,sc,1);q.sp.material.opacity=.55*Math.sin(u*Math.PI);}});
      for(let x=a+6;x<b;x+=12)lamp(x,true);
      continue;}
    if(z.k==='pont'){
      W.add(box(L,.04,260,water,c,-.01,0));
      for(const s of[-1,1]){W.add(box(L,.6,.35,conc,c,.3,s*(RW/2+.3)));W.add(box(L,.08,.08,mChrome(),c,1.05,s*(RW/2+.3)));W.add(box(L,.4,1.4,concD,c,-.2,s*(RW/2+1.1)));
        for(let x=a+1;x<b;x+=2.2)W.add(box(.06,.45,.06,mChrome(),x,.82,s*(RW/2+.3)));}
      const py=[a+5,b-5];for(const px of py)for(const s of[-1,1]){W.add(box(1.1,s<0?16:3.2,1.1,conc,px,(s<0?16:3.2)/2,s*(RW/2+1.4)));const r=glowSprite(0xff2020,1.2,.9);r.position.set(px,s<0?16.4:3.4,s*(RW/2+1.4));W.add(r);}
      for(let x=py[0]+3;x<py[1]-2;x+=3){const t=Math.abs(x-c)/(c-py[0]);const yT=16,yA=1.2+t*t*12;const hd=Math.min(x-py[0],py[1]-x);
        const cb=box(.05,yT-yA,.05,mChrome(),x,(yT+yA)/2,-(RW/2+1.4));W.add(cb);}
      const main=new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(py[0],16,-(RW/2+1.4)),new T.Vector3(c,-6,-(RW/2+1.4)),new T.Vector3(py[1],16,-(RW/2+1.4))),24,.09,5,false),mChrome());W.add(main);
      for(let x=a+4;x<b-2;x+=9){lamp(x,true);lamp(x+4.5,false);}
      for(let i=0;i<30;i++){const g=glowDecal(i%3?0xffa040:0x9fe9df,rr(.6,1.6),rr(4,9),.18);g.position.set(rr(a,b),.0,-rr(RW/2+4,60));W.add(g);}
      continue;}
    for(const s of[-1,1]){if(z.k!=='express'){W.add(box(L,.22,3.4,mWalk(),c,.11,s*(RW/2+1.7)));W.add(box(L,.06,.1,mEdge(),c,.03,s*(RW/2-.12)));}
      else{W.add(box(L,.8,.45,conc,c,.4,s*(RW/2+.35)));W.add(box(L,.06,.1,mEdge(),c,.03,s*(RW/2-.12)));}}
    if(z.k==='tunnel'){
      const tile=M('tile',()=>new T.MeshLambertMaterial({color:0x9a958a,map:ctex(64,64,(k)=>{k.fillStyle='#8f8a80';k.fillRect(0,0,64,64);k.strokeStyle='#6c675e';k.lineWidth=2;for(let i=0;i<64;i+=16){k.beginPath();k.moveTo(0,i);k.lineTo(64,i);k.stroke();k.beginPath();k.moveTo(i,0);k.lineTo(i,64);k.stroke();}})}));
      W.add(box(L,7,.6,tile,c,3.5,-(RW/2+3.7)));W.add(box(L,1.1,.6,tile,c,.55,RW/2+3.7));
      W.add(box(L,.5,4,concD,c,7.2,-(RW/2+1.9)));                                     // voûte (côté loin)
      for(const px of[a,b]){W.add(box(1.4,8.5,8,conc,px,4.25,-(RW/2+7)));}
      for(let x=a+1;x<b;x+=2.4){const g=glowSprite(0xffa040,1.5,.75);g.position.set(x,5.4,-(RW/2+3.3));W.add(g);W.add(box(1.2,.12,.15,M('tl',()=>new T.MeshBasicMaterial({color:0xffc070})),x,5.4,-(RW/2+3.35)));
        if(((x-a)/2.4|0)%3===0)race.lamps.push(new T.Vector3(x,5,-RW/2));}
      {const gd=glowDecal(0xff9a30,L,RW*1.2,.12);gd.position.set(c,.02,0);W.add(gd);}
      continue;}
    if(z.k==='docks'&&decOK('docks_loin_a','docks_loin_b','docks_proche')){
      // docks modélisés dans Blender : quai côté loin (vers -z), trottoir et clôture côté proche (vers +z), bitume dessiné
      // tranches de 10,4 m étirées de ±5 % pour remplir le quartier pile (sans déborder sur le voisin ni laisser de trou) ;
      // au début et à la fin de la course, on prolonge pour ne pas voir le vide
      const zi=Z.indexOf(z),ta=zi===0?a-3*10.4:a,tb=zi===Z.length-1?b+3*10.4:b,n=Math.max(1,Math.round((tb-ta)/10.4)),TS=(tb-ta)/n,sx=TS/10.4;
      // à l'intérieur d'un virage serré (ou si un autre bout de route passe près), une tranche de conteneurs se plierait sur elle-même :
      // on y met un quai dégagé (dalle + clôture) à la place
      const quaiV=M('quaiVide',()=>new T.MeshLambertMaterial({color:0x5a5148,emissive:0x1a1714}));
      for(let j=0;j<n;j++){const x=ta+j*TS;
        if(sideRoom(x-1,x+TS+1,-(RW/2+14.6))){const f=decClone(j%2?'docks_loin_b':'docks_loin_a');f.position.set(x,0,-RW/2);f.scale.x=sx;W.add(f);}
        else{const sl=new T.Mesh(new T.PlaneGeometry(TS,14.6,10,12),quaiV);sl.rotation.x=-Math.PI/2;sl.position.set(x+TS/2,.12,-(RW/2+7.3));W.add(sl);const d=sideDepth(x-1,x+TS+1,-1,RW)-RW/2;
          if(d>6.2){const q=decClone('docks_proche');q.position.set(x+TS,0,-RW/2);q.rotation.y=Math.PI;q.scale.x=sx;W.add(q);}}
        if(sideRoom(x-1,x+TS+1,RW/2+6)){const p=decClone('docks_proche');p.position.set(x,0,RW/2);p.scale.x=sx;W.add(p);}}
      {const tex=race.bitPort||(race.bitPort=new T.TextureLoader().load('img/bitume_port.png'));tex.wrapS=tex.wrapT=T.RepeatWrapping;
        const bm=M('bitPort'+DECLIT,()=>new T.MeshLambertMaterial({map:tex,emissive:new T.Color(DECLIT,DECLIT,DECLIT),emissiveMap:DECLIT>0?tex:null}));const L2=tb-ta,pl=new T.Mesh(new T.PlaneGeometry(L2,RW+.2,Math.ceil(L2/1.3),2),bm);
        const uv=pl.geometry.attributes.uv,pp=pl.geometry.attributes.position;for(let q=0;q<uv.count;q++)uv.setXY(q,(pp.getX(q)+L2/2)/TS,(pp.getY(q))/10.4);uv.needsUpdate=true;
        pl.rotation.x=-Math.PI/2;pl.position.set(ta+L2/2,.004,0);W.add(pl);}
      // grues et passerelle : trop profondes pour se tordre avec la route, elles restent rigides et sont posées sur le tracé
      // seulement là où la route est droite sur toute leur largeur et où aucun autre bout de route (ni son décor) ne passe dessous
      const cranes=[];
      if(decOK('grue_portique'))for(let x=a+12;x<b-10;){if(rigidClear(x,-(RW/2+16),Math.PI,[-9.5,9.5,-14.5,10.5],RW,14)){const g=decClone('grue_portique',{paint:'#d9a520'});rigid(g);placeRigid(g,x,-(RW/2+16),Math.PI,0);W.add(g);cranes.push(x);x+=42;}else x+=3;}
      if(decOK('passerelle')&&L>30)for(let x=a+L*.55,k=0;k<12;k++,x+=(k%2?1:-1)*k*3){if(x<a+4||x>b-4||cranes.some(q=>Math.abs(q-x)<12))continue;
        if(rigidClear(x,-(RW/2+13.6),Math.PI,[-1.3,1.3,-.5,12.9],RW,10)){const g=decClone('passerelle');rigid(g);placeRigid(g,x,-(RW/2+13.6),Math.PI,0);W.add(g);break;}}
      if(decOK('bollard'))for(let x=ta+2.6;x<tb;x+=7.8){if(cranes.some(q=>Math.abs(q-x)<1.5))continue;const g=decClone('bollard');g.position.set(x,0,-(RW/2+13.9));W.add(g);}
      W.add(box(tb-ta,.04,90,water,(ta+tb)/2,-1.6,-(RW/2+14.5+45)));
      for(let x=a+6,k=0;x<b;x+=14,k++)lamp(x,k%2===0);
      continue;}
    if(z.k==='docks'){
      const cols=[0xb33a2a,0x2a6fb3,0x2f8f4a,0xc79a2a,0x6a3ab3,0x8a8f99];
      for(let x=a;x<b;){const w=6.1,st=1+Math.floor(rnd()*3);for(let k=0;k<st;k++){const cm=M('ct'+(k+x|0)%6,()=>new T.MeshLambertMaterial({color:cols[Math.floor(rnd()*6)],map:ctex(64,32,(g)=>{g.fillStyle='#fff';g.fillRect(0,0,64,32);g.fillStyle='#0004';for(let i=0;i<64;i+=4)g.fillRect(i,0,2,32);})}));
          W.add(box(w,2.5,2.4,cm,x+w/2,1.25+k*2.55,-(RW/2+5.5)));if(rnd()<.6)W.add(box(w,2.5,2.4,cm,x+w/2,1.25+k*2.55,-(RW/2+8.2)));}x+=w+rr(.3,3);}
      for(let x=a+12;x<b;x+=38){const y=M('crane',()=>new T.MeshLambertMaterial({color:0xd9a520}));for(const dz of[-10,-22]){W.add(box(.6,18,.6,y,x-4,9,dz));W.add(box(.6,18,.6,y,x+4,9,dz));}W.add(box(9,.8,14,y,x,18,-16));W.add(box(.8,.8,22,y,x,19,-12));const r=glowSprite(0xff2020,1.4,.9);r.position.set(x,19.6,-2);W.add(r);}
      W.add(box(L,.04,80,water,c,-.01,-(RW/2+52)));
      for(let x=a+3;x<b;x+=8){const bl=box(.4,.5,.4,M('bol',()=>new T.MeshLambertMaterial({color:0xd9a520})),x,.25,RW/2+3.3);W.add(bl);}
      for(let x=a+6,k=0;x<b;x+=14,k++)lamp(x,k%2===0);
      continue;}
    if(z.k==='indus'){
      const cor=M('cor',()=>new T.MeshLambertMaterial({color:0x5a5e66,map:ctex(64,64,(g)=>{g.fillStyle='#5a5e66';g.fillRect(0,0,64,64);g.fillStyle='#454850';for(let i=0;i<64;i+=6)g.fillRect(i,0,3,64);})}));
      for(let x=a;x<b-6;){const w=Math.min(rr(14,24),b-x),h=rr(6,10),d=rr(12,18);   // jamais au-delà du quartier (le voisin a son propre décor)
        W.add(box(w,h,d,cor,x+w/2,h/2,-(RW/2+4+d/2)));W.add(box(w*.9,.4,d,concD,x+w/2,h+.2,-(RW/2+4+d/2)));
        for(let k=0;k<Math.floor(w/6);k++){W.add(box(3.4,3.6,.1,M('door',()=>new T.MeshLambertMaterial({color:0x8a8270})),x+3+k*6,1.8,-(RW/2+3.95)));const g=glowSprite(0xffd090,1.6,.5);g.position.set(x+3+k*6,4.2,-(RW/2+3.7));W.add(g);}
        if(rnd()<.5){const ch=new T.Mesh(new T.CylinderGeometry(.7,.9,rr(16,24),10),concD);ch.position.set(x+w*.7,ch.geometry.parameters.height/2,-(RW/2+4+d));W.add(ch);const r=glowSprite(0xff2020,1.2,.9);r.position.set(ch.position.x,ch.geometry.parameters.height+.3,ch.position.z);W.add(r);}
        x+=w+rr(1,4);}
      for(let x=a;x<b;x+=rr(5,9))W.add(box(.12,1.6,rr(3,5),M('fence2',()=>new T.MeshLambertMaterial({color:0x2a2c33})),x,.8,RW/2+3.3));
      for(let x=a+6,k=0;x<b;x+=14,k++)lamp(x,k%2===0);
      continue;}
    if(z.k==='express'){
      for(let x=a;x<b;x+=4.2)W.add(box(4,3.2,.25,M('nw',()=>new T.MeshLambertMaterial({color:0x2e3a40})),x+2,1.6+.8,-(RW/2+.9)));
      for(let x=a;x<b-4;){const w=Math.min(rr(8,14),b-x),h=rr(12,40),d=rr(10,14),bd=makeBuilding(w,h,d,true);bd.position.set(x+w/2,0,-(RW/2+14+d/2));W.add(bd);x+=w+rr(2,6);}
      for(let x=a+6;x<b;x+=12)lamp(x,true);
      continue;}
    if(z.k==='boulevard'){
      // boulevard des enseignes : immeubles bas couverts d'enseignes géantes, marquise de cinéma, reflets colorés sur le bitume
      const SIGNS=[['LE MIRAGE',0xffd23f,'#ffd23f'],['ARCADE ZÉNITH',0x2ee6ff,'#2ee6ff'],['KARAOKÉ',0xff2e88,'#ff2e88'],['DINER 24H',0xff6a3a,'#ff6a3a'],['DISCO NOVA',0xb388ff,'#b388ff'],['BOWLING',0x7cff6b,'#7cff6b']];
      const BLADES=[['HÔTEL',0xff2e88,'#ff4fa0'],['BAR',0x2ee6ff,'#2ee6ff'],['CINÉ',0xffd23f,'#ffd23f'],['JEUX',0x7cff6b,'#7cff6b']];
      let k=0;
      for(let x=a;x<b;k++){const w=rr(8,13),h=rr(7,11),d=rr(9,12),bd=makeBuilding(w,h,d,true);const zf=-(RW/2+3.6);bd.position.set(x+w/2,0,zf-d/2);W.add(bd);
        const S=SIGNS[(k+Math.floor(rnd()*2))%SIGNS.length];
        if(k%3===0){// marquise de cinéma
          W.add(box(w*.85,.9,2.4,M('marq',()=>new T.MeshLambertMaterial({color:0x2a1830})),x+w/2,3.3,zf+1.2));
          W.add(box(w*.85,.08,2.3,M('marqU',()=>new T.MeshBasicMaterial({color:0xfff0c8})),x+w/2,2.84,zf+1.2));
          const tp=new T.Mesh(new T.PlaneGeometry(w*.8,.8),new T.MeshBasicMaterial({map:textTex(S[0],S[2],512,64,'700 46px Chakra Petch, sans-serif','#140a18')}));tp.position.set(x+w/2,3.3,zf+2.42);W.add(tp);
          const bulbs=[];for(let i=0;i<Math.floor(w*.85/.5);i++){const bl=glowSprite(0xffe0a0,.45,.9);bl.position.set(x+w*.075+i*.5+.25,3.82,zf+2.45);W.add(bl);bulbs.push(bl);}
          race.anim.push(now=>{const t=Math.floor(now/140);bulbs.forEach((bl,i)=>bl.material.opacity=(i+t)%3===0?.15:.95);});
          const gl=glowDecal(0xfff0c8,w*.9,4,.22);gl.position.set(x+w/2,.02,zf+2);W.add(gl);}
        else{// grande enseigne au néon sur la façade, qui clignote parfois
          const sw=Math.min(w*.95,9),tp=new T.Mesh(new T.PlaneGeometry(sw,sw*.2),new T.MeshBasicMaterial({map:textTex(S[0],S[2],512,92,'700 66px Chakra Petch, sans-serif'),transparent:true,depthWrite:false}));tp.position.set(x+w/2,rr(4.5,Math.min(h-1.2,7)),zf+.08);W.add(tp);
          const gl=glowSprite(S[1],sw*1.3,.4);gl.position.copy(tp.position);gl.position.z+=.4;W.add(gl);
          if(rnd()<.45){const ph=rnd()*9;race.anim.push(now=>{const on=Math.sin(now/90+ph)>-.85||Math.sin(now/1300+ph)>0;tp.material.opacity=on?1:.15;gl.material.opacity=on?.4:.05;});}}
        // reflet sur la chaussée mouillée
        {const rf=glowDecal(S[1],3,RW*1.2,.3);rf.position.set(x+w/2,.017,0);W.add(rf);}
        // enseigne « drapeau » verticale, perpendiculaire à la façade
        if(k%2===1){const B=BLADES[k%BLADES.length],bh=.75*B[0].length;const bm=box(.25,bh,1.1,M('blade',()=>new T.MeshLambertMaterial({color:0x14101c})),x+.4,4+bh/2,zf+.7);W.add(bm);
          const pl=new T.Mesh(new T.PlaneGeometry(1,bh*.96),new T.MeshBasicMaterial({map:vTextTex(B[0],B[2],'#14101c')}));pl.rotation.y=-Math.PI/2;pl.position.set(x+.26,4+bh/2,zf+.7);W.add(pl);
          const g=glowSprite(B[1],bh*1.2,.35);g.position.set(x,4+bh/2,zf+.7);W.add(g);}
        x+=w+rr(.2,1.2);}
      for(let x=a;x<b;){const w=rr(4,7);W.add(box(w,1.4,1.6,M('shop',()=>new T.MeshLambertMaterial({color:0x14151a})),x+w/2,.7,RW/2+4.2));const nc=NEONS[Math.floor(rnd()*NEONS.length)];W.add(box(w*.7,.18,.06,new T.MeshBasicMaterial({color:nc}),x+w/2,1.15,RW/2+3.38));const g=glowSprite(nc,w,.3);g.position.set(x+w/2,1.1,RW/2+3.2);W.add(g);x+=w+rr(.2,1.5);}
      for(let x=a+6,k2=0;x<b;x+=13,k2++)lamp(x,k2%2===0);
      continue;}
    // ville : immeubles, néons, vitrines basses côté caméra
    for(let x=a;x<b-4;){const w=Math.min(rr(6,12),b-x),h=rr(7,28),d=rr(9,14),bd=makeBuilding(w,h,d,false);bd.position.set(x+w/2,0,-(RW/2+3.6+d/2));W.add(bd);x+=w+rr(.3,2.5);}
    for(let x=a;x<b;){const w=rr(4,7);W.add(box(w,1.4,1.6,M('shop',()=>new T.MeshLambertMaterial({color:0x14151a})),x+w/2,.7,RW/2+4.2));if(rnd()<.5){const nc=NEONS[Math.floor(rnd()*NEONS.length)];W.add(box(w*.7,.18,.06,new T.MeshBasicMaterial({color:nc}),x+w/2,1.15,RW/2+3.38));const g=glowSprite(nc,w,.25);g.position.set(x+w/2,1.1,RW/2+3.2);W.add(g);}x+=w+rr(.2,1.5);}
    for(let x=a+6,k=0;x<b;x+=13,k++)lamp(x,k%2===0);
  }
  race.RW=RW;race.len=len;
  // mémoire de la carte graphique : seules les textures cuites de cette course restent chargées (les autres reviennent si besoin)
  const used=new Set();W.traverse(o=>{if(o.material&&o.material.userData&&o.material.userData.cooked)used.add(o.material);});
  for(const k in DECM){const m=DECM[k];if(m&&m.userData.cooked&&!used.has(m)&&m.map)m.map.dispose();}
}
function syncCars(R,NL,now,o){
  if(race.R!==R){while(race.carG.children.length)race.carG.remove(race.carG.children[0]);
    for(const c of R.cars){c._m=carBeams(makeCar(c.model||'std',c.color,{spoiler:c.player,accent:c.player,parts:c.parts,glow:c.player&&o.flashy?c.color:null,cop:c.cop,van:c.van}));race.carG.add(c._m);rigid(c._m);
      if(!c.player){c._g=makeGhost(c.model||'std');setGhostColor(c._g,c.color);race.carG.add(c._g);rigid(c._g);}}
    race.R=R;}
  for(const c of R.cars)if(!c._m){c._m=carBeams(makeCar(c.model||'std',c.color,{cop:c.cop,van:c.van}));race.carG.add(c._m);rigid(c._m);if(!c.player){c._g=makeGhost(c.model||'std');setGhostColor(c._g,c.color);race.carG.add(c._g);rigid(c._g);}}
  for(const c of R.cars){const m=c._m;if(!m)continue;
    const sp=c.spinT&&now-c.spinT<900?(now-c.spinT)/900*Math.PI*3:0;
    rigid(m);m.scale.setScalar(.92);{const ty=c.van&&c.bar>=R.turn?Math.PI/2:0;m.userData.yaw=(m.userData.yaw||0)+(ty-(m.userData.yaw||0))*.12;}placeRigid(m,c.vx*CW+CW/2,lz(c.vl,NL),sp-(c.lane-c.vl)*.6+(m.userData.yaw||0));
    const mv=(c.p-c.vx);for(const w of m.userData.wheels)w.userData.sp.rotation.y-=mv*.9;
    if(m.userData.bar){const on=Math.floor(now/160)%2;m.userData.bar[0].color.setHex(on?0xff2030:0x300508);m.userData.bar[1].color.setHex(on?0x081030:0x2050ff);}
    if(c._g){const show=R.phase==='player'&&!c.done&&c.intent&&c.style!=='fantome'&&(c.intent.to!==c.p||c.intent.lane!==c.lane);c._g.visible=!!show;
      if(show){placeRigid(c._g,c.intent.to*CW+CW/2,lz(c.intent.lane,NL),0);c._g.scale.setScalar(.92);}}
  }
}
race.frame=(R,now,NL,vis,o)=>{o=o||{};
  const v=race.v;if(!v||!v.size())return false;
  const dt=Math.min(.05,(now-race.last)/1000);race.last=now;
  if(race.T!==R.T||race.NL!==NL){buildTrack(R.T,NL);race.T=R.T;race.NL=NL;race.R=null;race.camX=P0(R).vx*CW;}
  const fresh=race.R!==R;syncCars(R,NL,now,o);if(fresh){race.introT=now;race.camX=P0(R).vx*CW+CW/2+CW*.3;race.chk=0;race.bad=0;race.probed=0;bendScene(v.scene);race.applyBad(v.scene);race.lampsB=race.lamps.map(l=>bendJS(l.x,l.y,l.z,new T.Vector3()));}
  if(race.badSigs.length&&!fresh)race.applyBad(race.carG);
  const me=P0(R),mx=me.vx*CW+CW/2;
  const kk0=Math.max(0,Math.min(1,(1.4-v.w/v.h)/.4));race.camX+=(mx+CW*.3*(1-kk0)-race.camX)*Math.min(1,dt*5);if(race.camOv!=null)race.camX=race.camOv;   // vue libre (tests de décor)
  const sh=R.shake>0?R.shake:0,jx=(Math.random()-.5)*.5*sh,jy=(Math.random()-.5)*.35*sh;
  const near=(NL<=2?.86:NL>=4?1.12:1)*.86*1.1;
  const asp=v.w/v.h,kk=Math.max(0,Math.min(1,(1.4-asp)/.4));// écran étroit (téléphone en portrait) : caméra derrière la voiture
  // cap de la caméra lissé (regarde un peu devant) : elle suit les épingles sans à-coups ; hauteur = relief de la route
  const hb0=bendJS(race.camX,0,0,new T.Vector3()),tgt=bendJS(race.camX+2,0,0,new T.Vector3()).th;
  if(race.camTh==null||fresh)race.camTh=tgt;{let d=tgt-race.camTh;d-=2*Math.PI*Math.floor((d+Math.PI)/(2*Math.PI));race.camTh+=d*Math.min(1,dt*3);}
  const ca=Math.cos(race.camTh),sa=Math.sin(race.camTh),hy=Math.max(hb0.h||0,bendJS(race.camX+10,0,0,new T.Vector3()).h||0),loc=(dx,y,dz,o)=>o.set(hb0.x+dx*ca-dz*sa,y+hy,hb0.z+dx*sa+dz*ca);
  loc(-5-7*kk,(17-2*kk)*near+jy,(14.5-13*kk)*near,v.cam.position);v.cam.position.x+=jx;const LK=bendJS(race.camX+8.5-4.5*kk,0,-.6*(1-kk),new T.Vector3(),true);
  // départ : la caméra part au ras de ta voiture puis s'élève jusqu'à la vue de jeu
  const iu=(now-(race.introT||0))/3000;
  if(iu<1&&!o.noIntro){const pb=bendJS(mx,0,lz(me.vl,NL),new T.Vector3()),c2=Math.cos(pb.th),s2=Math.sin(pb.th),ph=pb.h||0,pl=(dx,y,dz)=>new T.Vector3(pb.x+dx*c2-dz*s2,y+ph,pb.z+dx*s2+dz*c2);
    const w=iu<.3?0:Math.min(1,(iu-.3)/.7),e=w*w*(3-2*w),orb=(1-e);
    const p1=pl(-5.2+3.4*Math.min(1,iu/.3),1.25,3.0+1.5*orb*Math.sin(iu*2.2)),l1=pl(2.2,.55,-.2);
    v.cam.position.lerpVectors(p1,v.cam.position.clone(),e);LK.lerpVectors(l1,LK.clone(),e);}
  v.cam.lookAt(LK);if(race.camFn)race.camFn(v.cam,T);   // caméra libre (tests de décor)
  {const hb=bendJS(race.camX,0,0,new T.Vector3());race.sky.position.set(hb.x-race.camX*.15,hb.h||0,hb.z);race.sky.rotation.y=-hb.th;}
  race.rain.position.set(race.camX+8,0,0);if(race.rain.visible)stepRain(race.rain,dt);for(const f of race.anim)f(now);
  {const near2=race.lamps.map((l,i)=>({i,d:Math.abs(l.x-race.camX-6)+Math.abs(l.z)*.3})).sort((a,b)=>a.d-b.d);race.lights.forEach((p,k)=>{const n=near2[k];if(n){p.position.copy(race.lampsB[n.i]);p.visible=true;}else p.visible=false;});}
  const blink=Math.floor(now/420)%2===0;for(const h of race.hazards){if(h.userData.banned){h.visible=false;continue;}h.material.opacity=blink?1:.12;}
  // brouillard de course (cases pas encore révélées)
  for(let i=0;i<race.cells.length;i++)race.cells[i].visible=i<=vis;
  const fx0=(vis+1)*CW,fx1=(race.len+2)*CW;if(fx1>fx0){race.fogBox.visible=true;race.fogBox.scale.set(fx1-fx0+40,race.RW+.4,1);race.fogBox.position.set((fx0+fx1+40)/2,.05,0);}else race.fogBox.visible=false;
  // repère du joueur, nitro
  race.ring.position.set(me._m.position.x,me._m.position.y+.02,me._m.position.z);race.ring.rotation.z=-me._m.rotation.y;race.ring.material.color.set(me.color);
  if(R.boost>now){if(race.flame.parent!==me._m)me._m.add(race.flame);race.flame.position.set(-me._m.userData.L/2,.42,0);race.flame.scale.set(1+Math.random()*.5,1,1);race.flame.visible=true;}else race.flame.visible=false;
  BEND.u.uBend.value=BEND.off?0:1;v.render();BEND.u.uBend.value=0;
  race.chk=(race.chk||0)+1;if(race.safe<3&&race.chk%15===0&&race.chk<=900)try{race.check();}catch(e){}
  return true;
};
const P0=R=>R.cars[0];
const V3=new T.Vector3();
race.proj=(cell,l,h)=>{const v=race.v;bendJS(cell*CW+CW/2,h==null?1.6:h,lz(l,race.NL),V3);V3.project(v.cam);return{x:(V3.x+1)/2*v.w,y:(1-V3.y)/2*v.h,z:V3.z};};
race.clear=()=>{const v=race.v;if(v&&v.size()){v.r.setClearColor(BG,1);v.r.clear();}};

/* =====================================================================
   ROUTE : la voiture vue de derrière entre deux épreuves
   ===================================================================== */
const drive={v:null};
const LOOPZ=200;
drive.init=(canvas)=>{const v=drive.v=makeView(canvas,{fov:55,fog:.022,bloom:.75});const S=v.scene;
  drive.lights=addLights(S,4);drive.rain=makeRain(1600,40,18,60);S.add(drive.rain);
  const RW=9;drive.RW=RW;
  const road=new T.Mesh(new T.PlaneGeometry(RW,600),new T.MeshPhongMaterial({color:0x17181d,shininess:95,specular:0x3c3c42}));road.rotation.x=-Math.PI/2;road.position.z=-250;S.add(road);
  const ground=new T.Mesh(new T.PlaneGeometry(300,600),new T.MeshPhongMaterial({color:0x0b0c0f,shininess:40,specular:0x202024}));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.02,-250);S.add(ground);
  const walk=mWalk();drive.tiles=[];for(let z=0;z<200;z+=4)for(const s of[-1,1]){const t=new T.Group();t.add(box(3.4,.22,4.02,walk,s*(RW/2+1.7),.11,0));t.add(box(.1,.05,4.02,mEdge(),s*(RW/2-.12),.03,0));S.add(t);drive.tiles.push({m:t,z});}
  drive.dash=[];for(let i=0;i<40;i++){for(const x of[-RW/6,RW/6]){const d=box(.12,.02,1.8,mDash(),x,.02,0);S.add(d);drive.dash.push({m:d,z:i*5});}}
  drive.props=[];seed=4242;
  for(const s of[-1,1])for(let z=0;z<LOOPZ;){const w=rr(7,13),h=rr(8,30),d=rr(9,13),b=makeBuilding(w,h,d,false);b.rotation.y=-s*Math.PI/2;S.add(b);drive.props.push({m:b,z:z+w/2,x:s*(RW/2+3.6+d/2),half:w/2});z+=w+rr(.5,3);}
  drive.lamps=[];for(let z=0,k=0;z<LOOPZ;z+=16,k++)for(const s of[-1,1]){const lp=makeLamp();lp.rotation.y=s>0?-Math.PI/2:Math.PI/2;S.add(lp);drive.props.push({m:lp,z:z+(s>0?8:0),x:s*(RW/2+.9),half:.5,lamp:1});}
  drive.cross=new T.Group();{const c=new T.Mesh(new T.PlaneGeometry(300,RW),new T.MeshPhongMaterial({color:0x17181d,shininess:95,specular:0x3c3c42}));c.rotation.x=-Math.PI/2;c.position.y=.01;drive.cross.add(c);
    for(const s of[-1,1])for(const sx of[-1,1])drive.cross.add(box(150,.05,.1,mEdge(),sx*(RW/2+75),.03,s*(RW/2-.12)));
    const stop=box(RW/2,.02,.3,mDash(),RW/4,.025,RW/2+.6);drive.cross.add(stop);
    for(let x=RW/2+2;x<150;x+=5)for(const sx of[-1,1])drive.cross.add(box(1.8,.02,.12,mDash(),sx*x,.02,0));
    for(const sx of[-1,1])for(const sz of[-1,1]){drive.cross.add(box(150,.22,3.4,mWalk(),sx*(RW/2+75),.11,sz*(RW/2+1.7)));
      for(let x=RW/2+4;x<150;){const w=rr(7,13),h=rr(8,28),d=rr(9,13),b=makeBuilding(w,h,d,false);b.position.set(sx*(x+w/2),0,sz*(RW/2+3.6+d/2));b.rotation.y=sz>0?Math.PI:0;drive.cross.add(b);x+=w+rr(.5,3);}
      for(let x=RW/2+6;x<110;x+=16){const lp=makeLamp();lp.position.set(sx*x,0,sz*(RW/2+.9));lp.rotation.y=sz>0?Math.PI:0;drive.cross.add(lp);}}
  }
  S.add(drive.cross);
  drive.signs=new T.Group();S.add(drive.signs);drive.signKey='';
  const ash=new T.Shape();ash.moveTo(-.9,-.5);ash.lineTo(0,.5);ash.lineTo(.9,-.5);ash.lineTo(.55,-.5);ash.lineTo(0,.12);ash.lineTo(-.55,-.5);
  drive.chevG=new T.ShapeGeometry(ash);drive.arrows=new T.Group();S.add(drive.arrows);
  drive.car=null;drive.carKey='';
  const hl=new T.SpotLight(0xfff0d0,2.2,40,.5,.6,1.5);drive.head=hl;S.add(hl);S.add(hl.target);
  // vie de la rue : voiture à doubler, circulation en face, flic, vapeur, feux tricolores
  drive.tf={ahead:liveCar('bombee','#7a1e28',{keepPaint:1}),on:[liveCar('citadine','#c9c9c9',{keepPaint:1}),liveCar('monospace','#24365e',{keepPaint:1}),liveCar('bus','#1d5a44',{keepPaint:1})],cop:makeCar('std','#e4e7ee',{cop:1})};
  [drive.tf.ahead,...drive.tf.on,drive.tf.cop].forEach(c=>{c.visible=false;S.add(c);});
  drive.copL=[new T.PointLight(0xff2030,0,14,2),new T.PointLight(0x2050ff,0,14,2)];drive.copL.forEach(l=>S.add(l));
  drive.ind=[0,1,2,3].map(()=>{const g=glowSprite(0xffa020,.9,0);S.add(g);return g;});drive.brk=[0,1].map(()=>{const g=glowSprite(0xff1a2a,1.1,0);S.add(g);return g;});
  const st=smokeTex();drive.steam=[];for(let i=0;i<36;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:st,color:0xc9ccd6,transparent:true,opacity:0,depthWrite:false}));sp.visible=false;S.add(sp);drive.steam.push({s:sp,life:0});}
  drive.vents=[{z:22,x:-2.6},{z:71,x:2.9},{z:118,x:-.4},{z:163,x:3.1}];drive.ventT=0;
  drive.tl=[];for(const sx of[-1,1])for(const sz of[-1,1]){const g=new T.Group();g.add(box(.16,4.4,.16,mPole(),0,2.2,0));g.add(box(.42,1.2,.42,mDark(),0,4.2,0));
    const lt=glowSprite(0xff2a2a,1.6,.9);lt.position.set(0,4.2,0);g.add(lt);const c=box(.3,.3,.08,new T.MeshBasicMaterial({color:0xff2a2a}),0,4.2,sz>0?.22:-.22);g.add(c);g.userData={sx,sz,lt,c};S.add(g);drive.tl.push(g);}
  drive.last=performance.now();
};
function signTex(o){return ctex(384,150,(k,w,h)=>{k.fillStyle='#0b0c12';k.fillRect(0,0,w,h);k.strokeStyle=o.col;k.lineWidth=o.sel?12:6;k.strokeRect(6,6,w-12,h-12);
  k.fillStyle=o.col;k.textAlign='center';k.textBaseline='middle';k.font='700 28px Chakra Petch, sans-serif';k.fillStyle='#fff';k.fillText(o.arrow,w/2,38);k.fillStyle=o.col;k.font='700 46px Chakra Petch, sans-serif';k.fillText(o.label,w/2,98);});}
drive.frame=(D,now,o)=>{
  const v=drive.v;if(!v||!v.size())return false;
  const dt=Math.min(.05,(now-drive.last)/1000);drive.last=now;
  const md=o.model||'std',ck=GLBV+'|'+md+'|'+o.paint+'|'+(o.flashy?1:0)+'|'+(o.parts||[]).join(',');
  if(drive.carKey!==ck){if(drive.car)v.scene.remove(drive.car);drive.car=carBeams(makeCar(md,o.paint,{spoiler:md==='std'?1:0,glow:o.flashy?o.paint:null,parts:o.parts}));v.scene.add(drive.car);drive.carKey=ck;}
  const off=D.off*5;
  for(const p of drive.props){let z=-(((p.z-off)%LOOPZ+LOOPZ)%LOOPZ)+12;p.m.position.set(p.x,0,z);p.m.visible=true;p.zz=z;}
  const zj0=-(D.zJ*5),fk=D.zJ<34;
  for(const d of drive.dash){d.m.position.z=-(((d.z-off)%200+200)%200)+12;d.m.visible=!(fk&&Math.abs(d.m.position.z-zj0)<drive.RW/2+1);}
  for(const t of drive.tiles){const z=-(((t.z-off)%200+200)%200)+12;t.m.position.z=z;t.m.visible=!(fk&&Math.abs(z-zj0)<drive.RW/2+2);}
  const zj=-(D.zJ*5);
  const fork=D.zJ<34;drive.cross.visible=fork;drive.cross.position.z=zj;
  if(fork)for(const p of drive.props)if(Math.abs(p.zz-zj)<drive.RW/2+p.half+(p.lamp?1:15))p.m.visible=false;
  // panneaux
  const key=fork?o.opts.map(s=>s.label+s.sel+s.dir).join('|'):'';
  if(key!==drive.signKey){while(drive.signs.children.length)drive.signs.remove(drive.signs.children[0]);
    for(const s of o.opts){const t=signTex(s);const g=new T.Group();const pl=new T.Mesh(new T.PlaneGeometry(4.4,1.72),new T.MeshBasicMaterial({map:t}));pl.position.y=s.dir===0?5.2:3.1;g.add(pl);
      if(s.dir!==0)g.add(box(.12,2.4,.12,mDark(),0,1.2,-.05));else for(const x of[-2.2,2.2])g.add(box(.12,5.6,.12,mDark(),x,2.8,-.05));
      const gl=glowSprite(new T.Color(s.col),s.sel?6:4,s.sel?.5:.22);gl.position.set(0,pl.position.y,.2);g.add(gl);
      g.userData={dir:s.dir,sel:s.sel};drive.signs.add(g);}
    drive.signKey=key;}
  for(const g of drive.signs.children){const d=g.userData.dir;g.position.set(d===0?0:d*(drive.RW/2+1.6),0,zj+(d===0?-drive.RW/2-1:drive.RW/2+1.5));g.rotation.y=d===0?0:-d*.35;const s=g.userData.sel?1.12:1;g.scale.set(s,s,s);}
  drive.signs.visible=fork;
  if(drive.arrowKey!==key){while(drive.arrows.children.length)drive.arrows.remove(drive.arrows.children[0]);
    for(const s of o.opts)for(let k=0;k<4;k++){const m=new T.Mesh(drive.chevG,new T.MeshBasicMaterial({color:new T.Color(s.col),transparent:true,opacity:.3,depthWrite:false,blending:T.AdditiveBlending}));m.rotation.x=-Math.PI/2;
      m.userData={dir:s.dir,sel:s.sel,k};drive.arrows.add(m);}drive.arrowKey=key;}
  drive.arrows.visible=fork&&(D.phase!=='drive'||D.zJ<12);
  for(const m of drive.arrows.children){const {dir,sel,k}=m.userData,RWh=drive.RW/2;
    if(dir===0){m.position.set(1.2,.04,zj+RWh-1-k*2.4);m.rotation.z=0;}
    else{const zL=zj+dir*drive.RW/4;m.position.set(dir*(1.6+k*2.4),.04,zL);m.rotation.z=-dir*Math.PI/2;}
    const ph=((now/420-k*.25)%1+1)%1;m.material.opacity=sel?.35+.65*Math.pow(1-ph,2):.14;const sc=sel?1.15:.85;m.scale.set(sc,sc,sc);}
  // voiture
  const car=drive.car,dir=o.goDir||0,X0=1.2,RW=drive.RW;
  // --- circulation (repart à chaque nouvelle route)
  if(drive.tfT!==D.t0){drive.tfT=D.t0;drive.az=-58;drive.lat=0;drive.onz=[-150,-205,-262];drive.copz=-200;drive.copOn=(o.heat||0)>=1;drive.tau=0;}
  drive.tau+=dt;const tau=drive.tau,TF=drive.tf,vw=o.spd*5;
  if(drive.az<14)drive.az+=(vw-17)*dt;TF.ahead.visible=drive.az<14&&drive.az>-120;TF.ahead.position.set(X0,0,drive.az);TF.ahead.rotation.y=Math.PI/2;for(const w of TF.ahead.userData.wheels)w.userData.sp.rotation.y-=17*dt*.5;
  const latT=D.phase==='drive'&&drive.az>-17&&drive.az<8?-2.2:0;drive.lat+=(latT-drive.lat)*Math.min(1,dt*4.5);
  TF.on.forEach((c,i)=>{if(i===1&&drive.copOn){c.visible=false;return;}if(D.phase!=='drive'&&drive.onz[i]<zj-RW/2-2)drive.onz[i]=-999;if(drive.onz[i]>-900)drive.onz[i]+=(vw+16)*dt;const z=drive.onz[i];c.visible=z>-160&&z<20&&(!fork||z<zj-RW/2-2||z>zj+RW/2+2);c.position.set(-3.1,0,z);c.rotation.y=-Math.PI/2;for(const w of c.userData.wheels)w.userData.sp.rotation.y-=16*dt*.5;});
  {const c=TF.cop;if(D.phase!=='drive'&&drive.copz<zj-RW/2-2)drive.copz=-999;if(drive.copOn&&drive.copz>-900){drive.copz+=(vw+20)*dt;}const z=drive.copz;c.visible=drive.copOn&&z>-160&&z<20&&(!fork||z<zj-RW/2-2||z>zj+RW/2+2);c.position.set(-3.1,0,z);c.rotation.y=-Math.PI/2;
    const on=Math.floor(now/140)%2;if(c.userData.bar){c.userData.bar[0].color.setHex(on?0xff2030:0x300508);c.userData.bar[1].color.setHex(on?0x081030:0x2050ff);}
    drive.copL[0].position.set(-3.1,2,z-.5);drive.copL[1].position.set(-3.1,2,z+.5);drive.copL[0].intensity=c.visible?(on?3:.2):0;drive.copL[1].intensity=c.visible?(on?.2:3):0;}
  let px=X0+drive.lat,pz=0,th=0,vel=o.spd*5;
  if(D.phase==='go'){
    if(drive.goT!==D.t1){drive.goT=D.t1;drive.goS=0;drive.goV=0;}
    drive.goV=Math.min(24,drive.goV+dt*22);drive.goS+=drive.goV*dt;vel=drive.goV;
    const sD=drive.goS;
    if(!dir){pz=-sD;}
    else{const zL=zj+dir*RW/4,r=dir>0?4.2:6.8,L1=Math.max(0,-zL-r),A=r*Math.PI/2;
      if(sD<L1)pz=-sD;
      else if(sD<L1+A){const f=(sD-L1)/r;px=X0+dir*r-dir*r*Math.cos(f);pz=-L1-r*Math.sin(f);th=dir*f;}
      else{const e=sD-L1-A;px=X0+dir*(r+e);pz=zL;th=dir*Math.PI/2;}}
  }else{drive.goT=null;}
  // roulis dans le virage, léger tangage au freinage
  const turnRate=D.phase==='go'&&dir?(th-(drive.lastTh||0))/Math.max(dt,1e-3):0;drive.lastTh=th;
  if(D.phase!=='go')th+=-(latT-drive.lat)*.05;
  car.position.set(px,(vel?Math.sin(now/55)*.015:Math.sin(now/90)*.006),pz);
  car.rotation.set(0,Math.PI/2-th,0);
  // clignotant vers la route choisie, feux stop à l'arrêt
  {const L=car.userData.L,Wd=car.userData.W||1.9,fx=Math.sin(th),fz=-Math.cos(th),rx=Math.cos(th),rz=Math.sin(th),P=(a,b,y)=>[px+fx*a+rx*b,y,pz+fz*a+rz*b];
    const so=(o.opts||[]).find(q=>q.sel),sd=D.phase==='fork'&&so?so.dir:D.phase==='go'?dir:0,bon=sd&&Math.floor(now/330)%2===0;
    [[L/2-.1,1],[-L/2+.1,1],[L/2-.1,-1],[-L/2+.1,-1]].forEach(([a,sg],i)=>{const q=P(a,sg*Wd*.47,.62);drive.ind[i].position.set(q[0],q[1],q[2]);drive.ind[i].material.opacity=bon&&sg===sd?.95:0;});
    const bk=D.phase==='fork'?1:D.phase==='drive'&&o.spd<11?.7:0;[-1,1].forEach((sg,i)=>{const q=P(-L/2-.05,sg*Wd*.32,.6);drive.brk[i].position.set(q[0],q[1],q[2]);drive.brk[i].material.opacity=bk*.8;});}
  // vapeur des bouches d'égout
  drive.ventT+=dt;if(drive.ventT>.07){drive.ventT=0;for(const vn of drive.vents){const z=-(((vn.z-off)%LOOPZ+LOOPZ)%LOOPZ)+12;if(z<-90||z>10)continue;if(fork&&Math.abs(z-zj)<RW/2+2)continue;const p=drive.steam.find(q=>q.life<=0);if(!p)break;p.life=1;p.s.visible=true;p.vn=vn;p.dz=(Math.random()-.5)*.6;p.x=vn.x+(Math.random()-.5)*.5;p.y=.1;p.vy=1.3+Math.random()*.8;}}
  for(const p of drive.steam)if(p.life>0){p.life-=dt*.8;p.y+=p.vy*dt;const z=-(((p.vn.z-off)%LOOPZ+LOOPZ)%LOOPZ)+12+p.dz;const sc=.8+(1-p.life)*3.2;p.s.scale.set(sc,sc,1);p.s.position.set(p.x,p.y,z);p.s.material.opacity=Math.max(0,p.life)*.22;if(p.life<=0)p.s.visible=false;}
  // feux tricolores du carrefour
  {const st=D.phase==='go'?'g':D.phase==='fork'?(Math.floor(now/450)%2?'a':'o'):'r',col=st==='g'?0x2aff7a:st==='a'?0xffb020:st==='o'?0x332000:0xff2a2a;
    for(const g of drive.tl){g.visible=fork;const u=g.userData;g.position.set(u.sx*(RW/2+.7),0,zj+u.sz*(RW/2+.7));u.lt.material.color.setHex(col);u.lt.material.opacity=st==='o'?.1:.9;u.c.material.color.setHex(col);}}car.rotation.x=Math.max(-.08,Math.min(.08,-turnRate*.03));
  for(const w of car.userData.wheels)w.userData.sp.rotation.y-=vel*dt*.5;
  // caméra poursuite qui suit le cap avec un léger retard
  drive.camTh=drive.camTh==null?0:drive.camTh+(th-drive.camTh)*Math.min(1,dt*3.2);if(D.phase!=='go')drive.camTh=0;
  const fT=D.phase==='fork'?1:D.phase==='go'?Math.max(0,1-(now-D.t1)/700):0;drive.fB=(drive.fB||0)+(fT-(drive.fB||0))*Math.min(1,dt*2.5);const fb=drive.fB*drive.fB*(3-2*drive.fB);
  const ct=drive.camTh,hx=Math.sin(ct),hz=-Math.cos(ct),cd=6.4+Math.min(vel,30)*.03+fb*3.2,sway=Math.sin(now/1400)*fb*.8;
  const shot=D.phase!=='drive'||D.zJ<12?2:tau<1.5?0:tau<2.9?1:2;
  if(shot===0){const u=tau/1.5;v.cam.position.set(px-1.2+u*.3,1.0+u*.2,6.6-u*.8);v.cam.lookAt(px+2.2,.55,-14);}
  else if(shot===1){const u=(tau-1.5)/1.4;v.cam.position.set(X0+2.6-u*.5,.55,-8.5+u*1.6);v.cam.lookAt(px-.3,.65,pz+.6);}
  else{v.cam.position.set(px-hx*cd+sway,2.5+fb*3.6,pz-hz*cd+fb*.5);v.cam.lookAt(px+hx*10-sway*.5,1.1-fb*.6,pz+hz*(10+fb*2));}
  const hX=Math.sin(th),hZ=-Math.cos(th);
  drive.head.position.set(px+hX*1.6,.8,pz+hZ*1.6);drive.head.target.position.set(px+hX*16,0,pz+hZ*16);
  drive.rain.position.set(0,0,-12);stepRain(drive.rain,dt);
  const lampPos=drive.props.filter(p=>p.lamp&&p.m.visible).map(p=>new T.Vector3(p.x-(p.x>0?1.5:-1.5),5.2,p.zz));
  if(fork)for(const sx of[-1,1])for(const sz of[-1,1])for(let x=RW/2+6;x<60;x+=16)lampPos.push(new T.Vector3(sx*x,5.2,zj+sz*(RW/2+2.4)));
  placeLights(drive.lights,lampPos,px,pz-8);
  v.render();return true;
};

/* =====================================================================
   VITRINE : écran titre, présentation du boss, vignettes de la Liste
   ===================================================================== */
const show={v:null,car:null,key:'',host:null};
/* --- ville du menu : la voiture dérape et zigzague dans la circulation --- */
const CLOOP=160,CTILE=80,CRW=13;
const cw=(x,off)=>((x-off)%CLOOP+CLOOP)%CLOOP-130;
function skyTex(){return ctex(8,256,(k,w,h)=>{const g=k.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0b1230');g.addColorStop(.45,'#28264d');g.addColorStop(.7,'#6a3f4a');g.addColorStop(.85,'#b8664a');g.addColorStop(1,'#d98a52');k.fillStyle=g;k.fillRect(0,0,w,h);});}
function smokeTex(){return ctex(64,64,(k,w,h)=>{const g=k.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.5,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=g;k.fillRect(0,0,w,h);});}
function buildCity(S){
  const city=show.city=new T.Group();S.add(city);
  const sky=new T.Mesh(new T.SphereGeometry(300,24,12),new T.MeshBasicMaterial({map:skyTex(),side:T.BackSide,fog:false,depthWrite:false}));sky.position.y=-60;city.add(sky);
  city.add(new T.AmbientLight(0x6a6f9a,.55));
  const fill=new T.DirectionalLight(0xffb27a,.55);fill.position.set(30,12,20);city.add(fill);
  const road=new T.Mesh(new T.PlaneGeometry(420,CRW),new T.MeshPhongMaterial({color:0x1d1e24,shininess:110,specular:0x5a5a66}));road.rotation.x=-Math.PI/2;road.position.set(-60,.005,0);city.add(road);
  const gnd=new T.Mesh(new T.PlaneGeometry(420,300),new T.MeshPhongMaterial({color:0x15161b,shininess:60,specular:0x2a2a30}));gnd.rotation.x=-Math.PI/2;gnd.position.set(-60,-.01,0);city.add(gnd);
  show.cprops=[];const add=(m,bx)=>{city.add(m);show.cprops.push({m,bx});};
  seed=77;
  for(let t=0;t<CLOOP;t+=CTILE){
    // carrefour : rue transversale, passages piétons, feux, voitures arrêtées
    const xr=new T.Group();
    const cr=new T.Mesh(new T.PlaneGeometry(CRW,300),new T.MeshPhongMaterial({color:0x1d1e24,shininess:110,specular:0x5a5a66}));cr.rotation.x=-Math.PI/2;cr.position.y=.006;xr.add(cr);
    for(const sx of[-1,1])for(let z=-CRW/2+.6;z<CRW/2;z+=1.1)xr.add(box(2.2,.02,.55,mEdge(),sx*(CRW/2+1.6),.02,z));
    for(const sx of[-1,1])for(const sz of[-1,1]){const pole=new T.Group();pole.add(box(.16,4.6,.16,mPole(),0,2.3,0));pole.add(box(.4,1.1,.4,mDark(),0,4.3,0));
      const red=sx*sz>0,col=red?0xff2a2a:0x2aff7a;const lt=box(.42,.26,.42,new T.MeshBasicMaterial({color:col}),0,red?4.6:4.0,0);pole.add(lt);const gl=glowSprite(col,2.2,.7);gl.position.copy(lt.position);pole.add(gl);
      pole.position.set(sx*(CRW/2+.6),0,sz*(CRW/2+.6));xr.add(pole);}
    const cols=[0x8a1f2b,0x2b3f6b,0xb9b9b9,0x1f5a43,0x4a4a52,0xc8a23a];
    for(const sz of[-1,1]){const n=1+Math.floor(rnd()*2);for(let k=0;k<n;k++){const c=liveCar(CIVIL[Math.floor(rnd()*CIVIL.length)],'#'+cols[Math.floor(rnd()*cols.length)].toString(16).padStart(6,'0'),{keepPaint:1});
      c.rotation.y=sz>0?Math.PI/2:-Math.PI/2;c.position.set(sz>0?-CRW/4:CRW/4,0,sz*(CRW/2+4+k*5.4));xr.add(c);}}
    add(xr,t);
    // trottoirs + immeubles + vitrines + lampadaires
    for(const sz of[-1,1]){
      const wk=box(CTILE-CRW,.22,3.6,mWalk(),0,.11,sz*(CRW/2+1.8));add(wk,t+CTILE/2);
      add(box(CTILE-CRW,.05,.1,mEdge(),0,.03,sz*(CRW/2-.15)),t+CTILE/2);
      for(let x=CRW/2+1;x<CTILE-CRW/2-3;){const w=rr(7,12),h=rr(9,30),d=rr(9,12),b=makeBuilding(w,h,d,false);b.rotation.y=sz>0?Math.PI:0;b.position.z=sz*(CRW/2+3.6+d/2);
        const shop=box(w*.82,2.1,.12,new T.MeshBasicMaterial({color:new T.Color().setHSL(.07+rnd()*.1,.55,.22+rnd()*.14)}),0,1.3,d/2+.07);b.add(shop);
        const aw=box(w*.86,.12,1.1,new T.MeshLambertMaterial({color:NEONS[Math.floor(rnd()*NEONS.length)]}),0,2.55,d/2+.55);b.add(aw);
        const sg=glowDecal(0xffb060,w*.9,4,.22);sg.position.set(0,.03,d/2+2);b.add(sg);
        add(b,t+x+w/2);x+=w+rr(.4,2);}
      for(let x=CRW/2+5;x<CTILE-CRW/2;x+=14){const lp=makeLamp();lp.rotation.y=sz>0?Math.PI:0;lp.position.z=sz*(CRW/2+.7);add(lp,t+x);show.cprops[show.cprops.length-1].lamp=sz;}
    }
  }
  // tirets de voies (2 voies par sens)
  for(let x=0;x<CLOOP;x+=5)if(((x%CTILE)+CTILE)%CTILE>CRW/2+3&&((x%CTILE)+CTILE)%CTILE<CTILE-CRW/2-3){for(const z of[-CRW/4,CRW/4])add(box(2,.02,.13,mDash(),0,.02,z),x);add(box(2,.02,.1,M('yel',()=>new T.MeshBasicMaterial({color:0xe0b040})),0,.02,0),x);}
  // circulation : on la dépasse en zigzaguant
  show.traffic=[];const tc=['#7a1e28','#24365e','#c9c9c9','#2c2c33','#1d5a44','#9a7a2a','#5b2a6e'];
  for(let i=0;i<5;i++){const c=liveCar(['taxi','citadine','camionnette','bus','break'][i],tc[i],{keepPaint:1});city.add(c);show.traffic.push({m:c,x:-30-i*32,z:i%2?1.6:-1.6,v:9+rnd()*3,on:0});}
  for(let i=0;i<2;i++){const c=liveCar(['monospace','bombee'][i],tc[5+i],{keepPaint:1});c.rotation.y=Math.PI;city.add(c);show.traffic.push({m:c,x:-40-i*70,z:-5.1,v:12,on:1});}
  // fumée de pneus
  const st=smokeTex();show.smoke=[];for(let i=0;i<70;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:st,color:0xb8bccb,transparent:true,opacity:0,depthWrite:false}));sp.visible=false;city.add(sp);show.smoke.push({s:sp,life:0});}
  show.coff=IDLE_OFF;show.semit=0;show.city.visible=false;
}
// états : 'idle' (arrêtée au feu rouge, moteur qui tremble) -> 'launch' (démarrage en trombe) -> 'cruise'
const LANES=[-1.6,1.6],VMAX=24,IDLE_OFF=18.4;
show.cstate='idle';show.cv=0;show.lane=0;show.cz=LANES[0];show.czv=0;show.lc=null;show.yawS=0;show.rollS=0;show.pitchS=0;show.camB=0;
show.view='front';show.vB=0;show.dB=0;show.setView=(w,snap)=>{show.view=w;if(snap){show.vB=w==='chase'?1:0;show.dB=w==='duel'?1:0;}};
// duel : le rival roule à côté de nous pendant le choix de la cible
show.duel=(model,color,o)=>{if(!show.v)show.init();const k=model?model+color:'';if(show.rvKey===k)return;show.rvKey=k;
  if(show.rv){show.city.remove(show.rv);show.rv=null;}if(!model)return;
  const m=makeCar(model,color,o||{});show.city.add(m);show.rv=m;show.rvX=-14;show.rvT=performance.now();
  m.userData.hg=[glowSprite(0xfff4dc,1,0),glowSprite(0xfff4dc,1,0)];m.userData.hg.forEach((g,i)=>{g.position.set(m.userData.L/2+.05,.62,(i?1:-1)*(m.userData.W||1.9)*.34);m.add(g);});};
show.start=()=>{if(show.cstate==='idle'){show.cstate='launch';show.lt=0;}};
show.skipIntro=()=>{if(show.cstate==='idle'){show.cstate='cruise';show.cv=VMAX;show.camB=1;show.coff+=40;}};
const smoothstep=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function puff(x,y,z,vx,vy,vz,sz,op,grow,dark){const pt=show.smoke.find(q=>q.life<=0);if(!pt)return;pt.life=1;pt.s.visible=true;pt.x=x;pt.y=y;pt.z=z;pt.vx=vx;pt.vy=vy;pt.vz=vz;pt.sz=sz;pt.op=op;pt.grow=grow;pt.s.material.color.set(dark?0x55575e:0xc4c7d2);}
function cityFrame(now,dt,v,wide){
  if(show.coff==null||show.coff===0)show.coff=IDLE_OFF;
  // --- vitesse
  let shakeA=0;
  if(show.cstate==='idle'){show.cv=0;shakeA=.006;}
  else if(show.cstate==='launch'){show.lt+=dt;const t=show.lt;show.cv=VMAX*(1-Math.exp(-t/1.5));shakeA=.03*Math.exp(-t*1.8);if(t>3.2)show.cstate='cruise';}
  else show.cv+=(VMAX-show.cv)*Math.min(1,dt*.8);
  const V=show.cv;show.coff+=V*dt;const off=show.coff;
  for(const p of show.cprops){p.m.position.x=cw(p.bx,off);}
  // --- circulation (même sens, voies LANES ; en face, voie -5.1). Espacement garanti : jamais les deux voies bouchées.
  for(const t of show.traffic){const tv=t.on?(show.cstate==='idle'?0:t.v):Math.min(t.v,V*.45);const u=t.on?V+tv:V-tv;t.x-=u*dt;
    if(t.x<-140){if(!t.on){const lastX=Math.max(...show.traffic.filter(o=>!o.on&&o!==t).map(o=>o.x));t.x=Math.max(40,lastX+28+rnd()*18);t.z=LANES[rnd()<.5?0:1];}else t.x=40+rnd()*60;}
    t.m.position.set(t.x,0,t.z);t.m.visible=t.on||!show.rv;for(const w of t.m.userData.wheels)w.userData.sp.rotation.y-=tv*dt*.5;}
  // --- conduite : la voiture reste dans sa voie et déboîte franchement quand quelqu'un est devant
  if(show.rv&&!show.lc&&show.lane!==1){show.lc={from:show.cz,to:LANES[1],t:0,d:.9};show.lane=1;}
  if(show.cstate==='cruise'&&!show.lc&&!show.rv){const cur=LANES[show.lane],oth=LANES[1-show.lane];
    const block=show.traffic.some(t=>!t.on&&Math.abs(t.z-cur)<.5&&t.x>2&&t.x<22);
    const free=!show.traffic.some(t=>!t.on&&Math.abs(t.z-oth)<.5&&t.x>-7&&t.x<20);
    if(block&&free){show.lc={from:cur,to:oth,t:0,d:.75};show.lane=1-show.lane;}}
  let latV=0;
  if(show.lc){const L=show.lc;L.t+=dt;const k=smoothstep(L.t/L.d),kp=smoothstep((L.t-dt)/L.d);const nz=L.from+(L.to-L.from)*k;latV=(nz-show.cz)/Math.max(dt,1e-3);show.cz=nz;if(L.t>=L.d){show.cz=L.to;show.lc=null;}}
  const z=show.cz;
  // cap = direction réelle du déplacement (petit), + léger décrochage de l'arrière qui suit avec du retard
  const head=V>1?-Math.atan2(latV,V):0;
  show.yawS+=(head*1.35-show.yawS)*Math.min(1,dt*7);
  const roll=Math.max(-.07,Math.min(.07,-latV*.012));show.rollS+=(roll-show.rollS)*Math.min(1,dt*8);
  const acc=show.cstate==='launch'?Math.exp(-show.lt*1.2):0;show.pitchS+=(acc*.06-show.pitchS)*Math.min(1,dt*6);
  let fish=0;if(show.cstate==='launch')fish=.1*Math.sin(show.lt*8)*Math.exp(-show.lt*1.6)*Math.min(1,show.lt*3);
  const baseYaw=0;      // alignée sur la route ; c'est la caméra qui se place de trois-quarts
  show.turn.position.set(0,0,z);show.turn.rotation.y=baseYaw+show.yawS+fish;
  const car=show.car;
  if(car){car.rotation.set(show.rollS,0,show.pitchS);car.position.y=Math.sin(now/31)*shakeA*.5+Math.abs(Math.sin(now/170))*.003*(V>1?1:0);
    for(const w of car.userData.wheels){if(w.position.x>0)w.rotation.y=Math.max(-.4,Math.min(.4,-latV*.06))-fish*1.5;
      const spin=show.cstate==='launch'&&w.position.x<0?V+20*Math.exp(-show.lt*1.5):V;w.userData.sp.rotation.y-=spin*dt*.5;}}
  // --- fumée : burn au démarrage, petits nuages sur les déboîtements, échappement au ralenti
  show.semit+=dt;const yaw=show.turn.rotation.y;
  if(car){const Lc=car.userData.L,Wc=car.userData.W;
    const wpos=(lx,lz)=>[lx*Math.cos(yaw)+lz*Math.sin(yaw),-lx*Math.sin(yaw)+lz*Math.cos(yaw)];
    if(show.cstate==='launch'&&show.lt<1.6&&show.semit>.018){show.semit=0;for(const sd of[-1,1]){const[px,pz]=wpos(-(Lc/2-.72),sd*Wc*.5);puff(px,.3,z+pz,-V*.6-2+(rnd()-.5)*2,.5+rnd()*.9,sd*(1+rnd()*1.5),.9,.55*(1-show.lt/1.6)+.15,4.5);}}
    else if(show.lc&&show.semit>.05){show.semit=0;const[px,pz]=wpos(-(Lc/2-.72),(rnd()<.5?-1:1)*Wc*.5);puff(px,.25,z+pz,-V*.5,.3,(rnd()-.5),.5,.16,2.2);}
    else if(show.cstate==='idle'&&show.semit>.35){show.semit=0;const[px,pz]=wpos(-Lc/2-.1,-Wc*.28);puff(px,.25,z+pz,-.6,.35,-.1,.25,.25,.8,true);}}
  for(const q of show.smoke){if(q.life<=0)continue;q.life-=dt*.7;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vx*=.98;q.sz+=dt*(q.grow||3);
    q.s.position.set(q.x,q.y,q.z);q.s.scale.set(q.sz,q.sz,1);q.s.material.opacity=Math.max(0,q.life)*(q.op||.35);if(q.life<=0)q.s.visible=false;}
  if(show.rv){const m=show.rv,ps=(now-show.rvT)/1000;show.rvX+=(Math.sin(now/1900)*.9+Math.sin(now/730)*.25-show.rvX)*Math.min(1,dt*1.6);
    const nudge=ps<2.2?Math.sin(Math.min(1,ps/1.1)*Math.PI)*.55:0,rz=LANES[0]+Math.sin(now/1300)*.12+nudge,rzv=(rz-(m.position.z||rz))/Math.max(dt,1e-3);
    m.position.set(show.rvX,Math.abs(Math.sin(now/170))*.003,rz);m.rotation.y=-Math.atan2(rzv,Math.max(V,1))*1.2;
    for(const w of m.userData.wheels)w.userData.sp.rotation.y-=V*dt*.5;
    const fl=ps>.9&&ps<1.6?(Math.sin(ps*30)>0?1:.1):0;m.userData.hg.forEach(g=>g.material.opacity=.9*fl);
    if(ps>1&&ps<1.5&&show.semit>.06){const Lr=m.userData.L;puff(m.position.x-Lr/2-.1,.3,rz-.4,-V*.5,.3,(rnd()-.5)*.4,.45,.22,2.2,true);}}
  // --- éclairage
  const lamps=show.cprops.filter(p=>p.lamp&&p.m.position.x>-60&&p.m.position.x<20).map(p=>new T.Vector3(p.m.position.x,5.2,p.lamp*(CRW/2+2.2)));
  placeLights(show.lights,lamps,0,z);
  show.key3.position.set(6,8,z+6);show.key3.target.position.set(0,0,z);show.key3.intensity=1.05;
  // --- caméra : serrée et basse à l'arrêt, recule et suit en roulant ; secousse au démarrage
  const goal=show.cstate==='idle'?0:1;show.camB+=(goal-show.camB)*Math.min(1,dt*(goal?0.9:3));const B=smoothstep(show.camB);
  show.camZ=show.camZ==null?z:show.camZ+(z-show.camZ)*Math.min(1,dt*2.4);const cz=show.camZ;
  const sw=Math.sin(now/2600),sw2=Math.sin(now/3700),jx=(rnd()-.5)*shakeA*2.2,jy=(rnd()-.5)*shakeA*1.6;
  // vue de face (menu) puis orbite jusque derrière la voiture (choix de la cible)
  show.vB+=((show.view==='chase'?1:0)-show.vB)*Math.min(1,dt*2.2);const C=smoothstep(show.vB);
  if(wide){const r0=Math.hypot(6.4+(8.4-6.4)*B,4.3+(5.7-4.3)*B),a0=Math.atan2(4.3+(5.7-4.3)*B,6.4+(8.4-6.4)*B),py0=1.15+(1.65-1.15)*B;
    const a=a0+(Math.PI-.22-a0)*C,r=r0+(11.5-r0)*C,py=py0+(4.2-py0)*C;
    v.cam.position.set(Math.cos(a)*r+sw*.15*(1-C)+jx,py+sw2*.06+jy,Math.sin(a)*r+cz*(.55+.45*C));
    const lx=(-2.2-.2*B)*(1-C)+9*C,lz=(.3+cz*.8)*(1-C)+(cz+.4)*C;v.cam.lookAt(lx,(.75+.15*B)*(1-C)-3.4*C,lz);}
  else{v.cam.position.set(9.6+1*B+sw*.15+jx,2.2+.4*B+jy,7+.8*B+cz*.5);v.cam.lookAt(0,-1.4,cz*.8);}
  show.dB+=((show.view==='duel'?1:0)-show.dB)*Math.min(1,dt*2);const D=smoothstep(show.dB);
  if(D>.001){const p1=v.cam.position.clone(),l1=new T.Vector3(0,0,-1).applyQuaternion(v.cam.quaternion).multiplyScalar(10).add(p1);
    const cs=wide?1:1.5,p2=new T.Vector3((10.2+Math.sin(now/3100)*.5)*cs,(1.45+Math.sin(now/2300)*.1)*cs,Math.sin(now/4200)*.35),l2=new T.Vector3(-.5,wide?-.2:.2,0);
    v.cam.position.lerpVectors(p1,p2,D);v.cam.lookAt(l1.lerp(l2,D));}
}
/* ---------- GARAGE (choix de la voiture) ---------- */
function buildShop(S){const g=new T.Group();S.add(g);g.visible=false;
  const ph=(c,o)=>new T.MeshPhongMaterial(Object.assign({color:c,shininess:20},o||{}));
  // sol béton : dalles, taches d'huile, lignes jaunes
  const floorT=ctex(512,512,(x,w,h)=>{x.fillStyle='#2a2b30';x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){x.fillStyle=`rgba(${rnd()<.5?255:0},${rnd()<.5?255:0},${rnd()<.5?255:0},.03)`;x.fillRect(rnd()*w,rnd()*h,2,2);}
    x.strokeStyle='#1b1c20';x.lineWidth=3;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(i*w/4,0);x.lineTo(i*w/4,h);x.stroke();x.beginPath();x.moveTo(0,i*h/4);x.lineTo(w,i*h/4);x.stroke();}
    for(let i=0;i<7;i++){const r=x.createRadialGradient(0,0,0,0,0,40);r.addColorStop(0,'rgba(5,5,8,.55)');r.addColorStop(1,'rgba(5,5,8,0)');x.save();x.translate(rnd()*w,rnd()*h);x.scale(1+rnd(),.6+rnd()*.5);x.fillStyle=r;x.beginPath();x.arc(0,0,40,0,7);x.fill();x.restore();}});
  floorT.wrapS=floorT.wrapT=T.RepeatWrapping;floorT.repeat.set(4,3);
  floorT.repeat.set(6,6);const floor=new T.Mesh(new T.PlaneGeometry(26,26),ph(0xc4c4cc,{map:floorT,shininess:80,specular:0x3a3a44}));floor.rotation.x=-Math.PI/2;floor.position.set(6,.012,6);g.add(floor);
  const lineM=new T.MeshBasicMaterial({color:0xd8b02a});for(const z of[-2.6,2.6]){const l=new T.Mesh(new T.PlaneGeometry(9,.1),lineM);l.rotation.x=-Math.PI/2;l.position.set(-1.5,.02,z);g.add(l);}
  // plateau tournant
  const disc=new T.Mesh(new T.CylinderGeometry(2.7,2.75,.06,48),ph(0x1a1c22,{shininess:90,specular:0x555a66}));disc.position.y=.03;g.add(disc);
  const ring=glowDecal(0x2ee6ff,6.4,6.4,.3);ring.position.y=.07;g.add(ring);g.userData.ring=ring;
  // murs : briques peintes sombres
  const brick=ctex(512,256,(x,w,h)=>{x.fillStyle='#4a4645';x.fillRect(0,0,w,h);
    for(let r=0;r<16;r++)for(let c=0;c<9;c++){const o=r%2?32:0,hu=rnd()<.15?18:rnd()<.5?8:220;x.fillStyle=`hsl(${hu},${hu>200?6:28}%,${20+rnd()*12}%)`;x.fillRect(c*64-o+2,r*16+2,60,12);
      x.fillStyle='rgba(255,255,255,.06)';x.fillRect(c*64-o+2,r*16+2,60,2);x.fillStyle='rgba(0,0,0,.25)';x.fillRect(c*64-o+2,r*16+12,60,2);}
    for(let i=0;i<900;i++){x.fillStyle=`rgba(0,0,0,${rnd()*.25})`;x.fillRect(rnd()*w,rnd()*h,1+rnd()*3,1+rnd()*3);}
    const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(0,0,0,.35)');gr.addColorStop(.6,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(20,12,4,.35)');x.fillStyle=gr;x.fillRect(0,0,w,h);});
  brick.wrapS=brick.wrapT=T.RepeatWrapping;
  const bT=brick.clone();bT.needsUpdate=true;bT.repeat.set(4,1.6);bT.repeat.set(6,1.6);const back=new T.Mesh(new T.PlaneGeometry(28,6),ph(0xb0aab0,{map:bT}));back.position.set(7.5,3,-4.6);g.add(back);
  // mur gauche avec ouverture de porte (z entre -2.3 et 2.3, hauteur 3.2)
  const lT=brick.clone();lT.needsUpdate=true;lT.repeat.set(1.2,1.6);const lT2=brick.clone();lT2.needsUpdate=true;lT2.repeat.set(5,1.6);
  for(const [z,w] of[[-3.55,2.5],[7.65,10.7]]){const m=new T.Mesh(new T.PlaneGeometry(w,6),ph(0xb0aab0,{map:w>5?lT2:lT}));m.rotation.y=Math.PI/2;m.position.set(-6.5,3,z);g.add(m);}
  const lin=new T.Mesh(new T.PlaneGeometry(4.6,2.8),ph(0xb0aab0,{map:lT}));lin.rotation.y=Math.PI/2;lin.position.set(-6.5,4.6,0);g.add(lin);
  // dehors : rue de nuit derrière la porte
  const out=ctex(512,256,(x,w,h)=>{const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#0c1530');gr.addColorStop(.62,'#2a1838');gr.addColorStop(.63,'#151219');gr.addColorStop(1,'#2b2420');x.fillStyle=gr;x.fillRect(0,0,w,h);
    for(let i=0;i<14;i++){const bw=20+rnd()*40,bh=40+rnd()*90,bx=i*38-10;x.fillStyle='#0a0c16';x.fillRect(bx,160-bh,bw,bh);for(let k=0;k<20;k++){x.fillStyle=rnd()<.5?'#ffcf7a':'#7ce8ff';if(rnd()<.45)x.fillRect(bx+3+rnd()*(bw-6),160-bh+4+rnd()*(bh-8),3,3);}}
    for(let i=0;i<6;i++){const r=x.createRadialGradient(40+i*90,150,0,40+i*90,150,30);r.addColorStop(0,'rgba(255,170,80,.8)');r.addColorStop(1,'rgba(255,170,80,0)');x.fillStyle=r;x.fillRect(0,100,w,100);}});
  const outM=new T.Mesh(new T.PlaneGeometry(16,8),new T.MeshBasicMaterial({map:out,fog:false}));outM.rotation.y=Math.PI/2;outM.position.set(-14,2.6,0);g.add(outM);
  const outF=new T.Mesh(new T.PlaneGeometry(8,6),ph(0x16161b,{shininess:60}));outF.rotation.x=-Math.PI/2;outF.position.set(-10,.01,0);g.add(outF);
  // porte à rideau
  const slat=ctex(128,256,(x,w,h)=>{x.fillStyle='#4a4f5a';x.fillRect(0,0,w,h);for(let i=0;i<16;i++){x.fillStyle='#2c3038';x.fillRect(0,i*16+12,w,3);x.fillStyle='#636a76';x.fillRect(0,i*16,w,2);}});
  slat.wrapS=slat.wrapT=T.RepeatWrapping;slat.repeat.set(3,1);
  const door=new T.Mesh(new T.PlaneGeometry(4.6,3.2),ph(0x9a9aa4,{map:slat,shininess:30,side:T.DoubleSide}));door.rotation.y=Math.PI/2;door.position.set(-6.45,1.6,0);g.add(door);g.userData.door=door;
  const dl=new T.Mesh(new T.BoxGeometry(.12,.12,4.8),new T.MeshBasicMaterial({color:0xffb000}));dl.position.set(-6.4,3.25,0);g.add(dl);
  // néon d'enseigne
  const sign=ctex(512,128,(x,w,h)=>{x.font='italic 900 74px sans-serif';x.textAlign='center';x.textBaseline='middle';x.shadowColor='#ff2e88';x.shadowBlur=18;x.fillStyle='#ffd1e6';x.fillText('BLACKLIST',w/2,h/2-4);x.shadowBlur=0;x.strokeStyle='#ff2e88';x.lineWidth=3;x.strokeText('BLACKLIST',w/2,h/2-4);});
  const sg=new T.Mesh(new T.PlaneGeometry(4.2,1.05),new T.MeshBasicMaterial({map:sign,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sg.position.set(-3.2,3.1,-4.55);g.add(sg);
  const sub=ctex(512,64,(x,w,h)=>{x.font='700 34px sans-serif';x.textAlign='center';x.textBaseline='middle';x.shadowColor='#2ee6ff';x.shadowBlur=12;x.fillStyle='#bff8ff';x.fillText('GARAGE · 24/24',w/2,h/2);});
  const sb=new T.Mesh(new T.PlaneGeometry(3,.38),new T.MeshBasicMaterial({map:sub,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sb.position.set(-3.2,2.45,-4.55);g.add(sb);
  // tubes néon au mur
  const tubeM=new T.MeshBasicMaterial({color:0xfff1dc});for(const x of[-4.6,2.4]){const t=new T.Mesh(new T.BoxGeometry(2.2,.07,.07),tubeM);t.position.set(x,4.5,-4.5);g.add(t);const gl=glowSprite(0xffe8c8,3.2,.5);gl.position.set(x,4.5,-4.4);g.add(gl);}
  const cyan=new T.Mesh(new T.BoxGeometry(.06,3,.06),new T.MeshBasicMaterial({color:0x2ee6ff}));cyan.position.set(-6.4,1.6,-2.45);g.add(cyan);const cy2=cyan.clone();cy2.position.z=2.45;g.add(cy2);
  // panneau à outils
  const peg=ctex(256,128,(x,w,h)=>{x.fillStyle='#3a2e22';x.fillRect(0,0,w,h);x.fillStyle='#2a2119';for(let i=4;i<w;i+=10)for(let j=4;j<h;j+=10)x.fillRect(i,j,2,2);
    x.fillStyle='#b9bec8';for(let i=0;i<9;i++){const px=16+i*26,l=40+(i%3)*18;x.fillRect(px,18,5,l);x.beginPath();x.arc(px+2.5,16,7,0,7);x.fill();}
    x.fillStyle='#d23a3a';x.fillRect(20,90,60,14);x.fillStyle='#e0b020';x.fillRect(100,92,40,10);x.fillStyle='#3a7ad2';x.fillRect(160,88,70,16);});
  const pg=new T.Mesh(new T.PlaneGeometry(3,1.5),ph(0x8a8a8a,{map:peg}));pg.position.set(2.6,2.2,-4.55);g.add(pg);
  // servante rouge
  const chest=new T.Group();const cb=new T.Mesh(new T.BoxGeometry(1.5,1.1,.65),ph(0xb3202a,{shininess:60}));cb.position.y=.62;chest.add(cb);
  for(let i=0;i<4;i++){const d=new T.Mesh(new T.BoxGeometry(1.36,.02,.02),ph(0xd8d8d8));d.position.set(0,.3+i*.25,.33);chest.add(d);}
  chest.position.set(2.6,0,-4);g.add(chest);
  // pile de pneus
  const tireM=ph(0x121214,{shininess:8});for(let s=0;s<2;s++)for(let i=0;i<(s?3:4);i++){const t=new T.Mesh(new T.TorusGeometry(.42,.2,10,22),tireM);t.rotation.x=Math.PI/2;t.position.set(-4.4+s*1.1,.2+i*.38,-3.7+s*.2);g.add(t);}
  // affiches
  const poster=(t1,t2,c1,c2)=>ctex(128,180,(x,w,h)=>{const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,c1);gr.addColorStop(1,c2);x.fillStyle=gr;x.fillRect(0,0,w,h);
    x.fillStyle='rgba(255,255,255,.9)';x.font='italic 900 26px sans-serif';x.textAlign='center';x.fillText(t1,w/2,60);x.font='700 13px sans-serif';x.fillText(t2,w/2,84);
    x.strokeStyle='rgba(0,0,0,.4)';x.lineWidth=6;x.beginPath();x.moveTo(10,150);x.quadraticCurveTo(64,110,118,150);x.stroke();x.fillStyle='rgba(0,0,0,.25)';x.fillRect(0,h-14,w,14);});
  [['NITRO','GARANTI 100%','#ff2e88','#3a0b2a',5.2],['V8 CLUB','SAMEDI · DOCKS','#2ee6ff','#0b2a3a',6.6],['PNEUS','PRIX CASSÉS','#ffcf3a','#3a2a0b',8.0]].forEach(([a,b,c1,c2,px])=>{
    const m=new T.Mesh(new T.PlaneGeometry(.9,1.27),ph(0xd0d0d0,{map:poster(a,b,c1,c2)}));m.position.set(px,2.3,-4.57);m.rotation.z=(rnd()-.5)*.06;g.add(m);});
  // établi + fût d'huile
  const bench=new T.Mesh(new T.BoxGeometry(2.4,.12,.8),ph(0x5a3a22,{shininess:10}));bench.position.set(5.6,.95,-4.1);g.add(bench);
  for(const bx of[4.5,6.7]){const l=new T.Mesh(new T.BoxGeometry(.1,.95,.7),ph(0x333338));l.position.set(bx,.47,-4.1);g.add(l);}
  const drum=new T.Mesh(new T.CylinderGeometry(.38,.38,1.1,18),ph(0x1f5a8a,{shininess:50}));drum.position.set(-5.4,.55,3.2);g.add(drum);
  const drum2=drum.clone();drum2.material=ph(0x8a2a1f,{shininess:50});drum2.position.set(-5.5,.55,4.1);g.add(drum2);
  // spots
  g.userData.lamps=[new T.Vector3(0,4.2,1.6),new T.Vector3(-3.6,3.8,-1.8),new T.Vector3(3.2,3.8,-2),new T.Vector3(-1,3,3.5)];
  return g;}
show.init=()=>{const c=document.createElement('canvas');c.className='g3show';const v=show.v=makeView(c,{fov:32,fog:.03,bloom:.8,keep:1});const S=v.scene;
  show.lights=addLights(S,5);
  const ground=new T.Mesh(new T.CircleGeometry(40,48),new T.MeshPhongMaterial({color:DRAW?0x8f8b83:0x101114,shininess:50,specular:0x1c1c20}));
  const stage=show.stage=new T.Group();S.add(stage);
  const key=new T.SpotLight(0xffd2a0,2.4,30,.6,.7,1.2);key.position.set(3,7,5);S.add(key);S.add(key.target);show.key3=key;ground.rotation.x=-Math.PI/2;stage.add(ground);
  const lp=makeLamp();lp.position.set(-3.6,0,-2.6);lp.rotation.y=Math.PI*.3;stage.add(lp);show.lamp=new T.Vector3(-2.9,5.2,-1.3);
  seed=31;for(let i=0;i<16;i++){const w=rr(6,12),h=rr(10,34),b=makeBuilding(w,h,8,i%3!==0);b.position.set(i*9-70,0,-rr(26,40));if(!DRAW)stage.add(b);}
  buildCity(S);buildVista(S);show.shop=buildShop(S);show.lot=buildLot(S);show.amb=S.children.filter(o=>o.isHemisphereLight||o.isDirectionalLight).map(o=>({o,i:o.intensity}));
  show.rain=makeRain(900,30,14,24);S.add(show.rain);
  show.turn=new T.Group();S.add(show.turn);
  show.spark=new T.Group();for(let i=0;i<26;i++){const sp=glowSprite(i%3?0xffc35a:0x7cf9ff,.35+.2*(i%4),1);show.spark.add(sp);}show.spark.visible=false;S.add(show.spark);
  show.ring=glowDecal(0x7cf9ff,1.2,1.2,.9);show.ring.position.y=.04;show.ring.visible=false;S.add(show.ring);
  const rim=new T.PointLight(0x2ee6ff,1.2,18,2);rim.position.set(4,2.5,-3);S.add(rim);show.rim=rim;
  show.last=performance.now();
};


/* ---------- ÉCRAN TITRE : la ville vue de très loin, depuis une voie rapide où passent des courses ---------- */
const VLANES=[.6,-3.4],VCOL=['#2ee6ff','#ff2e88','#ffb347','#b388ff','#7cff6b','#ff6a2e','#ffe14d','#e8e8ff'],VMOD=['carree','brutus','roadster','pickup','hatch','mini4x4','bulle'];
function buildVista(S){const g=show.vista=new T.Group();g.visible=false;S.add(g);seed=413;
  const sky=new T.Mesh(new T.SphereGeometry(480,24,12),new T.MeshBasicMaterial({map:skyTex(),side:T.BackSide,fog:false,depthWrite:false}));sky.position.set(0,-150,10);g.add(sky);
  g.add(new T.AmbientLight(0x6a6f9a,.6));const fill=new T.DirectionalLight(0xffb27a,.6);fill.position.set(-30,14,30);g.add(fill);
  // lueur de la ville sur l'horizon
  if(!DRAW){const halo=glowSprite(0xff7a5a,420,.4);halo.material.fog=false;halo.position.set(20,-6,-380);g.add(halo);
  const halo2=glowSprite(0xff2e88,200,.22);halo2.material.fog=false;halo2.position.set(-80,0,-370);g.add(halo2);}
  // la ville, en contrebas, très loin : tapis de lumières puis les tours
  const base=-20;const vg=new T.Mesh(new T.PlaneGeometry(900,400),new T.MeshLambertMaterial({color:DRAW?0x2b2b31:0x0b0a12}));vg.rotation.x=-Math.PI/2;vg.position.set(0,base,-260);g.add(vg);
  for(let i=0;i<(DRAW?0:700);i++){const z=-rr(150,320),c=rnd()<.75?0xffb35a:rnd()<.5?0x9fe9df:0xff5ab0,s=glowSprite(c,rr(1,2.4)*(1+(-z)/200),rr(.45,.95));s.position.set(rr(-420,420),base+.5,z);g.add(s);}
  const city=g.userData.city=[];
  for(let i=0;i<120;i++){const cx=rr(-400,400),far=-rr(300,345),h=rr(9,24)*(1.5-Math.min(1,Math.abs(cx)/400)*.7),w=rr(7,15),b=makeBuilding(w,h,rr(10,16),rnd()<.5);b.position.set(cx,base,far);g.add(b);city.push({m:b,x0:cx,per:800,k:.3});}
  // un rang d'immeubles plus proches, qui défile plus vite (effet de profondeur)
  for(let x=-350;x<350;x+=rr(16,30)){const b=makeBuilding(rr(9,14),rr(14,26),rr(10,14),rnd()<.5);b.position.set(x,base,-rr(95,125));g.add(b);city.push({m:b,x0:x,per:700,k:.6});}
  for(let i=0;i<6;i++){const h=rr(36,50),w=rr(8,12),b=makeBuilding(w,h,12,false);b.position.set(rr(-110,110),base,-rr(310,330));g.add(b);city.push({m:b,x0:b.position.x,per:800,k:.3});if(DRAW)continue;const r=glowSprite(0xff2020,6,.9);r.position.set(b.position.x,base+h+2,b.position.z);g.add(r);g.userData.blink=(g.userData.blink||[]).concat(r);}
  // la voie rapide en viaduc
  const road=new T.Mesh(new T.PlaneGeometry(700,9.4),new T.MeshPhongMaterial({color:0x1d1e24,shininess:110,specular:0x5a5a66}));road.rotation.x=-Math.PI/2;road.position.set(0,.005,-1.4);g.add(road);
  const sh=new T.Mesh(new T.PlaneGeometry(700,30),new T.MeshPhongMaterial({color:0x15161b,shininess:40,specular:0x222228}));sh.rotation.x=-Math.PI/2;sh.position.set(0,-.01,18);g.add(sh);
  const scr=g.userData.scroll=[],sc=(m,per)=>{g.add(m);scr.push({m,x0:m.position.x,per});};
  for(let x=-350;x<350;x+=7)sc(box(3,.02,.14,mDash(),x,.02,-1.4),700);
  for(const z of[3.1,-5.9])g.add(box(700,.02,.14,M('vedge',()=>new T.MeshBasicMaterial({color:0xe0b040})),0,.02,z));
  const rail=new T.MeshPhongMaterial({color:0x8a8f9c,shininess:80,specular:0x666666});g.add(box(700,.22,.08,rail,0,.62,-6.6));for(let x=-350;x<350;x+=4)sc(box(.1,.6,.1,rail,x,.3,-6.6),700);
  g.add(box(700,.12,4,new T.MeshLambertMaterial({color:0x101018}),0,-.06,-8.6));
  for(let x=-348;x<352;x+=16){const lp=makeLamp();lp.position.set(x,0,-6.9);if(DRAW)lp.children.forEach(o=>{if(o.isSprite||o.material&&o.material.transparent)o.visible=false;});sc(lp,704);}
  // les pilotes : des groupes de 2 à 4 qui passent en trombe, parfois suivis par la police
  g.userData.cars=[];g.userData.next=0;g.userData.n=0;
  return g;}
function vistaCar(model,color,o){const m=makeCar(model,color,o||{}),L=m.userData.L||4,W=m.userData.W||1.9;
  carBeams(m);
  return m;}
function vistaSpawn(){const ud=show.vista.userData,n=2+Math.floor(rnd()*3),v0=rr(26,34),cop=ud.n%3===2;ud.n++;let x=ud.n?-140:-60;
  for(let k=0;k<n+(cop?1:0);k++){const isCop=cop&&k===n,mi=Math.floor(rnd()*VMOD.length);
    const m=isCop?vistaCar('std','#1a1c2a',{cop:1}):vistaCar(VMOD[mi],VCOL[Math.floor(rnd()*VCOL.length)]);
    if(isCop){m.userData.siren=[glowSprite(0xff2030,2.2,0),glowSprite(0x2050ff,2.2,0)];m.userData.siren.forEach(q=>ACC(q.material));m.userData.siren.forEach((s,i)=>{s.position.set(0,1.75,(i?1:-1)*.4);m.add(s);});}
    const lane=Math.floor(rnd()*2);show.vista.add(m);ud.cars.push({m,x,lane,z:VLANES[lane],v:v0+rr(-3,4)+(isCop?3:0),ph:rnd()*6,cop:isCop});x-=rr(6,14);}
  ud.next=rr(2.6,4.2);}
function vistaFrame(now,dt,v){const ud=show.vista.userData;if(show.chase.on)return chaseFrame(now,dt,v);ud.next-=dt;if(ud.next<=0)vistaSpawn();
  for(let i=ud.cars.length-1;i>=0;i--){const c=ud.cars[i];c.ph+=dt;
    // ça se bat : changements de voie et petites variations de vitesse
    if(rnd()<dt*.35){c.lane=1-c.lane;}const tz=VLANES[c.lane],dz=tz-c.z;c.z+=dz*Math.min(1,dt*2.2);
    const vx=c.v+Math.sin(c.ph*1.7)*3;c.x+=vx*dt;c.m.position.set(c.x,0,c.z);c.m.rotation.y=-dz*.06;c.m.rotation.x=-dz*.015;
    for(const w of c.m.userData.wheels||[])w.userData.sp.rotation.y-=vx*dt*.5;
    if(c.m.userData.siren){const f=Math.sin(now/70)>0;c.m.userData.siren[0].material.opacity=f?1:.1;c.m.userData.siren[1].material.opacity=f?.1:1;}
    if(c.x>170){show.vista.remove(c.m);ud.cars.splice(i,1);}}
  (ud.blink||[]).forEach((r,i)=>r.material.opacity=Math.sin(now/600+i*1.3)>.3?.95:.15);
  // caméra fixe au ras du bas-côté, à peine un lent glissement
  const sw=Math.sin(now/3100),nar=v.w/v.h<1.1;v.cam.position.set(sw*.25,2.4,nar?18:11.5);v.cam.lookAt(0,.4,-60);}
/* ---------- plans 7 et 8 : la Carrée débouche sur la voie rapide, la caméra se pose, puis la vue se fige :
   la voiture reste à l'écran, la police derrière, c'est la route qui défile ---------- */
show.chase={on:false,t0:0,key:'',hero:null,cops:[],off:0};
show.chaseStart=(arrive)=>{if(!show.v)show.init();const C=show.chase,ud=show.vista.userData;C.on=true;C.t0=performance.now()-(arrive?0:60000);C.off=0;
  ud.cars.forEach(c=>show.vista.remove(c.m));ud.cars.length=0;
  if(!C.cops.length){C.cops=[0,1].map(()=>{const m=vistaCar('std','#1a1c2a',{cop:1,copm:'patrouille'});m.userData.siren=[glowSprite(0xff2030,2.2,0),glowSprite(0x2050ff,2.2,0)];m.userData.siren.forEach((q,i)=>{ACC(q.material);q.position.set(0,1.75,(i?1:-1)*.4);m.add(q);});show.vista.add(m);return m;});}
  C.key='';};
show.chaseStop=()=>{show.chase.on=false;};
show.escape=()=>{show.chase.esc=performance.now();};
function chaseFrame(now,dt,v){const C=show.chase,lc=show.lastCar||['carree','#2ee6ff',{}],k=GLBV+lc[0]+lc[1];
  if(C.key!==k){if(C.hero)show.vista.remove(C.hero);C.hero=vistaCar(lc[0],lc[1],Object.assign({},lc[2]||{},{mode:undefined}));show.vista.add(C.hero);C.key=k;
    C.cops.forEach((m,i)=>{if(m.userData.glbv!==GLBV){show.vista.remove(m);const n=vistaCar('std','#1a1c2a',{cop:1,copm:'patrouille'});n.userData.siren=m.userData.siren;n.userData.siren.forEach(q=>n.add(q));n.userData.glbv=GLBV;show.vista.add(n);C.cops[i]=n;}});}
  const u=C.fixU!=null?C.fixU:(now-C.t0)/1000,sm=smoothstep,nar=v.w/v.h<1.1,a=sm(u/3.4);
  // vitesse de défilement du décor (la caméra « suit » une fois la voiture posée)
  const V=30*sm((u-1.2)/2.4),q=Math.max(0,Math.min(1,(u-1.2)/2.4));C.off=30*(2.4*(q*q*q-q*q*q*q/2)+Math.max(0,u-3.6));
  {const P0=u<4?-1:(u-4)%14,nc=u<4?0:Math.floor((u-4)/14);C.off+=22*(nc+smoothstep((P0-1)/2.6));C.nk=P0>1?smoothstep((P0-1)/.18)*Math.exp(-(P0-1)/1.1):0;}
  for(const o of show.vista.userData.scroll){const x=o.x0-C.off,p=o.per;o.m.position.x=((x+p/2)%p+p)%p-p/2;}
  for(const o of show.vista.userData.city){const x=o.x0-C.off*o.k,p=o.per;o.m.position.x=((x+p/2)%p+p)%p-p/2;}
  // où se posent les voitures (à droite du menu)
  const HX=nar?1:3.6,ar=a*a*(3-2*a);
  const wob=(f,ph)=>Math.sin(u*f+ph);
  const place=(m,x,z,sp,rz)=>{m.position.set(x,0,z);m.userData.trailV=sp;m.rotation.y=rz||0;for(const w of m.userData.wheels||[])w.userData.sp.rotation.y-=sp*dt*.5;};
  const ea=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
  // une fois posés, ça vit : coup de nitro, une patrouille qui remonte et tente de la tasser, l'autre qui change de voie, l'hélico qui balaie
  const P=u<4?-1:(u-4)%14,bp=(a0,b0,r)=>sm((P-a0)/r)*(1-sm((P-b0)/r)),dbp=(a0,b0,r)=>(bp(a0,b0,r)-((P-.05)<0?0:sm((P-.05-a0)/r)*(1-sm((P-.05-b0)/r))))/.05;
  // l'ordre reste toujours Carrée > patrouille 1 > patrouille 2, avec de l'écart : jamais deux voitures l'une sur l'autre à l'écran
  const nit=bp(1,3.6,.7),surge=bp(1.3,3.3,.7),swap=bp(6.2,10.2,.8),push=bp(7,9.6,.6);
  let hx=-48+(HX+48)*ea(u/3.2)+.12*wob(.35,0)+2.0*nit+1.2*push;let c1=-62+(HX-5.9+62)*ea((u-.25)/3.4)+.45*wob(.3,1)-3.8*nit+2.6*push,c2=-76+(HX-12+76)*ea((u-.45)/3.6)+.4*wob(.27,2)-4.6*nit+2.4*push;
  const z2=VLANES[1]+.15*wob(.4,3)+(VLANES[0]-VLANES[1])*swap,z1=VLANES[1]+.12*wob(.37,1),zh=VLANES[0]+.05*wob(.5,0);
  // « Jouer » : elle trace, les patrouilles décrochent
  let eX=0,eC=0;if(C.esc){const e=C.fixEsc!=null?C.fixEsc:(now-C.esc)/1000;eX=3*e+10*e*e*e;eC=4*e*e;C.nk=Math.max(C.nk||0,Math.exp(-e*2.2));}
  hx+=eX;c1-=eC;c2-=eC*1.3;
  place(C.hero,hx,zh,30+V+30*nit+6*push+eX*3,0);place(C.cops[0],c1,z1,30+V+14*surge+8*push,-.05*(bp(1.3,2.3,.4)));place(C.cops[1],c2,z2,30+V+8*push,-.06*(bp(6.2,7.2,.4)-bp(9.2,10.2,.4)));
  if(!C.flame){const fl=ACC(new T.MeshBasicMaterial({color:0x7fd8ff,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));C.flame=new T.Group();for(const z of[-.4,.4]){const c=new T.Mesh(new T.ConeGeometry(.18,1.6,8),fl);c.rotation.z=Math.PI/2;c.position.set(-.75,0,z);C.flame.add(c);}}
  if(C.flame.parent!==C.hero){C.hero.add(C.flame);C.flame.position.set(-(C.hero.userData.L||4)/2,.42,0);}
  C.flame.visible=(P>1&&P<2.8)||!!C.esc;if(C.flame.visible){const k=1+1.2*C.nk;C.flame.scale.set(k*(1+Math.random()*.6),k,k);}
  if(!C.heli){const h=C.heli=new T.Group(),cm=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.16,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
    const cone=new T.Mesh(new T.ConeGeometry(4,30,28,1,true),cm);cone.position.y=15;h.add(cone);show.vista.add(h);C.heliL=new T.SpotLight(0xffffff,0,60,.16,.5,1);show.vista.add(C.heliL);show.vista.add(C.heliL.target);}
  {const hp=P>10.5?(P-10.5)/3.3:-1,on=hp>0&&hp<1,x=-40+70*hp;C.heli.visible=on;C.heliL.intensity=on?5*Math.sin(Math.PI*hp):0;
    if(on){C.heli.position.set(x,0,-1.4);C.heli.rotation.set(-.25,0,.35);C.heliL.position.set(x-10,28,-9);C.heliL.target.position.set(x,0,-1.4);}}
  const f=Math.sin(now/70)>0;for(const m of C.cops){if(m.userData.siren){m.userData.siren[0].material.opacity=f?1:.1;m.userData.siren[1].material.opacity=f?.1:1;}const b=m.userData.bar;if(b){b[0].color.setHex(f?0xff2030:0x300508);b[1].color.setHex(f?0x081030:0x2050ff);}}
  // caméra : part du ras de la route et monte se poser sur le cadre du menu
  const sw=Math.sin(u/3.1)*.2*a,Z=nar?22:15;
  const nk=C.nk||0,sk=.12*nk;v.cam.position.set(sw+(Math.random()-.5)*sk,.55+(2.5-.55)*ar+(Math.random()-.5)*sk,6+(Z-6)*ar);v.cam.lookAt(0,1.6+(.4-1.6)*ar,-60);
  const fv=32+5*nk;if(Math.abs(v.cam.fov-fv)>.01){v.cam.fov=fv;v.cam.updateProjectionMatrix();}}
/* ---------- LE CHOIX DE LA VOITURE : un rassemblement de voitures dans une rue de la ville, la nuit.
   Tes voitures sont posées en vrac en arc de cercle, nez vers le milieu, avec quelques voitures d'autres pilotes en face.
   Ta voiture y arrive après avoir semé la police (elle débouche de la rue transversale et se glisse à sa place en dérapage),
   les patrouilles passent tout droit au carrefour. Une voiture pas encore gagnée = place vide, « #n » tagué au sol et sur le mur. ---------- */
// LE GARAGE (la planque) : une pièce fermée, porte à rideau côté rue (x = GX1), rue dehors centrée en SX.
// seules les voitures déjà gagnées sont là, posées en vrac ; un passage reste libre de la porte au milieu
const GX0=-12,GX1=10,GZ=8,GH=5.2,DW=3.6,DH=3.8,SX=GX1+7;
const GPROPS=[{x:GX0+.5,z:0,th:0,l:1,w:4.6},{x:GX0+.9,z:-(GZ-.9),th:0,l:1,w:1},{x:GX0+.9,z:GZ-.9,th:0,l:1,w:1},{x:GX0+2.35,z:-(GZ-1.2),th:0,l:.9,w:1.7},{x:-6,z:-(GZ-.4),th:0,l:1.3,w:.75},{x:2.05,z:-(GZ-.75),th:0,l:1.1,w:1},{x:6.8,z:-(GZ-.7),th:0,l:.6,w:1},{x:GX1-1.1,z:-(GZ-1),th:0,l:1.6,w:1.8},{x:GX1-1.2,z:GZ-1.1,th:0,l:1.4,w:1.4},{x:-1.5,z:GZ-.6,th:0,l:3.4,w:.9},{x:-5.7,z:GZ-.5,th:0,l:2.4,w:.8},{x:GX0+.35,z:-4.4,th:0,l:.7,w:1.4},{x:GX0+.45,z:4.5,th:0,l:.6,w:2.6},{x:-8.6,z:-(GZ-.45),th:0,l:.8,w:.9},{x:4.4,z:-(GZ-.45),th:0,l:.6,w:.6},{x:-1,z:-(GZ-.9),th:0,l:.8,w:.5},{x:3.6,z:GZ-.35,th:0,l:2.4,w:.8},{x:6.4,z:GZ-.55,th:0,l:1.4,w:1.1},{x:-9.6,z:GZ-.4,th:0,l:1.7,w:.8},{x:9.05,z:-4.85,th:0,l:1,w:1}];
function rectHit(a,b,m){const ax=[[Math.cos(a.th),Math.sin(a.th)],[-Math.sin(a.th),Math.cos(a.th)]],bx=[[Math.cos(b.th),Math.sin(b.th)],[-Math.sin(b.th),Math.cos(b.th)]],d=[b.x-a.x,b.z-a.z];
  for(const u of[...ax,...bx]){const ra=a.l/2*Math.abs(u[0]*ax[0][0]+u[1]*ax[0][1])+a.w/2*Math.abs(u[0]*ax[1][0]+u[1]*ax[1][1]),rb=b.l/2*Math.abs(u[0]*bx[0][0]+u[1]*bx[0][1])+b.w/2*Math.abs(u[0]*bx[1][0]+u[1]*bx[1][1]);if(Math.abs(d[0]*u[0]+d[1]*u[1])>ra+rb+m)return false;}return true;}
// places du garage : la voiture qui arrive fait demi-tour au fond et s'arrête face à la porte (HSPOT) ;
// les autres sont garées en épi le long des murs, nez vers l'allée centrale et vers la porte, en quinconce, pour pouvoir sortir en marche avant
const HSPOT={x:-5.7,z:1.4,th:-.2,l:4.8,w:2.3,hero:1};
const SLOTS=[[-1.8,4.6,-1,.5],[0.4,-4.6,1,.5],[1.6,4.6,-1,.6],[3.8,-4.6,1,.7],[4.9,4.6,-1,.8],[-2.9,-5.0,1,.4],[-9.1,4.9,0,-.3]].map(([x,z,sd,ag])=>({x,z,th:sd?sd*(Math.PI/2-ag):ag,l:4.8,w:2.3}));
function meetSpots(n,hi){const out=[];let k=0;
  for(let i=0;i<n;i++){if(i===hi||(hi<0&&i===0)){out.push({...HSPOT});continue;}out.push({...(SLOTS[k++]||{x:GX0+3+i*2.5,z:-(GZ-2),th:0,l:4.8,w:2.3})});}
  return out;}
function buildLot(S){const g=new T.Group();g.visible=false;S.add(g);const ud=g.userData={lamps:[],cars:[],key:'',tags:[]};seed=771;
  const floor=new T.MeshPhongMaterial({color:DRAW?0x5e5c58:0x1e1f24,shininess:40,specular:0x2a2b30});
  const f=new T.Mesh(new T.PlaneGeometry(200,200),floor);f.rotation.x=-Math.PI/2;g.add(f);
  // taches d'huile et traces de pneus sur la dalle
  const oil=ctex(256,256,(k)=>{k.clearRect(0,0,256,256);for(let j=0;j<14;j++){k.fillStyle=`rgba(5,5,8,${.12+Math.random()*.2})`;k.beginPath();k.ellipse(Math.random()*256,Math.random()*256,8+Math.random()*30,6+Math.random()*18,Math.random()*3,0,7);k.fill();}k.strokeStyle='rgba(8,8,10,.35)';k.lineWidth=9;for(let j=0;j<4;j++){k.beginPath();k.arc(128,128,50+j*18,j,j+2.4);k.stroke();}});
  const om=new T.Mesh(new T.PlaneGeometry(GX1-GX0,GZ*2),new T.MeshBasicMaterial({map:oil,transparent:true,depthWrite:false}));om.rotation.x=-Math.PI/2;om.position.set((GX0+GX1)/2,.01,0);g.add(om);
  // murs de briques, plafond, poutres
  const brick=ctex(128,64,(k)=>{k.fillStyle=DRAW?'#77726a':'#3a2a26';k.fillRect(0,0,128,64);k.fillStyle=DRAW?'#3f3c37':'#1c1412';for(let y=0;y<64;y+=16){k.fillRect(0,y,128,2);for(let x=((y/16)%2)*16;x<128;x+=32)k.fillRect(x,y,2,16);}});brick.wrapS=brick.wrapT=T.RepeatWrapping;
  const wallM=(w,h)=>{const t=brick.clone();t.needsUpdate=true;t.repeat.set(w/3,h/1.5);return ACC(new T.MeshLambertMaterial({map:t}));};
  g.add(box(.3,GH,GZ*2,wallM(GZ*2,GH),GX0-.15,GH/2,0));
  for(const sd of[-1,1])g.add(box(GX1-GX0,GH,.3,wallM(GX1-GX0,GH),(GX0+GX1)/2,GH/2,sd*(GZ+.15)));
  for(const sd of[-1,1])g.add(box(.3,GH,GZ-DW,wallM(GZ-DW,GH),GX1+.15,GH/2,sd*(DW+(GZ-DW)/2)));
  g.add(box(.3,GH-DH,DW*2,wallM(DW*2,GH-DH),GX1+.15,DH+(GH-DH)/2,0));
  const ceil=new T.Mesh(new T.PlaneGeometry(GX1-GX0,GZ*2),M('gceil',()=>new T.MeshLambertMaterial({color:DRAW?0x4a4844:0x16171b,side:T.DoubleSide})));ceil.rotation.x=Math.PI/2;ceil.position.set((GX0+GX1)/2,GH,0);g.add(ceil);
  const iron=M('iron',()=>new T.MeshLambertMaterial({color:0x2a2c33}));for(let x=GX0+3;x<GX1;x+=5)g.add(box(.3,.4,GZ*2,iron,x,GH-.2,0));
  // néons du plafond
  const tubeM=ACC(M('gtube',()=>new T.MeshBasicMaterial({color:0xf2f6ff})));
  for(let x=GX0+4.5;x<GX1-1;x+=6)for(const z of[-4,4]){g.add(box(2.4,.08,.16,tubeM,x,GH-.45,z));g.add(box(.05,.4,.05,iron,x-1,GH-.25,z));g.add(box(.05,.4,.05,iron,x+1,GH-.25,z));ud.lamps.push(new T.Vector3(x,GH-.8,z));}
  // intérieur modélisé dans Blender (modeles/decor/garage_interieur.glb, chargé par lotInter) ; en attendant, de simples blocs
  ud.boxes=new T.Group();g.add(ud.boxes);
  ud.boxes.add(box(1,1,4.4,M('bench',()=>new T.MeshLambertMaterial({color:DRAW?0x6d5a44:0x3a2a1c})),GX0+.6,.5,0));
  ud.boxes.add(box(.06,1.6,4.4,M('pegb',()=>new T.MeshLambertMaterial({color:DRAW?0x9a8e78:0x4a4030})),GX0+.05,2,0));
  for(let j=0;j<9;j++)ud.boxes.add(box(.08,.4+Math.random()*.4,.1,iron,GX0+.12,1.6+Math.random()*.6,-1.9+j*.48));
  for(const [x,z] of[[GX0+.9,-(GZ-.9)],[GX0+.9,GZ-.9],[GX0+2.4,-(GZ-.9)]])for(let k=0;k<4;k++){const t=new T.Mesh(new T.TorusGeometry(.38,.17,6,14),iron);t.rotation.x=Math.PI/2;t.position.set(x,.17+k*.32,z);ud.boxes.add(t);}
  for(let j=0;j<3;j++)ud.boxes.add(new T.Mesh(new T.CylinderGeometry(.32,.32,.9,12),M('drum',()=>new T.MeshLambertMaterial({color:DRAW?0x8c877c:0x5a1e1e}))).translateX(GX1-1.5+(j%2)*.7).translateY(.45).translateZ(-(GZ-.6)+Math.floor(j/2)*.7));
  ud.boxes.add(box(1.2,1,1,mDark(),GX1-1.2,.5,GZ-1.1));
  ud.boxes.add(box(3.4,2.4,.8,iron,-1.5,1.2,GZ-.6));for(let y=.5;y<2.4;y+=.6)ud.boxes.add(box(3.3,.05,.75,M('shelf',()=>new T.MeshLambertMaterial({color:DRAW?0x8a857a:0x34363c})),-1.5,y,GZ-.6));
  // affiches et tags aux murs
  ud.tagTex=(txt,col)=>ctex(256,128,(k)=>{k.clearRect(0,0,256,128);k.font='900 italic 84px Impact, sans-serif';const fw=k.measureText(txt).width;if(fw>230)k.font=`900 italic ${Math.floor(84*230/fw)}px Impact, sans-serif`;k.textAlign='center';k.textBaseline='middle';k.lineWidth=10;k.strokeStyle='rgba(10,10,12,.9)';k.strokeText(txt,128,66);k.fillStyle=col;k.fillText(txt,128,66);});
  // (les tags NO COPS / HEAT / V8 ont été retirés à la demande de Louis)
  // la porte à rideau : elle s'enroule vers le haut ; fermée, il reste un jour en bas, par où passe la lumière de la rue
  const slat=ctex(64,64,(k)=>{k.fillStyle=DRAW?'#8d8a82':'#2e3036';k.fillRect(0,0,64,64);k.fillStyle=DRAW?'#2f2d2a':'#18191d';for(let y=0;y<64;y+=8)k.fillRect(0,y,64,3);});slat.wrapS=slat.wrapT=T.RepeatWrapping;slat.repeat.set(1,1.4);
  ud.door=box(.1,DH-.12,DW*2,ACC(new T.MeshLambertMaterial({map:slat})),GX1+.05,(DH+.12)/2,0);g.add(ud.door);g.add(box(.5,.5,DW*2+.4,iron,GX1+.1,DH+.15,0));
  // dehors : la rue, ses trottoirs, des immeubles en face
  g.add(box(2.6,.16,160,mWalk(),GX1+1.6,.08,0));g.add(box(2.6,.16,160,mWalk(),SX+5.3,.08,0));
  for(let z=-78;z<80;z+=6)g.add(box(.13,.02,2.6,mDash(),SX,.02,z));
  for(let z=-60;z<60;z+=12){const b=makeBuilding(12,rr(14,30),12,rnd()<.4);b.position.set(SX+12.8,0,z+6);b.rotation.y=-Math.PI/2;g.add(b);}
  for(const z of[-9,9]){const lp=makeLamp();if(DRAW)lp.children.forEach(o=>{if(o.isSprite||o.material&&o.material.transparent)o.visible=false;});lp.position.set(SX+5,0,z);lp.rotation.y=-Math.PI/2;g.add(lp);}
  // la lumière des gyrophares qui passe sous la porte : une bande au ras du sol et un éventail de lumière sur la dalle
  const fan=ctex(128,128,(k)=>{const gr=k.createLinearGradient(128,0,0,0);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=gr;k.beginPath();k.moveTo(128,40);k.lineTo(0,0);k.lineTo(0,128);k.lineTo(128,88);k.fill();});
  ud.flash=[];{const fm=new T.Mesh(new T.PlaneGeometry(7,DW*3.2),ACC(new T.MeshBasicMaterial({map:fan,color:0xff2030,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false})));fm.rotation.x=-Math.PI/2;fm.position.set(GX1-3.5,.02,0);g.add(fm);ud.flash.push(fm);
    const sl=new T.Mesh(new T.PlaneGeometry(DW*2,.14),ACC(new T.MeshBasicMaterial({color:0xff2030,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false})));sl.rotation.y=-Math.PI/2;sl.position.set(GX1-.02,.07,0);g.add(sl);ud.flash.push(sl);}
  ud.hl=new T.SpotLight(0xfff1d0,0,22,.55,.6,1.3);g.add(ud.hl);g.add(ud.hl.target);
  ud.hg=[glowSprite(0xfff4dc,1.1,0),glowSprite(0xfff4dc,1.1,0)];ud.hg.forEach(o=>{if(DRAW)o.visible=false;g.add(o);});
  ud.sir=[new T.PointLight(0xff2030,0,9,1.6),new T.PointLight(0x2050ff,0,9,1.6)];ud.sir.forEach(l=>g.add(l));
  ud.smoke=[];const st=smokeTex();for(let i=0;i<24;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:st,color:0xb8bcc8,transparent:true,opacity:0,depthWrite:false}));sp.visible=false;g.add(sp);ud.smoke.push({s:sp,life:0});}
  return g;}
function lotCops(){const ud=show.lot.userData;if(ud.cops&&ud.copV===GLBV)return ud.cops;if(ud.cops)ud.cops.forEach(m=>show.lot.remove(m));ud.copV=GLBV;
  ud.cops=[0,1].map(()=>{const m=vistaCar('std','#1a1c2a',{cop:1,copm:'patrouille'});m.userData.siren=[glowSprite(0xff2030,2.2,0),glowSprite(0x2050ff,2.2,0)];m.userData.siren.forEach((q,i)=>{ACC(q.material);q.position.set(0,1.75,(i?1:-1)*.4);m.add(q);});m.visible=false;show.lot.add(m);return m;});return ud.cops;}
// chemins : arrivée (débouche de la transversale, tourne à droite, file au milieu du rassemblement puis glisse à sa place) et départ
const LOTIN=1.8,LOTSL=1.4,LOTCOP=[2.9,3.25],LOTCAM=[4.4,5.5];
// trajectoires du garage : courbes d'Hermite continues, toujours en marche avant ; pour chaque place, on garde la courbe qui évite le mieux les autres voitures, les meubles et les murs
function hermPts(a,ta,b,tb,k0,k1,n,out){const ax=Math.cos(ta)*k0,az=Math.sin(ta)*k0,bx=Math.cos(tb)*k1,bz=Math.sin(tb)*k1;
  for(let i=1;i<=n;i++){const t=i/n,t2=t*t,t3=t2*t,h00=2*t3-3*t2+1,h10=t3-2*t2+t,h01=-2*t3+3*t2,h11=t3-t2;out.push({x:h00*a.x+h10*ax+h01*b.x+h11*bx,z:h00*a.z+h10*az+h01*b.z+h11*bz});}return out;}
function mkPath(pts){const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));return{pts,c,L:c[c.length-1]};}
function pAt(p,s,o){s=Math.max(0,Math.min(p.L,s));let lo=0,hi=p.c.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(p.c[m]<=s)lo=m;else hi=m;}
  const a=p.pts[lo],b=p.pts[hi],f=(s-p.c[lo])/Math.max(1e-6,p.c[hi]-p.c[lo]);o.x=a.x+(b.x-a.x)*f;o.z=a.z+(b.z-a.z)*f;return o;}
function pTh(p,s){s=Math.max(.4,Math.min(p.L-.4,s));const a=pAt(p,s-.4,{}),b=pAt(p,s+.4,{});return Math.atan2(b.z-a.z,b.x-a.x);}
const wrapA=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
function pathPen(p,others){let pen=p.L*.01,pt=null;const o={},P=p.pts;
  // virages trop serrés (rayon < 3 m) : très pénalisés, pour qu'il n'y ait ni pivot sur place ni rebroussement
  for(let i=2;i<P.length;i++){const l1=Math.hypot(P[i-1].x-P[i-2].x,P[i-1].z-P[i-2].z),l2=Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z);if(l1<1e-4||l2<1e-4){pen+=50;continue;}
    const ds=wrapA(Math.atan2(P[i].z-P[i-1].z,P[i].x-P[i-1].x)-Math.atan2(P[i-1].z-P[i-2].z,P[i-1].x-P[i-2].x)),d=Math.abs(ds),kap=d/((l1+l2)/2);if(kap>.33)pen+=(kap-.33)*40*l2;
    if(kap>.04&&P[i].x<GX1){const sg=Math.sign(ds);if(p.sg&&sg!==p.sg)pen+=2.5;p.sg=sg;}}
  for(let s=0;s<=p.L;s+=.6){pAt(p,s,o);if(o.x>GX1+.6)break;const th=pTh(p,s);if(pt!=null)pen+=Math.abs(wrapA(th-pt))*.15;pt=th;
    const cs=Math.abs(Math.cos(th)),sn=Math.abs(Math.sin(th)),hx=cs*2.15+sn,hz=sn*2.15+cs;
    if(o.x<GX1-.6&&(Math.abs(o.z)+hz>GZ-.2||o.x-hx<GX0+.2))pen+=6;
    if(o.x+hx>=GX1-.1&&Math.abs(o.z)+hz>DW-.15)pen+=8;
    const c={x:o.x,z:o.z,th,l:4.3,w:2};for(const q of others)if(rectHit(c,{...q,l:4.3,w:2},.25))pen+=4;for(const q of GPROPS)if(rectHit(c,q,.1))pen+=4;}
  return pen;}
function bestHerm(head,a,ta,b,tb,tail,others){let best=null,bp=1e9;const K=[3,4.5,6.5,9,12,15,19];
  for(const k0 of K)for(const k1 of K){const pts=head.slice();hermPts(a,ta,b,tb,k0,k1,48,pts);for(const q of tail)pts.push(q);const pa=mkPath(pts),pen=pathPen(pa,others);if(pen<bp){bp=pen;best=pa;}}
  return best;}
function lotPaths(P,others){const k=P.x+','+P.z+','+others.length;if(lotPaths.k!==k){lotPaths.k=k;
  const D={x:GX1-1.2,z:0},R=SX-1.8-D.x,st=[{x:SX-1.8,z:-24}];for(let i=0;i<=24;i++){const a=i/24*Math.PI/2;st.push({x:D.x+R*Math.cos(a),z:-R+R*Math.sin(a)});}
  if(P.hero){const C={x:-7.9,z:0},Rr=2.1,M={x:C.x,z:-Rr};hermPts(D,Math.PI,M,Math.PI,14,4,44,st);
    for(let i=1;i<=36;i++){const f=-Math.PI/2-i/36*Math.PI;st.push({x:C.x+Rr*Math.cos(f),z:Rr*Math.sin(f)});}
    hermPts({x:C.x,z:Rr},0,{x:P.x,z:P.z},P.th,2.2,2.2,16,st);lotPaths.in=mkPath(st);}
  else lotPaths.in=bestHerm(st,D,Math.PI,{x:P.x,z:P.z},P.th,[],others);
  const x1=GX1+.8,R2=SX+1.8-x1,tl=[{x:x1,z:0}];for(let i=1;i<=30;i++){const a=i/30*Math.PI/2;tl.push({x:x1+R2*Math.sin(a),z:R2-R2*Math.cos(a)});}tl.push({x:SX+1.8,z:90});
  lotPaths.out=bestHerm([{x:P.x,z:P.z}],{x:P.x,z:P.z},P.th,tl[0],0,tl.slice(1),others);}return lotPaths;}
function lotSmoke(ud,x,z,n){for(let i=0;i<n;i++){const p=ud.smoke.find(q=>q.life<=0);if(!p)break;p.life=1;p.s.visible=true;p.x=x+(Math.random()-.5)*.8;p.y=.3;p.z=z+(Math.random()-.5)*.8;p.vx=(Math.random()-.5)*1.2;p.vy=.3+Math.random()*.4;p.vz=(Math.random()-.5)*1.2;}}
function lotInter(){const ud=show.lot.userData;if(ud.inter||ud.interBusy||!GLD)return;ud.interBusy=1;
  GLD.load('modeles/decor/garage_interieur.glb',gl=>{const s=gl.scene;s.traverse(n=>{if(n.isMesh){const nm=n.material&&n.material.name||'';n.material=decMat(n.material);if(/^Gar(Rouge|RougeSombre|Yellow|Bidon)$/.test(nm))ACC(n.material);}});ud.inter=s;show.lot.add(s);ud.boxes.visible=false;},undefined,e=>{ud.interBusy=0;console.warn('garage : intérieur introuvable',e);});}
show.lineup=(list,sel)=>{if(!show.v)show.init();lotInter();show.lastLine=[list,sel];const ud=show.lot.userData,k=GLBV+JSON.stringify(list);
  if(ud.key!==k){ud.cars.forEach(c=>show.lot.remove(c));ud.tags.forEach(t=>show.lot.remove(t));ud.tags=[];
    ud.spots=meetSpots(list.length,sel);
    ud.cars=list.map((c,i)=>{const m=makeCar(c.model,c.color,c.o||{}),P=ud.spots[i];m.userData.lock=false;m.position.set(P.x,0,P.z);m.rotation.y=-P.th;show.lot.add(m);return m;});
    ud.key=k;ud.cam=null;ud.exitCam=null;}
  if(ud.sel!==sel){ud.sel=sel;ud.exitCam=null;ud.selT=performance.now();ud.puff=1;}};
show.setCar=(model,color,o)=>{show.lastCar=[model,color,o];const k=GLBV+model+color+JSON.stringify(o||{});show.flic=!!(o&&o.flic);if(o&&o.rim)show.rim.color.set(o.rim);if(show.key===k)return;if(show.car)show.turn.remove(show.car);show.car=makeCar(model,color,o);show.turn.add(show.car);show.key=k;show.rim.color.set(o&&o.rim||0x9fb4d8);};
show.install=()=>{show.fxT=performance.now();};
show.enter=()=>{show.chase.esc=null;show.enterT=performance.now();show.exitT=null;show.y0=null;show.gyaw=0;};show.exit=()=>{show.enterT=null;show.exitT=performance.now();show.y0=null;};show.unexit=()=>{show.exitT=null;show.y0=null;if(show.car)show.car.rotation.z=0;};
show.mount=(el,model,color,o)=>{if(!show.v)show.init();if(show.v.canvas.parentNode!==el)el.prepend(show.v.canvas);show.setCar(model,color,o);show.host=el;show.mode=o&&o.mode||'hero';};
show.frame=(now)=>{const v=show.v;if(!v||!v.canvas.isConnected||!v.canvas.offsetParent)return;if(!v.size())return;
  const dt=Math.min(.05,(now-show.last)/1000);show.last=now;
  if(show.mode==='vista'){show.vista.visible=true;show.stage.visible=show.city.visible=show.rain.visible=show.shop.visible=show.lot.visible=show.turn.visible=false;show.spark.visible=show.ring.visible=false;
    show.amb.forEach(a=>a.o.intensity=a.i*.4);show.lights.forEach(l=>l.intensity=0);show.key3.intensity=0;show.rim.intensity=0;
    vistaFrame(now,dt,v);v.scene.fog.color.set(DRAW?0xd9d4c8:0x2a1e36);v.scene.fog.density=DRAW?.0022:.0026;if(DRAW){v.r.setClearColor(0xe4dfd4,1);show.amb.forEach(a=>a.o.intensity=a.i);}v.render();return;}
  show.vista.visible=false;show.key3.intensity=2.4;show.rim.intensity=1.2;if(DRAW){v.scene.fog.color.set(0xd9d4c8);v.scene.fog.density=.012;v.r.setClearColor(0xe4dfd4,1);if(v.scene.background&&v.scene.background.isColor)v.scene.background.set(0xe4dfd4);}
  const pick=show.mode==='pick',hero=!pick&&show.mode!=='boss'&&show.mode!=='garage'&&show.mode!=='event';show.stage.visible=!hero&&!pick;show.city.visible=hero;show.rain.visible=!hero&&!pick;show.shop.visible=false;show.lot.visible=pick;if(!pick)show.amb.forEach(a=>a.o.intensity=a.i);show.turn.visible=!pick||!show.lot.userData.cars.length;show.lights.forEach(l=>{l.color.set(pick?0xd6e4ff:0xffa24a);l.intensity=pick?1.05:1.7;l.distance=pick?9.5:26;});if(!hero){show.turn.position.set(0,0,0);show.key3.position.set(3,7,5);show.key3.target.position.set(0,0,0);show.key3.intensity=2.4;}
  stepRain(show.rain,dt);const sw=Math.sin(now/2600),sw2=Math.sin(now/3700);
  // voiture fixe, de trois-quarts face ; la caméra respire à peine
  if(show.mode==='boss'){show.turn.rotation.y=-.5;v.cam.position.set(4.9+sw*.12,1.7+sw2*.05,5.1);v.cam.lookAt(0,.65,0);}
  else if(show.mode==='event'){show.turn.rotation.y=-2.5;show.turn.position.set(1.3,0,0);const k=Math.max(0,1-(now-(show.fxT||0))/1100),e=k*k;v.cam.position.set(5.4+sw*.15,1.7+sw2*.05,7.6-e*.9);v.cam.lookAt(-.1,.7,0);show.key3.intensity=2.4+e*5;if(show.car)show.car.position.y=Math.abs(Math.sin(e*9))*e*.1;
    if(show.flic){const f=Math.sin(now/90)>0;show.rim.color.set(f?0xff2030:0x2050ff);show.rim.intensity=3.2;}else show.rim.intensity=1.2;}
  else if(show.mode==='garage'){const k=Math.max(0,1-(now-(show.fxT||0))/1100),e=k*k;show.gyaw=(show.gyaw==null?-.6:show.gyaw)+dt*(.18+e*3.2);show.turn.rotation.y=show.gyaw;
    const r=6.4-e*1.2,a=.62;v.cam.position.set(Math.cos(a)*r+sw*.1,1.9+sw2*.05-e*.3,Math.sin(a)*r);v.cam.lookAt(0,.55,0);
    show.key3.intensity=2.4+e*5;if(show.car)show.car.position.y=Math.abs(Math.sin(e*9))*e*.12;
    if(show.spark){show.spark.visible=e>0;if(e>0){const t=1-k;show.spark.children.forEach((sp,i)=>{const an=i*2.399,rr=.4+t*3.2*(.6+(i%5)*.12);sp.position.set(Math.cos(an)*rr,.3+t*1.6*((i%3)+.5)-t*t*2,Math.sin(an)*rr);sp.material.opacity=e;});}}
    show.ring.visible=e>0;if(e>0){const t=1-k;show.ring.scale.set(1+t*6,1+t*6,1);show.ring.material.opacity=e*.9;}}
  else if(pick){const ud=show.lot.userData,X=show.exitT,E=show.fixE!=null?show.fixE:show.enterT!=null?(now-show.enterT)/1000:9,sel=ud.sel||0,car=ud.cars[sel],sm=smoothstep;
    if(!car){v.cam.position.set(6,2,6);v.cam.lookAt(0,.6,0);}else{
    const P=ud.spots[sel],L=lotPaths(P,ud.spots.filter(q=>q!==P)),o={};
    show.amb.forEach(a=>a.o.intensity=a.i);
    const ccx=ud.cam?ud.cam.l[0]:P.x,ccz=ud.cam?ud.cam.l[2]:P.z;
    const near=ud.lamps.map(p=>({p,d:Math.hypot(p.x-ccx,p.z-ccz)})).sort((p,q)=>p.d-q.d);show.lights.forEach((l,i)=>{const n=near[i];if(n){l.position.copy(n.p);l.visible=true;l.intensity=1.1;l.color.set(0xffc890);l.distance=16;}else l.visible=false;});
    const spin=(m,sp)=>m.traverse(q=>{if(q.userData&&q.userData.sp)q.userData.sp.rotation.y-=sp*dt*.5;});
    ud.cars.forEach((c,i)=>{if(i!==sel||(X==null&&E>=LOTIN+LOTSL)){const S=ud.spots[i];c.position.set(S.x,0,S.z);c.rotation.y=-S.th;c.rotation.z=0;}});
    // arrivée : elle débouche de la transversale, file au milieu du rassemblement et glisse à sa place en dérapage
    if(X==null&&E<LOTIN+LOTSL&&!car.userData.lock){const T=LOTIN+LOTSL,A=L.in,q=Math.min(1,Math.max(0,E)/T),sA=A.L*(1-Math.pow(1-q,2.2)),v=A.L*2.2*Math.pow(1-q,1.2)/T;
      pAt(A,sA,o);const th=pTh(A,sA),a=(wrapA(pTh(A,sA+1.6)-th)+wrapA(pTh(A,sA+3.2)-th)+wrapA(pTh(A,sA+4.8)-th))/3,vf=Math.min(1,v/6),dr=Math.max(-.85,Math.min(.85,a*1.15))*vf;
      let b=th+dr;b+=wrapA(P.th-b)*smoothstep((sA-(A.L-3.5))/3.5);
      car.position.set(o.x,0,o.z);car.rotation.y=-b;car.rotation.z=-.05*Math.max(-1,Math.min(1,a))*vf;car.userData.trailV=v;spin(car,v);
      if(Math.abs(dr)>.12&&o.x<GX1&&Math.random()<dt*45)lotSmoke(ud,o.x-Math.cos(b)*1.6,o.z-Math.sin(b)*1.6,1);}
    {let op=0;if(X!=null){const t=show.fixX!=null?show.fixX:(now-X)/1000;op=sm(t/.7);}else op=1-sm((E-LOTIN+.1)/.9);const hh=Math.max(.05,(DH-.12)*(1-op));ud.door.scale.y=hh/(DH-.12);ud.door.position.y=DH-hh/2;}
    // les patrouilles passent tout droit dans la rue, derrière le portail fermé : on ne voit que leurs gyrophares
    {const cops=lotCops(),f=Math.sin(now/70)>0;let on=0;cops.forEach((m,i)=>{const t=(E-LOTCOP[i])/1.6;m.visible=X==null&&t>0&&t<1;if(!m.visible)return;on=1;const z=-40+t*80;m.position.set(SX+1.8+(i?-.3:.2),0,z);m.rotation.y=-Math.PI/2;m.userData.trailV=50;spin(m,50);
      if(m.userData.siren){m.userData.siren[0].material.opacity=f?1:.1;m.userData.siren[1].material.opacity=f?.1:1;}const b=m.userData.bar;if(b){b[0].color.setHex(f?0xff2030:0x300508);b[1].color.setHex(f?0x081030:0x2050ff);}});
      const cz=cops.find(m=>m.visible);(ud.flash||[]).forEach((fm,j)=>{const near=cz?Math.max(0,1-Math.abs(cz.position.z)/18):0;fm.material.color.setHex(f?0xff2030:0x2050ff);fm.material.opacity=on?(.9-.2*j)*Math.min(1,near*1.6)*(.75+.25*Math.random()):0;});ud.sir.forEach((l,i)=>{l.intensity=on?(i?(f?0:4):(f?4:0)):0;if(cz)l.position.set(GX1+.6,.35,cz.position.z*.15);});}
    // phares de la voiture choisie (appel de phares au changement)
    const ps=(now-(ud.selT||0))/1000,fl=ps<.5?(Math.sin(ps*25)>0?1:.25):1,hon=car.userData.lock?0:fl;
    {const th=car.rotation.y,fx=car.position.x+Math.cos(th)*car.userData.L/2,fz=car.position.z-Math.sin(th)*car.userData.L/2,fw=(car.userData.W||1.9)*.36;
    ud.hl.position.set(fx,.65,fz);ud.hl.target.position.set(fx+Math.cos(th)*9,0,fz-Math.sin(th)*9);ud.hl.intensity=2.6*hon;ud.hg[0].position.set(fx+Math.sin(th)*fw,.62,fz+Math.cos(th)*fw);ud.hg[1].position.set(fx-Math.sin(th)*fw,.62,fz-Math.cos(th)*fw);ud.hg.forEach(q=>q.material.opacity=.85*hon);}
    if(ud.puff&&!car.userData.lock&&E>LOTCAM[1]){ud.puff=0;lotSmoke(ud,car.position.x-Math.cos(car.rotation.y)*2.2,car.position.z+Math.sin(car.rotation.y)*2.2,6);}
    for(const p of ud.smoke)if(p.life>0){p.life-=dt*.55;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const sc=.8+(1-p.life)*3;p.s.scale.set(sc,sc,1);p.s.position.set(p.x,p.y,p.z);p.s.material.opacity=Math.max(0,p.life)*.35;if(p.life<=0)p.s.visible=false;}
    // départ : elle sort de sa place, traverse le rassemblement et file vers la droite
    if(X!=null){const t=show.fixX!=null?show.fixX:(now-X)/1000,s0=Math.max(0,t-.3),B=L.out,sB=5.2*s0*s0,v=10.4*s0;
      pAt(B,sB,o);const th=pTh(B,sB);let a=0;for(let j=1;j<=6;j++)a+=wrapA(pTh(B,sB+j*1.3)-th)/6;const vf=Math.min(1,v/8)*smoothstep((sB-2.2)/3.5);
      const dT=Math.max(-.8,Math.min(.8,a*1.5))*vf;if(t<.05||ud.drS==null)ud.drS=0;ud.drS+=(dT-ud.drS)*Math.min(1,dt*4);let b=th+ud.drS;b+=wrapA(P.th-b)*(1-smoothstep(sB/1.2));
      car.position.set(o.x,0,o.z);car.rotation.y=-b;car.rotation.z=-.05*Math.max(-1,Math.min(1,a))*vf;car.userData.trailV=v;spin(car,t<.3?30:v+15*Math.abs(a)*vf);
      const rx=o.x-Math.cos(b)*1.7,rz=o.z-Math.sin(b)*1.7;
      if((t<.4||Math.abs(a)*vf>.15)&&Math.random()<dt*(t<.4?60:50))lotSmoke(ud,rx,rz,t<.4||Math.abs(a)*vf>.45?2:1);}
    // caméra : plan large sur la rue pendant l'arrivée, puis elle se pose de trois-quarts face à la voiture choisie et glisse de l'une à l'autre
    // trois-quarts face, du côté le plus dégagé (vers le milieu du rassemblement) ; la voiture à droite de l'écran, la fiche à gauche
    const nar=v.w/v.h<1.2,cs=nar?1.45:1,nx=Math.cos(P.th),nz=Math.sin(P.th);let sx=Math.sin(P.th),sz=-Math.cos(P.th);
    if(sz*P.z>0){sx=-sx;sz=-sz;}
    let cB=ud.camFor&&ud.camFor.k===sel?ud.camFor.c:null;
    if(!cB){const want=.75;let bs=1e9;
      // caméra posée sur la dalle libre, de trois-quarts face (environ 40° du nez), loin des autres voitures et des meubles
      for(let cx=GX0+1;cx<=GX1-.8;cx+=.4)for(let cz=-GZ+1;cz<=GZ-1;cz+=.4){const vx=cx-P.x,vz=cz-P.z,dd=Math.hypot(vx,vz);if(dd<5.8||dd>9.5)continue;const an=Math.acos(Math.max(-1,Math.min(1,(vx*nx+vz*nz)/dd)));
        let pen=Math.abs(an-want)*4+Math.abs(dd-7.6)*.3;const pt={x:cx,z:cz,th:0,l:.6,w:.6};for(const q of ud.spots.concat(GPROPS))if(rectHit(pt,q,.8))pen+=20;
        // rien entre la caméra et la voiture
        for(const q of ud.spots)if(q!==P){for(let u=.15;u<.9;u+=.15)if(rectHit({x:P.x+vx*u,z:P.z+vz*u,th:0,l:.3,w:.3},q,0)){pen+=8;break;}}
        if(pen<bs){bs=pen;cB=[cx,1.55,cz];}}
      ud.camFor={k:sel,c:cB};}let fx=P.x-cB[0],fz=P.z-cB[2];const fln=Math.hypot(fx,fz);fx/=fln;fz/=fln;const rx=-fz,rz=fx,sh=nar?0:car.userData.lock?.7:1.1;
    const lB=[P.x+nx*.6-rx*sh,nar?.3:.7,P.z+nz*.6-rz*sh];
    if(!ud.cam)ud.cam={p:cB.slice(),l:lB.slice()};const kk=Math.min(1,dt*4);for(let j=0;j<3;j++){ud.cam.p[j]+=(cB[j]-ud.cam.p[j])*kk;ud.cam.l[j]+=(lB[j]-ud.cam.l[j])*kk;}
    const k=sm((E-LOTCAM[0])/(LOTCAM[1]-LOTCAM[0])),cA=[GX0+.8,4.8,GZ-.9],lA=[(GX1+1)*.5+car.position.x*.5,.3,car.position.z*.5];
    v.cam.position.set(cA[0]+(ud.cam.p[0]-cA[0])*k+sw*.1*k,cA[1]+(ud.cam.p[1]-cA[1])*k+sw2*.04*k,cA[2]+(ud.cam.p[2]-cA[2])*k);v.cam.lookAt(lA[0]+(ud.cam.l[0]-lA[0])*k,lA[1]+(ud.cam.l[1]-lA[1])*k,lA[2]+(ud.cam.l[2]-lA[2])*k);
    // au départ, la caméra recule et monte pour la regarder traverser le rassemblement et filer
    if(X!=null){const t=show.fixX!=null?show.fixX:(now-X)/1000,cE=[GX0+1.2,4.3+.25*sm(t/2.4),(P.z>0?-1:1)*(GZ-1.3)];v.cam.position.set(cE[0],cE[1],cE[2]);
      v.cam.lookAt((GX1-1)*.5+car.position.x*.5,.5,car.position.z*.5);}
    {const fv=X!=null?54:60-28*k;if(Math.abs(v.cam.fov-fv)>.01){v.cam.fov=fv;v.cam.updateProjectionMatrix();}}
    show.key3.position.set(P.x+nx*3,4.4,P.z+nz*3);show.key3.target.position.set(P.x,0,P.z);show.key3.intensity=1.3;
    show.rim.position.set(P.x-nx*3,1.8,P.z-nz*3);show.rim.intensity=1.2;}}
  else cityFrame(now,dt,v,v.w/v.h>1.1);
  if(show.car&&show.mode==='boss'){show.car.position.y=Math.sin(now/120)*.004;if(show.car.userData.glow)show.car.userData.glow.material&&(show.car.userData.glow.material.opacity=.55+Math.sin(now/700)*.08);}
  if(!hero&&!pick)placeLights(show.lights,[show.lamp],0,0);
  v.scene.fog.color.set(hero?0x3a2d3c:pick?(DRAW?0xd9d4c8:0x0a0b12):BG);v.scene.fog.density=hero?.011:pick?.016:.03;v.render();};
show.thumb=(model,color,o)=>{if(!show.v)show.init();const v=show.v,c=v.canvas,old=c.parentNode,st=c.getAttribute('style');
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-9999px;top:0;width:240px;height:150px';document.body.appendChild(host);host.appendChild(c);
  c.style.cssText='width:240px;height:150px;display:block';
  const visV=show.vista.visible;show.vista.visible=false;const pk=show.key,pcar=show.car,lotV=show.lot.visible,turnV=show.turn.visible,ambI=show.amb.map(q=>q.o.intensity);show.lot.visible=false;show.turn.visible=true;show.amb.forEach(q=>q.o.intensity=q.i);show.setCar(model,color,o);show.stage.visible=true;show.city.visible=false;show.rain.visible=true;show.turn.position.set(0,0,0);show.key3.position.set(3,7,5);show.key3.target.position.set(0,0,0);show.key3.intensity=2.4;v.scene.fog.color.set(BG);v.scene.fog.density=.03;show.turn.rotation.y=-.6;v.size();v.cam.position.set(3.7,1.8,3.6);v.cam.lookAt(0,.55,0);placeLights(show.lights,[show.lamp],0,0);
  v.r.render(v.scene,v.cam);let url='';try{url=c.toDataURL('image/jpeg',.85);}catch(e){}
  show.lot.visible=lotV;show.turn.visible=turnV;show.vista.visible=visV;show.amb.forEach((q,i)=>q.o.intensity=ambI[i]);
  if(old)old.prepend(c);host.remove();if(st)c.setAttribute('style',st);else c.removeAttribute('style');v.w=0;
  if(pcar&&pcar!==show.car){show.turn.remove(show.car);show.turn.add(pcar);show.car=pcar;show.key=pk;}else if(!pcar)show.key='';
  return url;};



/* =====================================================================
   CINÉMATIQUE D'OUVERTURE (storyboard v2, validé par Louis le 14/12)
   plan 2 la planque · 3 la patrouille · 4 le départ · 5 le carrefour vu du ciel · 6 la bretelle
   (plan 1 = écran noir dans index.html ; plans 7-8 = la voie rapide du menu, show.chase)
   ===================================================================== */
const cine={v:null,on:false};
// temps des plans (s, depuis le début de la 3D)
const CN={p2:3.5,p3:5.8,p4:7.2,p5:8.3,p6:10.2,p7:11.0,p7b:11.8,p7c:12.8,p8:13.4,p9:15.6,p9b:17.2,p10:18.7,end:21.7,brake:8.0,stop:9.4,vin:7.2,vega:13.7,copIn:10.0,fgStop:11.55,k6Stop:11.85,copStop:13.35,siren:12.3,cop1:14.6,cop2:14.75,copIn2:12.6,go:16.0,nitro:19.2};
function cPathBuild(pts,R){const S=[];let s=0;
  const push=(x,z)=>{if(S.length){const p=S[S.length-1];const d=Math.hypot(x-p.x,z-p.z);if(d<1e-6)return;s+=d;}S.push({x,z,s,th:0});};
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L;
    const t0=i>0?R:0,t1=i<pts.length-2?R:0;for(let d=t0;d<=L-t1+1e-6;d+=.5)push(a[0]+ux*d,a[1]+uz*d);
    if(i<pts.length-2){const c=b,n=pts[i+2],Ln=Math.hypot(n[0]-c[0],n[1]-c[1]),wx=(n[0]-c[0])/Ln,wz=(n[1]-c[1])/Ln,p0=[c[0]-ux*R,c[1]-uz*R],p2=[c[0]+wx*R,c[1]+wz*R];
      for(let k=1;k<=40;k++){const q=k/40;push((1-q)*(1-q)*p0[0]+2*(1-q)*q*c[0]+q*q*p2[0],(1-q)*(1-q)*p0[1]+2*(1-q)*q*c[1]+q*q*p2[1]);}}}
  for(let i=0;i<S.length;i++){const a=S[Math.max(0,i-2)],b=S[Math.min(S.length-1,i+2)];S[i].th=Math.atan2(b.z-a.z,b.x-a.x);}
  return S;}
function cAt(P,s,lat,o){o=o||{};const n=P.length;s=Math.max(0,Math.min(P[n-1].s,s));let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(P[m].s<=s)lo=m;else hi=m;}
  const a=P[lo],b=P[hi],q=b.s>a.s?(s-a.s)/(b.s-a.s):0;let dth=b.th-a.th;while(dth>Math.PI)dth-=2*Math.PI;while(dth<-Math.PI)dth+=2*Math.PI;
  const th=a.th+dth*q,x=a.x+(b.x-a.x)*q,z=a.z+(b.z-a.z)*q;o.th=th;o.x=x-Math.sin(th)*(lat||0);o.z=z+Math.cos(th)*(lat||0);return o;}
const ZEND=430,CZ0=440,RS0=200-(-38+.5),AW=3.6,AX0=-56,AVX=8,AVW=6,RZ0=-90,RZ1=-200,RH=9,XZ=-50;
const rampY=z=>z>RZ0?0:z<RZ1?RH:RH*smoothstep((RZ0-z)/(RZ0-RZ1));
const HPATH=[[-30,0],[AVX-2.6,0],[AVX-2.6,-300]];
cine.init=(canvas)=>{const v=cine.v=makeView(canvas,{fov:40,fog:.012,bloom:.85});const S=v.scene;
  S.add(new T.HemisphereLight(0x46526e,0x0b0806,.75));const moon=new T.DirectionalLight(0x7a9cc4,.45);moon.position.set(-20,40,30);S.add(moon);
  const sky=new T.Mesh(new T.SphereGeometry(460,24,12),new T.MeshBasicMaterial({map:skyTex(),side:T.BackSide,fog:false,depthWrite:false}));sky.position.y=-90;S.add(sky);cine.sky=sky;
  const gnd=new T.Mesh(new T.PlaneGeometry(1100,1100),new T.MeshPhongMaterial({color:0x101115,shininess:40,specular:0x1c1c20}));gnd.rotation.x=-Math.PI/2;gnd.position.set(0,-.02,-150);S.add(gnd);
  const roadM=new T.MeshPhongMaterial({color:0x1b1c22,shininess:120,specular:0x5a5a66});
  seed=57;cine.lamps=[];
  const bld=(x,z,w,h,d,rot)=>{const b=makeBuilding(w,h,d,rnd()<.3);b.position.set(x,0,z);b.rotation.y=rot;S.add(b);return b;};
  // --- la ruelle (axe x, de AX0 à 0), murs des deux côtés, fond fermé
  const al=new T.Mesh(new T.PlaneGeometry(-AX0+2,AW*2),roadM);al.rotation.x=-Math.PI/2;al.position.set(AX0/2,.003,0);S.add(al);
  for(const sd of[-1,1])for(let x=AX0;x<-1.5;){const w=Math.min(rr(7,12),-1-x),h=rr(12,26),d=10;bld(x+w/2,sd*(AW+d/2),w,h,d,sd>0?Math.PI:0);x+=w+.05;}
  bld(AX0-5,0,10,22,AW*2+.5,Math.PI/2);
  for(const [x,sd] of[[-40,1],[-22,-1],[-12,1]]){const bin=box(1.6,1.2,1,mDark(),x,.6,sd*(AW-.6));S.add(bin);}
  for(const [x,sd] of[[-34,-1],[-16,1]]){const lp=new T.Group();lp.add(box(.5,.3,.5,mPole(),0,0,0));lp.position.set(x,4.6,sd*(AW-.3));S.add(lp);cine.lamps.push(new T.Vector3(x,4.2,sd*(AW-.9)));}
  // --- l'avenue (axe z, centrée en AVX), trottoirs, immeubles ; ouverture de la ruelle et de la rue transversale
  const av=new T.Mesh(new T.PlaneGeometry(AVW*2,ZEND-RZ0),roadM);av.rotation.x=-Math.PI/2;av.position.set(AVX,.005,(ZEND+RZ0)/2);S.add(av);
  const cr=new T.Mesh(new T.PlaneGeometry(160,AVW*2),roadM);cr.rotation.x=-Math.PI/2;cr.position.set(AVX,.006,XZ);S.add(cr);
  const dash=[],zeb=[];
  for(let z=ZEND-2;z>RZ0;z-=6)if(Math.abs(z-XZ)>AVW+3)dash.push([AVX,.02,z,1]);
  for(let x=AVX-78;x<AVX+78;x+=6)if(Math.abs(x-AVX)>AVW+3)dash.push([x,.02,XZ,0]);
  for(const dz of[-1,1])for(let l=-AVW+.7;l<AVW;l+=1.2)zeb.push([AVX+l,.025,XZ+dz*(AVW+1.8),1]);
  for(const dx of[-1,1])for(let l=-AVW+.7;l<AVW;l+=1.2)zeb.push([AVX+dx*(AVW+1.8),.025,XZ+l,0]);
  const inst=(list,w,d,mat)=>{const im=new T.InstancedMesh(new T.BoxGeometry(w,.02,d),mat,list.length),m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),sc=new T.Vector3(1,1,1);
    list.forEach((p,i)=>{e.set(0,p[3]?Math.PI/2:0,0);q.setFromEuler(e);m.compose(new T.Vector3(p[0],p[1],p[2]),q,sc);im.setMatrixAt(i,m);});S.add(im);};
  inst(dash,2.6,.13,mDash());inst(zeb,2.4,.6,mEdge());
  const walkX=(z0,z1,x)=>{if(z1-z0<1)return;S.add(box(2.6,.22,z1-z0,mWalk(),x,.11,(z0+z1)/2));};
  const walkZ=(x0,x1,z)=>{if(x1-x0<1)return;S.add(box(x1-x0,.22,2.6,mWalk(),(x0+x1)/2,.11,z));};
  for(const sd of[-1,1]){const x=AVX+sd*(AVW+1.3);
    walkX(XZ+AVW,sd<0?-AW:ZEND,x);if(sd<0)walkX(AW,ZEND,x);walkX(RZ0+20,XZ-AVW,x);
    walkZ(AVX-80,AVX-AVW,XZ+sd*(AVW+1.3));walkZ(AVX+AVW,AVX+80,XZ+sd*(AVW+1.3));
    // lampadaires de l'avenue
    for(let z=ZEND-10;z>RZ0+20;z-=22){if(Math.abs(z-XZ)<AVW+4||(sd<0&&Math.abs(z)<AW+2))continue;const lp=makeLamp();if(DRAW)lp.children.forEach(o=>{if(o.isSprite||o.material&&o.material.transparent)o.visible=false;});lp.position.set(x+sd*.4,0,z);lp.rotation.y=sd>0?-Math.PI/2:Math.PI/2;S.add(lp);cine.lamps.push(new T.Vector3(x-sd*1.2,5.2,z));}
    // immeubles le long de l'avenue
    const bx=AVX+sd*(AVW+2.6+6);
    for(let z=ZEND;z>RZ0-40;){const w=rr(8,14);const a=z,b=z-w;const gap=(sd<0&&b<AW+.5&&a>-AW-.5)||(b<XZ+AVW+2.6&&a>XZ-AVW-2.6);if(!gap)bld(bx,(a+b)/2,w,rr(10,30)*(z<RZ0?.6:1),12,sd>0?-Math.PI/2:Math.PI/2);z-=w+.1;if(gap&&b<XZ+AVW+2.6&&a>XZ-AVW-2.6)z=Math.min(z,XZ-AVW-2.7);if(gap&&sd<0&&b<AW+.5&&a>-AW-.5)z=Math.min(z,-AW-.5);}
    // immeubles le long de la rue transversale
    for(const side of[-1,1])for(let k=0;k<5;k++){const x0=AVX+side*(AVW+2.6+12.2+k*12.5),w=12;bld(x0,XZ+sd*(AVW+2.6+6),w-.2,rr(10,28),12,sd>0?Math.PI:0);}}
  // feux du carrefour
  for(const sx of[-1,1])for(const sz of[-1,1]){const pole=new T.Group();pole.add(box(.16,4.6,.16,mPole(),0,2.3,0));pole.add(box(.4,1.1,.4,mDark(),0,4.3,0));
    const red=sx*sz>0,col=red?0xff2a2a:0x2aff7a;const lt=box(.42,.26,.42,new T.MeshBasicMaterial({color:col}),0,red?4.6:4.0,0);pole.add(lt);const gl=glowSprite(col,2.2,.7);gl.position.copy(lt.position);pole.add(gl);
    (cine.tl=cine.tl||[]).push({lt,gl,red});
    pole.position.set(AVX+sx*(AVW+.6),0,XZ+sz*(AVW+.6));S.add(pole);}
  // --- la bretelle qui monte vers la voie rapide, puis le viaduc
  const deckM=roadM,parM=new T.MeshLambertMaterial({color:0x8a8f9c}),pillM=new T.MeshLambertMaterial({color:0x5a5c63});
  for(let z=RZ0;z>-320;z-=2){const y0=rampY(z),y1=rampY(z-2),a=Math.atan2(y1-y0,2),zc=z-1,yc=(y0+y1)/2;
    const d=box(AVW*2,.4,2.06,deckM,AVX,yc-.2,zc);d.rotation.x=a;S.add(d);
    for(const sd of[-1,1]){const p=box(.3,.9,2.06,parM,AVX+sd*(AVW+.15),yc+.45,zc);p.rotation.x=a;S.add(p);}
    if(((-z)%6)<2){const ds=box(.13,.02,2.4,mDash(),AVX,yc+.03,zc);ds.rotation.x=a;S.add(ds);}
    if(yc>2.5&&((-z)%24)<2)S.add(box(2.4,yc,2.4,pillM,AVX,yc/2-.2,zc));
    if(((-z)%32)<2&&z<RZ0-20){const lp=makeLamp();if(DRAW)lp.children.forEach(o=>{if(o.isSprite||o.material&&o.material.transparent)o.visible=false;});lp.position.set(AVX+AVW+.4,yc,zc);lp.rotation.y=-Math.PI/2;S.add(lp);cine.lamps.push(new T.Vector3(AVX+AVW-.8,yc+5.2,zc));}}
  // immeubles bas de part et d'autre de la bretelle, la ville plus loin
  for(const sd of[-1,1])for(let z=RZ0-30;z>-330;z-=rr(14,22)){const b=makeBuilding(rr(10,16),rr(6,14),rr(10,14),rnd()<.4);b.position.set(AVX+sd*rr(22,40),0,z);b.rotation.y=sd>0?-Math.PI/2:Math.PI/2;S.add(b);}
  for(let i=0;i<40;i++){const b=makeBuilding(rr(10,18),rr(20,50),rr(10,16),rnd()<.5);b.position.set(AVX+rr(-200,200),-2,-rr(360,460));S.add(b);}
  // voitures garées / arrêtées au feu
  const pc=['#7a1e28','#24365e','#9a9a9a','#2c2c33','#1d5a44','#9a7a2a'];
  for(const [x,z,ry] of[]){
    const c=liveCar(CIVIL[Math.floor(rnd()*CIVIL.length)],pc[Math.floor(rnd()*pc.length)],{keepPaint:1});c.position.set(x,0,z);c.rotation.y=ry;S.add(c);}
  cine.lights=[];for(let i=0;i<5;i++){const l=new T.PointLight(0xffa24a,1.7,24,2);S.add(l);cine.lights.push(l);}
  cine.rain=makeRain(2200,70,26,60);S.add(cine.rain);
  const st=smokeTex();cine.smoke=[];for(let i=0;i<170;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:st,color:0xc4c7d2,transparent:true,opacity:0,depthWrite:false}));sp.visible=false;S.add(sp);cine.smoke.push({s:sp,life:0});}
  const flame=ACC(new T.MeshBasicMaterial({color:0x7fd8ff,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));
  cine.flame=new T.Group();for(const z of[-.4,.4]){const c=new T.Mesh(new T.ConeGeometry(.18,1.6,8),flame);c.rotation.z=Math.PI/2;c.position.set(-.75,0,z);cine.flame.add(c);}
  const fg=glowSprite(0x6fd0ff,3,.85);ACC(fg.material);fg.position.x=-.7;cine.flame.add(fg);
  // phares : deux halos + deux faisceaux, éteints au début
  cine.beams=new T.Group();{const bm=ACC(new T.MeshBasicMaterial({color:0xfff1c8,transparent:true,opacity:.16,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
    for(const z of[-.55,.55]){const g=glowSprite(0xfff4dc,1.3,1);g.position.set(.2,.6,z);cine.beams.add(g);}}
  cine.head=new T.SpotLight(0xfff1d0,0,40,.5,.5,1.2);S.add(cine.head);S.add(cine.head.target);
  cine.sirL=[new T.PointLight(0xff2030,0,18,2),new T.PointLight(0x2050ff,0,18,2)];cine.sirL.forEach(l=>S.add(l));
  cine.sirG=[glowSprite(0xff2030,3,0),glowSprite(0x2050ff,3,0)];cine.sirG.forEach(g=>{ACC(g.material);S.add(g);});
  cine.path=cPathBuild([[AVX,CZ0],[AVX,-330]],6);
  // après Vega : le n°1 file à droite vers la bretelle, les deux patrouilles des côtés derrière lui
  cine.pV=cPathBuild([[VX,VZ],[AVX+1,VZ],[AVX+1,-330]],2);
  cine.pK1=cPathBuild([[AVX-90,XZ-2.5],[AVX-3.4,XZ-2.5],[AVX-3.4,-330]],4);
  cine.pK3=cPathBuild([[AVX-90,XZ+1.5],[AVX-5.4,XZ+1.5],[AVX-5.4,-330]],3.5);
  cine.pK2=cPathBuild([[AVX+90,XZ-2.5],[AVX+2.6,XZ-2.5],[AVX+2.6,-330]],4);
  // la rivale de gauche tourne à gauche, celle de droite à droite (chemins qui partent de loin derrière, pour leurs patrouilles)
  cine.pL=cPathBuild([[AVX-4,200],[AVX-4,XZ+2.4],[AVX-200,XZ+2.4]],5);
  cine.pR=cPathBuild([[AVX+4,200],[AVX+4,XZ+2.4],[AVX+200,XZ+2.4]],5);
  // plan 1, la route vide : un journal qui vole, une canette, une bouche d'égout qui fume
  cine.paper=new T.Mesh(new T.PlaneGeometry(1.1,.8),new T.MeshLambertMaterial({color:0xd9d5c9,side:T.DoubleSide}));S.add(cine.paper);
  cine.can=new T.Mesh(new T.CylinderGeometry(.08,.08,.23,12),new T.MeshPhongMaterial({color:0xa3a7b0,shininess:80}));S.add(cine.can);
  {const mh=new T.Mesh(new T.CylinderGeometry(.42,.42,.03,20),new T.MeshPhongMaterial({color:0x0d0d10}));mh.position.set(AVX+1.6,.02,236);S.add(mh);}
  // l'hélico de la police : son projecteur sur la bretelle
  {const h=cine.heli=new T.Group(),cm=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
    const cone=new T.Mesh(new T.ConeGeometry(5.2,42,28,1,true),cm);cone.position.y=13;h.add(cone);cine.heliCone=cone;
    const body=new T.Group();body.position.y=34.5;body.add(box(3.4,1.3,1.4,mDark(),0,0,0));body.add(box(3,.18,.2,mDark(),-2.8,.3,0));const rot=box(7,.05,.25,mDark(),0,.85,0);body.add(rot);cine.rotor=rot;h.add(body);
    h.visible=false;S.add(h);cine.heliL=new T.SpotLight(0xffffff,0,60,.16,.5,1);S.add(cine.heliL);S.add(cine.heliL.target);
    // patin de l'hélico vu depuis la porte (plan 9) + tache du projecteur au sol
    const sk=cine.skid=new T.Group(),dk=mDark();sk.add(box(1.9,.085,.085,dk,.2,0,0));sk.add(box(.06,.32,.06,dk,-.25,.16,0));sk.add(box(.06,.32,.06,dk,.55,.16,0));
    sk.add(box(.25,.085,.085,dk,-.82,.04,0)).rotation.z=.35;sk.visible=false;S.add(sk);
    cine.spot=glowDecal(0xffffff,13,13,.8);cine.spot.visible=false;S.add(cine.spot);
    {const g=new T.ConeGeometry(5,1,28,1,true);g.translate(0,-.5,0);g.rotateX(-Math.PI/2);// pointe en 0, axe vers +z (longueur 1)
     cine.beam=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));cine.beam.visible=false;S.add(cine.beam);}}
  // étincelles des chocs
  const dot=ctex(16,16,(k,w,h)=>{k.fillStyle='#fff';k.beginPath();k.arc(8,8,7,0,7);k.fill();});
  cine.sparks=[];for(let i=0;i<90;i++){const sp=new T.Sprite(ACC(new T.SpriteMaterial({map:dot,color:0xffc04a,transparent:true,depthWrite:false})));sp.scale.set(.24,.07,1);sp.visible=false;S.add(sp);cine.sparks.push({s:sp,life:0});}
};
// position de la Carrée sur son chemin (abscisse s) et vitesse
const CA=20,CV=34,CV2=48,VR=50,ZSTOP=-38,VX=AVX+3,VZ=XZ+3.5;
// départ : distance parcourue et vitesse
function goS(t,t0,acc,nit){if(t<t0)return[0,0];const u=t-t0,tm=CV/acc;if(u<tm)return[.5*acc*u*u,acc*u];let s=.5*acc*tm*tm;
  if(!nit||t<CN.nitro)return[s+CV*(u-tm),CV];s+=CV*(CN.nitro-t0-tm);const n=t-CN.nitro;s+=CV*n+(CV2-CV)*(n<1.2?n*n/2.4:.6+(n-1.2));return[s,CV+(CV2-CV)*Math.min(1,n/1.2)];}
// Vega (le n°1) : glisse en travers depuis la rue de droite et s'arrête devant eux
function vegaAt(t){const sm=smoothstep,t0=CN.vin,t1=CN.vin+1.1,V0=38,d=V0*(t1-t0)/2;let x,yaw;
  if(t<t0){x=VX+d+V0*(t0-t);yaw=Math.PI;}else if(t<t1){const r=t1-t;x=VX+V0*r*r/(2*(t1-t0));yaw=Math.PI+.95*sm((t-t0-.05)/.35)-.55*sm((t-t0-.5)/.6);}
  else{x=VX;yaw=Math.PI+.4;}return{x,yaw};}
// le peloton : position z (dz des voitures autour) et vitesse
function raceZ(t){const D=CN.stop-CN.brake,a=VR/D,e=Math.max(0,2-t);if(t<CN.brake)return[ZSTOP+.5*a*D*D+VR*(CN.brake-t)+30*e*e,VR+60*e];if(t<CN.stop){const r=CN.stop-t;return[ZSTOP+.5*a*r*r,a*r];}return[ZSTOP,0];}
// la course, image clé par image clé : [t, décalage x, dz (négatif = devant), 1 = choc]
const RK={H:[[0,0,0],[2.5,.2,0],[3.0,.62,0,1],[3.35,1.15,.2],[4.0,.7,0],[4.8,-.15,-.3,1],[5.05,-.6,-.2],[5.4,.1,.1,1],[5.8,-.1,.3],[6.3,-.2,.9],[6.6,.3,1.9],[6.85,.9,2.0],[7.3,.7,.6],[8.0,.2,-.8],[9.4,0,-1.5]],
  R:[[0,-3.4,-1],[2.5,-2.7,-.6],[3.0,-1.4,-.4,1],[3.35,-2.5,-.2],[4.0,-2.8,.5],[5.0,-2.9,0],[5.6,-2.3,-2.2],[5.8,-2.2,-4.0],[6.2,-1.8,-6.3],[6.6,-.6,-6.4],[6.9,-.6,-6.0],[7.3,-2.6,-3.4],[8.0,-3.8,-1.5],[9.4,-4,.5]],
  B:[[0,3.4,3],[2.5,3.3,2.2],[3.4,3.3,1.5],[4.0,3.0,2.0],[4.55,2.5,1.6],[4.8,1.85,1.4,1],[5.05,2.7,1.6],[5.4,2.1,.6,1],[5.65,2.9,.6],[6.3,3.2,-.5],[7.0,3.5,-1],[8.0,3.9,0],[9.4,4,.5]]};
// les chocs : [t, voitures, sens du coup de volant]
const RHIT=[[3.0,'H','R'],[4.8,'H','B'],[5.4,'B','H']];
// angle de drift à l'arrêt (+ = nez à gauche)
const RDR={H:.35,R:.75,B:-.75};
function kfr(K,t){const n=K.length;if(t<=K[0][0])return[K[0][1],K[0][2]];if(t>=K[n-1][0])return[K[n-1][1],K[n-1][2]];
  let i=0;while(K[i+1][0]<t)i++;const a=K[i],b=K[i+1],h=b[0]-a[0],u=(t-a[0])/h;
  const tg=(j,c)=>{if(K[j][3]&&c===1)return 0;const p=K[Math.max(0,j-1)],q=K[Math.min(n-1,j+1)];return q[0]>p[0]?(q[c]-p[c])/(q[0]-p[0])*h:0;};
  const u2=u*u,u3=u2*u,h00=2*u3-3*u2+1,h10=u3-2*u2+u,h01=-2*u3+3*u2,h11=u3-u2;
  return[1,2].map(c=>h00*a[c]+h10*tg(i,c)+h01*b[c]+h11*tg(i+1,c));}
const RIV=[['roadster','#ff7a1a'],['brutus','#e0338a']];
function cBeams(car){const g=new T.Group(),ud=car.userData,W=ud.W||1.9,b=new T.Box3().setFromObject(car),h=Math.max(.5,Math.min(.8,(b.max.y-b.min.y)*.45));
  cine.hdot=cine.hdot||ctex(32,32,(k,w,h)=>{k.fillStyle='#fff';k.beginPath();k.arc(16,16,14,0,7);k.fill();});
  for(const z of[-1,1]){const q=new T.Sprite(ACC(new T.SpriteMaterial({map:cine.hdot,color:0xfff2c4,transparent:true,depthWrite:false})));q.scale.set(.26,.18,1);q.position.set(0,h,z*W*.33);g.add(q);}
  g.position.x=(ud.L||4)/2+.03;car.add(g);return g;}
const COPM=()=>makeCar('std','#e4e7ee',{cop:1,copm:'patrouille'});
cine.play=(canvas,model,color,o)=>{if(!cine.v)cine.init(canvas);const v=cine.v,S=v.scene;
  if(cine.cars)cine.cars.forEach(c=>S.remove(c));
  cine.hero=makeCar(model||'std',color||'#2ee6ff',Object.assign({},o||{}));
  // les deux rivales : jamais le même modèle que la voiture du joueur
  {const hc=new T.Color(color||'#2ee6ff'),near=c=>{const q=new T.Color(c);return Math.abs(q.r-hc.r)+Math.abs(q.g-hc.g)+Math.abs(q.b-hc.b)<.45;};
    cine.riv=[...RIV,['hatch','#ffe14d'],['bulle','#b388ff']].filter(([m,c])=>m!==model&&!near(c)).slice(0,2).map(([m,c])=>makeCar(m,c,{}));}cine.vega=GLB.n1.scene?makeCar('n1','#eef1f5',{}):makeCar('super','#ff3b3b',{spoiler:1});
  // 0-1 : arrivent par les côtés et partent après Vega ; 2-3 : derrière les rivales ; 4-5 : derrière la Carrée
  cine.cops=[0,1,2,3,4,5,6].map(i=>i===1&&GLB.fourgon.scene?makeCar('std','#e4e7ee',{cop:1,copm:'fourgon'}):COPM());
  cine.cars=[cine.hero,...cine.riv,cine.vega,...cine.cops];cine.cars.forEach(c=>{c.rotation.order='YZX';carBeams(c);S.add(c);});
  cine.hero.add(cine.flame);cine.flame.position.set(-cine.hero.userData.L/2,.42,0);cine.flame.visible=false;
  canvas.style.opacity='';cine.t0=performance.now();cine.last=performance.now();cine.smoke.forEach(p=>{p.life=0;p.s.visible=false;});cine.sparks.forEach(p=>{p.life=0;p.s.visible=false;});cine.semit=0;cine.hit={};cine.fixT=null;
  if(!cine.on){cine.on=true;const loop=now=>{if(!cine.on)return;try{cine.frame(now);}catch(e){console.error(e);}requestAnimationFrame(loop);};requestAnimationFrame(loop);}};
cine.stop=()=>{cine.on=false;};
const ct3=new T.Vector3();
const cPlace=(m,P,s,lat,dy)=>{const p=cAt(P,s,lat||0,{}),y=rampY(p.z),y2=rampY(cAt(P,s+1.5,lat||0,{}).z);m.position.set(p.x,y,p.z);m.rotation.y=-p.th+(dy||0);m.rotation.z=Math.atan2(y2-y,1.5);return p;};
const cPuff=(x,y,z,vx,vy,vz,k)=>{const p=cine.smoke.find(q=>q.life<=0);if(!p)return;p.life=1;p.k=k||0;p.s.visible=true;p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;};
const cPut=(m,x,z,yaw)=>{const y=rampY(z),y2=rampY(z-1.5);m.position.set(x,y,z);m.rotation.y=yaw;m.rotation.z=Math.atan2(y2-y,1.5);};
// fumée des roues arrière d'une voiture (n bouffées par seconde)
const cRear=(m,n,dt,k)=>{m.userData._se=(m.userData._se||0)+dt*n;while(m.userData._se>1){m.userData._se--;const yw=m.rotation.y,L=m.userData.L||4,p=m.position;
  for(const sd of[-1,1])cPuff(p.x-Math.cos(yw)*L*.4+Math.sin(yw)*sd*.8,p.y+.3,p.z+Math.sin(yw)*L*.4+Math.cos(yw)*sd*.8,(Math.random()-.5)*2,.5+Math.random()*.6,(Math.random()-.5)*2,k);}};
const cSpark=(x,y,z,vz)=>{for(let i=0;i<14;i++){const p=cine.sparks.find(q=>q.life<=0);if(!p)return;p.life=.25+Math.random()*.3;p.s.visible=true;p.x=x+(Math.random()-.5)*.6;p.y=y+Math.random()*.3;p.z=z+(Math.random()-.5)*1.2;
  p.vx=(Math.random()-.5)*7;p.vy=1+Math.random()*3.5;p.vz=vz*(.55+Math.random()*.25)+(Math.random()-.5)*5;}};
// la poursuite d'une voiture : à gap derrière elle, et avant ça elle arrive en freinant (gap qui se referme)
const cFollow=(sT,t,tA,gap,kq)=>sT-gap-(t<tA?(kq||8)*(tA-t)*(tA-t):0);
cine.frame=(now)=>{const v=cine.v;if(!v.canvas.offsetParent||!v.size())return;const dt=Math.min(.05,(now-cine.last)/1000);cine.last=now;
  const t=cine.fixT!=null?cine.fixT:Math.max(0,(now-cine.t0)/1000),P=cine.path,sm=smoothstep,cl=x=>Math.max(0,Math.min(1,x));
  const [pz,pv]=raceZ(t),RC={H:cine.hero,R:cine.riv[0],B:cine.riv[1]},GO={H:CN.go,R:CN.go+.15,B:CN.go+.3},RP={R:cine.pL,B:cine.pR};
  const drift=(k,t)=>RDR[k]*(sm((t-CN.brake-.15)/.75)+.12*Math.sin(cl((t-CN.brake-.6)/.9)*Math.PI))*(1-sm((t-GO[k])/.7));
  const kick=k=>{let a=0;for(const h of RHIT){const s=h[1]===k?1:h[2]===k?-1:0;if(s)a+=s*.1*Math.sin(Math.PI*cl((t-h[0])/.4));}return a;};
  // --- la course, les chocs, le drift à l'arrêt, puis chacun part de son côté
  const hp={};let hv=0,hz=0;const hs0=CZ0-(ZSTOP-1.5);
  for(const k of['H','R','B']){const m=RC[k];
    if(t<GO[k]){const [x,dz]=kfr(RK[k],t),[x2,dz2]=kfr(RK[k],t+.03),vx=(x2-x)/.03,vf=Math.max(15,pv-(dz2-dz)/.03);
      cPut(m,AVX+x,pz+dz,Math.PI/2+(Math.atan2(vf,vx)-Math.PI/2)*(1-sm((t-CN.brake)/.4))+kick(k)+drift(k,t));
      m.userData.trailV=pv;if(k==='H'){hz=pz+dz;hv=pv;}}
    else if(k==='H'){const [gs,gv]=goS(t,CN.go,CA,1);hz=ZSTOP-1.5-gs;hv=gv;cPlace(m,P,hs0+gs,0,drift(k,t));m.userData.trailV=gv;}
    else{const [s2,v2]=goS(t,GO[k],CA*.95,0);cPlace(m,RP[k],RS0+s2,0,drift(k,t));m.userData.trailV=v2;}}
  hp.x=cine.hero.position.x;hp.y=cine.hero.position.y;
  // les chocs : étincelles
  // fumée : drift à l'arrêt, patinage au départ
  for(const k of['H','R','B']){const m=RC[k];if(t>CN.brake+.1&&t<CN.stop+.2)cRear(m,15,dt,.95);if(t>GO[k]&&t<GO[k]+1.1)cRear(m,22,dt,1);}
  // --- Vega : arrive en drift, attend, fait patiner et file à droite (vers la bretelle)
  const vg=vegaAt(t);cine.vega.visible=t>CN.vin-.4;
  if(t<CN.vega)cPut(cine.vega,vg.x,VZ,vg.yaw+(t>CN.vega-.35?.03*Math.sin(t*60):0));
  else{const u=t-CN.vega,[vs,vv]=goS(t,CN.vega,24,0);cPlace(cine.vega,cine.pV,vs,0,.4*(1-sm(u/.3))-.6*Math.sin(Math.PI*cl((u-.15)/1.1)));cine.vega.userData.trailV=vv;}
  if(t<CN.vega)cine.vega.userData.trailV=t<CN.vin+1.1?30:0;
  if((t>CN.vin+.05&&t<CN.vin+1.1))cRear(cine.vega,34,dt,1);if(t>CN.vega-.35&&t<CN.vega+1.3)cRear(cine.vega,40,dt,1.2);
  // --- police, 1re vague : la patrouille garée au fond de l'avenue (on la voit depuis le début) allume tout et fonce leur barrer la route ;
  //     renforts : le fourgon par la droite (il reste en travers, barrage) et une 2e patrouille par la gauche ; les deux patrouilles font demi-tour derrière Vega
  const K=cine.cops,sV=goS(t,CN.vega,24,0)[0];
  // poursuite de Vega depuis une pose arrêtée : glisse et pivote jusqu'à son chemin
  const cChase=(m,x0,z0,y0,tG,gap,bd)=>{const u=t-tG,k=sm(u/bd),p=cAt(cine.pV,Math.max(14,sV-gap),0,{});let d=-p.th-y0;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
    cPut(m,x0+(p.x-x0)*k,z0+(p.z-z0)*k,y0+d*k+Math.sign(d)*.55*Math.sin(Math.PI*k));m.userData.trailV=30;if(u<bd+.2)cRear(m,30,dt,1.1);};
  {const m=K[0],tS=CN.copStop,t0=CN.siren+.32,zP=-75,zS=XZ-6,x0=AVX-4.8,q=cl((t-t0)/(tS-t0)),z=zP+(zS-zP)*sm(q),yaw=-Math.PI/2;
    m.visible=t>CN.p4-.5&&t<CN.p10;
    if(t<CN.cop1){cPut(m,x0,z,yaw);m.userData.trailV=q>0&&q<1?(zS-zP)/(tS-t0)*6*q*(1-q):0;if(t>t0&&t<t0+.4)cRear(m,20,dt,.8);}
    else cChase(m,x0,zS,-Math.PI/2,CN.cop1,11,.9);}
  [[1,cine.pK2,CN.fgStop,99,-.95,81],[6,cine.pK3,CN.k6Stop,CN.cop2,.5,76]].forEach(([i,Pk,tS,tG,dr,sE])=>{const m=K[i];m.visible=t>CN.copIn&&t<CN.p10;
    if(t>=tG){const p=cAt(Pk,sE,0,{});cChase(m,p.x,p.z,-p.th+dr,tG,22,1.2);return;}
    const a=24,tb=32/a,db=32*32/(2*a),s=t<tS-tb?sE-db-32*(tS-tb-t):t<tS?sE-.5*a*(tS-t)**2:sE;
    cPlace(m,Pk,Math.max(0,s),0,dr*sm((t-tS+.75)/.6));m.userData.trailV=t<tS-tb?32:t<tS?a*(tS-t):0;
    if(t>tS-.8&&t<tS+.1)cRear(m,24,dt,1);});
  // --- police, 2e vague : arrive par derrière et se colle aux trois
  const sR=k=>RS0+goS(t,GO[k],CA*.95,0)[0],sH=hs0+goS(t,CN.go,CA,1)[0],g10=sm((t-CN.p10)/1.5);
  // nitro : la Carrée creuse l'écart sur ses deux patrouilles
  const nN=t-CN.nitro,nd=sm(nN/1.6)-sm((nN-1.5)/1.2),nk=nN>0?sm(nN/.18)*Math.exp(-nN/1.1):0;
  [[2,cine.pL,sR('R'),GO.R+.3,9],[3,cine.pR,sR('B'),GO.B+.3,9]].forEach(([i,Pk,sT,tA,gap])=>{const m=K[i];const s=cFollow(sT,t,tA,gap);m.visible=t>CN.copIn2&&t<CN.p10;cPlace(m,Pk,Math.max(0,s));m.userData.trailV=t<tA?40:30;});
  [[4,13-5*g10+11*nd,0,8],[5,24-12*g10+14*nd,-2.6,10]].forEach(([i,gap,lat,kq])=>{const m=K[i];m.visible=t>CN.copIn2;cPlace(m,P,Math.max(0,cFollow(sH,t,CN.go+.3,gap,kq)),lat);m.userData.trailV=t<CN.go+.3?40:hv;});
  const on=Math.floor(now/140)%2;
  K.forEach((m,i)=>{const sOn=t>(i===0?CN.siren:i===1||i===6?CN.copIn:CN.copIn2),b=m.userData.bar;if(b){b[0].color.setHex(sOn&&on?0xff2030:0x300508);b[1].color.setHex(sOn&&!on?0x2050ff:0x081030);}});
  {const c0=(t<CN.p9?K[0]:K[4]).position,sOn=t>CN.siren;cine.sirL[0].position.set(c0.x,c0.y+2.2,c0.z-.6);cine.sirL[1].position.set(c0.x,c0.y+2.2,c0.z+.6);cine.sirL[0].intensity=sOn?(on?3.2:.2):0;cine.sirL[1].intensity=sOn?(on?.2:3.2):0;
    cine.sirG[0].position.set(c0.x,c0.y+1.8,c0.z);cine.sirG[1].position.set(c0.x,c0.y+1.8,c0.z);cine.sirG[0].material.opacity=sOn&&on?.9:0;cine.sirG[1].material.opacity=sOn&&!on?.9:0;}
  // feux du carrefour : rouge pour l'avenue, vert au départ
  if(cine.tl){const g=t>CN.go-.15;for(const q of cine.tl){const red=g?!q.red:q.red,c=red?0xff2a2a:0x2aff7a;q.lt.material.color.setHex(c);q.gl.material.color.setHex(c);q.lt.position.y=red?4.6:4.0;q.gl.position.y=q.lt.position.y;}}
  const spin=(m,sp)=>{for(const w of m.userData.wheels||[])w.userData.sp.rotation.y-=sp*dt*.9;};
  for(const m of cine.cars)spin(m,m.userData.trailV||0);
  for(const k of['H','R','B'])if(t>GO[k]&&t<GO[k]+.9)spin(RC[k],40);
  const nit=t>CN.nitro&&t<CN.nitro+1.8;cine.flame.visible=nit;if(nit){const k=1+1.2*Math.exp(-(t-CN.nitro)/.6);cine.flame.scale.set(k*(1+Math.random()*.6),k,k);}
  for(const p of cine.smoke)if(p.life>0){p.life-=dt*.5;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const s=(1.2+(1-p.life)*5)*(p.k||1);p.s.scale.set(s,s,1);p.s.position.set(p.x,p.y,p.z);p.s.material.opacity=Math.max(0,p.life)*.3;if(p.life<=0)p.s.visible=false;}
  for(const p of cine.sparks)if(p.life>0){p.life-=dt;p.vy-=9.8*dt;p.x+=p.vx*dt;p.y=Math.max(.03,p.y+p.vy*dt);p.z+=p.vz*dt;p.s.position.set(p.x,p.y,p.z);p.s.material.opacity=Math.min(1,p.life*4);if(p.life<=0)p.s.visible=false;}
  cine.head.intensity=0;
  {const on=t>CN.p10-.2,u=t-CN.p10,hx=cine.hero.position.x,hy=cine.hero.position.y,hzz=cine.hero.position.z,ox=0,oz=0;
    cine.heli.visible=on;if(on){cine.heli.position.set(hx+ox*.3,hy,hzz+oz*.3-.5);cine.heli.rotation.set(-.32,0,.3);cine.rotor.rotation.y=t*40;
      cine.heliL.position.set(hx+ox-10,hy+32,hzz+oz-11);cine.heliL.target.position.set(hx+ox*.2,hy,hzz);cine.heliL.intensity=5;}else cine.heliL.intensity=0;}
  {const far=pz>340;cine.hero.visible=!far;cine.riv.forEach(m=>m.visible=!far);}
  // --- plan 1 : la route vide s'anime avant leur passage
  {const TP=3.13,TC=3.38,on1=t<CN.p2+.5;cine.paper.visible=cine.can.visible=on1;
    if(t<TP){cine.paper.position.set(AVX-2+3.3*t,.15+.35*t+.9*Math.abs(Math.sin(t*1.9)),240+.4*Math.sin(t*1.3));cine.paper.rotation.set(-Math.PI/2+.5*Math.sin(t*5),.6*Math.sin(t*3.1),t*1.2);}
    else{const u=t-TP;cine.paper.position.set(AVX-2+3.3*TP+2*u,Math.max(.04,.15+.35*TP+.9*Math.abs(Math.sin(TP*1.9))+9*u-4.9*u*u),240-30*u);cine.paper.rotation.set(t*14,t*9,t*6);}
    const a=.018*sm((t-1.3)/1.8);
    if(t<TC){cine.can.position.set(AVX+5+Math.sin(t*93)*a,.08+Math.abs(Math.sin(t*71))*a,228.5);cine.can.rotation.set(Math.PI/2,.4+Math.sin(t*57)*a*6,0);}
    else{const u=t-TC;cine.can.position.set(AVX+5+2*u,Math.max(.08,.08+3.4*u-4.9*u*u),228.5-20*u);cine.can.rotation.set(Math.PI/2+u*22,.4+u*9,0);}
    if(t<CN.p2){cine.steam=(cine.steam||0)+dt*15;while(cine.steam>1){cine.steam--;cPuff(AVX+1.6+(Math.random()-.5)*.5,.1,236+(Math.random()-.5)*.5,(Math.random()-.3)*.5,.9+Math.random()*.5,(Math.random()-.5)*.4,.8);}}
    if(t>3.12&&t<3.7)for(const p of cine.smoke)if(p.life>0&&p.z>215&&p.z<260){p.vz=-24;p.vx+=(Math.random()-.5)*.4;}}
  // --- caméra, plan par plan
  let fov=40,shk=0,heliCam=0;const cam=v.cam,look=ct3;cam.up.set(0,1,0);
  if(t<CN.p2){// plan 1 : la route vide, puis elles déboulent en se frottant et frôlent la caméra
    cam.position.set(AVX+6.4,.6,224);look.set(AVX+.6,1.3,360);fov=34+8*sm((t-3.1)/.4);shk=.035*sm((t-1.5)/1.7);}
  else if(t<CN.p3){// plan 2 : travelling de côté, coups de portière
    const u=(t-CN.p2)/(CN.p3-CN.p2);cam.position.set(AVX+8.6,1.5,pz-7+3*u);look.set(AVX-.5,.7,pz+1.5);fov=44;shk=.02;}
  else if(t<CN.p4){// plan 3 : de dos, en plongée, la Roadster coupe la route à la Carrée
    cam.position.set(AVX+.8,4.8,pz+13);look.set(AVX,.4,pz-7);fov=46;shk=.02;}
  else if(t<CN.p5){// plan 4 : de face, de l'autre côté du carrefour, le n°1 débarque en travers
    const u=(t-CN.p4)/(CN.p5-CN.p4);cam.position.set(AVX+1.5,.9,XZ-9.5+u);look.set(AVX+.8,1.1,ZSTOP);fov=44;}
  else if(t<CN.p6){// plan 5 : les trois pilent en drift, de trois quarts arrière
    const u=(t-CN.p5)/(CN.p6-CN.p5);cam.position.set(AVX+12.5-1.5*u,3.4-.6*u,ZSTOP+9-1.5*u);look.set(AVX-.5,.6,ZSTOP-3);fov=46;}
  else if(t<CN.p7){// plan 6 : face à face, par-dessus la Carrée
    const u=(t-CN.p6)/(CN.p7-CN.p6);cam.position.set(AVX-4.2,1.5,VZ-7.5+1.2*u);look.set(AVX+.8,.9,ZSTOP-1);fov=44-3*u;}
  else if(t<CN.p7b){// plan 7 : le fourgon de renfort débarque par la droite et se met en travers
    cam.position.set(AVX+4,1.3,XZ-.5);look.set(AVX+40,1.4,XZ-3);fov=46;}
  else if(t<CN.p7c){// plan 7b : on s'approche de la patrouille garée au fond, éteinte… et d'un coup elle allume tout
    const u=(t-CN.p7b)/(CN.p7c-CN.p7b);cam.position.set(AVX-3.5-.6*u,1.0-.15*u,-63.5-3*sm(u));look.set(AVX-4.8,.85,-75);fov=34-4*u;shk=t>CN.siren+.25?.03:0;}
  else if(t<CN.p8){// plan 7c : elle fonce sur eux, et c'est le signal : tout le monde part
    cam.position.set(AVX+2.5,1.1,XZ+1);look.set(AVX-4,1.3,XZ-40);fov=46;}
  else if(t<CN.p9){// plan 8 : le n°1 fait patiner et file droit sur nous, les deux patrouilles derrière
    cam.position.set(AVX+5.4,.7,XZ-22);look.set(AVX-.5,1.2,XZ+2);fov=44;shk=t>CN.vega-.3&&t<CN.vega+.6?.03:0;}
  else if(t<CN.p9b){// plan 9 : vu du ciel, la 2e vague arrive, chacun part de son côté
    // vue d'hélico : la caméra flotte, penche un peu et suit la Carrée avec retard ; patin au premier plan, projecteur sur elle
    const u=(t-CN.p9)/(CN.p9b-CN.p9),H=cine.hero.position,fz=ZSTOP-3+(H.z-(ZSTOP-3))*.35*sm(u*1.5),fx=AVX+(H.x-AVX)*.35;
    const sx=Math.sin(t*.9)*1.3+Math.sin(t*2.3)*.25,sz=Math.cos(t*.75)*1.1,rl=Math.sin(t*.6)*.09;
    cam.up.set(Math.sin(rl),0,-Math.cos(rl));cam.position.set(fx+sx-6,46+5*u,fz+sz+9);look.set(fx,0,fz-1);fov=48;heliCam=1;}
  else if(t<CN.p10){// plan 9b : au ras du sol, la Carrée et ses deux patrouilles passent en trombe, la caméra les suit
    cam.position.set(AVX+4.6,.5,-84);const q=hp.x,dz=hz+84;look.set(q-.6,.8+rampY(hz),hz);fov=40-8*Math.exp(-dz*dz/60);shk=.06*Math.exp(-dz*dz/40);}
  else{// plan 10 : la bretelle, travelling de côté qui monte avec elle
    const u=(t-CN.p10)/(CN.end-CN.p10),fw=hz+3;cam.position.set(hp.x+13-2*u,hp.y+2.2+1.5*u,hz+5-3*u-5*nk);look.set(AVX,rampY(fw)+.8,fw-2*nk);fov=36+12*nk;}
  if(Math.abs(cam.fov-fov)>.01){cam.fov=fov;cam.updateProjectionMatrix();}
  for(const h of RHIT)if(t>h[0]&&t<h[0]+.3)shk=.09;
  if(t>CN.nitro&&t<CN.nitro+1.4)shk=.04+.14*nk;
  cam.position.x+=(Math.random()-.5)*shk;cam.position.y+=(Math.random()-.5)*shk;
  cam.lookAt(look);
  {const on=heliCam===1;cine.skid.visible=on;cine.spot.visible=on;cine.beam.visible=on;
   {const hud=typeof document!=='undefined'&&document.getElementById('heliHud');if(hud){hud.style.display=on?'block':'none';if(on){const f=Math.floor(t*24),tc=$tc(t);hud.querySelector('.tc').textContent=tc;hud.querySelector('.rec').style.opacity=Math.floor(t*2)%2?'.25':'1';}}}if(on){cam.updateMatrixWorld();cine.skid.position.set(.4,-.36,-1);cine.skid.position.applyMatrix4(cam.matrixWorld);cine.skid.quaternion.copy(cam.quaternion);cine.skid.rotateZ(.12);cine.skid.rotateX(.25);cine.skid.scale.setScalar(.55);
    const H0=cine.hero.position,H={x:H0.x+Math.sin(t*1.3)*2.4+Math.sin(t*3.1)*.6,z:H0.z+Math.cos(t*1.05)*2.8-2.2};cine.spot.position.set(H.x,.06,H.z);// le faisceau cherche la voiture, il ne la colle pas
cine.spot.material.opacity=.8+.08*Math.sin(t*7);
    const ap=cine._ap||(cine._ap=new T.Vector3());ap.set(H.x+12,30,H.z-9);cine.beam.position.copy(ap);cine.beam.lookAt(H.x,0,H.z);cine.beam.scale.set(1,1,ap.distanceTo(cine.spot.position));
    cine.heliL.position.copy(cam.position);cine.heliL.target.position.set(H.x,0,H.z);cine.heliL.intensity=4;}}
  cine.sky.position.set(cam.position.x,-90,cam.position.z);
  cine.rain.position.set(cam.position.x,cam.position.y-8,cam.position.z);stepRain(cine.rain,dt);
  {const cx=look.x*.6+cam.position.x*.4,cz=look.z*.6+cam.position.z*.4,nr=cine.lamps.map(l=>({l,d:Math.hypot(l.x-cx,l.z-cz)})).sort((a,b)=>a.d-b.d);cine.lights.forEach((p,i)=>{const n=nr[i];if(n){p.position.copy(n.l);p.visible=true;}else p.visible=false;p.intensity=i===0&&t<3.3&&Math.sin(t*37)+Math.sin(t*23.3)<-.7?.1:1.7;});}
  v.render();};
onGLB=()=>{if(show.car&&show.lastCar)show.setCar(...show.lastCar);if(show.lastLine)show.lineup(...show.lastLine);};
loadGLB();
// sens des virages tel que la 3D les dessine (+1 : la voie la plus haute est à la corde), pour les règles
race.bendJS=bendJS;
race.dirs=(Tk,NL)=>{const RW=NL*LW,X0=-40,X1=(Tk.len+1)*CW+70,d={};if(!window.HRTrace)return d;const tr=window.HRTrace.build(Tk,{RW,X0:X0-20,X1:X1+20,CW});for(const q of tr.turns)d[q.cell]=Math.sign(q.A)||1;return d;};
// réglage du rendu des décors Blender (tests) : à appeler avant la course
const decLook=(fix,lit)=>{DECFIX=fix;DECLIT=lit;for(const k of Object.keys(DECM))if(DECM[k].map){const t=DECM[k].map;t.encoding=fix?T.LinearEncoding:T.sRGBEncoding;t.needsUpdate=true;delete DECM[k];}};
window.G3={glbReady:ks=>ks.every(k=>!GLB[k]||GLB[k].scene),useZones,decState:()=>Object.keys(DEC).filter(k=>DEC[k].scene),rc:rigidClear,ok:true,race,drive,show,cine,makeCar,decLook,bend:(x,z)=>{const r=bendJS(x,0,z,new T.Vector3());return [r.x,r.h||0,r.z,r.th];},CW};
})();
