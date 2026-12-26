/* =========================================================================
   TOWN RACE – 3D-Darstellung (three.js aus ../schule/vendor/)
   Baut aus der Logik-Stadt (logik.js) eine kleine britische Stadt:
   Strassen mit Markierungen, Gehwege, Reihenhaeuser und Laeden, die Orte
   mit grossen Schildern, Kreisverkehre, Ampeln, Zebrastreifen, Park,
   Fussballplatz, Fussgaengerzone mit Marktstaenden, Leute auf den Gehwegen,
   die Go-Karts, Start und Ziel. Gleichfarbiges wird zu wenigen Meshes
   zusammengefasst. spiel.js ruft nur init() und frame() auf.
   ========================================================================= */
import * as THREE from '../schule/vendor/three.module.min.js';

const SCHRIFT='"Bricolage Grotesque", Inter, system-ui, sans-serif';
const _q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_n=new THREE.Vector3(),_c=new THREE.Color(),_nm=new THREE.Matrix3(),_a=new THREE.Vector3(),_b=new THREE.Vector3();
function mat(x,y,z,sx,sy,sz,rx,ry,rz){_e.set(rx||0,ry||0,rz||0);_q.setFromEuler(_e);return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),_q.clone(),new THREE.Vector3(sx,sy,sz));}
/* Gleiche Ecken nur einmal: spart in der fertigen Stadt mehr als ein Drittel des Speichers */
function schweissen(g){
 const A=['position','normal','uv'].map(k=>g.attributes[k]),n=g.index?g.index.count:A[0].count,neu=[[],[],[]],index=[],gesehen=new Map();
 for(let i=0;i<n;i++){const k=g.index?g.index.getX(i):i,w=A.map(a=>Array.from(a.array.subarray(k*a.itemSize,(k+1)*a.itemSize))),s=w.flat().map(x=>Math.round(x*1e5)).join();
  let j=gesehen.get(s);if(j===undefined){j=gesehen.size;gesehen.set(s,j);w.forEach((x,q)=>neu[q].push(...x));}index.push(j);}
 const h=new THREE.BufferGeometry();['position','normal','uv'].forEach((k,q)=>h.setAttribute(k,new THREE.Float32BufferAttribute(neu[q],A[q].itemSize)));h.setIndex(index);return h;
}
/* Wachsende Zahlenliste: 4 statt 8 Byte je Zahl und kein Umkopieren am Ende im Doppelten */
class Liste{
 constructor(T=Float32Array){this.T=T;this.a=new T(96);this.length=0;}
 push(...w){const n=this.length;if(n+w.length>this.a.length){const b=new this.T(Math.ceil(this.a.length*1.7)+w.length);b.set(this.a);this.a=b;}for(let i=0;i<w.length;i++)this.a[n+i]=w[i];return this.length=n+w.length;}
 fest(){const f=this.a.slice(0,this.length);this.a=new this.T(0);this.length=0;return f;}
}
const V={
 box:schweissen(new THREE.BoxGeometry(1,1,1)),
 zyl:schweissen(new THREE.CylinderGeometry(1,1,1,12,1)),
 zyl6:schweissen(new THREE.CylinderGeometry(1,1,1,6,1)),
 kegel4:schweissen(new THREE.ConeGeometry(1,1,4,1)),
 kegel:schweissen(new THREE.ConeGeometry(1,1,10,1)),
 kugel:schweissen(new THREE.IcosahedronGeometry(1,1)),
 kugel0:schweissen(new THREE.IcosahedronGeometry(1,0)),
 ebene:schweissen(new THREE.PlaneGeometry(1,1)),
 ring:schweissen(new THREE.RingGeometry(0.92,1,40,1)),
 scheibe:schweissen(new THREE.CircleGeometry(1,28)),
 rad:schweissen(new THREE.CylinderGeometry(1,1,1,16,1)),
 huegel:schweissen(new THREE.SphereGeometry(1,18,10))
};

/* ---------- Sammler: viele Teile, ein Mesh ---------- */
class Sammler{
 constructor(){this.p=new Liste();this.n=new Liste();this.c=new Liste();this.u=new Liste();this.i=new Liste(Uint32Array);this.voll=false;}
 add(geo,m,farbe,rect){
  const start=this.p.length/3;
  const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv;
  _nm.getNormalMatrix(m);_c.set(farbe||'#FFFFFF');
  for(let i=0;i<P.count;i++){
   _v.fromBufferAttribute(P,i).applyMatrix4(m);this.p.push(_v.x,_v.y,_v.z);
   _n.fromBufferAttribute(N,i).applyMatrix3(_nm).normalize();this.n.push(_n.x,_n.y,_n.z);
   this.c.push(_c.r,_c.g,_c.b);
   if(rect==='welt')this.u.push(_v.x,_v.z);
   else if(rect==='wand')this.u.push(_v.x+_v.z,_v.y);
   else if(rect&&U)this.u.push(rect[0]+U.getX(i)*(rect[2]-rect[0]),rect[1]+U.getY(i)*(rect[3]-rect[1]));else{
    const x=Math.abs(_n.x),y=Math.abs(_n.y),z=Math.abs(_n.z);
    this.u.push(x>z?_v.z:_v.x,y>Math.max(x,z)?(x>z?_v.x:_v.z):_v.y);
   }
  }
  const I=geo.index;/* gespiegelte Teile behalten ihre Laufrichtung wie bisher */
  if(I)for(let i=0;i<I.count;i++)this.i.push(start+I.getX(i));else for(let i=0;i<P.count;i++)this.i.push(start+i);
 }
 quader(x1,y1,z1,x2,y2,z2,farbe,rect){this.add(V.box,mat((x1+x2)/2,(y1+y2)/2,(z1+z2)/2,Math.abs(x2-x1)||0.001,Math.abs(y2-y1)||0.001,Math.abs(z2-z1)||0.001),farbe,rect);}
 /* Dreieck/Viereck: a unten links, b unten rechts, c oben rechts, (d oben links) von vorn gesehen */
 tri(a,b,c,farbe,uv){_a.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);_b.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);_n.crossVectors(_a,_b).normalize();_c.set(farbe||'#FFFFFF');
  const s=this.p.length/3,u=uv||[[0,0],[1,0],[1,1]];this.i.push(s,s+1,s+2);[a,b,c].forEach((p,i)=>{this.p.push(p[0],p[1],p[2]);this.n.push(_n.x,_n.y,_n.z);this.c.push(_c.r,_c.g,_c.b);this.u.push(u[i][0],u[i][1]);});}
 quad(a,b,c,d,farbe,uv){const r=uv||[0,0,1,1];
  /* ebenes Viereck: vier Ecken genuegen */
  _a.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);_b.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);_n.crossVectors(_a,_b).normalize();_a.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]);_v.crossVectors(_b,_a).normalize();
  if(_n.dot(_v)>.999999){const s=this.p.length/3;_c.set(farbe||'#FFFFFF');for(const p of [a,b,c,d]){this.p.push(p[0],p[1],p[2]);this.n.push(_n.x,_n.y,_n.z);this.c.push(_c.r,_c.g,_c.b);}
   this.u.push(r[0],r[1],r[2],r[1]);this.u.push(r[2],r[3],r[0],r[3]);this.i.push(s,s+1,s+2,s,s+2,s+3);return;}
  this.tri(a,b,c,farbe,[[r[0],r[1]],[r[2],r[1]],[r[2],r[3]]]);this.tri(a,c,d,farbe,[[r[0],r[1]],[r[2],r[3]],[r[0],r[3]]]);}
 /* senkrechte Wand von (ax,az) nach (bx,bz), Vorderseite links vom Weg a->b gesehen */
 wand(ax,az,bx,bz,y1,y2,farbe,uv){this.quad([ax,y1,az],[bx,y1,bz],[bx,y2,bz],[ax,y2,az],farbe,uv);}
 /* Netz aus modelle.js uebernehmen; stellung(p,n,k) verformt, joints fuellt das Gelenk-Attribut */
 netz(N,m,stellung,gelenk,joints){
  while(joints.length<this.p.length)joints.push(0,0,0);
  _nm.getNormalMatrix(m);const n=N.p.length/3,P=[],Q=[],J=[];
  for(let k=0;k<n;k++){const p=new THREE.Vector3().fromArray(N.p,k*3),q=new THREE.Vector3().fromArray(N.n,k*3);J.push(gelenk(stellung(p,q,k)));P.push(p.applyMatrix4(m));Q.push(q.applyMatrix3(_nm).normalize());}
  const s=this.p.length/3;for(let k=0;k<n;k++){const p=P[k],q=Q[k];this.p.push(p.x,p.y,p.z);this.n.push(q.x,q.y,q.z);this.c.push(N.c[k*3],N.c[k*3+1],N.c[k*3+2]);this.u.push(N.u[k*2],N.u[k*2+1]);joints.push(...J[k]);}
  for(const k of N.i)this.i.push(s+k);
 }
 leer(){return !this.voll&&this.p.length===0;}
 mesh(material){
  const g=new THREE.BufferGeometry();
  /* fest() gibt die Zwischenlisten sofort frei; ein Sammler wird genau einmal zum Netz */
  const f=(k,l,n)=>g.setAttribute(k,new THREE.BufferAttribute(l.fest(),n));this.voll=true;
  f('position',this.p,3);f('normal',this.n,3);f('color',this.c,3);f('uv',this.u,2);g.setIndex(new THREE.BufferAttribute(this.i.fest(),1));
  g.computeBoundingSphere();
  return new THREE.Mesh(g,material);
 }
}
/* Seite eines Rechtecks: 0 N, 1 O, 2 S, 3 W -> Wand von a nach b */
function seitenWand(x1,z1,x2,z2,s){return s===0?[x2,z1,x1,z1]:s===2?[x1,z2,x2,z2]:s===1?[x2,z2,x2,z1]:[x1,z1,x1,z2];}

/* ---------- Atlas: viele Schilder auf einer Leinwand ---------- */
class Atlas{
 constructor(w,h,mass=1){/* w x h ist das Raster zum Zeichnen; mass verkleinert die Leinwand */this.w=w;this.h=h;this.mass=mass;this.c=document.createElement('canvas');this.c.width=w*mass;this.c.height=h*mass;this.g=this.c.getContext('2d');this.x=0;this.y=0;this.zeile=0;this.auftraege=[];
  this.tex=new THREE.CanvasTexture(this.c);this.tex.colorSpace=THREE.SRGBColorSpace;this.tex.anisotropy=8;}
 add(w,h,mal){
  if(this.x+w>this.w){this.x=0;this.y+=this.zeile+2;this.zeile=0;}
  if(this.y+h>this.h)console.warn('Atlas voll');
  const x=this.x,y=this.y;this.x+=w+2;this.zeile=Math.max(this.zeile,h);
  this.auftraege.push({x,y,w,h,mal});
  const W=this.w,H=this.h;
  return [(x+0.5)/W,1-(y+h-0.5)/H,(x+w-0.5)/W,1-(y+0.5)/H];
 }
 malen(){const g=this.g;g.setTransform(this.mass,0,0,this.mass,0,0);g.clearRect(0,0,this.w,this.h);
  for(const a of this.auftraege){g.save();g.beginPath();g.rect(a.x,a.y,a.w,a.h);g.clip();g.translate(a.x,a.y);a.mal(g,a.w,a.h);g.restore();}
  this.tex.needsUpdate=true;}
}
function rund(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function passend(g,text,max,gewicht,groesse,schrift){let s=groesse;g.font=gewicht+' '+s+'px '+schrift;while(g.measureText(text).width>max&&s>10){s-=2;g.font=gewicht+' '+s+'px '+schrift;}return s;}
const zufall=(n=>()=>{n=(n*16807)%2147483647;return n/2147483647;})(7);
function leinwand(w,h,mal,rep){
 const c=document.createElement('canvas');c.width=w;c.height=h;mal(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);t.anisotropy=8;return t;
}
const mischen=(a,b,t)=>{const x=new THREE.Color(a),y=new THREE.Color(b);x.lerp(y,t);return '#'+x.getHexString();};

/* ---------- Fassaden (eine Achse x ein Stockwerk je Kachel) ---------- */
const STILE=[
 {wand:'#9C4A35',fuge:'#C9B8A6',ziegel:true,tuer:'#1E3A5F',rahmen:'#F4F1EA',dach:'#4A5058'},
 {wand:'#7A4B32',fuge:'#B8A48E',ziegel:true,tuer:'#2E6B3A',rahmen:'#F4F1EA',dach:'#3E434A'},
 {wand:'#C9A86A',fuge:'#E5D8BE',ziegel:true,tuer:'#B71C1C',rahmen:'#FFFFFF',dach:'#50565E'},
 {wand:'#EDE8DE',ziegel:false,tuer:'#1D1D1D',rahmen:'#FFFFFF',dach:'#41464D'},
 {wand:'#A9C8D8',ziegel:false,tuer:'#F2C14E',rahmen:'#FFFFFF',dach:'#4A5058'},
 {wand:'#E8C9B6',ziegel:false,tuer:'#3A6EA5',rahmen:'#FFFFFF',dach:'#3E434A'}];
/* Stufe Maximum: Fotos statt gezeichneter Flaechen (fotos/, siehe fotos/QUELLEN.md).
   FOTO[name] = {farbe,normal,rau}; null = gezeichnet wie in den anderen Stufen. */
let FOTO=null,KLEIN=false;
function kacheln(g,bild,W,H,nx,ny){for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)g.drawImage(bild,x*W/nx,y*H/ny,W/nx,H/ny);}
const wandFoto=st=>st.ziegel?['ziegel',2,2]:['putz',2,1];
function wandGrund(g,W,H,st){
 if(FOTO){
  const [name,nx,ny]=wandFoto(st);kacheln(g,FOTO[name].farbe,W,H,nx,ny);
  /* Farbton des Haustyps, Helligkeit und Struktur bleiben vom Foto */
  g.save();g.globalCompositeOperation='color';g.globalAlpha=st.ziegel?.55:.85;g.fillStyle=st.wand;g.fillRect(0,0,W,H);
  if(!st.ziegel||st.wand==='#C9A86A'){g.globalCompositeOperation='soft-light';g.globalAlpha=.75;g.fillRect(0,0,W,H);}
  g.restore();
  const v=g.createLinearGradient(0,0,0,H);v.addColorStop(0,'#1b112244');v.addColorStop(.18,'#22111900');v.addColorStop(.86,'#22111900');v.addColorStop(1,'#2916192c');
  g.fillStyle=v;g.fillRect(0,0,W,H);return;
 }
 g.fillStyle=st.wand;g.fillRect(0,0,W,H);
 if(st.ziegel){const bh=6,bw=16;for(let y=0,r=0;y<H;y+=bh,r++){for(let x=-(r%2)*bw/2;x<W;x+=bw){g.fillStyle=mischen(st.wand,(zufall()<0.5?'#000000':'#FFFFFF'),zufall()*0.12);g.fillRect(x+.25,y+.35,bw-.5,bh-.65);
   g.fillStyle='rgba(255,235,216,.18)';g.fillRect(x+.3,y+.45,bw-.6,.42);
   g.fillStyle='rgba(34,20,19,.24)';g.fillRect(x,y+bh-.65,bw,.56);
   g.fillStyle=st.fuge;g.fillRect(x,y,.36,bh);}
  g.fillStyle=st.fuge;g.globalAlpha=0.55;g.fillRect(0,y,W,.5);g.globalAlpha=1;}}
 else{for(let i=0;i<500;i++){g.fillStyle='rgba(0,0,0,'+(zufall()*0.05)+')';g.fillRect(zufall()*W,zufall()*H,2,2);}g.fillStyle='rgba(0,0,0,.08)';g.fillRect(0,H-6,W,6);}
 const grain=window.StadtLogik.zufall(951);
 for(let i=0;i<13000;i++){
  g.fillStyle=i%2?'rgba(26,12,5,.075)':'rgba(255,237,210,.08)';
  g.fillRect(grain()*W,grain()*H,.25+grain()*1.25,.25+grain()*.38);
 }
 const soot=g.createLinearGradient(0,0,0,H);
 soot.addColorStop(0,'#1b112255');soot.addColorStop(.21,'#22111900');soot.addColorStop(.82,'#22111900');soot.addColorStop(1,'#29161926');
 g.fillStyle=soot;g.fillRect(0,0,W,H);
}
function fenster(g,x,y,w,h,st,sprossen){
 g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x-4,y+h,w+8,7);
 g.fillStyle='#D9D2C3';g.fillRect(x-6,y+h,w+12,6);g.fillRect(x-6,y-8,w+12,8);   // Sims und Sturz
 g.fillStyle=st.rahmen;g.fillRect(x,y,w,h);
 const v=g.createLinearGradient(x,y,x+w,y+h);v.addColorStop(0,'#8FB3C9');v.addColorStop(0.45,'#3E5A6E');v.addColorStop(1,'#22313D');
 g.fillStyle=v;g.fillRect(x+5,y+5,w-10,h-10);
 g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.moveTo(x+5,y+5);g.lineTo(x+w*0.45,y+5);g.lineTo(x+5,y+h*0.5);g.fill();
 g.fillStyle=st.rahmen;g.fillRect(x,y+h/2-3,w,6);
 if(sprossen){g.fillRect(x+w/2-2,y,4,h);g.fillRect(x,y+h/4-1.5,w,3);g.fillRect(x,y+3*h/4-1.5,w,3);}
 /* Vorhang */
 g.fillStyle='rgba(240,230,210,.55)';g.fillRect(x+5,y+5,10,h-10);g.fillRect(x+w-15,y+5,10,h-10);
 const atlas=detailArt.windows,idx=STILE.indexOf(st)%4;
 if(atlas)g.drawImage(atlas,atlas.width*(idx*.25+.003),atlas.height*.008,atlas.width*.244,atlas.height*.483,x,y,w,h);
}
function fassadeOben(st,r){return leinwand(256*r,180*r,g=>{const W=256,H=180;g.scale(r,r);wandGrund(g,W,H,st);fenster(g,W/2-46,34,92,112,st,true);},null);}
function fassadeHaus(st,r){return leinwand(256*r,180*r,g=>{const W=256,H=180;g.scale(r,r);wandGrund(g,W,H,st);
 /* Tuer mit Oberlicht */
 g.fillStyle='#D9D2C3';g.fillRect(28,24,72,156);g.fillStyle=st.tuer;g.fillRect(36,62,56,118);
 g.fillStyle='rgba(255,255,255,.25)';g.fillRect(42,72,20,40);g.fillRect(66,72,20,40);g.fillRect(42,122,20,46);g.fillRect(66,122,20,46);
 g.fillStyle=st.tuer;g.fillRect(44,74,16,36);g.fillRect(68,74,16,36);g.fillRect(44,124,16,42);g.fillRect(68,124,16,42);
 g.fillStyle='#3E5A6E';g.beginPath();g.arc(64,60,26,Math.PI,0);g.fill();g.fillStyle='#C9A64A';g.fillRect(80,118,5,5);
 fenster(g,128,50,100,96,st,true);},null);}
function fassadeLaden(abend,typ){return leinwand(512,360,(g,W,H)=>{
 const rahmen=['#214448','#732E32','#1A334C','#573224'][typ];
 g.fillStyle=rahmen;g.fillRect(0,0,W,H);
 const v=g.createLinearGradient(0,46,0,320);
 v.addColorStop(0,abend?'#B86831':'#537B95');
 v.addColorStop(0.55,abend?'#FFD98D':'#A0B1BB');
 v.addColorStop(1,'#30262B');
 g.fillStyle=v;g.fillRect(16,54,480,250);
 for(let i=0;i<3;i++){
  const x=80+i*170;
  g.fillStyle=rahmen;g.fillRect(x,54,3,44);
  g.fillStyle=abend?'#FFF3BA':'#F9DB92';
  g.beginPath();g.arc(x,106,17,Math.PI,0);g.fill();
 }
 const farben=['#DE493B','#EFAF47','#409799','#EFDB9E','#694B57','#FF8152'];
 for(const links of [20,326]){
  if(typ===0){
   for(let j=0;j<3;j++){
    const y=188+j*56;
    for(let i=0;i<10;i++){
     const h=21+(i*17+j*7)%23;
     g.fillStyle=farben[(i+j)%6];g.fillRect(links+16*i,y-h,13,h);
     g.fillStyle='#ffedbd';g.fillRect(links+16*i,y-h+5,13,2);
    }
    g.fillStyle='#4B3026';g.fillRect(links,y,165,7);
   }
  }else if(typ===3){
   for(const y of [212,278]){
    g.fillStyle='#542b24';g.fillRect(links,y,165,7);
    for(let i=0;i<3;i++){
     const x=links+i*53+26;
     if(i===1){
      g.fillStyle='#783625';g.fillRect(x-21,y-32,42,32);
      g.fillStyle='#ffe9c3';g.fillRect(x-21,y-32,42,6);g.fillRect(x-21,y-17,42,4);
      g.fillStyle='#b5283b';g.beginPath();g.arc(x,y-36,6,0,Math.PI*2);g.fill();
     }else{
      g.fillStyle='#da883f';g.beginPath();g.ellipse(x,y-14,24,14,0,0,Math.PI*2);g.fill();
      g.fillStyle='#ffdc8c';for(const offset of [-9,0,9])g.fillRect(x+offset,y-26,3,11);
     }
    }
   }
  }else if(typ===1){
   g.fillStyle='#482A25';g.fillRect(links+5,230,150,8);g.fillRect(links+76,236,7,66);
   for(const dx of [18,120]){
    g.fillStyle='#743A33';g.fillRect(links+dx,250,26,54);g.fillRect(links+dx,202,7,60);
    g.fillStyle='#FFF6D6';g.fillRect(links+dx+10,214,21,16);
   }
  }else for(let j=0;j<3;j++){
   const x=links+28+j*52,y=245+(j%2)*25;
   for(let k=-2;k<=2;k++){
    g.fillStyle=k%2?'#397445':'#588449';g.beginPath();g.ellipse(x+k*7,y-28,8,35,k*0.36,0,7);g.fill();
   }
   g.fillStyle='#A34D29';g.fillRect(x-19,y,38,34);
  }
 }
 g.fillStyle='#ffffff24';
 for(const x of [30,200,395]){g.beginPath();g.moveTo(x,55);g.lineTo(x+89,55);g.lineTo(x-23,300);g.lineTo(x-58,300);g.fill();}
 g.fillStyle=rahmen;for(const x of [182,312])g.fillRect(x,54,15,306);
 g.fillRect(0,127,W,9);g.fillRect(190,275,133,85);
 g.fillStyle='#EEBF78';g.fillRect(290,202,5,39);
 g.fillRect(0,44,W,4);g.fillRect(0,313,182,3);g.fillRect(326,313,186,3);
},null);}
/* Relief und Rauheit passend zur Fassade: Fenster und Tuer sind glatt, das Glas spiegelt */
function wandRelief(st,haus,rau){
 const mass=KLEIN?2:4,t=leinwand(256*mass,180*mass,g=>{const W=256,H=180;g.scale(mass,mass);
  const [name,nx,ny]=wandFoto(st);kacheln(g,FOTO[name][rau?'rau':'normal'],W,H,nx,ny);
  const felder=haus?[[28,24,72,156],[122,42,112,110]]:[[76,26,104,126]],glas=haus?[[133,55,90,86]]:[[87,39,82,102]];
  g.fillStyle=rau?'#9a9a9a':'#8080ff';for(const f of felder)g.fillRect(...f);
  if(rau){g.fillStyle='#606060';for(const f of glas)g.fillRect(...f);}
  else for(const [x,y,w,h] of felder){/* Kanten der Laibung */
   g.fillStyle='#4a80d0';g.fillRect(x,y,1.6,h);g.fillStyle='#b680d0';g.fillRect(x+w-1.6,y,1.6,h);
   g.fillStyle='#80b6d0';g.fillRect(x,y,w,1.6);g.fillStyle='#804ad0';g.fillRect(x,y+h-1.6,w,1.6);}
 },null);
 t.colorSpace=THREE.NoColorSpace;return t;
}
function stein(farbe){return leinwand(256,256,(g,W,H)=>{g.fillStyle=farbe;g.fillRect(0,0,W,H);
 for(let y=0,r=0;y<H;y+=32,r++)for(let x=-(r%2)*32;x<W;x+=64){g.fillStyle=mischen(farbe,zufall()<0.5?'#000000':'#FFFFFF',zufall()*0.1);g.fillRect(x+1.5,y+1.5,61,29);}
},null);}

