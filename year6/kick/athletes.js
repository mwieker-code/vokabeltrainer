const photo=new Image();
photo.src=new URL('squad.webp',import.meta.url).href;
/* Modellbau und Bewegungsablauf in lokalen Metern. Blickrichtung -Z.
   Körper und Ball teilen sich den Kontaktzeitpunkt am Ende des Anlaufs. */
export function squad({T,scene,texture,mesh,oval,shadow,v,up,clamp,pi,material}){
 const atlas=new T.Texture();
 const applyPhoto=()=>{atlas.image=photo;atlas.needsUpdate=true;};
 if(photo.naturalWidth)applyPhoto();
 else photo.addEventListener('load',applyPhoto,{once:true});
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
 const faceMaterial=new T.MeshStandardMaterial({map:atlas,roughness:.8,emissiveMap:atlas,emissive:0x606060});
 const smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const mix=(a,b,t)=>a+(b-a)*t;
 const css=c=>'#'+new T.Color(c).getHexString();
 const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();p.add(a);a.position.set(x,y,z);return a;};
 // Ringquerschnitte mit eigener Abwicklung für Haut und Trikot.
 function surface(rows,n,point){
  const pos=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
   const u=i/n,t=j/rows,a=(u-.25)*2*pi;
   const [x,y,z,s=u,h=t]=point(Math.sin(a),Math.cos(a),t,a,u);
   pos.push(x,y,z);uv.push(s,h);
   const p=j*(n+1)+i;
   if(i<n&&j<rows)indices.push(p,p+1,p+n+1,p+1,p+n+2,p+n+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const normals=geo.attributes.normal;
  for(let j=0;j<=rows;j++){
   const l=j*(n+1),r=l+n;
   const m=v().fromBufferAttribute(normals,l).add(v().fromBufferAttribute(normals,r)).normalize();
   normals.setXYZ(l,m.x,m.y,m.z);normals.setXYZ(r,m.x,m.y,m.z);
  }
  return geo;
 }
 function profile(data,t){
  const i=Math.min(data.length-2,Math.floor(t*(data.length-1)));
  return mix(data[i],data[i+1],t*(data.length-1)-i);
 }
 const weave=texture(128,128,g=>{
  g.fillStyle='#888';g.fillRect(0,0,128,128);
  for(let j=0;j<128;j+=4)for(let i=0;i<128;i+=4){
   g.fillStyle='#bbb';g.fillRect(i+(j%8?2:0),j,2,3);
   g.fillStyle='#555';g.fillRect(i+(j%8?0:2),j,2,2);
  }
 });
 weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(6,4);weave.colorSpace=T.NoColorSpace;
 function uniform(k){
  const color=css(k.trikot),ink=css(k.schrift),edge=css(k.saum||k.hose);
  const map=texture(1024,512,g=>{
   g.fillStyle=color;g.fillRect(0,0,1024,512);
   if(k.streifen){
    g.fillStyle=k.streifen;
    for(let i=0;i<1024;i+=128)g.fillRect(i+32,0,64,512);
   }
   for(let j=0;j<2;j++){
    const cx=256+j*512;
    g.fillStyle=edge;g.globalAlpha=.32;
    for(const s of [-1,1]){
     g.beginPath();g.moveTo(cx+245*s,0);g.lineTo(cx+136*s,0);g.lineTo(cx+208*s,155);
     g.lineTo(cx+162*s,512);g.lineTo(cx+256*s,512);g.fill();
    }
    g.globalAlpha=1;
    g.lineWidth=3;g.strokeStyle=ink;
    for(const s of [-1,1]){
     g.beginPath();g.moveTo(cx+s*120,0);g.quadraticCurveTo(cx+s*190,74,cx+s*165,150);g.stroke();
    }
   }
   g.globalAlpha=.085;g.strokeStyle=ink;
   for(let x=0;x<1024;x+=12){g.beginPath();g.moveTo(x,0);g.lineTo(x,512);g.stroke();}
   g.globalAlpha=1;g.fillStyle=ink;g.textAlign='center';
   g.font='900 48px Arial,sans-serif';g.fillText(k.name,256,134,296);
   g.font='900 262px Arial,sans-serif';g.fillText(k.nr,256,369,221);
   g.font='900 106px Arial,sans-serif';g.fillText(k.nr,768,301,126);
   g.fillStyle=edge;g.beginPath();g.moveTo(682,102);g.lineTo(735,102);g.lineTo(729,140);g.lineTo(708,155);g.lineTo(687,140);g.fill();
   g.fillStyle='#ffdc6b';g.font='bold 34px sans-serif';g.fillText('★',708,137);
   g.fillStyle=ink;g.fillRect(0,493,1024,4);
   g.fillStyle='#152332';g.fillRect(866,436,43,23);g.fillStyle='#e2bc60';g.fillRect(870,440,35,15);
  });
  return new T.MeshStandardMaterial({map,bumpMap:weave,bumpScale:.0015,roughness:.81});
 }
 const shirt=surface(46,64,(x,z,t,a)=>{
  const w=profile([.186,.178,.166,.167,.177,.186,.202,.216,.224,.205,.071],t);
  const d=profile([.127,.124,.114,.113,.121,.128,.145,.143,.126,.096,.073],t);
  const folds=.0045*Math.sin(13*a+5*t)+(.009*Math.sin(50*t+x*4+z*2)+.005*Math.sin(71*t-7*x))*(1-t)**2;
  return [x*(w+folds),.885+.605*t+.009*Math.sin(5*a)*(1-t),z*(d+folds)-.018*t];
 });
 const skulls=new Map();
 // Maße in einem 300-Pixel-Feld des Porträtbogens, pro Kopf separat.
 const landmarks=[
  [153,110,141,164,205,61,0xd39872,0x382012],
  [452,122,154,175,216,57,0xa36443,0x211513],
  [756,111,149,168,209,59,0xbf865f,0x281913],
  [154,406,438,462,511,62,0x78442f,0x201519],
  [452,416,447,473,510,59,0xe3aa83,0xac7740],
  [762,425,472,490,517,89,0xe18836,0x9b491d]
 ];
 function sculpt(id){
  if(skulls.has(id))return skulls.get(id);
  const [cx,eye,nose,lip,chin,r]=landmarks[id];
  const fox=id===5;
  const geo=surface(62,64,(x,z,t)=>{
   const y=chin-t*(chin-eye)*1.88;
   const w=profile([.24,.64,.81,.9,.95,1,.99,1,.94,.76,.045],t);
   const depth=profile([.11,.57,.79,.87,.96,1,1.02,1.01,.92,.72,.05],t);
   const u=x*w,front=Math.max(0,-z);
   const curve=(a,b)=>Math.exp(-a*a-b*b);
   const bridge=.016*curve(u*6,(y-nose+11)/18);
   const tip=(fox?.054:.021)*curve(u*4,(y-nose)/8);
   const cheeks=.011*curve((Math.abs(u)-.49)*4,(y-eye-19)/16);
   const orbit=.009*curve((Math.abs(u)-.44)*4,(y-eye)/8);
   const lips=.01*curve(u*2,(y-lip)/9);
   const jaw=.026*(1-clamp(t*3));
   const dz=front*(bridge+tip+cheeks-orbit+lips+jaw);
   const rx=fox?.124:.091;
   return [u*rx,(t-.51)*.245+.012*(1-clamp(t*9)),z*depth*.11-dz-.053*(1-clamp(t*4)),
    (cx-u*r)/900,1-y/600];
  });
  skulls.set(id,geo);return geo;
 }
 function headModel(parent,id,hero){
  const head=group(parent,0,.715,-.036),[,,,,,,skin,hair]=landmarks[id];
  const face=mesh(head,sculpt(id),material(skin),0,0,0);
  face.castShadow=false;
  for(const a of [-1,1]){
   if(id!==5){
    oval(head,skin,a*.09,-.017,0,.015,.029,.018);
    if(hero)oval(head,new T.Color(skin).multiplyScalar(.64),a*.097,-.015,-.006,.009,.018,.01);
   }else{
    mesh(head,new T.ConeGeometry(.055,.15,6),skin,a*.08,.102,0).rotation.z=-a*.3;
    mesh(head,new T.ConeGeometry(.039,.111,5),hair,a*.08,.104,-.023).rotation.z=-a*.3;
   }
  }
  const long=id===1||id===4,flow=id===2;
  const [cx]=landmarks[id],hairline=[38,32,25,25,32,63][id]+(id>2?300:0);
  const cap=surface(22,hero?72:24,(x,z,t,a)=>{
   const nape=flow?-.124:long?-.069:-.052;
   const base=mix(nape,id===0?.066:flow?.078:.083,smooth((.58-z)/1.46));
   const h=mix(base,id===3?.135:.152,t);
   const wave=Math.sin(a*19+3*t)+.64*Math.sin(43*a+t*7)+.5*Math.cos(a*8-t*9);
   const s=Math.sqrt(Math.max(0,1-Math.max(0,(h-.025)/((id===3?.135:.152)-.025))**2));
   const strand=(id===3?.0009:id===0?.0048:.0016)*wave*s;
   const col=(cx-x*51*s)/900;
   const row=1-(hairline+(id===0?17:10)*Math.cos(4*t)+4*x)/600;
   return [x*(.101*s+strand),h+strand,z*(.127*s+strand)+.004,col,row];
  });
  const hairMesh=mesh(head,cap,hair,0,0,0);
  // Close the nape under the textured shell.
  oval(head,hair,0,.033,.068,.084,.093,.058);
  const tail=group(head,0,.083,.101);
  if(long){
   oval(tail,hair,0,.01,0,.058,.043,.052);
   oval(tail,0x191524,0,-.013,.044,.035,.021,.032);
   oval(tail,hair,0,-.105,.075,.05,.123,.039).rotation.x=-.24;
  }
  if(flow){
   for(const a of [-1,1])oval(head,hair,a*.074,-.039,.061,.041,.108,.053).rotation.x=-.14;
  }
  // Muscle deformation at the corners of the mouth and along the cheeks.
  if(hero&&id!==5){
   const geo=face.geometry.clone(),position=geo.attributes.position;
   const grin=position.clone();
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const corner=Math.exp(-(((Math.abs(x)-.038)/.023)**2+((y+.065)/.027)**2));
    grin.setXYZ(i,x+Math.sign(x)*.004*corner,y+.008*corner,z-.003*corner);
   }
   geo.morphAttributes.position=[grin];face.geometry=geo;face.updateMorphTargets();
  }
  const dress=(joy,t)=>{
   if(face.morphTargetInfluences)face.morphTargetInfluences[0]=joy*(.86+.14*Math.sin(t*7));
   if(!atlas.image)return;
   face.material=faceMaterial;
   hairMesh.material=faceMaterial;
  };
  return {head,tail,dress};
 }

 // Zwei gleich lange Knochensegmente. Der Pol gibt die Beugeseite vor.
 function hinge(a,b,pole,len){
  const line=b.clone().sub(a),d=line.length();line.normalize();
  pole.addScaledVector(line,-pole.dot(line)).normalize();
  return a.clone().lerp(b,.5).addScaledVector(pole,Math.sqrt(Math.max(.00025,len*len-d*d*.25)));
 }
 function stretch(m,a,b){
  const dir=b.clone().sub(a);
  m.position.copy(a);m.scale.y=dir.length();
  m.quaternion.setFromUnitVectors(up,dir.normalize());
 }
 const shapes=new Map();
 function shape(width){
  const key=width.join(',');
  if(!shapes.has(key))shapes.set(key,surface(14,14,(x,z,t)=>{
   const r=profile(width,t);return [r*x,t,r*z*1.05];
  }));
  return shapes.get(key);
 }
 function figure(k,role,id){
  const root=group(scene),body=group(root),sh=shadow(1);
  const hero=role==='striker',keeper=role==='keeper',wall=role==='wall';
  const skin=landmarks[id][6],ink=k.schrift,accent=k.saum||ink;
  const front=mesh(body,shirt,uniform(k),0,-.91,0);front.receiveShadow=true;
  const neck=mesh(body,shape([.077,.059,.054,.053]),skin,0,.54,-.015,1,.15,1);
  const collar=mesh(body,new T.TorusGeometry(.081,.012,8,36),accent,0,.571,-.018);
  collar.rotation.x=pi*.5;collar.scale.y=.94;
  const {head,tail,dress}=headModel(body,id,hero);
  if(k.fuchs){
   const brush=group(root,0,.92,.11);
   oval(brush,0xb85a1a,0,0,.13,.087,.094,.22);
   oval(brush,0xffefcf,0,0,.302,.062,.07,.108);
   brush.rotation.set(.51,.68,0);
  }
  const shorts=oval(root,k.hose,0,.88,0,.17,.108,.114);
  const legs=[],arms=[];
  function part(c,profile){return mesh(root,shape(profile),c,0,0,0);}
  for(const a of [-1,1]){
   const thigh=part(skin,[.066,.089,.092,.075,.058,.036]);
   const pants=part(k.hose,[.085,.106,.107,.099,.098]);
   const hem=part(k.trikot,[.099,.1]);
   const calf=part(skin,[.052,.059,.069,.056,.032]);
   const sock=part(k.stutzen,[.065,.069,.065,.046,.039,.037]);
   const stripe=part(ink,[.066,.067]);
   const kneecap=oval(root,skin,0,0,0,.058,.061,.059);
   const ankle=group(root);
   oval(ankle,0x101925,0,-.038,-.039,.056,.022,.138);
   oval(ankle,hero?0xe3ff52:0x162136,0,-.012,-.048,.055,.048,.128);
   oval(ankle,hero?0xa9d82a:0x31436b,0,.002,.023,.052,.054,.06);
   if(hero)for(let i=0;i<3;i++){
    const stripe=oval(ankle,0x152338,0,.029,-.038-.019*i,.043,.005,.006);
    stripe.rotation.y=.18;
    for(const side of [-1,1])oval(ankle,0x192331,side*.032,-.054,.031-i*.071,.011,.014,.011);
   }
   legs.push(({hip,foot,tilt,twist})=>{
    const knee=hinge(hip,foot,v(a*.18,0,-1),.435);
    kneecap.position.copy(knee);stretch(thigh,hip,knee);stretch(pants,hip.clone().lerp(knee,-.09),hip.clone().lerp(knee,.61));
    stretch(hem,hip.clone().lerp(knee,.58),hip.clone().lerp(knee,.622));
    stretch(calf,knee,knee.clone().lerp(foot,.27));stretch(sock,knee.clone().lerp(foot,.145),foot);
    stretch(stripe,knee.clone().lerp(foot,.18),knee.clone().lerp(foot,.236));
    ankle.position.copy(foot);ankle.rotation.set(tilt,twist,0);
   });
   const sleeve=part(k.trikot,[.055,.084,.085,.078,.073]);
   const cuff=part(k.binde&&a<0?0xffdb26:accent,[.075,.075]);
   const upper=part(skin,[.058,.064,.062,.047,.043]);
   const fore=part(keeper?k.trikot:skin,[.044,.053,.048,.037,.03]);
   const tape=part(keeper?0x13243e:ink,[.037,.034]);
   const joint=oval(root,skin,0,0,0,.045,.045,.046);
   const cap=oval(root,k.trikot,0,0,0,.078,.073,.079);
   const palm=group(root),hand=keeper?0xccff69:skin;
   oval(palm,hand,0,-.038,0,.042,.062,.028);
   oval(palm,hand,-a*.032,-.04,-.016,.016,.034,.016).rotation.z=-a*.48;
   if(keeper||hero)for(let j=0;j<4;j++)oval(palm,hand,(j-1.5)*.018,-.092,-.008,.011,.031-Math.abs(j-1)*.003,.014);
   if(keeper)palm.scale.setScalar(1.46);
   arms.push(({shoulder,hand,joy})=>{
    if(hero)palm.scale.set(1+.12*joy,1-.28*joy,1+.35*joy);
    const elbow=hinge(shoulder,hand,v(a*.62,-.25,1),.305);
    joint.position.copy(elbow);cap.position.copy(shoulder);stretch(upper,shoulder,elbow);
    stretch(sleeve,shoulder.clone().lerp(elbow,-.16),shoulder.clone().lerp(elbow,.65));
    stretch(cuff,shoulder.clone().lerp(elbow,k.binde&&a<0?.39:.57),shoulder.clone().lerp(elbow,.675));
    stretch(fore,elbow,hand);stretch(tape,elbow.clone().lerp(hand,.84),hand);
    palm.position.copy(hand);palm.quaternion.setFromUnitVectors(v(0,-1,0),hand.clone().sub(elbow).normalize());
   });
  }
  function update({x,z,y=0,angle,t,run=0,flight=-1,joy=0,dive=0,land=0,scale=1,aim=0,jump=0,sad=0,lift=null}){
   dress(joy,t);root.visible=sh.visible=true;root.scale.setScalar(scale);
   root.position.set(x,y,-z);root.rotation.y=angle;
   const wave=Math.sin(t*3+id),breath=Math.sin(t*2.7+id);
   const swing=flight<0?0:Math.sin(pi*clamp(flight/.53));
   const plant=smooth(run/.79),back=Math.sin(pi*clamp((run-.23)/.77));
   const catchUp=smooth((flight-.18)/.5);
   const push=hero?smooth(run)-smooth(flight/.57):0;
   const before=hero?1-plant:0;
   const lean=keeper?.055*wave:hero?.025*wave*before:0;
   const hipX=lean-.065*push-.48*before;
   const hipY=.91+.006*breath-(keeper?.105:0)-.044*push+.014*joy*wave;
   const hipZ=.36*before+.04*back-.102*swing;
   body.position.set(hipX,hipY,hipZ);
   body.rotation.order='YXZ';
   body.rotation.x=-.065-.17*push-.11*back+.12*joy-.14*sad-(keeper?.11:0);
   body.rotation.y=hero?-.27*before-.52*back+.52*swing+aim*.17+.16*joy*wave:0;
   body.rotation.z=.115*push-.19*swing+.04*breath*joy;
   neck.rotation.x=-.1;
   head.rotation.set(.05+.1*push-.27*sad+.045*joy*wave,-body.rotation.y*.7+aim*.27+.05*breath,.025*wave);
   tail.rotation.x=-.19-.5*push-.24*swing+.15*wave;
   shorts.position.copy(body.position);shorts.position.y-=.03;shorts.rotation.y=body.rotation.y*.4;
   const roll=dive*(1.17+.28*land);
   root.rotation.z=roll;
   sh.position.set(x,.016,-z);sh.material.opacity=.8/(1+Math.abs(y)*3);
   for(let i=0;i<2;i++){
    const a=2*i-1;
    const hip=v(a*.095,0,0).applyQuaternion(shorts.quaternion).add(body.position);
    const foot=v(a*(keeper?.32:wall?.15:.183),.073,0);
    let tilt=0;
    if(hero){
     // Standbein ab 72 % des Anlaufs fixiert. Der rechte Spann endet am Ball.
     if(a<0){
      const step=smooth(run/.72);
      foot.x=mix(-.66,-.09,step);foot.y+=.135*Math.sin(pi*step);
      foot.z=mix(.22,-.064,step);
     }else{
      foot.x=mix(-.32,.18,smooth(run))+.11*swing+.135*catchUp;
      foot.z=.52*(1-smooth(run))+.386*back-.58*swing-.19*catchUp;
      foot.y+=.224*back+.044*push+.42*swing;tilt=-.83*back+.21*swing;
     }
    }
    legs[i]({hip,foot,tilt,twist:-a*.13-.28*swing});
    const shoulder=v(a*.19,.486,-.02).applyQuaternion(body.quaternion).add(body.position);
    let hand;
    if(wall)hand=v(-a*.105,.955+jump*.1,-.218);
    else if(keeper){
     const reach=Math.abs(dive);
     hand=v(a*(.53-.36*reach),.8+.985*reach-.27*land,-.335+.19*reach);
    }else{
     const celebrate=joy*(.86+.12*Math.sin(t*6+a));
     const side=.122+.26*push+.1*swing+.065*celebrate;
     const balance=push*(a>0?-.2:.17);
     hand=shoulder.clone().add(v(a*side,-.57+.41*push+balance+.17*swing+celebrate*1.04,-.085+a*(.39*back-.27*swing)-.21*joy));
     if(joy>0){
      if(id%3===0&&a<0)hand.lerp(v(-.244,1.48+.134*Math.sin(t*9),-.324),joy);
      if(id%3===1)hand.lerp(v(.8*a,1.4+.11*wave,-.04),joy);
      if(id%3===2)hand.lerp(v(.36*a,2.04+.06*wave,-.12),joy);
     }
     if(sad>0&&id%2)hand.lerp(v(.15*a,1.61,-.22),sad);
    }
    if(lift!==null)hand.set(.156*a,1.215+.718*lift,-.322);
    const reach=hand.clone().sub(shoulder);
    if(reach.length()>.602)hand.copy(shoulder).add(reach.setLength(.602));
    arms[i]({shoulder,hand,joy});
   }
  }
  // Reuse one jersey texture per avatar, even for long tournaments.
  let printed=k.name;
  function print(name){
   if(printed===name)return;
   printed=name;
   const old=front.material;
   front.material=uniform({...k,name});old.map.dispose();old.dispose();
  }
  return {root,update,print,get ready(){return !!atlas.image;},hide(){root.visible=sh.visible=false;}};
 }
 return figure;
}
