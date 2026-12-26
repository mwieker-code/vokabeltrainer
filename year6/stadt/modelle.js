/* =========================================================================
   TOWN RACE – Modelle: Autos, Baeume und Figuren
   Weiche, durchgehende Flaechen statt zusammengesteckter Grundkoerper.
   Liefert nur Geometrien; Materialien, Aufstellung und Bewegung stehen in
   render.js. Masse in Metern, y = oben, Autos fahren nach -z.
   window.StadtModelle = {TYPEN, auto(typ,fein), baum(art,nr,fein), blattBild(),
                          figur(stil,o,j,opt), Netz}
   ========================================================================= */
import * as THREE from '../schule/vendor/three.module.min.js';

const _v=new THREE.Vector3(),_a=new THREE.Vector3(),_b=new THREE.Vector3(),_c=new THREE.Color(),_nm=new THREE.Matrix3();
const _q=new THREE.Quaternion(),_e=new THREE.Euler();
const klemm=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const weich=(a,b,x)=>{const t=klemm((x-a)/(b-a));return t*t*(3-2*t);};
const misch=(a,b,t)=>a+(b-a)*t;
function mat(x,y,z,sx,sy,sz,rx,ry,rz){_e.set(rx||0,ry||0,rz||0);_q.setFromEuler(_e);return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),_q.clone(),new THREE.Vector3(sx,sy,sz));}
const zufall=seed=>{let n=Math.floor(seed)%2147483647||1;return ()=>(n=n*16807%2147483647)/2147483647;};
/* Stuetzstellen weich verbinden: tab = [[x,y],...] aufsteigend in x */
function kurve(tab,x){if(x<=tab[0][0])return tab[0][1];for(let i=1;i<tab.length;i++)if(x<=tab[i][0])return misch(tab[i-1][1],tab[i][1],weich(tab[i-1][0],tab[i][0],x));return tab[tab.length-1][1];}
const farbton=(a,b,t)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString();

/* ---------- Netz: sammelt Flaechen mit Farbe je Ecke, wahlweise mit Knochen ---------- */
class Netz{
 constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.i=[];this.si=[];this.sw=[];}
 ecke(x,y,z,nx,ny,nz,u,v,g){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.c.push(_c.r,_c.g,_c.b);this.u.push(u,v);
  if(g){const t=g[2]||0;this.si.push(g[0],g[1]??g[0],0,0);this.sw.push(1-t,t,0,0);}else{this.si.push(0,0,0,0);this.sw.push(1,0,0,0);}
  return this.p.length/3-1;}
 /* Flaeche aus fn(u,v) mit weichen Normalen. o: farbe (Text oder fn), wahl(u,v) = Kachel zeichnen?,
    rund = u schliesst sich, dreh = Vorderseite umdrehen, us/vs = eigene Stuetzstellen, knochen fn(p,u,v) */
 flaeche(fn,nu,nv,o={}){
  const us=o.us||Array.from({length:nu+1},(_,i)=>i/nu),vs=o.vs||Array.from({length:nv+1},(_,i)=>i/nv);nu=us.length-1;nv=vs.length-1;
  const P=us.map(u=>vs.map(v=>fn(u,v))),ids=[];
  const s=o.dreh?-1:1;
  for(let i=0;i<=nu;i++){ids.push([]);for(let j=0;j<=nv;j++){
   const a=o.rund&&(i===0||i===nu)?P[nu-1][j]:P[Math.max(0,i-1)][j],b=o.rund&&(i===0||i===nu)?P[1][j]:P[Math.min(nu,i+1)][j];
   const c=P[i][Math.max(0,j-1)],d=P[i][Math.min(nv,j+1)];
   _a.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);_b.set(d[0]-c[0],d[1]-c[1],d[2]-c[2]);_v.crossVectors(_a,_b);
   if(_v.lengthSq()<1e-14){/* Pol: Nachbarreihe nehmen */
    const jj=j===0?1:nv-1,e=o.rund&&(i===0||i===nu)?P[nu-1][jj]:P[Math.max(0,i-1)][jj],f=o.rund&&(i===0||i===nu)?P[1][jj]:P[Math.min(nu,i+1)][jj];_a.set(f[0]-e[0],f[1]-e[1],f[2]-e[2]);_v.crossVectors(_a,_b);}
   _v.normalize().multiplyScalar(s);
   const p=P[i][j];_c.set(typeof o.farbe==='function'?o.farbe(us[i],vs[j],p):o.farbe||'#ffffff');
   ids[i].push(this.ecke(p[0],p[1],p[2],_v.x,_v.y,_v.z,us[i],vs[j],o.knochen&&o.knochen(p,us[i],vs[j])));}}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   if(o.wahl&&!o.wahl((us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2))continue;
   const a=ids[i][j],b=ids[i+1][j],c=ids[i+1][j+1],d=ids[i][j+1];
   if(o.dreh)this.i.push(a,c,b,a,d,c);else this.i.push(a,b,c,a,c,d);}
  return this;}
 add(geo,m,farbe,g){
  const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv,b=this.p.length/3;_nm.getNormalMatrix(m);_c.set(farbe);
  for(let i=0;i<P.count;i++){_a.fromBufferAttribute(P,i).applyMatrix4(m);_b.fromBufferAttribute(N,i).applyMatrix3(_nm).normalize();this.ecke(_a.x,_a.y,_a.z,_b.x,_b.y,_b.z,U?U.getX(i):0,U?U.getY(i):0,g);}
  if(geo.index)for(let i=0;i<geo.index.count;i++)this.i.push(b+geo.index.getX(i));else for(let i=0;i<P.count;i++)this.i.push(b+i);
  return this;}
 geometrie(haut){
  const g=new THREE.BufferGeometry(),f=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));
  f('position',this.p,3);f('normal',this.n,3);f('color',this.c,3);f('uv',this.u,2);g.setIndex(this.i);
  if(haut){g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.si,4));f('skinWeight',this.sw,4);}
  g.computeBoundingSphere();return g;}
}
const KASTEN=new THREE.BoxGeometry(1,1,1),kugeln={},zylinder={};
const kugel=n=>kugeln[n]||(kugeln[n]=new THREE.SphereGeometry(1,n,Math.max(5,Math.round(n*.7))));
const zyl=n=>zylinder[n]||(zylinder[n]=new THREE.CylinderGeometry(1,1,1,n,1));

/* =====================================================================
   AUTOS
   Grundriss: Superellipse (runde Ecken). hl/hw halbe Laenge/Breite.
   ab/df/dh/hb: z von Scheibenfuss, Dachanfang, Dachende, Heckscheibenfuss.
   ===================================================================== */