const detailArt={};
await Promise.all(['shops','windows','faces','covers'].map(async key=>{
 const im=new Image();
 im.src=new URL(key+'.jpg?v=20270105-citytour',import.meta.url).href;
 try{
  await im.decode();
  if(Math.min(screen.width,screen.height)<=500||/iPad|iPhone/.test(navigator.userAgent)){
   const scaled=document.createElement('canvas');
   scaled.width=im.width/2;scaled.height=im.height/2;
   scaled.getContext('2d').drawImage(im,0,0,scaled.width,scaled.height);
   detailArt[key]=scaled;
  }else detailArt[key]=im;
 }catch(e){console.warn('Town Race texture unavailable',key);}
}));
export function init(canvas,welt,opts={}){
 const L=window.StadtLogik,D=welt.daten,A=L.A,H=L.H,GEH=L.GEH;
 const tier=opts.tier||(opts.schoen===false?'performance':'quality');
 FOTO=tier==='maximum'&&opts.fotos||null;KLEIN=!!opts.mobil&&Math.min(screen.width||9999,screen.height||9999)<=500;
 const maximal=!!FOTO,ultra=tier==='ultra'||tier==='maximum',schoen=tier!=='performance',night=!!opts.night,abend=night||!!opts.abend;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:!opts.mobil&&!schoen,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,ultra?(opts.mobil?1.5:2):schoen?1.35:1));
 /* Handys und iPads geben einer Seite wenig Speicher. klein = Handy, spar = Handy oder iPad:
    dort Texturen passend zur Bildschirmgroesse, sonst bricht iOS die Seite ab. */
 const klein=!!opts.mobil&&Math.min(screen.width||9999,screen.height||9999)<=500,
  spar=klein||(!!opts.mobil&&/iPad|iPhone|Mac/.test(navigator.userAgent));
 const scene=new THREE.Scene();
 const wet=night||opts.weather==='rain',mist=opts.weather==='mist',overcast=wet&&!night;
 const HORIZONT=mist?'#ffe9cc':overcast?'#abc0cc':night?'#354476':abend?'#eb8a88':'#c2dbec';
 scene.background=new THREE.Color(HORIZONT);
 scene.fog=new THREE.Fog(HORIZONT,mist?3:overcast?13:night?24:42,mist?96:overcast?139:night?181:248);
 const camera=new THREE.PerspectiveCamera(70,1,0.1,900);
 scene.add(new THREE.HemisphereLight(night?0x8ea8ff:abend?0x939EFF:0xD6E8FF,night?0x8460ba:abend?0xBA7D99:0xE7BAA0,night?1.01:abend?1.38:1.75));
 const sonne=new THREE.DirectionalLight(night?0x94bfff:abend?0xFF9966:0xFFE2B5,night?1.15:abend?2.36:2.54);sonne.position.set(-240,abend?158:295,170);scene.add(sonne);
 // Linear radiance from the same panorama as the visible sky. The lower hemisphere
 // approximates the bounce from the town. PMREM integrates it once per lighting preset.
 function skyProbe(sky){
  const w=ultra?512:schoen?256:128,h=w/2,data=new Uint16Array(w*h*4);
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');g.drawImage(sky.image,0,0,w,h);
  const src=g.getImageData(0,0,w,h).data,sun=sonne.position.clone().normalize();
  const tint=new THREE.Color(),half=THREE.DataUtils.toHalfFloat;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const phi=((y+.5)/h-.5)*Math.PI,a=((x+.5)/w-.5)*2*Math.PI;
   const u=Math.sin(phi),v=Math.cos(phi);
   const dot=v*(Math.cos(a)*sun.x+Math.sin(a)*sun.z)+u*sun.y;
   const i=(y*w+x)*4,j=((h-1-y)*w+(w-1-x))*4;
   tint.setRGB(src[j]/255,src[j+1]/255,src[j+2]/255,THREE.SRGBColorSpace);
   tint.multiplyScalar(night?.62:abend?.86:1.04);
   const row=Math.floor(x*36/w);
   if(u<0)tint.setRGB(.16,.131,.115).multiplyScalar(night?.19:abend?.61:1);
   else if(u<.11+.18*Math.abs(Math.sin(row*43))){
    tint.setRGB(.18,.125,.095).multiplyScalar(night?.16:abend?.56:1);
    if(abend&&x*144/w%1<.46&&u*27%1<.56&&Math.sin(row+y)>0)tint.setRGB(3.2,1.52,.53);
   }
   const peak=(night?2:abend?19:37)*Math.exp((dot-1)*680);
   tint.r+=sonne.color.r*peak;tint.g+=sonne.color.g*peak;tint.b+=sonne.color.b*peak;
   data[i]=half(tint.r);data[i+1]=half(tint.g);data[i+2]=half(tint.b);data[i+3]=half(1);
  }
  const hdr=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  hdr.mapping=THREE.EquirectangularReflectionMapping;hdr.needsUpdate=true;
  const filter=new THREE.PMREMGenerator(renderer);
  const result=filter.fromEquirectangular(hdr);filter.dispose();hdr.dispose();return result;
 }
 const hdrOK=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
 let probe=null;
 // Maps are linear data. Wrap the height gradient at tile boundaries to avoid seams.
 const surfaceMaps=new Map();
 function maps(source){
  if(surfaceMaps.has(source))return surfaceMaps.get(source);
  const w=source?Math.min(ultra&&!klein?512:256,source.image.width):128;
  const h=source?Math.round(w*source.image.height/source.image.width):w;
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  if(source)ctx.drawImage(source.image,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h).data,n=new Uint8Array(w*h*4),r=new Uint8Array(n.length);
  const rng=L.zufall(8761),height=new Float32Array(w*h);
  for(let i=0;i<height.length;i++)height[i]=source?pixels[4*i+1]/255:.5+.24*(rng()-.5);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,j=i*4;
   const dx=height[y*w+(x+w-1)%w]-height[y*w+(x+1)%w];
   const dy=height[((y+1)%h)*w+x]-height[((y+h-1)%h)*w+x];
   const f=127/Math.hypot(dx,dy,.55);
   n[j]=128+f*dx;n[j+1]=128+f*dy;n[j+2]=128+f*.55;n[j+3]=255;
   r[j+1]=Math.min(255,244-height[i]*33+14*rng());r[j+3]=255;
  }
  const make=arr=>{
   const t=new THREE.DataTexture(arr,w,h);t.flipY=true;t.generateMipmaps=true;
   t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
   t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=2;
   if(source)t.repeat.copy(source.repeat);t.needsUpdate=true;return t;
  };
  const pair={normalMap:make(n),roughnessMap:make(r)};surfaceMaps.set(source,pair);return pair;
 }
 function surface(options={},roughness=.86,metalness=0,strength=.19){
  if(!schoen)return new THREE.MeshStandardMaterial({...options,roughness,metalness});
  const src=options.bumpMap||options.map||null;
  const physical={...options};delete physical.bumpMap;delete physical.bumpScale;
  return new THREE.MeshStandardMaterial({...physical,roughness,metalness,
   ...maps(src),normalScale:new THREE.Vector2(strength,strength)});
 }
 const lam=o=>surface(o);

 const farbig=lam({vertexColors:true});
 /* Fototextur fuer Flaechen in Weltmetern: groesse = Kantenlaenge eines Fotos */
 const fotoBild=new Map();   // am Handy halb so gross und je Bild nur einmal
 const foto=(name,art)=>{const b=FOTO[name][art];if(!klein)return b;const k=name+art;if(!fotoBild.has(k)){const c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(b,0,0,512,512);fotoBild.set(k,new THREE.Source(c));}return fotoBild.get(k);};
 const fotoTex=(name,art,groesse)=>{const q=foto(name,art),t=new THREE.Texture(q.isSource?undefined:q);if(q.isSource)t.source=q;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1/groesse,1/groesse);
  t.anisotropy=renderer.capabilities.getMaxAnisotropy();t.colorSpace=art==='farbe'?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;return t;};
 const echt=(o,spiegel=.5)=>{const m=new THREE.MeshStandardMaterial(Object.assign({roughness:1,metalness:0},o));m.envMapIntensity=spiegel;return m;};
 /* Bodenflaeche: im Maximum als Foto, sonst wie bisher gezeichnet */
 const boden=(name,groesse,tex,relief=1)=>FOTO&&FOTO[name]?echt({vertexColors:true,map:fotoTex(name,'farbe',groesse),normalMap:fotoTex(name,'normal',groesse),roughnessMap:fotoTex(name,'rau',groesse),normalScale:new THREE.Vector2(relief,relief)},.3):lam({map:tex,vertexColors:true});
 const leaves=new Sammler();
 const M=window.StadtModelle,fein=ultra&&!klein?.9:schoen?.45:.2,baeume=[];
 const grid=Float32Array.from({length:65536},L.zufall(.6139));
 function noise(x,y,w,h){
  const a=x*w,b=y*h,i=Math.floor(a),j=Math.floor(b);
  let u=a-i,v=b-j;u*=u*(3-2*u);v*=v*(3-2*v);
  const x0=i&(w-1),x1=(i+1)&(w-1),y0=(j&(h-1))*256,y1=((j+1)&(h-1))*256;
  return (grid[x0+y0]*(1-u)+grid[x1+y0]*u)*(1-v)+(grid[x0+y1]*(1-u)+grid[x1+y1]*u)*v-.5;
 }
 const S=new Sammler();
 const X2=(L.NX-1)*A,Z2=(L.NZ-1)*A;
 const rand=(()=>{let n=Math.floor((welt.seed||0.5)*1e6)+3;return ()=>{n=(n*16807)%2147483647;return n/2147483647;};})();

 /* ===== Himmel, Huegel, Wolken ===== */
 // Himmel am Kamerastandort, damit die Sonne auch im Splitscreen fern bleibt.
 const himmel=new THREE.Group();scene.add(himmel);
 {
  // Cylindrical panorama. Wrap the noise lattice at the meridian, then
  // compress it near the horizon to give the higher cloud deck depth.
  const himmelTex=leinwand(schoen?2048:1024,schoen?1024:512,(g,w,h)=>{
   const rgb=night?[[82,81,161],[58,52,124],[29,34,90],[11,22,58],[8,11,36],[6,9,21]]:abend?[[255,172,111],[254,139,112],[205,91,131],[92,73,146],[38,44,106],[12,21,59]]:
    [[254,238,202],[207,233,255],[149,205,248],[72,156,234],[34,107,204],[19,65,136]];
   const knots=[0,.036,.087,.184,.34,.5],pixels=g.createImageData(w,h),p=pixels.data;
   for(let j=0;j<h;j++){
    const v=Math.max(0,.5-j/h);
    let b=1;while(b<5&&v>knots[b])b++;
    const t=(v-knots[b-1])/(knots[b]-knots[b-1]);
    const sky=rgb[b].map((c,k)=>c*t+rgb[b-1][k]*(1-t));
    const y=Math.log(.04+v)*.72;
    for(let i=0;i<w;i++){
     const x=i/w,o=(j*w+i)*4;
     const shape=noise(x,y,16,8)+.53*noise(x,y,32,16)+.28*noise(x,y,64,32)+.14*noise(x,y,128,64)+.08*noise(x,y,256,128);
     const cover=THREE.MathUtils.smoothstep(shape,.065,.39)*Math.min(1,v*36)*Math.max(0,1-v*2.35);
     const rim=Math.max(0,1.32-shape*2.3);
     const glow=Math.max(0,Math.cos((x-.095)*6.283))**5*Math.exp(-v*10);
     for(let k=0;k<3;k++){
      const cloud=night?[57,67,126][k]:abend?[170+85*rim,74+93*rim,126+20*rim][k]:[217+52*rim,230+32*rim,243+16*rim][k];
      p[o+k]=sky[k]+(cloud-sky[k])*cover+glow*(night?[14,17,28]:abend?[80,52,5]:[32,18,0])[k];
     }
     p[o+3]=255;
    }
   }
   g.putImageData(pixels,0,0);
   if(night){
    const random=L.zufall(.198);
    for(let i=0;i<(ultra?2160:schoen?1300:540);i++){
     const x=random()*w,y=random()*h*.46;
     g.fillStyle='rgba(200,225,255,'+(.21+random()*.68)+')';
     g.fillRect(x,y,random()*1.7,.64+random());
    }
   }
   // Two layers of distant rooftops, behind the navigable streets.
   g.save();g.scale(w/2048,h/1024);
   const skyline=L.zufall(7654);
   for(let layer=0;layer<2;layer++){
    const tint=night?['#414281','#292f60']:abend?['#C37D92','#915F79']:['#a4bfd4','#89a6bf'];
    for(let x=0;x<2048;){
     const width=5+Math.floor(skyline()*18);
     const ridge=10+11*Math.cos(x*Math.PI/128)+13*Math.cos(x*Math.PI/64);
     const roof=Math.floor(497+15*layer-skyline()*27-Math.max(0,ridge)*(1-.5*layer));
     g.fillStyle=tint[layer];g.fillRect(x,roof,width,550-roof);
     g.fillRect(x+2,roof-3,width*.56,4);
     if(skyline()<.18){
      g.fillRect(x+4,roof-14,1,14);
      if(abend){g.fillStyle='#ff8380';g.fillRect(x+4,roof-14,1,1);}
     }
     for(let j=roof+3;j<515;j+=4)for(let k=x+2;k<x+width-1;k+=4){
      if(skyline()<.57)continue;
      g.fillStyle=abend?(skyline()<.5?'#ffcd91aa':'#afd6ff77'):'#eafaff66';
      g.fillRect(k,j,2,1.3);
     }
     x+=width;
    }
   }
   const haze=g.createLinearGradient(0,417,0,517);
   haze.addColorStop(0,HORIZONT+'00');haze.addColorStop(.7,HORIZONT+'66');haze.addColorStop(1,HORIZONT);
   g.fillStyle=haze;g.fillRect(0,417,2048,136);
   g.restore();
  });
  if(hdrOK){
   probe=skyProbe(himmelTex);scene.environment=probe.texture;
   scene.children.find(o=>o.isHemisphereLight).intensity*=night?.8:.38;
  }
  himmelTex.wrapT=THREE.ClampToEdgeWrapping;
  const m=new THREE.Mesh(new THREE.SphereGeometry(790,48,36),
   new THREE.MeshBasicMaterial({map:himmelTex,side:THREE.BackSide,fog:false,depthWrite:false}));
  if(mist||overcast){
   sonne.intensity=mist?1.66:.64;sonne.color.set(mist?'#ffbf7a':'#cadffb');
   const sky=scene.children.find(o=>o.isHemisphereLight);
   sky.color.set(mist?'#ffeacd':'#cee0fa');sky.intensity*=1.22;
   m.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',"outgoingLight=mix(outgoingLight,"+(mist?"vec3(1.,.79,.58),.68":"vec3(.31,.41,.49),.79")+");\n#include <opaque_fragment>");};
  }
  m.renderOrder=9;himmel.add(m);   // zuletzt: nur dort rechnen, wo wirklich Himmel zu sehen ist
  const sonnenbild=leinwand(512,512,(g,w,h)=>{
   const v=g.createRadialGradient(256,256,0,256,256,255);
   for(const [t,f] of [[0,'#ffffee'],[0.14,'#fff6cb'],[0.145,'#ffd182aa'],[0.34,'#ffa75155'],[1,'#ffb45100']])v.addColorStop(t,f);
   g.fillStyle=v;g.fillRect(0,0,w,h);
  });
  const scheibe=new THREE.Sprite(new THREE.SpriteMaterial({map:sonnenbild,fog:false,depthWrite:false}));
  scheibe.position.set(-500,night?145:abend?74:255,350);scheibe.scale.setScalar(night?213:440);
  scheibe.visible=!overcast;if(mist)scheibe.material.opacity=.62;if(night)scheibe.material.color.set('#a8dcff');scheibe.renderOrder=-3;himmel.add(scheibe);
  const HU=new Sammler();const cx=X2/2,cz=Z2/2;
  for(let i=0;i<34;i++){const a=i/34*Math.PI*2+rand()*0.1,r=390+rand()*90,h=16+rand()*26,b=60+rand()*60;
   HU.add(V.huegel,mat(cx+Math.sin(a)*r,-4,cz-Math.cos(a)*r,b,h,b),mischen('#7DA866','#5E8F55',rand()));}
  scene.add(HU.mesh(farbig));
 }
 /* ===== Boden: Gras, Asphalt, Gehwege ===== */
 const grasTex=leinwand(256,256,(g,W,H)=>{g.fillStyle='#7BAE5E';g.fillRect(0,0,W,H);for(let i=0;i<2600;i++){g.fillStyle=zufall()<0.5?'rgba(40,80,20,.18)':'rgba(200,230,140,.16)';g.fillRect(zufall()*W,zufall()*H,2,3);}},[1/6,1/6]);
 // Lobed envelope panels, wicker basket, suspension ropes and burner.
 const balloons=[];
 if(schoen){
  const palettes=[['#eb4255','#ffeec4','#f88141'],['#1179bc','#fff2c0','#23c3b9'],['#593889','#fac340','#ed5999']];
  const rng=L.zufall(41284);
  for(let i=0;i<12;i++){
   const fabric=new Sammler(),detail=new Sammler(),colours=palettes[i%3];
   const shape=[[.8,0],[1.55,1.4],[3.32,3.8],[3.91,5.4],[3.79,6.75],[3.18,7.99],[2,8.85],[.7,9.3],[0,9.36]];
   const at=(k,r)=>{const a=k*Math.PI/16,[radius,h]=shape[r];const d=radius*(k%2?1:.958);return [d*Math.sin(a),h,d*Math.cos(a)];};
   for(let j=0;j<32;j++)for(let r=0;r<shape.length-1;r++){
    const c=r===0||r===7?colours[0]:r===3?'#fff5c3':colours[Math.floor(j/2)%4===0?2:Math.floor(j/2)%2];
    fabric.quad(at(j,r),at(j+1,r),at(j+1,r+1),at(j,r+1),c);
   }
   fabric.add(V.box,mat(0,-1.9,0,1.32,.93,1.32),'#985c38');
   fabric.add(V.box,mat(0,-1.47,0,1.44,.14,1.44),'#482f29');
   for(const x of [-.57,.57])for(const z of [-.57,.57])fabric.add(V.zyl6,mat(x,-.75,z,.035,1.5,.035),'#3c3133');
   detail.add(V.kegel,mat(0,-.52,0,.25,1.22,.25),'#ffb348');
   const airship=fabric.mesh(lam({vertexColors:true,side:THREE.DoubleSide}));
   airship.add(detail.mesh(lam({vertexColors:true})));
   const x=(i%4)*99+8+rng()*32,z=Math.floor(i/4)*111+19+rng()*15,y=15+rng()*13;
   airship.position.set(x,y,z);airship.scale.setScalar(.68+rng()*.51);
   scene.add(airship);balloons.push({airship,x,y,z});
  }
 }
 const asphaltTex=leinwand(768,768,(g,w,h)=>{
  const pix=g.createImageData(w,h),p=pix.data,random=L.zufall(.291);
  for(let i=0;i<w*h;i++){
   const x=i%w/w,y=Math.floor(i/w)/h;
   const grit=random()-.5;
   const c=71+noise(x,y,4,4)*14+noise(x,y,32,32)*13+noise(x,y,128,128)*18+grit*28+(random()<.036?grit*97:0);
   p.set([c,c+4,c+12,255],i*4);
  }
  g.putImageData(pix,0,0);
  for(let i=0;i<9;i++){
   let x=random()*w,y=random()*h;
   g.beginPath();g.moveTo(x,y);
   for(let j=0;j<18;j++){x+=random()*10-3;y+=random()*14-6;g.lineTo(x,y);}
   g.lineWidth=1.6;g.strokeStyle='#10101f63';g.stroke();
  }
 },[1/6,1/6]);
 // Reflect the scene about the road. Project each pavement fragment
 // through the reflected camera, including the roll in fast bends.
 let waterPlane;
 const mirror=schoen&&(!opts.mobil||ultra)?new THREE.WebGLRenderTarget(1,1,{type:hdrOK?THREE.HalfFloatType:THREE.UnsignedByteType}):null;
 const reflected=new THREE.PerspectiveCamera(),clip=[new THREE.Plane(new THREE.Vector3(0,1,0),-.09)];
 const project=new THREE.Matrix4(),look=new THREE.Vector3();
 const reflectRoad={value:false};
 let pavement;
 let spiegelbar=[];
 function wetPass(split=false){
  if(!mirror||(!wet&&camera.position.x>=42))return;
  reflected.copy(camera);
  // Only the opposite bank, bridges and skyline can reflect in the canal.
  // Keep the first render unrestricted while the static shadow map is baked.
  if(!wet&&!renderer.shadowMap.needsUpdate)reflected.layers.set(1);
  camera.getWorldDirection(look).add(camera.position);look.y*=-1;
  reflected.position.y*=-1;
  reflected.up.set(0,1,0).applyQuaternion(camera.quaternion);reflected.up.y*=-1;
  reflected.lookAt(look);reflected.updateMatrixWorld();
  project.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
  const old=renderer.clippingPlanes;
  mirror.setSize(Math.min(split?320:800,Math.ceil(canvas.width*(split?.19:.48))),Math.min(split?360:480,Math.ceil(canvas.height*(split?.38:.48))));
  renderer.clippingPlanes=clip;
  waterPlane.visible=pavement.visible=false;
  if(rain)rain.visible=false;
  /* In der halb so feinen Spiegelung genuegen die groben Figuren */
  const fein=[];for(const z of tribuenen)if(z.nah.visible){fein.push(z);z.nah.visible=false;z.fern.visible=true;}
  const genau=[];for(const p of people)if(p.g.visible&&p.mesh.geometry===p.geo){genau.push(p);p.mesh.geometry=p.fern;}
  /* Was man im nassen Asphalt nicht erkennt, wird dort nicht gezeichnet (ausgemessen:
     kein sichtbarer Unterschied): Fernes im Dunst und ferne Baeume. */
  const fort=[],q=reflected.position;
  /* Steht die Schattenkarte noch aus, entsteht sie in diesem Durchgang: dann alles zeichnen */
  if(!renderer.shadowMap.needsUpdate)for(const p of spiegelbar){if(!p.o.visible)continue;const d=Math.hypot(p.m.x-q.x,p.m.z-q.z)-p.r;if(d>p.weit){p.o.visible=false;fort.push(p.o);}}
  /* Die Strasse liegt unter dem Horizont; die Spiegelung wird an derselben Bildstelle
     abgelesen. Darueber genuegt ein Rand fuer Wellen und Schraeglage. */
  camera.getWorldDirection(look);const neig=look.y/Math.max(.05,Math.hypot(look.x,look.z)),hor=.5-neig/(2*Math.tan(camera.fov*Math.PI/360)),y1=Math.max(1,Math.min(mirror.height,Math.ceil((hor+.24)*mirror.height)));
  mirror.scissorTest=true;mirror.scissor.set(0,0,mirror.width,y1);
  renderer.setRenderTarget(mirror);
  try{renderer.render(scene,reflected);}
  finally{for(const o of fort)o.visible=true;for(const z of fein){z.nah.visible=true;z.fern.visible=false;}for(const p of genau)p.mesh.geometry=p.geo;renderer.setRenderTarget(null);renderer.clippingPlanes=old;waterPlane.visible=pavement.visible=true;if(rain)rain.visible=!reducedMotion.matches;}
 }
 // World-space shower wrapped around each camera. The two drivers see
 // the same drops at the same locations, even when travelling apart.
 const rainTime={value:0};
 let rain;
 if(wet){
  const rng=L.zufall(86427),coords=[];
  for(let i=0;i<(ultra?2160:schoen?1300:540);i++){
   const x=rng()*28,y=rng()*12,z=rng()*28;
   coords.push(x,y,z,x,y,z);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  rain=new THREE.LineSegments(geo,new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{rainTime},
   vertexShader:`
    uniform float rainTime;
    varying float opacity;
    void main(){
     vec3 p=position+vec3(.69,-10.,.15)*rainTime;
     p.xz=mod(p.xz-cameraPosition.xz+14.,28.)-14.+cameraPosition.xz;
     p.y=mod(p.y,12.);
     float d=distance(p,cameraPosition);
     opacity=(.26+.12*sin(rainTime*.54))*smoothstep(1.7,4.,d)*(1.-smoothstep(8.,14.,d))*smoothstep(.2,.8,p.y)*(1.-smoothstep(11.,11.75,p.y));
     float tip=mod(float(gl_VertexID),2.);
     p+=tip*vec3(-.011,.14,-.003);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying float opacity;
    void main(){
     gl_FragColor=vec4(.64,.81,1.,opacity);
     #include <colorspace_fragment>
    }`
  }));
  rain.frustumCulled=false;
  scene.add(rain);
 }
 const road=maximal?echt({map:asphaltTex,vertexColors:true,normalMap:fotoTex('asphalt','normal',2),normalScale:new THREE.Vector2(2.1,2.1),roughnessMap:fotoTex('asphalt','rau',2)},night?.55:.25):surface({map:asphaltTex,vertexColors:true},night?.46:.93,0,night?.22:.56);
 road.onBeforeCompile=shader=>{
  if(maximal){
   shader.uniforms.fotoStrasse={value:fotoTex('asphalt','farbe',1)};
   shader.uniforms.fotoGras={value:fotoTex('gras','farbe',1)};
   shader.fragmentShader='uniform sampler2D fotoStrasse,fotoGras;\n'+shader.fragmentShader;
  }
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 world=vMapUv*6.;
   vec2 grid=abs(mod(world+32.,64.)-32.);
   ${maximal?`/* zwei Massstaebe mischen, damit sich das Foto nicht sichtbar wiederholt */
   vec3 teer=texture2D(fotoStrasse,world/2.).rgb*.55+texture2D(fotoStrasse,world.yx/7.3).rgb*.45;
   diffuseColor.rgb=mix(diffuseColor.rgb,teer,.7);`:''}
   float across=min(grid.x,grid.y),along=max(grid.x,grid.y);
   float lane=smoothstep(6.7,11.,along);
   float track=abs(abs(across-3.45)-.86);
   float wear=exp(-track*track*2.2);
   float edge=smoothstep(5.96,7.,across);
   diffuseColor.rgb*=1.-lane*(.19*wear+.47*edge);
   diffuseColor.rgb*=.87+.28*texture2D(map,world*.027).r;
      float closeRange=1.-smoothstep(14.,55.,distance(cameraPosition.xz,world));
   vec2 roadCoords=grid.x<grid.y?world:world.yx;
   float grit=texture2D(map,world*.79).g;
   float ribbon=abs(fract(roadCoords.x*.37+grit*.065)-.5);
   float tar=smoothstep(.485,.499,ribbon)*smoothstep(.064,.12,texture2D(map,world*.061).g);
   float braking=exp(-track*track*22.)*(1.-smoothstep(12.,24.,along));
   float arc=abs(length(grid-vec2(8.))-4.6);
   float turnWear=exp(-42.*pow(abs(arc-.72),2.))*(1.-smoothstep(7.,10.,along));
   diffuseColor.rgb*=1.-closeRange*(.34*tar+.29*braking+.28*turnWear);
   if(world.x>192.&&along<7.5){
    vec2 p=world*vec2(2.4,4.7);
    p.x+=.5*mod(floor(p.y),2.);
    float tile=fract(sin(dot(floor(p),vec2(17.,71.)))*3817.);
    vec2 seam=abs(fract(p)-.5);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.125,.118)*(.68+.62*tile-.54*smoothstep(.39,.5,max(seam.x,seam.y))),closeRange*.81);
   }
   if(along>7.5&&along<10.){
    vec2 blocks=world*vec2(2.6,4.2);
    blocks.x+=.5*mod(floor(blocks.y),2.);
    vec2 grout=abs(fract(blocks)-.5);
    float joint=smoothstep(.38,.49,max(grout.x,grout.y));
    float stone=fract(sin(dot(floor(blocks),vec2(54.29,17.1)))*36129.);
    float fade=1.-smoothstep(12.,32.,distance(cameraPosition.xz,world));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.142,.135)*(.78+stone*.45-joint*.55),fade);
   }
   if(along>10.&&across>5.32){
    ${maximal?'diffuseColor.rgb=texture2D(fotoGras,world/2.6).rgb*(.62+.5*texture2D(fotoGras,world/11.).g/.29);':'diffuseColor.rgb=vec3(.137,.234,.058)*(.41+5.*texture2D(map,world*.45).g);'}
   }
  `);
  if(wet){
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float ripple=texture2D(map,world*vec2(.28,.65)).g-.067;
    float puddle=smoothstep(.058,.096,texture2D(map,world*.083).r+.007*sin(world.x*1.6)+.006*sin(world.y*.92));
    outgoingLight*=vec3(.59,.71,.88);
    outgoingLight+=vec3(.013,.023,.052)*(.32+puddle);
    #include <opaque_fragment>`);
  }
  if(mirror&&wet){
   shader.uniforms.rainTime=rainTime;
   shader.fragmentShader='uniform float rainTime;\n'+shader.fragmentShader;
   shader.uniforms.reflectRoad=reflectRoad;
   shader.uniforms.pool={value:mirror.texture};
   shader.uniforms.projectRoad={value:project};
   shader.fragmentShader='uniform bool reflectRoad;uniform sampler2D pool;uniform mat4 projectRoad;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(reflectRoad){
    vec4 reflectedPoint=projectRoad*vec4(world.x,0.,world.y,1.);
    vec2 sampleUV=reflectedPoint.xy/reflectedPoint.w*.5+.5;
    vec2 cell=world*1.45;
    float seed=fract(sin(dot(floor(cell),vec2(57.1,12.77)))*38173.);
    float age=fract(seed+rainTime*.96);
    vec2 delta=fract(cell)-.25-.5*fract(vec2(seed*12.3,seed*25.4));
    float wave=1.-smoothstep(.008,.045,abs(length(delta)-age*.28));
    float drop=wave*(1.-age)*puddle*(1.-smoothstep(5.,14.,length(cameraPosition.xz-world)));
    ripple+=drop*.14;
    outgoingLight+=vec3(.12,.19,.26)*drop;
    float rough=.6+.68*(1.-puddle);
    sampleUV+=vec2(ripple*.11,(ripple+.009)*.43)*rough;
    vec3 shine=vec3(0.);
    for(int i=-4;i<=4;i++){
     float u=float(i);
     shine+=texture2D(pool,sampleUV+vec2(sin(u*2.7)*.0015,u*.0048)*rough).rgb*(5.-abs(u))*.04;
    }
    float F=.02+.98*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
    float edgeFade=smoothstep(.0,.055,min(min(sampleUV.x,sampleUV.y),min(1.-sampleUV.x,1.-sampleUV.y)));
    outgoingLight=mix(outgoingLight,shine,F*edgeFade*(.115+.64*puddle));
    }
    #include <opaque_fragment>`);
  }
 };
 const pflasterTex=leinwand(256,256,(g,W,H)=>{g.fillStyle='#BDBAB2';g.fillRect(0,0,W,H);const n=4;for(let y=0;y<n;y++)for(let x=0;x<n;x++){g.fillStyle=mischen('#C9C6BE','#A9A69F',zufall()*0.6);g.fillRect(x*W/n+2,y*H/n+2,W/n-4,H/n-4);}},[1/2.4,1/2.4]);
 const zoneTex=leinwand(256,256,(g,W,H)=>{g.fillStyle='#B98C6E';g.fillRect(0,0,W,H);for(let y=0;y<H;y+=16)for(let x=-((y/16)%2)*16;x<W;x+=32){g.fillStyle=mischen('#C69A7A','#9E6E52',zufall()*0.7);g.fillRect(x+1,y+1,30,14);}},[1/4,1/4]);
 {const g=new Sammler(),gp=new THREE.PlaneGeometry(1,1,24,24).toNonIndexed();g.add(gp,mat(X2/2,-0.05,Z2/2,1400,1400,1,-Math.PI/2,0,0),'#FFFFFF','welt');scene.add(g.mesh(boden('gras',4,grasTex)));
  /* Asphalt in Stuecken: Kreuzungen und Strassen (grosse Dreiecke flackern auf manchen Geraeten) */
  const a=new Sammler(),fl=(x1,z1,x2,z2)=>a.add(V.ebene,mat((x1+x2)/2,0,(z1+z2)/2,x2-x1,z2-z1,1,-Math.PI/2,0,0),'#FFFFFF','welt');
  for(const k of welt.knoten)fl(k.x-H-0.5,k.z-H-0.5,k.x+H+0.5,k.z+H+0.5);
  for(const e of welt.kanten){const p=welt.knoten[e.a],q=welt.knoten[e.b];const n=4;
   for(let i=0;i<n;i++){const t1=H+(A-2*H)*i/n,t2=H+(A-2*H)*(i+1)/n;
    if(e.quer)fl(p.x-H-0.5,p.z+t1,p.x+H+0.5,p.z+t2);else fl(p.x+t1,p.z-H-0.5,p.x+t2,p.z+H+0.5);}}
  /* nach allem, was darauf steht: der aufwendige Asphalt rechnet dann nur sichtbare Pixel */
  pavement=a.mesh(road);pavement.renderOrder=5;scene.add(pavement);}
 const GW=new Sammler(),ZO=new Sammler(),GR=new Sammler();
 const KANTE=0.15;
 function sockel(x1,z1,x2,z2,ziel,farbe){ziel.quader(x1,0,z1,x2,KANTE,z2,farbe||'#FFFFFF','welt');S.quader(x1-0.05,0,z1-0.05,x2+0.05,KANTE-0.01,z2+0.05,'#9A978F');}
 for(const b of welt.bloecke)if(b.art==='normal'){
  sockel(b.x1,b.z1,b.x2,b.z2,GW);
  /* Gaerten im Innenhof */
  GR.quader(b.x1+GEH+L.TIEFE,KANTE,b.z1+GEH+L.TIEFE,b.x2-GEH-L.TIEFE,KANTE+0.02,b.z2-GEH-L.TIEFE,'#FFFFFF');
 }
 /* Rand der Stadt: Gehweg und Wiese */
 {const R=12;sockel(schoen?-11:-H-R,-H-R,-H,Z2+H+R,GW);sockel(X2+H,-H-R,X2+H+R,Z2+H+R,GW);sockel(-H,-H-R,X2+H,-H,GW);sockel(-H,Z2+H,X2+H,Z2+H+R,GW);}

 /* Baumallee und Hecken hinter dem aeusseren Gehweg */
 for(const quer of [true,false])for(const seite of [-1,1]){
  if(quer&&seite<0&&schoen)continue;
  const randPos=seite<0?-H-5:(quer?X2:Z2)+H+5;
  const laenge=quer?Z2:X2;
  for(let i=-1;i<=laenge/8+1;i++){
   const x=quer?randPos:i*8,z=quer?i*8:randPos;
   S.add(V.box,mat(x,0.65,z,quer?2:8,1.1,quer?8:2),'#46774A');
   if(i%2===0)baum(x,z,1.1+rand()*0.8);
   else if(schoen)bank(x-(quer?seite*1.6:0),z-(quer?0:seite*1.6),quer?-seite*Math.PI/2:seite>0?Math.PI:0);
   for(let j=0;j<3;j++){
    const d=seite*(12+rand()*25),r=3+rand()*5;
    const xx=x+(quer?d:j*3),zz=z+(quer?j*3:d);
    for(let n=0;n<3;n++)leaves.add(V.ebene,mat(xx,r*.65,zz,2.1*r,2*r,1,0,1.04*n),['#49765A','#639559','#789F58'][j],[0,0,1,1]);
   }
  }
 }

 /* ===== Markierungen ===== */
 const MK=new Sammler();
 const strich=(x,z,l,b,quer,farbe)=>MK.add(V.ebene,mat(x,0.025,z,quer?b:l,quer?l:b,1,-Math.PI/2,0,0),farbe||'#F4F4F0');
 for(const e of welt.kanten){
  if(e.art!=='strasse')continue;
  const a=welt.knoten[e.a],b=welt.knoten[e.b];
  for(let t=H+3;t<A-H-3;t+=6){const x=e.quer?a.x:a.x+t+1.5,z=e.quer?a.z+t+1.5:a.z;strich(x,z,3,0.15,e.quer);}
  /* Haltelinien an beiden Enden (gestrichelt: Vorfahrt achten) */
  for(const [k,s] of [[a,1],[b,-1]]){
   for(let q=0.3;q<H-0.3;q+=0.9){const off=s*(H+0.4),lat=(e.quer?-1:1)*(q+0.3)*s;
    const x=e.quer?k.x+lat:k.x+off,z=e.quer?k.z+off:k.z+lat;strich(x,z,0.55,0.3,!e.quer);}
  }
  /* Randlinie */
  for(const s of [-1,1]){const x=e.quer?a.x+s*(H-0.4):a.x+A/2,z=e.quer?a.z+A/2:a.z+s*(H-0.4);for(const off of [0,.205])strich(x+(e.quer?s*off:0),z+(e.quer?0:s*off),A-STRx2(),.088,e.quer,'#F9CA56');
   for(const u of [-15,15]){
    const xx=x+(e.quer?-.39*s:u),zz=z+(e.quer?u:-.39*s);
    strich(xx,zz,.78,.42,e.quer,'#242630');
    for(let j=-4;j<=4;j++)strich(xx+(e.quer?0:j*.079),zz+(e.quer?j*.079:0),.33,.034,!e.quer,'#77777a');
   }}
 }
 function STRx2(){return 2*H+0.6;}
 /* Zebrastreifen mit Blinklichtern */
 const BLINK=new Sammler();
 {const kand=welt.kanten.filter(e=>e.art==='strasse');let n=0;
  for(const e of kand){if(n>=5)break;if(rand()<0.6)continue;
   const a=welt.knoten[e.a],b=welt.knoten[e.b];if(a.rund||b.rund)continue;n++;
   const t=H+5;for(let q=-H+0.6;q<H-0.4;q+=1.0){const x=e.quer?a.x+q+0.3:a.x+t,z=e.quer?a.z+t:a.z+q+0.3;MK.add(V.ebene,mat(x,0.026,z,e.quer?0.55:2.6,e.quer?2.6:0.55,1,-Math.PI/2,0,0),'#F4F4F0');}
   for(const s of [-1,1]){const x=e.quer?a.x+s*(H+0.8):a.x+t,z=e.quer?a.z+t:a.z+s*(H+0.8);
    for(let y=0;y<2.6;y+=0.3)S.add(V.zyl,mat(x,KANTE+y+0.15,z,0.07,0.3,0.07),(y/0.3)%2<1?'#111111':'#F4F4F0');
    BLINK.add(V.kugel,mat(x,KANTE+2.85,z,0.22,0.22,0.22),'#FFFFFF');}
  }}
 /* Bodenwellen: gelb-schwarz gestreift, mit weissen Dreiecken davor */
 for(const hb of welt.huckel||[]){
  const n=10;for(let i=0;i<n;i++){const q1=-H+i*(2*H)/n,q2=-H+(i+1)*(2*H)/n,f=i%2?'#1E1E1E':'#F2C230';
   if(hb.quer)S.quader(hb.x+q1,0,hb.z-0.45,hb.x+q2,0.11,hb.z+0.45,f);else S.quader(hb.x-0.45,0,hb.z+q1,hb.x+0.45,0.11,hb.z+q2,f);}
  for(const sd of [-1,1])for(let i=0;i<4;i++){const q=-H+1.2+i*1.6+(sd>0?H:0),a=sd*2.2;
   const x=hb.quer?hb.x+q:hb.x+a,z=hb.quer?hb.z+a:hb.z+q;MK.add(V.kegel4,mat(x,0.026,z,0.35,0.01,0.55,0,hb.quer?0:Math.PI/2,0),'#F4F4F0');}}

 const blinkMat=new THREE.MeshBasicMaterial({color:'#FFB020'});
 if(!BLINK.leer())scene.add(BLINK.mesh(blinkMat));

 /* ===== Fussgaengerzone ===== */
 {const e=welt.zone,a=welt.knoten[e.a],b=welt.knoten[e.b];
  const x1=e.quer?a.x-H:a.x+H,x2=e.quer?a.x+H:b.x-H,z1=e.quer?a.z+H:a.z-H,z2=e.quer?b.z-H:a.z+H;
  ZO.quader(x1,0,z1,x2,0.06,z2,'#FFFFFF','welt');
  /* Poller */
  for(const k of welt.kisten.filter(k=>k.art==='poller')){const lang=e.quer?k.x2-k.x1:k.z2-k.z1;
   for(let q=0.6;q<lang;q+=1.4){const x=e.quer?k.x1+q:(k.x1+k.x2)/2,z=e.quer?(k.z1+k.z2)/2:k.z1+q;
    S.add(V.zyl,mat(x,0.5,z,0.13,1.0,0.13),'#1E1E1E');S.add(V.kugel,mat(x,1.02,z,0.15,0.1,0.15),'#C9A64A');}}
  /* Marktstaende */
  const n=4;for(let i=0;i<n;i++){const t=(i+0.5)/n,cx=e.quer?a.x+(i%2?2.6:-2.6):x1+(x2-x1)*t,cz=e.quer?z1+(z2-z1)*t:a.z+(i%2?2.6:-2.6);
   const f=['#D93B2B','#2E7D32','#1565C0','#F9A825'][i];stand(cx,cz,e.quer,f);}
  for(let i=0;i<3;i++){const t=0.2+i*0.3,cx=e.quer?a.x:x1+(x2-x1)*t,cz=e.quer?z1+(z2-z1)*t:a.z;baum(cx,cz,0.8);}
  if(e.quer){bank(a.x+H-0.8,z1+8,Math.PI/2);bank(a.x-H+0.8,z2-8,-Math.PI/2);}else{bank(x1+8,a.z+H-0.8,Math.PI);bank(x2-8,a.z-H+0.8,0);}
 }
 function stand(x,z,quer,farbe){
  const w=3.2,t=2.0;const sx=quer?t:w,sz=quer?w:t;
  S.quader(x-sx/2,0.06,z-sz/2,x+sx/2,0.95,z+sz/2,'#8D6E4F');
  S.quader(x-sx/2,0.95,z-sz/2,x+sx/2,1.02,z+sz/2,'#A1887F');
  const obst=['#E53935','#FB8C00','#FDD835','#7CB342','#8E24AA'];
  for(let i=0;i<10;i++)S.add(V.kugel0,mat(x+(zufall()-0.5)*sx*0.8,1.1,z+(zufall()-0.5)*sz*0.8,0.13,0.11,0.13),obst[i%5]);
  for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]])S.quader(x+dx*sx/2-0.04,0.06,z+dz*sz/2-0.04,x+dx*sx/2+0.04,2.3,z+dz*sz/2+0.04,'#5D4037');
  /* gestreiftes Dach */
  const streifen=8;for(let i=0;i<streifen;i++){const f=i%2?'#FFFFFF':farbe;
   if(quer)S.quader(x-sx/2-0.2,2.3,z-sz/2+i*sz/streifen,x+sx/2+0.2,2.42,z-sz/2+(i+1)*sz/streifen,f);
   else S.quader(x-sx/2+i*sx/streifen,2.3,z-sz/2-0.2,x-sx/2+(i+1)*sx/streifen,2.42,z+sz/2+0.2,f);}
 }

 /* ===== Fassaden-Materialien ===== */
 const FO=STILE.map(()=>new Sammler()),FE=STILE.map(()=>new Sammler()),FL=[0,1,2,3].map(()=>new Sammler()),ST=new Sammler(),STD=new Sammler();
 const res=ultra&&!klein?4:schoen?2:1,texO=STILE.map(st=>fassadeOben(st,res)),texE=STILE.map(st=>fassadeHaus(st,res)),texL=FL.map((_,i)=>fassadeLaden(abend,i)),texStein=stein('#B9B2A4'),texSteinD=stein('#8F8B85');
 const STOCK=3.1;
 /* Wand mit Kacheln (ganze Achsen) */
 function kachelWand(ziel,ax,az,bx,bz,y1,y2,breite,farbe){const len=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(len/breite));ziel.wand(ax,az,bx,bz,y1,y2,farbe||'#FFFFFF',[0,0,n,(y2-y1)/STOCK]);}
 function block(ziel,x1,z1,x2,z2,y1,y2,breite,farbe,seiten){for(const s of (seiten||[0,1,2,3])){const w=seitenWand(x1,z1,x2,z2,s);kachelWand(ziel,w[0],w[1],w[2],w[3],y1,y2,breite,farbe);}}
 /* Satteldach: First entlang x (ex) oder z */
 const slates=new Sammler();
 function dach(x1,z1,x2,z2,y,h,ex,farbe,giebel){
  const u=.35;
  S.quader(x1-u,y-.118,z1-u,x2+u,y+.012,z2+u,'#4a4240');
  if(ex){const zm=(z1+z2)/2;
   slates.quad([x2+u,y,z1-u],[x1-u,y,z1-u],[x1-u,y+h,zm],[x2+u,y+h,zm],farbe,[0,0,(ex?x2-x1:z2-z1)/3,Math.hypot(h,(ex?z2-z1:x2-x1)/2)/2]);
   slates.quad([x1-u,y,z2+u],[x2+u,y,z2+u],[x2+u,y+h,zm],[x1-u,y+h,zm],farbe,[0,0,(ex?x2-x1:z2-z1)/3,Math.hypot(h,(ex?z2-z1:x2-x1)/2)/2]);
   S.tri([x1,y,z1],[x1,y,z2],[x1,y+h,zm],giebel);S.tri([x2,y,z2],[x2,y,z1],[x2,y+h,zm],giebel);}
  else{const xm=(x1+x2)/2;
   slates.quad([x1-u,y,z1-u],[x1-u,y,z2+u],[xm,y+h,z2+u],[xm,y+h,z1-u],farbe,[0,0,(ex?x2-x1:z2-z1)/3,Math.hypot(h,(ex?z2-z1:x2-x1)/2)/2]);
   slates.quad([x2+u,y,z2+u],[x2+u,y,z1-u],[xm,y+h,z1-u],[xm,y+h,z2+u],farbe,[0,0,(ex?x2-x1:z2-z1)/3,Math.hypot(h,(ex?z2-z1:x2-x1)/2)/2]);
   S.tri([x2,y,z1],[x1,y,z1],[xm,y+h,z1],giebel);S.tri([x1,y,z2],[x2,y,z2],[xm,y+h,z2],giebel);}
 }
 function flachdach(x1,z1,x2,z2,y,farbe){S.quader(x1-0.15,y,z1-0.15,x2+0.15,y+0.5,z2+0.15,farbe||'#D9D2C3');S.quader(x1+0.3,y+0.5,z1+0.3,x2-0.3,y+0.55,z2-0.3,'#6B6F73');}
 function kamin(x,z,y){S.quader(x-0.45,y,z-0.3,x+0.45,y+1.3,z+0.3,'#8A4A35');for(const d of [-0.2,0.2])S.add(V.zyl,mat(x+d,y+1.5,z,0.1,0.4,0.1),'#B5651D');}

 /* ===== Schilder (Atlas) ===== */
 const AG=new Atlas(4096,2048,klein?.5:1);
 const SCH=new Sammler();
 const schildCache={};
 function schild(text,farbe,fg,w,h,icon){const k=text+'|'+farbe+'|'+(fg||'')+'|'+w+'|'+(icon||'');if(schildCache[k])return schildCache[k];
  return schildCache[k]=AG.add(w||512,h||128,(g,W,H)=>{g.fillStyle=farbe;g.fillRect(0,0,W,H);
   g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=6;rund(g,7,7,W-14,H-14,10);g.stroke();
   g.fillStyle=fg||'#FFFFFF';g.textAlign='center';g.textBaseline='middle';
   const s=passend(g,text,W-(icon?H+40:40),'800',H*0.56,SCHRIFT);g.font='800 '+s+'px '+SCHRIFT;
   const tx=icon?W/2+H*0.3:W/2;g.fillText(text,tx,H/2+3);
   if(icon){g.font=(H*0.5)+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';g.fillText(icon,H*0.55,H/2+3);}});}
 /* Strassenschild: weiss, schwarze Schrift, schwarzer Rand */
 const strSchild=name=>schildCache['S|'+name]||(schildCache['S|'+name]=AG.add(384,96,(g,W,H)=>{g.fillStyle='#FFFFFF';g.fillRect(0,0,W,H);g.strokeStyle='#111';g.lineWidth=7;rund(g,6,6,W-12,H-12,8);g.stroke();
  g.fillStyle='#111';g.textAlign='center';g.textBaseline='middle';const s=passend(g,name.toUpperCase(),W-40,'800',52,'Inter, system-ui, sans-serif');g.font='800 '+s+'px Inter, system-ui, sans-serif';g.fillText(name.toUpperCase(),W/2,H/2+2);}));
 /* Flaeche mit Schild (vorn und hinten) */
 function tafel(rect,x,y,z,w,h,ry,beidseitig){SCH.add(V.ebene,mat(x,y,z,w,h,1,0,ry,0),'#FFFFFF',rect);if(beidseitig)SCH.add(V.ebene,mat(x,y,z,w,h,1,0,ry+Math.PI,0),'#FFFFFF',rect);}
 const DREH=[Math.PI,Math.PI/2,0,-Math.PI/2];   // Ebene (+z vorn) zeigt nach Seite s
 const NORM=[[0,-1],[1,0],[0,1],[-1,0]];
 /* Mitte einer Seite eines Rechtecks */
 const seitenMitte=(o,s)=>s===0?[(o.x1+o.x2)/2,o.z1]:s===2?[(o.x1+o.x2)/2,o.z2]:s===1?[o.x2,(o.z1+o.z2)/2]:[o.x1,(o.z1+o.z2)/2];
 const seitenLaenge=(o,s)=>s===0||s===2?o.x2-o.x1:o.z2-o.z1;

 /* ===== Haeuser ===== */
 // Extruded trim, canopies and projecting window ledges on street fronts.
 const spill=[];
 const binding=new THREE.Texture(detailArt.covers||document.createElement("canvas"));binding.colorSpace=THREE.SRGBColorSpace;binding.anisotropy=4;binding.needsUpdate=true;
 const boards=new Sammler(),jackets=new THREE.MeshStandardMaterial({map:binding,emissiveMap:binding,emissive:'#c4b598',emissiveIntensity:.71,roughness:.5});
 const windows=new Sammler(),litWindows=new Sammler(),tourRows=[];
 function frontage(w,top,bay,shop,style,awning=true){
  if(!schoen)return;
  const [x,z,b,d]=w,length=Math.hypot(b-x,d-z);
  const dx=(b-x)/length,dz=(d-z)/length;
  const n=Math.max(1,Math.round(length/bay)),step=length/n;
  const sash=(u,y,width,h,v,seed,angle=0)=>{
   const lit=abend&&Math.sin(x*31+z*13+seed*3.4+y*21)>(night?-.18:.21);
   const i=Math.floor(Math.abs(Math.cos(x*113+z*59+y+seed))*93)%4;
   const lower=lit?0:.5;
   (lit?litWindows:windows).add(V.ebene,mat(x+dx*u-dz*v,y,z+dz*u+dx*v,width,h,1,0,-Math.atan2(dz,dx)+angle),'#ffffff',[i*.25+.004,lower+.009,(i+1)*.25-.004,lower+.491]);
  };
  if(!shop)tourRows.push({x:x+dx*length*.5,z:z+dz*length*.5,dx,dz});
  const bar=(u,y,v,width,h,depth,c,roll=0)=>S.add(V.box,mat(x+dx*u-dz*v,y,z+dz*u+dx*v,width,h,depth,0,-Math.atan2(dz,dx),roll),c);
  const stone='#e7d8c3',metal='#38404b';
  const riverside=x<63&&b<63,oldTown=x>190&&b>190;
  const lintel=oldTown?'#493327':riverside?'#fff5df':'#ccbaa2';
  for(const u of [.22,length-.22]){
   bar(u,top*.5,.135,.087,top,.105,metal);
   for(let h=.52;h<top;h+=1.56)bar(u,h,.136,.126,.069,.147,'#967c58');
  }
  bar(length/2,top-.29,.105,length,.076,.24,lintel);
  bar(length/2,top-.12,.1,length+.2,.21,.23,stone);
  bar(length/2,top+.035,.15,length+.28,.103,.31,metal);
  bar(length/2,STOCK,.09,length,.105,.2,stone);

  // Scalloped strings of bulbs along the cornice.
  if(shop&&top>5.5){
   const spans=Math.max(2,Math.round(length/4));
   const pt=u=>[x+dx*u-dz*.43,top-.49-.56*Math.sin(Math.PI*((u*spans/length)%1)),z+dz*u+dx*.43];
   for(let j=0;j<spans*9;j++){
    const u=j*length/(spans*9),p=pt(u),q=pt((j+1)*length/(spans*9));
    S.quad(p,q,[q[0],q[1]+.027,q[2]],[p[0],p[1]+.027,p[2]],'#21212a');
    GL.add(V.kugel0,mat(p[0],p[1]-.06,p[2],.062,.087,.062),j%3?'#ffde95':'#fffbe5');
   }
  }
  if(night&&shop&&awning){
   const neon=['#8cdeff','#ff6395','#76ffe7','#ff9670'][style%4];
   for(const [y,v] of [[2.28,.94],[top-.25,.12]])GL.add(V.box,mat(x+dx*length/2-dz*v,y,z+dz*length/2+dx*v,length,.056,.06,0,-Math.atan2(dz,dx)),neon);
  }
  const rnd=L.zufall(17+Math.floor(Math.abs(79*x+55*z)));
  const business=!oldTown&&!riverside&&z>124&&shop;
  if(shop&&length>6.4){
   const district=oldTown?'OLD TOWN':riverside?'RIVERSIDE':business?'CITY EAST':'HIGH STREET';
   const colour=oldTown?'#642433':riverside?'#114c59':business?'#183151':'#10383b';
   const emblem=oldTown?'THE FOX':riverside?'THE QUAY':district;
   const offset=.56;
   bar(offset,4.52,.98,.088,.085,1.98,metal);
   for(const v of [.61,1.68])bar(offset,4.31,v,.036,.4,.037,'#b19556');
   bar(offset,3.54,1.15,.106,1.34,1.49,colour);
   for(const y of [2.91,4.18])bar(offset,y,1.15,.135,.041,1.52,'#d7ad64');
   for(const sign of [-1,1]){
    const px=x+dx*(offset+sign*.063)-dz*1.15,pz=z+dz*(offset+sign*.063)+dx*1.15;
    const ry=-Math.atan2(dz,dx)+sign*Math.PI/2;
    tafel(schild(emblem,colour,'#ffe9b2',256,80),px,3.51,pz,1.37,.46,ry);
    tafel(schild('◆  H T  ◆',colour,'#ecc582',160,48),px,3.94,pz,.74,.22,ry);
    tafel(schild('EST. 1896',colour,'#e5bf7c',160,48),px,3.14,pz,.76,.22,ry);
   }
  }
  if(!shop&&x<190&&x>62&&length>6){
   for(let j=0;j<n;j++){
    const u=(j+.715)*step;
    bar(u,.36,.48,step*.42,.41,.62,'#8e624a');
    for(let i=-2;i<=2;i++){
     const a=u+i*step*.082;
     S.add(V.kugel,mat(x+dx*a-dz*.48,.72+.04*Math.sin(i),z+dz*a+dx*.48,.36,.33,.32),i%2?'#4b762f':'#39612f');
     for(let q=0;q<7;q++){
      const along=a+.14*Math.cos(q*2.39),depth=.65+.135*Math.sin(q*2.39);
      S.add(V.kugel0,mat(x+dx*along-dz*depth,.832+.126*Math.sin(q*3.71+i),z+dz*along+dx*depth,.135,.062,.105,.27,q,.48*Math.sin(i+q)),['#436830','#7a943a','#385d2d'][q%3]);
     }
     S.add(V.kugel0,mat(x+dx*a-dz*.71,.96,z+dz*a+dx*.71,.079,.081,.09),j%2?'#e78799':'#f9d879');
    }
   }
  }
  if(business){
   for(let i=0;i<=n;i++)bar(step*i,top/2+1.6,.24,.14,top-3,.35,'#9bafbf');
   for(let y=STOCK+.21;y<top;y+=STOCK)bar(length/2,y,.23,length,.31,.31,'#334756');
  }
  if(oldTown||riverside){
   for(let i=0;i<n;i++){
    const u=(i+.5)*step,h=oldTown?.92:.43;
    for(const sign of [-1,1])bar(u+sign*step*.25,top+h*.47,.11,Math.hypot(step/2,h),.14,.28,stone,-sign*Math.atan2(h,step*.5));
    for(let j=-3;j<=3;j++)bar(u+j*step/8,top+h*(1-Math.abs(j)*.25)*.5,-.05,step*.127,h*(1-Math.abs(j)*.25),.22,oldTown?'#884d40':'#d9b191');
    if(i%2===0){bar(u,top+.13,-.49,.18,1.56,.18,metal);bar(u,top+.86,-.51,1.06,.04,.05,metal);}
   }
  }
  if(ultra&&rnd()<.41){
   const u=length-.46;
   S.add(V.kugel,mat(x+dx*u-dz*.43,top-.79,z+dz*u+dx*.43,.41,.39,.072,-.46,-Math.atan2(dz,dx)),metal);
   bar(u,top-.91,.46,.045,.045,.72,metal);
  }
  if(!shop){
   const u=.36+rnd()*.24;
   for(let i=0;i<(ultra?34:14);i++){
    const y=.32+rnd()*(top-.66),v=u+rnd()*.48+.26*Math.sin(y*2.7);
    const leafSize=.058+rnd()*.058;
    S.add(V.kugel0,mat(x+dx*v-dz*.17,y,z+dz*v+dx*.17,leafSize,leafSize*1.35,.037,.27,-Math.atan2(dz,dx),rnd()*2),['#386235','#52672e','#79944b'][i%3]);
   }
  }
  if(!shop)bar(length/2,.23,.04,length,.28,.1,'#655350');
  for(let i=0;i<n;i++){
   const u=step*(i+.5);
   const yaw=-Math.atan2(dz,dx);
   const detail=(mesh,u,y,v,w,h,d,c)=>mesh.add(V.box,mat(x+dx*u-dz*v,y,z+dz*u+dx*v,w,h,d,0,yaw),c);
   if(!shop){
    const door=u-step*.25,win=u+step*.195;
    // Stone lintels, steps, brass letter plates and shaded porch lamps.
    bar(door,KANTE+.064,.24,step*.315,.13,.5,stone);
    bar(door,2.77,.25,step*.355,.14,.56,stone);
    bar(door,2.87,.26,step*.375,.064,.61,metal);
    for(const side of [-1,1])bar(door+side*step*.14,1.48,.085,.12,2.45,.18,stone);
    const hue=(i+Math.abs(Math.floor(x+z))+style)%5;
    boards.add(V.ebene,mat(x+dx*door-dz*.052,1.455,z+dz*door+dx*.052,step*.275,2.38,1,0,yaw),'#ffffff',[hue*.2+.003,.005,hue*.2+.197,.492]);
    for(const side of [-1,1])bar(door+side*step*.142,1.465,.146,.039,2.37,.07,'#bfac8a');
    bar(door,.289,.27,step*.281,.025,.26,'#59493e');
    sash(win,1.411,step*.388,1.653,.047,i+style);
    bar(win,.54,.11,step*.43,.105,.25,stone);
    bar(door,2.61,.39,.2,.17,.2,metal);
    detail(abend?GL:S,door,2.48,.39,.175,.18,.175,'#ffdb93');
    if(abend)spill.push([x+dx*door,z+dz*door,yaw,2.43,2.7,'#ffae56']);
   }else{
    // Framed glass, deep plinths and a gilded cornice.
    const paint=['#123f39','#781e32','#15354a','#64332a'][style%4];
    for(const side of [-1,1]){
     const post=u+side*(step/2-.095);
     bar(post,1.5,.098,.18,2.76,.21,paint);
     bar(post,.38,.14,.19,.4,.29,metal);
     bar(post,2.32,.14,.19,.09,.3,'#ceaa68');
    }
    bar(u,2.99,.115,step,.2,.23,paint);
    detail(GL,u,2.91,.236,step,.035,.04,'#d7ad6a');
    if(abend)spill.push([x+dx*u,z+dz*u,yaw,1.4,step*1.6,'#ffba70',true]);
   }
   for(let y=STOCK;y+2.6<top;y+=STOCK){
    const bayWindow=ultra&&!shop&&y===STOCK&&(style+i)%3===2;
    if(bayWindow){
     const w=step*.36;
     bar(u,y+1.55,.238,w,1.98,.49,'#52423a');
     for(const h of [.53,2.573])bar(u,y+h,.317,w+.22,.118,.79,stone);
     sash(u,y+1.55,w,1.95,.49,style+i+y);
     for(const side of [-1,1]){
      bar(u+side*w*.5,y+1.55,.5,.083,2.01,.102,stone);
      sash(u+side*(w*.5+.005),y+1.55,.476,1.918,.247,i,side*Math.PI/2);
     }
    }else sash(u,y+1.55,step*.365,1.967,.042,style+i+y);
    if(ultra){
     for(let j=-3;j<=3;j++)bar(u+j*step*.057,y+2.697,.057,step*.055,.154,.134,j%2?'#bca992':'#d7c6ad',-.042*j);
     for(const side of [-1,1])bar(u+side*step*.147,y+.383,.125,.116,.169,.185,stone);
    }
    // Raised reveals, a stepped sill and local styles along the river and in the old town.
    for(const side of [-1,1]){
     bar(u+side*step*.193,y+1.55,.064,.109,1.975,.149,stone);
     if(riverside){
      const offset=u+side*step*.262;
      bar(offset,y+1.55,.084,step*.095,1.93,.085,'#386468');
      for(const h of [.72,1.52,2.38])bar(offset,y+h,.135,step*.099,.066,.049,'#244649');
     }else if(oldTown){
      bar(u+side*step*.345,y+1.55,.067,.135,2.96,.14,lintel);
      bar(u+side*step*.42,y+1.53,.057,.118,2.84,.119,lintel,side*.206);
     }
    }
    if(oldTown)bar(u,y+.15,.085,step,.18,.17,lintel);
    if(ultra){
     bar(u,y+1.55,.058,.048,1.92,.1,stone);
     bar(u,y+1.55,.059,step*.35,.059,.11,stone);
     bar(u,y+2.67,.074,.204,.214,.19,lintel);
    }
    bar(u,y+.51,.103,step*.43,.105,.24,stone);
    bar(u,y+2.56,.075,step*.432,.132,.16,stone);
    if(y===STOCK&&(!shop||i===0)&&(style+i)%4===1){
     const width=step*.57;
     bar(u,y+.45,.39,width,.145,.84,stone);
     for(const dy of [.59,1.32])bar(u,y+dy,.77,width,.048,.045,metal);
     for(let j=-4;j<=4;j++)bar(u+width*j/8,y+.95,.77,.037,.77,.037,metal);
     for(const side of [-1,1])bar(u+side*width*.5,y+1.32,.4,.045,.045,.77,metal);
    }
    if((!shop||i===0)&&(i+style)%4===0){
     bar(u,y+.645,.166,step*.34,.18,.21,'#704833');
     for(let j=-2;j<=2;j++){
      const xx=u+step*j*.064;
      S.add(V.kugel0,mat(x+dx*xx-dz*.2,y+.79,z+dz*xx+dx*.2,.24,.185,.24),'#527342');
      bar(xx,y+.89,.302,.13,.1,.152,j%2?'#f46562':'#ffd89c');
     }
    }
   }
   if(shop&&awning){
    const c=['#295344','#ac4134','#19445c','#934132'][style%4];
    const g=mat(x+dx*u,2.77,z+dz*u,1,1,1,0,-Math.atan2(dz,dx));
    for(let j=0;j<10;j++){
     const tint=j%2?'#fff0c7':c;
     S.add(V.box,g.clone().multiply(mat((j-4.5)*step/10,-.12,.46,step/10,.055,1.02,.31)),tint);
     S.add(V.box,g.clone().multiply(mat((j-4.5)*step/10,-.35,.93,step/10,.16,.054)),tint);
    }
   }
  }
 }
 // A four-metre display bay. Reuse its meshes along the street, including the backlit interior.
 const roundFruit=new THREE.SphereGeometry(1,11,8);
 const rooms=new Map(),displays=[],patrons=[];
 const palette=['#b94832','#edb555','#578271','#3d5c74','#f9d79c','#79384a'];
 function showroom(kind,door,variant){
  const key=kind+door+variant;
  if(rooms.has(key))return rooms.get(key);
  const room=new THREE.Group(),stock=new Sammler(),shell=new Sammler(),lights=new Sammler();
  const rnd=L.zufall(536+variant*739+kind.length),oak='#985436',brass='#e6b968',ivory='#ffefd2',dark='#312626';
  const box=(x,y,z,w,h,d,c,b=stock)=>b.add(V.box,mat(x,y,z,w,h,d),c);
  const ball=(x,y,z,w,h,d,c,roll=0)=>stock.add(ultra&&!spar?roundFruit:spar?V.kugel0:V.kugel,mat(x,y,z,w,h,d,0,0,roll),c);
  const rod=(x,y,z,r,h,c,b=stock)=>b.add(V.zyl,mat(x,y,z,r,h,r),c);
  const trim=['#153d39','#63343a','#243949'][variant];
  const title={bakery:'BREAD & PASTRY',bookshop:'BOOKS',flowers:'BLOOMS',cafe:'COFFEE',pizza:'PIZZA',supermarket:'FRESH',chemist:'HEALTH',toys:'TOYS',sports:'SPORT'}[kind]||'';
  const backdrop=leinwand(ultra&&!spar?768:384,ultra&&!spar?512:256,(g,w)=>{
   g.scale(w/768,w/768);
   g.fillStyle=trim;g.fillRect(0,0,768,512);
   for(let j=0;j<4;j++){
    const y=245+j*75;
    g.fillStyle='#160f17';g.fillRect(0,y-68,768,68);
    for(let x=14;x<750;){
     const a=8+rnd()*17,h=31+rnd()*30;
     g.fillStyle=palette[Math.floor(rnd()*6)];g.fillRect(x,y-h,a,h);
     g.fillStyle='#ffdc96';g.fillRect(x+1,y-h+6,a-2,2);
     if(kind!=='bookshop'){g.fillStyle=ivory;g.fillRect(x+2,y-h*.7,a-4,h*.3);}
     x+=a+3;
    }
    g.fillStyle='#c08756';g.fillRect(0,y,768,5);
   }
   for(let x=0;x<=768;x+=192){g.fillStyle='#4a2d21';g.fillRect(x,165,10,347);}
   g.fillStyle='#ffe2a1';g.font='bold 43px Georgia';g.textAlign='center';g.fillText(title,384,119);
   for(const y of [51,151])g.fillRect(90,y,588,2);
   for(const x of [165,600]){
    const halo=g.createRadialGradient(x,151,1,x,151,260);
    halo.addColorStop(0,'#ffd68a99');halo.addColorStop(1,'#ffb76200');g.fillStyle=halo;g.fillRect(0,0,768,512);
   }
  });
  const layer={bakery:0,bookshop:1,cafe:2,flowers:3,market:4,press:5,pizza:6,chemist:7,supermarket:8,sweets:0}[kind];
  if(layer!=null&&detailArt.shops){
   const img=detailArt.shops,c=backdrop.image,g=c.getContext('2d'),w=img.width/3,h=img.height/3;
   const margin=variant===1?.058:.025;
   g.save();
   if(variant===2){g.translate(c.width,0);g.scale(-1,1);}
   g.drawImage(img,(layer%3+margin)*w,(Math.floor(layer/3)+margin)*h,w*(1-margin*2),h*(1-margin*2),0,0,c.width,c.height);
   g.restore();
  }
  const back=new THREE.Mesh(new THREE.PlaneGeometry(4,2.95),spar?new THREE.MeshStandardMaterial({map:backdrop,emissiveMap:backdrop,emissive:'#dbb98b',roughness:.8,...maps(null),normalScale:new THREE.Vector2(0,0)}):surface({map:backdrop,emissiveMap:backdrop,emissive:'#dbb98b'},.8));
  back.position.set(0,1.625,-1.89);room.add(back);
  for(const s of [-1,1]){
   box(1.984*s,1.55,-.94,.035,3.1,1.9,trim,shell);
   for(let j=0;j<6;j++){
    box(1.948*s,1.1,-.18-.297*j,.031,1.88,.014,'#63402d',shell);
   }
   for(const y of [.39,.53,1.97,2.1])box(s*1.953,y,-.883,.039,.037,1.79,oak,shell);
   box(1.78*s,1.55,0,.09,2.95,.16,trim,shell);
   box(1.73*s,1.52,.083,.021,2.6,.02,brass,shell);
   rod(1.13*s,2.78,-.91,.013,.64,dark,shell);
   shell.add(V.kegel,mat(1.13*s,2.45,-.91,.255,.26,.255),brass);
   rod(1.13*s,2.32,-.91,.24,.048,'#fff1c1',lights);
  }
  box(0,3,-.93,4,.2,1.9,oak,shell);
  box(0,.15,-.93,4,.04,1.9,oak,shell);
  box(0,2.26,0,4,.075,.15,trim,shell);
  for(let i=-4;i<=4;i++)box(.37*i,2.57,0,.027,.57,.07,brass,shell);
  if(door){
   box(0,1.3,-.22,1.32,2.25,.1,trim,shell);
   box(0,1.57,-.16,1.09,1.35,.04,'#273437',shell);
   for(const s of [-1,1])box(s*.69,1.3,-.08,.12,2.28,.34,trim,shell);
   for(let j=0;j<3;j++)box((j-1)*.34,1.57,-.125,.025,1.34,.04,brass,shell);
   box(0,1.62,-.12,1.1,.033,.04,brass,shell);
   rod(.49,1.13,-.035,.029,.42,brass,shell);
  }
  const plant=(x,y,z,h)=>{
   rod(x,y+h*.17,z,h*.18,h*.34,'#c37049');rod(x,y+h*.32,z,h*.2,h*.06,'#e49765');
   for(let i=-3;i<=3;i++){
    const a=i*.34;
    ball(x+a*h*.19,y+h*.56,z+Math.cos(i)*h*.1,h*.069,h*.32,h*.074,i%2?'#68934c':'#284e36',-a*.8);
    const fx=x+a*h*.28,fy=y+h*(.92-Math.abs(a)*.23+rnd()*.083),fz=z+h*(.09+.085*Math.sin(i));
    const petal=['#f4ae29','#ce3654','#fff4de','#ff8664'][Math.floor(rnd()*4)];
    if(ultra){
     for(let k=0;k<6;k++){
      const t=k*Math.PI/3;
      stock.add(ultra?V.kugel:V.kugel0,mat(fx+Math.cos(t)*h*.063,fy+Math.sin(t)*h*.064,fz,h*.058,h*.044,h*.052,0,0,t),petal);
     }
     ball(fx,fy,fz+h*.042,h*.045,h*.044,h*.046,'#f8c059');
    }else ball(fx,fy,fz,h*.104,h*.11,h*.108,petal);
   }
  };
  if(door){for(const s of [-1,1])plant(s*1.17,.18,-.56,1.38);}
  else if(kind==='cafe'||kind==='pizza'){
   rod(0,.59,-.84,.064,.85,dark);rod(0,1,-.84,.64,.082,oak);
   for(const s of [-1,1]){
    rod(.35*s,1.07,-.63,.118,.025,ivory);rod(.35*s,1.14,-.63,.074,.13,ivory);
    rod(.35*s,1.208,-.63,.063,.006,dark);plant(1.47*s,.18,-1,1.35);
    box(.85*s,.505,-.85,.54,.089,.5,oak);box(.85*s,.347,-.85,.11,.37,.12,dark);
    box(1.108*s,.765,-.85,.06,.567,.48,oak);box(1.067*s,.789,-.85,.05,.444,.43,trim);
    box(.85*s,.574,-.85,.48,.067,.441,trim);
   }
   plant(0,1.04,-.94,.33);
  }else{
   box(0,.47,-.65,3.56,.62,.9,oak);
   for(let i=-2;i<=2;i++)box(.69*i,.47,-.19,.62,.46,.05,trim);
   for(let j=0;j<2;j++){
    const y=.83+j*.56,z=-.48-j*.63;
    box(0,y-.06,z,3.54,.1,.61,'#d2965d');
    box(0,y-.04,z+.306,3.55,.027,.024,brass);
    for(const s of [-1,1])box(s*1.62,1,z,.05,.79,.07,brass);
    if(kind==='flowers'){for(let i=-2;i<=2;i++)plant(i*.649,y,z,.48+rnd()*.46);}
    else if(kind==='bookshop'||kind==='press'||kind==='chemist'){
     for(let i=0;i<27;i++){
      const x=(i-13)*.116,h=.24+rnd()*.225;
      box(x,y+h/2,z,.108,h,.255,palette[Math.floor(rnd()*6)]);
      box(x,y+h-.064,z+.13,.088,.022,.01,ivory);
      if(ultra)box(x,y+.045,z+.13,.085,.014,.01,brass);
     }
    }else if(kind==='bakery'||kind==='sweets'){
     for(let i=-3;i<=3;i++){
      const x=i*.46;
      rod(x,y+.022,z,.218,.04,ivory);
      if((i+j+variant)%3===0){
       rod(x,y+.124,z,.188,.164,'#763921');rod(x,y+.211,z,.196,.035,ivory);
       rod(x,y+.116,z,.19,.016,'#ffc1b3');
       for(let k=0;k<5;k++)ball(x+Math.cos(k*1.257)*.125,y+.255,z+Math.sin(k*1.257)*.125,.039,.045,.039,'#d33238');
      }else{
       ball(x,y+.138,z,.211,.128,.18,i%2?'#d78533':'#f3b964');
       for(let k=-1;k<=1;k++)ball(x+k*.085,y+.219,z+.093,.019,.053,.054,'#ffe0a2',-.48);
      }
     }
    }else if(kind==='laundry'){
     for(let i=-2;i<=2;i++){
      box(.59*i,y+.275,z,.565,.54,.39,ivory);
      stock.add(V.zyl,mat(.59*i,y+.264,z+.21,.212,.04,.212,Math.PI/2),dark);
      ball(.59*i,y+.264,z+.23,.17,.17,.024,'#729498');
     }
    }else if(kind==='phones'||kind==='shoes'){
     for(let i=-3;i<=3;i++){
      const x=.44*i,c=palette[(i+3+j)%6];
      if(kind==='phones'){
       box(x,y+.155,z,.164,.31,.05,dark);box(x,y+.16,z+.031,.147,.271,.012,c);
      }else{
       ball(x,y+.06,z,.192,.049,.091,ivory);ball(x-.045,y+.14,z,.126,.104,.082,c,-.44);
       ball(x+.061,y+.091,z,.129,.054,.084,c);
      }
     }
    }else if(kind==='supermarket'||kind==='market'){
     for(let k=0;k<3;k++)for(let i=0;i<15;i++){
      const bin=Math.floor(i/5),xc=(i-7)*.208+(bin-1)*.067+.034*(rnd()-.5),yc=y+.092+k*.112+.032*rnd(),zc=z-k*.127+.031*rnd();
      const fruit=['#e68810','#bf2d21','#94b139'][bin];
      const tone=mischen(fruit,'#592610',rnd()*.32);
      ball(xc,yc,zc,.097,.083+.02*rnd(),.104,tone);
      if(bin===2)ball(xc+.011,yc+.066,zc,.067,.067,.062,tone);
      if(ultra&&bin!==0)box(xc,yc+(bin===2?.14:.093),zc,.011,.036,.011,'#5d482b');
     }
     for(const side of [-1,1])box(side*.55,y+.109,z,.028,.25,.497,oak);
    }else{
     for(let i=-3;i<=3;i++){
      const x=i*.45,c=palette[(i+3+j+variant)%6];
      if(kind==='sports'){ball(x,y+.19,z,.19,.19,.19,c);rod(x,y+.19,z,.192,.019,ivory);}
      else{box(x,y+.17,z,.38,.34,.33,c);box(x,y+.17,z,.055,.35,.34,ivory);box(x,y+.274,z,.39,.042,.34,brass);}
     }
    }
    if(ultra)for(let i=-1;i<=1;i++){
     box(i*1.14,y+.012,z+.254,.17,.099,.022,dark);
     box(i*1.14,y+.02,z+.267,.11,.012,.008,ivory);
    }
   }
  }
  if(!door){
   if(kind==='bakery'){
    for(let i=-2;i<=2;i++){
     for(let j=-3;j<=3;j++)ball(i*.66+j*.047,.99-.009*j*j,-.225+.009*j*j,.059,.095-.016*Math.abs(j),.068,j%2?'#d88735':'#f3b354',-.24*j);
    }
    rod(1.11,1.536,-.91,.209,.31,'#633121');rod(1.11,1.68,-.91,.224,.19,'#ffded3');
    for(let i=0;i<9;i++)ball(1.11+.19*Math.cos(i*.7),1.79,-.91+.19*Math.sin(i*.7),.051,.062,.051,'#c93244');
   }
   if(kind==='bookshop'||kind==='press'){
    const books=new Sammler();
    for(let i=-2;i<=2;i++){
     const x=i*.67,slot=(i+2+variant)%5,h=.459+.053*rnd();
     box(x,.835+h*.5,-.168,.367,h,.052,'#352623');
     books.add(V.ebene,mat(x,.835+h*.5,-.139,.365,h,1),'#ffffff',[.2*slot+.003,.504,.2*slot+.197,.995]);
    }
    if(detailArt.covers)room.userData.books=books.mesh(jackets);
   }
   if(kind==='market'||kind==='supermarket'){
    for(let i=-2;i<=2;i++){
     for(let j=0;j<3;j++)box(i*.67,.851+j*.062,-.158,.62,.045,.032,oak);
     for(let j=-2;j<=2;j++){
      ball(i*.67+j*.102,1.04,-.23,.063,.071,.061,['#f19729','#cb2829','#9bc142'][Math.abs(i)]);
      ball(i*.67+j*.102+.023,1.11,-.23,.046,.017,.024,'#376d36',.58);
     }
    }
   }
  }
  if(!door){
   const names={bakery:['Sourdough','Croissants','Brioche'],bookshop:['Fiction','New titles','Classics'],flowers:['Roses','Wildflowers','Lilies'],market:['Oranges','Apples','Pears'],press:['Daily','Weekend','Travel'],supermarket:['Fresh fruit','Local','Organic'],chemist:['Care','Health','Beauty']};
   if(names[kind]){
    const card=leinwand(768,112,(g,w,h)=>{
     g.fillStyle='#153331';g.fillRect(0,0,w,h);
     for(let i=0;i<3;i++){
      const x=i*256;
      g.strokeStyle='#e2bc78';g.lineWidth=3;g.strokeRect(x+6,6,244,100);
      g.fillStyle='#fff4d5';g.textAlign='center';g.font='italic bold 36px Georgia';g.fillText(names[kind][i],x+128,51,222);
      g.fillStyle='#e6bb76';g.font='bold 25px Georgia';g.fillText('—  £'+(2+i+variant)+'.50  —',x+128,86);
     }
    });
    const tags=new Sammler();
    for(let i=0;i<3;i++){
     tags.add(V.ebene,mat((i-1)*1.12,.781,-.108,.484,.211,1,-.15),'#ffffff',[i/3,0,(i+1)/3,1]);
     box((i-1)*1.12,.777,-.143,.506,.227,.028,brass);
    }
    const label=tags.mesh(new THREE.MeshBasicMaterial({map:card}));room.userData.cards=label;
   }
   if(kind==='cafe'||kind==='pizza'){
    {
     const top=1.087;
     rod(.148,top,-.54,.133,.021,ivory);
     ball(.148,top+.036,-.54,.09,.028,.083,'#a05a2c');
     for(let j=0;j<6;j++)ball(.148+.058*Math.cos(j),top+.058,-.54+.049*Math.sin(j),.012,.011,.012,dark);
    }
   }
   if(kind==='market'||kind==='supermarket'){
    for(let i=-2;i<=2;i++)for(let j=0;j<6;j++){
     const a=j*1.04;
     ball(i*.659+.16*Math.cos(a),1.019+.1*rnd(),-.335+.107*Math.sin(a),.045,.102,.018,j%2?'#467444':'#759847',a);
    }
   }
  }
  for(const side of [-1,1]){
   for(let i=0;i<4;i++)box(side*1.784,.25+i*.045,.096,.137,.025,.048,i%2?trim:brass,shell);
   box(side*1.784,1.27,.086,.035,1.79,.084,trim,shell);
  }
  // Local warm fill and falloff inside the window, independent of street shadows.
  const inside=surface({vertexColors:true},.71);
  inside.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 retail;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nretail=position;');
   shader.fragmentShader='varying vec3 retail;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float grain=fract(sin(dot(floor(retail*320.),vec3(19.2,46.6,14.4)))*3741.6);
    float pool=1.-smoothstep(.0,1.25,abs(abs(retail.x)-1.12));
    float bounce=(.235+.225*pool+.30*max(0.,normal.y))*(.91+.18*grain);
    float occlusion=1.-.38*exp(-abs(retail.y-.833)*27.)-.28*exp(-abs(retail.y-1.39)*25.);
    diffuseColor.rgb*=occlusion;
    if(retail.y<.81)diffuseColor.rgb*=.87+.09*sin(retail.y*218.+sin(retail.x*3.)*4.);

    outgoingLight=diffuseColor.rgb*vec3(1.,.785,.58)*bounce+outgoingLight*.58;
    #include <opaque_fragment>`);
  };
  room.add(shell.mesh(inside),lights.mesh(new THREE.MeshBasicMaterial({vertexColors:true})));
  const goods=stock.mesh(inside);room.add(goods);
  rooms.set(key,room);return room;
 }
 const glassNoise=leinwand(256,256,(c,w,h)=>{
  c.fillStyle='#eee';c.fillRect(0,0,w,h);
  const rnd=L.zufall(876);
  for(let i=0;i<460;i++){c.fillStyle=i%3?'#97979730':'#ffffff77';c.fillRect(w*rnd(),h*rnd(),1+rnd()*2,1+rnd()**8*60);}
 });
 const pane=surface({transparent:true,opacity:.085,map:glassNoise,color:'#b3d5db',depthWrite:false},.12,.06,.008);
 pane.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
   vec3 cell=floor(vec3(vMapUv.xy,0.)*120.);
   float dirt=fract(sin(dot(cell,vec3(.79,91.74,16.3)))*4573.);
   diffuseColor.a+=.31*grazing*grazing+.042*dirt;
   #include <opaque_fragment>`);
 };
 const glazing=new Sammler();
 function shopWall(o,target,x,z,b,d,low,top,bay,tint){
  if(!schoen)return kachelWand(target,x,z,b,d,low,top,bay,tint);
  const len=Math.hypot(b-x,d-z),n=Math.max(1,Math.round(len/bay)),yaw=-Math.atan2(d-z,b-x);
  const kind=o.ort||({'NEWSAGENT':'press','GREENGROCER':'market','SHOES':'shoes','PHONES':'phones','LAUNDERETTE':'laundry','ICE CREAM':'sweets'}[o.schild]||'gifts');
  for(let i=0;i<n;i++){
   const door=n>1&&i===Math.floor(n/2),f=(i+.5)/n;
   const room=new THREE.Group();
   room.position.set(x+(b-x)*f,0,z+(d-z)*f);
   room.rotation.y=yaw;room.scale.x=len/n/4;room.updateMatrix();
   // Instance the permanent shell, and cull the merchandise independently.
   room.userData={kind,door};
   const template=showroom(kind,door,(i+o.id)%3);
   if(!template.userData.transforms)template.userData.transforms=[];
   template.userData.transforms.push(room.matrix);
   room.add(template.children[3].clone());
   for(const prop of ['cards','books'])if(template.userData[prop])room.add(template.userData[prop].clone());
   scene.add(room);displays.push(room);
   if(!door&&/^(cafe|pizza)$/.test(kind))patrons.push(room);
   for(const s of [-1,1]){
    const width=door?1.07:1.8;
    glazing.add(V.ebene,room.matrix.clone().multiply(mat(s*(door?1.23:.9),1.25,.015,width,2,1)),'#ffffff');
   }
  }
 }

 function reihenhaus(o){
  const st=STILE[o.stil%STILE.length],s=o.seiten[0],laengsX=s===0||s===2;
  const tief=Math.min(9,(laengsX?o.z2-o.z1:o.x2-o.x1));
  let x1=o.x1,z1=o.z1,x2=o.x2,z2=o.z2;
  if(s===0)z2=z1+tief;if(s===2)z1=z2-tief;if(s===3)x2=x1+tief;if(s===1)x1=x2-tief;
  const stock=o.typ==='laden'?2:(o.stil%3===0?3:2),hoehe=stock*STOCK;
  const len=laengsX?x2-x1:z2-z1,n=Math.max(2,Math.round(len/4.4)),bay=len/n;
  /* Erdgeschoss */
  const w=seitenWand(x1,z1,x2,z2,s);
  frontage(w,hoehe,bay,o.typ==='laden',o.stil);
  if(o.typ==='laden'){shopWall(o,FL[/news|book/i.test(o.schild)?0:o.stil%3],w[0],w[1],w[2],w[3],0,STOCK,bay*1.0,mischen('#FFFFFF',['#2E7D32','#1565C0','#B71C1C','#37474F','#6A1B9A'][o.stil%5],0.55));}
  else kachelWand(FE[o.stil%STILE.length],w[0],w[1],w[2],w[3],0,STOCK,bay);
  block(FO[o.stil%STILE.length],x1,z1,x2,z2,STOCK,hoehe,bay,null,[0,1,2,3]);
  block(FO[o.stil%STILE.length],x1,z1,x2,z2,0,STOCK,bay,null,[0,1,2,3].filter(q=>q!==s));
  dach(x1,z1,x2,z2,hoehe,2.6,laengsX,st.dach,st.wand);
  for(let i=1;i<n;i++){const t=i/n;const kx=laengsX?x1+len*t:(x1+x2)/2,kz=laengsX?(z1+z2)/2:z1+len*t;kamin(kx,kz,hoehe+1.6);}
  if(o.typ==='laden'){const [mx,mz]=seitenMitte({x1,z1,x2,z2},s),[nx,nz]=NORM[s];
   tafel(schild(o.schild,['#1F3A4D','#3E2723','#0F3B2E','#4A148C','#263238'][o.stil%5]),mx+nx*.49,STOCK+0.45,mz+nz*.49,Math.min(len-0.6,6),1.1,DREH[s]);}
 }
 function eckhaus(o){
  const st=STILE[o.stil%STILE.length],m=0.0,x1=o.x1,z1=o.z1,x2=o.x2,z2=o.z2;
  const stock=3,hoehe=stock*STOCK;
  for(const s of [0,1,2,3]){const w=seitenWand(x1,z1,x2,z2,s);
   if(o.seiten.includes(s))frontage(w,hoehe,4.8,o.stil%2===0,o.stil);
   if(o.seiten.includes(s)&&o.stil%2===0)shopWall(o,FL[o.stil%3],w[0],w[1],w[2],w[3],0,STOCK,4.8,mischen('#FFFFFF','#37474F',0.4));
   else kachelWand(o.seiten.includes(s)?FE[o.stil%STILE.length]:FO[o.stil%STILE.length],w[0],w[1],w[2],w[3],0,STOCK,4.6);}
  block(FO[o.stil%STILE.length],x1,z1,x2,z2,STOCK,hoehe,4.6);
  dach(x1,z1,x2,z2,hoehe,3.2,o.stil%2===0,st.dach,st.wand);
  if(o.stil%2===0)kamin(x1+3,(z1+z2)/2,hoehe+2.2);else kamin((x1+x2)/2,z1+3,hoehe+2.2);
 }

 /* ===== Orte ===== */
 const ortFarbe=id=>(welt.orte[id]&&welt.orte[id].farbe)||'#333';
 /* grosses Schild an allen Strassenseiten + Ausleger an der Ecke */
 function ortSchilder(o,O,y,breite){
  for(const s of o.seiten){const [mx,mz]=seitenMitte(o,s),[nx,nz]=NORM[s];
   tafel(schild(O.schild,O.farbe,'#FFFFFF',640,128),mx+nx*.32,y,mz+nz*.32,Math.min(seitenLaenge(o,s)-1.2,breite||9),1.8,DREH[s]);}
  /* Ausleger quer zur Strasse, gut sichtbar beim Heranfahren */
  for(const s of o.seiten){const [nx,nz]=NORM[s],k=o.ecke?welt.knoten[o.knoten]:null;let ax,az;
   if(s===0||s===2){az=s===0?o.z1:o.z2;ax=k?(Math.abs(o.x1-k.x)<Math.abs(o.x2-k.x)?o.x1+0.9:o.x2-0.9):(o.x1+o.x2)/2;}
   else{ax=s===1?o.x2:o.x1;az=k?(Math.abs(o.z1-k.z)<Math.abs(o.z2-k.z)?o.z1+0.9:o.z2-0.9):(o.z1+o.z2)/2;}
   if(!k){ax+=nz*4.85;az-=nx*4.85;}
   const ry=DREH[s]+Math.PI/2,px=ax+nx*1.25,pz=az+nz*1.25;
   S.quader(ax+nx*0.05-0.05,4.6,az+nz*0.05-0.05,px+nx*1.3+0.05,4.7,pz+nz*1.3+0.05,'#2B2B2B');
   tafel(schild(O.kurz||O.schild,O.farbe,'#FFFFFF',512,128),px+nx*0.65,3.95,pz+nz*0.65,2.6,0.75,ry,true);
  }
 }
 function auslage(id){
  if(id==='bakery')return 3;
  if(['cafe','pizza','hotel'].includes(id))return 1;
  if(['flowers','pool','museum','school','sports'].includes(id))return 2;
  return 0;
 }
 function ortBauen(o){
  const O=welt.orte[o.ort],f=O.farbe;
  const x1=o.x1,z1=o.z1,x2=o.x2,z2=o.z2,cx=(x1+x2)/2,cz=(z1+z2)/2;
  const front=o.seiten[0];
  if(O.modell==='laden'||O.modell==='markt'){
   const st=STILE[(o.stil||o.id)%STILE.length],hoehe=O.modell==='markt'?5.2:2*STOCK;
   for(const s of [0,1,2,3]){const w=seitenWand(x1,z1,x2,z2,s);
    if(o.seiten.includes(s))shopWall(o,FL[auslage(O.id)],w[0],w[1],w[2],w[3],0,STOCK,O.modell==='markt'?3.6:4.4,mischen('#FFFFFF',f,0.35));
    else kachelWand(FO[(o.id)%STILE.length],w[0],w[1],w[2],w[3],0,STOCK,4.4);}
   if(O.modell==='markt'){block(S,x1,z1,x2,z2,STOCK,hoehe,10,'#E8E4DA');flachdach(x1,z1,x2,z2,hoehe);
    /* Einkaufswagen-Unterstand */
    const [mx,mz]=seitenMitte(o,front),[nx,nz]=NORM[front];for(let i=0;i<4;i++)wagenSymbol(mx+nx*2.8+(nz?(i-1.5)*0.7:0),mz+nz*2.8+(nx?(i-1.5)*0.7:0));}
   else{block(FO[(o.id)%STILE.length],x1,z1,x2,z2,STOCK,hoehe,4.4);dach(x1,z1,x2,z2,hoehe,2.8,front===0||front===2,st.dach,st.wand);}
   for(const s of o.seiten)frontage(seitenWand(x1,z1,x2,z2,s),hoehe,O.modell==='markt'?3.6:4.4,true,o.id,false);
   if(O.markise)for(const s of o.seiten){const w=seitenWand(x1,z1,x2,z2,s),[nx,nz]=NORM[s],len=seitenLaenge(o,s),n=Math.round(len/0.7);
    for(let i=0;i<n;i++){const t1=i/n,t2=(i+1)/n,ax=w[0]+(w[2]-w[0])*t1,az=w[1]+(w[3]-w[1])*t1,bx=w[0]+(w[2]-w[0])*t2,bz=w[1]+(w[3]-w[1])*t2;
     S.quad([ax+nx*1.6,2.45,az+nz*1.6],[bx+nx*1.6,2.45,bz+nz*1.6],[bx,3.05,bz],[ax,3.05,az],O.markise[i%2]);}}
   ortSchilder(o,O,STOCK+0.5,O.modell==='markt'?12:8);
   if(O.id==='post'){const [mx,mz]=seitenMitte(o,front),[nx,nz]=NORM[front];postkasten(mx+nx*2.4+(nz?2:0),mz+nz*2.4+(nx?2:0));}
   if(O.id==='cafe'){const [mx,mz]=seitenMitte(o,front),[nx,nz]=NORM[front];for(const d of [-2.2,2.2]){const tx=mx+nx*2.78+(nz?d:0),tz=mz+nz*2.78+(nx?d:0);S.add(V.zyl,mat(tx,KANTE+0.75,tz,0.45,0.05,0.45),'#FFFFFF');S.add(V.zyl,mat(tx,KANTE+0.38,tz,0.05,0.75,0.05),'#333');S.add(V.kegel,mat(tx,KANTE+2.3,tz,1.1,0.5,1.1),O.farbe);S.add(V.zyl,mat(tx,KANTE+1.4,tz,0.04,1.9,0.04),'#DDD');}}
   return;
  }
  if(O.modell==='kirche'){
   /* Kirchhof mit Mauer */
   GR.quader(x1,KANTE,z1,x2,KANTE+0.03,z2,'#FFFFFF');
   for(const s of [0,1,2,3]){const w=seitenWand(x1,z1,x2,z2,s);ST.quader(Math.min(w[0],w[2])-0.2,KANTE,Math.min(w[1],w[3])-0.2,Math.max(w[0],w[2])+0.2,KANTE+0.8,Math.max(w[1],w[3])+0.2,'#FFFFFF','wand');}
   const lx=front===0||front===2;const nx1=lx?x1+2:x1+3.5,nx2=lx?x2-5:x2-3.5,nz1=lx?z1+3.5:z1+2,nz2=lx?z2-3.5:z2-5;
   block(ST,nx1,nz1,nx2,nz2,0,6.5,1,'#FFFFFF');
   dach(nx1,nz1,nx2,nz2,6.5,4.2,lx,'#4A4F55','#B9B2A4');
   /* Spitzbogenfenster */
   for(const s of [0,1,2,3]){const w=seitenWand(nx1,nz1,nx2,nz2,s),[nx,nz]=NORM[s],len=Math.hypot(w[2]-w[0],w[3]-w[1]),n=Math.max(1,Math.floor(len/3));
    for(let i=0;i<n;i++){const t=(i+0.5)/n,px=w[0]+(w[2]-w[0])*t+nx*0.05,pz=w[1]+(w[3]-w[1])*t+nz*0.05;
     S.add(V.ebene,mat(px,3.4,pz,1.0,2.8,1,0,DREH[s],0),'#33506E');S.add(V.kegel4,mat(px,5.0,pz,0.7,0.8,0.05,0,DREH[s]+Math.PI/4,0),'#33506E');}}
   /* Turm mit Spitze und Uhr */
   const tx=lx?x2-3.2:cx,tz=lx?cz:z2-3.2;
   ST.quader(tx-2.2,0,tz-2.2,tx+2.2,15,tz+2.2,'#FFFFFF','wand');
   S.quader(tx-2.4,15,tz-2.4,tx+2.4,15.6,tz+2.4,'#9C958A');
   S.add(V.kegel4,mat(tx,21.5,tz,3.1,12,3.1,0,Math.PI/4,0),'#4A4F55');
   S.add(V.zyl,mat(tx,28,tz,0.06,1.4,0.06),'#C9A64A');S.quader(tx-0.4,28.1,tz-0.05,tx+0.4,28.25,tz+0.05,'#C9A64A');
   for(const s of [0,1,2,3]){const [nx,nz]=NORM[s];S.add(V.scheibe,mat(tx+nx*2.23,12,tz+nz*2.23,0.95,0.95,1,0,DREH[s],0),'#F4F1EA');
    S.quader(tx+nx*2.25-0.05,11.95,tz+nz*2.25-0.05,tx+nx*2.25+0.05+(nz?0.55:0),12.05,tz+nz*2.25+0.05+(nx?0.55:0),'#111');
    S.quader(tx+nx*2.25-0.05,12,tz+nz*2.25-0.05,tx+nx*2.25+0.05,12.75,tz+nz*2.25+0.05,'#111');}
   /* Grabsteine */
   for(let i=0;i<10;i++){const gx=x1+1.2+zufall()*(x2-x1-2.4),gz=z1+1.2+zufall()*(z2-z1-2.4);if(gx>nx1-0.8&&gx<nx2+0.8&&gz>nz1-0.8&&gz<nz2+0.8)continue;if(Math.abs(gx-tx)<3&&Math.abs(gz-tz)<3)continue;
    S.quader(gx-0.3,KANTE,gz-0.08,gx+0.3,KANTE+0.8,gz+0.08,'#9E9A92');}
   baum(x1+1.8,z1+1.8,0.9);
   /* Schilder: Tafel am Zaun */
   for(const s of o.seiten){const [mx,mz]=seitenMitte(o,s),[nx,nz]=NORM[s];
    S.quader(mx+nx*0.4-0.08,KANTE,mz+nz*0.4-0.08,mx+nx*0.4+0.08,2.4,mz+nz*0.4+0.08,'#3E2723');
    tafel(schild(O.schild,'#1F3A4D','#FFFFFF',640,128,'⛪'),mx+nx*0.52,2.4,mz+nz*0.52,4.8,1.0,DREH[s],true);}
   return;
  }
  if(O.modell==='bahnhof'){
   block(FO[0],x1,z1,x2,z2,0,2*STOCK,4.4);dach(x1,z1,x2,z2,2*STOCK,2.8,front===0||front===2,'#3E434A','#9C4A35');
   /* Uhrturm */
   ST.quader(cx-1.6,2*STOCK,cz-1.6,cx+1.6,13,cz+1.6,'#FFFFFF','wand');S.add(V.kegel4,mat(cx,14.5,cz,2.4,3,2.4,0,Math.PI/4,0),'#3E434A');
   for(const s of o.seiten){const [nx,nz]=NORM[s];S.add(V.scheibe,mat(cx+nx*1.63,11,cz+nz*1.63,0.9,0.9,1,0,DREH[s],0),'#F4F1EA');S.quader(cx+nx*1.66-0.04,10.95,cz+nz*1.66-0.04,cx+nx*1.66+0.04,11.6,cz+nz*1.66+0.04,'#111');}
   /* Vordach */
   for(const s of o.seiten){const w=seitenWand(x1,z1,x2,z2,s),[nx,nz]=NORM[s];
    S.quad([w[0]+nx*3,3.6,w[1]+nz*3],[w[2]+nx*3,3.6,w[3]+nz*3],[w[2],4.2,w[3]],[w[0],4.2,w[1]],'#2C3E50');
    for(let t=0.1;t<=0.9;t+=0.4)S.add(V.zyl,mat(w[0]+(w[2]-w[0])*t+nx*2.8,KANTE+1.8,w[1]+(w[3]-w[1])*t+nz*2.8,0.08,3.6,0.08),'#2C3E50');}
   ortSchilder(o,O,STOCK+1.5,10);return;
  }
  if(O.modell==='bank'){
   block(ST,x1+1.5,z1+1.5,x2-1.5,z2-1.5,0,3*STOCK,1,'#FFFFFF');flachdach(x1+1.5,z1+1.5,x2-1.5,z2-1.5,3*STOCK,'#D7CFC0');
   for(const s of o.seiten){const w=seitenWand(x1+1.5,z1+1.5,x2-1.5,z2-1.5,s),[nx,nz]=NORM[s];
    for(let i=0;i<4;i++){const t=0.2+i*0.2,px=w[0]+(w[2]-w[0])*t+nx*1.1,pz=w[1]+(w[3]-w[1])*t+nz*1.1;S.add(V.zyl,mat(px,KANTE+3.4,pz,0.36,6.8,0.36),'#EDE6D8');}
    /* Giebel */
    const ax=w[0]+(w[2]-w[0])*0.1+nx*1.4,az=w[1]+(w[3]-w[1])*0.1+nz*1.4,bx=w[0]+(w[2]-w[0])*0.9+nx*1.4,bz=w[1]+(w[3]-w[1])*0.9+nz*1.4;
    S.quader(Math.min(ax,bx)-0.3,6.9,Math.min(az,bz)-0.3,Math.max(ax,bx)+0.3,7.6,Math.max(az,bz)+0.3,'#E2DACB');
    S.tri([ax,7.6,az],[bx,7.6,bz],[(ax+bx)/2,9.2,(az+bz)/2],'#E2DACB');
    S.quader(Math.min(ax,bx),KANTE,Math.min(az,bz),Math.max(ax,bx),KANTE+0.35,Math.max(az,bz),'#CFC7B8');}
   ortSchilder(o,O,6.0,8);return;
  }
  if(O.modell==='tanke'){
   S.quader(x1,KANTE,z1,x2,KANTE+0.02,z2,'#9E9E9E');
   const sx1=x1+2,sx2=x2-2,sz1=z1+2,sz2=z2-2;
   for(const [px,pz] of [[sx1,sz1],[sx2,sz1],[sx1,sz2],[sx2,sz2]])S.add(V.box,mat(px,2.4,pz,0.35,4.6,0.35),'#ECEFF1');
   S.quader(sx1-0.6,4.6,sz1-0.6,sx2+0.6,5.4,sz2+0.6,'#FFFFFF');S.quader(sx1-0.62,4.7,sz1-0.62,sx2+0.62,5.2,sz2+0.62,f);
   for(const d of [-2.5,2.5]){S.quader(cx+d-0.4,KANTE,cz-0.6,cx+d+0.4,1.8,cz+0.6,'#ECEFF1');S.quader(cx+d-0.42,1.1,cz-0.62,cx+d+0.42,1.5,cz+0.62,f);}
   ortSchilder(o,O,5.0,10);return;
  }
  /* grosses Gebaeude: Bibliothek, Polizei, Schule, Schwimmbad, Hotel, Museum, Kino, Feuerwache */
  const stock=O.modell==='kino'?2:3,hoehe=stock*STOCK;
  const stil=O.id==='pool'?4:O.id==='school'?0:O.id==='hotel'?3:O.id==='police'?2:1;
  for(const s of [0,1,2,3]){const w=seitenWand(x1,z1,x2,z2,s);
   if(o.seiten.includes(s)&&O.modell!=='feuer')shopWall(o,FL[auslage(O.id)],w[0],w[1],w[2],w[3],0,STOCK,3.8,mischen('#FFFFFF',f,0.35));
   else kachelWand(FO[stil],w[0],w[1],w[2],w[3],0,STOCK,4.2);}
  block(FO[stil],x1,z1,x2,z2,STOCK,hoehe,4.2);flachdach(x1,z1,x2,z2,hoehe,'#D9D2C3');
  if(O.modell!=='feuer')for(const s of o.seiten)frontage(seitenWand(x1,z1,x2,z2,s),hoehe,3.8,true,o.id,false);
  if(O.modell==='feuer')for(const s of o.seiten){const w=seitenWand(x1,z1,x2,z2,s),[nx,nz]=NORM[s];for(const t of [0.3,0.7]){const px=w[0]+(w[2]-w[0])*t+nx*0.06,pz=w[1]+(w[3]-w[1])*t+nz*0.06;S.add(V.ebene,mat(px,1.7,pz,3.6,3.2,1,0,DREH[s],0),'#C62828');for(let y=0.6;y<3.2;y+=0.5)S.add(V.ebene,mat(px+nx*0.01,y,pz+nz*0.01,3.6,0.05,1,0,DREH[s],0),'#8E1B1B');}}
  if(O.modell==='kino'){for(const s of o.seiten){const w=seitenWand(x1,z1,x2,z2,s),[nx,nz]=NORM[s];
   const ax=w[0]+(w[2]-w[0])*0.15,az=w[1]+(w[3]-w[1])*0.15,bx=w[0]+(w[2]-w[0])*0.85,bz=w[1]+(w[3]-w[1])*0.85;
   S.quad([ax+nx*2.2,3.4,az+nz*2.2],[bx+nx*2.2,3.4,bz+nz*2.2],[bx,3.6,bz],[ax,3.6,az],'#B0182A');
   for(let t=0;t<=1;t+=0.08)GL.add(V.kugel0,mat(ax+(bx-ax)*t+nx*2.25,3.32,az+(bz-az)*t+nz*2.25,0.09,0.09,0.09),'#FFE9A8');}}
  if(O.id==='police'){const [mx,mz]=seitenMitte(o,front),[nx,nz]=NORM[front];GL.add(V.box,mat(mx+nx*0.5,3.6,mz+nz*0.5,0.45,0.6,0.45),'#4F7BFF');}
  if(O.id==='hotel')for(const s of o.seiten){const w=seitenWand(x1,z1,x2,z2,s),[nx,nz]=NORM[s];for(const t of [0.25,0.5,0.75]){const px=w[0]+(w[2]-w[0])*t+nx*0.3,pz=w[1]+(w[3]-w[1])*t+nz*0.3;S.quader(px-0.04,hoehe-0.5,pz-0.04,px+nx*1.6+0.04,hoehe-0.42,pz+nz*1.6+0.04,'#BDBDBD');S.add(V.ebene,mat(px+nx*1.2,hoehe-1.1,pz+nz*1.2,0.05,1.0,1,0,DREH[s]+Math.PI/2,0),['#C62828','#FFFFFF','#1565C0'][Math.round(t*4)%3]);}}
  if(O.id==='school'){const [mx,mz]=seitenMitte(o,front);S.add(V.zyl,mat(mx,hoehe+1.2,mz,0.6,0.4,0.6),'#C9A64A');}
  ortSchilder(o,O,STOCK+0.55,10);
 }
 function wagenSymbol(x,z){S.quader(x-0.25,KANTE+0.35,z-0.35,x+0.25,KANTE+0.85,z+0.35,'#9EA7AD');S.quader(x-0.27,KANTE+0.85,z-0.37,x+0.27,KANTE+0.9,z+0.37,'#2E9E4F');}
 function postkasten(x,z){S.add(V.zyl,mat(x,KANTE+0.75,z,0.32,1.5,0.32),'#D7261E');S.add(V.kugel,mat(x,KANTE+1.5,z,0.34,0.2,0.34),'#D7261E');S.quader(x-0.2,KANTE+1.12,z-0.33,x+0.2,KANTE+1.18,z+0.33,'#111');}
 function telefon(x,z,ry){
  const red='#bf1d27';
  S.add(V.box,mat(x,KANTE+1.24,z,1,2.48,1),red);
  S.add(V.box,mat(x,KANTE+.085,z,1.08,.17,1.08),'#222634');
  S.add(V.box,mat(x,KANTE+2.52,z,1.1,.095,1.1),red);
  S.add(V.kugel,mat(x,KANTE+2.56,z,.69,.22,.69),red);
  for(let i=0;i<4;i++){
   const yaw=ry+i*Math.PI/2;
   const face=(u,y,v,w,h,d,c,mesh=S)=>mesh.add(V.box,mat(x+Math.cos(yaw)*u+Math.sin(yaw)*v,KANTE+y,z-Math.sin(yaw)*u+Math.cos(yaw)*v,w,h,d,0,yaw),c);
   face(0,2.305,.505,.82,.22,.022,'#fff2ca',GL);
   face(0,1.23,.51,.79,1.78,.036,abend?'#a16a4a':'#49657d',abend?GL:S);
   for(let j=1;j<8;j++)face(0,.34+j*.222,.54,.79,.036,.035,red);
   for(const u of [-.135,.135])face(u,1.23,.54,.033,1.79,.035,red);
   if(!i)face(.44,1,.54,.046,.26,.074,'#d7ad64');
  }
 }
 function bank(x,z,ry){
  const g=mat(x,KANTE,z,1,1,1,0,ry,0);
  const piece=(a,b,f)=>S.add(V.box,g.clone().multiply(mat(...a,...b)),f);
  for(let i=0;i<4;i++){
   piece([0,.46,.18-i*.12],[1.76,.06,.105],i%2?'#965531':'#b87846');
   piece([0,.61+i*.103,-.2-i*.018],[1.76,.086,.055],i%2?'#b87846':'#995530');
  }
  for(const d of [-.69,.69]){
   for(const v of [-.18,.18])piece([d,.32,v],[.068,.64,.068],'#243337');
   piece([d,.68,0],[.078,.07,.45],'#263334');
   piece([d,.67,-.27],[.066,.59,.056],'#263334');
  }
 }
 function pflanzkasten(x,z,quer,index){
  const yaw=quer?Math.PI/2:0;
  S.add(V.box,mat(x,KANTE+.235,z,1.68,.46,.66,0,yaw),'#2d4346');
  S.add(V.box,mat(x,KANTE+.44,z,1.75,.084,.71,0,yaw),'#bc8756');
  const rng=L.zufall(74783+index*3731);
  for(let j=0;j<7;j++){
   const along=(j-3)*.233,across=(rng()-.5)*.28;
   const px=x+(quer?across:along),pz=z+(quer?along:across);
   S.add(V.kugel0,mat(px,KANTE+.525,pz,.32,.2+rng()*.16,.33),j%2?'#447c43':'#708b3f');
   for(let k=0;k<3;k++){
    const tint=['#ff5256','#ffcc56','#f690a2','#f8f2d8'][(index+k)%4];
    GL.add(V.kugel0,mat(px+rng()*.32-.16,KANTE+.71+rng()*.12,pz+rng()*.32-.16,.091,.068,.094),mischen(tint,'#151328',night?.57:.14));
   }
  }
 }
 function baum(x,z,gr=1){
  /* nur vormerken; gezeichnet wird je Art und Form gemeinsam (siehe "Baeume aufstellen") */
  const rnd=L.zufall(1+2147483645*Math.abs(Math.sin(x*42+z*13)));
  const tone=x<64?(rnd()<.5?'#357b66':'#7ba846'):x>191?(rnd()<.5?'#bc6333':'#d69d3e'):['#649844','#82a544','#407b4b','#b8a33f','#49885c','#44824a','#c46732'][Math.floor(rnd()*7)];
  const w=rnd(),art=w<.4?'linde':w<.72?'ahorn':w<.9?'birke':'saeule';
  baeume.push({x,z,gr:gr*(.93+rnd()*.14),art,nr:Math.floor(rnd()*(art==='linde'||art==='ahorn'?3:2)),dreh:rnd()*6.283,ton:tone});
 }
 function laterne(x,z,nx,nz){
  if(schoen){
   const iron='#263541',brass='#bd9252';
   for(const [y,r,h,c] of [[.33,.16,.66,iron],[.71,.132,.095,brass],[4.92,.1,.09,brass],[5.29,.11,.14,iron]])
    S.add(V.zyl6,mat(x,KANTE+y,z,r,h,r),c);
   // Festival pennants face approaching traffic, clear of the driving lane.
   const index=Math.floor((x+z)/16);
   if(index%3!==0){
    const yaw=nx?0:Math.PI/2,px=x+nx*.46,pz=z+nz*.46;
    const colour=['#df3055','#1acbb6','#eb8935','#3383cd'][Math.abs(index)%4];
    const panel=(y,w,h,d,c,target=S)=>target.add(V.box,mat(px,y,pz,w,h,d,0,yaw),c);
    panel(3.43,.78,1.77,.038,colour,abend?GL:S);
    for(const y of [2.54,4.32])panel(y,.95,.05,.07,iron);
    for(let i=0;i<6;i++)for(let j=0;j<2;j++){
     const off=(i-2.5)*.13;
     GL.add(V.box,mat(px+nx*off,2.68+j*.13,pz+nz*off,.13,.13,.05,0,yaw),(i+j)%2?'#fff6d8':'#18253f');
    }
    for(const sign of [-1,1])for(const y of [3.36,3.75])
     GL.add(V.box,mat(px+nx*sign*.135,y,pz+nz*sign*.135,.343,.088,.054,0,yaw,-sign*(nx||nz)*.59),'#ffffef');
   }
  }

  if(abend){
   const lx=x+nx*0.95,lz=z+nz*0.95;
   GL.add(V.box,mat(lx,KANTE+4.95,lz,0.39,0.08,0.27),'#FFF5CB');
   lampen.push([lx,lz,nx,nz]);
  }
  S.add(V.zyl,mat(x,KANTE+2.6,z,0.07,5.2,0.07),'#2F3A40');S.quader(x-0.05,KANTE+5.1,z-0.05,x+nx*0.9+0.05,KANTE+5.2,z+nz*0.9+0.05,'#2F3A40');S.add(V.box,mat(x+nx*0.95,KANTE+5.05,z+nz*0.95,0.45,0.16,0.3),'#2F3A40');}
 function auto(a){
  SCHATTEN.add(V.ebene,mat(a.x,0.02,a.z,a.quer?2.4:4.8,a.quer?4.8:2.4,1,-Math.PI/2,0,0),'#FFFFFF',[0,0,1,1]);}
 const lampen=[],GL=new Sammler();       // Leuchtendes (unbeleuchtetes Material)
 const SCHATTEN=new Sammler();
 for(const o of welt.lots){
  if(o.typ==='ort'){ortBauen(o);continue;}
  const stil=o.block.bi===0?3+o.stil%3:o.block.bi===4?(o.stil%2?3:2):o.stil;
  const house={...o,stil};
  if(o.ecke)eckhaus(house);else reihenhaus(house);
 }
 for(const template of rooms.values()){
  const transforms=template.userData.transforms;
  for(const mesh of template.children.slice(0,3)){
   const batch=new THREE.InstancedMesh(mesh.geometry,mesh.material,transforms.length);
   mesh.updateMatrix();
   transforms.forEach((m,i)=>batch.setMatrixAt(i,m.clone().multiply(mesh.matrix)));
   scene.add(batch);
  }
 }
 /* ===== Flaechen: Park und Fussballplatz ===== */
 for(const f of welt.flaechen){
  sockel(f.x1,f.z1,f.x2,f.z2,GR);
  const cx=(f.x1+f.x2)/2,cz=(f.z1+f.z2)/2,w=f.x2-f.x1,d=f.z2-f.z1;
  /* Gelaender */
  const zaun=(ax,az,bx,bz)=>{const len=Math.hypot(bx-ax,bz-az),n=Math.ceil(len/1.2);for(let i=0;i<=n;i++){const t=i/n;S.add(V.box,mat(ax+(bx-ax)*t,KANTE+0.6,az+(bz-az)*t,0.06,1.2,0.06),'#1E2B24');}
   S.quader(Math.min(ax,bx)-0.03,KANTE+1.1,Math.min(az,bz)-0.03,Math.max(ax,bx)+0.03,KANTE+1.16,Math.max(az,bz)+0.03,'#1E2B24');S.quader(Math.min(ax,bx)-0.03,KANTE+0.3,Math.min(az,bz)-0.03,Math.max(ax,bx)+0.03,KANTE+0.36,Math.max(az,bz)+0.03,'#1E2B24');};
  const i=1.2;zaun(f.x1+i,f.z1+i,f.x2-i,f.z1+i);zaun(f.x1+i,f.z2-i,f.x2-i,f.z2-i);zaun(f.x1+i,f.z1+i,f.x1+i,f.z2-i);zaun(f.x2-i,f.z1+i,f.x2-i,f.z2-i);
  if(f.modell==='park'){
   S.add(V.scheibe,mat(cx,KANTE+0.04,cz,Math.min(w,d)*0.18,Math.min(w,d)*0.12,1,-Math.PI/2,0,0),'#4F8FBF');
   for(let k=0;k<26;k++){const x=f.x1+4+zufall()*(w-8),z=f.z1+4+zufall()*(d-8);if(Math.hypot((x-cx)/(w*0.22),(z-cz)/(d*0.16))<1.2)continue;baum(x,z,0.9+zufall()*0.5);}
   for(let k=0;k<6;k++)bank(cx+(k-2.5)*6,cz+Math.min(w,d)*0.2,Math.PI);
   /* Wege */
   S.quader(f.x1+1,KANTE+0.03,cz-1,f.x2-1,KANTE+0.05,cz+1,'#D8C7A2');S.quader(cx-1,KANTE+0.03,f.z1+1,cx+1,KANTE+0.05,f.z2-1,'#D8C7A2');
   /* Spielplatz */
   const sx=f.x1+8,sz=f.z1+8;S.quader(sx-2,KANTE+0.02,sz-2,sx+4,KANTE+0.06,sz+4,'#E8D9B0');
   S.add(V.box,mat(sx,KANTE+1.2,sz,0.1,2.4,0.1),'#E53935');S.add(V.box,mat(sx+2.4,KANTE+1.2,sz,0.1,2.4,0.1),'#E53935');S.add(V.box,mat(sx+1.2,KANTE+2.4,sz,2.5,0.1,0.1),'#E53935');
   S.quader(sx+0.6,KANTE+0.5,sz-0.2,sx+1.0,KANTE+0.56,sz+0.2,'#1565C0');S.quader(sx+1.5,KANTE+0.5,sz-0.2,sx+1.9,KANTE+0.56,sz+0.2,'#F9A825');
  }else{
   const pw=Math.min(w,d)*0.8,pl=Math.max(w,d)*0.78,lx=w>d;
   S.quader(cx-(lx?pl:pw)/2,KANTE+0.03,cz-(lx?pw:pl)/2,cx+(lx?pl:pw)/2,KANTE+0.04,cz+(lx?pw:pl)/2,'#5FA04A');
   for(let k=0;k<10;k++){const t=k/10;if(lx)S.quader(cx-pl/2+t*pl,KANTE+0.041,cz-pw/2,cx-pl/2+(t+0.05)*pl,KANTE+0.045,cz+pw/2,'#6DB056');else S.quader(cx-pw/2,KANTE+0.041,cz-pl/2+t*pl,cx+pw/2,KANTE+0.045,cz-pl/2+(t+0.05)*pl,'#6DB056');}
   const linie=(x1,z1,x2,z2)=>MK.add(V.box,mat((x1+x2)/2,KANTE+0.05,(z1+z2)/2,Math.abs(x2-x1)+0.15,0.01,Math.abs(z2-z1)+0.15),'#FFFFFF');
   const hx=(lx?pl:pw)/2,hz=(lx?pw:pl)/2;linie(cx-hx,cz-hz,cx+hx,cz-hz);linie(cx-hx,cz+hz,cx+hx,cz+hz);linie(cx-hx,cz-hz,cx-hx,cz+hz);linie(cx+hx,cz-hz,cx+hx,cz+hz);
   if(lx)linie(cx,cz-hz,cx,cz+hz);else linie(cx-hx,cz,cx+hx,cz);
   for(const s of [-1,1]){const gx=lx?cx+s*hx:cx,gz=lx?cz:cz+s*hz;const qx=lx?0:3.6,qz=lx?3.6:0;
    S.quader(gx-qx/2-0.06,KANTE,gz-qz/2-0.06,gx-qx/2+0.06,KANTE+2.4,gz-qz/2+0.06,'#FFFFFF');S.quader(gx+qx/2-0.06,KANTE,gz+qz/2-0.06,gx+qx/2+0.06,KANTE+2.4,gz+qz/2+0.06,'#FFFFFF');
    S.quader(gx-qx/2-0.06,KANTE+2.34,gz-qz/2-0.06,gx+qx/2+0.06,KANTE+2.46,gz+qz/2+0.06,'#FFFFFF');}
   S.add(V.kugel,mat(cx+3,KANTE+0.25,cz-2,0.22,0.22,0.22),'#FFFFFF');
  }
  /* Schild am Eingang an jeder Seite */
  for(const s of [0,1,2,3]){const m=[cx,cz];const [nx,nz]=NORM[s];const px=s===1?f.x2:s===3?f.x1:cx,pz=s===0?f.z1:s===2?f.z2:cz;
   S.quader(px-nx*0.6-0.07,KANTE,pz-nz*0.6-0.07,px-nx*0.6+0.07,2.6,pz-nz*0.6+0.07,'#1E2B24');
   tafel(schild(f.schild,f.modell==='park'?'#2E7D32':'#1565C0','#FFFFFF',640,128,f.modell==='park'?'🌳':'⚽'),px-nx*0.5,2.6,pz-nz*0.5,5,1.0,DREH[s],true);}
 }
 function fountain(x,z){
  const stone='#acaba8',cap='#ebddc1',bronze='#577972';
  const cylinder=(r,y,h,c,target=S)=>target.add(V.zyl,mat(x,y,z,r,h,r),c);
  cylinder(2.42,.405,.36,stone);
  cylinder(2.5,.61,.12,cap);
  cylinder(2.32,.68,.045,abend?'#38b6d2':'#58abc9',GL);
  cylinder(.54,.81,.24,cap);
  cylinder(.29,1.14,.6,bronze);
  cylinder(.47,1.39,.14,cap);
  S.add(V.kegel,mat(x,1.59,z,1.05,.46,1.05,Math.PI),stone);
  cylinder(1.09,1.82,.095,cap);
  cylinder(1.01,1.88,.04,'#7adbe0',GL);
  cylinder(.19,2.01,.24,bronze);
  S.add(V.kugel,mat(x,2.19,z,.22,.22,.22),'#c4a366');
  // Sample the ballistic path of each jet. One draw call for all the droplets.
  const positions=[],count=32;
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,s=Math.sin(a),c=Math.cos(a);
   for(let j=0;j<count;j++)positions.push(s,(j+i*.27)/count,c);
   GL.add(V.kugel0,mat(x+s*1.94,.72,z+c*1.94,.14,.075,.14),'#b2f6ff');
   if(abend)GL.add(V.box,mat(x+s*2.39,.49,z+c*2.39,.23,.085,.12,0,a),'#ffe3ac');
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.6,0),3);
  const water=new THREE.Points(geo,new THREE.ShaderMaterial({
   uniforms:{clock:waterClock},transparent:true,depthWrite:false,
   vertexShader:`
    uniform float clock;
    varying float alpha;
    void main(){
     float t=fract(position.y+clock*1.37);
     float h=1.89+1.36*t-2.53*t*t;
     vec3 p=vec3(position.x,0.,position.z)*(.94+t);
     p.y=h;
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(36./max(1.,-mv.z),1.,12.);
     alpha=(.53+.39*sin(position.y*50.))*(1.-smoothstep(40.,105.,-mv.z));
    }`,
   fragmentShader:`
    varying float alpha;
    void main(){
     float r=length(gl_PointCoord-.5);
     gl_FragColor=vec4(.54,.91,1.,alpha*(1.-smoothstep(.26,.5,r)));
     #include <colorspace_fragment>
    }`
  }));
  water.position.set(x,0,z);scene.add(water);
 }
 const waterClock={value:0};
 const portrait=new THREE.Texture(detailArt.faces||document.createElement("canvas"));portrait.colorSpace=THREE.SRGBColorSpace;portrait.needsUpdate=true;
 function tailor(shader){
  shader.uniforms.portrait={value:portrait};shader.uniforms.seconds=waterClock;
  shader.vertexShader='varying vec2 faceCoord; varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfaceCoord=uv; localPos=position;');
  shader.fragmentShader='varying vec2 faceCoord; varying vec3 localPos; uniform sampler2D portrait; uniform float seconds;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(faceCoord.x>1.5){
    vec2 samplePt=faceCoord-vec2(2.,0.);
    vec2 f=samplePt*vec2(4.,2.);
    vec2 eye=vec2(abs(fract(f.x)-.5)-vColor.b,1.-fract(f.y)-vColor.g);
    float blink=1.-smoothstep(.007,.032,abs(fract(seconds*.306+floor(f.x)*.173+floor(f.y)*.413)-.5));
    float lid=(1.-smoothstep(.73,1.,length(eye*vec2(8.,19.))))*blink;
    samplePt.y+=lid*.035;
    vec3 tex=texture2D(portrait,samplePt).rgb;
    vec3 base=texture2D(portrait,(floor(f)+vec2(.31,.445))/vec2(4.,2.)).rgb;
    diffuseColor.rgb=mix(base,tex,vColor.r)*1.12;
   }else if(localPos.y<1.46){
    float edge=1.-smoothstep(.002,.013,fwidth(localPos.y));
    float twill=sin((localPos.x+localPos.z)*614.)*sin(localPos.y*708.);
    float fold=cos(localPos.y*67.+sin(localPos.x*18.+localPos.z*6.)*2.);
    diffuseColor.rgb*=.94+edge*(.082*twill+.066*fold);
   }
  `);
 }

 // The river is outside the driveable grid. The two pedestrian bridges stay off the race route.
 const traffic=[];
 if(schoen){
  const riverTex=leinwand(512,512,g=>{
   const rng=L.zufall(923);
   g.fillStyle=night?'#1a284a':abend?'#885e76':'#427a87';g.fillRect(0,0,512,512);
   for(let i=0;i<3200;i++){
    const x=rng()*512,y=rng()*512,len=rng()*59,thick=rng()*3;
    g.fillStyle=i%2?'#bce3f434':'#142c4621';
    for(const a of [x,x-512])g.fillRect(a,y,len,thick);
   }
  },[2,36]);
  const river=new THREE.Mesh(new THREE.PlaneGeometry(24,Z2+160),surface({
   map:riverTex,emissive:night?'#121b34':'#092329'
  },.24,0,.23));
  waterPlane=river;river.rotation.x=-Math.PI/2;river.position.set(-23,.004,Z2/2);scene.add(river);
  river.material.onBeforeCompile=shader=>{
   if(mirror){
    shader.uniforms.pool={value:mirror.texture};shader.uniforms.projectRoad={value:project};
    shader.fragmentShader='uniform sampler2D pool;uniform mat4 projectRoad;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(cameraPosition.x<42.){
      vec3 worldPos=cameraPosition;
      worldPos-=vViewPosition*mat3(viewMatrix);
      vec4 clipPos=projectRoad*vec4(worldPos,1.);
      vec2 uvR=clipPos.xy/clipPos.w*.5+.5+normal.xy*.009;
      float edge=min(min(uvR.x,uvR.y),min(1.-uvR.x,1.-uvR.y));
      float fresnel=.02+.98*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
      outgoingLight=mix(outgoingLight,texture2D(pool,uvR).rgb,smoothstep(.0,.07,edge)*fresnel*(1.-smoothstep(27.,42.,cameraPosition.x)));
     }
     #include <opaque_fragment>`);
   }
   shader.uniforms.flow=waterClock;
   shader.fragmentShader='uniform float flow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 p=vMapUv;
    p.y+=flow*.051;
    p.x+=sin(p.y*26.+flow*1.6+p.x*7.)*.012;
    diffuseColor*=texture2D(map,p);
    float band=sin(507.*p.y+sin(p.x*48.+flow)*3.+sin(p.y*51.));
    diffuseColor.rgb+=vec3(.34,.32,.26)*smoothstep(.963,1.,band)*smoothstep(.2,.8,sin(p.x*36.+p.y*41.+flow));
   `);
  };
  const iron='#263444',cream='#eee0c3',gold='#c59a57';
  sockel(-44,-70,-35,Z2+70,GW);
  const bridges=[64,192];
  for(const x of [-35,-11]){
   S.add(V.box,mat(x,.18,Z2/2,.45,.36,Z2+112),'#807166');
   for(let z=-32;z<Z2+32;z+=2){
    if(bridges.some(center=>Math.abs(center-z)<3))continue;
    S.add(V.zyl6,mat(x,.77,z,.064,1.05,.064),iron);
    S.add(V.kugel0,mat(x,1.31,z,.092,.084,.092),gold);
    if(!bridges.includes(z+2)&&!bridges.includes(z+4))
     for(const y of [.62,1.15])S.add(V.box,mat(x,y,z+1,.05,.058,2.1),iron);
    if(z%16===0){
     S.add(V.zyl6,mat(x,1.83,z,.088,3.54,.088),iron);
     GL.add(V.box,mat(x,3.61,z,.35,.59,.35),'#ffdf95');
     S.add(V.kegel4,mat(x,4.05,z,.39,.33,.39,0,.785),iron);
    }
   }
  }
  for(const center of bridges){
   const rise=u=>.24+3.46*Math.sin(u*Math.PI/26);
   for(let i=0;i<26;i++){
    const x=-36+i+.5,y=(rise(i)+rise(i+1))/2,tilt=Math.atan(rise(i+1)-rise(i));
    S.add(V.box,mat(x,y,center,1.11,.26,4.3,0,0,tilt),'#88563b');
    for(const side of [-1,1]){
     const z=center+side*2.08;
     S.add(V.box,mat(x,y-.22,z,1.12,.42,.23,0,0,tilt),'#305559');
     S.add(V.box,mat(x,y+1.23,z,1.12,.086,.093,0,0,tilt),gold);
     S.add(V.box,mat(x,y+.62,z,.069,1.24,.068),iron);
    }
   }
  }
  for(let i=-5;i<28;i++){
   const z=i*12,y=STOCK*(2+Math.abs(i)%3),style=(i+6)%6;
   block(FO[style],-54,z,-44,z+12,0,y,4);
   dach(-54,z,-44,z+12,y,2.74,false,STILE[style].dach,STILE[style].wand);
   kamin(-49,z+3,y+1.8);
   if(i%3===0)baum(-43.55,z,1.18);
  }
  for(let i=0;i<6;i++){
   const hull=new Sammler(),boat=i<4,c=i%2?'#1d535c':'#af3438';
   const rect=(x,y,z,w,h,d,paint)=>hull.add(V.box,mat(x,y,z,w,h,d),paint);
   if(boat){
    rect(0,.35,0,2.6,.59,8.7,c);
    rect(0,.63,0,2.68,.083,8.78,cream);
    rect(0,1.13,-.41,2.27,1.06,6.51,cream);
    rect(0,1.32,-.41,2.3,.49,6.55,'#1f3848');
    for(let j=-3;j<=3;j++)rect(0,1.31,j-.41,2.33,.51,.074,c);
    rect(0,1.69,-.41,2.53,.145,6.85,c);
    rect(0,1.94,-2.83,.26,.56,.27,iron);
    for(const side of [-1,1])for(const j of [-3,0,3])
     hull.add(V.zyl,mat(side*1.35,.49,j,.22,.35,.22),iron);
   }else{
    rect(0,1.91,0,2.5,3.36,8.9,'#ac2726');rect(0,3.67,0,2.52,.17,8.88,cream);
    for(const h of [1.32,2.85]){
     rect(0,h,0,2.53,.9,8.92,'#1f3240');
     for(let j=-4;j<=4;j++)rect(0,h,j,2.57,.96,.08,iron);
    }
    for(const z of [-2.84,2.84])hull.add(V.zyl,mat(0,.49,z,.48,2.64,.48,0,0,Math.PI/2),iron);
   }
   const vehicle=hull.mesh(lam({vertexColors:true}));
   vehicle.position.x=boat?(i%2?-19:-27):i%2?-37.6:-41.8;
   vehicle.rotation.y=i%2?Math.PI:0;
   vehicle.layers.enable(1);scene.add(vehicle);traffic.push(vehicle);
  }
 }

 /* ===== Kreisverkehre ===== */
 for(const k of welt.knoten.filter(k=>k.rund)){
  S.add(V.zyl,mat(k.x,0.1,k.z,L.INSEL,0.2,L.INSEL),'#E8E8E8');
  GR.add(V.zyl,mat(k.x,0.22,k.z,L.INSEL-0.35,0.06,L.INSEL-0.35),'#FFFFFF');
  for(let i=0;i<38;i++){
   const a=i/38*Math.PI*2,x=k.x+Math.sin(a)*2.87,z=k.z-Math.cos(a)*2.87;
   S.add(V.kugel0,mat(x,.37,z,.35,.2,.35),i%2?'#3f743e':'#639b4e');
   for(let j=-1;j<2;j++)GL.add(V.kugel0,mat(x+.14*j,.51+.05*Math.cos(i*j),z+.12*j,.105,.093,.1),
    ['#e86a56','#f3c24b','#c783c5','#efe8d8'][Math.floor(i/5)%4]);
  }
  if(schoen)fountain(k.x,k.z);else baum(k.x,k.z,.8);
  MK.add(V.ring,mat(k.x,0.03,k.z,L.INSEL+0.6,L.INSEL+0.6,1,-Math.PI/2,0,0),'#F4F4F0');
  /* blaues Schild "Kreisverkehr" an jeder Zufahrt */
  const rs=AG.add(128,128,(g,W,H)=>{g.fillStyle='#1E5AA8';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.strokeStyle='#FFFFFF';g.lineWidth=10;g.beginPath();g.arc(64,64,28,0.3,Math.PI*2-0.6);g.stroke();
   g.fillStyle='#FFFFFF';g.beginPath();g.moveTo(92,44);g.lineTo(104,70);g.lineTo(78,62);g.fill();});
  for(let d=0;d<4;d++){if(k.nb[d]==null)continue;const [nx,nz]=NORM[d];const lx=NORM[(d+3)%4][0],lz=NORM[(d+3)%4][1];
   const px=k.x+nx*(H+2.2)+(-lx)*(H+0.9),pz=k.z+nz*(H+2.2)+(-lz)*(H+0.9);
   S.add(V.zyl,mat(px,KANTE+1.1,pz,0.05,2.2,0.05),'#8A8F93');tafel(rs,px,2.3,pz,0.9,0.9,DREH[d],false);}
 }
 /* ===== Ampeln ===== */
 const LICHT={};['ns','ew'].forEach(a=>['r','y','g'].forEach(f=>{LICHT[a+f]=new Sammler();}));
 for(const k of welt.knoten.filter(k=>k.ampel)){
  for(let d=0;d<4;d++){if(k.nb[d]==null)continue;
   /* Mast an der linken Ecke der Zufahrt aus Richtung d (Verkehr kommt von d, faehrt nach d+2) */
   const [nx,nz]=NORM[d],[lx,lz]=NORM[(d+1)%4];
   const px=k.x+nx*(H+1.0)+lx*(H+0.9),pz=k.z+nz*(H+1.0)+lz*(H+0.9);
   S.add(V.zyl,mat(px,KANTE+1.7,pz,0.08,3.4,0.08),'#2F3A40');
   S.add(V.box,mat(px,KANTE+3.4,pz,0.42,1.25,0.42,0,DREH[d],0),'#1F2326');
   const ax=d%2===0?'ns':'ew';
   ['r','y','g'].forEach((f,i)=>LICHT[ax+f].add(V.scheibe,mat(px+nx*0.22,KANTE+3.8-i*0.38,pz+nz*0.22,0.14,0.14,1,0,DREH[d],0),'#FFFFFF'));
  }
 }
 const LM={};const LF={r:'#FF3B30',y:'#FFB020',g:'#30D158'};
 for(const k in LICHT){if(LICHT[k].leer())continue;LM[k]=new THREE.MeshBasicMaterial({color:'#333'});scene.add(LICHT[k].mesh(LM[k]));}
 /* ===== Strassenmoebel: Strassenschilder, Laternen, Baeume, Bushaltestellen ===== */
 for(const k of welt.knoten){
  /* Namensschilder: je Strasse an einer Ecke */
  const quad=[[-1,-1],[1,-1],[1,1],[-1,1]];
  const strassen=[];if(k.kante[1]||k.kante[3])strassen.push({name:(k.kante[1]||k.kante[3]).name,quer:false});if(k.kante[0]||k.kante[2])strassen.push({name:(k.kante[0]||k.kante[2]).name,quer:true});
  strassen.forEach((st,i)=>{
   const q=quad[(k.id+i*2)%4],ex=k.x+q[0]*(H+0.6),ez=k.z+q[1]*(H+0.6);
   if(Math.abs(ex)>(L.NX-1)*A+H||Math.abs(ez)>(L.NZ-1)*A+H)return;
   if(!welt.kisten.some(b=>b.art==='block'||b.art==='flaeche'?ex>=b.x1-0.1&&ex<=b.x2+0.1&&ez>=b.z1-0.1&&ez<=b.z2+0.1:false))return;
   const rect=strSchild(st.name);
   for(const s of [-1,1])S.add(V.zyl,mat(ex+(st.quer?0:s*0.85),KANTE+0.5,ez+(st.quer?s*0.85:0),0.04,1.0,0.04),'#333');
   tafel(rect,ex,KANTE+1.25,ez,2.1,0.52,st.quer?Math.PI/2:0,true);
  });
 }
 for(const e of welt.kanten){if(e.art!=='strasse')continue;const a=welt.knoten[e.a];
  for(const s of [-1,1]){
   for(const t of [0.32,0.68]){const tt=s<0?t:1-t;const x=e.quer?a.x+s*(H+0.5):a.x+tt*A,z=e.quer?a.z+tt*A:a.z+s*(H+0.5);
    if(welt.autos.some(c=>Math.hypot(c.x-x,c.z-z)<1.5))continue;
    laterne(x,z,e.quer?-s:0,e.quer?0:-s);}
   if(schoen){
    const t=s>0?.414:.586;
    const px=e.quer?a.x+s*(H+.64):a.x+t*A,pz=e.quer?a.z+t*A:a.z+s*(H+.64);
    if(!welt.autos.some(c=>Math.hypot(c.x-px,c.z-pz)<3.3))pflanzkasten(px,pz,e.quer,e.id);
   }
   if(rand()<0.45&&!welt.lots.some(o=>o.typ==='ort'&&o.kante===e.id)){const t=0.5,x=e.quer?a.x+s*(H+1.0):a.x+t*A,z=e.quer?a.z+t*A:a.z+s*(H+1.0);baum(x,z,0.75);}
  }}
 // Girlanden in der Mitte einzelner Strassenzuege.
 if(schoen){
  const band=new Sammler(),farben=['#FC5341','#FFDA74','#FDF9E7','#39B9CA'];
  for(const e of welt.kanten){
   if(e.art!=='strasse'||e.id%3!==1)continue;
   const a=welt.knoten[e.a],breite=H+0.5;
   const punkt=(u,dy=0)=>{
    const d=(u*2-1)*breite;
    return [a.x+(e.quer?d:A*0.5),KANTE+5.15-u*(1-u)*2.8+dy,a.z+(e.quer?A*0.5:d)];
   };
   if([0,1].some(u=>welt.autos.some(c=>Math.hypot(c.x-punkt(u)[0],c.z-punkt(u)[2])<1.5)))continue;
   for(const u of [0,1]){
    const [x,y,z]=punkt(u);
    S.add(V.zyl6,mat(x,y/2,z,0.055,y,0.055),'#292835');
   }
   for(let j=0;j<20;j++){
    const u=j/20,v=(j+1)/20;
    band.quad(punkt(u),punkt(v),punkt(v,0.034),punkt(u,0.034),'#322839');
    band.tri(punkt(u+0.005),punkt(v-0.005),punkt((u+v)/2,-0.56),farben[j%4]);
    if(abend)GL.add(V.kugel0,mat(...punkt(u,-0.055),0.065,0.075,0.065),'#FFF8BB');
   }
  }
  if(!band.leer())scene.add(band.mesh(surface({vertexColors:true,side:THREE.DoubleSide})));
 }
 /* Bushaltestellen, Telefonzellen, Briefkaesten, Baenke */
 {const kand=welt.kanten.filter(e=>e.art==='strasse');let bus=0;
  for(const e of kand){const a=welt.knoten[e.a];const s=rand()<0.5?-1:1;const t=0.18+rand()*0.06;
   const x=e.quer?a.x+s*(H+1.19):a.x+t*A,z=e.quer?a.z+t*A:a.z+s*(H+1.19);
   const r=rand();
   if(r<0.12&&bus<5){bus++;const g=mat(x,KANTE,z,1,1,1,0,e.quer?(s>0?-Math.PI/2:Math.PI/2):(s>0?Math.PI:0),0);
    const t2=(p,sz,f)=>S.add(V.box,g.clone().multiply(mat(p[0],p[1],p[2],sz[0],sz[1],sz[2])),f);
    t2([0,2.4,0.6],[3.2,0.1,1.4],'#2F3A40');t2([-1.55,1.2,0.6],[0.08,2.4,1.3],'#9FC3D4');t2([0,1.2,1.25],[3.1,2.4,0.06],'#9FC3D4');t2([0,0.5,1.0],[2.4,0.08,0.4],'#7B5233');
    S.add(V.zyl,mat(x+(e.quer?0:1.9),KANTE+1.3,z+(e.quer?1.9:0),0.05,2.6,0.05),'#555');
    tafel(schild('BUS STOP','#D7261E','#FFFFFF',320,128,'🚌'),x+(e.quer?0:1.9),KANTE+2.7,z+(e.quer?1.9:0),1.3,0.5,e.quer?Math.PI/2:0,true);}
   else if(r<0.2)telefon(x,z,e.quer?(s>0?-Math.PI/2:Math.PI/2):(s>0?Math.PI:0));
   else if(r<0.3)postkasten(x,z);
   else if(r<0.4)bank(x,z,e.quer?(s>0?-Math.PI/2:Math.PI/2):(s>0?Math.PI:0));
  }}
 for(const a of welt.autos)auto(a);

 /* ===== Start und Ziel ===== */
 const ZIEL=new THREE.Group();scene.add(ZIEL);
 const START=new THREE.Group();scene.add(START);
 const schach=leinwand(128,32,(g,W,H)=>{for(let y=0;y<2;y++)for(let x=0;x<8;x++){g.fillStyle=(x+y)%2?'#111':'#FFF';g.fillRect(x*16,y*16,16,16);}},null);
 function bogen(gruppe,text,farbe){
  const b=new Sammler(),m=surface({vertexColors:true});
  // Race gantry with triangular braces and LED light strips.
  const led=new Sammler(),ink='#162337',accent=text==='START'?'#38f0c0':'#ff623f';
  for(const sign of [-1,1]){
   const x=sign*(H+.44);
   for(let j=0;j<20;j++){
    const z=(j-9.5)*.8;
    b.add(V.box,mat(sign*(H-.305),.05,z,.59,.07,.79),j%2?'#f84636':'#fff3de');
   }
   for(const direction of [-1,1]){
    const z=4.8*direction;
    b.add(V.zyl,mat(sign*(H+.65),1.31,z,.046,2.62,.046),ink);
    for(let i=0;i<7;i++){
     const x=sign*(H+1.07);
     b.add(V.box,mat(x,2.41-i*.28,z,.786,.282,.043),i===0||i===6?accent:ink);
     if(i>0&&i<6)for(const d of [-1,1])led.add(V.box,mat(x+d*.147,2.41-i*.28,z,.36,.078,.05,0,0,-d*.55),accent);
    }
   }
   b.quader(x-.53,0,-.52,x+.53,.65,.52,ink);
   for(const side of [-1,1]){
    b.quader(x+side*.31-.065,.5,-.32,x+side*.31+.065,5.83,.32,'#364354');
    led.quader(x+side*.31-.035,.68,-.336,x+side*.31+.035,4.55,.336,accent);
   }
   for(let i=0;i<7;i++)b.add(V.box,mat(x,.875+.59*i,0,.082,.85,.23,0,0,i%2?.8:-.8),'#8697ae');
   for(let i=0;i<5;i++)led.add(V.box,mat(sign*(2.45+i*.79),4.58,0,.62,.08,.54),'#fff2cd');
  }
  b.quader(-H-.89,4.62,-.25,H+.89,6.12,.25,ink);
  for(let i=0;i<23;i++)b.add(V.box,mat((i-11)*.67,6.31,0,.054,.78,.18,0,0,i%2?1.06:-1.06),'#9babbb');
  b.quader(-7.88,6.47,-.15,7.88,6.56,.15,ink);
  gruppe.add(b.mesh(m),led.mesh(new THREE.MeshBasicMaterial({vertexColors:true})));
  const t=leinwand(1536,144,(g,w,h)=>{
   g.fillStyle=ink;g.fillRect(0,0,w,h);
   for(let j=0;j<h;j+=5)for(let i=0;i<w;i+=5){g.fillStyle='#324256';g.fillRect(i,j,2,2);}
   for(const s of [-1,1]){
    g.save();g.translate(w/2,h/2);g.scale(s,1);
    for(let i=0;i<9;i++){
     g.fillStyle=mischen(ink,accent,1-i*.11);
     const x=268+51*i;
     g.beginPath();g.moveTo(x,0);g.lineTo(x+38,-54);g.lineTo(x+71,-54);g.lineTo(x+33,0);g.lineTo(x+71,54);g.lineTo(x+38,54);g.fill();
    }
    g.restore();
   }
   g.fillStyle=accent;g.fillRect(0,0,w,5);g.fillRect(0,h-5,w,5);
   g.fillStyle='#fff';g.font='italic 1000 112px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+6);
  });
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
  for(const r of [0,Math.PI]){const p=new THREE.Mesh(new THREE.PlaneGeometry(2*H+1.0,1.5),new THREE.MeshBasicMaterial({map:t}));p.position.set(0,5.4,r?-0.27:0.27);p.rotation.y=r;gruppe.add(p);}
  const linie=new THREE.Mesh(new THREE.PlaneGeometry(2*H,1.2),surface({map:schach.clone(),polygonOffset:true,polygonOffsetFactor:-3}));
  linie.material.map.wrapS=THREE.RepeatWrapping;linie.material.map.repeat.set(H/4,1);linie.material.map.needsUpdate=true;
  linie.rotation.x=-Math.PI/2;linie.position.y=0.03;gruppe.add(linie);
 }
 bogen(ZIEL,'FINISH','#E9573F');bogen(START,'START','#087D69');
 // Two batched meshes per gate. Arm vertices rotate about each fan's shoulder.
 const festivalTime={value:0};
 const tribuenen=[];
 function fanZone(gate,seed,nah=true){
  const fans=new Sammler(),lights=new Sammler(),joints=new Liste();
  const rng=L.zufall(seed),ink='#13223b';
  const skin=['#ffc197','#9f5b39','#e89d6b','#764535','#f4c199'];
  const shirts=['#ff5052','#54e7d0','#118cff','#ffbe3d','#fff3df','#db5091'];
  const beam=(x,y,z,w,h,d,c)=>fans.add(V.box,mat(x,y,z,w,h,d),c);
  for(const sign of [-1,1]){
   const edge=sign*(H+.19),colour=sign===1?'#52ceff':'#ff5169';
   for(const dir of [-1,1]){
    for(let i=0;i<5;i++){
     const z=dir*(1.07+i*1.52);
     beam(edge,.56,z,.13,.84,1.49,ink);
     lights.add(V.box,mat(edge,.992,z,.14,.045,1.48),colour);
     for(const side of [-1,1])lights.add(V.box,mat(edge,.55,z+side*.22,.15,.39,.11,.68*dir),i%2?'#fff5cf':colour);
     beam(edge,.56,z+.725,.18,.91,.048,'#526176');
    }
    for(let i=0;i<10;i++){
     if(i===5)continue;
     const z=dir*(1.18+i*.72),x=sign*(H+1.02+rng()*.39);
     const scale=.9+rng()*.19;
     const tone=skin[Math.floor(rng()*skin.length)],top=shirts[Math.floor(rng()*shirts.length)];
     /* dieselben Figuren wie auf dem Gehweg, Arme hoch; die Arme schwingt der Shader */
     const stil=Math.floor(rng()*8),pivot=1.384,root=mat(x,KANTE,z,scale,scale,scale,0,-sign*Math.PI/2);
     const j={pelvis:0,body:1,head:2,eyes:3,limbs:[-1,1].map((s,k)=>({s,hip:4+k*6,knee:5+k*6,foot:6+k*6,shoulder:7+k*6,elbow:8+k*6,hand:9+k*6}))};
     const N=M.figur(stil,{haut:tone,haar:['#3d2924','#c77d37','#1c1716','#7b4a2e'][Math.floor(rng()*4)],hemd:top,hose:['#283044','#3c4a63','#5a4a3e','#2c3b34'][i%4]},j,{portrait:!!detailArt.faces&&nah,fein:nah?(ultra&&!klein?.4:.2):.06,sitzt:true});
     fans.netz(N,root,(p,n,k)=>{/* Arm um die Schulter nach oben, Ellbogen leicht gebeugt */
      const sh=N.si[k*4],eb=N.si[k*4+1],t=N.sw[k*4+1];let arm=0,el=0,q=0;
      for(const [kn,g] of [[sh,1-t],[eb,t]])for(const l of j.limbs)if(kn>=l.shoulder&&kn<=l.hand){arm+=g;q=l.s;if(kn>=l.elbow)el+=g;}
      if(!arm)return 0;
      const dreh=(v,py,px,w)=>{const c=Math.cos(w),s=Math.sin(w),dx=v.x-px,dy=v.y-py;v.x=px+dx*c-dy*s;v.y=py+dx*s+dy*c;};
      dreh(p,1.107,q*.231,q*.32*el);dreh(n,0,0,q*.32*el);
      dreh(p,1.384,q*.215,q*2.72*arm);dreh(n,0,0,q*2.72*arm);
      return arm>.6?q:0;},
      q=>q?[KANTE+pivot*scale,z+sign*q*.215*scale,i*4.12+sign+dir*.6+q*.5]:[0,0,0],joints);
     if(i%3===0){
      const add=(shape,c,...p)=>fans.add(shape,root.clone().multiply(mat(...p)),c);
      add(V.zyl6,ink,.44,2.18,.06,.016,.84,.016);
      add(V.box,colour,.68,2.42,.06,.47,.29,.027);
      add(V.box,'#fffada',.68,2.42,.06,.48,.046,.03);
      while(joints.length<fans.p.length)joints.push(KANTE+pivot*scale,z+sign*.215*scale,i*4.12+sign+dir*.6+.5);
     }
    }
   }
   for(const dir of [-1,1]){
    const x=sign*(H+.45),z=dir*.41;
    beam(x,6.35,z,1.48,.59,.22,ink);
    for(let j=0;j<5;j++)for(const row of [-1,1])
     lights.add(V.box,mat(x+(j-2)*.279,6.35+.13*row,z+dir*.14,.215,.18,.058),row===1?'#e1faff':'#ffe6b4');
   }
  }
  while(joints.length<fans.p.length)joints.push(0,0,0);
  const crowdMat=lam({vertexColors:true,emissive:night?0x191329:0x070709});
  crowdMat.onBeforeCompile=shader=>{
   shader.uniforms.festivalTime=festivalTime;
   shader.vertexShader='uniform float festivalTime; attribute vec3 joint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    if(joint.x>0.){
     float a=.42*sin(festivalTime*4.5+joint.z);
     float c=cos(a),s=sin(a);
     transformed.yz=joint.xy+mat2(c,s,-s,c)*(position.yz-joint.xy);
    }`);
  };
  const waveCrowd=crowdMat.onBeforeCompile;
  crowdMat.onBeforeCompile=shader=>{waveCrowd(shader);tailor(shader);};
  const crowd=fans.mesh(crowdMat);
  crowd.geometry.setAttribute('joint',new THREE.BufferAttribute(joints.fest(),3));
  if(nah){gate.add(lights.mesh(new THREE.MeshBasicMaterial({vertexColors:true})));tribuenen.push({gate,nah:crowd,fern:fanZone(gate,seed,false)});}
  crowd.visible=nah;gate.add(crowd);return crowd;
 }
 if(schoen){fanZone(START,48829);fanZone(ZIEL,92852);}
 /* Startampel */
 const startLichter=[];
 for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.CircleGeometry(0.32,20),new THREE.MeshBasicMaterial({color:'#331111'}));m.position.set((i-1)*0.9,3.95,0.27);START.add(m);
  const m2=m.clone();m2.material=m.material;m2.position.z=-0.27;m2.rotation.y=Math.PI;START.add(m2);startLichter.push(m.material);}
 {const b=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.95,0.5),surface({color:'#1F2326'}));b.position.set(0,3.95,0);START.add(b);}
 function setzeTor(gruppe,x,z,quer){gruppe.position.set(x,0,z);gruppe.rotation.y=quer?0:Math.PI/2;gruppe.visible=true;}
 function strecke(st){
  spN=0;spGeo.setDrawRange(0,0);spAlt.forEach(p=>p.fill(null));
  pt.length=0;zuletzt=0;rauch.forEach(r=>r.visible=false);
  if(!st){ZIEL.visible=START.visible=false;return;}
  const zk=welt.kanten[st.ziel.kante];setzeTor(ZIEL,st.ziel.x,st.ziel.z,zk.quer);
  const a=welt.knoten[st.start.von],b=welt.knoten[st.start.nach],t=0.3+5/A;
  setzeTor(START,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,a.i===b.i);
 }
 ZIEL.visible=START.visible=false;

 /* ===== Pfeile auf der Fahrbahn (Einstellung "Road arrows"): gelbe Winkel mit dunklem Rand ===== */
 const WEG_MAX=40,wegNetz=(()=>{
  const p=[],c=[],winkel=(b,l,d,y,f)=>{_c.set(f);for(const s of [-1,1]){/* ein Schenkel, Spitze nach -z */
   const a=[[0,-l],[s*b,l*.25],[s*b,l*.25+d],[0,-l+d]];for(const i of s<0?[0,1,2,0,2,3]:[0,2,1,0,3,2]){p.push(a[i][0],y,a[i][1]);c.push(_c.r,_c.g,_c.b);}}};
  winkel(1.12,1.0,1.02,0,'#141210');winkel(.98,.86,.72,.006,'#ffffff');
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  const m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.93,depthWrite:false,fog:true}),WEG_MAX);
  m.setColorAt(0,_c.set('#ffffff'));m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.count=0;m.visible=false;m.frustumCulled=false;m.renderOrder=2;scene.add(m);return m;})();
 function wegZeigen(nav,k,t){
  wegNetz.visible=false;if(!nav||!k)return;
  const l=L.wegpfeile(welt,nav,k).slice(0,WEG_MAX),ruhig=reducedMotion.matches;
  l.forEach((p,i)=>{
   /* Lichtwelle laeuft in Fahrtrichtung; hinten werden die Pfeile sanft kleiner */
   const welle=ruhig?.85:.8+.2*Math.max(0,Math.sin(t*5-p.s*.32)),g=1.15*Math.min(1,Math.max(.25,(64-p.d)/18));
   wegNetz.setMatrixAt(i,mat(p.x,.135,p.z,g*1.42,1,g*1.8,0,-p.h));
   wegNetz.setColorAt(i,_c.set(p.wende?'#ff6a3d':'#ffd21f').multiplyScalar(welle));});
  wegNetz.count=l.length;wegNetz.instanceMatrix.needsUpdate=wegNetz.instanceColor.needsUpdate=true;wegNetz.visible=l.length>0;
 }
 /* ===== Hinweispfeil ===== */
 const PFEIL=new THREE.Group();
 {const s=new THREE.Shape();s.moveTo(-0.6,-1.4);s.lineTo(0.6,-1.4);s.lineTo(0.6,0.2);s.lineTo(1.4,0.2);s.lineTo(0,1.6);s.lineTo(-1.4,0.2);s.lineTo(-0.6,0.2);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:0.3,bevelEnabled:false});g.translate(0,0,-0.15);
  const m=new THREE.Mesh(g,surface({color:'#FFC845',emissive:'#7A5300'}));m.rotation.x=-Math.PI/2;m.scale.setScalar(1.6);PFEIL.add(m);}
 PFEIL.visible=false;scene.add(PFEIL);

 /* ===== Materialien und Meshes ===== */
 const canopy=leinwand(384,384,(g,w,h)=>{
  const random=L.zufall(.311);
  for(let i=0;i<96;i++){
   const a=random()*6.283,r=140*Math.sqrt(random()),cx=192+Math.cos(a)*r,cy=192+Math.sin(a)*r;
   const val=.59+random()*.37;
   for(let j=0;j<90;j++){
    const x=cx+random()*68-34,y=cy+random()*68-34;
    const c=Math.min(255,Math.round(265*val+random()*49-y*.17));
    g.fillStyle='rgb('+c+','+c+','+c+')';g.beginPath();g.ellipse(x,y,3+random()*9,2+random()*4,random()*3,0,7);g.fill();
   }
  }
 });
 const crown=leaves.mesh(surface({map:canopy,vertexColors:true,side:THREE.DoubleSide,
  color:'#fff8df',alphaTest:.47}));
 if(schoen)crown.material.onBeforeCompile=shader=>{
  shader.uniforms.wind=waterClock;
  shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed.x+=.088*sin(position.z*.46+wind*1.6+position.y*.75);
   transformed.z+=.059*sin(position.x*.69+wind*1.26);`);
 };
 crown.castShadow=schoen;scene.add(crown);
 /* ===== Baeume aufstellen: je Art und Form ein Stamm- und ein Laubnetz ===== */
 {const bild=new THREE.CanvasTexture(M.blattBild(ultra&&!klein?1024:512));bild.colorSpace=THREE.SRGBColorSpace;bild.anisotropy=8;
  const laubMat=lam({map:bild,vertexColors:true,alphaTest:.4,side:THREE.DoubleSide,emissive:night?0x0a1020:abend?0x1a0d10:0x0c1204}),holzMat=lam({vertexColors:true});
  laubMat.onBeforeCompile=shader=>{
   shader.uniforms.wind=waterClock;
   /* Normale zeigt immer aus der Krone heraus, auch auf der Blattrueckseite */
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);nonPerturbedNormal=normal;');
   shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 ort=instanceMatrix[3].xyz;
    float hoch=smoothstep(1.5,6.,position.y);
    transformed.x+=hoch*.07*sin(ort.x*.46+wind*1.6+position.y*.8)+.018*sin(wind*4.1+position.z*5.+position.y*3.);
    transformed.z+=hoch*.05*sin(ort.z*.69+wind*1.26+position.x);`);
  };
  const gruppen=new Map(),formen=new Map();for(const b of baeume){/* stadtteilweise, damit Unsichtbares wegfaellt */
   const k=b.art+b.nr+'/'+Math.floor(b.x/110)+'/'+Math.floor(b.z/90);if(!gruppen.has(k))gruppen.set(k,[]);gruppen.get(k).push(b);}
  for(const l of gruppen.values()){
   const form=l[0].art+l[0].nr;if(!formen.has(form))formen.set(form,M.baum(l[0].art,l[0].nr,fein));
   const g=formen.get(form),holz=new THREE.InstancedMesh(g.holz,holzMat,l.length),laub=new THREE.InstancedMesh(g.laub,laubMat,l.length);
   l.forEach((b,i)=>{const m=mat(b.x,KANTE,b.z,b.gr,b.gr,b.gr,0,b.dreh);holz.setMatrixAt(i,m);laub.setMatrixAt(i,m);laub.setColorAt(i,_c.set(b.ton).multiplyScalar(night?1.75:1.5));});
   holz.userData.baum=laub.userData.baum=true;
   for(const o of [holz,laub]){o.castShadow=schoen;o.receiveShadow=schoen&&o===holz;o.computeBoundingSphere();if(l.some(b=>b.x<-8))o.layers.enable(1);scene.add(o);}
  }
 }
 const markings=surface({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 markings.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 streetPt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n streetPt=position;');
  shader.fragmentShader='varying vec3 streetPt;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float wear=fract(sin(dot(floor(streetPt.xz*32.),vec2(17.,29.)))*2971.);
   float nearRoad=1.-smoothstep(4.,22.,distance(streetPt,cameraPosition));
   outgoingLight*=1.-nearRoad*.62*step(.87,wear);
   outgoingLight+=diffuseColor.rgb*nearRoad*${night?'.34':'.03'};
   #include <opaque_fragment>`);
 };
 scene.add(MK.mesh(markings));
 const slateMap=leinwand(schoen?512:256,schoen?512:256,(g,w)=>{
  g.scale(w/512,w/512);const pick=L.zufall(811);
  for(let r=0;r<10;r++)for(let i=-1;i<12;i++){
   const x=(i+r%2*.5)*512/12,y=r*51.2;
   const shade=g.createLinearGradient(x,y,x,y+51.2);
   shade.addColorStop(0,'#77777c');shade.addColorStop(.24,'#cfcaca');
   shade.addColorStop(.91,mischen('#c3c0be','#ffffff',pick()));shade.addColorStop(1,'#66616a');
   g.fillStyle=shade;g.fillRect(x,y,42.9,51.5);g.fillStyle='#241b2455';g.fillRect(x,y,2,51);
  }
 });
 const slateMesh=slates.mesh(lam({vertexColors:true,map:slateMap,...(ultra?{bumpMap:slateMap,bumpScale:.042}:{})}));
 slateMesh.layers.enable(1);scene.add(slateMesh);
 himmel.traverse(m=>m.layers.enable(1));
 const brickHeight=ultra?leinwand(768,540,g=>{
  g.scale(3,3);g.fillStyle='#444';g.fillRect(0,0,256,180);
  for(let y=0;y<180;y+=6)for(let x=-(y%12?8:0);x<256;x+=16){
   g.fillStyle='#999';g.fillRect(x+.25,y+.3,15.5,5.5);
   g.fillStyle='#ddd';g.fillRect(x+.5,y+.6,15,4.9);
  }
  g.fillStyle='#aaa';g.fillRect(79,24,98,133);
 }):null;
 const relief={};
 const wandMat=t=>{
  const haus=texE.includes(t),st=STILE[haus?texE.indexOf(t):texO.indexOf(t)];
  let m;
  if(maximal&&st){
   const k=st.ziegel+'/'+haus,r=relief[k]||(relief[k]=[wandRelief(st,haus,false),wandRelief(st,haus,true)]);
   m=echt({map:t,vertexColors:true,normalMap:r[0],normalScale:new THREE.Vector2(1.7,1.7),roughnessMap:r[1]},.8);
  }else m=lam({map:t,vertexColors:true});
  if(!maximal&&ultra&&STILE[texO.indexOf(t)]?.ziegel){Object.assign(m,maps(brickHeight));}
  if(texE.includes(t)||texL.includes(t)){
   m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     diffuseColor.rgb*=.69+.31*smoothstep(.0,.32,fract(vMapUv.y));
    `);
   };
  }
  if(abend&&(texO.includes(t)||texE.includes(t))){
   // The window mask follows the panes on both types of facade.
   const ground=texE.includes(t);
   m.emissiveMap=leinwand(256,180,g=>{
    g.fillStyle='#000';g.fillRect(0,0,256,180);
    const left=ground?133:87,y=ground?55:39,w=ground?45:41,h=ground?22:26;
    g.save();g.beginPath();
    for(let i=0;i<2;i++)for(let j=0;j<4;j++)g.rect(left+i*w,y+j*h,w-4,h-4);
    g.clip();
    const light=g.createRadialGradient(left+w,y+32,3,left+w,y+32,77);
    light.addColorStop(0,'#fff2c4');light.addColorStop(.55,'#ffb96c');light.addColorStop(1,'#a84f30');
    g.fillStyle=light;g.fillRect(0,0,256,180);
    const atlas=detailArt.windows;
    if(atlas)g.drawImage(atlas,atlas.width*.506,atlas.height*.507,atlas.width*.238,atlas.height*.48,left,y,w*2,h*4);
    g.fillStyle='#60271899';
    for(let i=0;i<3;i++)for(const px of [left+i*4,left+2*w-7-i*4])g.fillRect(px,y,2,110);
    g.fillStyle='#57291b';g.fillRect(left+20,y,2,24);
    g.beginPath();g.arc(left+21,y+27,10,Math.PI,0);g.fill();
    g.restore();
    if(ground){g.fillStyle='#ffaa61';g.beginPath();g.arc(64,60,24,Math.PI,0);g.fill();}
   });
   m.emissive.set('#FFFFFF');
   m.onBeforeCompile=shader=>{
    shader.vertexShader='varying float facadeSeed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     facadeSeed=dot(position,normal)*.371;`);
    shader.fragmentShader='varying float facadeSeed;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     float seed=floor(facadeSeed*16.+.5)/16.;   // gerundet: sonst flimmert das Licht je Pixel
     vec2 cell=floor(vEmissiveMapUv);
     float room=fract(sin(dot(cell,vec2(12.98,78.23))+seed)*4375.5);
     float level=step(.39,room)*(.28+.7*room);
     totalEmissiveRadiance*=mix(vec3(1.,.75,.6),vec3(.75,1.,1.5),step(.88,room))*level;`);
   };
  }
  return m;
 };
 STILE.forEach((st,i)=>{if(!FO[i].leer()){const upper=FO[i].mesh(wandMat(texO[i]));upper.layers.enable(1);scene.add(upper);}if(!FE[i].leer())scene.add(FE[i].mesh(wandMat(texE[i])));});
 FL.forEach((f,i)=>{
  if(f.leer())return;
  const m=wandMat(texL[i]);
  if(abend){m.emissive.set('#FFDCAB');m.emissiveMap=texL[i];m.emissiveIntensity=0.93;}
  scene.add(f.mesh(m));
 });
 texStein.repeat.set(1/3,1/3);if(!ST.leer())scene.add(ST.mesh(boden('stein',2.6,texStein)));
 const flaechen=[GW.mesh(boden('pflaster',2.4,pflasterTex,1.7)),ZO.mesh(boden('zone',3,zoneTex,1.5)),GR.mesh(boden('gras',4,grasTex))];
 flaechen.forEach(m=>{m.userData.boden=true;scene.add(m);});
 if(schoen){
  for(const f of welt.flaechen)if(f.modell==='park')fountain((f.x1+f.x2)/2,(f.z1+f.z2)/2);
  const city=L.zufall(171);
  for(let i=0;i<9;i++){
   const x=79+i*13,z=Z2+33+city()*19,h=17+Math.floor(city()*7)*3;
   S.add(V.box,mat(x,h/2,z,11,h,13),'#4a667d');
   for(let y=2;y<h;y+=3){
    S.add(V.box,mat(x,y,z,11.3,.27,13.4),'#a2b3c2');
    for(let j=-2;j<=2;j++){
     const lit=abend&&city()<.28;
     (lit?GL:S).add(V.box,mat(x+j*2.08,y-1.11,z-6.55,1.86,1.74,.12),lit?'#ffcd83':city()<.5?'#5c8094':'#698da3');
    }
   }
   for(const a of [-5.36,5.36])S.add(V.box,mat(x+a,h/2,z-6.57,.22,h,.22),'#d0d5d7');
   S.add(V.box,mat(x,h+1,z,6,2,6),'#5f6667');
   if(i%3===0){S.add(V.zyl,mat(x,h+4,z,.087,6,.087),'#34383f');GL.add(V.kugel0,mat(x,h+7,z,.14,.15,.14),'#ff3e22');}
  }
 }
 const debris=[];
 if(schoen){
  const rnd=L.zufall(4286);
  for(const e of welt.kanten){
   if(e.art!=='strasse')continue;
   const a=welt.knoten[e.a],b=welt.knoten[e.b],yaw=e.quer?0:Math.PI/2;
   function loc(u,v){return [(a.x+b.x)*.5+(e.quer?v:u),(a.z+b.z)*.5+(e.quer?u:v)];}
   const plate=(u,v,y,w,h,c)=>{
    const [x,z]=loc(u,v);S.add(V.box,mat(x,y,z,w,.008,h,0,yaw),c);
   };
   for(const sign of [-1,1]){
    const u=sign*14,v=sign*5.09;
    plate(u,v,.009,.43,.84,'#545458');
    for(let i=-4;i<=4;i++)plate(u+i*.084,v,.015,.356,.049,'#151921');
    for(let i=-20;i<=20;i+=4){
     plate(i,sign*5.2,.015,.061,3.8,'#c6af78');
     plate(i,sign*5.07,.015,.043,3.78,'#b49d63');
    }
    const [x,z]=loc(u*.51,sign*1.29);
    for(const [r,y,c] of [[.43,.007,'#242327'],[.398,.013,'#616061'],[.36,.018,'#393938']])
     S.add(V.zyl,mat(x,y,z,r,.006,r),c);
    for(let j=-3;j<=3;j++)plate(u*.51+j*.081,sign*1.29,.022,.035,.59-j*j*.022,'#646362');
    for(let i=0;i<11;i++){
     const [x,z]=loc(rnd()*46-23,sign*(3.46+rnd()*1.53));debris.push([x,z,rnd()*7]);
    }
    for(let j=0;j<16;j++){
     const [px,pz]=loc(rnd()*41-20,sign*(5.68+rnd()*1.2));
     for(let i=-1;i<=1;i++)S.add(V.box,mat(px+i*.043,.048,pz,.032,.15+rnd()*.11,.028,0,j*.9,-i*.58),mist?'#86ac66':'#637934');
     if(j%3===0)S.add(V.kugel0,mat(px,.16,pz,.064,.043,.062),j%2?'#ffcd57':'#fffbe7');
    }
   }
  }
 }

 if(detailArt.covers&&!boards.leer()){const doors=boards.mesh(new THREE.MeshStandardMaterial({map:binding,roughness:.47,emissiveMap:binding,emissive:'#505050'}));doors.receiveShadow=true;scene.add(doors);}
 if(schoen&&detailArt.windows){
  const image=new THREE.Texture(detailArt.windows);image.colorSpace=THREE.SRGBColorSpace;image.anisotropy=4;image.needsUpdate=true;
  for(const batch of [windows,litWindows]){
   if(batch.leer())continue;
   const lit=batch===litWindows;
   const glass=new THREE.MeshStandardMaterial({map:image,emissiveMap:image,emissive:lit?'#ffdab1':'#555e71',emissiveIntensity:lit?1.42:night?.24:.42,roughness:.24,metalness:.09});
   glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
     outgoingLight=mix(outgoingLight,outgoingLight*.61+vec3(.11,.145,.2),edge);
     #include <opaque_fragment>`);
   };
   const obj=batch.mesh(glass);obj.receiveShadow=true;scene.add(obj);
  }
 }
 scene.add(S.mesh(farbig));
 AG.malen();
 const schildMat=surface({map:AG.tex,emissiveMap:AG.tex,emissive:abend?'#b4acaa':'#373737',color:'#F2F2F2',side:THREE.FrontSide,polygonOffset:true,polygonOffsetFactor:-1});
 scene.add(SCH.mesh(schildMat));
 if(!GL.leer()){
  const lights=GL.mesh(new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color().setScalar(abend?2.45:1.24)}));
  lights.layers.enable(1);scene.add(lights);
 }
 const schattenBild=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const v=g.createRadialGradient(64,64,4,64,64,62);v.addColorStop(0,'rgba(255,255,255,.85)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);return t;})();
 const steam=[];
 if(schoen){
  const cloud=new THREE.SpriteMaterial({map:schattenBild,color:'#fff6df',transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending});
  for(const room of patrons)for(const side of [-1,1])for(let i=0;i<3;i++){
   const o=new THREE.Sprite(cloud);
   room.add(o);steam.push({o,i,side});
  }
  if(night){
   const beam=new THREE.ConeGeometry(2.42,5,14,1,true);
   const light=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying float h;void main(){gl_FragColor=vec4(1.,.79,.48,.079*h*h);}'});
   const pool=new THREE.InstancedMesh(beam,light,lampen.length);
   lampen.forEach(([x,z],i)=>pool.setMatrixAt(i,mat(x,2.61,z,1,1,1)));scene.add(pool);
  }
 }
 const schattenMat=new THREE.MeshBasicMaterial({map:schattenBild,color:'#1E1A14',transparent:true,opacity:0.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4});
 if(!SCHATTEN.leer())scene.add(SCHATTEN.mesh(schattenMat));

 // Lichtkegel als ein gemeinsames Mesh, keine Lichtquelle je Laterne.
 const glanz=(farbe,staerke)=>new THREE.MeshBasicMaterial({map:schattenBild,color:farbe,
  opacity:staerke,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
 if(abend){
  const licht=new Sammler(),punkte=[];
  for(const [x,z,nx,nz] of lampen){
   if(night)licht.add(V.ebene,mat(x+nx*3,.052,z+nz*3,5.3,17,1,-Math.PI/2,0,nx?0:Math.PI/2),'#ffd798',[0,0,1,1]);
   licht.add(V.ebene,mat(x+nx*2.2,0.042,z+nz*2.2,10,10,1,-Math.PI/2),'#FFD29A',[0,0,1,1]);
   licht.add(V.ebene,mat(x,KANTE+0.04,z,4.6,4.6,1,-Math.PI/2),'#FFC26B',[0,0,1,1]);
   punkte.push(x,KANTE+4.92,z);
  }
  for(const [x,z,yaw,y,w,c,shop] of spill){
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   const transform=mat(x+nx*.035,y,z+nz*.035,w,shop?4:3.9,1,0,yaw);
   if(!shop)licht.add(V.ebene,transform,c,[0,0,1,1]);
   const floor=mat(x+nx*.52,KANTE+.043,z+nz*.52,w,shop?5:3,1,-Math.PI/2,0,yaw);
   licht.add(V.ebene,floor,c,[0,0,1,1]);
  }
  const lm=glanz(night?'#ffcd9c':'#FFCD87',night?.11:.16);lm.vertexColors=true;scene.add(licht.mesh(lm));
  const lp=new THREE.BufferGeometry();lp.setAttribute('position',new THREE.Float32BufferAttribute(punkte,3));
  scene.add(new THREE.Points(lp,new THREE.PointsMaterial({size:2.7,map:schattenBild,color:'#FFC374',
   transparent:true,blending:THREE.AdditiveBlending,opacity:0.82,depthWrite:false})));
 }

 /* Eine Schattenkarte fuer die gesamte statische Stadt und beide Kameras.
    Bewegte Objekte empfangen Schatten und haben eigene Kontaktschatten. */
 if(schoen){
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  sonne.position.set(X2/2-240,abend?158:295,Z2/2+170);
  sonne.target.position.set(X2/2,0,Z2/2);
  scene.add(sonne.target);
  sonne.castShadow=true;
  const size=Math.min(renderer.capabilities.maxTextureSize,ultra&&!opts.mobil?4096:2048);
  sonne.shadow.mapSize.set(size,size);
  Object.assign(sonne.shadow.camera,{left:-245,right:245,top:200,bottom:-200,near:100,far:760});
  sonne.shadow.camera.updateProjectionMatrix();
  sonne.shadow.bias=-0.00015;
  sonne.shadow.normalBias=0.11;
  sonne.shadow.radius=1.6;
  scene.children.forEach(o=>{
   if(o.isMesh&&o.material.isMeshStandardMaterial&&!o.material.transparent){
    o.receiveShadow=true;
    o.castShadow=!o.userData.boden&&o!==pavement&&![grasTex,asphaltTex,pflasterTex,zoneTex].includes(o.material.map);
   }
  });
 }

 /* ===== Go-Karts ===== */
 // Geometrien mit abgerundeten Kanten je Abmessung teilen.
 const teile=new Map();
 function rundBox(x,y,z){
  const key=[x,y,z].join('/');
  if(teile.has(key))return teile.get(key);
  const r=Math.min(0.085,x*0.32,y*0.32,z*0.32);
  const geo=new THREE.BoxGeometry(x,y,z,4,4,4);
  const {position,normal}=geo.attributes;
  const ecke=new THREE.Vector3(x/2-r,y/2-r,z/2-r);
  const min=ecke.clone().negate(),kern=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
   _v.fromBufferAttribute(position,i);
   kern.copy(_v).clamp(min,ecke);
   _v.sub(kern).normalize();normal.setXYZ(i,_v.x,_v.y,_v.z);
   _v.multiplyScalar(r).add(kern);position.setXYZ(i,_v.x,_v.y,_v.z);
  }
  teile.set(key,geo);return geo;
 }
 // Reflexion von Himmel, Dachlinie und Fahrbahn im Lack.
 if(!glazing.leer())scene.add(glazing.mesh(pane));
 const paint=c=>surface({color:c},c==='#1D1F22'?.62:.245,c==='#8A9096'||c==='#FFBD26'?.8:.26,.057);
 {const lackMat=maximal?new THREE.MeshPhysicalMaterial({roughness:.34,metalness:.25,clearcoat:1,clearcoatRoughness:.06,vertexColors:true,...maps(null),normalScale:new THREE.Vector2(.055,.055)}):surface({vertexColors:true},.28,.29,.05);
  const teilMat=surface({vertexColors:true},.54,.26),glasMat=surface({vertexColors:true},.115,.32,.01),
   lichtMat=surface({vertexColors:true,emissive:abend?0x2a2320:0x14110f},.23);
  const wer=['kompakt','limousine','gelaende','kombi','transporter','kompakt','taxi','limousine'],gruppen=new Map();
  welt.autos.forEach((a,i)=>{const typ=wer[i%wer.length];if(!gruppen.has(typ))gruppen.set(typ,[]);gruppen.get(typ).push(a);});
  for(const [typ,alle] of gruppen){const g=M.auto(typ,ultra&&!klein?1:schoen?.6:.4);
   for(const [k,m] of [['lack',lackMat],['teile',teilMat],['glas',glasMat],['licht',lichtMat]])for(const a0 of alle){const l=[a0];
    const o=new THREE.InstancedMesh(g[k],m,l.length);
    /* geparkt in Fahrtrichtung (Linksverkehr) */
    l.forEach((a,i)=>{const kn=welt.knoten[welt.kanten[a.kante].a],seite=a.quer?a.x-kn.x:a.z-kn.z;
     o.setMatrixAt(i,mat(a.x,0,a.z,1,1,1,0,a.quer?(seite<0?0:Math.PI):(seite<0?-Math.PI/2:Math.PI/2)));
     if(k==='lack')o.setColorAt(i,_c.set(typ==='taxi'?'#16181d':typ==='transporter'?'#eef0f0':a.farbe));});
    o.castShadow=schoen&&k!=='licht';o.receiveShadow=schoen;o.computeBoundingSphere();scene.add(o);
   }
  }
 }
 const GB=new THREE.BoxGeometry(1,1,1),GZ=new THREE.CylinderGeometry(1,1,1,24),GS=new THREE.SphereGeometry(1,28,18),GK=new THREE.CapsuleGeometry(1,1,4,10);
 function teil(el,geo,m,x,y,z,sx,sy,sz,rx,ry,rz){
  if(geo===GB&&(m.isMeshStandardMaterial)){geo=rundBox(sx,sy,sz);sx=sy=sz=1;}
  const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx||0,ry||0,rz||0);el.add(o);return o;
 }
 function kart(farbe,nr){
  const g=new THREE.Group(),k=new THREE.Group();g.add(k);
  let mF=paint(farbe),mS=paint('#1D1F22'),mG=paint('#8A9096'),mW=paint('#FFFFFF'),mR=surface({color:'#151515'});
  const gold=paint('#FFBD26'),tyre=surface({color:'#232530'},.95,0,.32);
  if(schoen){
   mF.dispose();mF=new THREE.MeshPhysicalMaterial({color:farbe,metalness:.39,roughness:.27,clearcoat:1,clearcoatRoughness:.135,iridescence:opts.kit===3?.87:0});
  }
  // Each cross section defines the width, shoulder and crown of a panel.
  function fairing(rows,material,x=0){
   const points=[],faces=[];
   rows.forEach(([z,r,y,h],i)=>{
    const ring=[[-.84,0],[-1,.23],[-.98,.65],[-.76,.94],[0,1],[.76,.94],[.98,.65],[1,.23],[.84,0]];
    ring.forEach(([u,v],j)=>{
     points.push(x+r*u,y+h*v,z);
     if(!i)return;
     const a=(i-1)*9+j,b=(i-1)*9+(j+1)%9;
     faces.push(a,a+9,b,b,a+9,b+9);
    });
   });
   const last=points.length/3-9;
   for(let i=1;i<8;i++)faces.push(0,i,i+1,last,last+i+1,last+i);
   const body=new THREE.BufferGeometry();body.setIndex(faces);
   body.setAttribute('position',new THREE.Float32BufferAttribute(points,3));body.computeVertexNormals();
   k.add(new THREE.Mesh(body,material));
  }
  const carbon=leinwand(64,64,(ctx,w,h)=>{
   ctx.fillStyle='#171d28';ctx.fillRect(0,0,w,h);
   for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    ctx.fillStyle=(j+i)%2?'#292f3c':'#111721';ctx.fillRect(i*8,j*8,7,7);
   }
  },[8,2]);
  const composite=surface({map:carbon},.39,.33,.23);
  fairing([[-1.42,.19,.28,.09],[-1.17,.37,.31,.17],[-.71,.34,.36,.33],[-.57,.29,.43,.29]],mF);
  fairing([[.49,.29,.42,.49],[.68,.46,.39,.45],[1,.49,.35,.36],[1.27,.68,.33,.31],[1.39,.67,.34,.27]],mF);
  for(const side of [-1,1]){
   fairing([[-.62,.08,.23,.09],[-.39,.19,.21,.23],[.07,.21,.19,.35],[.5,.18,.22,.33],[.7,.1,.31,.25]],mF,.57*side);
   teil(k,GB,composite,side*.62,.22,0,.42,.065,1.22);
   teil(k,GB,mW,side*.726,.4,.12,.044,.036,.83,-.12);
   teil(k,GB,composite,side*.56,.53,.27,.25,.034,.4,-.08);
   teil(k,GB,mS,side*.56,.82,1.075,.046,.48,.12,.42);
  }
  teil(k,GB,composite,0,.234,1.27,1.45,.125,.29,.09);
  for(let i=-3;i<=3;i++)teil(k,GB,mS,i*.202,.196,1.34,.028,.115,.242,.24,i*.09);
  /* vorwaerts = -z */
  teil(k,GB,mS,0,0.22,0,1.25,0.08,2.3);
  teil(k,GB,mF,0,0.38,-0.95,1.0,0.22,0.6);                       // Nase
  teil(k,GB,mF,0,0.33,-1.32,1.45,0.14,0.22);                     // Frontspoiler
  for(const s of [-1,1])teil(k,GB,mF,s*0.62,0.36,0.1,0.22,0.26,1.3);   // Seitenkaesten
  teil(k,GB,mS,0,0.5,0.25,0.62,0.12,0.6);                          // Sitz
  teil(k,GB,mS,0,0.82,0.55,0.62,0.6,0.12);
  teil(k,GB,mG,0.25,0.5,0.95,0.5,0.4,0.45);                        // Motor

  teil(k,GB,mF,0,0.42,1.25,1.5,0.12,0.18);                         // Heckstossstange
  /* Nummer */
  const nt=leinwand(128,128,(g2,W,H)=>{g2.fillStyle='#FFFFFF';g2.beginPath();g2.arc(64,64,60,0,7);g2.fill();g2.fillStyle='#111';g2.font='900 84px '+SCHRIFT;g2.textAlign='center';g2.textBaseline='middle';g2.fillText(String(nr),64,70);},null);
  const np=new THREE.Mesh(new THREE.CircleGeometry(.155,28),surface({map:nt},.44));np.position.set(0,.587,-.965);np.rotation.x=-Math.PI/2-.395;k.add(np);
  /* Raeder */
  const raeder=[],lenk=[];
  for(const [x,z,v] of [[-0.72,-0.82,1],[0.72,-0.82,1],[-0.74,0.85,0],[0.74,0.85,0]]){
   const h=new THREE.Group();h.position.set(x,0.27,z);g.add(h);
   const r=new THREE.Group();h.add(r);
   const width=v?.115:.153,side=Math.sign(x);
   const profile=[[.143,-1],[.232,-1],[.259,-.93],[.27,-.78]];
   for(const u of [-.49,0,.49])profile.push([.272,u-.053],[.26,u-.025],[.26,u+.025],[.272,u+.053]);
   profile.push([.27,.78],[.259,.93],[.232,1],[.143,1],[.143,-1]);
   const rubber=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y*width)),36);
   teil(r,rubber,tyre,0,0,0,1,1,1,0,0,Math.PI/2);
   teil(r,GZ,mS,0,0,0,.15,width*1.94,.15,0,0,Math.PI/2);
   const rim=new Sammler();
   for(let i=0;i<7;i++){
    const a=2*Math.PI*i/7;
    rim.add(V.box,mat(side*width,.083*Math.cos(a),.083*Math.sin(a),.03,.134,.029,a),i%2?'#c5ceda':'#818998');
   }
   r.add(rim.mesh(farbig));
   for(const [rad,thick,paint] of [[.147,.011,mG],[.202,.005,gold]]){
    teil(r,new THREE.TorusGeometry(rad,thick,5,32),paint,side*(width+.004),0,0,1,1,1,0,Math.PI/2);
   }
   teil(r,GZ,gold,side*(width+.012),0,0,.043,.039,.043,0,0,Math.PI/2);
   raeder.push(r);if(v)lenk.push(h);}
  if(schoen){
   const tread=leinwand(512,128,(c,w,h)=>{
    c.fillStyle='#dedede';c.fillRect(0,0,w,h);
    const rand=L.zufall(872);
    for(let j=0;j<2200;j++){c.fillStyle=j%2?'#a7a7a7':'#ffffff';c.fillRect(rand()*512,rand()*128,rand()*7,1);}
    c.strokeStyle='#4b4b4b';c.lineWidth=2;
    for(let x=0;x<=512;x+=16){c.beginPath();c.moveTo(x,24);c.lineTo(x+7,64);c.lineTo(x,104);c.stroke();}
   });
   tyre.map=tread;tyre.roughness=wet?.46:.83;
   for(const s of [-1,1]){
    for(let i=0;i<8;i++){
     const a=i*Math.PI/4;
     teil(k,GZ,mG,s*.34+.079*Math.cos(a),.31+.079*Math.sin(a),1.473,.009,.018,.009,Math.PI/2);
    }
    for(let i=0;i<7;i++)teil(k,GB,mG,s*.49,.59+i*.029,.88,.259,.014,.33);
    for(let i=0;i<6;i++)teil(k,new THREE.TorusGeometry(.051,.009,5,12),gold,s*.61,.31+i*.041,.69,1,1,1,Math.PI/2);
    teil(k,GZ,mG,s*.61,.424,.69,.024,.33,.024);
    for(let i=0;i<3;i++)teil(k,GZ,mG,s*(.62+.086*i),.55,1.441,.012,.014,.012,Math.PI/2);
   }
  }
  /* Lenkrad */
  const lr=new THREE.Group();lr.position.set(0,0.87,-0.35);lr.rotation.x=-0.9;k.add(lr);teil(lr,new THREE.TorusGeometry(0.17,0.03,6,16),mS,0,0,0,1,1,1);
  /* Fahrer: Anzug in Teamfarbe, Helm mit Visier */
  const f=new THREE.Group();f.position.set(0,0.55,0.25);k.add(f);
  teil(f,GK,mF,0,0.32,0,0.23,0.216,0.18);
  const helm=new THREE.Group();helm.position.set(0,0.82,-0.02);f.add(helm);
  const wrap=leinwand(512,256,(c,w,h)=>{
   c.fillStyle=farbe;c.fillRect(0,0,w,h);
   for(const sign of [-1,1]){
    c.save();c.translate(128,0);c.scale(sign,1);
    for(const [offset,color] of [[0,'#151931'],[10,'#fff9e6'],[17,farbe]]){
     c.fillStyle=color;c.beginPath();c.moveTo(0,166+offset);c.lineTo(91,94+offset);c.lineTo(236,120+offset);c.lineTo(236,242);c.lineTo(0,242);c.fill();
    }
    c.restore();
   }
   c.fillStyle='#171827';c.fillRect(0,186,512,50);c.fillRect(107,0,42,128);
   c.fillStyle='#f8c243';c.fillRect(121,0,14,132);
   c.fillStyle='white';c.font='italic 900 39px Arial';c.textAlign='center';c.fillText('0'+nr,128,168);
  });
  if(opts.kit){
   const c=wrap.image.getContext('2d');
   for(let j=0;j<16;j++){c.fillStyle=j%2?'#f8cb60':'#17172a';c.fillRect(j*32,184,32,14);}
  }
  const shell=paint('#ffffff');shell.map=wrap;
  teil(helm,GS,shell,0,0,0,.202,.209,.222);
  const visor=surface({color:'#0d1832'},.11,.58,.012);
  teil(helm,new THREE.SphereGeometry(1,36,14,Math.PI,Math.PI,1.12,.78),visor,0,0,-.002,.214,.219,.246);
  for(const d of [-1,1])teil(helm,GZ,mG,d*.21,.001,0,.028,.012,.028,0,0,Math.PI/2);
  for(const s of [-1,1]){
   teil(f,GK,mF,s*0.22,0.4,-0.12,0.079,0.144,0.079,0.78);
   teil(f,GZ,mW,s*.22,.43,-.09,.081,.04,.081,.78);
   teil(f,GZ,mS,s*.22,.399,-.12,.081,.032,.081,.78);
   teil(f,GB,mS,s*.135,.419,-.133,.059,.329,.065,.09,0,-s*.2);
   teil(f,GB,gold,s*.135,.37,-.168,.064,.065,.014);
   teil(k,GB,mF,s*.83,.39,.09,.024,.188,.84,-.11);
   teil(k,GB,mW,s*.846,.425,.09,.01,.032,.83,-.11);
   teil(k,GB,mS,s*.846,.345,.09,.01,.059,.83,-.11);
   teil(f,GK,mF,s*0.2,0.29,-0.4,0.07,0.13,0.07,1.76,0.14);
   teil(f,GS,mS,s*0.17,0.32,-0.6,0.085,0.088,0.088);
   teil(f,GK,mS,s*0.13,0.07,-0.39,0.1,0.31,0.1,Math.PI/2.2);
  }
  for(const s of [-1,1]){
   teil(f,GB,mW,s*.151,.322,.127,.018,.341,.025,0,0,-s*.2);
   teil(f,GK,mS,s*.148,.071,-.708,.094,.084,.162,-.31);
   teil(f,GB,gold,s*.148,.114,-.764,.174,.017,.036);
   teil(helm,GZ,gold,s*.218,.001,0,.014,.012,.014,0,0,Math.PI/2);
   for(let j=0;j<3;j++)teil(helm,GB,mS,s*(.04+j*.028),.108,.178-j*.01,.017,.016,.036,-.49);
  }
  /* Lackstreifen, Visier und Nackenschutz */
  helm.scale.setScalar(1.34);


  teil(f,GS,mS,0,0.61,0,0.24,0.07,0.18);
  const licht=new THREE.MeshBasicMaterial({color:'#B31313'});

  /* Heckfluegel, Rueckleuchten und Diffusor */
  teil(k,GB,mS,0,0.29,1.25,1.15,0.14,0.2);
  for(const s of [-1,1]){
   teil(k,GB,mS,s*0.39,0.7,1.02,0.06,0.6,0.14,0.25);
   teil(k,GB,mF,s*0.86,0.98,1.12,0.06,0.22,0.46,-0.12);
   teil(k,GB,gold,s*0.65,0.465,0.07,0.13,0.06,1.36);
   teil(k,GB,mS,s*0.48,0.46,1.35,0.4,0.16,0.08);
   teil(k,GB,licht,s*0.48,0.47,1.397,0.33,0.065,0.02);
   teil(k,GZ,mG,s*0.34,0.31,1.38,0.082,0.16,0.082,Math.PI/2);
   teil(k,GZ,mS,s*0.34,0.31,1.468,0.061,0.02,0.061,Math.PI/2);
  }
  teil(k,GB,composite,0,0.98,1.1,1.72,0.1,0.36,-0.14);
  teil(k,GB,mF,0,1.068,1.12,1.77,.048,.32,-.18);
  teil(k,GB,mW,0,1.105,1.275,1.7,.012,.035);
  teil(k,GB,composite,0,.49,1.4,1.55,.195,.065);
  for(const side of [-1,1]){
   for(let j=0;j<5;j++)teil(k,GB,licht,side*(.29+j*.091),.51,1.441,.062,.088,.017,0,0,-side*.36);
   teil(k,GB,licht,side*.488,.414,1.44,.48,.014,.017);
  }
  const foilLight=new THREE.MeshBasicMaterial({color:'#fff5cc'});
  for(const d of [-1,1]){
   teil(k,GB,foilLight,d*.86,1.012,1.358,.045,.086,.01);
   for(let j=0;j<5;j++)teil(k,GB,composite,d*(.15+j*.06),.675-j*.008,1.183,.025,.023,.24,.21);
  }
  const folie=leinwand(512,48,(g,w,h)=>{
   g.fillStyle='#0B1423';g.fillRect(0,0,w,h);
   for(let i=0;i<32;i++)for(let j=0;j<3;j++)if((i<8||i>23)&&(i+j)%2){
    g.fillStyle='#FFF';g.fillRect(i*16,j*16,16,16);
   }
   g.fillStyle='#FFF';g.textAlign='center';g.font='italic 900 39px Arial';g.fillText('HILLTOP  0'+nr,256,38);
  });
  teil(k,V.ebene,surface({map:folie},.42,.09),0,1.002,1.286,1.56,0.114,1,-0.14);
  for(const d of [-1,1]){
   teil(k,GB,mS,d*0.57,0.45,0.36,0.17,0.18,0.78);
   teil(k,GB,mF,d*0.5,0.55,0.74,0.23,0.2,0.75,-0.25);
   teil(k,GB,mG,d*0.2,0.24,1.22,0.035,0.21,0.37);
  }
  teil(k,GB,mS,0,0.71,1.1,0.72,0.15,0.12);
  for(let j=0;j<3;j++)teil(k,GB,mG,0,0.66+j*0.05,1.17,0.61,0.018,0.03);
  const schein=new THREE.MeshBasicMaterial({color:abend?'#FFFACF':'#ABC2D0'});
  for(const d of [-1,1])teil(k,GB,schein,d*0.33,0.42,-1.26,0.23,0.076,0.04);
  const bremslicht=new THREE.SpriteMaterial({color:'#FF2818',map:schattenBild,transparent:true,
   depthWrite:false,blending:THREE.AdditiveBlending});
  for(const d of [-1,1]){
   const l=new THREE.Sprite(bremslicht);l.position.set(0.48*d,0.47,1.49);l.scale.set(0.83,0.56,1);k.add(l);
  }
  teil(k,GB,licht,0,.48,1.442,.159,.06,.025);
  const flamme=new THREE.Group();k.add(flamme);
  // A soft blue plasma core with a tapered, fading sheath.
  const trail=leinwand(64,256,(ctx,w,h)=>{
   const v=ctx.createLinearGradient(0,0,0,h);
   v.addColorStop(0,'#2f50ff00');v.addColorStop(.33,'#2587ff4a');
   v.addColorStop(.7,'#31cfffba');v.addColorStop(1,'#eeffff');
   ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
  });
  for(const s of [-1,1])for(const kern of [true,false]){
   const m=new THREE.MeshBasicMaterial({map:trail,color:kern?'#ffffff':'#41bcff',transparent:true,
    opacity:kern?1:.64,blending:THREE.AdditiveBlending,depthWrite:false});
   const l=kern?.81:1.55,r=kern?.069:.113;
   teil(flamme,new THREE.CylinderGeometry(.008,r,l,16,1,true),m,s*.34,.31,l/2,1,1,1,Math.PI/2);
  }
  const glutfleck=glanz('#21ADFF',0.72);
  const reflex=teil(g,V.ebene,glutfleck,0,0.043,1.99,2.4,2.3,1,-Math.PI/2);
  const aura=new THREE.SpriteMaterial({map:schattenBild,color:'#40CAFF',transparent:true,
   depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.72});
  for(const d of [-1,1]){
   const glow=new THREE.Sprite(aura);glow.position.set(0.34*d,.31,0.27);glow.scale.setScalar(0.48);flamme.add(glow);
  }
  flamme.position.z=1.46;
  if(night||overcast||mist){
   for(const side of [-1,1]){
    teil(g,V.ebene,glanz('#ee123a',.46),side*.49,.052,1.77,.76,2.1,1,-Math.PI/2);
    teil(g,V.ebene,glanz('#addfff',.37),side*.98,.068,-5.24,2.56,9,1,-Math.PI/2,0,side*.12);
   }
   teil(g,V.ebene,glanz(nr===1?'#ff2656':'#227aff',.65),0,.055,0,3.8,4.1,1,-Math.PI/2);
  }
  if(abend){
   const strahl=teil(g,V.ebene,glanz(night?'#accaff':'#FFF0BF',night?.17:.29),0,0.05,-5.1,5.3,10,1,-Math.PI/2);
   strahl.renderOrder=1;
  }
  // Merge rigid parts only within their own moving coordinate frame.
  for(const root of [k,f,helm,...raeder]){
   const sets=new Map();
   for(const o of root.children){
    if(!o.isMesh||o.material.transparent||o.material.map)continue;
    if(!sets.has(o.material))sets.set(o.material,[]);
    sets.get(o.material).push(o);
   }
   for(const [material,objects] of sets){
    if(objects.length<2)continue;
    const merged=new Sammler();
    for(const o of objects){
     o.updateMatrix();
     const mesh=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
     merged.add(mesh,o.matrix,'#fff');root.remove(o);
     if(mesh!==o.geometry)mesh.dispose();
    }
    root.add(merged.mesh(material));
   }
  }
  k.traverse(o=>{if(o.isMesh)o.receiveShadow=schoen;});
  for(const side of [-1,1])for(const z of [-.82,.85]){
   teil(g,V.ebene,schattenMat,side*.74,.035,z,.87,.92,1,-Math.PI/2);
  }
  const sch=new THREE.Mesh(new THREE.PlaneGeometry(4.1,5.25),schattenMat.clone());
  sch.material.opacity=0.98;sch.rotation.x=-Math.PI/2;sch.position.y=0.032;g.add(sch);
  /* Marke ueber dem Kart (fuer das andere Team gut zu sehen) */
  const badge=leinwand(192,144,(ctx,w,h)=>{
   const tint=nr===1?'#ff5362':'#4bc4ff';
   ctx.fillStyle='#061127';ctx.strokeStyle=tint;ctx.lineWidth=7;
   ctx.beginPath();ctx.roundRect(16,8,160,79,20);ctx.fill();ctx.stroke();
   ctx.fillStyle='white';ctx.textAlign='center';ctx.font='italic 900 61px Arial';
   ctx.fillText('P'+nr,w/2,69);
   ctx.beginPath();ctx.moveTo(52,100);ctx.lineTo(96,120);ctx.lineTo(140,100);
   ctx.lineWidth=15;ctx.stroke();
  });
  const marke=new THREE.Sprite(new THREE.SpriteMaterial({map:badge,depthWrite:false,transparent:true}));
  marke.scale.set(.96,.72,1);g.add(marke);
  g.userData={k,f,raeder,lenk,helm,flamme,reflex,licht,bremslicht,sch,marke};
  scene.add(g);return g;
 }
 // Keep the text overlay native and sharp. The colour pass reads only
 // the 3D framebuffer. In split screen each camera retains its own view.
 function finishLine(){
  const target=new THREE.WebGLRenderTarget(1,1,{depthTexture:new THREE.DepthTexture(1,1),type:THREE.HalfFloatType});
  const buffer=()=>new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,type:THREE.HalfFloatType});
  const bloom=buffer(),history=[];
  const screen=new THREE.Scene(),lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const matrix=()=>new THREE.Matrix4(),pair=()=>[matrix(),matrix()];
  const u={rainy:{value:wet},sunPos:{value:new THREE.Vector3()},clock:waterClock,strahl:{value:0},rgbTex:{value:target.texture},depthTex:{value:target.depthTexture},lastImage:{value:null},
   resolved:{value:null},glow:{value:bloom.texture},pixel:{value:new THREE.Vector2()},
   extent:{value:new THREE.Vector2()},worldFromClip:{value:matrix()},prevVP:{value:matrix()},
   localFromWorld:{value:pair()},prevObject:{value:pair()},valid:{value:false},cabinView:{value:false},
   shutter:{value:0},air:{value:new THREE.Color(HORIZONT)},exposure:{value:night?1.32:abend?1.15:1.04}};
  const common=`
   varying vec2 coord;
   uniform sampler2D rgbTex,depthTex,lastImage,resolved,glow;
   uniform vec2 pixel,extent;
   uniform mat4 worldFromClip,prevVP,localFromWorld[2],prevObject[2];
   uniform bool valid,cabinView;
   uniform float shutter,exposure,strahl;
   uniform vec3 air,sunPos;uniform float clock;uniform bool rainy;
   float depthAt(vec2 uv){return 90./(900.-texture2D(depthTex,uv).r*899.9);}
   vec3 surface(vec2 uv){return vec3((uv-.5)*extent,-1.)*depthAt(uv);}
   // World reprojection with rigid motion compensation inside each kart's bounds.
   vec3 previous(vec2 uv,float depth){
    if(!valid||(cabinView&&depth<1.6))return vec3(uv,depth);
    vec4 world=worldFromClip*vec4(uv*2.-1.,texture2D(depthTex,uv).r*2.-1.,1.);
    world/=world.w;
    for(int i=0;i<2;i++){
     vec4 local=localFromWorld[i]*world;
     if(all(lessThan(abs(local.xyz-vec3(0.,.77,0.)),vec3(1.09,.765,1.66)))){
      world=prevObject[i]*local;break;
     }
    }
    vec4 old=prevVP*world;
    return vec3(.5+.5*old.xy/max(.001,old.w),old.w);
   }
  `;
  const pass=code=>new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:common+code});
  const temporal=pass(`
   void main(){
    vec3 p=surface(coord);
    float depth=-p.z;
    vec3 c=texture2D(rgbTex,coord).rgb;
    // Spatial fallback on cuts, before there is a usable history.
    if(!valid){
     vec3 dx=texture2D(rgbTex,coord+vec2(pixel.x,0.)).rgb+texture2D(rgbTex,coord-vec2(pixel.x,0.)).rgb;
     vec3 dy=texture2D(rgbTex,coord+vec2(0.,pixel.y)).rgb+texture2D(rgbTex,coord-vec2(0.,pixel.y)).rgb;
     vec3 contrast=abs(dx+dy-4.*c);
     c=mix(c,(dx+dy)*.25,.25*smoothstep(.15,.55,max(contrast.r,max(contrast.g,contrast.b))));
    }
    vec3 n=normalize(cross(dFdx(p),dFdy(p))+vec3(0.,0.,.0000001));
    float ao=0.;
    if(depth<58.){
     vec2 dir=vec2(.82,.57);
     for(int i=0;i<${ultra?12:7};i++){
      float r=(float(i)+1.)/${ultra?'12.':'7.'};
      vec2 uv=coord+dir*(.034+.91*r*r)/(extent*max(.6,depth));
      vec3 d=surface(uv)-p;
      float len=length(d);
      ao+=max(0.,dot(n,d)-.006-.12*len)/(.002+len)*(1.-smoothstep(.14,1.24,len));
      dir=mat2(-.737,.676,-.676,-.737)*dir;
     }
     ao=min(.52,ao*${ultra?'.16':'.27'})*(1.-smoothstep(20.,58.,depth));
    }
    float haze=(1.-exp(-.0021*depth))*(1.-smoothstep(72.,190.,depth));
    c=mix(c*(1.-ao),air,haze);
    vec3 prev=previous(coord,depth);
    if(valid&&prev.z>0.&&all(lessThan(abs(prev.xy-.5),vec2(.5)))){
     vec4 old=texture2D(lastImage,prev.xy);
     // Depth rejection handles disocclusions. Bound residual history by the
     // current neighbourhood to limit trails from particles and animated limbs.
     float reliability=1.-smoothstep(.008,.04,abs(old.a-prev.z)/max(1.,prev.z));
     vec3 lo=c,hi=c;
     for(int i=0;i<4;i++){
      vec2 delta=i<2?vec2(i==0?1.:-1.,0.):vec2(0.,i==2?1.:-1.);
      vec3 tap=texture2D(rgbTex,coord+delta*pixel).rgb*(1.-ao);
      lo=min(lo,tap);hi=max(hi,tap);
     }
     float w=mix(.81,.37,smoothstep(.6,12.,length((prev.xy-coord)/pixel)));
     c=mix(c,clamp(old.rgb,lo-.002,hi+.002),w*reliability);
    }
    gl_FragColor=vec4(c,depth);
   }`);
  const bright=pass(`
   void main(){
    vec3 sum=vec3(0.);
    for(int i=0;i<4;i++){
     vec2 delta=vec2(i<2?1.:-1.,i==0||i==2?1.:-1.);
     vec3 c=texture2D(resolved,coord+pixel*delta).rgb;
     float light=max(c.r,max(c.g,c.b));
     sum+=min(c,vec3(6.))*smoothstep(.7,1.55,light);
    }
    gl_FragColor=vec4(sum*.25,1.);
   }`);
  const present=pass(`
   // Neutral shoulder with progressive highlight desaturation.
   vec3 film(vec3 x){
    x=max(vec3(0.),x-.012);
    float peak=max(x.r,max(x.g,x.b));
    if(peak<.72)return x;
    float mapped=1.-.0784/(peak-.44);
    return mix(x*mapped/peak,vec3(mapped),1.-1./(1.+.21*(peak-mapped)));
   }
   void main(){
    vec4 src=texture2D(resolved,coord);
    vec3 c=src.rgb;
    if(shutter>0.){
     vec2 v=(previous(coord,src.a).xy-coord)/pixel;
     float speed=length(v);
     if(speed>1.3){
      vec2 line=pixel*v*min(shutter,13./speed)*smoothstep(1.3,4.,speed);
      float weight=1.;
      for(int i=1;i<=6;i++){
       vec4 tap=texture2D(resolved,coord+line*(float(i)/6.-.58));
       float w=1.-smoothstep(.025,.16,abs(tap.a-src.a)/max(1.,src.a));
       c+=tap.rgb*w;weight+=w;
      }
      c/=weight;
     }
    }
    vec3 bloom=texture2D(glow,coord).rgb*2.;
    vec2 dir=vec2(1.,0.);
    for(int i=0;i<10;i++){
     bloom+=texture2D(glow,coord+pixel*dir*(4.+float(i)*1.61)).rgb;
     dir=mat2(-.737,.676,-.676,-.737)*dir;
    }
    if(rainy){
     vec2 lens=coord*vec2(23.,14.);
     lens.y+=.36*clock;
     float seed=fract(sin(dot(floor(lens),vec2(23.21,54.86)))*741.67);
     vec2 drop=fract(lens)-.5;
     drop.x+=.12*sin(seed*123.);
     drop.y*=.82;
     float radius=.032+.092*seed;
     float edge=smoothstep(.22,.53,length(coord-.5));
     float dropMask=(1.-smoothstep(.72,1.,length(drop)/radius))*edge*step(.59,seed);
     vec3 refractCol=texture2D(resolved,coord-drop*.14).rgb;
     c=mix(c,refractCol*.81+vec3(.17)*smoothstep(.1,.8,drop.y/radius),.8*dropMask);
    }else if(sunPos.z>0.){
     vec2 delta=coord-sunPos.xy;
     float haze=0.;
     for(int i=1;i<=6;i++){
      vec2 p=coord-delta*(float(i)*.089);
      haze+=smoothstep(80.,290.,texture2D(resolved,p).a);
     }
     float halo=exp(-5.4*length(delta))*haze*.022;
     vec2 ghost=coord-.5+(sunPos.xy-.5)*.49;
     halo+=.024*(1.-smoothstep(.032,.036,length(ghost)))*haze*.16;
     c+=vec3(1.,.69,.36)*halo*sunPos.z;
    }
    if(!cabinView&&clock>0.){
     float plume=exp(-pow(abs(abs(coord.x-.5)-.041)*66.,2.)-pow(abs(coord.y-.218)*20.,2.));
     float heat=plume*smoothstep(3.,4.,src.a)*(1.-smoothstep(6.,8.,src.a));
     if(heat>.02)c=mix(c,texture2D(resolved,coord+vec2(sin(clock*21.+coord.y*140.),cos(coord.x*165.+clock*31.))*.003).rgb,heat*.66);
    }
    vec2 off=coord-.5;
    c=film((c+bloom*.008)*exposure*(1.-.23*dot(off,off)));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
     if(strahl>.003){/* Strahlen beim Turbo: alle 9 Grad eine .6 Grad breite Linie */
      vec2 q=(coord-vec2(.5,.45))*extent;
      float w=fract(atan(q.x,q.y)/.15707963),r=length(q)/length(extent*vec2(.5,.55));
      float kante=fwidth(q.x)*6.3662/max(length(q),.001);
      float linie=smoothstep(0.,kante,w)*(1.-smoothstep(.0667,.0667+kante,w));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),.1265*strahl*linie*clamp((r-.32)/.43,0.,1.));
     }

   }`);
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),temporal);screen.add(plane);
  const drawPass=(material,dest)=>{plane.material=material;renderer.setRenderTarget(dest);renderer.render(screen,lens);};
  const jitter=[[0,0],[-.25,.167],[.25,-.389],[-.375,-.056],[.125,.278],[-.125,-.278],[.375,.056],[0,.222]];
  const vp=matrix(),direction=new THREE.Vector3();
  function release(){for(const h of history){h.read.dispose();h.write.dispose();}history.length=0;}
  return {
   draw(st,index,split){
    const w=split?Math.ceil(canvas.width/2):canvas.width,h=canvas.height;
    if(history.length&&history[0].split!==split)release();
    const state=history[index]??={read:buffer(),write:buffer(),vp:matrix(),models:pair(),
     pos:new THREE.Vector3(),dir:new THREE.Vector3(),split,step:0};
    const dt=st.t-state.time;
    camera.getWorldDirection(direction);
    const valid=dt>=0&&dt<.16&&state.read.width===w&&state.read.height===h&&
     state.mode===st.replay&&state.cabin===cockpit.visible&&state.pos.distanceToSquared(camera.position)<36&&
     state.dir.dot(direction)>.91&&Math.abs(camera.fov-state.fov)<8;
    state.step=valid?(state.step+1)%jitter.length:0;
    const [jx,jy]=jitter[state.step];
    const proj=camera.projectionMatrix;
    proj.elements[8]=2*jx/w;proj.elements[9]=2*jy/h;
    camera.projectionMatrixInverse.copy(proj).invert();
    camera.updateMatrixWorld();vp.multiplyMatrices(proj,camera.matrixWorldInverse);
    const sun=u.sunPos.value.set(-500,abend?74:255,350).add(camera.position).project(camera);
    sun.set(.5+.5*sun.x,.5+.5*sun.y,sun.z<1&&sun.z>0&&!reducedMotion.matches?Math.max(0,Math.min(1,(1.18-Math.max(Math.abs(sun.x),Math.abs(sun.y)))*5)):0);
    u.worldFromClip.value.copy(vp).invert();u.prevVP.value.copy(state.vp);
    KART.forEach((m,i)=>{
     m.updateMatrixWorld();
     if(m.visible)u.localFromWorld.value[i].copy(m.matrixWorld).invert();
     else u.localFromWorld.value[i].makeTranslation(10000,0,0);
     u.prevObject.value[i].copy(state.models[i]);state.models[i].copy(m.matrixWorld);
    });
    target.setSize(w,h);bloom.setSize(Math.ceil(w/4),Math.ceil(h/4));
    state.read.setSize(w,h);state.write.setSize(w,h);
    const sy=2*Math.tan(camera.fov*Math.PI/360);
    u.extent.value.set(sy*camera.aspect,sy);u.pixel.value.set(1/w,1/h);
    u.valid.value=valid;u.cabinView.value=cockpit.visible;
    u.shutter.value=valid&&dt>0&&!reducedMotion.matches?Math.min(.48,.006/dt):0;
    const goal=st.karts?.[index]?.boost>0&&!reducedMotion.matches?1:0;
    state.rays=valid?state.rays+THREE.MathUtils.clamp(goal-state.rays,-dt*4,dt*4):goal;
    u.strahl.value=state.rays;
    u.lastImage.value=state.read.texture;u.resolved.value=state.write.texture;
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    camera.updateProjectionMatrix();
    drawPass(temporal,state.write);drawPass(bright,bloom);drawPass(present,null);
    [state.read,state.write]=[state.write,state.read];
    state.vp.copy(vp);state.pos.copy(camera.position);state.dir.copy(direction);
    state.fov=camera.fov;state.time=st.t;state.mode=st.replay;state.cabin=cockpit.visible;
   },
   dispose(){release();target.dispose();bloom.dispose();plane.geometry.dispose();temporal.dispose();bright.dispose();present.dispose();}
  };
 }
 const finish=schoen&&hdrOK?finishLine():null;
 if(!finish){renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;}
 const kits=[['#ff382a','#168aff'],['#1bc6ab','#ff7138'],['#24233c','#ba8435'],['#f2319a','#46e4fc']];
 const KART=kits[opts.kit||0].map((c,i)=>kart(c,i+1));
 KART.forEach(k=>k.visible=false);
 // A camera-relative 3D steering assembly. Reuse it for each viewport.
 const cockpit=new THREE.Group(),wheel=new THREE.Group();
 scene.add(cockpit);cockpit.add(wheel);cockpit.visible=false;
 const rubber=surface({color:0x151c29},.85);
 const metal=surface({color:0x93a1ae},.23,.86);
 const glove=surface({color:0xff3635,emissive:0x290404},.69);
 const thread=surface({color:0xffce56},.74);
 const white=surface({color:0xf2f9ff},.58);
 const rim=new THREE.TorusGeometry(.29,.031,14,64);
 teil(wheel,rim,rubber,0,0,0,1,.95,1);
 teil(wheel,new THREE.TorusGeometry(.29,.032,12,8,.106),thread,0,0,0,1,.95,1,0,0,1.518);
 for(const side of [-1,1]){
  teil(wheel,GB,metal,side*.15,0,0,.26,.061,.024,0,0,.11*side);
  teil(wheel,GB,rubber,side*.16,0,.018,.105,.047,.02);
  for(let j=0;j<2;j++)teil(wheel,GS,j?white:thread,side*(.14+.036*j),0,.031,.011,.011,.007);
  // Tapered forearm, cuff, glove and fingers wrapped around the rim.
  teil(wheel,GK,rubber,side*.379,-.19,.139,.073,.142,.077,-.46,0,.4*side);
  teil(wheel,GB,glove,side*.328,-.084,.082,.143,.092,.13,-.41,0,.38*side);
  teil(wheel,GB,white,side*.332,-.094,.088,.145,.012,.132,-.41,0,.38*side);
  teil(wheel,GS,glove,side*.302,.012,.033,.074,.105,.068,0,0,-.08*side);
  for(let j=0;j<4;j++){
   const h=.085-j*.038;
   teil(wheel,GK,glove,side*(.3-h*h*1.6),h,-.012,.03,.046,.023,0,0,Math.PI/2);
   teil(wheel,GS,rubber,side*.318,h,.081,.033,.015,.013);
  }
  teil(wheel,GK,glove,side*.247,.029,.054,.03,.043,.031,0,0,side*.61);
  for(let j=0;j<3;j++)teil(wheel,GB,white,side*.296,.01-j*.018,.099,.045,.006,.003,0,0,side*.3);
  teil(cockpit,GB,glove,side*.54,-.58,-.91,.37,.11,.58,.21,side*.3,.14*side);
 }
 teil(wheel,GB,rubber,0,-.14,0,.08,.24,.046);
 teil(wheel,GB,rubber,0,0,.02,.22,.123,.062);
 teil(wheel,GB,metal,0,0,.055,.175,.094,.01);
 const dash=leinwand(320,148,()=>{});
 dash.wrapS=dash.wrapT=THREE.ClampToEdgeWrapping;
 const face=new THREE.MeshBasicMaterial({map:dash});
 teil(wheel,V.ebene,face,0,0,.062,.166,.083,1);
 let dashKey='';
 function cabin(v,st){
  cockpit.visible=v.cockpit!=null;
  KART.forEach((g,i)=>{g.userData.k.visible=i!==(v.cockpit??v.nose);});
  if(!cockpit.visible)return;
  const k=st.karts[v.cockpit],blue=v.cockpit===1;
  cockpit.position.copy(camera.position);cockpit.quaternion.copy(camera.quaternion);
  const height=Math.tan(camera.fov*Math.PI/360);
  const scale=Math.min(1,camera.aspect*1.18)*height/.72;
  cockpit.scale.setScalar(scale);
  wheel.position.set(0,-height*.592/scale,-.83/scale);
  wheel.rotation.set(-.19,0,-k.lenk*.8+k.drift*.27);
  glove.color.set(kits[opts.kit||0][blue?1:0]);glove.emissive.set(blue?0x051946:0x410605);
  const gear=k.v<-.2?'R':k.gear||1;
  const speed=Math.round(Math.abs(k.v)*3.6),key=gear+':'+speed+':'+k.ladung+':'+(k.boost>0);
  if(key!==dashKey){
   dashKey=key;
   const ctx=dash.image.getContext('2d');
   ctx.fillStyle='#061320';ctx.fillRect(0,0,320,148);
   ctx.font='italic 900 93px Arial';ctx.fillStyle=k.boost>0?'#64f8ff':'#fff';ctx.fillText(String(speed),25,119);
   ctx.font='bold 31px Arial';ctx.fillText('km/h',181,116);ctx.fillStyle='#ffde71';ctx.fillText(gear,280,116);
   for(let j=0;j<12;j++){ctx.fillStyle=j<speed/7?(j<8?'#62f9bf':'#ffb146'):'#29394c';ctx.fillRect(10+j*25,10,20,16);}
   for(let j=0;j<3;j++){ctx.fillStyle=j<k.ladung?'#ffcd49':'#334456';ctx.fillRect(180+j*35,50,27,17);}
   dash.needsUpdate=true;
  }
 }
 function kartSetzen(m,s,t){
  const u=m.userData;m.visible=true;m.position.set(s.x,s.y||0,s.z);m.rotation.y=-(s.h+(s.drift||0));
  u.raeder.forEach((r,i)=>{
   r.rotation.x=-(s.rad||0);
   r.parent.position.y=.27+(s.wheels?.[i]||0);
  });
  u.lenk.forEach(h=>h.rotation.y=-(s.lenk||0)*.45+(s.drift||0)*.6);
  u.k.rotation.z=s.roll||0;
  u.k.rotation.x=(s.pitch||0)+((s.luft||0)>0?.12*(2*s.luft/s.luftDauer-1):0);
  u.k.position.y=s.heave||0;
  u.f.rotation.z=-.105*(s.lenk||0)*Math.min(1,Math.abs(s.v)/9);
  u.f.rotation.x=(s.bremst?-.062:0)+.35*(s.pitch||0);
  u.helm.position.y=.82+(reducedMotion.matches?0:.006*Math.sin(t*23)*Math.min(1,Math.abs(s.v)/14));
  u.helm.rotation.y=-(s.lenk||0)*0.32;
  u.helm.rotation.z=-(s.lenk||0)*Math.min(1,Math.abs(s.v)/14)*0.18;

  u.reflex.visible=s.boost>0&&!s.luft;
  u.flamme.visible=(s.boost||0)>0;if(u.flamme.visible){u.flamme.scale.z=0.88+0.18*Math.sin(t*46);}
  u.licht.color.set(s.bremst?'#FFB298':'#ff2521').multiplyScalar(s.bremst?2:1.38);
  u.bremslicht.opacity=s.bremst?.93:abend?.36:.09;
  u.sch.position.y=0.032-(s.y||0);
  u.sch.material.opacity=0.98/(1+Math.max(0,s.y||0));
  u.marke.position.y=2.66+(reducedMotion.matches?0:Math.sin(t*3)*.06);
 }

 /* ===== Leute auf den Gehwegen ===== */
 const AUSSEHEN=[
  {haut:'#F1C7A5',haar:'#CFCAC2',hemd:'#F2E6D8',jacke:'#8E5BA8',hose:'#5E4A7A',tasche:'#C62828'},
  {haut:'#B07A50',haar:'#1E1A18',hemd:'#DCE7F2',jacke:'#2F5D8A',hose:'#2C3E50'},
  {haut:'#F5D0B0',haar:'#D9A441',hemd:'#F06292',hose:'#5C6BC0',kind:true},
  {haut:'#E8B996',haar:'#A8A8A8',hemd:'#F4F1E8',jacke:'#6B8E23',hose:'#5D4037'},
  {haut:'#8D5A3B',haar:'#151515',hemd:'#FFB300',hose:'#1565C0',kind:true},
  {haut:'#6B4226',haar:'#1A1A1A',hemd:'#E64A19',hose:'#3E2723',tasche:'#F9A825'},
  {haut:'#E9BFA0',haar:'#7B4A2E',hemd:'#225759',hose:'#37474F'},
  {haut:'#C68B5E',haar:'#2B1B12',hemd:'#3949AB',jacke:'#C62828',hose:'#212121',tasche:'#6D4C41'}];
 // One draw per person. All actors of the same style share their bind-pose geometry.
 const cast=new Map(),people=[],cloth=surface({vertexColors:true},.91,0,.095);
 cloth.onBeforeCompile=shader=>{tailor(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=diffuseColor.rgb*vec3(.155,.111,.084);
   #include <opaque_fragment>`);
 };
 const soles=new THREE.PlaneGeometry(.94,.73);
 function actor(id,seated=false){
  const style=id%8,wardrobe=schoen&&!spar?Math.floor(id/8)%3:0,o={...AUSSEHEN[style]};
  const fabrics=['#30544f','#be7035','#243449','#bdaba0','#752e40','#305c77','#7c8170','#cb975a'];
  if(wardrobe){o[o.jacke?'jacke':'hemd']=fabrics[(style+3*wardrobe)%8];o.hose=wardrobe===1?'#354055':'#433934';}
  const key=style+'-'+wardrobe+'-'+seated,cache=cast.get(key),g=new THREE.Group(),bones=[],bind=[];
  function joint(parent,x,y,z){
   const bone=new THREE.Bone(),p=bind[parent]||[0,0,0];
   bone.position.set(x-p[0],y-p[1],z-p[2]);
   if(parent>=0)bones[parent].add(bone);
   bind.push([x,y,z]);return bones.push(bone)-1;
  }
  const pelvis=joint(-1,0,.91,0),body=joint(pelvis,0,1.04,0),head=joint(body,0,1.493,.012),eyes=joint(head,0,1.642,.118);
  const width=(style%3===0?1.05:1)*(.98+.052*Math.sin(id*9.1)),limbs=[];
  for(const s of [-1,1]){
   const x=s*.098,a=s*.231;
   const hip=joint(pelvis,x,.912,0),knee=joint(hip,x,.508,.01),foot=joint(knee,x,.112,0);
   const shoulder=joint(body,a,1.384,0),elbow=joint(shoulder,a,1.107,0),hand=joint(elbow,a,.849,.023);
   limbs.push({s,hip,knee,foot,shoulder,elbow,hand});
  }
  let geo=cache;
  if(!geo){
   geo=M.figur(style,o,{pelvis,body,head,eyes,limbs},{portrait:!!detailArt.faces&&schoen,fein:ultra&&!klein?.98:schoen?(spar?.51:.78):.15,sitzt:seated,schirm:!seated&&wet&&style===3}).geometrie(true);
   cast.set(key,geo);
  }
  let fern=cast.get(key+'-fern');
  if(!fern){
   fern=!schoen?geo:M.figur(style,o,{pelvis,body,head,eyes,limbs},{portrait:!!detailArt.faces&&schoen,fein:.2,sitzt:seated,schirm:!seated&&wet&&style===3}).geometrie(true);
   cast.set(key+'-fern',fern);
  }
  const mesh=new THREE.SkinnedMesh(geo,cloth);
  mesh.add(bones[0]);mesh.bind(new THREE.Skeleton(bones));mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,0),1.54);mesh.receiveShadow=schoen;
  g.add(mesh);
  if(!seated){
   const blob=new THREE.Mesh(soles,schattenMat);blob.rotation.x=-Math.PI/2;blob.position.y=.012;g.add(blob);
  }
  let role=!schoen||seated||o.kind?'':({0:'pram',5:'run',7:'bike',6:'photo'})[id%16]||'';
  const prop=new THREE.Group();
  if(role&&role!=='run'){
   g.add(prop);
   const shapes=new Sammler(),ink='#1b2633',rim='#d3cac1',red='#b74236';
   const put=(geo,c,...a)=>shapes.add(geo,mat(...a),c);
   if(role==='photo'){
    put(V.box,ink,.18,1.59,.248,.18,.114,.064);
    put(V.zyl,rim,.18,1.59,.303,.043,.056,.043,Math.PI/2);
    prop.visible=false;
   }else{
    const bike=role==='bike',r=bike?.306:.116;
    for(const z of bike?[-.41,.63]:[.48,1.06])for(const x of bike?[0]:[-.238,.238]){
     put(new THREE.TorusGeometry(r,.024,6,24).toNonIndexed(),ink,x,r+.02,z,1,1,1,0,Math.PI/2);
     for(let i=0;i<6;i++)put(V.box,rim,x,r+.02,z,.012,r*2,.011,i*.524);
     put(V.zyl,ink,x,r+.02,z,.039,.11,.039,0,0,Math.PI/2);
    }
    if(bike){
     for(const [y,z,h,a] of [[.61,-.23,.7,.54],[.6,.18,.76,1.04],[.55,.57,.97,-.21],[.72,.22,.59,1.39],[.57,-.03,.63,-.17]])
      put(V.box,red,0,y,z,.045,h,.047,a);
     put(V.box,ink,0,1.04,.47,.56,.043,.048);put(V.box,ink,0,.88,-.08,.14,.064,.26);
    }else{
     for(const s of [-1,1]){
      put(V.box,rim,s*.2,.54,.67,.033,1.22,.035,-.79);
      put(V.box,rim,s*.2,.36,.71,.033,.85,.032,.98);
     }
     put(V.box,ink,0,.976,.25,.49,.038,.045);
     put(V.box,'#385976',0,.56,.78,.54,.305,.77);
     put(V.kugel,'#49788b',0,.722,.994,.279,.31,.234);
     put(V.kugel,'#f8dfbe',0,.72,.68,.193,.094,.194);
    }
   }
   prop.add(shapes.mesh(farbig));
  }
  const size=(o.kind?.755:.97)+.04*Math.sin(id*3);
  g.scale.set(width*size,size,size);scene.add(g);
  return {g,role,prop,bones,limbs,body,head,eyes,pelvis,style,size,seated,id,mesh,geo,fern};
 }
 function dog(){
  const g=new THREE.Group(),coat='#bb723e',white='#ffead6',b=new Sammler();
  const shape=(c,...a)=>b.add(V.kugel,mat(...a),c);
  shape(coat,0,.326,0,.142,.159,.315);
  shape(white,0,.36,.19,.132,.162,.13);
  shape(coat,0,.525,.275,.154,.146,.148);
  shape(white,0,.479,.383,.098,.067,.091);
  shape('#291d21',0,.502,.45,.048,.038,.037);
  for(const s of [-1,1]){
   shape('#5e3526',s*.125,.53,.244,.056,.121,.056,.41);
   shape('#16151d',s*.067,.55,.399,.018,.022,.014);
  }
  g.add(b.mesh(cloth));
  const tail=new THREE.Group(),legs=[];
  tail.position.set(0,.35,-.26);
  const fur=lam({color:coat});
  const plume=new THREE.Mesh(V.kugel,fur);plume.scale.set(.045,.153,.046);plume.position.y=.126;tail.add(plume);g.add(tail);
  for(let i=0;i<4;i++){
   const leg=new THREE.Group(),paw=new THREE.Mesh(V.kugel,fur);
   paw.scale.set(.047,.16,.052);paw.position.y=-.14;leg.add(paw);
   leg.position.set(i%2?.081:-.081,.302,i<2?.166:-.166);g.add(leg);legs.push(leg);
  }
  return {g,tail,legs};
 }
 // Keep walkers on the pavements. A rounded turn avoids snapping at intersections.
 function footpathPoint(b,u,lane){
  const x=b.x1+lane,z=b.z1+lane,w=b.x2-b.x1-2*lane;
  const f=((u/w)%4+4)%4,d=(f%1)*w;
  return f<1?[x+d,z]:f<2?[x+w,z+d]:f<3?[x+w-d,z+w]:[x,z+w-d];
 }
 const walkers=L.zufall(6273);
 for(const block of welt.bloecke.filter(b=>b.art==='normal')){
  const count=ultra?6:schoen?4:1;
  for(let i=0;i<count;i++){
   const p=actor(people.length);
   p.block=block;p.lane=i%2?1.73:2.41;p.start=(i+walkers()*.68)*184/count;
   p.speed=(i%2?-1:1)*(1.02+walkers()*.39);
   if(p.role==='bike')p.speed*=2.6;if(p.role==='run')p.speed*=1.85;if(p.role==='pram')p.speed*=.8;
   if(schoen&&p.id%12===1&&!p.role){p.pet=dog();p.g.add(p.pet.g);p.pet.g.position.set(-.39,0,.63);}
   people.push(p);
  }
 }
 for(const room of patrons.slice(0,ultra?6:3)){
  for(const s of [-1,1]){
   const p=actor([1,3,6,5][people.length%4],true);
   p.g.position.copy(new THREE.Vector3(s*.84,.936-.91*p.size,-.86).applyMatrix4(room.matrix));
   p.g.rotation.y=room.rotation.y-s*1.25;people.push(p);
  }
 }
 function leuteSchritt(t,nearby,karts){
  for(const p of people){
   const {g,id,style,bones,seated,size}=p;
   if(!seated){
    if(t>(p.until||0)||t<(p.until||0)-1.6)p.react='';
    for(const k of karts||[]){
     const d=Math.hypot(k.x-g.position.x,k.z-g.position.z);
     if(d<9&&(k.stoss>3||Math.abs(k.v)>7)){
      p.react=k.stoss>3?'duck':k.passUntil>t?'cheer':p.role==='photo'?'photo':id%2?'cheer':'clap';p.until=t+1.3;
     }
    }
    if(p.role==='photo')p.prop.visible=p.react==='photo';
   }
   let phase=t+id,look=.17*Math.sin(phase*1.12);
   if(!seated){
    const u=p.start+p.speed*t,dir=Math.sign(p.speed);
    const [x,z]=footpathPoint(p.block,u,p.lane);
    g.visible=nearby(x,z,ultra?64:schoen?47:32);g.matrixWorldAutoUpdate=g.visible;if(!g.visible)continue;
    const [a,b]=footpathPoint(p.block,u-.55*dir,p.lane),[c,d]=footpathPoint(p.block,u+.55*dir,p.lane);
    g.position.set(x,KANTE,z);g.rotation.y=Math.atan2(c-a,d-b);
    phase=u*dir*(p.role==='run'?3.35:4.66+.22*Math.sin(id))/size;
    for(const k of karts||[]){
     if(!k)continue;
     const dx=k.x-x,dz=k.z-z,dist=Math.hypot(dx,dz),angle=Math.atan2(dx,dz)-g.rotation.y;
     if(dist<12&&Math.cos(angle)>-.22){look=Math.sin(angle)*Math.min(.83,(12-dist)*.18);break;}
    }
    if(p.pet){
     p.pet.tail.rotation.set(-.88,0,.61*Math.sin(phase*2.1));
     p.pet.legs.forEach((leg,i)=>leg.rotation.x=(i===1||i===2?1:-1)*.52*Math.cos(phase*2));
    }
   }else{g.visible=nearby(g.position.x,g.position.z,32);if(!g.visible)continue;}
   p.mesh.geometry=nearby(g.position.x,g.position.z,22)?p.geo:p.fern;
   const sway=seated?.03:Math.sin(phase),wave=Math.cos(phase);
   bones[p.pelvis].position.y=seated?.79:.862+.046*wave*wave;
   const breath=Math.sin(t*2.35+id*4.7);
   bones[p.pelvis].position.x=seated?0:.024*Math.cos(phase);
   bones[p.pelvis].rotation.z=seated?0:.039*wave;
   bones[p.pelvis].rotation.y=.086*sway;
   bones[p.body].rotation.set(seated?.12+.038*wave:.05+.014*breath,-.178*sway,.024*wave);
   bones[p.head].rotation.set(-.045+.043*Math.sin(t*2+id),look+.052*sway+.065*breath,.028*wave);
   bones[p.eyes].scale.y=Math.min(1,.05+Math.abs(((t+id*.53)%3.47)-1.7)*15);
   for(const l of p.limbs){
    const q=sway*l.s,k=seated?1.57:.13+.79*Math.max(0,l.s*wave);
    bones[l.hip].rotation.x=seated?-1.57:-.365*q-.45*k;
    bones[l.knee].rotation.x=k;bones[l.foot].rotation.x=seated?0:.245*q-.22*k;
    const umbrella=wet&&!seated&&style===3&&l.s===1;
    bones[l.shoulder].rotation.set(seated?-.38:umbrella?-.12:.288*q+.085,0,l.s*(seated?.17:.094));
    bones[l.elbow].rotation.x=seated?-1.11-.27*wave:umbrella?-1.83:-.29-.124*q;
    bones[l.hand].rotation.x=.075*q;
    const ride=p.role==='bike',run=p.role==='run';
    if(ride||p.role==='pram'){
     bones[l.shoulder].rotation.x=ride?-.64:-.2;bones[l.elbow].rotation.x=ride?-.59:-.87;
     if(ride){
      bones[p.body].rotation.x=.32;
      bones[l.hip].rotation.x=-1.05-.48*q;bones[l.knee].rotation.x=1.36+.7*q+.34*l.s*wave;
     }
    }else if(run){
     bones[p.body].rotation.x=.19;bones[l.shoulder].rotation.x=.56*q;
     bones[l.elbow].rotation.x=-1.42;bones[l.knee].rotation.x*=1.51;
    }
    if(seated){
     bones[p.head].rotation.y+=l.s===1?.18*Math.sin(t*1.8+id):0;
     if(l.s===1)bones[l.elbow].rotation.x-=.33*Math.sin(t*3);
    }
    if(!seated&&!ride&&!run&&!umbrella&&p.role!=='pram'){
     const event=p.react||'';
     if(event==='photo'){bones[l.shoulder].rotation.x=-1.18;bones[l.elbow].rotation.x=-1.78;bones[l.shoulder].rotation.z=-l.s*.26;}
     if(event==='cheer'){bones[l.shoulder].rotation.x=-2.43+.22*Math.sin(t*12);bones[l.shoulder].rotation.z=l.s*.47;}
     if(event==='clap'){bones[l.shoulder].rotation.x=-.83;bones[l.elbow].rotation.x=-1.32;bones[l.shoulder].rotation.z=-l.s*(.38+.17*Math.sin(16*t));}
     if(event==='duck'){bones[p.body].rotation.x=.39;bones[l.shoulder].rotation.x=-1.22;bones[l.elbow].rotation.x=-1.84;}
    }

   }
  }
 }
 /* ===== Reifenspuren beim Driften ===== */
 const SP_MAX=1400,spPos=new Float32Array(SP_MAX*6*3);
 const spGeo=new THREE.BufferGeometry();spGeo.setAttribute('position',new THREE.BufferAttribute(spPos,3));spGeo.setDrawRange(0,0);
 const spMesh=new THREE.Mesh(spGeo,new THREE.MeshBasicMaterial({color:'#1A1A1A',transparent:true,opacity:0.45,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,side:THREE.DoubleSide}));
 spMesh.frustumCulled=false;scene.add(spMesh);
 let spN=0;const spAlt=[[null,null],[null,null]];
 function spurSegment(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<0.05||l>3)return;
  const nx=-dz/l*0.11,nz=dx/l*0.11,i=(spN%SP_MAX)*18,y=0.03;
  const p=[a[0]-nx,y,a[1]-nz,b[0]-nx,y,b[1]-nz,b[0]+nx,y,b[1]+nz,a[0]-nx,y,a[1]-nz,b[0]+nx,y,b[1]+nz,a[0]+nx,y,a[1]+nz];
  spPos.set(p,i);spN++;spGeo.setDrawRange(0,Math.min(spN,SP_MAX)*6);spGeo.attributes.position.needsUpdate=true;}
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const sprayTime=[0,0],trails=[];
 for(let i=0;i<32;i++){
  const m=new THREE.Mesh(V.ebene,new THREE.MeshBasicMaterial({map:schattenBild,color:'#c969ff',
   depthWrite:false,transparent:true,blending:THREE.AdditiveBlending}));
  m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);trails.push(m);
 }
 let trailIndex=0;
 function spuren(i,s,dt){
  const h=s.h+(s.drift||0),fx=Math.sin(h),fz=-Math.cos(h),rx=Math.cos(h),rz=Math.sin(h);
  const hinten=[-1,1].map(q=>[s.x-fx*0.85+rx*0.74*q,s.z-fz*0.85+rz*0.74*q]);
  const an=s.rutscht&&!(s.luft>0);
  if(!reducedMotion.matches&&dt>0){
   if(s.scrape&&Number.isFinite(s.impactX)&&Math.random()<dt*22)partikel('funken',s.impactX,.24,s.impactZ,3);
   if(an&&s.stage===3){
    for(const [x,z] of hinten){
     const glow=trails[trailIndex++%trails.length];
     glow.visible=true;glow.position.set(x,.058,z);glow.rotation.z=h;
     glow.scale.set(.55,1.22,1);glow.material.opacity=.95;
    }
   }
   if(an&&s.stage&&Math.random()<dt*34){
    const tint=['','#53caff','#ff8a22','#c676ff'][s.stage];
    for(const [x,z] of hinten)partikel('spark',x,.13,z,s.stage,tint);
   }
  }
  hinten.forEach((p,j)=>{if(an&&spAlt[i][j])spurSegment(spAlt[i][j],p);spAlt[i][j]=an?p:null;});
  if(wet){
   if(s.luft||s.v<5||reducedMotion.matches)return;
   // Emit at fixed travel intervals. Give the mist some wheel velocity.
   const speed=Math.min(1,s.v/23);
   sprayTime[i]+=dt*speed*36;
   while(sprayTime[i]>=1){
    const trail=--sprayTime[i]*23/36;
    hinten.forEach(([x,z],j)=>{
     const r=staub(x-fx*trail,.1,z-fz*trail);
     const side=(j?1:-1)*(.35+Math.random())*speed;
     r.userData.vx=rx*side+fx*s.v*.27;
     r.userData.vz=rz*side+fz*s.v*.27;
     r.userData.spray=speed;
     r.material.color.set(s.bremst?'#ff8e9f':s.boost?'#94deff':'#b7d1ff');
    });
   }
   return;
  }
  if(an&&Math.random()<dt*28)for(const [x,z] of hinten)partikel('staub',x,0.2,z,1);
  if(s.landung)partikel('staub',s.x,0.15,s.z,10);
 }
 /* ===== Partikel: Funken, Staub, Konfetti ===== */
 const PT_MAX=900,ptPos=new Float32Array(PT_MAX*3),ptFarbe=new Float32Array(PT_MAX*3),pt=[];
 const ptGeo=new THREE.BufferGeometry();ptGeo.setAttribute('position',new THREE.BufferAttribute(ptPos,3));ptGeo.setAttribute('color',new THREE.BufferAttribute(ptFarbe,3));ptGeo.setDrawRange(0,0);
 const ptTex=(()=>{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(4,8,24,16);const t=new THREE.CanvasTexture(c);return t;})();
 const ptMesh=new THREE.Points(ptGeo,new THREE.PointsMaterial({size:0.32,vertexColors:true,map:ptTex,transparent:true,alphaTest:0.3,sizeAttenuation:true}));ptMesh.frustumCulled=false;scene.add(ptMesh);
 // Weiche Rauchwolken, mit festem Budget auch im Splitscreen.
 const rauch=[],rauchMat=new THREE.SpriteMaterial({map:schattenBild,color:'#F0F6FF',depthWrite:false,transparent:true});
 let wolke=0;
 function staub(x,y,z){
  const i=wolke++%48;
  if(!rauch[i]){
   const sprite=new THREE.Sprite(rauchMat.clone());
   scene.add(sprite);rauch[i]=sprite;
  }
  const r=rauch[i];r.position.set(x,y,z);r.visible=true;
  r.userData.t=0;r.material.rotation=Math.random()*6;
  r.userData.spray=0;r.material.color.copy(rauchMat.color);return r;
 }
 const KONFETTI=['#E9573F','#FFC845','#2E9E4F','#1F78B4','#D770AD','#FFFFFF'];
 function partikel(art,x,y,z,n,farbe){
  for(let i=0;i<n;i++){if(pt.length>=PT_MAX)pt.shift();
   const a=Math.random()*Math.PI*2,r=Math.random();
   if(art==='spark')pt.push({x,y,z,vx:Math.cos(a)*1.4,vy:1+r*1.6,vz:Math.sin(a)*1.4,g:11,leben:.18+.14*r,f:farbe});
   else if(art==='funken')pt.push({x,y,z,vx:Math.cos(a)*(3+r*4),vy:2+Math.random()*4,vz:Math.sin(a)*(3+r*4),g:14,leben:0.35+Math.random()*0.3,f:Math.random()<0.5?'#FFD54F':'#FF8F00'});
   else if(art==='staub')staub(x+Math.cos(a)*r*0.45,y,z+Math.sin(a)*r*0.45);
   else pt.push({x:x+(Math.random()-0.5)*2,y:y+Math.random(),z:z+(Math.random()-0.5)*2,vx:Math.cos(a)*(1+r*5),vy:5+Math.random()*7,vz:Math.sin(a)*(1+r*5),g:6,luft:1.6,leben:2.6+Math.random()*1.4,f:farbe||KONFETTI[i%KONFETTI.length]});}
 }
 function partikelSchritt(dt){
  for(const r of rauch)if(r.visible){
   const t=r.userData.t+=dt;
   const u=r.userData;
   if(u.spray){
    r.position.x+=u.vx*dt;r.position.z+=u.vz*dt;
    r.position.y+=dt*u.spray*(2.2-5*t);
    r.scale.setScalar(.24+t*2.7);
    r.material.opacity=.29*u.spray*Math.max(0,1-t/.32)**2;
    r.visible=t<.32;continue;
   }
   r.position.y+=dt*0.68;r.scale.setScalar(0.38+1.55*t);
   r.material.opacity=0.56*Math.max(0,1-t)**2;r.visible=t<1;
  }
  for(let i=pt.length-1;i>=0;i--){const p=pt[i];p.leben-=dt;if(p.leben<=0||p.y<-0.2){pt.splice(i,1);continue;}
   if(p.luft){p.vx*=1-p.luft*dt;p.vz*=1-p.luft*dt;p.vy=Math.max(p.vy-p.g*dt,-1.6);p.x+=Math.sin(p.leben*7)*0.02;}else p.vy-=p.g*dt;
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<0.03){p.y=0.03;p.vy=0;p.vx*=0.8;p.vz*=0.8;}}
  pt.forEach((p,i)=>{ptPos[i*3]=p.x;ptPos[i*3+1]=p.y;ptPos[i*3+2]=p.z;_c.set(p.f);ptFarbe[i*3]=_c.r;ptFarbe[i*3+1]=_c.g;ptFarbe[i*3+2]=_c.b;});
  ptGeo.setDrawRange(0,pt.length);ptGeo.attributes.position.needsUpdate=true;ptGeo.attributes.color.needsUpdate=true;
 }

 // One reusable mesh for the optional practice line. Follow the left lane,
 // trim turns with a quadratic arc and go clockwise around islands.
 const guidePos=new Float32Array(180*18),guideRGB=new Float32Array(guidePos.length);
 const guideGeo=new THREE.BufferGeometry();
 guideGeo.setAttribute('position',new THREE.BufferAttribute(guidePos,3));
 guideGeo.setAttribute('color',new THREE.BufferAttribute(guideRGB,3));
 const guide=new THREE.Mesh(guideGeo,new THREE.MeshBasicMaterial({vertexColors:true,
  side:THREE.DoubleSide,transparent:true,opacity:.81,depthWrite:false}));
 guide.visible=false;guide.frustumCulled=false;scene.add(guide);
 function racingLine(nav,k){
  guide.visible=false;
  if(!nav||nav.fertig||nav.pfad.length<2||nav.gerade.von!==nav.pfad[0])return;
  const [a,b,c]=nav.pfad.slice(0,3).map(i=>welt.knoten[i]);
  const dx=(b.x-a.x)/A,dz=(b.z-a.z)/A,ex=c?(c.x-b.x)/A:dx,ez=c?(c.z-b.z)/A:dz;
  const turn=c&&(b.rund||dx!==ex||dz!==ez),lane=2.2;
  const remaining=(b.x-k.x)*dx+(b.z-k.z)*dz;
  const safe=k.wet?8:10,braking=Math.max(0,(k.v*k.v-safe*safe)/(k.wet?26:32));
  const points=[],radius=turn?(b.rund?11:8):0;
  let count=0;
  const push=(x,z,d)=>points.push({x,z,d});
  const end=c?radius:(b.x-nav.ziel.x)*dx+(b.z-nav.ziel.z)*dz;
  for(let d=Math.min(A,remaining+4);d>end;d-=1.4)push(b.x-dx*d+dz*lane,b.z-dz*d-dx*lane,d-radius);
  const x=b.x-dx*end+dz*lane,z=b.z-dz*end-dx*lane;
  push(x,z,0);
  if(c){
   const tx=b.x+ex*radius+ez*lane,tz=b.z+ez*radius-ex*lane;
   if(b.rund){
    const from=Math.atan2(dx,-dz),to=Math.atan2(-ex,ez);
    const sweep=(to-from+2*Math.PI)%(2*Math.PI)||2*Math.PI;
    for(let i=0;i<=24;i++){
     const angle=from+.48+(sweep-.96)*i/24;
     push(b.x+Math.sin(angle)*6.15,b.z-Math.cos(angle)*6.15,-1);
    }
   }else if(turn){
    for(let j=1;j<16;j++){
     const t=j/16,u=1-t;
     push(u*u*x+2*u*t*(b.x+(dz+ez)*lane)+t*t*tx,u*u*z+2*u*t*(b.z-(dx+ex)*lane)+t*t*tz,-1);
    }
   }
   for(let d=radius;d<25;d+=1.4)push(b.x+ex*d+ez*lane,b.z+ez*d-ex*lane,-2);
  }
  for(let i=1;i<points.length;i++){
   const p=points[i-1],q=points[i],vx=q.x-p.x,vz=q.z-p.z,len=Math.hypot(vx,vz);
   if(len<.01||Math.hypot(k.x-p.x,k.z-p.z)>43)continue;
   const nx=-vz*.205/len,nz=vx*.205/len;
   const color=turn&&braking>0&&p.d>=-1&&p.d<braking+3?[1,.047,.018]:
    turn&&p.d>=-1&&p.d<braking+9?[1,.55,.018]:[.022,1,.41];
   for(const [t,s] of [[0,-1],[0,1],[.81,1],[0,-1],[.81,1],[.81,-1]]){
    guidePos.set([p.x+vx*t+s*nx,.071,p.z+vz*t+s*nz],count);
    guideRGB.set(color,count);count+=3;
   }
  }
  guideGeo.setDrawRange(0,count/3);guideGeo.attributes.position.needsUpdate=guideGeo.attributes.color.needsUpdate=true;
  guide.visible=count>0;
 }

 /* ===== Zeichnen ===== */
 let zuletzt=0;
 // Sustained frame time only. Ignore pauses, replays and first-frame compilation.
 let scaleFactor=1,frames=0,totalMs=0,lastMs=0;
 let ruhe=0,warte=3;
 function adapt(active){
  const now=performance.now(),ms=now-lastMs;lastMs=active?now:0;
  if(!active||ms<3||ms>500)return;
  totalMs+=ms;
  if(++frames<48||totalMs<1250)return;
  const avg=totalMs/frames;
  frames=totalMs=0;
  /* Jede Aenderung legt die Bildpuffer neu an und ruckelt. Nach einem Schritt nach unten
     darum erst nach laengerer Ruhe wieder hoch, bei Wiederholung doppelt so lange. */
  if(avg<19)ruhe++;else ruhe=0;
  let next=scaleFactor;
  if(avg>34){next=Math.max(.7,scaleFactor-.1);if(next!==scaleFactor){warte=Math.min(64,warte*2);ruhe=0;}}
  else if(scaleFactor<1&&ruhe>=warte){next=Math.min(1,scaleFactor+.1);ruhe=0;}
  if(next!==scaleFactor){scaleFactor=next;resize();}
 }
 function resize(){const w=canvas.clientWidth||300,h=canvas.clientHeight||300;const ratio=Math.min(window.devicePixelRatio||1,ultra?(opts.mobil?1.5:2):schoen?1.35:1,Math.sqrt((opts.mobil?(ultra?1700000:960000):ultra?3000000:schoen?1750000:1200000)/(w*h)))*scaleFactor;
  if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
  renderer.setSize(w,h,false);}
 const fallenLeaves=new THREE.InstancedMesh(V.kugel0,farbig,Math.max(1,debris.length));
 fallenLeaves.frustumCulled=false;fallenLeaves.count=0;scene.add(fallenLeaves);
 const rearTarget=new THREE.WebGLRenderTarget(ultra?384:224,ultra?94:55);
 const backCam=new THREE.PerspectiveCamera(51,384/94,.3,95);
 const rear=new THREE.Mesh(new THREE.PlaneGeometry(.53,.13),new THREE.MeshBasicMaterial({map:rearTarget.texture,side:THREE.DoubleSide,toneMapped:false}));
 rear.scale.x=-1;rear.position.set(0,.41,-1);cockpit.add(rear);
 teil(cockpit,GB,rubber,0,.41,-1.021,.561,.156,.036);
 function rearView(st){
  rear.visible=!!st.views?.some(v=>v.cockpit!=null);
 }
 function drawBack(v,st){
  if(v.cockpit==null)return;
  const k=st.karts[v.cockpit],x=k.x-Math.sin(k.h)*1.58,z=k.z+Math.cos(k.h)*1.58;
  backCam.position.set(x,1.25,z);backCam.lookAt(x-Math.sin(k.h)*9,1,z+Math.cos(k.h)*9);
  const target=renderer.getRenderTarget(),test=renderer.getScissorTest();
  renderer.setScissorTest(false);renderer.setRenderTarget(rearTarget);renderer.render(scene,backCam);
  renderer.setRenderTarget(target);renderer.setScissorTest(test);
 }
 function environment(st,t,near,dt){
  for(const {o,i,side} of steam){
   if(!o.parent.visible)continue;
   const a=(waterClock.value*.58+i/3)%1;
   o.position.set(side*.35+.064*Math.sin(a*7),1.24+a*.53,-.63);
   o.scale.setScalar(.32*Math.sin(Math.PI*a));
  }
  if(mist){const d=Math.min(...st.views.map(v=>v.cam[0]));scene.fog.far=70+Math.min(1,Math.max(0,d/85))*60;}
  let n=0;
  for(const [x,z,a] of debris){
   if(!near(x,z,24))continue;
   let y=0;
   for(const k of st.karts){
    const dx=x-k.x,dz=z-k.z;
    y=Math.max(y,(1-Math.min(1,Math.hypot(dx,dz)/3.45))*Math.min(1,Math.abs(k.v)/15));
   }
   if(reducedMotion.matches)y=0;
   fallenLeaves.setMatrixAt(n,mat(x+y*Math.cos(a+t*7),.033+y*(1+.5*Math.sin(a)),z+y*Math.sin(a+t*7),.089,.009,.045,y*6,a+t*y,y*4));
   fallenLeaves.setColorAt(n++,_c.set(a<2?'#bd5526':a<5?'#e7aa3a':'#818337'));
  }
  fallenLeaves.count=n;fallenLeaves.instanceMatrix.needsUpdate=true;if(fallenLeaves.instanceColor)fallenLeaves.instanceColor.needsUpdate=true;
 }

 function kamera(v,aspect){
  camera.position.fromArray(v.cam);camera.lookAt(...v.ziel);camera.rotateZ(v.roll||0);
  himmel.position.copy(camera.position);himmel.updateMatrixWorld();
  const fov=Math.min(100,(v.fov||70)+Math.max(0,0.78-aspect)*55);if(camera.aspect!==aspect||Math.abs(camera.fov-fov)>0.01){camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();}
 }
 function frame(st){
  adapt(st.laeuft&&!st.replay);
  const t=st.t||0,dt=Math.min(0.1,Math.max(0,t-zuletzt));zuletzt=t;
  const w=canvas.clientWidth||300,h=canvas.clientHeight||300;
  waterClock.value=reducedMotion.matches?0:t;
  traffic.forEach((v,i)=>{
   const u=(waterClock.value*(i<4?2.36:7.7)+i*93+58)%(Z2+120);
   v.position.z=i%2?Z2+60-u:u-60;
   if(i<4){v.position.y=.044*Math.sin(waterClock.value*1.52+i);v.rotation.z=v.position.y*.56;}
  });
  festivalTime.value=waterClock.value;
  rainTime.value=festivalTime.value;
  if(rain)rain.visible=!reducedMotion.matches;
  balloons.forEach(({airship,x,y,z},i)=>{
   const phase=festivalTime.value*.17+i*3.1;
   airship.position.set(x+6*Math.sin(phase),y+1.45*Math.cos(phase*1.3),z+3*Math.sin(phase*.54));
   airship.rotation.z=.046*Math.sin(phase*1.8);
   airship.material.emissive.setScalar(night?.05+.038*Math.cos(phase*6):.016);
  });
  const nearby=(x,z,r)=>(st.views||[]).some(v=>(v.cam[0]-x)**2+(v.cam[2]-z)**2<r*r);
  for(const room of displays)room.visible=nearby(room.position.x,room.position.z,ultra?65:39);
  for(const z of tribuenen){z.nah.visible=nearby(z.gate.position.x,z.gate.position.z,38);z.fern.visible=!z.nah.visible;}
  leuteSchritt(t,nearby,st.karts);environment(st,t,nearby,dt);
  /* Ampeln: Nord-Sued und Ost-West wechseln sich ab */
  const zyk=t%16,ns=zyk<6?'g':zyk<8?'y':zyk<14?'r':'r',ew=zyk<6?'r':zyk<8?'r':zyk<14?'g':'y';
  for(const a of ['ns','ew'])for(const f of ['r','y','g']){const m=LM[a+f];if(m)m.color.set((a==='ns'?ns:ew)===f?LF[f]:'#2A2A2A');}
  blinkMat.color.set(Math.sin(t*4)>0?'#FFB020':'#6A4A10');
  /* Start-Ampel */
  const cd=st.countdown;startLichter.forEach((m,i)=>m.color.set(cd==null?(st.laeuft?'#30D158':'#331111'):cd<=0?'#30D158':(3-cd)>=i?'#FF3B30':'#331111'));
  cockpit.visible=false;
  for(const trail of trails)if(trail.visible){
   trail.material.opacity=Math.max(0,trail.material.opacity-dt*3.4);
   trail.visible=!st.replay&&!reducedMotion.matches&&trail.material.opacity>.01;
  }
  KART.forEach((m,i)=>{m.userData.k.visible=true;const s=st.karts&&st.karts[i];if(!s){m.visible=false;return;}kartSetzen(m,s,t);if(!st.replay)spuren(i,s,dt);});
  if(st.replay){
   ptGeo.setDrawRange(0,0);rauch.forEach(r=>r.visible=false);
  }else partikelSchritt(dt);
  wegNetz.visible=false;
  const arrow=i=>{
   wegZeigen(st.wege?.[i],st.karts?.[i],t);
   const p=st.arrows?st.arrows[i]:st.pfeil;
   PFEIL.visible=!!p;
   if(p){PFEIL.position.set(p.x,3.2+Math.sin(t*4)*.3,p.z);PFEIL.rotation.y=-p.h;PFEIL.updateMatrixWorld();}
  };
  const views=st.views||[];
  racingLine(!st.replay&&views.length===1&&st.line,st.karts?.[0]);
  reflectRoad.value=!!mirror;
  scene.matrixWorldAutoUpdate=false;scene.updateMatrixWorld();
  rearView(st);if(views.length>1){
   renderer.setScissorTest(true);
   views.forEach((v,i)=>{
    kamera(v,(w/2)/h);
    KART.forEach(m=>{m.userData.marke.visible=false;});
    PFEIL.visible=wegNetz.visible=false;
    cockpit.visible=false;
    KART.forEach(m=>{m.userData.k.visible=true;});
    drawBack(v,st);wetPass(true);
    cabin(v,st);if(cockpit.visible)cockpit.updateMatrixWorld();
    arrow(i);
    KART.forEach((m,j)=>{m.userData.marke.visible=j!==i;});
    renderer.setViewport(i*w/2,0,w/2,h);renderer.setScissor(i*w/2,0,w/2,h);
    if(finish)finish.draw(st,i,true);else renderer.render(scene,camera);
   });
   renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);return;
  }
  KART.forEach(m=>{m.userData.marke.visible=false;});
  if(views[0]){kamera(views[0],w/h);PFEIL.visible=false;drawBack(views[0],st);wetPass();cabin(views[0],st);if(cockpit.visible)cockpit.updateMatrixWorld();arrow(0);if(finish)finish.draw(st,0,false);else renderer.render(scene,camera);}
 }
 /* ===== Tempo: grosse Netze in Stuecke, Kart-Teile buendeln, alles vorwaermen ===== */
 /* Ein Netz ueber die ganze Stadt wird immer ganz gezeichnet. In Feldern von 80 m faellt weg,
    was nicht im Blick ist, und Nahes wird zuerst gezeichnet. Die Ecken bleiben gemeinsam. */
 function stueckeln(o){
  const g=o.geometry,P=g.attributes.position.array,n=g.index?g.index.count:g.attributes.position.count,I=g.index?.array,felder=new Map();
  for(let i=0;i<n;i+=3){const a=I?I[i]:i,b=I?I[i+1]:i+1,c=I?I[i+2]:i+2;
   const k=Math.floor((P[a*3]+P[b*3]+P[c*3])/240)*100+Math.floor((P[a*3+2]+P[b*3+2]+P[c*3+2])/240);
   let f=felder.get(k);if(!f)felder.set(k,f=[]);f.push(a,b,c);}
  for(const f of felder.values()){
   const t=new THREE.BufferGeometry();for(const k in g.attributes)t.setAttribute(k,g.attributes[k]);t.setIndex(new THREE.BufferAttribute(new Uint32Array(f),1));
   const box=new THREE.Box3();for(const i of f)box.expandByPoint(_v.set(P[i*3],P[i*3+1],P[i*3+2]));t.boundingBox=box;t.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
   const m=new THREE.Mesh(t,o.material);m.castShadow=o.castShadow;m.receiveShadow=o.receiveShadow;m.renderOrder=o.renderOrder;m.matrixAutoUpdate=false;m.layers.mask=o.layers.mask;if(box.min.x<-8)m.layers.enable(1);scene.add(m);}
  scene.remove(o);
 }
 for(const o of scene.children.slice())if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o!==pavement&&!o.children.length&&!o.geometry.morphAttributes.position&&(o.geometry.index?.count||o.geometry.attributes.position.count)>24000&&o.geometry.boundingSphere?.radius>90&&o.geometry.boundingSphere.radius<420)stueckeln(o);
 /* Unbewegte Teile einer Gruppe mit gleichem Material zu einem Netz vereinen */
 function buendeln(gruppe,fest){
  for(const c of gruppe.children.slice())if(c.isGroup&&!fest.has(c))buendeln(c,fest);
  for(const c of gruppe.children.slice())if(c.isGroup&&fest.has(c))buendeln(c,fest);
  const je=new Map();
  for(const c of gruppe.children){if(!c.isMesh||c.isInstancedMesh||c.isSkinnedMesh||fest.has(c)||c.children.length||!c.visible||Array.isArray(c.material)||c.renderOrder)continue;
   c.updateMatrix();if(c.matrix.determinant()<=0)continue;
   const k=c.material.uuid+'/'+Object.keys(c.geometry.attributes).sort().join()+c.receiveShadow+c.castShadow;if(!je.has(k))je.set(k,[]);je.get(k).push(c);}
  for(const l of je.values()){if(l.length<2)continue;
   const neu={};for(const k in l[0].geometry.attributes)neu[k]=[];
   for(const c of l){const g=(c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone()).applyMatrix4(c.matrix);for(const k in neu){const a=g.attributes[k].array;for(let i=0;i<a.length;i++)neu[k].push(a[i]);}}
   const g=new THREE.BufferGeometry();for(const k in neu)g.setAttribute(k,new THREE.Float32BufferAttribute(neu[k],l[0].geometry.attributes[k].itemSize));
   const m=new THREE.Mesh(g,l[0].material);m.receiveShadow=l[0].receiveShadow;m.castShadow=l[0].castShadow;l.forEach(c=>gruppe.remove(c));gruppe.add(m);}
 }
 for(const k of KART){const u=k.userData;buendeln(k,new Set([u.helm,u.flamme,u.reflex,u.sch,u.marke,...u.raeder,...u.lenk].filter(o=>o?.isObject3D)));}
 /* Einmal alles zeichnen (winzig, unsichtbar): Shader sind uebersetzt, Texturen und Netze
    liegen auf der Grafikkarte, bevor das Rennen beginnt. */
 if(mirror)spiegelbar=scene.children.filter(o=>(o.isMesh)&&!o.isSkinnedMesh&&o!==pavement&&o.material.fog!==false).map(o=>{
  if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();}else if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
  const s=o.isInstancedMesh?o.boundingSphere:o.geometry.boundingSphere;o.updateMatrix();
  return {o,m:o.isInstancedMesh?s.center:s.center.clone().applyMatrix4(o.matrix),r:s.radius,weit:o.userData.baum?70:120};}).filter(p=>p.r<130);
 let warm=false;
 function vorwaermen(){
  if(warm)return;warm=true;
  for(let i=0;i<48;i++)staub(0,-40,0);
  loslassen();
  const alt=[],bilder=new Set();
  scene.traverse(o=>{alt.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;
   for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const k in m)if(m[k]?.isTexture&&!m[k].isRenderTargetTexture)try{renderer.initTexture(m[k]);bilder.add(m[k]);}catch(e){}});
  const ziel=new THREE.WebGLRenderTarget(8,8,{type:finish?THREE.HalfFloatType:THREE.UnsignedByteType});
  try{
   scene.matrixWorldAutoUpdate=true;
   if(finish){renderer.setRenderTarget(ziel);renderer.render(scene,camera);}
   else{renderer.setRenderTarget(null);renderer.setScissorTest(true);renderer.setScissor(0,0,1,1);renderer.render(scene,camera);renderer.setScissorTest(false);}
   if(mirror){const p=pavement.visible;pavement.visible=false;renderer.clippingPlanes=clip;renderer.setRenderTarget(ziel);renderer.render(scene,camera);renderer.clippingPlanes=[];pavement.visible=p;}
  }finally{renderer.setRenderTarget(null);renderer.clippingPlanes=[];ziel.dispose();for(const [o,v,f] of alt){o.visible=v;o.frustumCulled=f;}rauch.forEach(r=>r.visible=false);
   if(schoen)renderer.shadowMap.needsUpdate=true;}
  /* Die Grafikkarte hat jetzt alles: Leinwaende und Bilddaten im Hauptspeicher freigeben */
  for(const t of bilder){const b=t.source.data;if(t===dash||!b)continue;
   if(b instanceof HTMLCanvasElement)b.width=b.height=0;else if(b.data&&t.isDataTexture)t.source.data={width:b.width,height:b.height,data:null};}
 }
 /* Netze: sobald die Grafikkarte ihre Kopie hat, das Original loslassen. Vorlagen (V) und
    laufend geaenderte Netze bleiben. Die Huellkugel muss vorher feststehen. */
 function loslassen(){
  const behalten=new Set([...Object.values(V),spGeo,ptGeo,guideGeo]),leeren=function(){this.array=new this.array.constructor(0);},
   geo=g=>{if(!g||behalten.has(g))return;behalten.add(g);if(!g.boundingSphere)g.computeBoundingSphere();
    for(const a of [g.index,...Object.values(g.attributes)])if(a&&a.isBufferAttribute&&!a.isInstancedBufferAttribute&&a.version===0)a.onUpload(leeren);};
  scene.traverse(o=>{if(o.isMesh||o.isPoints||o.isLine){geo(o.geometry);if(o.isInstancedMesh&&!o.boundingSphere)o.computeBoundingSphere();}});
  for(const g of cast.values())geo(g);
 }
 function weg(){
  for(const g of cast.values())g.dispose();for(const z of tribuenen){z.nah.geometry.dispose();z.fern.geometry.dispose();}
  rearTarget?.dispose();mirror?.dispose();finish?.dispose();probe?.dispose();rauchMat.dispose();sonne.shadow.dispose();
  portrait.dispose();const resources=new Set();
  for(const pair of surfaceMaps.values()){resources.add(pair.normalMap);resources.add(pair.roughnessMap);}
  scene.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();
   o.skeleton?.dispose();
   if(o.geometry)resources.add(o.geometry);
   for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){
    resources.add(m);
    for(const t of [m.map,m.emissiveMap,m.bumpMap,m.normalMap,m.roughnessMap])if(t)resources.add(t);
   }
  });
  for(const resource of resources)resource.dispose();
  renderer.dispose();
 }
 function tour(n,t){
  const p=people.find(p=>p.id===(n===7?3:6)&&!p.seated)||people[0];
  if((n===0||n===7)&&p){
   const u=p.start+p.speed*t,dir=Math.sign(p.speed);
   const [x,z]=footpathPoint(p.block,u,p.lane);
   const [a,b]=footpathPoint(p.block,u-.55*dir,p.lane),[c,d]=footpathPoint(p.block,u+.55*dir,p.lane);
   const h=Math.atan2(c-a,d-b)+.255*Math.cos(t*.51);
   return {cam:[x+Math.sin(h)*2.08,1.595,z+Math.cos(h)*2.08],ziel:[x,1.456,z],fov:35};
  }
  if(n===1&&tourRows.length){
   const {x,z,dx,dz}=tourRows[Math.floor(tourRows.length*.39)];
   return {cam:[x-dz*6.2-dx*2.7,2.61,z+dx*6.2-dz*2.7],ziel:[x+dx*Math.sin(t*.23),3.24,z+dz*Math.sin(t*.23)],fov:57};
  }
  const shop=displays.find(p=>!p.userData.door&&p.userData.kind===['','','bakery','bookshop','cafe','market','flowers'][n])||displays.find(p=>!p.userData.door&&p.userData.kind==='supermarket')||displays[0];
  if(!shop)return null;
  const point=(x,y,z)=>new THREE.Vector3(x,y,z).applyMatrix4(shop.matrix).toArray();
  const cafe=n===4;
  return {cam:point(cafe?.33+.068*Math.sin(t*.39):.48*Math.sin(t*.39),1.43,cafe?1.24:2.79),ziel:point(cafe?.405:0,cafe?1.19:1.28,-.58),fov:cafe?53:46};
 }
 return {tour,strahlen:!!finish,vorwaermen,proben:()=>({leute:people.filter(p=>!p.seated&&p.id<16).map(p=>[p.g.position.x,p.g.position.z,p.g.rotation.y,p.style]),baeume}),frame,resize,strecke,renderer,weg,partikel,atlas:{genutzt:AG.y+AG.zeile,hoehe:AG.h}};
}
window.StadtRender={init};
window.dispatchEvent(new Event('stadtrender'));
