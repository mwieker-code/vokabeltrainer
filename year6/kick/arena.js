/* Free Kick Tour · Raumkoordinaten in Metern, positive Spieltiefe = -Z.
   Dieselbe Kameramatrix wie SX und SY. Keine zweite Schusssimulation. */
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
function shirt(k){
 return texture(256,256,g=>{
  g.fillStyle=k.trikot;g.fillRect(0,0,256,256);
  if(k.streifen){g.fillStyle=k.streifen;for(let i=0;i<256;i+=76)g.fillRect(i,0,38,256);}
  for(let i=0;i<256;i+=4){g.fillStyle='#0000000c';g.fillRect(i,0,1,256);}
  g.fillStyle=k.schrift;g.textAlign='center';g.font='900 34px sans-serif';
  g.fillText(k.name,128,62,220);g.font='900 156px sans-serif';g.fillText(k.nr,128,211);
 });
}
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
 function actor(k,role){
  const root=new T.Group(),body=new T.Group(),sh=shadow(1.05);
  root.add(body);scene.add(root);
  const keeper=role==='keeper',striker=role==='striker',skin=k.haut;
  const chest=mesh(body,new T.CylinderGeometry(.224,.164,.49,20),k.trikot,0,1.19,0,1,1,.65);
  oval(body,k.hose,0,.91,0,.192,.14,.133);
  oval(body,k.trikot,0,1.407,0,.231,.076,.133);
  bar(body,v(0,1.42,0),v(0,1.56,0),.078,skin);
  oval(body,k.schrift,0,1.462,0,.109,.024,.1);
  const head=new T.Group();body.add(head);head.position.y=1.63;
  oval(head,skin,0,0,0,.126,.159,.133);
  oval(head,k.haar,0,.077,.022,.14,.111,.149);
  oval(head,k.haar,0,.026,.076,.12,.099,.085);
  if(k.name==='MIA'||k.name==='POPP')oval(head,k.haar,0,.025,.18,.073,.15,.06).rotation.x=-.48;
  for(let j=0;j<17;j++){
   const a=j*2.4,r=Math.sqrt(j/17);
   oval(head,k.haar,.105*r*Math.cos(a),.172-.075*r,.015+.105*r*Math.sin(a),.047,.045,.053);
  }
  if(k.fuchs){
   for(const a of [-1,1])mesh(head,new T.ConeGeometry(.076,.19,4),skin,a*.09,.173,0).rotation.z=-a*.3;
   oval(body,skin,.18,.84,.21,.08,.23,.09).rotation.z=-.66;
  }
  if(striker){
   const label=new T.MeshStandardMaterial({map:shirt(k),roughness:.8});
   const geo=new T.CylinderGeometry(.227,.168,.444,32,1,true,-1.15,2.3);
   mesh(body,geo,label,0,1.19,.006,1,1,.66);
  }
  const limbs=[];
  for(const a of [-1,1]){
   oval(head,skin,a*.123,0,0,.026,.045,.025);
   oval(head,0x211c23,a*.05,.004,-.121,.013,.012,.008);
   const bone=(col)=>bar(body,v(),v(0,1,0),.1,col);
   const upper=bone(k.hose),thigh=bone(skin),sock=bone(k.stutzen),trim=bone(k.schrift);
   const sleeve=bone(k.trikot),arm=bone(skin),wrist=bone(keeper?k.trikot:skin);
   const hand=oval(body,keeper?0xf9ffbc:skin,0,0,0,keeper?.081:.047,keeper?.105:.066,.055);
   const boot=oval(body,striker?0xeaff46:0x172239,0,0,0,.073,.067,.145);
   const sole=oval(body,0x111424,0,0,0,.075,.025,.15);
   limbs.push((run,kick,joy,step,jump,dive)=>{
    const hip=v(a*.1,.91,0),knee=v(a*.14,.5,-.096+step*a*.16),foot=v(a*.184,.082,.014+step*a*.36);
    if(striker){foot.z+=a*.123*(1-run-kick);knee.z+=a*.05;}
    if(striker&&a===1){
     knee.z-=kick*.28;knee.y+=kick*.17;foot.z-=kick*.7;foot.y+=kick*.45+run*.24;
     foot.x+=kick*.13;
    }
    if(keeper){foot.x+=a*.18;knee.x+=a*.1;}
    foot.y+=Math.max(0,-a*step)*.22;
    pose(upper,hip,hip.clone().lerp(knee,.62),.111);
    pose(thigh,hip.clone().lerp(knee,.48),knee,.086);
    pose(sock,knee,foot,.067);pose(trim,knee,knee.clone().lerp(foot,.11),.069);
    boot.position.copy(foot);boot.position.z-=.043;sole.position.copy(boot.position);sole.position.y-=.046;
    const spread=keeper?.23:.03;
    const shoulder=v(a*.198,1.389,0),elbow=v(a*(.29+spread+run*.13),1.1+joy*.49+dive*.23,-.025-step*a*.18);
    const palm=v(a*(.29+spread+.07+run*.33),.88+joy*1.04+dive*.62,-.19-step*a*.28);
    if(role==='wall'){palm.set(-a*.13,1.08,-.165);}
    pose(sleeve,shoulder,shoulder.clone().lerp(elbow,.63),.089);
    pose(arm,shoulder.clone().lerp(elbow,.52),elbow,.065);
    pose(wrist,elbow,palm,keeper?.073:.055);hand.position.copy(palm);
   });
  }
  function update(x,y,z,angle,t,run=0,kick=0,joy=0,step=0,dive=0,scale=1){
   root.visible=sh.visible=true;root.scale.setScalar(scale);root.position.set(x,y,-z);root.rotation.y=angle;
   body.rotation.x=-.05-.17*run-(striker?.13:0);body.rotation.z=dive*1.23+run*.12+(striker?.055+.018*Math.sin(t*2):0);
   body.position.y=.008*Math.sin(t*4)+Math.abs(dive)*.4;
   head.rotation.y=.085*Math.sin(t*2);sh.position.set(x,.016,-z);sh.material.opacity=.8/(1+Math.abs(y)*3);
   for(const fn of limbs)fn(run,kick,joy,step,y,Math.abs(dive));
  }
  return {root,sh,update,hide(){root.visible=sh.visible=false;}};
 }
 const kit=(col,skin)=>({trikot:col,hose:0x11223c,stutzen:col,haut:skin,haar:0x2d1f1a,schrift:0xffffff});
 const keeper=actor(kit(0xff792f,0xae6a47),'keeper');
 const wall=[0xbe8560,0x834326,0xf1ba8c,0x974737].map(c=>actor(kit(0x1862dd,c),'wall'));
 const strikers=new Map();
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
  // Pivot around the keeper's hips. His gloves arrive at the intercept.
  const roll=dive*(1.17+.35*land),lift=Math.abs(dive)*((1-land)*Math.max(.24,(R?.keeper.aimY||1)-.37)+land*.13);
  keeper.update(L.x-Math.sin(roll)*1.31,lift,D-.35,pi,time,0,0,0,0,dive);
  keeper.root.children[0].rotation.z=roll;
  keeper.root.children[0].position.y=0;
  for(let i=0;i<4;i++){
   if(i>=o.wall){wall[i].hide();continue;}
   const rise=R?Math.max(0,1-Math.pow((t-R.tw)/.26,2)):0;
   wall[i].update(G.wallX+(i-(o.wall-1)/2)*.5,rise*.23,9.15,pi+camera.rotation.y,time+i);
  }
  for(const figure of strikers.values())figure.hide();
  if(!strikers.has(kit))strikers.set(kit,actor(kit,'striker'));
  const ready=['intro','aim'].includes(G.mode),run=G.mode==='anlauf'?clamp(G.t/.3):ready?0:1;
  const follow=G.mode==='flight'?Math.sin(pi*clamp(G.ft/.42)):0;
  const joy=G.mode==='celebrate'?1:G.mode==='result'&&R.kind==='tor'?clamp(G.t*3):0;
  const scale=Math.min(.94,(H*.87-Y0-CH*F/depth)*8.4/(F*2.05));
  const dx=-.18*scale-(1-run)*.64,dz=-.05-(1-run)*.39;
  strikers.get(kit).update(G.bx+dx*cfz+dz*cfx,joy*.05*(1+Math.sin(time*8)),dz*cfz-dx*cfx,camera.rotation.y,time,
    Math.sin(run*pi)+follow,follow,joy,Math.sin(run*2*pi),0,Math.max(.44,scale));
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