const TYPEN={
 kompakt:{hl:1.98,hw:.88,sill:.23,nase:.7,haube:.9,gurt:.95,heck:.93,dach:1.47,ab:-1.0,df:-.3,dh:1.12,hb:1.76,rad:.325,vr:-1.26,hr:1.24},
 limousine:{hl:2.18,hw:.89,sill:.22,nase:.68,haube:.87,gurt:.92,heck:.94,dach:1.42,ab:-.92,df:-.2,dh:.86,hb:1.62,rad:.335,vr:-1.36,hr:1.3},
 kombi:{hl:2.16,hw:.89,sill:.23,nase:.7,haube:.89,gurt:.94,heck:.94,dach:1.48,ab:-.98,df:-.26,dh:1.62,hb:2.02,rad:.335,vr:-1.34,hr:1.32,reling:true},
 gelaende:{hl:2.12,hw:.92,sill:.34,nase:.86,haube:1.05,gurt:1.09,heck:1.08,dach:1.68,ab:-.96,df:-.36,dh:1.45,hb:1.95,rad:.375,vr:-1.3,hr:1.28,schutz:true,reling:true},
 taxi:{hl:2.18,hw:.88,sill:.24,nase:.8,haube:.97,gurt:1.0,heck:1.02,dach:1.72,ab:-.9,df:-.42,dh:1.42,hb:1.84,rad:.335,vr:-1.38,hr:1.28,taxi:true},
 transporter:{hl:2.2,hw:.93,sill:.27,nase:.82,haube:1.06,gurt:1.13,heck:1.13,dach:2.02,ab:-1.62,df:-.98,dh:2.02,hb:2.12,rad:.345,vr:-1.44,hr:1.34,laden:true}
};
const EXP=5.2;
function auto(typ,fein=1){
 const T=TYPEN[typ],{hl,hw}=T,lack=new Netz(),teile=new Netz(),glas=new Netz(),licht=new Netz();
 const dunkel='#15181d',gummi='#17181b',chrom='#c3cad0',alu='#aeb6bd';
 const sp=(w,e)=>Math.sign(w)*Math.abs(w)**(2/e);
 const riss=(t,a=hw,b=hl,e=EXP)=>[a*sp(Math.cos(t),e),b*sp(Math.sin(t),e)];
 /* Winkel fuer einen Punkt vorn (x) bzw. rechts (z) */
 const vornX=x=>-Math.acos(klemm(Math.sign(x)*(Math.abs(x)/hw)**(EXP/2),-1,1)),hintenX=x=>-vornX(x);
 const seiteZ=z=>Math.asin(klemm(Math.sign(z)*(Math.abs(z)/hl)**(EXP/2),-1,1));
 /* gleichmaessig ueber den Umfang verteilte Winkel */
 function umfang(n,a,b,e){const m=1600,l=[0];let q=riss(-Math.PI,a,b,e);for(let i=1;i<=m;i++){const p=riss(-Math.PI+i/m*2*Math.PI,a,b,e);l.push(l[i-1]+Math.hypot(p[0]-q[0],p[1]-q[1]));q=p;}
  const r=[];let k=0;for(let i=0;i<=n;i++){const z=i/n*l[m];while(k<m-1&&l[k+1]<z)k++;r.push(-Math.PI+(k+(z-l[k])/(l[k+1]-l[k]||1))/m*2*Math.PI);}return r;}
 const schulter=z=>kurve([[-hl,T.nase],[-hl*.86,misch(T.nase,T.haube,.55)],[T.ab,T.haube],[T.ab+.5,T.gurt],[T.hb-.3,T.gurt],[hl,T.heck-.035]],z);
 const R=T.rad+.075;
 const unten=(x,z)=>{let y=T.sill+.05*weich(hl*.8,hl,Math.abs(z));if(Math.abs(x)>hw*.8)for(const r of [T.vr,T.hr]){const d=Math.abs(z-r);if(d<R)y=Math.max(y,T.rad+Math.sqrt(R*R-d*d));}return y;};
 /* Einzug je Hoehe: unten eingezogen, Sicke, runde Schulter */
 const einzug=v=>kurve([[0,.045],[.16,.012],[.42,0],[.6,.004],[.66,.014],[.86,.02],[.95,.042],[1,.085]],v);
 const karosse=(t,v,ab=0)=>{const [x,z]=riss(t),y0=unten(x,z),y1=schulter(z);let k=einzug(v)*(1-.2*Math.abs(z)/hl);
  /* Radlaeufe leicht ausgestellt */
  let aus=0;if(Math.abs(x)>hw*.8)for(const r of [T.vr,T.hr])aus=Math.max(aus,.022*Math.exp(-(((z-r)/.42)**4))*(1-v));
  const f=1-k/hw+(aus+ab)/hw;const g=1-k/hl+ab/hl;return [x*f,misch(y0,y1,v),z*g];};
 const nu=Math.round(150*fein),us=umfang(nu);
 const vs=[0,.1,.2,.42,.58,.63,.68,.84,.91,.96,1];
 lack.flaeche((t,v)=>karosse(t,v),0,0,{us,vs,rund:true,dreh:true});
 /* Haube, Dachflaeche darunter, Heckdeckel */
 const deck=(t,r)=>{const p=karosse(t,1);const kn=.05*(1-r*r)+.014*Math.exp(-(((Math.abs(p[0]*r)-.42)/.09)**2))*(p[2]<T.ab?1:0);return [p[0]*r,p[1]+kn*weich(0,.25,1-Math.abs(p[2])/hl+.1),p[2]];};
 lack.flaeche(deck,0,0,{us,vs:[1,.97,.9,.78,.62,.46,.3,.15,0].reverse(),rund:true});
 /* ---- Kabine: Schale (t rundum, h Hoehe) ---- */
 const wg=hw*.905,wd=T.laden?hw*.86:hw*.71;
 const kab=(t,h,ab=0)=>{const zf=misch(T.ab,T.df,h),zh=misch(T.hb,T.dh,h),w=misch(wg,wd,h**1.15),l=(zh-zf)/2,[x,z]=riss(t,w,l,T.laden?9:6.5);
  const y0=schulter(misch(T.ab,T.hb,.5))-.03;
  const bog=z<0?-.1*(1-(x/w)**2)*(1-h*.5):.05*(1-(x/w)**2);   // gewoelbte Scheiben
  const f=1+ab/w;return [x*f,misch(y0,T.dach,h)-.028*weich(.86,1,h)*0,(zf+zh)/2+z*(1+ab/l)+bog*Math.min(1,Math.abs(z/l)**6)];};
 const kus=umfang(Math.round(110*fein),wg,(T.hb-T.ab)/2,T.laden?9:6.5),hs=[0,.05,.1,.3,.55,.78,.9,.95,1];
 const feld=(t,h)=>{const [x,z]=riss(t,1,1,T.laden?9:6.5),f=(z+1)/2;if(h<.075||h>.925)return false;
  if(z<-.985)return Math.abs(x)<.9;if(z>.985)return !T.laden&&Math.abs(x)<.86;
  if(Math.abs(x)<.97)return false;
  if(T.laden)return f>.05&&f<.27;
  const m=typ==='kompakt'?.5:typ==='limousine'?.47:.42,r=typ==='kombi'||typ==='gelaende'||typ==='taxi';
  return (f>.06&&f<m-.018)||(f>m+.018&&f<(r?.72:.88))||(r&&f>.75&&f<.94);};
 lack.flaeche((t,h)=>kab(t,h),0,0,{us:kus,vs:hs,rund:true,dreh:true,wahl:(t,h)=>!feld(t,h)});
 glas.flaeche((t,h)=>kab(t,h,-.007),0,0,{us:kus,vs:hs,rund:true,dreh:true,wahl:feld,farbe:(t,h)=>farbton('#141d24','#31434f',h)});
 lack.flaeche((t,r)=>{const p=kab(t,1);const q=(1-r**2.6);return [p[0]*r,p[1]+.055*q,misch((T.df+T.dh)/2,p[2],misch(r,1,.0))];},0,0,{us:kus,vs:[0,.2,.4,.6,.76,.88,.95,1],rund:true});
 /* dunkler Unterboden und Radkaesten */
 teile.add(KASTEN,mat(0,T.sill+.17,0,hw*1.5,.36,hl*1.82),'#0c0d10');
 for(const r of [T.vr,T.hr])teile.add(KASTEN,mat(0,T.rad+.13,r,hw*1.62,.5,R*1.75),'#0a0b0d');
 /* Flicken, die der Karosserie genau folgen */
 const flicken=(ziel,t1,t2,v1,v2,farbe,ab=.006,n=8)=>ziel.flaeche((u,v)=>karosse(misch(t1,t2,u),misch(v1,v2,v),ab),Math.max(3,Math.round(n*fein)),4,{farbe,dreh:true});
 const spiegeln=f=>{f(1);f(-1);};
 /* Grill, Lufteinlass, Diffusor */
 const gb=T.taxi?.3:T.laden?.5:.46;
 flicken(teile,vornX(-gb),vornX(gb),T.taxi?.45:.55,.86,'#0d0f12',.006,12);
 for(let i=0;i<(T.taxi?9:4);i++){if(T.taxi){const x=(i-4)*.062;flicken(teile,vornX(x-.012),vornX(x+.012),.46,.85,chrom,.013,3);}else{const v=.6+i*.065;flicken(teile,vornX(-gb*.96),vornX(gb*.96),v,v+.02,i===3?chrom:'#4b535b',.012,12);}}
 flicken(teile,vornX(-hw*.86),vornX(hw*.86),.03,.27,dunkel,.007,14);
 flicken(teile,hintenX(-hw*.86),hintenX(hw*.86),.03,.26,dunkel,.007,14);
 if(T.schutz||T.laden){flicken(teile,seiteZ(T.vr+R+.02),seiteZ(T.hr-R-.02),0,.2,'#24272c',.012,16);
  teile.flaeche((u,v)=>{const p=karosse(misch(seiteZ(T.vr+R+.02),seiteZ(T.hr-R-.02),u),v*.2,.012);return [-p[0],p[1],p[2]];},16,3,{farbe:'#24272c'});}
 /* Leuchten vorn und hinten, um die Ecke gezogen */
 const eck=(ziel,vorn,s,x1,zt,v1,v2,farbe,ab)=>{const a=vorn?vornX(x1):hintenX(x1),b=seiteZ(vorn?-hl*zt:hl*zt);
  ziel.flaeche((u,v)=>{const h=misch(v1+(vorn?.07*(1-u):0),v2-(vorn?0:.05*(1-u)),v),p=karosse(misch(a,b,u),h,ab);return [p[0]*s,p[1],p[2]];},Math.round(12*fein)+3,4,{farbe,dreh:(s>0)});};
 spiegeln(s=>{
  eck(teile,true,s,hw*.55,.9,.6,.9,'#30363d',.007);
  eck(licht,true,s,hw*.6,.915,.655,.86,(u,v)=>u<.55?'#fbfdff':'#dfe8ee',.012);
  eck(licht,true,s,hw*.66,.93,.6,.635,'#ffb347',.012);
  const hoch=T.laden||T.taxi||typ==='kombi';
  eck(teile,false,s,hw*.62,.93,.5,.92,'#3a0d10',.007);
  eck(licht,false,s,hw*.66,.94,.66,.88,(u,v)=>v>.5?'#d3232b':'#a5151d',.012);
  eck(licht,false,s,hw*.66,.94,.54,.62,'#ff9a5a',.012);
  if(hoch){const h=T.laden?.16:.2;teile.flaeche((u,v)=>{const p=kab(misch(Math.PI/2-.42,Math.PI/2-.2,u)*1,misch(h,h+.22,v),.008);return [p[0]*s,p[1],p[2]];},3,3,{farbe:'#c1202a',dreh:s>0});}
  /* Aussenspiegel */
  const zs=misch(T.ab,T.df,.3)+.1,ys=T.gurt+.1;
  teile.add(KASTEN,mat(s*(wg+.03),ys-.03,zs,.12,.03,.05,0,0,s*.25),dunkel);
  lack.add(kugel(14),mat(s*(wg+.13),ys+.03,zs,.095,.07,.075),'#ffffff');
  teile.add(KASTEN,mat(s*(wg+.13),ys+.03,zs+.062,.13,.085,.02),'#8fa3b0');
  /* Fugen, Griffe */
  const seite=(z,v,ab)=>{const p=karosse(seiteZ(z),v,ab);return [p[0]*s,p[1],p[2]];};
  const fuge=z=>teile.flaeche((u,v)=>seite(z+(u-.5)*.013,misch(.13,.985,v),.0025),1,10,{farbe:'#101216',dreh:s>0});
  const tuer=T.laden?[T.ab+.12,T.ab+1.12]:[T.ab+.16,misch(T.ab,T.hb,typ==='kompakt'?.55:.45),Math.min(T.hr-.28,misch(T.ab,T.hb,.82))];tuer.forEach(fuge);
  if(T.laden)fuge(.55);
  for(let i=1;i<tuer.length;i++){const p=seite(tuer[i]-.16,.8,.012);teile.add(kugel(10),mat(p[0],p[1],p[2],.014,.016,.085),T.laden?dunkel:chrom);}
  /* Zierleiste unter den Scheiben */
  if(!T.laden)teile.flaeche((u,v)=>{const z=misch(-.93,.95,u),t=Math.asin(klemm(Math.sign(z)*Math.abs(z)**(6.5/2),-1,1)),p=kab(t,.045+v*.03,.004);return [p[0]*s,p[1],p[2]];},Math.round(22*fein),1,{farbe:T.taxi?dunkel:chrom,dreh:s>0});
  if(T.reling)teile.add(KASTEN,mat(s*wd*.9,T.dach+.075,(T.df+T.dh)/2,.03,.03,(T.dh-T.df)*.86),alu);
  /* Haubenfuge */
  teile.flaeche((u,v)=>{const z=misch(-hl*.86,T.ab-.05,u),t=seiteZ(z),p=deck(t,.9+v*.008);return [p[0]*s,p[1]+.003,p[2]];},14,1,{farbe:'#101216',dreh:s<0});
  /* Raeder */
  for(const z of [T.vr,T.hr]){const r=T.rad,b=.105,x=hw-.115,n=Math.round(34*fein);
   const drehk=(prof,farbe)=>teile.flaeche((u,v)=>{const a=u*2*Math.PI,k=v*(prof.length-1),i=Math.min(prof.length-2,Math.floor(k)),q=k-i,w=misch(prof[i][0],prof[i+1][0],q),rr=misch(prof[i][1],prof[i+1][1],q);return [s*(x+w),r+rr*Math.cos(a),z+rr*Math.sin(a)];},n,prof.length-1,{farbe,rund:true,dreh:s>0});
   drehk([[-b,r*.6],[-b,r*.9],[-b*.8,r*.985],[-b*.3,r],[b*.3,r],[b*.8,r*.985],[b,r*.9],[b*1.03,r*.78],[b*.8,r*.69]],gummi);
   drehk([[b*.8,r*.69],[b*.72,r*.655],[b*.1,r*.63]],alu);
   drehk([[b*.12,r*.63],[b*.1,.02]],'#23272c');
   for(let i=0;i<5;i++)for(const q of [-1,1]){const a=i/5*2*Math.PI+q*.13;teile.add(KASTEN,mat(s*(x+b*.62),r+Math.cos(a)*r*.36,z+Math.sin(a)*r*.36,.03,r*.62,.034,a+q*.12,0,0),alu);}
   teile.add(zyl(14),mat(s*(x+b*.68),r,z,.052,.035,.052,0,0,Math.PI/2),'#d7dce0');}
 });
 /* Kennzeichen (britisch: vorn weiss, hinten gelb) mit angedeuteter Schrift */
 for(const s of [-1,1]){const p=karosse(s<0?vornX(0):hintenX(0),s<0?.36:.44),z=p[2]+s*.012;
  teile.add(KASTEN,mat(0,p[1],z,.5,.112,.014),s<0?'#f3f3ee':'#f5c32c');
  for(let i=0;i<7;i++){const x=(i-3)*.06+(i>3?.018:-.012);teile.add(KASTEN,mat(-s*x*-1,p[1],z+s*.008,.034,.066,.003),'#16181c');teile.add(KASTEN,mat(-s*x*-1,p[1]+(i%2?.013:-.012),z+s*.0098,.014,.018,.003),s<0?'#f3f3ee':'#f5c32c');}}
 teile.add(zyl(10),mat(hw*.5,T.sill+.02,hl-.02,.032,.12,.032,Math.PI/2),'#8d949a');
 /* Scheibenwischer */
 for(const x of [-.36,.12])teile.add(KASTEN,mat(x+.16,T.gurt+.035,T.ab+.0,.44,.014,.016,0,-.12,.09),dunkel);
 if(T.taxi){licht.add(KASTEN,mat(0,T.dach+.12,T.df+.12,.5,.14,.12),'#ffb02e');teile.add(KASTEN,mat(0,T.dach+.05,T.df+.12,.56,.05,.16),dunkel);}
 return {lack:lack.geometrie(),teile:teile.geometrie(),glas:glas.geometrie(),licht:licht.geometrie()};
}

