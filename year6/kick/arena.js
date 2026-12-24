/* Free Kick Tour · Raumkoordinaten in Metern, positive Spieltiefe = -Z.
   Dieselbe Kameramatrix wie SX und SY. Keine zweite Schusssimulation. */
import {squad} from './athletes.js?v=20261226-duel';
import * as T from '../schule/vendor/three.module.min.js';

const clamp=x=>Math.max(0,Math.min(1,x)), pi=Math.PI;
const v=(...p)=>new T.Vector3(...p);
const grounds=[0,1,2].map(n=>{
 const img=new Image();
 img.src=new URL('ground'+n+'.webp',import.meta.url).href;
 return img;
});
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 paint(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=4;return map;
}
function turf(){
 return texture(1024,1024,(g,w,h)=>{
  g.fillStyle='#419142';g.fillRect(0,0,w,h);
  const a=g.getImageData(0,0,w,h);
  for(let i=0;i<a.data.length;i+=4){
   const f=.62+Math.random()*.73;
   for(let j=0;j<3;j++)a.data[i+j]*=f;
  }
  g.putImageData(a,0,0);
  for(let i=0;i<47000;i++){
   const x=Math.random()*w,y=Math.random()*h;
   g.strokeStyle=i%3?'#c5ed6150':'#163b2480';
   g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.random()*3-1.5,y-2-Math.random()*5);g.stroke();
  }
  g.fillStyle='#021e3425';g.fillRect(0,0,w,h/2);
 });
}
const smoothStep=x=>clamp(x)**2*(3-2*clamp(x));
function makeArena(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),up=v(0,1,0);
 const sun=new T.DirectionalLight(0xffe6bc,2.1);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:15,bottom:-15,near:.1,far:65});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.018;sun.shadow.bias=-.0002;
 const fill=new T.HemisphereLight(0xe4f6ff,0xaabb91,1.64);
 const rim=new T.DirectionalLight(0xffedcb,1.25);rim.position.set(1,2,-4);
 scene.add(sun,sun.target,fill,rim);
 const sphere=new T.SphereGeometry(1,18,14),box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.88,1,1,14);
 const mats=new Map();
 function material(color){
  if(color?.isMaterial)return color;
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.72}));
  return mats.get(color);
 }
 function mesh(parent,geo,col,x,y,z,w=1,h=1,d=1){
  const m=new T.Mesh(geo,material(col));parent.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);
  m.castShadow=true;return m;
 }
 const oval=(root,...a)=>mesh(root,sphere,...a);
 function bar(parent,from,to,r,col){
  const m=mesh(parent,cylinder,col,0,0,0);
  pose(m,from,to,r);return m;
 }
 function pose(m,a,b,r){
  const dir=b.clone().sub(a);
  m.position.lerpVectors(a,b,.5);m.scale.set(r,dir.length()+r*.36,r);
  m.quaternion.setFromUnitVectors(up,dir.normalize());
 }
 const grass=turf();grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(10,6);
 const pitch=mesh(scene,new T.PlaneGeometry(80,48),new T.MeshStandardMaterial({map:grass,roughness:.99}),0,0,0);
 pitch.rotation.x=-pi/2;pitch.receiveShadow=true;pitch.castShadow=false;
 const goal=new T.Group();scene.add(goal);
 const white=0xfaffff;
 for(const [x,z,w,h] of [[0,0,54,.105],[0,5.5,18.3,.105],[0,16.5,40.32,.105],...[-1,1].flatMap(a=>[[9.15*a,2.75,.105,5.5],[20.16*a,8.25,.105,16.5]])]){
  const m=mesh(goal,box,0xf2f9db,x,.003,z,w,.005,h);m.castShadow=false;m.receiveShadow=true;
 }
 const spot=oval(goal,0xffffff,0,.005,11,.14,.006,.14);spot.castShadow=false;
 const arc=mesh(goal,new T.RingGeometry(9.05,9.15,80,1,-2.49,1.84),0xffffff,0,.009,11);
 arc.rotation.x=-pi/2;arc.castShadow=false;
 for(const x of [-3.66,3.66]){
  bar(goal,v(x,0,0),v(x,2.44,0),.064,white);
  bar(goal,v(x,.02,0),v(x,.02,-1.55),.038,white);
  bar(goal,v(x,.02,-1.55),v(x,2.44,-1.1),.029,white);
  bar(goal,v(x,2.44,0),v(x,2.44,-1.1),.036,white);
 }
 bar(goal,v(-3.66,2.44,0),v(3.66,2.44,0),.066,white);
 const netPts=[];
 function grid(n,m,fn){
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   if(i<n)netPts.push(fn(i/n,j/m),fn((i+1)/n,j/m));
   if(j<m)netPts.push(fn(i/n,j/m),fn(i/n,(j+1)/m));
  }
 }
 grid(48,16,(a,b)=>v(7.32*a-3.66,2.44*b,-1.55+.45*b));
 grid(48,7,(a,b)=>v(7.32*a-3.66,2.44,-1.1*b));
 for(const x of [-3.66,3.66])grid(9,16,(a,b)=>v(x,2.44*b,(-1.55+.45*b)*a));
 const net=new T.LineSegments(new T.BufferGeometry().setFromPoints(netPts),new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.48}));
 goal.add(net);
 const shadowTex=texture(64,64,g=>{
  const c=g.createRadialGradient(32,32,1,32,32,32);
  c.addColorStop(0,'#000c');c.addColorStop(1,'#0000');g.fillStyle=c;g.fillRect(0,0,64,64);
 });
 function shadow(w){
  const m=mesh(scene,new T.PlaneGeometry(w,w*.6),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),0,.015,0);
  m.rotation.x=-pi/2;m.castShadow=false;return m;
 }
 // Pentagons at the twelve vertices of an icosahedron, joined by dark seams.
 const ball=new T.Group();scene.add(ball);
 const shell=oval(ball,0xffffff,0,0,0,.11,.11,.11),ballShadow=shadow(.46);
 const points=[],ico=new T.IcosahedronGeometry(1).attributes.position;
 for(let i=0;i<ico.count;i++){
  const p=v().fromBufferAttribute(ico,i);
  if(!points.some(q=>q.distanceTo(p)<.001))points.push(p);
 }
 const dark=0x101b31;
 for(const p of points){
  const poly=mesh(ball,new T.CircleGeometry(.032,5),dark,...p.clone().multiplyScalar(.1105).toArray());
  poly.lookAt(p);
  for(const q of points)if(q.distanceTo(p)<1.1&&q!==p){
   const mid=p.clone().lerp(q,.5).normalize().multiplyScalar(.11);
   bar(ball,p.clone().lerp(q,.28).normalize().multiplyScalar(.11),mid,.0017,dark);
  }
 }
 const actor=squad({T,scene,texture,mesh,oval,shadow,v,up,clamp,pi,material});
 const team=(trikot,nr)=>({trikot,nr,name:'FC',hose:0x10243a,stutzen:trikot,schrift:0xffffff});
 const keepers=new Map([[3,actor(team(0xff792f,'1'),'keeper',3)]]);
 const wall=[0,2,3,1].map((id,i)=>actor(team(0x1862dd,String(2+i)),'wall',id));
 const strikers=new Map();
 const cup=new T.Group();scene.add(cup);cup.visible=false;
 const gold=new T.MeshStandardMaterial({color:0xffc442,metalness:.62,roughness:.21});
 const base=new T.MeshStandardMaterial({color:0x10253d,roughness:.34});
 const profile=[[0,-.214],[.10,-.214],[.1,-.188],[.046,-.166],[.023,-.09],[.033,-.057],
  [.077,-.04],[.103,-.015],[.12,.038],[.129,.152],[.136,.16],[.134,.17],[.12,.17],[.115,.06],[.102,.015],[0,-.02]];
 mesh(cup,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),gold,0,0,0);
 mesh(cup,box,base,0,-.245,0,.225,.063,.20);
 mesh(cup,box,gold,0,-.245,-.102,.155,.037,.006);
 for(const dir of [-1,1]){
  const curve=new T.CatmullRomCurve3([[.12,.124],[.205,.143],[.199,.05],[.106,-.01]].map(([x,y])=>v(x*dir,y,0)));
  mesh(cup,new T.TubeGeometry(curve,24,.012,8,false),gold,0,0,0);
 }
 const broadcast=new T.PerspectiveCamera(42,1,.06,110);
 const portrait=new T.PerspectiveCamera(33,1,.04,10);
 const frontLight=new T.DirectionalLight(0xfff2e4,1.3);
 frontLight.position.set(-2,3,5);scene.add(frontLight);
 let hit=false;
 return function draw(ctx,a){
  const {G,W,H,F,CH,Y0,CX,CZW,cfx,cfz,o,b,keeper:L,kit,lite,ruhig}=a;
  if(renderer.getContext().isContextLost())return false;
  const w=Math.min(lite?540:900,ctx.canvas.width),h=Math.round(w*H/W);
  if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false);
  renderer.shadowMap.enabled=!lite;
  camera.position.set(CX,CH,-CZW);camera.rotation.y=-Math.atan2(cfx,cfz);
  camera.projectionMatrix.makePerspective(-W*.05/F,W*.05/F,Y0*.1/F,(Y0-H)*.1/F,.1,95);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const D=o.D,night=G.station===2,time=ruhig?0:G.time;
  const depth=Math.hypot(G.bx,D)+9;
  pitch.position.set(CX+cfx*(depth-16),0,-CZW-cfz*(depth-16));
  pitch.rotation.order='YXZ';pitch.rotation.y=camera.rotation.y;
  goal.position.z=-D;
  sun.target.position.set(G.bx*.5,0,-D*.5);
  sun.position.copy(sun.target.position).add(v(-11,night?24:15,-9));
  sun.color.set(night?0xd4eaff:0xffe1ad);fill.color.set(night?0xbdd7ff:0xfaf7ff);
  pitch.material.color.set(night?0x9fe5ec:0xe9f9e3);
  const pressure=G.duel?.pressure||0;
  if(G.duel?.warm)sun.color.set(0xffbf89);
  if(G.duel?.rain){sun.color.set(0xb7d8ff);pitch.material.color.set(0x86bace);}
  const img=grounds[G.station],edge=Y0+CH*F/(depth+8);
  if(!img.naturalWidth)return false;
  const bh=Math.max(edge/.86,W*img.height/img.width*1.2),bw=bh*img.width/img.height;
  ctx.drawImage(img,(W-bw)*.5+cfx*W*.21,edge-bh*(night?.86:.89),bw,bh);
  shell.material=material(G.golden?0xffbc26:0xffffff);
  ball.position.set(b.x,b.y,-b.z);ball.rotation.set(-b.spin,b.spin*.31,.26);
  ballShadow.position.set(b.x,.018,-b.z);ballShadow.material.opacity=clamp(1.18-b.y*.78);
  const R=G.shot,t=R?G.ft/R.Tv:0;
  if(hit||R?.kind==='tor'&&t>=1){
   const attr=net.geometry.attributes.position;
   const amp=R?.kind==='tor'&&t>=1?Math.sin(Math.min(1,G.t/.52)*pi)*.64:0;
   for(let i=0;i<netPts.length;i++){
    const p=netPts[i],r=amp?Math.exp(-((p.x-R.fx)**2+(p.y-R.fy)**2)*1.5):0;
    attr.setZ(i,p.z+amp*r*p.z*.7);
   }
   attr.needsUpdate=true;hit=amp>0;
  }
  const dive=L.p*L.dir,land=G.mode==='result'?clamp(G.t/.42):0;
  const roll=dive*(1.17+.28*land),lift=Math.abs(dive)*((1-land)*Math.max(.24,(R?.keeper.aimY||1)-.37)+land*.13);
  const keeperID=G.duel?.human?G.duel.keeperKit:3;
  for(const figure of keepers.values())figure.hide();
  if(!keepers.has(keeperID))keepers.set(keeperID,actor(team(0xff792f,'1'),'keeper',keeperID));
  const keeper=keepers.get(keeperID);
  keeper.update({x:L.x-Math.sin(roll)*1.31,y:lift,z:D-.35,angle:pi,t:time,dive,land});
  for(let i=0;i<4;i++){
   if(i>=o.wall){wall[i].hide();continue;}
   const rise=R?Math.max(0,1-Math.pow((t-R.tw+(i-1.5)*.021)/.26,2)):0;
   wall[i].update({x:G.wallX+(i-(o.wall-1)/2)*.5,y:rise*(.23+pressure*.21),z:9.15,angle:pi+camera.rotation.y,t:time+i,jump:rise});
  }
  for(const figure of strikers.values())figure.hide();
  if(!strikers.has(kit)){
   const id=Object.values(window.Spieler.KADER).indexOf(kit);
   strikers.set(kit,actor(kit,'striker',Math.max(0,id)));
  }
  const hero=strikers.get(kit);
  hero.print(G.duel?.print||kit.name);
  const ready=['intro','aim'].includes(G.mode),run=G.mode==='anlauf'?clamp(G.t/a.runup):ready?0:1;
  const flight=G.mode==='flight'||G.mode==='result'?G.ft:-1;
  const joy=G.mode==='celebrate'?1:G.mode==='result'&&R.kind==='tor'?smoothStep(G.t/.53):0;
  const sad=G.mode==='result'&&R.kind!=='tor'?smoothStep(G.t/.6):0;
  const scale=Math.max(.44,Math.min(.96,(H*.87-Y0-CH*F/depth)*8.4/(F*2.05)));
  const dx=-.18*scale,dz=-.116*scale;
  const close=!G.tv&&hero.ready&&!ruhig&&G.mode==='result'&&joy>0&&G.t>.63&&G.t<1.86&&
   (G.goals===1||G.streak%3===0||G.golden||G.k%5===0);
  frontLight.intensity=close?1.26:.62+pressure*.48;
  if(close){
   // Kamera auf Augenhöhe. Nur das aktuelle Modell und die Beleuchtung zeichnen.
   hero.update({x:0,z:0,angle:pi+.12*Math.sin(time*2),t:time,run:1,flight:1,joy});
   const hidden=scene.children.filter(m=>m.visible&&!m.isLight&&m!==hero.root);
   for(const m of hidden)m.visible=false;
   portrait.aspect=W/H;
   portrait.position.set(.095,1.63,Math.max(1.78,1.45*H/W)+.11*(G.t-.63));
   portrait.lookAt(0,1.455,0);portrait.updateProjectionMatrix();
   ctx.save();ctx.filter=lite?'none':'blur(5px)';
   ctx.drawImage(img,-W*.58,-H*.08,W*2.16,H*1.25);ctx.restore();
   ctx.fillStyle='#06192866';ctx.fillRect(0,0,W,H);
   renderer.render(scene,portrait);
   for(const m of hidden)m.visible=true;
   ctx.drawImage(renderer.domElement,0,0,W,H);
   return 'goal';
  }
  hero.update({x:G.bx+dx*cfz+dz*cfx,z:dz*cfz-dx*cfx,angle:camera.rotation.y,
   t:time,run,flight,joy,sad,scale,aim:Math.sign(a.aim||0)*(G.duel?.feint&&run<.55?-1:1)});
  if(G.tv&&(!ruhig||['glance','cup'].includes(G.tv.type))){
   // Track a fixed point on the pitch during the crane move. Replays use
   // the actual ball and the same rigged players as the live camera.
   const f=clamp(G.tv.elapsed/G.tv.duration),ease=smoothStep(f),dir=Math.sign(R?.fx||1);
   const cam=broadcast;cam.aspect=W/H;
   if(G.tv.type==='cup'){
    const lift=smoothStep((G.tv.elapsed-.36)/1.16);
    hero.update({x:0,z:0,angle:pi,t:time,run:1,flight:2,joy:1,lift});
    cup.position.set(0,1.215+.718*lift,.322);cup.visible=true;
    cam.fov=35;cam.position.set(.54*(1-ease),1.52,2.52-.44*ease);cam.lookAt(0,1.38+lift*.28,0);
    frontLight.intensity=2.2;
    const hidden=scene.children.filter(m=>m.visible&&!m.isLight&&m!==hero.root&&m!==cup);
    hidden.forEach(m=>m.visible=false);
    ctx.drawImage(grounds[2].naturalWidth?grounds[2]:img,0,0,W,H);
    cam.updateProjectionMatrix();renderer.render(scene,cam);
    hidden.forEach(m=>m.visible=true);cup.visible=false;
    ctx.drawImage(renderer.domElement,0,0,W,H);return true;
   }else if(G.tv.type==='glance'){
    hero.update({x:0,z:0,angle:pi,t:time,run:0,aim:-G.duel.look});
    cam.fov=27;cam.position.set(.44,1.63,1.18);cam.lookAt(.44,1.54,0);
    frontLight.intensity=1.28;
   }else if(G.tv.type==='opening'&&G.duel.decisive){
    hero.update({x:0,z:0,angle:pi,t:time,run:0,aim:.4});
    cam.fov=31;cam.position.set(.98-.55*ease,1.61,2.4-.94*ease);
    cam.lookAt(.45,1.49,0);
   }else if(G.tv.type==='opening'){
    cam.fov=48;cam.position.set(G.bx+7*(1-ease),8.6-6.3*ease,5+3*ease);
    cam.lookAt(G.bx*.46,1,-D*.48);
   }else if(G.tv.type==='sideline'){
    const z=clamp(b.z/D);
    cam.position.set(b.x-dir*(6.4+1.6*Math.sin(f*pi)),2.3+1.6*ease,-b.z+4.4);
    cam.fov=44-9*z;cam.lookAt(b.x*.88,Math.max(1,b.y*.84),-b.z-1.2*(1-z));
   }else{
    cam.position.set(dir*(5.2+.65*ease),.66+ease*.85,-D+.95);
    cam.fov=58;cam.lookAt(b.x*.84,Math.max(.82,b.y),-b.z);
   }
   cam.updateProjectionMatrix();
   ctx.drawImage(img,0,0,W,H);
   renderer.render(scene,cam);ctx.drawImage(renderer.domElement,0,0,W,H);return true;
  }
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0,W,H);
  return true;
 };
}
let paint;
window.KickArena={draw(ctx,a){
 try{paint??=makeArena();return paint(ctx,a);}
 catch(error){console.warn('Free Kick Tour: 2D',error);window.KickArena=null;return false;}
}};
