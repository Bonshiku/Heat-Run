/* Heat Run — tracé des courses (vue de dessus et relief).
   Les règles ne changent pas : seules les cases « virage » et leur MAX comptent.
   Ce module ne fait que dessiner la route à partir de ces cases :
   - la forme suit le MAX : 4 = grande courbe (~30°), 3 = vrai virage (60-90°), 2 = épingle (150-180°) ;
   - enchaînements : chicanes (S serré) dans le Port et les rues ;
   - caractère par lieu : angles droits (port, rues), longues courbes (métro, barrage), lacets (col), corniche qui ondule ;
   - relief dans les Hauteurs (montées des lacets, ondulations de la corniche, bosse des ponts).
   La route ne revient plus vers l'axe ; on évite seulement qu'elle se recoupe.
   Expose window.HRTrace.build(Tk, opt) -> { th(x), h(x), turns, arcs } (x = distance le long de la route, 4 par case). */
(function(root){
'use strict';
let CW=4;const D=Math.PI/180;
function rng(seed){let s=(seed>>>0)||1;return()=>(s=(s*16807)%2147483647)/2147483647;}
// style de virage par type de zone
const STYLE={docks:'sec',indus:'sec',cargo:'sec',pont:'large',ville:'rue',boulevard:'rue',tunnel:'large',metro:'large',
  express:'large',corniche:'cote',montagne:'lacet',barrage:'large'};
function shapeFor(lim,style,r,RW){const half=(RW||8.1)/2;
  // renvoie {A: angle (radians, sans signe), R: rayon, kind}
  if(lim>=4){const a=(25+r()*10)*D;return{A:a,R:style==='sec'||style==='rue'?18:style==='lacet'?20:32,kind:'courbe'};}
  if(lim===3){
    if((style==='sec'||style==='rue')&&r()<.3)return{A:70*D,R:6,kind:'chicane'};
    const a=style==='rue'||style==='sec'?90*D:(60+r()*30)*D;return{A:a,R:Math.max(style==='sec'||style==='rue'?8:style==='lacet'?9:12,half+7),kind:'virage'};}
  const a=(150+r()*30)*D;return{A:a,R:half+(style==='lacet'?7:8),kind:'epingle'};}
function build(Tk,opt){opt=opt||{};CW=opt.CW||4;
  const r=rng((Tk.len*7919+(Tk.seed||0)*131+Tk.t.indexOf('virage')*17)|0);
  const RW=opt.RW||8.1,Z=Tk.zones&&Tk.zones.length?Tk.zones:[{a:0,b:Tk.len,k:'ville'}];
  const zoneAt=i=>{for(const z of Z)if(i>=z.a&&i<=z.b)return z;return Z[Z.length-1];};
  const X0=opt.X0!=null?opt.X0:-40,X1=opt.X1!=null?opt.X1:(Tk.len+1)*CW+70;
  // grandes courbes « de décor » sans MAX : métro (longue courbe de station), barrage (barrage-voûte)
  const arcs=[];for(const z of Z){if(z.k==='metro'||z.k==='barrage'){const L=(z.b-z.a+1)*CW;arcs.push({x0:z.a*CW+6,x1:(z.b+1)*CW-6,A:(r()<.5?-1:1)*(z.k==='barrage'?55:38)*D});}}
  const turns=[];
  const ss=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
  const thAt=(x,list)=>{let a=0;for(const q of list){if(q.kind==='chicane'){const s=q.span/2;a+=q.A*ss((x-(q.xc-q.span/2))/s)-q.A*ss((x-q.xc)/s);}else a+=q.A*ss((x-(q.xc-q.span/2))/q.span);}
    for(const c of arcs)a+=c.A*ss((x-c.x0)/(c.x1-c.x0));return a;};
  // tracé échantillonné (pour tester les croisements)
  const trace=(list,xEnd)=>{const P=[];let px=0,pz=0;for(let x=X0;x<=xEnd;x+=2){const a=thAt(x+1,list);P.push([px,pz,x]);px+=Math.cos(a)*2;pz+=Math.sin(a)*2;}return P;};
  const clear=RW+16;
  const ok=(list,xEnd)=>{const P=trace(list,xEnd);const n=P.length;for(let i=n-1;i>=Math.max(0,n-40);i--)for(let j=0;j<i-30;j++){const dx=P[i][0]-P[j][0],dz=P[i][1]-P[j][1];if(dx*dx+dz*dz<clear*clear)return false;}return true;};
  const V=[];for(let i=0;i<=Tk.len;i++)if(Tk.t[i]==='virage')V.push(i);
  let lastLacet=1,lastPin=0;
  V.forEach((i,k)=>{const z=zoneAt(i),st=STYLE[z.k]||'large',sh=shapeFor(Tk.lim[i],st,r,RW);
    const xc=i*CW+CW/2,gp=k?(i-V[k-1])*CW:99,gn=k<V.length-1?(V[k+1]-i)*CW:99;
    let span=Math.max(10,sh.A*sh.R);const room=Math.max(10,Math.min(gp,gn)*1.6-4);
    if(span>room){sh.A=Math.max(sh.A*.5,room/sh.R);span=Math.max(10,sh.A*sh.R);}   // pas assez de place : virage moins fermé plutôt que plus serré
    // sens : lacets alternés dans la montagne, sinon au hasard ; on garde le sens qui ne recoupe pas la route
    let s=st==='lacet'&&sh.kind==='epingle'?-lastLacet:sh.kind==='epingle'&&lastPin?-lastPin:(r()<.5?-1:1);
    const xEnd=Math.min(X1,xc+span/2+40);let q=null;
    for(const tryA of[1,.75,.5,.3]){for(const sg of[s,-s]){const c={xc,A:sg*sh.A*tryA,span,kind:sh.kind,lim:Tk.lim[i],cell:i};if(ok(turns.concat([c]),xEnd)){q=c;break;}}if(q)break;}
    if(!q)q={xc,A:s*sh.A*.2,span,kind:sh.kind,lim:Tk.lim[i],cell:i};
    if(st==='lacet'&&sh.kind==='epingle')lastLacet=Math.sign(q.A);if(sh.kind==='epingle')lastPin=Math.sign(q.A);
    turns.push(q);});
  // relief (Hauteurs) : les lacets montent, la corniche ondule ; les ponts font une bosse partout
  const hz=[];for(const z of Z)hz.push({x0:z.a*CW,x1:(z.b+1)*CW,k:z.k});
  const hills=Tk.world==='hauteurs';const ph=r()*6;
  const grade=x=>{let z=hz[hz.length-1];for(const q of hz)if(x>=q.x0&&x<q.x1){z=q;break;}if(!hills)return 0;
    if(z.k==='montagne')return .1;if(z.k==='corniche')return .07*Math.sin(x/22+ph);if(z.k==='express')return .02*Math.sin(x/40+ph);return 0;};
  const HS=1,H=[];{let h=0;for(let x=X0;x<=X1+HS;x+=HS){H.push(h);h+=grade(x)*HS;}}
  const bump=x=>{let b=0;for(const q of hz)if(q.k==='pont'&&x>q.x0&&x<q.x1)b+=3*Math.sin(Math.PI*(x-q.x0)/(q.x1-q.x0));return b;};
  const h=x=>{const f=(Math.min(X1,Math.max(X0,x))-X0)/HS,i=Math.floor(f),t=f-i;const a=H[i]||0,b=H[i+1]!=null?H[i+1]:a;return a+(b-a)*t+bump(x);};
  const h0=h(0);
  return{th:x=>thAt(x,turns),h:x=>h(x)-h0,turns,arcs,X0,X1};}
root.HRTrace={build,STYLE,CW};
if(typeof module!=='undefined')module.exports=root.HRTrace;
})(typeof window!=='undefined'?window:globalThis);