/* =====================================================================
   BAEUME: Stamm mit Verzweigung, Blattbueschel an den Zweigenden.
   Normalen der Blaetter zeigen aus der Krone heraus, so wirkt sie rund.
   ===================================================================== */
const ARTEN={
 linde:{hoehe:2.5,rad:.17,aeste:6,laenge:1.75,steil:.82,krone:[1.9,1.85,1.9],mitte:4.35,rinde:'#5d4636',blatt:.86},
 ahorn:{hoehe:2.25,rad:.19,aeste:7,laenge:1.95,steil:.62,krone:[2.15,1.6,2.15],mitte:4.1,rinde:'#665244',blatt:.94},
 birke:{hoehe:3.1,rad:.115,aeste:8,laenge:1.35,steil:.95,krone:[1.4,2.1,1.4],mitte:4.55,rinde:'#dcd8cf',blatt:.66},
 saeule:{hoehe:1.2,rad:.14,aeste:9,laenge:1.5,steil:1.6,krone:[.95,2.6,.95],mitte:3.75,rinde:'#574436',blatt:.66}
};
function baum(art,nr,fein=1){
 const A=ARTEN[art],r=zufall(9176+nr*3571+art.length*811),holz=new Netz(),laub=new Netz(),enden=[];
 const seiten=fein>.6?8:5;
 function ast(p,d,len,rad,tiefe){
  const n=tiefe===0?6:4,pfad=[p.clone()],dir=d.clone(),q=p.clone();
  for(let i=0;i<n;i++){dir.x+=(r()-.5)*(tiefe?.34:.12);dir.z+=(r()-.5)*(tiefe?.34:.12);dir.y+=tiefe?.1:0;dir.normalize();q.addScaledVector(dir,len/n);pfad.push(q.clone());}
  const x=new THREE.Vector3(1,0,0).cross(dir);if(x.lengthSq()<.01)x.set(0,0,1);x.normalize();const y=dir.clone().cross(x).normalize();
  holz.flaeche((u,v)=>{const i=Math.min(n,Math.round(v*n)),c=pfad[i],a=u*2*Math.PI;let w=rad*(1-.62*v);if(!tiefe)w*=1+.75*Math.exp(-v*len*3.6)*(1+.22*Math.sin(a*4+nr));
   w*=1+.07*Math.sin(a*3+v*7);return [c.x+(x.x*Math.cos(a)+y.x*Math.sin(a))*w,c.y+(x.y*Math.cos(a)+y.y*Math.sin(a))*w,c.z+(x.z*Math.cos(a)+y.z*Math.sin(a))*w];},Math.max(4,seiten-tiefe*2),n,{rund:true,
   farbe:(u,v,k)=>art==='birke'&&!tiefe&&Math.sin(k[1]*17+u*9)+Math.sin(k[1]*6.1-u*13)>1.05?'#3b3632':farbton(A.rinde,'#201812',.12+.3*(Math.sin(u*31+v*5)*.5+.5))});
  if(tiefe>=2||(tiefe===1&&fein<.4)){enden.push(pfad[n],pfad[n-1],pfad[Math.max(1,n-2)]);return;}
  const k=tiefe===0?A.aeste:3;
  for(let i=0;i<k;i++){const f=tiefe===0?(art==='saeule'?.25+.75*i/k:.62+.38*(i+1)/k):.45+.55*(i+1)/k,j=Math.min(n,Math.max(1,Math.round(f*n))),a=i*2.4+r()*.7+nr,s=A.steil*(tiefe?.75:1)*(.8+r()*.45);
   const nd=new THREE.Vector3(Math.cos(a),s,Math.sin(a)).normalize();if(tiefe)nd.addScaledVector(dir,.7).normalize();
   ast(pfad[j],nd,(tiefe===0?A.laenge:len*.62)*(.8+r()*.4),rad*(tiefe===0?.44:.5),tiefe+1);}
 }
 ast(new THREE.Vector3(0,-.05,0),new THREE.Vector3((r()-.5)*.08,1,(r()-.5)*.08).normalize(),A.hoehe+(art==='saeule'?2.6:1.1),A.rad,0);
 /* Blattbueschel: an Zweigenden und in der aeusseren Kronenhuelle */
 const M=new THREE.Vector3(0,A.mitte,0),[kx,ky,kz]=A.krone,zahl=Math.round(misch(70,400,klemm(fein))),n=new THREE.Vector3(),x=new THREE.Vector3(),y=new THREE.Vector3();
 for(let i=0;i<zahl;i++){
  const p=new THREE.Vector3();
  if(i%5<2&&enden.length){p.copy(enden[Math.floor(r()*enden.length)]).add(_v.set(r()-.5,r()-.5,r()-.5).multiplyScalar(.55));p.sub(M);const q=Math.hypot(p.x/kx,p.y/ky,p.z/kz);if(q>1.04)p.multiplyScalar(1.04/q);p.add(M);}
  else{const h=1-2*(i+.5)/zahl,a=i*2.39996+nr,w=Math.sqrt(1-h*h),d=.72+.3*r();
   /* unregelmaessige Umrisse: Beulen in der Krone */
   const beule=1+.13*Math.sin(a*2+nr*2.1)*Math.sin(h*5+nr)+.09*Math.sin(a*5+h*7);p.set(Math.cos(a)*w*kx*d*beule,h*ky*d*beule*(h<0?.8:1),Math.sin(a)*w*kz*d*beule).add(M);}
  const q=n.set((p.x)/kx,(p.y-A.mitte)/ky,(p.z)/kz).length();n.set(p.x/kx/kx,(p.y-A.mitte)/ky/ky+.13,p.z/kz/kz).normalize();
  /* Karte steht ungefaehr quer zur Kronennormalen, etwas verdreht */
  const k=n.clone().add(_v.set(r()-.5,r()-.5,r()-.5).multiplyScalar(1.25)).normalize();
  x.set(0,1,0).cross(k);if(x.lengthSq()<.01)x.set(1,0,0);x.normalize();y.crossVectors(k,x);const dreh=r()*6.283,co=Math.cos(dreh),si=Math.sin(dreh);
  const g=A.blatt*(.78+r()*.5)*(fein<.4?1.75:fein<.8?1.2:1)/2,feld=Math.floor(r()*4),u0=(feld%2)*.5,v0=Math.floor(feld/2)*.5;
  const hell=klemm(.46+.42*weich(.35,1,q)+.24*(p.y-A.mitte)/ky+.12*(r()-.5),.22,1);_c.setScalar(hell);
  const e=[];for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const X=(a*co-b*si)*g,Y=(a*si+b*co)*g;
   e.push(laub.ecke(p.x+x.x*X+y.x*Y,p.y+x.y*X+y.y*Y,p.z+x.z*X+y.z*Y,misch(n.x,x.x*a,.12),misch(n.y,x.y*a,.12),misch(n.z,x.z*a,.12),u0+(a+1)*.25,v0+(b+1)*.25));}
  laub.i.push(e[0],e[1],e[2],e[0],e[2],e[3]);
 }
 return {holz:holz.geometrie(),laub:laub.geometrie()};
}
/* vier Blattbueschel auf einer Leinwand; hell gezeichnet, die Farbe kommt je Baum */
function blattBild(px=1024){
 const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d'),r=zufall(4711);
 /* transparente Pixel in Blattfarbe, sonst dunkle Raender in der Ferne */
 g.fillStyle='rgba(150,165,120,0.004)';g.fillRect(0,0,px,px);
 for(let f=0;f<4;f++){g.save();g.translate((f%2+.5)*px/2,(Math.floor(f/2)+.5)*px/2);g.scale(px/1024,px/1024);
  g.beginPath();g.rect(-250,-250,500,500);g.clip();
  const zweige=7;for(let z=0;z<zweige;z++){const a=z/zweige*6.283+r()*.6,l=120+r()*95;
   g.strokeStyle='#6d5a41';g.lineWidth=5;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(Math.cos(a+.3)*l*.5,Math.sin(a+.3)*l*.5,Math.cos(a)*l,Math.sin(a)*l);g.stroke();
   for(let i=0;i<11;i++){const t=.22+.78*i/10,w=a+.3*(1-t),bx=Math.cos(w)*l*t,by=Math.sin(w)*l*t,s=i%2?1:-1,b=a+s*(.75+r()*.5)*(i===10?0:1);
    const len=52+r()*26,br=len*(.33+r()*.09),h=.66+r()*.34;
    g.save();g.translate(bx,by);g.rotate(b);const v=g.createLinearGradient(0,-br,0,br);const k=q=>'rgb('+[236,240,205].map(m=>Math.round(m*h*q)).join(',')+')';
    v.addColorStop(0,k(1));v.addColorStop(.48,k(.86));v.addColorStop(.52,k(.7));v.addColorStop(1,k(.82));g.fillStyle=v;
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(len*.2,-br*1.25,len*.72,-br,len,0);g.bezierCurveTo(len*.72,br,len*.2,br*1.25,0,0);g.fill();
    g.strokeStyle='rgba(255,255,225,.55)';g.lineWidth=1.8;g.beginPath();g.moveTo(0,0);g.lineTo(len*.94,0);g.stroke();
    g.lineWidth=.9;g.strokeStyle='rgba(70,80,40,.35)';for(let m=1;m<5;m++){g.beginPath();g.moveTo(len*m/5.5,0);g.lineTo(len*(m/5.5+.14),-br*.62);g.moveTo(len*m/5.5,0);g.lineTo(len*(m/5.5+.14),br*.62);g.stroke();}
    g.restore();}}
  g.restore();}
 return c;
}

/* =====================================================================
   FIGUREN: ein durchgehender Koerper mit Knochen. j = Nummern der Gelenke
   {pelvis,body,head,eyes,limbs:[{s,hip,knee,foot,shoulder,elbow,hand}]}.
   Ruhehaltung: stehend, Arme haengen, Blick nach +z.
   ===================================================================== */
function figur(stil,o,j,opt={}){
 const N=new Netz(),fein=opt.fein??1,seg=Math.round(misch(8,18,fein)),K=Math.round(misch(8,16,fein));
 const haut=o.haut,haar=o.haar,oben=o.jacke||o.hemd,rand=farbton(oben,'#101427',.42),tief=farbton(haut,'#5a1f14',.4),lippe=farbton(tief,'#9c3b42',.5),creme='#fff4e4',tinte='#231c22';
 const frau=[0,2,5,6].includes(stil),rock=!opt.sitzt&&(stil===0||stil===5),schmal=frau?.93:1;
 const kug=(k,f,...a)=>N.add(kugel(K),mat(...a),f,[k,k,0]),kas=(k,f,...a)=>N.add(KASTEN,mat(...a),f,[k,k,0]);
 /* Schlauch aus waagerechten Ringen: [y, x, z, rx, rz, Knochen a, b, Anteil b] */
 function schlauch(ringe,farbe,form,unter=2,knochen=null){
  const m=(ringe.length-1)*(fein>.5?unter:1),hol=v=>{const k=v*(ringe.length-1),i=Math.min(ringe.length-2,Math.floor(k+1e-6)),t=k-i,A=ringe[Math.max(0,i-1)],B=ringe[i],C=ringe[i+1],D=ringe[Math.min(ringe.length-1,i+2)];
   const cr=q=>{const a=A[q],b=B[q],c=C[q],d=D[q];return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));};
   const g=B[5]===C[5]&&B[6]===C[6]?[B[5],B[6],misch(B[7],C[7],t)]:t<.5?[B[5],B[6],B[7]]:[C[5],C[6],C[7]];
   return {r:[0,1,2,3,4].map(cr),g};};
  N.flaeche((u,v)=>{const {r}=hol(v),a=u*2*Math.PI;let x=Math.cos(a)*r[3],z=Math.sin(a)*r[4];if(form){const f=form(a,r[0],v);x*=f;z*=f;}return [r[1]+x,r[0],r[2]+z];},seg,m,{rund:true,farbe,dreh:ringe[0][0]>ringe[ringe.length-1][0]?false:true,knochen:knochen||((p,u,v)=>hol(v).g)});
 }
 const {pelvis:P,body:B,head:H,eyes:E}=j;
 /* ---- Beine und Schuhe ---- */
 for(const l of j.limbs){const s=l.s,x=s*.098,ho=rock?farbton(haut,'#3a2620',.45):o.hose;
  const falte=(a,y)=>1+(rock?0:.028*Math.sin(y*46+a*2)*weich(.6,.42,y)+.02*Math.sin(a*2+1));
  const w=rock?.82:1;
  schlauch([[.965,s*.07,0,.098,.112,P,l.hip,.35],[.88,x,.0,.1*w+.004,.118*w,P,l.hip,.75],[.78,x,.002,.092*w,.108*w,l.hip,l.hip,0],[.66,x,.006,.08*w,.092*w,l.hip,l.knee,0],[.56,x,.01,.068*w,.076*w,l.hip,l.knee,.2],[.5,x,.012,.066*w,.072*w,l.hip,l.knee,.5],[.44,x,.004,.064*w,.072*w,l.hip,l.knee,.85],[.35,x,-.008,.063*w,.074*w,l.knee,l.knee,0],[.22,x,-.004,.054*w,.06*w,l.knee,l.knee,0],[.105,x,.002,rock?.034:.058,rock?.04:.066,l.knee,l.foot,.3]],ho,falte);
  if(!rock)schlauch([[.1,x,.002,.05,.058,l.knee,l.foot,.3],[.125,x,.002,.045,.05,l.knee,l.foot,.2]],farbton(ho,'#000000',.45),null,1);
  const schuh=stil%2?'#2c3442':frau?'#8a4a3a':'#5a3a2a',sport=o.kind||stil===6||stil===7;
  /* Schuh als Laengsspant: u rundum, v von Ferse bis Spitze */
  const laenge=.265,zv=-.082;const spant=(u,v,dick)=>{const a=u*2*Math.PI,b=kurve([[0,.012],[.08,.03],[.3,.034],[.68,.046],[.9,.034],[1,.006]],v)*(1+dick*.12),h=kurve([[0,.05],[.1,.098],[.34,.092],[.55,.07],[.85,.05],[1,.02]],v);
   const y=Math.sin(a),bo=.022;return [x+s*.006*weich(.4,.9,v)+Math.cos(a)*b,y<0?bo+y*.012:bo+y*(h-bo+.012),zv+v*laenge];};
  N.flaeche((u,v)=>spant(u,v,0),seg,fein>.5?12:7,{rund:true,farbe:sport?(stil===6?'#f1eee8':o.kind?'#e24b3c':'#eceff2'):schuh,knochen:()=>[l.foot,l.foot,0]});
  N.flaeche((u,v)=>{const p=spant(u,v,1),y=Math.sin(u*2*Math.PI);return [p[0],.002+(y>0?.024:0),zv-.004+v*(laenge+.008)];},seg,fein>.5?12:7,{rund:true,farbe:sport?'#ffffff':'#1d1a1c',knochen:()=>[l.foot,l.foot,0]});
  if(fein>.5&&sport)for(let i=0;i<3;i++)kas(l.foot,'#dfe3e8',x,.085-i*.009,.045+i*.027,.044,.006,.008,.35);
 }
 /* ---- Rumpf ---- */
 const huefte=frau?.176:.166,taille=frau?.142:.16,brust=frau?.172:.192,schulter=frau?.20:.216;
 if(!rock)schlauch([[.87,0,0,huefte*.96,.12,P,B,0],[.95,0,0,huefte,.126,P,B,0],[1.03,0,0,huefte*.95,.116,P,B,.3]],o.hose,null);
 else schlauch([[1.05,0,0,taille*1.02,.112,P,B,.4],[.95,0,0,huefte*1.03,.132,P,B,0],[.82,0,.004,huefte*1.14,.15,P,P,0],[.68,0,.008,huefte*1.24,.182,P,P,0],[.585,0,.01,huefte*1.28,.192,P,P,0]],stil===0?o.hose:farbton(oben,'#30121c',.25),(a,y)=>1+.045*Math.sin(a*9)*weich(1,.6,y),3,
  /* der Rock schwingt mit den Oberschenkeln */
  p=>[P,j.limbs[p[0]<0?0:1].hip,p[1]>.96?0:.92*weich(.96,.72,p[1])*(.5+.5*weich(0,.09,Math.abs(p[0])))]);
 const saum=o.jacke?.862:.915;
 schlauch([[saum,0,0,huefte*(o.jacke?1.2:1.1),o.jacke?.166:.143,P,B,0],[.965,0,0,huefte*1.08,.143,P,B,.15],[1.06,0,.002,misch(taille,huefte,.25)*1.03,.122,P,B,.65],[1.16,0,.004,taille*1.12,.121,B,B,0],[1.26,0,.008,brust,frau?.134:.128,B,B,0],[1.34,0,.002,schulter,.122,B,B,0],[1.385,0,-.004,schulter*.96,.104,B,B,0],[1.418,0,-.007,schulter*.74,.088,B,B,0],[1.442,0,-.006,schulter*.47,.076,B,B,0],[1.472,0,-.004,.066,.064,B,B,0]],fein>.45?(u,v)=>farbton(oben,stil===1?'#182544':'#fff4ee',stil===1?((Math.floor(u*29)%4===0||Math.floor(v*19)%3===0)?.27:.02):stil===6&&Math.floor(v*19)%2===0?.078:.04*Math.abs(Math.sin(u*79+v*13))):oben,
  (a,y)=>1+.016*Math.sin(y*38+Math.cos(a)*4)*weich(1.25,1,y)+(frau?.06*Math.exp(-(((y-1.265)/.05)**2))*Math.max(0,Math.sin(a))*Math.abs(Math.cos(a))*2:0));
 /* Hals, Kragen */
 schlauch([[1.41,0,-.004,.062,.06,B,B,0],[1.47,0,.004,.054,.056,B,H,.3],[1.535,0,.01,.054,.06,B,H,.8]],haut,null);
 if(o.jacke){/* offene Jacke mit Revers, darunter das Hemd */
  N.flaeche((u,v)=>{const y=misch(1.0,1.462,v),w=misch(.011,.041,v),x=(u-.5)*2*w;return [x,y,.004+Math.sqrt(1-(x/.2)**2)*kurve([[1.0,.126],[1.1,.123],[1.16,.124],[1.26,.139],[1.34,.127],[1.4,.1],[1.44,.082],[1.465,.068]],y)+.012];},4,8,{farbe:o.hemd,knochen:()=>[B,B,0]});
  for(const s of [-1,1])N.flaeche((u,v)=>{const y=misch(1.12,1.455,v),x0=misch(.02,.05,v),w=.052*Math.sin(Math.PI*klemm(v*.85+.12)),x=s*(x0+u*w);return [x,y,.004+Math.sqrt(1-(x/.2)**2)*kurve([[1.1,.123],[1.16,.124],[1.26,.139],[1.34,.127],[1.4,.1],[1.46,.074]],y)+.019];},3,8,{farbe:rand,dreh:s<0,knochen:()=>[B,B,0]});
  for(let i=0;i<2;i++)kug(B,'#d8b46a',.028,1.09-i*.075,.137,.008,.008,.004);
  for(const s of [-1,1])kas(P,rand,s*.105,.945,.122,.075,.012,.012,0,s*.3,0);
 }else if(stil===2||stil===4){/* Kapuzenpulli mit Tasche */
  N.add(new THREE.TorusGeometry(.082,.03,6,seg),mat(0,1.44,-.035,1,1,.75,Math.PI/2-.45),rand,[B,B,0]);
  N.flaeche((u,v)=>{const x=(u-.5)*misch(.2,.13,v),y=misch(.99,1.09,v);return [x,y,Math.sqrt(1-(x/.18)**2)*.128+.012];},6,2,{farbe:rand,knochen:()=>[P,B,.5]});
  for(const s of [-1,1])kas(B,creme,s*.026,1.34,.137,.006,.1,.006);
 }else{N.add(new THREE.TorusGeometry(.064,.014,6,seg),mat(0,1.452,.002,1.04,1,1,Math.PI/2),rand,[B,B,0]);
 }
 if(stil===5||stil===3){/* Schal */const sf=stil===5?'#de9c40':'#963336';N.add(new THREE.TorusGeometry(.072,.026,7,seg),mat(0,1.462,.004,1,1,1.2,Math.PI/2-.12),sf,[B,H,.15]);
  N.flaeche((u,v)=>[.035+(u-.5)*.07,misch(1.162,1.456,v),.174+.005*Math.sin(v*9)-.06*weich(.68,1,v)],2,6,{farbe:sf,knochen:()=>[B,B,0]});}
 if(stil===2&&!opt.sitzt){/* Rucksack */const rf=stil===6?'#8a5a3c':'#3aa6b9';
  N.flaeche((u,v)=>{const a=u*2*Math.PI,b=(v-.5)*Math.PI,e=q=>Math.sign(q)*Math.abs(q)**.55;return [e(Math.cos(a))*Math.cos(b)**.45*.128,1.2+e(Math.sin(b))*.185,-.185+e(Math.sin(a))*Math.cos(b)**.45*.075];},seg,10,{rund:true,dreh:true,farbe:rf,knochen:()=>[B,B,0]});
  kas(B,farbton(rf,'#000000',.25),0,1.13,-.262,.17,.12,.03);kas(B,'#e8c37a',0,1.185,-.279,.13,.008,.006);
  for(const s of [-1,1])N.flaeche((u,v)=>{const w=v*Math.PI;return [s*(.112+(u-.5)*.034),1.24+.175*Math.cos(w)*(1)-.0,.142*Math.sin(w)*1.0-.03*Math.cos(w)*0+ (v>.5?-.0:0)+.004];},2,10,{farbe:farbton(rf,'#000000',.35),dreh:s>0,knochen:()=>[B,B,0]});}
 /* ---- Arme und Haende ---- */
 const kurz=!o.jacke&&(stil===4||stil===6&&false);
 for(const l of j.limbs){const s=l.s,x=s*.231,f=(a,y)=>1+.03*Math.sin(y*52+a*2)*weich(1.24,1.08,y);
  const ar=[[1.41,s*.168,-.006,.0008,.001,B,l.shoulder,.15],[1.404,s*.159,-.006,.044,.052,B,l.shoulder,.3],[1.383,s*.175,-.005,.058,.068,B,l.shoulder,.5],[1.34,s*.2,-.003,.054,.066,B,l.shoulder,.8],[1.27,s*.214,0,.051,.062,l.shoulder,l.shoulder,0],[1.18,s*.226,0,.048,.057,l.shoulder,l.elbow,0],[1.13,x,0,.048,.057,l.shoulder,l.elbow,.3],[1.08,x,.002,.048,.055,l.shoulder,l.elbow,.75],[1.0,x,.008,.046,.052,l.elbow,l.elbow,0],[.905,x,.016,.041,.045,l.elbow,l.elbow,0]];
  if(kurz){schlauch(ar.slice(0,6).concat([[1.165,x,0,.055,.064,l.shoulder,l.elbow,0]]),oben,f);schlauch([[1.2,x,0,.041,.046,l.shoulder,l.elbow,0],[1.13,x,0,.038,.042,l.shoulder,l.elbow,.3],[1.08,x,.002,.036,.04,l.shoulder,l.elbow,.75],[1.0,x,.008,.036,.039,l.elbow,l.elbow,0],[.87,x,.018,.024,.029,l.elbow,l.hand,.3]],haut,null);}
  else{schlauch(ar,oben,f);schlauch([[.918,x,.016,.043,.047,l.elbow,l.elbow,0],[.893,x,.017,.042,.046,l.elbow,l.elbow,0]],rand,null,1);schlauch([[.91,x,.016,.026,.031,l.elbow,l.hand,0],[.865,x,.018,.023,.028,l.elbow,l.hand,.4]],haut,null);}
  /* Hand: Handflaeche und vier leicht gekruemmte Finger, Daumen */
  schlauch([[.872,x,.018,.022,.028,l.elbow,l.hand,.5],[.845,x,.021,.02,.037,l.hand,l.hand,0],[.812,x,.024,.019,.042,l.hand,l.hand,0],[.782,x,.025,.016,.038,l.hand,l.hand,0]],haut,null);
  if(fein>.5)for(let i=0;i<4;i++){const len=[.058,.068,.063,.048][i],z=.055-i*.0195;schlauch([[.79,x,z,.0098,.0102,l.hand,l.hand,0],[.79-len*.5,x-s*.004,z,.0092,.0096,l.hand,l.hand,0],[.79-len,x-s*.014,z,.0062,.0068,l.hand,l.hand,0],[.785-len,x-s*.016,z,.001,.001,l.hand,l.hand,0]],haut,null,1);}
  else kug(l.hand,haut,x-s*.004,.76,.026,.015,.036,.034);
  N.add(kugel(8),mat(x-s*.012,.815,.066,.011,.034,.013,-.5,0,0),haut,[l.hand,l.hand,0]);
  if(!opt.sitzt&&o.tasche&&s===1){const tf=o.tasche;
   N.flaeche((u,v)=>{const a=u*2*Math.PI,e=q=>Math.sign(q)*Math.abs(q)**.4,w=1-.13*v;return [x+e(Math.cos(a))*.062*w*(1+.18*Math.sin(Math.PI*v)),misch(.36,.62,v),.026+e(Math.sin(a))*.158*w];},seg,5,{rund:true,dreh:true,farbe:(u,v)=>v>.82?farbton(tf,'#000000',.28):tf,knochen:()=>[l.hand,l.hand,0]});
   kas(l.hand,farbton(tf,'#000000',.4),x,.36,.026,.12,.012,.3);kug(l.hand,'#e2bd6b',x+.068,.565,.026,.006,.014,.014);
   for(const q of [-1,1])N.add(new THREE.TorusGeometry(.072,.007,5,12,Math.PI),mat(x+q*.036,.62,.026,1,2.15,1,0,Math.PI/2,0),farbton(tf,'#000000',.4),[l.hand,l.hand,0]);}
 }
 /* ---- Kopf ---- */
 const ky=1.648,kz=.014,kind=o.kind?1.05:1;
 const kopf=(a,h,mehr=1)=>{/* a: Laengengrad, 90 Grad = vorn; h: -1 Kinn .. 1 Scheitel */
  const w=Math.sqrt(Math.max(0,1-h*h)),ca=Math.cos(a),sa=Math.sin(a),v=Math.max(0,sa);let x=ca*w*.093,y=h*(h<0?.13:.132),z=sa*w*(sa>0?.104:.112);
  if(h<0){const k=-h;x*=1-.135*k**1.4;x*=1+.16*k*(1-k)*Math.abs(ca);z+=v*w*.032*weich(.35,.95,k);if(sa<0)z*=1-.32*k;}   // Kiefer, Kinn
  z-=v*.007*Math.exp(-(((h-.06)/.13)**2))*Math.exp(-(((Math.abs(ca)-.42)/.2)**2));       // Augenhoehlen
  z+=v*.0055*Math.exp(-(((h-.27)/.09)**2));                                              // Brauen
  const wa=.006*Math.exp(-(((h+.2)/.16)**2))*Math.exp(-(((Math.abs(ca)-.55)/.22)**2))*v;x+=Math.sign(ca)*wa;z+=wa; // Wangen
  return [x*mehr*kind,ky+y*mehr,kz+z*mehr];};
 const skinStart=N.p.length/3,photo=opt.portrait&&!o.kind;
 const kn=Math.round(misch(14,photo?54:38,fein)),wange=farbton(haut,'#e0644f',.2);
 N.flaeche((u,v)=>kopf(u*2*Math.PI,Math.sin((v-.5)*Math.PI)),kn,Math.round(kn*.72),{rund:true,dreh:true,knochen:()=>[H,H,0],farbe:(u,v,p)=>{const d=Math.hypot(Math.abs(p[0])-.056,p[1]-1.618)*(p[2]>.05?1:9);return farbton(haut,wange,weich(.04,.012,d));}});
 /* Nase, Ohren, Mund */
 const vorn=(x,y)=>{const h=(y-ky)/(y<ky?.13:.132),w=Math.sqrt(Math.max(.02,1-h*h)),ca=klemm(x/(w*.093),-1,1);return kopf(Math.acos(ca),h)[2];};
 N.flaeche((u,v)=>{const q=(u-.5)*2,y=misch(1.601,1.672,v),br=kurve([[0,.0165],[.2,.0155],[.55,.0095],[1,.008]],v),h=kurve([[0,.004],[.14,.024],[.3,.0215],[.7,.0105],[1,.003]],v)*(1-q*q)**.8;return [q*br*kind,y,vorn(q*br,y)-.002+h];},fein>.5?10:6,9,{farbe:(u,v)=>v<.12?farbton(haut,tief,.4):haut,knochen:()=>[H,H,0]});
 if(photo){
  const eye=[.378,.365,.397,.36,.35,.373,.368,.348][stil];
  const lip=[.793,.805,.813,.772,.794,.804,.785,.799][stil];
  const sep=[.196,.212,.201,.193,.21,.214,.197,.20][stil];
  const bands=[[-.13,.983],[-.079,lip],[-.045,eye+.242],[.008,eye],[.042,eye-.12],[.121,.016]];
  for(let i=skinStart;i<N.p.length/3;i++){
   const x=N.p[i*3],y=N.p[i*3+1]-ky,z=N.p[i*3+2];
   const k=Math.max(1,bands.findIndex(row=>row[0]>=y));
   const [a,b]=bands[k-1],[c,d]=bands[k];
   const v=y>.121?.016:misch(b,d,klemm((y-a)/(c-a),0,1));
   const u=klemm(.5+x*(sep/.0355-.79*weich(.045,.09,Math.abs(x))),.024,.976);
   N.u[i*2]=2+(stil%4+u)*.25;
   N.u[i*2+1]=1-(Math.floor(stil/4)+v)*.5;
   N.c[i*3]=weich(.031,.085,z)*(1-weich(.075,.104,y));
   N.c[i*3+1]=eye;N.c[i*3+2]=sep;
  }
 }
 for(const s of [-1,1]){N.add(kugel(10),mat(s*.094*kind,1.638,.004,.011,.031,.021,-.12,s*.35,0),haut,[H,H,0]);N.add(kugel(8),mat(s*.1015*kind,1.638,.008,.006,.019,.012,-.12,s*.35,0),farbton(haut,tief,.5),[H,H,0]);}
 if(!photo){
 const mund=(y,h,b,f,ab)=>N.flaeche((u,v)=>{const q=(u-.5)*2,x=q*b;return [x,y+(v-.5)*h*(1-.8*q*q)+.005*q*q,vorn(x,y)+ab+.0026*(1-q*q)*Math.sin(Math.PI*v)-.0012*q**4];},8,3,{farbe:f,knochen:()=>[H,H,0]});
 mund(1.578,.011,.0225,frau?farbton(lippe,'#c03a4a',.35):lippe,.003);mund(1.5865,.0075,.0225,frau?farbton(lippe,'#a02a3a',.35):farbton(lippe,tief,.4),.003);mund(1.5832,.0014,.0165,farbton(tief,'#3a1214',.6),.0048);
 /* Augen: Augapfel, Iris, Lider; j.eyes blinzelt */
 const iris=['#5b7a8c','#4a2f22','#4d7a52','#5b7a8c','#3a241a','#38231a','#6a4a2c','#4a2f22'][stil%8];
 for(const s of [-1,1]){const x=s*.0355*kind,y=1.656,z=vorn(.0355,y)-.0045;
  if(fein>.48){
   for(let p=0;p<4;p++){
    const xx=s*(.038+p*.008),yy=1.625+.003*Math.sin(p*7+stil);
    if(stil===2||stil===6)kug(H,farbton(haut,'#733927',.4),xx,yy,vorn(Math.abs(xx),yy)+.001,.0018,.0016,.0017);
   }
   if(stil===5||stil===0)kug(H,'#ffc561',s*.101,1.609,.011,.006,.013,.006);
  }
  kug(E,'#f8f4ee',x,y,z,.0155,.0098,.0105);kug(E,iris,x,y,z+.0072,.0068,.0068,.0042);kug(E,'#0f0c0e',x,y,z+.0098,.0034,.0034,.002);kug(E,'#ffffff',x+.0022,y+.0026,z+.0112,.0014,.0014,.0008);
  N.flaeche((u,v)=>{const q=(u-.5)*2;return [x+q*.0172,y+.0093*(1-q*q)**.6+.0012+v*.0035,z+.0085-.007*q*q+.0015*(1-v)];},8,1,{farbe:tinte,knochen:()=>[H,H,0]});
  N.flaeche((u,v)=>{const q=(u-.5)*2;return [x+q*.0185,y+.0105*(1-q*q)**.6+.001+v*.009,z+.0078-.0075*q*q-.004*v];},8,2,{farbe:farbton(haut,tief,.22),knochen:()=>[H,H,0]});
  N.flaeche((u,v)=>{const q=(u-.5)*2,xx=x+q*.0205,yy=1.6795+.0042*(1-q*q)-.0016*q*s+(v-.5)*(frau?.0045:.0075)*(1-.5*q*s);return [xx,yy,vorn(Math.abs(xx)/kind,yy)+.0022];},8,2,{farbe:farbton(haar,'#1a1210',.3),knochen:()=>[H,H,0]});}
 }
 if(stil===0||stil===3){for(const s of [-1,1]){N.add(new THREE.TorusGeometry(.0255,.0021,6,20),mat(s*.0365,1.654,vorn(.036,1.654)+.013,1,.86,1,0,s*.16,0),'#3a2a22',[H,H,0]);kas(H,'#3a2a22',s*.079,1.66,.056,.0035,.004,.1,0,-s*.22,0);}kas(H,'#3a2a22',0,1.659,vorn(0,1.659)+.004,.02,.0032,.0035);}
 if(!photo&&stil===3)N.flaeche((u,v)=>{const a=misch(.08,Math.PI-.08,u),h=misch(-.98,-.42+.12*Math.cos(2*a),v),p=kopf(a,h,1.035);return p;},16,6,{farbe:haar,dreh:true,knochen:()=>[H,H,0],wahl:(u,v)=>!(Math.abs(u-.5)<.115&&v>.55&&v<.82)});
 /* ---- Haare: Schale ueber dem Schaedel, Haaransatz je Frisur ---- */
 const haarfarbe=(u,v,p)=>farbton(haar,Math.sin(u*151+v*9)>.1?'#ffffff':'#000000',stil===1?.03:.055);
 if(stil===6){
  for(const s of [-1,1])for(let i=0;i<5;i++){
   const shift=.009*i;
   N.flaeche((u,v)=>{
    const a=2*Math.PI*u,w=.027*(1-.82*v*v);
    return [s*(.052+.04*weich(0,.29,v)+shift*weich(0,.4,v)*.62+.006*Math.sin(v*8+i)+w*Math.sin(a)),1.737-.303*v+.011*Math.sin(i),-.034+.049*Math.cos(v*5+i*.74)+w*1.49*Math.cos(a)];
   },7,15,{rund:true,dreh:s>0,knochen:()=>[H,H,0],farbe:(u,v)=>farbton(haar,'#ffcb94',.034+.034*Math.cos(u*16+v*7))});
  }
 }
 const muetze=stil===4||stil===7;
 const ansatz=a=>{const s=Math.sin(a);/* vorn hoch, an den Schlaefen und hinten tief */return s>.0?misch(-.05,(frau?.53:.56)+.055*Math.cos(a*4.6)+.025*Math.cos(a*7.2),weich(.22,.91,s)):misch(.02,frau?-.62:-.5,weich(0,.45,-s));};
 if(!muetze){
  const voll={0:1.07,1:1.05,2:1.075,3:1.045,5:1.2,6:1.085}[stil]||1.06,kraus=stil===1||stil===5;
  N.flaeche((u,v)=>{const a=u*2*Math.PI,h0=ansatz(a),h=Math.sin(misch(Math.asin(h0),Math.PI/2,v)),d=misch(1.0,voll+(stil===3||stil===1?0:.03*weich(.1,.8,h)),weich(0,.22,v))+(stil===5?.034*Math.sin(a*9+h*3)*Math.sin(h*13+a*4)+.018*Math.sin(a*17-h*9):stil===1?.004*Math.sin(a*19+h*23):.007*Math.sin(a*15+h*5));return kopf(a,h,d);},Math.round(kn*1.35),Math.round(misch(7,13,fein)),{rund:true,dreh:true,farbe:haarfarbe,knochen:()=>[H,H,0]});
  if(frau&&stil!==5){/* Pony, zur Seite gelegt */
   N.flaeche((u,v)=>{const a=misch(.72,2.55,u),h=misch(.36+.13*Math.sin(u*Math.PI*.9)-.05*u,.86,v);return kopf(a,h,1.055+.028*Math.sin(v*Math.PI)+.006*Math.sin(u*40));},16,6,{farbe:haarfarbe,dreh:true,knochen:()=>[H,H,0]});}
  if(stil===6){/* Pferdeschwanz mit Haarband */
   schlauch([[1.735,0,-.092,.012,.016,H,H,0],[1.728,0,-.118,.03,.028,H,H,0],[1.68,0,-.142,.036,.03,H,H,0],[1.6,0,-.148,.034,.028,B,H,.75],[1.51,0,-.15,.028,.024,B,H,.4],[1.43,0,-.158,.012,.012,B,H,.15],[1.41,0,-.16,.001,.001,B,H,.1]],haarfarbe(.3),(a,y)=>1+.06*Math.sin(a*5+y*20));
   N.add(new THREE.TorusGeometry(.026,.009,6,12),mat(0,1.722,-.106,1,1,1,.9),'#2f9e8f',[H,H,0]);}
  if(stil===0)N.flaeche((u,v)=>{const a=u*2*Math.PI,b=(v-.5)*Math.PI,q=1+.05*Math.sin(a*3+b*6);return [Math.cos(a)*Math.cos(b)*.05*q,1.757+Math.sin(b)*.044*q,-.092+Math.sin(a)*Math.cos(b)*.048*q];},14,9,{rund:true,dreh:true,farbe:haarfarbe,knochen:()=>[H,H,0]});
  if(stil===2)for(const s of [-1,1]){/* zwei Zoepfe */kug(H,'#ff6f91',s*.108,1.61,-.045,.017,.014,.017);
   for(let i=0;i<6;i++)N.add(kugel(9),mat(s*(.113+.012*Math.sin(i*.6)),1.588-i*.031,-.045+.004*i,.022-.0022*i,.021,.021-.002*i),haarfarbe(i*.13,.4),[B,H,1-i*.14]);}
 }else{
  /* kurze Haare unter der Kappe */
  N.flaeche((u,v)=>{const a=u*2*Math.PI,h0=Math.min(.3,ansatz(a)*.9);return kopf(a,misch(h0,.45,v),misch(1.0,1.045,weich(0,.4,v)));},kn,4,{rund:true,dreh:true,farbe:haarfarbe,knochen:()=>[H,H,0]});
  const kf=stil===4?'#e2443b':farbton(oben,'#101427',.25);
  N.flaeche((u,v)=>{const a=u*2*Math.PI,h=Math.sin(misch(.3+.05*Math.sin(a),Math.PI/2,v));return kopf(a,h,1.1+.022*Math.sin(v*2.6));},kn,8,{rund:true,dreh:true,farbe:(u,v)=>Math.abs((u*6)%1-.5)>.485?farbton(kf,'#000000',.35):kf,knochen:()=>[H,H,0]});
  N.flaeche((u,v)=>{const q=(u-.5)*2,p=kopf(Math.PI/2-q*.98,.31,1.1),l=.088*(1-q*q)**.55*v;return [p[0]*(1+.06*v),p[1]-.004-.014*v-.018*q*q*v,p[2]+l];},14,4,{farbe:farbton(kf,'#000000',.18),knochen:()=>[H,H,0],dreh:true});
  N.flaeche((u,v)=>{const q=(u-.5)*2,p=kopf(Math.PI/2-q*.98,.31,1.1),l=.088*(1-q*q)**.55*v;return [p[0]*(1+.06*v),p[1]-.009-.014*v-.018*q*q*v,p[2]+l];},14,4,{farbe:farbton(kf,'#000000',.45),knochen:()=>[H,H,0]});
  kug(H,kf,0,ky+.149,kz,.012,.007,.012);
 }
 if(opt.schirm){const s=.231;N.add(zyl(8),mat(.25,1.555,.28,.008,1.16,.008),tinte,[B,B,0]);
  N.flaeche((u,v)=>{const a=u*2*Math.PI,r=v*.66,k=Math.abs(Math.sin(a*4));return [.25+Math.cos(a)*r*(1-.05*k*v),2.17-.27*v**2.1-.02*k*v,.28+Math.sin(a)*r*(1-.05*k*v)];},32,7,{rund:true,farbe:(u)=>Math.floor(u*8)%2?'#bd3c51':'#a02d42',knochen:()=>[B,B,0]});
  N.flaeche((u,v)=>{const a=u*2*Math.PI,r=v*.655,k=Math.abs(Math.sin(a*4));return [.25+Math.cos(a)*r*(1-.05*k*v),2.16-.27*v**2.1-.02*k*v,.28+Math.sin(a)*r*(1-.05*k*v)];},32,7,{rund:true,dreh:true,farbe:'#5e1a28',knochen:()=>[B,B,0]});}
 if(fein>.48){
  if(stil===6){
   for(const side of [-1,1])for(let n=0;n<18;n++){
    const a=n/18;
    kug(B,'#b79963',side*.068*a,1.366+.079*a,.129-.046*a,.0033,.0033,.0033);
   }
   kug(B,'#c7a773',0,1.359,.128,.012,.014,.006);
  }
  if(!muetze){
   for(let j=0;j<26;j++){
    const a0=(j+.21*Math.sin(j*23))*Math.PI/13;
    N.flaeche((u,v)=>{
     const a=a0+u*.16+v*.49,h=misch(ansatz(a)-.024*Math.sin(Math.PI*u),.965,v);
     return kopf(a,h,(stil===1||stil===3?1.047:1.101)+.026*Math.sin(u*Math.PI));
    },3,8,{dreh:true,knochen:()=>[H,H,0],farbe:(u,v)=>farbton(haar,u<.33?'#120f0c':'#f8deb4',u<.33?.22:.036+.044*v)});
   }
  }
  for(const s of [-1,1]){
   const tone=farbton(oben,'#faf0df',.27);
   for(let j=0;j<7;j++)kas(B,tone,s*.107,1.235+j*.018,.113,.002,.009,.002);
   if(o.jacke)kas(B,rand,s*.111,1.266,.115,.086,.013,.012,0,s*.44,0);
   if((stil===5||stil===6)&&!o.kind)kug(H,'#dbaf63',s*.101,1.598,.011,.006,.017,.007);
  }
 }
 /* Kopf auf die Hoehe der Gelenke setzen (Hals etwas kuerzer) */
 for(let i=0;i<N.p.length/3;i++){const w=[0,1].reduce((q,k)=>q+(N.si[i*4+k]===H||N.si[i*4+k]===E?N.sw[i*4+k]:0),0);N.p[i*3+1]-=.014*w;}
 return N;
}
window.StadtModelle={TYPEN,ARTEN,auto,baum,blattBild,figur,Netz};
