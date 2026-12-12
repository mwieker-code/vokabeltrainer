/* =========================================================================
   3D-DARSTELLUNG fuer "Shopping Trip" (three.js aus ../schule/vendor/).
   Baut aus der Logik-Welt (logik.js) den Supermarkt "Hilltop Market":
   Regale mit Waren, Obst- und Gemuesekisten, Kuehl- und Tiefkuehlregale,
   Kassen mit Kassiererin, Schaufenster zur Strasse. Alles Gleichfarbige
   wird zu wenigen grossen Meshes zusammengefasst (schnell auf Tafel und
   Handy). Die Spielsteuerung (spiel.js) ruft nur init() und frame() auf.
   Masse in Metern, x = Osten, z = Sueden, y = oben.
   ========================================================================= */
import * as THREE from '../schule/vendor/three.module.min.js';

// Casual People by vinish.dev, CC BY 4.0. See people/CREDITS.md.
// A missing pack (e.g. partial offline cache) leaves the local jointed actors intact.
const names=['denim-jacket','flannel','shorts','cardigan','tracksuit','summer-dress','oversized','polo'];
const models={};
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
// Facial landmarks in a common 220 mm coordinate system (crown to chin).
// Project onto the front only so the ears, neck and hair retain their own UVs.
const features={
 // iris, eyebrows, eye spacing, eye tilt, brow thickness, smile, jaw, lip
 'denim-jacket':['#946039','#392325',30,2,4,4,.86,'#ab494a'],
 flannel:['#749677','#753c24',31,0,6,3,1.26,'#ae6053'],
 shorts:['#6694b5','#78502b',30,-1,4,5,1.17,'#bb6a58'],
 cardigan:['#718177','#56483e',30,-1,5,4,1.28,'#a15e54'],
 tracksuit:['#75461e','#382322',31,3,4,3,.94,'#ae4947'],
 'summer-dress':['#693a21','#271718',29,1,5,5,1.08,'#913941'],
 oversized:['#628995','#784935',30,1,4,6,1,'#c25456'],
 polo:['#76462d','#201513',31,0,6,4,1.22,'#7a3d39']
};
// Split the face triangles before sculpting. Shared midpoints retain skin
// weights, and all other groups keep their original texture coordinates.
function refineHead(data,p,n,j,w,uv){
 const source=new Uint16Array(bytes(data.indices).buffer),indices=[];
 for(const group of data.groups){
  const [offset,length,label]=group;
  group[0]=indices.length;
  if(!label.startsWith('Face_')){
   indices.push(...source.subarray(offset,offset+length));continue;
  }
  const edges=new Map();
  function mid(a,b){
   const key=Math.min(a,b)*65536+Math.max(a,b);
   if(edges.has(key))return edges.get(key);
   const id=p.length/3;edges.set(key,id);
   for(const arr of [p,n,uv]){
    const size=arr===uv?2:3;
    for(let k=0;k<size;k++)arr.push((arr[a*size+k]+arr[b*size+k])*.5);
   }
   const weights=new Map();
   for(const i of [a,b])for(const k of [4*i,4*i+1])weights.set(j[k],(weights.get(j[k])||0)+w[k]);
   const [[first,x],[second,y]=[0,0]]=[...weights].sort((a,b)=>b[1]-a[1]);
   const fraction=Math.round(255*x/(x+y));
   j.push(first,second,0,0);w.push(fraction,255-fraction,0,0);
   return id;
  }
  for(let k=offset;k<offset+length;k+=3){
   const a=source[k],b=source[k+1],c=source[k+2],x=mid(a,b),y=mid(b,c),z=mid(c,a);
   indices.push(a,x,z,x,b,y,z,y,c,x,y,z);
  }
  group[1]=indices.length-group[0];
 }
 return indices;
}
function sculpt(name,geo,start,count){
 const {position:p,uv,normal}=geo.attributes,ids=geo.index.array.subarray(start,start+count);
 const vertices=new Set(ids);
 let low=Infinity,high=-Infinity;
 for(const i of vertices){low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));}
 const unit=(high-low)/220,jaw=features[name][6],gauss=t=>Math.exp(-t*t);
 // Relax the jaw and temples before defining individual landmarks.
 const neighbours=new Map();
 for(let i=0;i<ids.length;i+=3)for(let k=0;k<3;k++){
  const v=ids[i+k];if(!neighbours.has(v))neighbours.set(v,new Set());
  neighbours.get(v).add(ids[i+(k+1)%3]).add(ids[i+(k+2)%3]);
 }
 for(let pass=0;pass<4;pass++){
  const old=p.array.slice();
  for(const [v,links] of neighbours){
   const t=(high-p.getY(v))/unit;
   const mix=.47*THREE.MathUtils.smoothstep(t,110,170);
   if(mix===0)continue;
   for(let c=0;c<3;c++){
    let sum=0;for(const k of links)sum+=old[3*k+c];
    p.array[3*v+c]+=mix*(sum/links.size-old[3*v+c]);
   }
  }
 }
 const [bridge,cheek,chin,width]=[
  [4.1,6,14,.96],[6.5,4,18,1.02],[4.5,5,16,1.04],[7,3,18,.97],
  [4,6,14,.94],[3,6,15,1.03],[3,6,15,1.01],[5,4,18,1.06]
 ][names.indexOf(name)];
 for(const i of vertices){
  const y=(high-p.getY(i))/unit,z=p.getZ(i)/unit;
  let x=p.getX(i)/unit;
  const front=THREE.MathUtils.smoothstep(z,14,76);
  x*=1+(width-1)*gauss((y-138)/56)+(.11*jaw)*gauss((y-182)/26);
  const a=Math.abs(x),spot=(cx,cy,sx,sy)=>gauss((a-cx)/sx)*gauss((y-cy)/sy);
  const depth=chin*gauss((y-195)/32)+6*gauss((y-164)/17)
   +cheek*spot(40,132,18,16)-4*spot(31,108,22,14)+2.5*spot(30,93,22,8)
   +bridge*spot(0,129,9,19)+2.8*spot(0,136,9,6)+2.7*spot(10,140,5,5)
   -1.7*spot(0,150,4,7)+2.1*spot(8,160,14,4)+2.7*spot(0,169,17,5)
   -2*spot(23,161,5,6)-2.5*spot(0,181,20,6);
  p.setXYZ(i,x*unit,p.getY(i)+unit*(4+10*gauss((z-30)/29))*gauss((y-220)/20),unit*(z+front*depth));
  uv.setXY(i,z<16?(x<0?0:1):.5+x/220,y/220);
 }
 // Recompute only the sculpted normals, leaving the garment seams intact.
 const jawOffset=new Float32Array(p.count*3);
 for(const i of vertices){
  const y=uv.getY(i)*220;
  const weight=THREE.MathUtils.smoothstep(y,163,187)*THREE.MathUtils.smoothstep(p.getZ(i),.015,.082);
  jawOffset[3*i+1]=-.006*weight;jawOffset[3*i+2]=-.002*weight;
 }
 geo.morphTargetsRelative=true;
 geo.morphAttributes.position=[new THREE.BufferAttribute(jawOffset,3)];
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(const i of vertices)normal.setXYZ(i,0,0,0);
 for(let i=0;i<ids.length;i+=3){
  a.fromBufferAttribute(p,ids[i]);b.fromBufferAttribute(p,ids[i+1]);c.fromBufferAttribute(p,ids[i+2]);
  b.sub(a).cross(c.sub(a));
  for(let k=i;k<i+3;k++){const v=ids[k];normal.setXYZ(v,normal.getX(v)+b.x,normal.getY(v)+b.y,normal.getZ(v)+b.z);}
 }
 for(const i of vertices){a.fromBufferAttribute(normal,i).normalize();normal.setXYZ(i,a.x,a.y,a.z);}
}
function expression(name,skin,staff){
 const [iris,hair,spacing,tilt,brow,smile,,lip]=features[name];
 const masculine=['shorts','polo','flannel','cardigan'].includes(name);
 const mature=name==='cardigan',beard=name==='flannel'||name==='polo';
 const canvas=document.createElement('canvas');canvas.width=canvas.height=staff?640:448;
 const g=canvas.getContext('2d'),scale=canvas.width/220;
 const texture=new THREE.CanvasTexture(canvas);texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;
 texture.anisotropy=4;
 const material=new THREE.MeshPhongMaterial({map:texture,shininess:20,specular:0x1b1512,emissive:skin,emissiveIntensity:.065});
 const oval=(x,y,w,h,color,angle=0)=>{
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fill();
 };
 const shade=(x,y,w,h,color)=>{
  g.save();g.translate(x,y);g.scale(w,h);
  const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00');oval(0,0,1,1,grad);g.restore();
 };
 const line=(d,color,size)=>{g.strokeStyle=color;g.lineWidth=size;g.stroke(new Path2D(d));};
 const fill=(d,color)=>{g.fillStyle=color;g.fill(new Path2D(d));};
 g.setTransform(scale,0,0,scale,110*scale,0);g.lineCap='round';
 g.fillStyle=skin.getStyle();g.fillRect(-110,0,220,220);
 shade(0,110,80,96,'#ffe5bc36');shade(0,62,54,24,'#fff2ca2c');
 shade(0,178,24,7,'#6f302847');shade(0,193,23,10,'#fff4cf33');
 let seed=names.indexOf(name)+4;
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  shade(42,138,28,21,masculine?'#be533122':'#db45443e');shade(39,128,22,9,'#ffd7af56');
  shade(spacing,104,27,19,'#55212e61');shade(15,124,11,20,'#903d323b');
  shade(10,142,8,7,'#8a392c62');shade(14,138,5,5,'#ffecce54');
  oval(8,142,3.8,1.55,'#55231fb0',-.27);
  line('M 12 144 Q 18 143 14 137','#68292350',.9);
  if(mature){
   line('M 17 147 Q 28 154 30 170','#75362161',1.25);
   line('M 46 112 Q 52 114 57 112 M 47 115 L 56 119 M 16 117 Q 29 128 43 118','#70372256',1);
   line('M 2 69 Q 22 66 36 70 M 1 77 Q 23 73 32 77','#66302233',.9);
  }
  g.restore();
 }
 shade(0,143,12,5,'#6c2a257d');shade(-1,121,6,22,'#fff3d962');shade(-1,135,9,5,'#fff4d687');
 if(beard){
  shade(0,189,49,39,hair+'93');
  for(const s of [-1,1]){
   shade(s*33,170,22,32,hair+'63');
   shade(s*12,155,17,5,hair+'64');
  }
  for(let i=0;i<1750;i++){
   const x=rnd()*114-57,y=141+rnd()*65;
   if(y<173-.57*Math.abs(x)+Math.sin(i)*3||Math.abs(x)<28&&y<178){
    if(y<152||y>157||Math.abs(x)>19)continue;
   }
   oval(x,y,.38,.76,hair+'61',x/80);
  }
 }
 if(['oversized','flannel','denim-jacket'].includes(name))for(let i=0;i<85;i++){
  const x=rnd()*110-55;oval(x,129+rnd()*10+Math.sin(x)*4,.3+rnd()*.85,.6,'#80301d45');
 }
 // A baked skin layer under the animated lids and lips.
 for(let i=0;i<5900;i++){
  const x=rnd()*142-71,y=40+rnd()*164;
  oval(x,y,.18+rnd()*.28,.34,i%2?'#ffebc823':'#5825211c');
 }
 for(const sign of [-1,1]){
  g.save();g.scale(sign,1);
  shade(62,92,14,50,hair+'41');shade(45,76,23,10,hair+'20');
  shade(29,117,18,6,'#73342a40');shade(32,121,15,4,'#ffecdb36');
  shade(52,157,17,13,'#88332929');shade(24,163,6,8,'#5b222534');
  line('M14 145 Q23 151 25 159','#7032262e',1);
  if(beard){
   for(let i=0;i<1800;i++){
    const x=rnd()*62,y=rnd()*70+140;
    if(y<179-x*.60+rnd()*8-4&&!(x<20&&y>151&&y<157)||x<20&&y<179&&y>=157)continue;
    line('M'+x+' '+y+'l'+(-.7-rnd())+' '+(1+rnd()*3),hair+'4d',.5);
   }
  }
  g.restore();
 }
 const base=document.createElement('canvas');base.width=base.height=canvas.width;base.getContext('2d').drawImage(canvas,0,0);
 let last='';
 function animate(open,gaze,lift,talk,down){
  const key=[open,gaze,lift,talk,down].join(',');
  if(last===key)return;last=key;
  g.save();g.resetTransform();g.drawImage(base,0,0);g.restore();
  for(const s of [-1,1]){
   g.save();g.translate(spacing*s,109);g.scale(s,1);g.rotate(-tilt*.039);
   g.scale(name==='summer-dress'?.97:mature?.85:.91,masculine?.70:name==='tracksuit'?.77:.86);
   const rise=lift+(s===1?1:0);
   g.save();g.translate(0,-rise-(masculine?3:0));
   fill('M-19 -16 Q-19 '+(-16-brow)+' -13 '+(-17-brow)+' Q9 '+(-24-brow)+' 23 -15 Q10 -20 -6 -17 Q-16 -14 -19 -16',hair+'bf');
   for(let i=0;i<39;i++){
    const t=i/39,x=-19+t*39,y=-16-4.9*Math.sin(t*3.3)+Math.sin(i*19)*.83;
    line('M'+x+' '+y+'q2 '+(-brow*(1-t)*1.3)+' 5 '+(-4+6*t),hair+'a6',.72);
   }
   g.restore();
   const top=5-16*open,bottom=5+3*open;
   const lid='M-17 1 C-10 '+top+' 5 '+(top-1)+' 17 0';
   const eye=new Path2D(lid+' Q1 '+(bottom*1.55)+' -17 1Z');
   if(open>.12){
    g.save();g.clip(eye);g.fillStyle='#dbcfc4';g.fillRect(-19,-18,38,38);
    const x=-.7+s*gaze,y=-.45+(down||0);
    shade(0,2,14,6,'#fffcf4cd');
    oval(x,y,7.35,7.75,'#261c1c');oval(x,y,6.6,7,iris);
    for(let i=0;i<41;i++){
     const a=i*2.4,r=4+Math.sin(7*i)*.8;
     line('M'+(x+r*Math.cos(a))+' '+(y+r*Math.sin(a))+'l'+(2.4*Math.cos(a))+' '+(2.4*Math.sin(a)),i%2?'#fff9b854':'#24150f65',.56);
    }
    shade(x,y+4,6,4,'#ffe5a355');oval(x,y,3.55,3.94,'#171520');
    shade(0,-7,23,10,'#351627bb');
    oval(x-s*2.8,y-2.6,1.35,1.48,'#fffaf5');oval(x+s*3,y+1.5,.65,.65,'#ffffffaa');
    g.restore();
    line('M-16 1 Q1 '+(bottom*1.55)+' 17 0','#703a35ac',1.2);
   }
   line('M-15 -4 Q1 '+(top-10)+' 16 -4','#68271f63',1.25);
   line(lid,'#331c1d',beard||mature?1.38:1.88);
   if(open>.45)for(let i=0;i<8;i++){
    const x=6+i*1.35,y=top*.72*(1-x*x/289);
    line('M'+x+' '+y+'q1 0 2 -2','#2a17199a',.62);
   }
   if(!beard&&!mature)fill('M9 -5 Q16 0 21 -4 L16 1Z','#381d19');
   g.restore();
  }
  const up=smile*.78+lift,drop=talk*9;
  g.save();g.translate(0,masculine?165:163);
  g.scale(name==='oversized'?.88:name==='polo'?1.09:1,masculine?(beard?.62:.69):name==='tracksuit'?.76:.85);
  const ends='M-25 '+(-up)+' ',curve=ends+'Q0 '+(up+3)+' 25 '+(-up);
  fill(ends+'C-13 -4 -9 -8 0 -5 C9 -8 13 -4 25 '+(-up)+' Q0 '+(up+23+drop)+' -25 '+(-up),lip+'d4');
  fill(curve+' Q0 '+(up+7+drop*2)+' -25 '+(-up),'#512125');
  if(talk||staff){
   g.save();g.clip(new Path2D(curve+' Q0 '+(up+7+drop*2)+' -25 '+(-up)));
   oval(0,-2,19,6,'#fff4dd');g.restore();
  }
  line(curve,'#612329',.97);
  shade(0,7+drop*.52,12,2,'#ffd7c590');
  for(const s of [-1,1])shade(s*24,-up,4,4,'#732b287c');
  g.restore();texture.needsUpdate=true;
 }
 animate(1,0,0,0);
 return {material,animate};
}

// Fabric detail is evaluated in bind space. Embroidery, seams and the weave
// stay attached to the same part of a sleeve as the elbow bends.
const garment=/^(Jacket|Sweater|Track|Flannel|Cardigan|Polo|Shirt|Tee|Jeans|Chino|Denim|Dress|Leggings|Cargo)/;
function tailor(m){
 const label=m.name,shirt=/^(Flannel|Polo|Shirt)/.test(label),jacket=/^(Jacket|Cardigan)/.test(label);
 const sport=label==='Track_Purple',pants=/^(Jeans|Denim|Leggings|Chino|Cargo)/.test(label);
 const weave=/^(Sweater|Cardigan)/.test(label),zip=label==='Jacket_Denim'||sport;
 const c=document.createElement('canvas');c.width=512;c.height=768;
 const g=c.getContext('2d');g.translate(256,0);
 const path=(p,col,size,dash=[])=>{g.setLineDash(dash);g.lineWidth=size;g.strokeStyle=col;g.stroke(new Path2D(p));};
 const fill=(p,col)=>{g.fillStyle=col;g.fill(new Path2D(p));};
 const dot=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
 const button=(x,y)=>{
  dot(x+1.5,y+2,7,'#100e0cb0');dot(x,y,6,zip?'#c19862':'#e0d4b8');dot(x,y,4,'#896849');
  dot(x-1.6,y,1,'#291e16');dot(x+1.6,y,1,'#291e16');
 };
 const seam=p=>{path(p,'#080e2094',4);path(p,'#f6dcb794',1.45,[4,3]);};
 if(shirt||sport){
  const end=label.startsWith('Polo')?153:665;
  fill('M-13 12H12V'+end+'H-13Z','#140e132b');
  seam('M-12 12V'+end+'M12 12V'+end);
  if(sport)path('M0 16V640','#dbe4e7c9',4,[3,1]);
  else for(let y=59;y<end;y+=89)button(0,y);
 }
 for(const sign of [-1,1]){
  g.save();g.scale(sign,1);
  if(weave||label==='Tee_Green')path('M0 33Q59 33 82 0','#20151a89',11);
  if(jacket){
   seam('M59 18Q51 206 57 390L56 612');
   seam('M73 80Q68 234 72 500');
   if(zip)for(let y=130;y<490;y+=91)button(65,y);
  }
  if(shirt||jacket){
   const lapel=jacket?'M61 3L119 22L135 96L61 62Z':'M64 0L106 19L68 93L13 47Z';
   fill(lapel,'#0f142957');path(lapel,'#08080993',4);path(lapel,'#ffe6c484',1.6,[3,2]);
  }
  if(label==='Flannel_Red'||label==='Jacket_Denim'||(sign===1&&label==='Polo_Green')){
   g.translate(jacket?79:42,123);
   const p='M0 0H93L89 93L46 110L3 93Z';
   fill(p,'#080e2329');seam(p);
   fill('M0 0H93L93 23L46 36L0 23Z','#15182c45');
   seam('M0 23L46 36L93 23');button(46,22);
  }
  if(pants)seam('M74 0Q96 113 188 144');
  g.restore();
 }
 if(pants)seam('M0 0V162Q38 160 31 90');
 if(label==='Tee_Green'){
  fill('M-65 157L-20 101L10 132L31 110L72 157Z','#f3e7c6de');
  dot(42,94,12,'#ffc056');
  path('M-62 165H70M-49 172H57','#fff1d2b0',3);
 }
 const detail=new THREE.CanvasTexture(c);detail.flipY=false;detail.colorSpace=THREE.SRGBColorSpace;detail.anisotropy=4;
 const top=m.userData.top;
 m.shininess=weave?5:12;m.specular.setHex(weave?0x080808:0x101214);
 m.userData.detail=detail;
 m.customProgramCacheKey=()=>label+'-'+top;
 m.onBeforeCompile=shader=>{
  shader.uniforms.tailoring={value:detail};
  shader.vertexShader='varying vec3 cut;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n cut=position;');
  shader.fragmentShader='varying vec3 cut;uniform sampler2D tailoring;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float drop=${top}-cut.y;
   float x=abs(cut.x);
   float thread=(cut.x+cut.z*.47+cut.y*${weave?'.05':'.75'})*${weave?'1430.':'2450.'};
   float relief=sin(thread)*max(0.,1.-fwidth(thread)*.26);
   float folds=sin(drop*107.+x*37.+2.8*sin(29.*x+drop*15.));
   float crease=${pants?'exp(-22.*abs(drop-.51))':'exp(-19.*abs(drop-.35))'};
   float gather=exp(-19.*abs(x-.18));
   diffuseColor.rgb*=1.06+.12*relief+(.15*folds-.21*pow(max(folds,0.),6.))*(crease+gather)-.22*gather;
   vec2 st=vec2(.5+cut.x*2.,drop*1.333);
   vec4 printInk=texture2D(tailoring,st);
   float front=smoothstep(.018,.064,cut.z)*(1.-smoothstep(.172,.201,x));
   diffuseColor.rgb=mix(diffuseColor.rgb,printInk.rgb,printInk.a*front*step(st.y,1.));
  `);
 };
}
function drape(geo,start,count,mat){
 const p=geo.attributes.position,normal=geo.attributes.normal;
 const ids=new Set(geo.index.array.subarray(start,start+count));
 let top=0;
 for(const i of ids)top=Math.max(top,p.getY(i));
 mat.userData.top=top.toFixed(5);
 const pants=/^(Jeans|Chino|Denim|Leggings|Cargo)/.test(mat.name);
 for(const i of ids){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=top-y;
  const sleeve=THREE.MathUtils.smoothstep(Math.abs(x),.18,.32);
  const a=Math.exp(-((Math.abs(d-(pants?.51:.35))/.117)**2));
  const phase=d*94+x*24+1.45*Math.sin(x*22+d*13+z*9);
  const amount=a*(.0038+sleeve*.003);
  const fold=amount*Math.sin(phase);
  const collar=/^(Polo|Flannel|Track|Jacket|Tee|Shirt|Cardigan)/.test(mat.name)?
   (/^(Flannel|Polo)/.test(mat.name)?.035:.012)*Math.exp(-d*21)*(1-THREE.MathUtils.smoothstep(Math.abs(x),.052,.155)):0;
  p.setXYZ(i,x+normal.getX(i)*fold,y+normal.getY(i)*fold+collar,z+normal.getZ(i)*fold);
  const n=new THREE.Vector3().fromBufferAttribute(normal,i);
  n.y+=amount*49*Math.cos(phase);n.normalize();normal.setXYZ(i,n.x,n.y,n.z);
 }
}
async function loadActor(name){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 let response;
 try{response=await fetch('./people/'+name+'.bin?v=20261212-people',{signal:controller.signal});}
 finally{clearTimeout(timer);}
 if(!response.ok)throw Error(name);
 const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
 const maps={};
 await Promise.all(Object.entries(data.maps).map(async ([id,url])=>{
  if(data.groups.some(g=>g[4]===+id&&g[2].startsWith('Face_')))return;
  const img=new Image();img.src=url;await img.decode();
  const map=new THREE.Texture(img);map.flipY=false;map.anisotropy=4;
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;maps[id]=map;
 }));
 const v=new DataView(bytes(data.vertices).buffer),geo=new THREE.BufferGeometry();
 const p=[],n=[],j=[],w=[],uv=[];
 for(let i=0;i<v.byteLength;i+=16){
  for(let k=0;k<3;k++){p.push(v.getInt16(i+k*2,true)/10000);n.push(v.getInt8(i+6+k)/127);}
  j.push(v.getUint8(i+9),v.getUint8(i+10),0,0);
  const a=v.getUint8(i+11);w.push(a,255-a,0,0);
  uv.push(v.getInt16(i+12,true)/1024,v.getInt16(i+14,true)/1024);
 }
 const indices=refineHead(data,p,n,j,w,uv);
 geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(j,4));
 geo.setAttribute('skinWeight',new THREE.Uint8BufferAttribute(w,4,true));
 geo.setIndex(indices);
 const materials=data.groups.map(([start,count,label,color,id],i)=>{
  geo.addGroup(start,count,i);
  if(label.startsWith('Face_'))sculpt(name,geo,start,count);
  if(label.startsWith('Skin_')){
   const pos=geo.attributes.position;
   const neck=data.joints.slice(0,5).reduce((y,v)=>y+v[1],0);
   for(const j of new Set(geo.index.array.subarray(start,start+count))){
    const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
    if(y>neck-.19&&y<neck-.055&&Math.abs(x)<.17){
     pos.setY(j,y-.041*THREE.MathUtils.smoothstep(Math.abs(x),.055,.122));
    }
    if(Math.abs(x)<.068&&y>neck-.135&&y<neck+.02){
     const taper=1-.14*THREE.MathUtils.smoothstep(y,neck-.135,neck-.06);
     pos.setXYZ(j,x*taper,pos.getY(j),z*taper);
    }
   }
  }
  if(label.startsWith('Skin')&&name==='flannel'){
   // Curl the fingers around the trolley handle in the wrist bind frame.
   const pos=geo.attributes.position;
   for(const i of new Set(geo.index.array.subarray(start,start+count))){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),s=Math.sign(x);
    const t=(Math.abs(x)-.5528)*.643-(y-1.001)*.766;
    if(t<.025||Math.abs(x)<.51)continue;
    const angle=Math.min(3,(t-.025)*20);
    const shortening=t-.025-Math.sin(angle)*.05;
    pos.setXYZ(i,x-s*shortening*.643,y+shortening*.766,z-(1-Math.cos(angle))*.05);
   }
  }
  if(label==='Cap_Blue'){
   const pos=geo.attributes.position;
   for(const j of new Set(geo.index.array.subarray(start,start+count))){
    const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
    pos.setXYZ(j,x*1.03,y+.016+.019*THREE.MathUtils.smoothstep(y,1.67,1.76)
     +.012*THREE.MathUtils.smoothstep(z,.112,.15),z*1.045);
   }
  }
  const material=new THREE.MeshPhongMaterial({name:label,color:new THREE.Color().fromArray(color),map:maps[id]||null,
   shininess:/Steel|Leather/.test(label)?45:8,specular:0x101010,side:THREE.DoubleSide});
  if(garment.test(label))drape(geo,start,count,material);
  return material;
 });
 models[name]={geo,materials,joints:data.joints};
}
const packs=Promise.allSettled(names.map(loadActor));
// Sweep tapered locks over the forehead in head-local space. One mesh
// per style keeps the streaks attached through head turns and nods.
function fringe(name,head){
 if(name==='shorts')return;
 const [height,depth,part,tone]={
  'denim-jacket':[130,109,-17,'#512e21'],flannel:[149,116,32,'#74361f'],
  cardigan:[122,120,-32,'#79716b'],polo:[146,114,19,'#21191a'],
  tracksuit:[132,110,4,'#321e1b'],'summer-dress':[127,108,15,'#20151a'],
  oversized:[125,106,-14,'#927043']
 }[name];
 const positions=[],colors=[],indices=[];
 const seed=names.indexOf(name)*5.17;
 const crop=['flannel','polo','cardigan'].includes(name);
 const tied=['tracksuit','oversized'].includes(name);
 for(const side of [-1,1])for(let i=0;i<26;i++){
  const t=(i+.28*Math.sin(i*26.7))/25,base=positions.length/3,noise=Math.sin(i*37.1+seed);
  const x0=part+(side*72-part)*t;
  const r=tied?1.7:crop?4.7:3.8;
  const root=height-24*(x0/70)**2;
  const colour=new THREE.Color(tone).multiplyScalar(1+.14*noise);
  for(let j=0;j<=11;j++){
   const v=j/11,e=Math.sin(Math.PI*v);
   const x=x0*(1-.46*v*v)+side*r*.83*e+3.1*e*Math.sin(5*t+seed);
   const y=root-(.91+.43*noise)*r+(crop?53:46)*v+10*t*v+e*(1+noise)+3*Math.sin(7*t+seed);
   const z=depth*Math.sqrt(Math.max(.02,1-(x/84)**2))-(crop?.37:.43)*(y-height)-37*v**3+1+e*(3+noise*1.6);
   const width=(.66+.48*e)*(tied?2.65:3.6);
   for(let h=-1;h<=1;h++){
    positions.push((x+h*width)*.001,y*.001,(z-Math.abs(h)*width*.47-h*width*x/78)*.001);
    const k=(h===0?1.09:.93)*(.73+.34*e);
    colors.push(colour.r*k,colour.g*k,colour.b*k);
   }
   if(j)for(let h=0;h<2;h++){
    const a=base+(j-1)*3+h;indices.push(a,a+1,a+3,a+1,a+4,a+3);
   }
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 head.add(new THREE.Mesh(g,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:18,specular:0x15120f})));
}
function actor(name,group,staff){
 const model=models[name];if(!model)return;
 const {geo,materials,joints}=model;
 const face=expression(name,materials.find(m=>m.name.startsWith('Skin_')).color,!!staff);
 const mesh=new THREE.SkinnedMesh(geo,materials.map(m=>{
  if(m.name.startsWith('Face_'))return face.material;
  const cloth=m.clone();
  if(staff&&/^(Sweater|Polo|Track_Purple)/.test(m.name))cloth.color.set('#178365');
  if(garment.test(m.name))tailor(cloth);
  return cloth;
 }));
 const bones=joints.map(pos=>{const b=new THREE.Bone();b.position.fromArray(pos);return b;});
 [-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15].forEach((parent,i)=>(parent<0?mesh:bones[parent]).add(bones[i]));
 mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.frustumCulled=false;
 bones[4].position.y-=.024;
 bones[4].scale.setScalar(name==='shorts'||name==='oversized'?1.085:1.04);
 if(staff){
  const patch=leinwand(256,128,g=>{
   g.fillStyle='#ffcb45';g.fillRect(0,0,256,128);
   g.fillStyle='#153729';g.textAlign='center';g.font='bold 33px sans-serif';g.fillText('HILLTOP',128,44);
   g.fillRect(14,55,228,3);g.font='bold 45px sans-serif';g.fillText('STAFF',128,108);
  });
  const badge=new THREE.Mesh(V.box,new THREE.MeshPhongMaterial({map:patch}));
  badge.scale.set(.09,.044,.014);badge.position.set(.085,.116,.143);bones[2].add(badge);
 }
 fringe(name,bones[4]);
 bones[4].animate=(open,gaze,lift,talk,down)=>{
  mesh.morphTargetInfluences[0]=talk;
  face.animate(open,gaze,lift,talk,down);
 };
 group.add(mesh);
 return bones;
}
// CMU 07_01, sagittal angles and pelvis roll at 24 Hz, blended with foot placement.
const cycle=[[30.3, -0.0, -5.0, 4.0], [28.5, 9.8, 6.8, 2.3], [15.4, 37.1, 11.0, -0.8], [4.1, 55.2, 6.2, -3.9], [-5.5, 64.5, -2.4, -3.0], [-14.1, 67.7, -7.3, -3.3], [-22.4, 66.9, -9.1, -3.4], [-27.8, 60.1, -12.3, -3.9], [-31.6, 48.0, -13.4, -5.4], [-31.7, 31.1, -12.2, -5.8], [-31.6, 17.9, -11.8, -6.7], [-33.4, 16.4, -14.6, -7.6], [-32.6, 20.1, -10.0, -7.6], [-33.5, 26.4, 0.8, -6.2], [-33.4, 32.2, 0.4, -3.7], [-28.2, 30.7, -2.7, 0.8], [-22.1, 26.5, -5.0, 3.1], [-16.1, 22.7, -6.9, 1.2], [-9.6, 17.6, -8.3, 1.5], [-5.6, 17.3, -11.3, 0.5], [-2.2, 17.9, -14.3, 1.1], [2.8, 15.3, -15.9, 2.1], [10.1, 8.0, -14.6, 3.1], [18.6, -0.0, -12.6, 4.1], [22.9, 0.0, -12.2, 4.6], [27.3, 0.0, -8.8, 4.4]];
const axis=new THREE.Vector3(0,0,1),rest=[1,-1].map(s=>new THREE.Quaternion().setFromAxisAngle(axis,s*Math.PI*2/9));
function pose(m){
 const u=m.userData,b=u.bones;if(!b)return;
 const a=u.amt,q=u.q||0,t=u.time+u.versatz;
 const breath=Math.sin(1.63*t),still=1-a;
 const blink=(u.time+u.versatz*.27)%(3.15+u.versatz*.073);
 const open=Math.round(6*THREE.MathUtils.smoothstep(Math.abs(blink-.074),.008,blink<.074?.074:.126))/6;
 const glance=Math.sin(2.1*t)*Math.sin(.83*t);
 const gaze=Math.round(u.portrait?.85*glance:3.1*u.kopfYaw+1.35*glance);
 const lift=u.portrait?1+Math.round(u.talk*2):Math.round(1.7*Math.abs(u.kopfYaw));
 b[4].animate(open,gaze,lift,u.talk||0,Math.round(5*u.kopf.rotation.x));
 // Counter-rotate chest and pelvis. Keep the steering shoulder line steady.
 const turn=u.wagen?0:a*Math.sin(q)*.071;
 const sway=still*Math.sin(.82*t)*.018;
 b[1].rotation.set(.008*breath,turn*.62,-sway);
 b[2].rotation.set((u.wagen?.083:.028*a)+.007*breath+(u.reach||0)*.087,-turn*1.52,sway*.6);
 b[3].rotation.set(-b[2].rotation.x*.48,u.kopf.rotation.y*.26,-.006*breath);
 b[4].rotation.copy(u.kopf.rotation);b[4].rotation.y*=.74;
 const legLength=-b[12].position.y-b[13].position.y;
 const stride=1.44*legLength;
 const steps=[];
 let dip=.004;
 for(let i=0;i<2;i++){
  // The foot travels back at walking speed through stance. During
  // recovery it swings forward with continuous heel and toe velocity.
  const phase=((q/(2*Math.PI)+.5*i+.25)%1+1)%1;
  const swing=Math.max(0,(phase-.56)/.44);
  const arc=Math.sin(swing*Math.PI);
  const travel=.28-phase+swing*swing*(3-2*swing);
  const z=travel*stride*a;
  const roll=(.42*Math.sin(Math.PI*THREE.MathUtils.clamp((phase-.39)/.35,0,1))
   -.16*Math.cos(phase*Math.PI*2)**12)*a;
  const raise=legLength*(.099*arc**2*a+.145*Math.max(0,roll)+.052*Math.max(0,-roll));
  dip=Math.max(dip,legLength-Math.sqrt(Math.max(0,(legLength-.003)**2-z*z))-raise);
  steps.push({z,raise,roll,phase});
 }
 // Smooth vertical travel between heel strikes.
 u.k.position.y=(-dip+.002*breath*still)*u.scale;
 u.k.position.x=(.021*Math.cos(q)*a+.017*Math.sin(t*.82)*still)*u.scale;
 for(let i=0;i<2;i++){
  const arm=i?5:8,leg=i?11:14;
  const {z,raise,roll,phase}=steps[i];
  const upper=-b[leg+1].position.y,lower=-b[leg+2].position.y;
  const down=upper+lower-dip-raise;
  const knee=Math.acos(THREE.MathUtils.clamp((down*down+z*z-upper*upper-lower*lower)/(2*upper*lower),-1,1));
  const hip=-Math.atan2(z,down)-Math.atan2(lower*Math.sin(knee),upper+lower*Math.cos(knee));
  const samplePhase=(phase+.5)%1*cycle.length,k=Math.floor(samplePhase);
  const sample=j=>THREE.MathUtils.lerp(cycle[k][j],cycle[(k+1)%cycle.length][j],samplePhase-k)*Math.PI/180*a;
  b[leg].rotation.set(hip,0,-u.k.position.x/(legLength*u.scale));
  b[leg+1].rotation.x=knee;
  b[leg+2].rotation.x=roll-hip-knee+sample(2)*.12;
  if(!i)b[1].rotation.z+=.34*sample(3);
  u.schatten[i].position.z=(z+.037)*u.scale;
  u.schatten[i].position.x=(i?1:-1)*.09*u.scale;
  u.schatten[i].scale.x=(.32-raise)*u.scale;
  b[arm].quaternion.copy(u.arme[i].quaternion).multiply(rest[i]);
  b[arm+1].quaternion.copy(rest[1-i]).multiply(u.ellbogen[i].quaternion).multiply(rest[i]);
  b[arm+2].quaternion.copy(u.haende[i].quaternion);
  if(u.wagen){
   // Solve both arms after the hip has settled, targeting the handle.
   const sh=b[arm].getWorldPosition(new THREE.Vector3());
   m.worldToLocal(sh);
   const h=(sh.y-1.055)/u.scale,f=(.371-sh.z)/u.scale;
   const l1=b[arm+1].position.length(),l2=b[arm+2].position.length();
   const elbow=Math.acos(THREE.MathUtils.clamp((h*h+f*f-l1*l1-l2*l2)/(2*l1*l2),-1,1));
   const shoulder=-Math.atan2(f,h)+Math.atan2(l2*Math.sin(elbow),l1+l2*Math.cos(elbow))-b[2].rotation.x;
   b[arm].rotation.set(shoulder,0,-(i?1:-1)*.698);
   b[arm+1].quaternion.copy(rest[1-i]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-elbow)).multiply(rest[i]);
   b[arm+2].rotation.set(.12,0,0);
  }
 }
}

const DECKE=3.6, AUGE=1.45;
const EMOJI='"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const SCHRIFT='"Bricolage Grotesque", Inter, system-ui, sans-serif';
const TEXT='Inter, system-ui, sans-serif';

/* ---------- Vorlagen (ohne Index, Mitte im Ursprung) ---------- */
const V={
 box:new THREE.BoxGeometry(1,1,1).toNonIndexed(),
 zyl:new THREE.CylinderGeometry(1,1,1,12,1).toNonIndexed(),
 zyl6:new THREE.CylinderGeometry(1,1,1,6,1).toNonIndexed(),
 kegel:new THREE.CylinderGeometry(0.35,1,1,10,1).toNonIndexed(),
 becher:new THREE.CylinderGeometry(1,0.8,1,10,1).toNonIndexed(),
 spitz:new THREE.ConeGeometry(1,1,7).toNonIndexed(),
 kugel:new THREE.IcosahedronGeometry(1,1).toNonIndexed(),
 kugel0:new THREE.IcosahedronGeometry(1,0).toNonIndexed(),
 ring:new THREE.TorusGeometry(1,0.42,6,12).toNonIndexed(),
 bogen:new THREE.TorusGeometry(1,0.3,5,8,Math.PI).toNonIndexed(),
 ebene:new THREE.PlaneGeometry(1,1).toNonIndexed(),
 flasche:new THREE.LatheGeometry([[0,0],[0.92,0],[1,0.04],[1,0.6],[0.93,0.7],[0.5,0.84],[0.4,0.88],[0.4,1],[0,1]].map(([x,y])=>new THREE.Vector2(x,y)),12).toNonIndexed(),
 milch:new THREE.LatheGeometry([[0,0],[0.9,0],[1,0.05],[1,0.55],[0.86,0.7],[0.45,0.84],[0.45,0.96],[0,0.96]].map(([x,y])=>new THREE.Vector2(x,y)),12).toNonIndexed(),
 keil:new THREE.CylinderGeometry(1,1,1,3,1).toNonIndexed(),
 banane:bananenFinger(),
 etikettRund:new THREE.CylinderGeometry(1,1,1,14,1,true,-Math.PI/2,Math.PI).toNonIndexed(),
 topf:new THREE.CylinderGeometry(1,0.76,1,24,1,true).toNonIndexed(),
 boden:new THREE.CircleGeometry(1,24).toNonIndexed(),
 rand:new THREE.TorusGeometry(1,0.07,6,32).toNonIndexed(),
 blatt:new THREE.SphereGeometry(1,14,10).toNonIndexed()
};
{
  // Scored, oven-sprung loaf with a flatter base and three diagonal cuts.
 const loaf=new THREE.SphereGeometry(1,28,16);
 {
  const pos=loaf.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const grain=Math.sin(x*27+z*13)*.018;
   const cut=Math.max(0,1-Math.abs(x+.22*z-Math.round((x+.22*z)*2)*.5)*9)*Math.max(0,y);
   const soft=n=>Math.sign(n)*Math.pow(Math.abs(n),.78);
   pos.setXYZ(i,soft(x),Math.max(-.71,soft(y)+grain-.18*cut),soft(z));
   const c=new THREE.Color('#a9531e').lerp(new THREE.Color('#ffbb55'),.63+.29*y+grain*4);
   c.lerp(new THREE.Color('#fff1bd'),cut);colors.push(c.r,c.g,c.b);
  }
  loaf.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));loaf.computeVertexNormals();
  V.loaf=loaf.toNonIndexed();
  const berry=new THREE.SphereGeometry(1,10,7),bp=berry.attributes.position;
  for(let i=0;i<bp.count;i++){
   const y=bp.getY(i),r=.95+.37*y;
   bp.setXYZ(i,bp.getX(i)*r,y-.22*Math.max(0,y)**6,bp.getZ(i)*r);
  }
  berry.computeVertexNormals();V.berry=berry.toNonIndexed();berry.dispose();
  V.orange=new THREE.SphereGeometry(1,12,8).toNonIndexed();
  V.jar=new THREE.LatheGeometry([[0,0],[.88,0],[.98,.034],[1,.09],[1,.75],[.98,.83],[.9,.88],[.8,.92],[.8,1],[0,1]].map(([x,y])=>new THREE.Vector2(x,y)),18).toNonIndexed();
  loaf.dispose();
 }
 // Rounded shoulders, crimped base and raised grip bands on the PET bottle.
 V.bottle=new THREE.LatheGeometry([[0,0],[.68,.016],[.83,0],[.94,.008],[1,.042],[1,.082],
  [.964,.096],[1,.109],[1,.15],[.965,.167],[1,.181],[1,.60],[.96,.622],[1,.638],
  [.99,.67],[.91,.713],[.68,.775],[.46,.82],[.39,.86],[.39,.9],[.46,.91],[.39,.922],
  [.39,1],[0,1]].map(([x,y])=>new THREE.Vector2(x,y)),18).toNonIndexed();
 const apple=new THREE.SphereGeometry(1,14,9),p=apple.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const r=1+.12*y+.045*Math.cos(5*Math.atan2(x,z));
  p.setXYZ(i,x*r,y-.23*Math.pow(y,13),z*r);
 }
 apple.computeVertexNormals();V.apple=apple.toNonIndexed();
}
// Verschweisste, an den Naehten flache Folienbeutel.
{
 const geo=new THREE.BoxGeometry(2,2,2,8,8,1),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  p.setXYZ(i,x*(.9+.08*y*y),y,z*(.19+.81*(1-y*y)*(1-x*x)+.06*Math.sin(x*11+y*3)*Math.abs(y)));
 }
 geo.computeVertexNormals();V.beutel=geo.toNonIndexed();
 const foil=new THREE.PlaneGeometry(2,2,8,8),v=foil.attributes.position;
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),y=v.getY(i);
  v.setXYZ(i,x*(.9+.08*y*y),y,.202+.81*(1-y*y)*(1-x*x)+.06*Math.sin(x*11+y*3)*Math.abs(y));
 }
 foil.computeVertexNormals();V.folie=foil.toNonIndexed();
}
/* Eine Banane: kantiger (fuenfeckiger) Querschnitt, der Bogen nach oben,
   duenner Stielansatz, dicker Bauch, braune Spitze. Farben je Ecke. */
function bananenFinger(){
 const N=14,K=8,R=0.13,A=1.15,uv=[],pos=[],col=[],idx=[],c=new THREE.Color();
 for(let i=0;i<=N;i++){
  const t=i/N,a=A*t,px=R*Math.sin(a),py=R*(1-Math.cos(a)),tx=Math.cos(a),ty=Math.sin(a);
  let r=t<0.1?0.0055:0.0035+0.0155*Math.pow(Math.sin(Math.PI*Math.min(1,(t-0.1)/0.92)),0.55);
  if(i===N)r=0.0025;
  c.set(t<0.1?'#7F8F3A':t<0.2?'#C9C24A':t>0.95?'#3B2A1A':'#F2D23C');
  for(let k=0;k<K;k++){
   const w=k/K*Math.PI*2,cw=Math.cos(w),sw=Math.sin(w);
   uv.push(t,.5+sw*.46);pos.push(px+(-ty)*cw*r,py+tx*cw*r,sw*r*0.92);
   const kante=(k%2)?0.92:1;col.push(c.r*kante,c.g*kante,c.b*kante);
  }
 }
 for(let i=0;i<N;i++)for(let k=0;k<K;k++){const a=i*K+k,b=i*K+(k+1)%K,d=(i+1)*K+k,e=(i+1)*K+(k+1)%K;idx.push(a,b,d,b,e,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g.toNonIndexed();
}
const _q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_n=new THREE.Vector3(),_c=new THREE.Color(),_nm=new THREE.Matrix3();
function mat(x,y,z,sx,sy,sz,rx,ry,rz){_e.set(rx||0,ry||0,rz||0);_q.setFromEuler(_e);return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),_q.clone(),new THREE.Vector3(sx,sy,sz));}

/* ---------- Sammler: viele Teile, ein Mesh ---------- */
class Sammler{
 constructor(){this.p=[];this.n=[];this.c=[];this.u=[];}
 add(geo,m,farbe,rect){
  const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv,C=farbe?null:geo.attributes.color;
  _nm.getNormalMatrix(m);_c.set(farbe||'#FFFFFF');
  for(let i=0;i<P.count;i++){
   _v.fromBufferAttribute(P,i).applyMatrix4(m);this.p.push(_v.x,_v.y,_v.z);
   _n.fromBufferAttribute(N,i).applyMatrix3(_nm).normalize();this.n.push(_n.x,_n.y,_n.z);
   if(C)this.c.push(C.getX(i),C.getY(i),C.getZ(i));else this.c.push(_c.r,_c.g,_c.b);
   if(rect==='welt')this.u.push(_v.x+_v.z,_v.y);
   else if(rect&&U)this.u.push(rect[0]+U.getX(i)*(rect[2]-rect[0]),rect[1]+U.getY(i)*(rect[3]-rect[1]));else if(U)this.u.push(U.getX(i),U.getY(i));else this.u.push(0,0);
  }
 }
 quad(a,b,c,d,farbe){
  const n=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a))
   .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a))).normalize();
  _c.set(farbe);
  for(const v of [a,b,c,a,c,d]){
   this.p.push(...v);this.n.push(n.x,n.y,n.z);this.c.push(_c.r,_c.g,_c.b);this.u.push(0,0);
  }
 }
 /* Quader in Weltkoordinaten (x1..x2 usw.) */
 quader(x1,y1,z1,x2,y2,z2,farbe){this.add(V.box,mat((x1+x2)/2,(y1+y2)/2,(z1+z2)/2,Math.abs(x2-x1),Math.abs(y2-y1),Math.abs(z2-z1)),farbe);}
 mesh(material){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));
  g.computeBoundingSphere();
  this.position=g.attributes.position;return new THREE.Mesh(g,material);
 }
}

/* ---------- Atlas: viele kleine Bilder auf einer Leinwand ---------- */
class Atlas{
 constructor(w,h){this.c=document.createElement('canvas');this.c.width=w;this.c.height=h;this.g=this.c.getContext('2d');this.x=0;this.y=0;this.zeile=0;this.auftraege=[];
  this.tex=new THREE.CanvasTexture(this.c);this.tex.colorSpace=THREE.SRGBColorSpace;this.tex.anisotropy=8;}
 add(w,h,mal){
  if(this.x+w>this.c.width){this.x=0;this.y+=this.zeile+2;this.zeile=0;}
  if(this.y+h>this.c.height)console.warn('Atlas voll');
  const x=this.x,y=this.y;this.x+=w+2;this.zeile=Math.max(this.zeile,h);
  this.auftraege.push({x,y,w,h,mal});
  const W=this.c.width,H=this.c.height;
  return [(x+0.5)/W,1-(y+h-0.5)/H,(x+w-0.5)/W,1-(y+0.5)/H];
 }
 malen(){const g=this.g;g.clearRect(0,0,this.c.width,this.c.height);
  for(const a of this.auftraege){g.save();g.beginPath();g.rect(a.x,a.y,a.w,a.h);g.clip();g.translate(a.x,a.y);a.mal(g,a.w,a.h);g.restore();}
  this.tex.needsUpdate=true;}
}
function rund(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function passend(g,text,max,gewicht,groesse,schrift){let s=groesse;g.font=gewicht+' '+s+'px '+schrift;while(g.measureText(text).width>max&&s>10){s-=2;g.font=gewicht+' '+s+'px '+schrift;}return s;}
const mischen=(a,b,t)=>{const x=new THREE.Color(a),y=new THREE.Color(b);x.lerp(y,t);return '#'+x.getHexString();};
const hell=hex=>{_c.set(hex);return 0.2126*_c.r+0.7152*_c.g+0.0722*_c.b>0.45;};

/* ---------- Texturen ---------- */
function leinwand(w,h,mal,rep){
 const c=document.createElement('canvas');c.width=w;c.height=h;mal(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);t.anisotropy=8;return t;
}
const zufall=(n=>()=>{n=(n*16807)%2147483647;return n/2147483647;})(11);

export function init(canvas,welt,opts={}){
 const L=window.ShopLogik,DAT=welt.daten,FARBE=L.ORTFARBE;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:!opts.mobil,powerPreference:'high-performance'});
 const schoen=opts.schoen!==false;
 const studio=schoen&&opts.studio!==false;
 function pixelRatio(){
  const limit=opts.mobil?(schoen?1.5:1):(schoen?2:1.25);
  const area=(canvas.clientWidth||300)*(canvas.clientHeight||300);
  return Math.min(window.devicePixelRatio||1,limit,studio?Math.sqrt(3000000/area):limit);
 }
 renderer.setPixelRatio(pixelRatio());
 const scene=new THREE.Scene();
 scene.background=new THREE.Color('#BFE3F5');
 const camera=new THREE.PerspectiveCamera(70,1,0.1,120);camera.rotation.order='YXZ';
 scene.fog=new THREE.Fog('#E9E3D8',26,80);
 // Sky through the storefront, warm key, cool bounce from the rear wall.
 scene.add(new THREE.HemisphereLight(0xe4edff,0xd3aa8d,schoen?1.13:1.75));
 const sonne=new THREE.DirectionalLight(0xffe6c6,schoen?1.56:1.43);
 sonne.position.set(6,17,28);sonne.target.position.set(15,0,12);scene.add(sonne,sonne.target);
 const fuell=new THREE.DirectionalLight(0xcfe8ff,.77);fuell.position.set(11,7,-12);scene.add(fuell);
 const glanz=o=>schoen?new THREE.MeshPhongMaterial({shininess:28,specular:0x151515,...o}):new THREE.MeshLambertMaterial(o);
 if(studio){
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  sonne.castShadow=true;
  Object.assign(sonne.shadow.camera,{left:-20,right:20,top:15,bottom:-15,near:1,far:52});
  sonne.shadow.camera.updateProjectionMatrix();sonne.shadow.mapSize.set(2048,2048);
  sonne.shadow.bias=-.00025;sonne.shadow.normalBias=.012;
 }
 // Approximate extended luminaires analytically, without one render pass
 // per fixture. Evaluate in store coordinates, also for moving meshes.
 function lightStore(){
  const seen=new Set(),inStore={value:true};
  const bakeryCentre=(welt.SEITEN.find(s=>s.ort==='baeckerei').x1+.30).toFixed(2);
  scene.traverse(o=>{
   if(!o.isMesh)return;
   for(const m of [].concat(o.material)){
    if(seen.has(m)||!(m.isMeshPhongMaterial||m.isMeshStandardMaterial||m.isMeshLambertMaterial))continue;
    seen.add(m);
    const setup=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-store';
    m.onBeforeRender=(_,world)=>{inStore.value=world===scene;};
    m.onBeforeCompile=function(shader,renderer){
     setup.call(this,shader,renderer);
     shader.uniforms.inStore=inStore;
     shader.fragmentShader='uniform bool inStore;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 P=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      if(inStore && P.x>-.1 && P.x<30.1 && P.z>-.1 && P.z<24.1){
       vec2 grid=vec2(4.5,3.);
       vec2 lamp=vec2(3.,2.)+grid*clamp(floor((P.xz-vec2(3.,2.))/grid+.5),vec2(0.),vec2(5.,6.));
       vec3 L=vec3(lamp.x,3.55,lamp.y)-P;
       float pool=exp(-dot(L.xz,L.xz)*.41);
       float down=max(dot(normalize(L),N),0.);
       float aisle=smoothstep(3.6,4.2,P.z)*(1.-smoothstep(14.9,15.4,P.z))*step(7.,P.x)*step(P.x,27.);
       float dx=abs(mod(P.x-7.,5.)-2.5);
       float recess=aisle*(1.-smoothstep(.15,.83,dx))*(1.-smoothstep(1.74,2.,P.y));
       float windowLight=smoothstep(15.,24.,P.z);
       float fridge=exp(-min(P.z,30.-P.x)*.83);
       float stall=exp(-2.2*pow(abs(abs(P.x-5.1)-.64),2.))
          *smoothstep(4.8,5.55,P.z)*(1.-smoothstep(12.45,13.2,P.z))*(1.-smoothstep(1.8,2.,P.y));
       float beam=exp(-2.1*pow(abs(mod(P.z-5.,1.6)-.8),2.));
       float wall=exp(-2.*abs(P.x-.85))*smoothstep(2.6,3.,P.z)*(1.-smoothstep(15.,15.4,P.z));
       vec3 radiance=vec3(.075,.097,.14)+vec3(.43,.39,.33)*pool*(.21+.79*down);
       radiance+=vec3(.06,.18,.31)*fridge;
       radiance+=vec3(.77,.53,.27)*(.36+.64*max(N.y,0.))*smoothstep(.1,.76,P.y)*(stall*(.52+.62*beam)+wall);
       radiance+=vec3(.72,.76,.81)*windowLight*(.42+.58*max(N.z,0.));
       float pane=abs(mod(P.x-.56*(24.-P.z),2.)-1.);
       radiance+=vec3(1.,.72,.38)*smoothstep(20.3,21.6,P.z+P.y)*max(N.y,0.)*(1.-smoothstep(.82,.99,pane));
       // LED runs tucked under each gondola shelf, warm at the bakery.
       float gap=P.y>1.409?1.95-P.y:.43-mod(P.y-.119,.43);
       float strip=exp(-5.*abs(dx-.50)-2.4*max(.0,gap));
       float bakery=1.-smoothstep(.48,.62,abs(P.x-${bakeryCentre}));
       radiance+=mix(vec3(.64,.69,.76),vec3(1.37,.84,.34),bakery)*strip*aisle*step(.08,P.y)*step(P.y,1.94)*(.57+.43*max(N.y,0.));
       outgoingLight=(outgoingLight+diffuseColor.rgb*radiance)*(1.-recess*.39);
      }
      #include <opaque_fragment>`);
    };
   }
  });
 }
 // Long overhead strips and shop windows in polished surfaces.
 const env=studio?leinwand(512,256,(g,w,h)=>{
  g.fillStyle='#504539';g.fillRect(0,0,w,h);g.fillStyle='#85939b';g.fillRect(0,0,w,118);
  g.fillStyle='#fffcf4';for(let i=0;i<12;i++){
   g.fillRect(i*43,60,30,7);g.fillRect(i*43+4,89,20,3);
   if(i<4)g.fillRect(i*28,100,26,38);
  }
 }):null;
 if(env)env.mapping=THREE.EquirectangularReflectionMapping;
 const polish=studio?{envMap:env,combine:THREE.MixOperation,reflectivity:.16,shininess:84,specular:0x555555}:{};
 const matFarbe=glanz({vertexColors:true});
 // A reproducible tileable grain field. Each surface owns a relief map
 // independent of its colour, so painted details do not become dents.
 function surfaceMaps(kind,w,h,repeat=[1,1]){
  const rng=L.zufall(471+kind.length),grid=Float32Array.from({length:65536},()=>rng()-.5);
  const noise=(x,y,n,m)=>{
   const a=x*n,b=y*m,i=Math.floor(a),j=Math.floor(b);
   const u=a-i,v=b-j,tx=u*u*(3-2*u),ty=v*v*(3-2*v);
   const x0=i&(n-1),x1=(i+1)&(n-1),y0=(j&(m-1))*256,y1=((j+1)&(m-1))*256;
   return (grid[x0+y0]*(1-tx)+grid[x1+y0]*tx)*(1-ty)+(grid[x0+y1]*(1-tx)+grid[x1+y1]*tx)*ty;
  };
  const relief=new Uint8Array(w*h);
  const map=leinwand(w,h,g=>{
   const pixels=g.createImageData(w,h),p=pixels.data;
   for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
    const u=i/w,v=j/h,grain=rng()-.5;
    const field=noise(u,v,8,8)+.53*noise(u,v,32,32)+.28*noise(u,v,128,128);
    let r,gc,b,z;
    if(kind==='wood'){
     const bend=v+.045*noise(u,v,4,8)+.012*noise(u,v,16,16);
     const ring=Math.sin(380*bend+8*field),fibre=noise(u,bend,32,256);
     const a=20*field+27*fibre+10*grain-14*Math.pow(Math.max(ring,0),4)+19*noise(u,bend,4,128);
     r=179+a;gc=121+a;b=70+.84*a;z=126+2*a+grain*43;
    }else if(kind==='stone'){
     const d=Math.min(u%.5,v%.5,.5-u%.5,.5-v%.5);
     const seam=Math.max(0,1-d*262),chips=rng()<.022?grain*80:0;
     const a=8*field+grain*6+chips-seam*49;
     r=210+a;gc=205+a;b=194+a;z=163+grain*12+chips-seam*124;
    }else if(kind==='bread'){
     const pore=Math.max(0,-noise(u,v,128,128)-.25);
     const a=field*56+grain*29-172*pore;
     r=240+a;gc=218+a*1.35;b=181+a*1.53;z=139+a*1.7;
    }else{
     const vein=kind==='lettuce'?Math.max(0,1-140*Math.abs(u-.5))+
      .53*Math.max(0,1-29*Math.abs(Math.sin(25*(v+.48*Math.abs(u-.5)+.035*field)))):0;
     const pore=kind==='citrus'?Math.max(0,.35+noise(u,v,128,128)):0;
     const streak=kind==='cucumber'?noise(u,v,32,4)*62:0;
     const a=(kind==='tomatoes'?15:34)*field+grain*11+streak+vein*54-34*pore;
     r=234+a;gc=241+a;b=222+a;z=128+grain*36+vein*98-pore*113+field*34;
    }
    p[k*4]=r;p[k*4+1]=gc;p[k*4+2]=b;p[k*4+3]=255;
    relief[k]=Math.max(0,Math.min(255,z));
   }
   g.putImageData(pixels,0,0);
   if(kind==='bread'){
    g.fillStyle='#ffefbd';
    for(let i=0;i<160;i++){
     g.beginPath();g.ellipse(rng()*w,rng()*h*.44,3.8,1.3,rng()*3,0,7);g.fill();
    }
   }
   if(kind==='berry'){
    g.fillStyle='#ffdc8d';
    for(let i=0;i<9;i++)for(let j=0;j<21;j++){
     g.beginPath();g.ellipse((j+.5*(i%2))*w/21,(i+1)*h/10,2.4,5.1,0,0,7);g.fill();
    }
   }
   if(kind==='potatoes'||kind==='carrots'||kind==='apple'){
    for(let i=0;i<(kind==='potatoes'?72:480);i++){
     g.fillStyle=kind==='apple'?'#ffde8eaa':'#76451c85';
     g.beginPath();g.ellipse(rng()*w,rng()*h,kind==='carrots'?5:kind==='apple'?.84:1+3*rng(),.4+rng(),rng()*.3,0,7);g.fill();
    }
   }
  },repeat);
  const bumpMap=new THREE.DataTexture(relief,w,h,THREE.RedFormat);
  bumpMap.flipY=true;bumpMap.generateMipmaps=true;bumpMap.minFilter=THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter=THREE.LinearFilter;bumpMap.wrapS=bumpMap.wrapT=THREE.RepeatWrapping;
  bumpMap.repeat.set(...repeat);bumpMap.needsUpdate=true;
  return {map,bumpMap};
 }
 const surfaces=new Map();
 function surface(kind,roughness,bumpScale,vertexColors=true){
  if(!schoen)return glanz({vertexColors});
  if(!surfaces.has(kind)){
   const size=kind==='wood'?[1024,512,[1/1.82,1/.81]]:kind==='stone'?[512,512,[welt.W/1.2,welt.D/1.2]]:[384,384];
   const maps=surfaceMaps(kind,...size);
   surfaces.set(kind,new THREE.MeshStandardMaterial({...maps,bumpScale,roughness,vertexColors,
    side:kind==='lettuce'||kind==='carrots'||kind==='tomatoes'?THREE.DoubleSide:THREE.FrontSide}));
  }
  return surfaces.get(kind);
 }
 const polishedGoods=schoen?new THREE.MeshStandardMaterial({vertexColors:true,roughness:.325,metalness:.09}):matFarbe;
 function productMaterial(w){
  if(['glas','flasche','dose','konserve','flachdose'].includes(w.form))return polishedGoods;
  if(schoen&&w.ort==='obst')return surface(w.id==='apple'?'apple':w.id==='strawberries'?'berry':'citrus',.44,.0014);
  if(schoen&&['brot','broetchen','croissant'].includes(w.form))return surface('bread',.81,.003);
  return matFarbe;
 }
 const S0=new Sammler();let S=S0;      // alles Farbige
 const LEUCHT=new Sammler();      // Deckenlampen, Kuehlregal-Licht
 const GLAS=new Sammler();        // Scheiben
 const WAND=new Sammler();        // Waende (Putz)
 const KGLAS=new Sammler();       // beschlagenes Glas der Kuehlregale
 const STRUKTUR=new Sammler();    // Fliesen, Holz (Texturen in Weltmassen)
 const HOLZ=new Sammler();
 const STRAHL=new Sammler();      // Tageslicht
 const KONTAKT=new Sammler();     // weiche Schatten unter den Waren
 const GLUEH=new Sammler();       // Lichtschein (additiv)
 let ET=new Sammler();          // Etiketten der Waren (Atlas)
 const SCH=new Sammler();         // Schilder (Atlas, unbeleuchtet)
 const TAG_L=new Sammler(),TAG_P=new Sammler();   // Preisschilder mit Namen / nur Preis

 /* ===== Atlanten ===== */
 const AE=new Atlas(2048,2048),AS=new Atlas(2048,2048),AG=new Atlas(2048,2048);
 const etikett={};
 const MARKE={getraenke:'Clearbrook',fruehstueck:'Sunrise',snacks:'Crunchy Co.',kochen:'Bella Pasta',dosen:'Hilltop',haushalt:'HomeCare',pflege:'Fresh & Clean',kuehl:'Green Meadow',tiefkuehl:'Polar'};
 const MENGE={flasche:'1.5 L',milch:'2 pints',dose:'330 ml',konserve:'400 g',flachdose:'160 g',karton:'1 L',muesli:'500 g',teebox:'80 bags',glas:'340 g',tuete:'150 g',keksrolle:'300 g',tafel:'100 g',nudeln:'500 g',sack:'1 kg',ketchup:'460 g',mehl:'1.5 kg',klopapier:'9 rolls',spueli:'450 ml',tube:'75 ml',seife:'100 g',shampoo:'250 ml',butter:'250 g',becher:'125 g',eier:'6',flach:'200 g',eisbox:'1 L',pizza:'350 g'};
 for(const w of welt.waren){
  // Eigene Sortimente mit wiedererkennbaren Farben. Auch im Profi-Modus
  // bleibt die Ware nur am Motiv und der Form zu erkennen.
  if(!MARKE[w.ort])continue;
  etikett[w.id]=AE.add(224,264,(g,W,H)=>{
   const akzent=w.akzent,dunkel=mischen(w.farbe,'#101523',.66);
   const getraenk=w.ort==='getraenke',glas=w.form==='glas',snack=w.ort==='snacks';
   const marke=({coffee:'ROAST & CO.',tea:'MEADOW',jam:'ORCHARD',honey:'GOLDEN',
    cola:'FIZZ',lemonade:'ZEST',cornflakes:'SUNRISE',spaghetti:'BELLA',
    ketchup:'HILLTOP',milk:'MEADOW'})[w.id]||MARKE[w.ort];
   const band=(y,h,f)=>{g.fillStyle=f;g.fillRect(0,y,W,h);};
   const v=g.createLinearGradient(0,0,W,H);
   v.addColorStop(0,hell(w.farbe)?w.farbe:mischen(w.farbe,'#fff',.14));
   v.addColorStop(.55,w.farbe);v.addColorStop(1,dunkel);band(0,H,v);
   g.textAlign='center';g.textBaseline='middle';
   const kreis=(x,y,r,f)=>{g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
   if(glas){
    for(let i=-1;i<=1;i++)for(let j=0;j<7;j++){
     g.fillStyle='#FFFFFF44';g.fillRect(j*34,i*32+123,17,17);
    }
    band(12,240,'#FFF1CC');band(17,4,akzent);band(238,4,akzent);
    kreis(112,136,68,w.farbe);
   }else if(getraenk){
    for(let j=0;j<3;j++){
     g.fillStyle=[akzent,'#FFFFFF','#FFFFFF50'][j];
     g.beginPath();g.moveTo(0,148+j*13);g.bezierCurveTo(85,226+j*13,150,106+j*13,W,153+j*13);
     g.lineTo(W,264);g.lineTo(0,264);g.fill();
    }
    for(let j=0;j<13;j++)kreis((j*91)%W,38+(j*37)%120,3+j%6,'#FFFFFF77');
   }else{
    for(let j=0;j<22;j++){
     const a=j*Math.PI/11;
     g.fillStyle='rgba(255,255,255,.14)';g.beginPath();g.moveTo(112,144);
     for(const u of [a,a+.123])g.lineTo(112+220*Math.cos(u),144+220*Math.sin(u));
     g.fill();
    }
    band(202,62,akzent);band(205,4,'#FFFFFFCC');
   }
   if(!glas){g.fillStyle=dunkel;rund(g,6,9,212,51,snack?25:7);g.fill();}
   g.fillStyle=glas?dunkel:'#FFFFFF';passend(g,marke,W-26,'900',glas?30:37,SCHRIFT);
   g.fillText(marke,W/2,37);
   const bild=glas?125:getraenk?130:137;
   if(!glas)kreis(112,bild,66,'#FFF8E4EE');
   // Painted motifs for products whose stock symbol is ambiguous.
   if(['crisps','chips','cornflakes','coffee','peas','beans','tintomatoes','fishfingers','sausages','ham'].includes(w.id)){
    g.save();g.translate(112,bild);
    const scatter=(n,rx,ry,c1,c2,rect=false)=>{
     for(let i=0;i<n;i++){
      const angle=i*2.4,radius=45*Math.sqrt(i/n);
      g.save();g.translate(Math.sin(angle)*radius,Math.cos(angle)*radius*.84);
      g.rotate(rect?-.34+Math.sin(i)*.12:angle);
      const grad=g.createLinearGradient(-rx,-ry,rx,ry);
      grad.addColorStop(0,c2);grad.addColorStop(.33,c1);grad.addColorStop(.87,c2);grad.addColorStop(1,c1);
      g.shadowColor='#43240e88';g.shadowBlur=5;g.shadowOffsetY=3;g.fillStyle=grad;
      if(rect)rund(g,-rx,-ry,rx*2,ry*2,4);
      else{g.beginPath();g.ellipse(0,0,rx,ry,0,0,7);}
      g.fill();g.shadowBlur=0;g.shadowOffsetY=0;
      if(w.id==='coffee'){g.strokeStyle='#321a14';g.lineWidth=3;g.beginPath();g.moveTo(-rx,0);g.bezierCurveTo(0,7,0,-7,rx,0);g.stroke();}
      if(w.id==='crisps'){g.fillStyle='#B76D29';for(let j=0;j<20;j++)g.fillRect(22*Math.cos(j*7),14*Math.sin(j*4),1.6,1.6);}
      g.restore();
     }
    };
    const recipes={crisps:[6,31,20,'#fff5a9','#db861f'],chips:[17,33,5,'#fff28d','#c46b16',true],
     coffee:[14,16,10,'#b87140','#462317'],cornflakes:[55,10,7,'#fff2a1','#d9811f'],
     peas:[60,8,8,'#a8e55a','#397516'],beans:[28,13,7,'#ffc386','#b12b09'],
     tintomatoes:[4,27,25,'#ff794d','#9c140b'],fishfingers:[4,42,12,'#ffc961','#af4f10',true],
     sausages:[4,45,11,'#ebaa73','#85341a'],ham:[4,35,27,'#f9c9b9','#d16c69']};
    scatter(...recipes[w.id]);g.restore();
   }else{g.font='103px '+EMOJI;g.fillText(w.emo,112,bild+4);}

   const menge=MENGE[w.form];
   if(menge){
    g.fillStyle=dunkel;rund(g,49,212,126,37,8);g.fill();
    g.fillStyle='#FFFFFF';g.font='800 23px '+TEXT;g.fillText(menge,112,231);
   }
   const lack=g.createLinearGradient(0,0,W,0);
   lack.addColorStop(0,'#00000022');lack.addColorStop(.15,'#FFFFFF30');lack.addColorStop(.4,'#FFFFFF00');lack.addColorStop(1,'#0000001A');band(0,H,lack);
  });
 }
 /* Preisschilder: gelb mit Name und Preis, Profi nur Preis */
 const tagL={},tagP={};
 /* SALE: roter Streifen oben, alter Preis durchgestrichen links unten */
 const sale=(g,W,H)=>{const w=g.__w;g.fillStyle='#E53935';g.fillRect(0,0,W,H*0.42);g.fillStyle='#FFFFFF';g.textAlign='left';g.textBaseline='middle';g.font='900 34px '+SCHRIFT;g.fillText('SALE!',10,H*0.22);
  if(w){g.fillStyle='#7A848C';g.font='700 24px '+SCHRIFT;g.textAlign='left';const t=L.preis(w.alt);g.fillText(t,10,H*0.72);const b=g.measureText(t).width;g.strokeStyle='#E53935';g.lineWidth=3;g.beginPath();g.moveTo(8,H*0.74);g.lineTo(12+b,H*0.66);g.stroke();}};
 for(const w of welt.waren){
  const preis=L.preis(w.p);
  tagL[w.id]=AS.add(240,104,(g,W,H)=>{g.__w=w;
   g.fillStyle='#FFFFFF';g.fillRect(0,0,W,H);g.fillStyle='#FFD43B';g.fillRect(0,0,W,H*0.42);
   g.fillStyle='#1D2A33';g.textAlign='left';g.textBaseline='middle';passend(g,w.schild,W-20,'800',34,SCHRIFT);g.fillText(w.schild,10,H*0.22);
   g.textAlign='right';g.font='800 48px '+SCHRIFT;g.fillText(preis,W-10,H*0.71);
   if(w.menge&&!w.alt){g.textAlign='left';g.font='600 20px '+TEXT;g.fillStyle='#55606A';g.fillText('each',10,H*0.76);}
   if(w.alt)sale(g,W,H);
  });
  tagP[w.id]=AS.add(240,104,(g,W,H)=>{g.__w=w;
   g.fillStyle='#FFFFFF';g.fillRect(0,0,W,H);g.fillStyle='#FFD43B';g.fillRect(0,0,W,H*0.42);
   g.fillStyle='#1D2A33';g.textAlign='left';g.textBaseline='middle';g.font='800 30px '+SCHRIFT;g.fillText('? ? ?',10,H*0.22);
   g.textAlign='right';g.font='800 48px '+SCHRIFT;g.fillText(preis,W-10,H*0.71);
   if(w.menge&&!w.alt){g.textAlign='left';g.font='600 20px '+TEXT;g.fillStyle='#55606A';g.fillText('each',10,H*0.76);}
   if(w.alt)sale(g,W,H);
  });
 }
 /* Grosse Schilder */
 const schild=(text,farbe,klein,w=502,h=128)=>AG.add(w,h,(g,W,H)=>{
  g.fillStyle=farbe;rund(g,0,0,W,H,18);g.fill();
  g.fillStyle='rgba(255,255,255,.18)';g.fillRect(0,H*0.82,W,H*0.18);
  g.fillStyle=hell(farbe)?'#1D2A33':'#FFFFFF';g.textAlign='center';g.textBaseline='middle';
  passend(g,text,W-40,'800',klein?50:66,SCHRIFT);g.fillText(text,W/2,klein?H*0.36:H*0.47);
  if(klein){passend(g,klein,W-40,'600',30,TEXT);g.fillText(klein,W/2,H*0.72);}
 });
 const gangSchild={};
 for(const a of welt.GAENGE){
  const t=a.orte.map(o=>DAT.ORTE[o].en).join(' · ');
  gangSchild[a.nr]=AG.add(640,170,(g,W,H)=>{
   g.fillStyle='#0F3B2E';rund(g,0,0,W,H,22);g.fill();
   g.fillStyle='#FFC845';g.beginPath();g.arc(H/2,H/2,H*0.36,0,7);g.fill();
   g.fillStyle='#0F3B2E';g.font='800 86px '+SCHRIFT;g.textAlign='center';g.textBaseline='middle';g.fillText(String(a.nr),H/2,H/2+4);
   g.fillStyle='#FFFFFF';g.textAlign='left';g.font='700 28px '+TEXT;g.fillText('AISLE '+a.nr,H+10,H*0.3);
   passend(g,t,W-H-30,'800',44,SCHRIFT);g.fillText(t,H+10,H*0.64);
  });
 }
 const ortSchild={};for(const [k,o] of Object.entries(DAT.ORTE))ortSchild[k]=schild(o.en,FARBE[k]);
 const logo=AG.add(1024,220,(g,W,H)=>{
  g.fillStyle='#0F3B2E';rund(g,0,0,W,H,30);g.fill();
  g.fillStyle='#FFC845';g.beginPath();g.moveTo(60,H*0.7);g.lineTo(120,H*0.25);g.lineTo(165,H*0.55);g.lineTo(195,H*0.4);g.lineTo(240,H*0.7);g.closePath();g.fill();
  g.fillStyle='#FFFFFF';g.font='800 104px '+SCHRIFT;g.textAlign='left';g.textBaseline='middle';g.fillText(DAT.laden,270,H*0.5);
 });
 const willkommen=schild('Welcome!','#E9573F','Fresh food every day');
 const kasseSchild=[1,2,3].map(n=>schild('Checkout '+n,n===1?'#2E9E4F':'#9AA3AB',n===1?'Open':n===2&&schoen?'Busy':'Closed',360,128));
 const angebot=schild('Fresh flowers','#D770AD','Bunch £3.50',420,128);
 const poster=[schild('Eat more fruit!','#8CC152','5 a day 🍎',420,150),schild('Special offer','#E9573F','2 for £1',420,150),schild('Bake at home','#C8863E','Fresh bread daily',420,150)];
 // Backs of packets, tins and cartons share a barcode and recycling panel.
 const back=AE.add(132,182,(g,w,h)=>{
  g.fillStyle='#fffbea';g.fillRect(0,0,w,h);
  g.fillStyle='#223137';g.font='bold 14px sans-serif';g.fillText('HILLTOP',8,18);
  g.font='10px sans-serif';g.fillText('Please recycle',8,34);
  for(let i=0;i<10;i++)g.fillRect(8,44+i*6,110-(i%3)*13,2);
  for(let i=0;i<112;i+=4)g.fillRect(9+i,115,1+i%3,39);
  g.font='12px monospace';g.fillText('5 012345 678901',10,170);
 });
 const carton=new Set(['pizza','muesli','teebox','tafel','nudeln','mehl','karton','flach','seife','butter','karte','sack','eisbox']);
 AE.malen();AS.malen();AG.malen();
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{AE.malen();AS.malen();AG.malen();});

 /* ===== Raum ===== */
 const W=welt.W,D=welt.D;
 /* Boden: helle Fliesen */
 const boden=new THREE.Mesh(new THREE.PlaneGeometry(W,D),schoen?surface('stone',.91,.0015,false):new THREE.MeshLambertMaterial({map:leinwand(256,256,(g,w,h)=>{
  g.fillStyle='#e9e5db';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle=['rgba(0,0,0,.05)','rgba(255,255,255,.12)','rgba(160,140,110,.08)'][i%3];g.fillRect(zufall()*w,zufall()*h,2,2);}
  g.strokeStyle='rgba(100,91,77,.26)';g.lineWidth=3;g.strokeRect(0,0,w,h);g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
 },[W/1.2,D/1.2])}));
 boden.receiveShadow=studio;boden.rotation.x=-Math.PI/2;boden.position.set(W/2,0,D/2);scene.add(boden);
 /* Decke */
 const decke=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshBasicMaterial({color:'#E4E1DA',map:leinwand(128,128,(g,w,h)=>{
  g.fillStyle='#EFECE6';g.fillRect(0,0,w,h);for(let i=0;i<500;i++){g.fillStyle=i%2?'rgba(0,0,0,.05)':'rgba(255,255,255,.2)';g.fillRect(zufall()*w,zufall()*h,1.5,1.5);}
  g.fillStyle='#B9B4AA';g.fillRect(0,0,w,4);g.fillRect(0,0,4,h);g.fillStyle='rgba(0,0,0,.06)';g.fillRect(4,4,w-4,3);g.fillRect(4,4,3,h-4);},[W/1.2,D/1.2])}));
 decke.rotation.x=Math.PI/2;decke.position.set(W/2,DECKE,D/2);scene.add(decke);
 // Matte porcelain. Only soft contact shading is baked into the floor.
 if(schoen){
  const contact=leinwand(1024,768,(g,w,h)=>{
   g.fillStyle='#fff';g.fillRect(0,0,w,h);
   for(const radius of [18,6,2]){
    g.shadowColor=radius===18?'#2634468a':'#20243169';g.shadowBlur=radius;
    g.fillStyle='#555';g.shadowOffsetX=1500;
    for(const box of welt.hin){
     if(box.art==='tuerfeld')continue;
     g.fillRect(box.x1*w/W-1500,box.z1*h/D,(box.x2-box.x1)*w/W,(box.z2-box.z1)*h/D);
    }
   }
  });
  contact.flipY=false;contact.wrapS=contact.wrapT=THREE.ClampToEdgeWrapping;
  boden.userData.contact=contact;
  boden.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{contactMap:{value:contact},extent:{value:new THREE.Vector2(W,D)}});
   shader.vertexShader='varying vec3 floorPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n floorPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader=`
    varying vec3 floorPoint;
    uniform sampler2D contactMap;
    uniform vec2 extent;
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float contact=texture2D(contactMap,floorPoint.xz/extent).r;
    outgoingLight*=.35+.65*contact;
    #include <opaque_fragment>`);
  };
 }
 for(let x=3;x<W;x+=4.5)for(let z=2;z<D-1;z+=3){GLUEH.add(V.ebene,mat(x,DECKE-0.045,z,3.0,1.7,1,Math.PI/2,0,0),'#FFF4DC',[0,0,1,1]);LEUCHT.quader(x-0.9,DECKE-0.03,z-0.3,x+0.9,DECKE-0.01,z+0.3,'#FFFFFF');S.quader(x-0.95,DECKE-0.025,z-0.35,x+0.95,DECKE-0.005,z+0.35,'#C9CDD2');}
 /* Waende mit Farbband */
 /* Wand mit Farbband und Fussleiste. Band und Leiste ragen ein Stueck in den
    Raum - deckungsgleiche Flaechen flimmern, weil die Grafikkarte nicht
    entscheiden kann, welche vorne liegt. */
 const wand=(x1,z1,x2,z2,band)=>{
  WAND.add(V.box,mat((x1+x2)/2,DECKE/2,(z1+z2)/2,x2-x1,DECKE,z2-z1),'#FFFFFF','welt');
  const vor=(d)=>x2-x1>z2-z1?[x1,z1,x2,z2+d]:x1<1?[x1,z1,x2+d,z2]:[x1-d,z1,x2,z2];
  if(band){const [a1,b1,a2,b2]=vor(0.012);S.quader(a1,2.35,b1,a2,3.0,b2,band);}
  const [a1,b1,a2,b2]=vor(0.025);S.quader(a1,0,b1,a2,0.12,b2,'#5B6670');
 };
 wand(-0.2,-0.2,0,D,'#8CC152');        // Westen: Obst und Gemuese
 wand(0,-0.2,W,0,'#5DADE2');           // Norden: Kuehlregale
 wand(W,-0.2,W+0.2,D,'#7FA6C9');       // Osten: Tiefkuehl
 /* Suedfront: Schaufenster mit Rahmen, Eingangstueren */
 const front=D;
 S.quader(0,0,front-0.05,W,0.5,front+0.1,'#4E5A64');S.quader(0,2.8,front-0.05,W,DECKE,front+0.1,'#0F3B2E');
 for(let x=0;x<=W+0.01;x+=2){if(x>welt.TUER.x1+0.01&&x<welt.TUER.x2-0.01)continue;S.quader(x-0.05,0.5,front-0.05,x+0.05,2.8,front+0.1,'#2C3A44');}
 for(let x=0;x<W;x+=2){if(x+2>welt.TUER.x1&&x<welt.TUER.x2)continue;GLAS.add(V.ebene,mat(x+1,1.65,front+0.02,2,2.3,1),'#CFEAF6');}
 /* Tuerrahmen */
 S.quader(welt.TUER.x1-0.12,0,front-0.12,welt.TUER.x1,2.8,front+0.12,'#2C3A44');S.quader(welt.TUER.x2,0,front-0.12,welt.TUER.x2+0.12,2.8,front+0.12,'#2C3A44');
 S.quader(welt.TUER.x1-0.12,2.55,front-0.12,welt.TUER.x2+0.12,2.8,front+0.12,'#2C3A44');
 S.quader(welt.TUER.x1,0.002,front-1.4,welt.TUER.x2,0.012,front-0.1,'#3F4A52');   // Fussmatte
 /* Schiebetueren (eigene Meshes, bewegen sich) */
 const tuerMat=new THREE.MeshLambertMaterial({color:'#D6EEF8',transparent:true,opacity:0.35,depthWrite:false,side:THREE.DoubleSide});
 const tuerRahmen=new THREE.MeshLambertMaterial({color:'#2C3A44'});
 const tueren=[0,1].map(k=>{const grp=new THREE.Group();const breite=(welt.TUER.x2-welt.TUER.x1)/2;
  const glas=new THREE.Mesh(new THREE.PlaneGeometry(breite,2.5),tuerMat);glas.position.y=1.25;grp.add(glas);
  for(const [sx,sy,px,py] of [[breite,0.06,0,0.03],[breite,0.06,0,2.47],[0.06,2.5,-breite/2,1.25],[0.06,2.5,breite/2,1.25]]){const r=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,0.05),tuerRahmen);r.position.set(px,py,0);grp.add(r);}
  grp.userData.zu=welt.TUER.x1+breite/2+k*breite;grp.userData.auf=k?welt.TUER.x2+breite/2-0.1:welt.TUER.x1-breite/2+0.1;
  grp.position.set(grp.userData.zu,0,front-0.02);scene.add(grp);return grp;});
 /* Logo innen ueber der Tuer und aussen */
 const schildFlaeche=(rect,x,y,z,w,h,ry,ziel=SCH)=>ziel.add(V.ebene,mat(x,y,z,w,h,1,0,ry||0,0),'#FFFFFF',rect);
 schildFlaeche(logo,(welt.TUER.x1+welt.TUER.x2)/2+6,3.2,front-0.07,3.4,0.73,Math.PI);
 schildFlaeche(willkommen,(welt.TUER.x1+welt.TUER.x2)/2,3.15,front-0.08,1.6,0.4,Math.PI);
 schildFlaeche(logo,W/2,3.2,front+0.13,4.6,1.0,0);
 /* Aussen: Gehweg, Strasse, Haeuser gegenueber */
 S.quader(-10,-0.05,D,W+10,0,D+4,'#B9B4AA');S.quader(-10,-0.06,D+4,W+10,-0.01,D+11,'#5E636A');
 for(let x=-8;x<W+10;x+=4)S.quader(x,-0.005,D+7.4,x+2,0.0,D+7.6,'#F2F2F2');
 const haus=['#E7B49A','#C9D7E3','#F2D98D','#B8D8B0','#E8C7D8','#D9C2A7'];
 for(let k=0;k<8;k++){const x=-6+k*5.4,h=6+(k%3)*1.5,f=haus[k%haus.length];S.quader(x,0,D+11,x+5,h,D+16,f);S.quader(x-0.1,h,D+10.8,x+5.1,h+0.3,D+16,'#6E6259');
  for(let r=0;r<2;r++)for(let c=0;c<3;c++)S.quader(x+0.6+c*1.5,1.6+r*2.4,D+10.98,x+1.4+c*1.5,2.8+r*2.4,D+11,'#4D6F8A');
  S.quader(x+2.1,0,D+10.98,x+2.9,2.1,D+11,'#7B4B2A');}
 for(let k=0;k<5;k++){const x=-2+k*8;S.add(V.zyl,mat(x,1.2,D+3,0.12,2.4,0.12),'#6B4E33');S.add(V.kugel,mat(x,3,D+3,1.3,1.4,1.3),k%2?'#5E9C4C':'#4C8A43');}

 /* ===== Waren-Formen =====
    Jede Form baut eine Ware in lokalen Koordinaten (Front = +z, Boden y=0).
    Rueckgabe: Groesse fuer die Aufstellung. */
 // Produce uses indexed surfaces shared by every instance of a variety.
 // Coordinates in metres, with the origin at the base of each vegetable.
 const vegetables={
  tomatoes:{x:.116,z:.115,gloss:38},potatoes:{x:.142,z:.107,gloss:4},
  cucumber:{x:.327,z:.086,gloss:27},carrots:{x:.345,z:.13,gloss:8},
  lettuce:{x:.212,z:.211,gloss:12}
 };
 const crops=new Map(),lots=new Map();
 function cropMesh(id,detail){
  const pos=[],rgb=[],uv=[],faces=[],tau=Math.PI*2;
  const {sin,cos,pow,abs}=Math;
  const color=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),THREE.MathUtils.clamp(t,0,1));
  // Parametric strips. Joined seams keep the normals continuous on skins.
  function patch(m,n,at,loop=false){
   const base=pos.length/3,cols=loop?m:m+1;
   for(let j=0;j<=n;j++)for(let i=0;i<cols;i++){
    const u=i/m,v=j/n,[x,y,z,c]=at(u,v);
    pos.push(x,y,z);rgb.push(c.r,c.g,c.b);if(!loop)uv.push(u,v);else uv.push(x*6+z*3.1,y*7+z*5.7);
    if(j<n&&i<m){
     const a=base+j*cols+i,b=base+j*cols+(i+1)%cols;
     faces.push(a,a+cols,b,b,a+cols,b+cols);
    }
   }
  }
  if(id==='tomatoes'||id==='potatoes'){
   const red=id==='tomatoes';
   patch(detail?24:12,detail?14:7,(u,v)=>{
    const a=u*tau,t=v*Math.PI,h=-cos(t),b=sin(t),lobe=cos(6*a+.4*h);
    const r=b*(1+(red?.054*lobe*(.44+h*h):.07*cos(3*a+5*h)+.036*sin(a*7-t)));
    const x=r*cos(a)*(red?.058:.07),z=r*sin(a)*.053;
    const y=red?.046*(1+h)-.014*Math.pow(Math.max(0,h),12)+.003*lobe*b:
     .045*(1+h)+.006*sin(4*a+5*t)*b+.004*r*cos(a);
    const c=red?color('#b5130a','#ff4822',.5+.32*h+.18*lobe+.12*sin(5*a)):
     color('#926039','#ebbe7c',.48+.2*h+.16*cos(4*a+5*t)+.18*sin(a*13+t*11));
    if(red)c.lerp(new THREE.Color('#ff9a32'),.62*pow(Math.max(0,h),9));
    return [x,y,z,c.multiplyScalar(.52+.48*v)];
   },true);
   if(red){
    for(let i=0;i<6;i++)patch(2,detail?5:3,(u,v)=>{
     const a=i*tau/6+.23*v,r=.003+v*(.029+.008*(i%2)),w=(u-.5)*.021*(1-v);
     return [cos(a)*r-sin(a)*w,.081+.014*sin(v*2.7)+.008*v**4+.003*(u===.5),sin(a)*r+cos(a)*w,color('#25481a','#839737',v)];
    });
    patch(6,3,(u,v)=>[v*.012+.004*cos(tau*u),.079+.026*v,.004*sin(tau*u),color('#355719','#91a441',v)],true);
   }
  }
  if(id==='cucumber'){
   patch(detail?24:10,detail?24:12,(u,v)=>{
    const a=u*tau,t=2*v-1,groove=cos(12*a+t);
    const r=.036*Math.sqrt(Math.max(0,1-t**10))*(.96+.06*cos(8*v)+.032*groove);
    const c=color('#0d3918','#6a9a39',.29+.12*groove+.17*cos(a*5+v)+.35*v**4+.085*sin(a*3+v*45));
    return [.157*t,.036+r*sin(a)+.008*t*t,r*cos(a)+.02*t*t,c.multiplyScalar(.82+.24*sin(a))];
   },true);
  }
  if(id==='carrots'){
   for(let i=-1;i<=1;i++){
    const z=i*.042,y=i===0?.054:.026;
    patch(detail?14:8,detail?30:10,(u,v)=>{
     const a=u*tau,r=.026*(1-.82*v)*Math.sqrt(1-(2*v-1)**14)*(1+.045*cos(28*v+i));
     const c=color('#c3420c','#ff921a',.72+.2*sin(12*v+i)+.09*sin(6*a));
     if(detail&&sin(v*98+2*sin(a))>.87)c.multiplyScalar(.68);
     return [-.09+.245*v-.014*abs(i),y+r*sin(a)+.006*sin(v*6+i),z*(1-.26*v)+i*.009*sin(3*v)+r*cos(a),c];
    },true);
    for(let j=-1;j<=1;j++){
     patch(4,2,(u,v)=>[-.086-.087*v,y+.026*v+.0027*sin(tau*u),z+j*.027*v+.003*cos(tau*u),color('#648127','#94be38',v)],true);
     for(const sign of [-1,1])patch(2,detail?7:4,(u,v)=>{
      const w=(u-.5)*.037*sin(Math.PI*v)*(1+.47*cos(v*21));
      return [-.116-.067*v,y+.026*v+.008*sin(v*6+j)+w*.36,z+j*.026*v+sign*(v*.022+w),color('#2d631a','#77aa35',u)];
     });
    }
   }
  }
  if(id==='lettuce'){
   // Cupped, ruffled leaves close around a pale heart. The centre rib
   // of each leaf catches light and the colour darkens into its folds.
   const leaves=detail?17:10;
   for(let i=0;i<leaves;i++){
    const layer=i/(leaves-1),angle=i*2.4;
    patch(detail?14:8,detail?9:5,(u,v)=>{
     const s=2*u-1,a=angle+s*(.34+.85*v);
     const wave=sin(s*16+i*7+v*5)*.6+cos(s*29+v*8+i)*.4;
     const r=(.018+(.103-.078*layer)*sin(v*(1.79+layer*1.17)))*(1-.14*s*s)+.012*wave*v*v;
     const y=.008+v*(.096+.058*layer)*(1-.27*s*s)+v*v*(.009*wave+.007*sin(3*i)+.009*cos(7*s));
     const c=color('#286321','#d1ed6a',layer*.89+.12*sin(i*8)+.22*v);
     c.lerp(new THREE.Color('#ebf4a1'),.58*pow(1-abs(s),13)*(1-.64*v));
     c.multiplyScalar(.45+.72*v+.16*wave);
     return [r*cos(a),y,r*sin(a),c];
    });
   }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(faces);geo.computeVertexNormals();geo.computeBoundingBox();
  return geo;
 }
 function crop(id){
  if(crops.has(id))return crops.get(id);
  const material=schoen?surface(id,({tomatoes:.33,cucumber:.42,lettuce:.66,carrots:.57,potatoes:.82})[id],.0018):
   glanz({vertexColors:true,side:THREE.DoubleSide});
  const result={near:cropMesh(id,true),far:cropMesh(id,false),material};
  crops.set(id,result);return result;
 }

 const F={
  flasche:{w:0.085,h:0.3,d:0.085,bau(M,w,r){
   teil(schoen?V.bottle:V.flasche,M,0,0,0,.042,.29,.042,w.farbe);
   if(schoen){
    for(const y of [.022,.042,.176])teil(V.zyl,M,0,y,0,.043,.005,.043,mischen(w.farbe,'#ffffff',.24));
    teil(V.zyl,M,0,.278,0,.02,.004,.02,w.akzent);
   }
   teil(V.zyl,M,0,0.296,0,0.018,0.022,0.018,w.akzent);etikR(M,0.11,0.042,0.108,r);}},
  milch:{w:0.13,h:0.25,d:0.11,bau(M,w,r){teil(V.milch,M,0,0,0,0.055,0.25,0.055,'#F4F4EF');teil(V.zyl,M,0,0.244,0,0.026,0.024,0.026,w.akzent);teil(V.ring,M,0.058,0.15,0,0.03,0.046,0.03,'#F4F4EF');etikR(M,0.09,0.055,0.1,r);}},
  dose:{w:0.07,h:0.125,d:0.07,bau(M,w,r){
   teil(V.zyl,M,0,.004,0,.034,.007,.034,'#B2BEC8');
   teil(V.box,M,0,.126,.006,.008,.002,.021,'#6B767C');teil(V.zyl,M,0,0.06,0,0.033,0.12,0.033,w.farbe);teil(V.zyl,M,0,0.122,0,0.031,0.006,0.031,'#C9CED3');etikR(M,0.06,0.033,0.08,r);}},
  konserve:{w:0.082,h:0.115,d:0.082,bau(M,w,r){teil(V.zyl,M,0,0.057,0,0.038,0.11,0.038,'#B9C0C7');teil(V.zyl,M,0,0.057,0,0.0385,0.085,0.0385,w.farbe);etikR(M,0.057,0.0385,0.075,r);}},
  flachdose:{w:0.085,h:0.045,d:0.085,stapel:3,bau(M,w,r){teil(V.zyl,M,0,0.022,0,0.04,0.044,0.04,'#B9C0C7');teil(V.zyl,M,0,0.022,0,0.0405,0.03,0.0405,w.farbe);etikR(M,0.022,0.0405,0.03,r);}},
  karton:{w:0.075,h:0.23,d:0.075,bau(M,w,r){teil(V.box,M,0,0.1,0,0.072,0.2,0.072,w.farbe);teil(V.box,M,0,0.212,0,0.072,0.03,0.05,w.farbe,Math.PI/4);teil(V.zyl,M,0.015,0.23,0.015,0.012,0.015,0.012,w.akzent);etik(M,0,0.1,0.0365,0.068,0.14,r);}},
  muesli:{w:0.19,h:0.28,d:0.065,bau(M,w,r){teil(V.box,M,0,0.14,0,0.19,0.28,0.065,w.farbe);etik(M,0,0.14,0.0335,0.18,0.26,r);}},
  teebox:{w:0.13,h:0.085,d:0.08,stapel:2,bau(M,w,r){teil(V.box,M,0,0.042,0,0.13,0.084,0.08,w.farbe);etik(M,0,0.042,0.0405,0.12,0.078,r);}},
  glas:{w:0.085,h:0.125,d:0.085,stapel:2,bau(M,w,r){
   const lid=w.id==='coffee'?'#392727':w.id==='jam'?'#a71320':'#d19738';
   teil(V.jar,M,0,0,0,.04,.109,.04,w.farbe);
   teil(V.zyl,M,0,.003,0,.0408,.006,.0408,mischen(w.farbe,'#cedee6',.18));
   teil(V.zyl,M,0,.105,0,.034,.006,.034,'#bba477');
   teil(V.zyl,M,0,.115,0,.037,.017,.037,lid);
   teil(V.zyl,M,0,.124,0,.034,.002,.034,mischen(lid,'#ffffff',.12));
   etikR(M,.048,.04,.057,r);}},
  tuete:{w:0.16,h:0.23,d:0.07,bau(M,w,r){teil(V.beutel,M,0,.112,0,.077,.11,.033,w.farbe);teil(V.box,M,0,0.218,0,0.15,0.016,0.02,w.akzent);teil(V.box,M,0,0.005,0,0.15,0.012,0.03,w.akzent);ET.add(V.folie,BASIS.clone().multiply(mat(0,.112,0,.077,.11,.033)),'#FFFFFF',r);
   if(schoen)ET.add(V.folie,BASIS.clone().multiply(mat(0,.112,0,.077,.11,.033,0,Math.PI)),'#FFFFFF',back);}},
  keksrolle:{w:0.21,h:0.065,d:0.065,stapel:3,bau(M,w,r){teil(V.zyl,M,0,0.032,0,0.032,0.2,0.032,w.farbe,0,0,Math.PI/2);teil(V.zyl,M,0.1,0.032,0,0.033,0.01,0.033,w.akzent,0,0,Math.PI/2);teil(V.zyl,M,-0.1,0.032,0,0.033,0.01,0.033,w.akzent,0,0,Math.PI/2);etik(M,0,0.032,0.0335,0.12,0.05,r);}},
  tafel:{w:0.09,h:0.16,d:0.016,bau(M,w,r){teil(V.box,M,0,0.08,0,0.09,0.16,0.016,w.farbe);etik(M,0,0.08,0.0085,0.085,0.13,r);}},
  nudeln:{w:0.075,h:0.28,d:0.04,bau(M,w,r){teil(V.box,M,0,0.14,0,0.075,0.28,0.04,w.farbe);etik(M,0,0.15,0.0205,0.07,0.16,r);}},
  sack:{w:0.13,h:0.19,d:0.065,bau(M,w,r){teil(V.box,M,0,0.09,0,0.13,0.18,0.06,w.farbe);teil(V.box,M,0,0.185,0,0.12,0.012,0.03,w.akzent);etik(M,0,0.09,0.031,0.11,0.13,r);}},
  ketchup:{w:0.075,h:0.22,d:0.075,bau(M,w,r){teil(V.zyl,M,0,0.08,0,0.035,0.16,0.035,w.farbe);teil(V.kegel,M,0,0.175,0,0.035,0.03,0.035,w.farbe);teil(V.zyl,M,0,0.205,0,0.014,0.03,0.014,w.akzent);etikR(M,0.08,0.035,0.09,r);}},
  mehl:{w:0.11,h:0.18,d:0.075,bau(M,w,r){teil(V.box,M,0,0.09,0,0.11,0.18,0.075,w.farbe);etik(M,0,0.09,0.0385,0.1,0.15,r);}},
  klopapier:{w:0.23,h:0.23,d:0.12,bau(M,w,r){teil(V.box,M,0,0.115,0,0.23,0.23,0.115,'#F4F7FA');for(const x of [-0.057,0.057])teil(V.zyl,M,x,0.231,0,0.05,0.004,0.05,'#E3E8EE');etik(M,0,0.12,0.058,0.2,0.14,r);}},
  spueli:{w:0.075,h:0.25,d:0.045,bau(M,w,r){teil(V.box,M,0,0.1,0,0.07,0.2,0.04,w.farbe);teil(V.kegel,M,0,0.215,0,0.025,0.03,0.018,w.farbe);teil(V.zyl,M,0,0.24,0,0.01,0.025,0.01,w.akzent);etik(M,0,0.1,0.0205,0.06,0.12,r);}},
  karte:{w:.12,h:.19,d:.035,bau(M,w,r){
   teil(V.box,M,0,.095,-.014,.12,.19,.006,w.farbe);
   teil(V.box,M,0,.18,-.010,.029,.006,.003,'#293635');
   // Crop the printed brand from the label. The actual contents sit on the card.
   etik(M,0,.154,-.009,.109,.032,[r[0],r[3]-(r[3]-r[1])*.25,r[2],r[3]]);
   teil(V.box,M,0,.071,-.009,.109,.116,.003,'#EFF0E7');
   const colors=['#dd443e','#ebae23','#3486b3','#57ad81','#ce5080','#7952ac'];
   if(w.id==='batteries'){
    for(let i=0;i<4;i++){
     const x=(i-1.5)*.024;
     teil(V.zyl,M,x,.066,.004,.011,.078,.011,'#252933');
     teil(V.zyl,M,x,.111,.004,.011,.018,.011,'#dc863d');
     teil(V.zyl6,M,x,.122,.004,.005,.004,.005,'#dbe1e6');
     teil(V.box,M,x,.084,.015,.013,.012,.001,w.akzent);
     teil(V.box,M,x,.109,.015,.01,.002,.001,'#422a1b');
     teil(V.box,M,x,.109,.015,.002,.01,.001,'#422a1b');
    }
   }else if(w.id==='candles'){
    colors.forEach((f,i)=>{
     const x=(i-2.5)*.016;
     teil(V.zyl6,M,x,.069,.001,.005,.087,.005,f);
     teil(V.zyl6,M,x,.116,.001,.001,.009,.001,'#6a4330');
     for(let j=0;j<4;j++)teil(V.box,M,x,.04+j*.018,.006,.011,.002,.001,'#fffada',0,0,.45);
    });
   }else if(w.id==='toothbrush'){
    teil(V.box,M,0,.059,0,.016,.093,.01,'#058c90');
    teil(V.box,M,0,.043,.006,.01,.044,.004,'#abdc75');
    teil(V.box,M,0,.11,0,.016,.031,.011,'#0eb298');
    for(let j=0;j<6;j++)teil(V.box,M,0,.098+j*.0046,.011,.014,.003,.012,j%2?'#a6dcfc':'#f9fcff');
   }else{
    colors.forEach((f,i)=>{
     const x=(i%3-1)*.034,y=.047+Math.floor(i/3)*.052;
     teil(V.kugel0,M,x,y,.002,.017,.024,.01,f);
     teil(V.kegel,M,x,y-.02,.001,.006,.011,.004,f);
    });
   }
   teil(V.box,M,0,.007,-.009,.116,.008,.003,w.akzent);
  }},
  tube:{w:0.05,h:0.19,d:0.045,bau(M,w,r){teil(V.box,M,0,0.095,0,0.05,0.19,0.044,w.farbe);etik(M,0,0.1,0.0225,0.046,0.15,r);}},
  seife:{w:0.095,h:0.06,d:0.055,stapel:3,bau(M,w,r){teil(V.box,M,0,0.03,0,0.095,0.06,0.055,w.farbe);etik(M,0,0.03,0.028,0.085,0.05,r);}},
  shampoo:{w:0.09,h:0.23,d:0.06,bau(M,w,r){teil(V.zyl,M,0,0.095,0,0.043,0.19,0.028,w.farbe);teil(V.zyl,M,0,0.205,0,0.022,0.035,0.016,w.akzent);etik(M,0,0.095,0.029,0.06,0.11,r);}},
  butter:{w:0.12,h:0.05,d:0.075,stapel:3,bau(M,w,r){teil(V.box,M,0,0.025,0,0.12,0.05,0.075,w.farbe);etik(M,0,0.025,0.038,0.11,0.044,r);}},
  kaese:{w:0.14,h:0.1,d:0.09,stapel:2,bau(M,w){teil(V.keil,M,0,0.035,0,0.07,0.085,0.07,w.farbe,Math.PI/2,0,Math.PI);for(const [x,y] of [[-0.02,0.045],[0.022,0.03],[0.003,0.012],[-0.035,0.015]])teil(V.kugel0,M,x,y,0.043,0.009,0.009,0.004,w.akzent);}},
  becher:{w:0.08,h:0.08,d:0.08,stapel:2,bau(M,w,r){teil(V.becher,M,0,0.035,0,0.036,0.07,0.036,w.farbe);teil(V.zyl,M,0,0.072,0,0.038,0.006,0.038,w.akzent);etikR(M,0.035,0.034,0.04,r);}},
  eier:{w:0.16,h:0.13,d:0.12,bau(M,w,r){teil(V.box,M,0,0.018,0.01,0.15,0.035,0.1,w.farbe);for(let i=0;i<3;i++)for(let j=0;j<2;j++)teil(V.kugel,M,-0.045+i*0.045,0.046,-0.012+j*0.044,0.02,0.027,0.02,(i+j)%2?'#F3E6D3':'#D9B48F');teil(V.box,M,0,0.085,-0.045,0.15,0.1,0.008,w.farbe,-0.2);etik(M,0,0.09,-0.039,0.13,0.07,r);}},
  flach:{w:.15,h:.035,d:.11,stapel:4,bau(M,w,r){
   teil(V.box,M,0,.01,0,.15,.02,.11,'#e6ddd1');
   for(const z of [-.052,.052])teil(V.box,M,0,.023,z,.15,.02,.006,w.farbe);
   if(w.id==='sausages'){
    for(let j=0;j<5;j++)teil(V.zyl6,M,0,.022,(j-2)*.018,.009,.135,.009,j%2?'#cd8267':'#bd6f56',0,0,Math.PI/2);
   }else for(let j=0;j<3;j++)teil(V.zyl,M,(j-1)*.029,.021+j*.004,0,.04,.004,.046,'#f49fa0');
   teil(V.box,M,-.031,.033,0,.047,.003,.108,w.farbe);
   ET.add(V.ebene,BASIS.clone().multiply(mat(-.031,.035,0,.045,.089,1,-Math.PI/2)),'#fff',r);
   etik(M,0,.017,.0555,.14,.03,r);
  }},
  eisbox:{w:0.17,h:0.115,d:0.12,stapel:2,bau(M,w,r){teil(V.box,M,0,0.05,0,0.17,0.1,0.12,w.farbe);teil(V.box,M,0,0.105,0,0.175,0.014,0.125,w.akzent);etik(M,0,0.05,0.0605,0.15,0.08,r);}},
  pizza:{w:0.26,h:0.26,d:0.04,bau(M,w,r){teil(V.box,M,0,0.13,0,0.26,0.26,0.035,w.farbe);etik(M,0,0.13,0.018,0.24,0.24,r);}},
  /* Backwaren ohne Verpackung */
  brot:{w:0.25,h:0.13,d:0.13,stapel:2,bau(M,w,_,k){
   teil(V.loaf,M,0,.054,0,.122,.078,.064,null);
}},
  broetchen:{w:0.1,h:0.06,d:0.1,stapel:3,bau(M,w,_,k){teil(V.kugel,M,0,0.03,0,0.05,0.032,0.045,w.farbe);teil(V.box,M,0,0.058,0,0.05,0.006,0.008,'#E8C28A',0,0.4+k*0.3);teil(V.box,M,0,0.058,0,0.008,0.006,0.04,'#E8C28A',0,0.4+k*0.3);
   for(let i=0;i<4;i++)teil(V.kugel0,M,-0.02+i*0.013,0.06,0.012-(i%2)*0.02,0.006,0.002,0.006,'#F4EFE6');}},
  kuchen:{w:0.23,h:0.12,d:0.23,bau(M,w){teil(V.zyl,M,0,0.04,0,0.105,0.08,0.105,'#B9783F');teil(V.zyl,M,0,0.085,0,0.107,0.018,0.107,w.farbe);for(let i=0;i<6;i++){const a=i*Math.PI/3;teil(V.kugel0,M,Math.cos(a)*0.07,0.1,Math.sin(a)*0.07,0.012,0.012,0.012,w.akzent);}teil(V.zyl,M,0,0.115,0,0.004,0.04,0.004,'#FFFFFF');}},
  donut:{w:0.11,h:0.04,d:0.11,stapel:3,bau(M,w,_,k){teil(V.ring,M,0,0.018,0,0.04,0.04,0.04,w.farbe,Math.PI/2);teil(V.ring,M,0,0.026,0,0.04,0.04,0.025,w.akzent,Math.PI/2);
   const st=['#FFFFFF','#4FC3F7','#FFD54F','#81C784','#BA68C8'];for(let i=0;i<10;i++){const a=i*0.63+k;teil(V.box,M,Math.cos(a)*0.04,0.037,Math.sin(a)*0.04,0.008,0.003,0.003,st[i%5],0,a*2);}}},
  croissant:{w:0.15,h:0.05,d:0.09,stapel:3,bau(M,w){const gr=[0.014,0.022,0.03,0.022,0.014];for(let i=0;i<5;i++){const a=-1.0+i*0.5,r=gr[i];
   teil(V.kugel,M,Math.sin(a)*0.05,r*0.85,0.02-Math.cos(a)*0.03,r*1.25,r*0.9,r,i%2?w.akzent:w.farbe,0,a);}}},
  /* Obst und Gemuese (fuer Kisten) */
  kugel:{r:.042,bau(M,w,_,k){
   const apple=w.id==='apple',orange=w.id==='oranges';
   const geo=apple?V.apple:schoen?V.orange:V.kugel,base=mischen(w.farbe,w.akzent,k%5*.13);
   const start=S.c.length;
   teil(geo,M,0,0,0,.041+.001*(k%3),orange?.042:.039,.042,base);
   // Blush, stem dimples and fine surface variation in local coordinates.
   const pos=geo.attributes.position;
   for(let i=0;i<pos.count;i++){
    const j=start+i*3,x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const sun=.88+.16*y+.05*Math.sin(50*x+15*y+57*z+k);
    S.c[j]*=sun;S.c[j+1]*=sun*(apple?1+.7*Math.sin(5*x+k):1);S.c[j+2]*=sun;
   }
   if(!orange||k%3===0){
    teil(V.zyl6,M,0,.038,0,.003,apple?.023:.007,.003,apple?'#674122':'#57813C',0,0,-.17);
    if(k%2===1||!apple)teil(V.kugel0,M,.013,.043,0,.017,.003,.008,'#678D29',.2,.1,.38);
   }
  }},
  zitrone:{r:0.035,bau(M,w){teil(V.kugel,M,0,0,0,0.045,0.033,0.034,w.farbe);for(const sx of [-1,1])teil(V.kugel,M,sx*0.044,0,0,0.009,0.009,0.009,w.akzent);}},
  banane:{r:0.072,bau(M,w,_,k){const lage=BASIS.clone().multiply(mat(-0.05,0.0,0,1,1,1,-1.25+(k%2)*0.2,0,0));for(let i=0;i<5;i++){const d=i-2;S.add(V.banane,lage.clone().multiply(mat(0,Math.abs(d)*0.006,d*0.022,1,1,1,d*0.1,d*0.12+(k%3-1)*0.05,0.05)),null);}
   S.add(V.zyl,lage.clone().multiply(mat(-0.004,0.004,0,0.012,0.03,0.022,0,0,Math.PI/2)),'#6B6A2E');S.add(V.zyl,lage.clone().multiply(mat(-0.022,0.01,0,0.006,0.03,0.006,0,0,1.2)),'#5A4A2A');}},
  traube:{r:0.075,bau(M,w,_,k){let n=0;for(let lage=0;lage<2;lage++)for(let row=0;row<5-lage;row++){const breit=5-row-lage;for(let c=0;c<breit;c++){const x=-0.06+row*0.026+lage*0.013,z=(c-(breit-1)/2)*0.021;
    teil(V.kugel,M,x,0.014+lage*0.019+((c+row)%2)*0.005,z,0.0125,0.0125,0.0125,(n++)%3?w.farbe:w.akzent);}}
   teil(V.zyl,M,-0.075,0.03,0,0.003,0.035,0.003,'#6B5A2E',0,0,Math.PI/2);}},
  schale:{r:0.07,bau(M,w){teil(V.box,M,0,0.003,0,0.12,0.006,0.1,'#58B368');for(const [x,z,sx,sz] of [[0,0.05,0.12,0.004],[0,-0.05,0.12,0.004],[0.06,0,0.004,0.1],[-0.06,0,0.004,0.1]])teil(V.box,M,x,0.022,z,sx,0.04,sz,'#58B368');
   for(let i=0;i<8;i++){const x=-0.04+(i%4)*0.027,z=-0.022+Math.floor(i/4)*0.044,y=0.03+(i%2)*0.006;teil(V.berry,M,x,y,z,.014,.021,.014,w.farbe,.34,i);teil(V.spitz,M,x+0.006,y+0.014,z,0.015,0.006,0.015,'#2E8B3A',0.5,i);}}},
 };
 let BASIS=null;
 function teil(geo,M,x,y,z,sx,sy,sz,farbe,rx,ry,rz){S.add(geo,BASIS.clone().multiply(mat(x,y,z,sx,sy,sz,rx,ry,rz)),farbe);}
 /* Etikett um die vordere Haelfte einer runden Ware gelegt */
 function etikR(M,y,r,h,rect){if(rect)ET.add(V.etikettRund,BASIS.clone().multiply(mat(0,y,0,r*1.012,h,r*1.012)),'#FFFFFF',rect);
  if(schoen&&rect)ET.add(V.etikettRund,BASIS.clone().multiply(mat(0,y,0,r*1.013,h,r*1.013,0,Math.PI)),'#FFFFFF',back);}
 function etik(M,x,y,z,w,h,rect){if(rect&&w>0)ET.add(V.ebene,BASIS.clone().multiply(mat(x,y,z,w,h,1)),'#FFFFFF',rect);}
 function ware(w,x,y,z,ry,k,rx){const f=F[w.form];BASIS=mat(x,y,z,1,1,1,0,ry,0);if(rx)BASIS.multiply(mat(0,0,0,1,1,1,rx,0,0));f.bau(BASIS,w,etikett[w.id],k||0);
  if(schoen&&carton.has(w.form)){
   const depth=({pizza:.035,karte:.03,flach:.034,sack:.06,tuete:.066})[w.form]||f.d;
   if(['muesli','teebox','nudeln','mehl'].includes(w.form)){
    for(const side of [-1,1])ET.add(V.ebene,BASIS.clone().multiply(mat(side*(f.w/2+.0005),.44*f.h,0,depth*.72,.57*f.h,1,0,side*Math.PI/2)),'#fff',back);
   }
   ET.add(V.ebene,BASIS.clone().multiply(mat(0,.46*f.h,-depth/2-.0006,f.w*.72,f.h*.68,1,0,Math.PI)),'#FFFFFF',back);
  }
 }
 const blick=(nx,nz)=>Math.atan2(nx,nz);   // +z auf (nx,nz) drehen

 /* Preisschild an Stelle (x,y,z), schaut nach (nx,nz) */
 function preisschild(w,x,y,z,nx,nz,b=0.3,h=0.13){
  const ry=blick(nx,nz);x+=nx*.018;z+=nz*.018;
  S.add(V.box,mat(x-nx*.006,y,z-nz*.006,b+.015,h+.014,.008,0,ry),'#263A45');
  TAG_L.add(V.ebene,mat(x,y,z,b,h,1,0,ry,0),'#FFFFFF',tagL[w.id]);TAG_P.add(V.ebene,mat(x,y,z,b,h,1,0,ry,0),'#FFFFFF',tagP[w.id]);
 }

 /* Waren entlang einer Regalseite auf mehreren Boeden aufstellen */
 const OFFEN=new Set(['brot','broetchen','kuchen','donut','croissant']);
 const RUND=new Set(['flasche','milch','dose','konserve','flachdose','glas','ketchup','becher','shampoo','eisbox']);
  // Keep draw calls batched. Only rewrite the vertex ranges of picked units.
 const stock=new Map();
 function record(w,score,build){
  const first=S.p.length,label=ET.p.length;
  build();
  if(!stock.has(w.id))stock.set(w.id,[]);
  stock.get(w.id).push({score,parts:[[S,first,S.p.length],[ET,label,ET.p.length]]});
 }
 function syncStock(cart){
  for(const [id,slots] of stock){
   const count=cart?.[id]||0;
   if(slots.count===count)continue;
   slots.forEach(({parts},i)=>{
    if((i<count)===(i<slots.count))return;
    for(const part of parts){
     const [attribute,start,end]=part;
     if(i<count){
      part[3]=attribute.array.slice(start,end);
      attribute.array.fill(0,start,end);
     }else attribute.array.set(part[3],start);
     attribute.addUpdateRange(start,end-start);attribute.needsUpdate=true;
    }
   });
   slots.count=count;
  }
 }
 function reihe(p,w,boeden,tiefe,frontXZ,maxZahl){
  const f=F[w.form],n=[p.nx,p.nz],ry=blick(p.nx,p.nz);
  const len=p.b-p.a-0.14,zahl=Math.max(1,Math.min(maxZahl||14,Math.floor(len/(f.w+0.025))));
  const ab=len/zahl;
  for(const y of boeden){
   {const tief=Math.min(0.56,tiefe>0.3?f.d*2+0.08:f.d+0.06),m2=(p.a+p.b)/2;
    if(p.seite.achse==='z')KONTAKT.add(V.ebene,mat(frontXZ-n[0]*(tief/2+0.01),y+0.003,m2,tief,len+0.06,1,-Math.PI/2,0,0),'#FFFFFF',[0,0,1,1]);
    else KONTAKT.add(V.ebene,mat(m2,y+0.003,frontXZ-n[1]*(tief/2+0.01),len+0.06,tief,1,-Math.PI/2,0,0),'#FFFFFF',[0,0,1,1]);}
   for(let i=0;i<zahl;i++){
    const t=p.a+0.07+ab*(i+0.5);
    for(let s=0;s<(f.stapel||1);s++){
     const yy=y+s*(f.h+0.004);
     /* vorne: echte Ware */
     const X=p.seite.achse==='z'?frontXZ-n[0]*(f.d/2+0.03):t,Z=p.seite.achse==='z'?t:frontXZ-n[1]*(f.d/2+0.03);
     /* Unordnung wie im echten Laden: Luecken, schief, nach hinten gerutscht, umgefallen */
     const h=Math.abs(Math.floor(Math.sin(i*12.9898+y*78.233+p.a*37.719+s*3.1)*43758.5453))%97;
     if(h<7&&zahl>2&&i!==Math.floor(zahl/2))break;
     const um=s===0&&!f.stapel&&h>=7&&h<9&&f.h>f.d*1.4;
     const rueck=!f.stapel&&h%5===0?.016:0;
     const Xr=p.seite.achse==='z'?X-n[0]*rueck:X,Zr=p.seite.achse==='z'?Z:Z-n[1]*rueck;
     record(w,Math.abs(yy-1.36)*20+Math.abs(i-Math.floor(zahl/2))-s*3,()=>{
     if(um)ware(w,Xr-(p.seite.achse==='z'?n[0]*0.02:0),yy+f.d/2,Zr-(p.seite.achse==='z'?0:n[1]*0.02),ry,i,-Math.PI/2);
     else ware(w,Xr,yy,Zr,ry+((h%9)-4)*0.028,i);});
     /* Auch die zweite Reihe traegt Etiketten. */
     if(tiefe>0.3&&!um){const X2=p.seite.achse==='z'?X-n[0]*(f.d+0.02):X,Z2=p.seite.achse==='z'?Z:Z-n[1]*(f.d+0.02);
      if(OFFEN.has(w.form)||(schoen&&f.d*2+.05<tiefe))ware(w,X2,yy,Z2,ry,i+3);
      else if(RUND.has(w.form))S.add(V.zyl,mat(X2,yy+f.h*0.45,Z2,f.w*0.47,f.h*0.9,f.d*0.47,0,ry,0),w.farbe);
      else S.add(V.box,mat(X2,yy+f.h*0.45,Z2,f.w*0.95,f.h*0.9,f.d,0,ry,0),w.farbe);}
    }
   }
  }
 }

 /* ===== Gondeln (Regale in der Mitte) ===== */
 const lochblech=new Sammler();
 const BOEDEN=[0.12,0.55,0.98,1.41];
 for(const gx of welt.GONDEL){
  const bseite=welt.SEITEN.find(q=>q.ort==='baeckerei'&&q.achse==='z'&&(q.x1===gx-welt.GT&&q.x2===gx||q.x1===gx&&q.x2===gx+welt.GT)),holz=!!bseite;
  const x1=gx-welt.GT,x2=gx+welt.GT,z1=welt.GZ1,z2=welt.GZ2,H=welt.GH;
  S.quader(x1+0.03,0,z1,x2-0.03,0.12,z2,'#46515B');                                  // Sockel
  S.quader(gx-.03,.12,z1,gx+.03,H,z2,'#77838D');
  for(const sx of [-1,1]){
   const x=gx+sx*welt.GT;
   if(!holz)for(let j=0;j<BOEDEN.length;j++){
    const unten=BOEDEN[j],oben=BOEDEN[j+1]||H;
    lochblech.add(V.ebene,mat(gx+sx*.034,(oben+unten)/2,(z1+z2)/2,z2-z1,oben-unten,1,0,sx*Math.PI/2),'#fff',[0,0,22,1]);
   }
   for(const y of [...BOEDEN,H]){
    const leiste=holz?'#865333':'#455A66';
    if(schoen){
     S.quader(x-.017,y-.074,z1,x+.017,y-.066,z2,'#202E34');
     S.quader(x-.016,y-.008,z1,x+.016,y-.003,z2,'#DBE3DF');
     for(let z=z1+.27;z<z2;z+=.9){
      S.quader(x-.015,y-.06,z-.012,x+.015,y-.011,z+.012,'#172831');
      S.add(V.zyl6,mat(x+sx*.016,y-.034,z,.007,.004,.007,0,0,Math.PI/2),'#CDDBDD');
     }
    }
    S.quader(x-.011,y-.029,z1,x+.011,y-.002,z2,leiste);
    S.quader(x-.009,y-.066,z1,x+.009,y-.059,z2,'#AEBAC0');
    if(y>.2)LEUCHT.quader(x-sx*.108,y-.039,z1,x-sx*.064,y-.033,z2,holz?'#FFE0A6':'#FFF9E5');
   }
   for(let j=0;j<=5;j++){
    const z=z1+(z2-z1)*j/5;
    S.quader(x-sx*.41,.12,z-.022,x-sx*.32,H,z+.022,'#B3BAC1');
    for(const y of BOEDEN.slice(1))S.quader(x-sx*.36,y-.079,z-.014,x-sx*.08,y-.031,z+.014,'#8E989D');
   }
   HOLZ.add(V.ebene,mat(x+sx*.023,H+.286,(z1+z2)/2,z2-z1,.075,1,0,sx*Math.PI/2),'#FFFFFF','welt');
  }                                   // Rueckwand
  for(const y of BOEDEN.slice(1)){
   S.quader(x1+0.02,y-0.03,z1,x2-0.02,y,z2,holz?'#C9A27A':'#DADDE0');
   S.quader(x1,y-0.075,z1,x1+0.02,y,z2,'#33404A');S.quader(x2-0.02,y-0.075,z1,x2,y,z2,'#33404A');   // Preisleiste
  }
  S.quader(x1+0.02,H-0.02,z1,x2-0.02,H,z2,'#E6E8EA');
  /* Kopfenden */
  for(const zz of [z1,z2]){const s=zz===z1?-1:1;S.quader(x1,0,zz,x2,H+0.05,zz+s*0.05,'#0F3B2E');}
  /* Seitenblenden oben in der Abteilungsfarbe */
  for(const s of welt.SEITEN.filter(s=>s.achse==='z'&&(s.x1===x1||s.x2===x2)&&s.a===z1)){
   const fx=s.nx>0?x2:x1;S.quader(Math.min(fx,fx+s.nx*0.02),H,z1,Math.max(fx,fx+s.nx*0.02),H+0.32,z2,FARBE[s.ort]);
   if(schoen){
    for(let z=z1+.35;z<z2;z+=1.8){
     S.quader(fx-.024,H+.008,z,fx+.024,H+.31,z+.008,'#324641');
    }
    for(const y of [H+.015,H+.308])S.quader(fx-.025,y,z1,fx+.025,y+.009,z2,'#EDE4CB');
   }
   for(const zm of [z1+2.75,z2-2.75])schildFlaeche(ortSchild[s.ort],fx+s.nx*0.045,H+0.16,zm,1.1,0.28,blick(s.nx,0));
  }
  if(holz){const sx=bseite.nx;S.quader(gx+sx*0.03,0.12,z1,gx+sx*0.05,H,z2,'#B8874F');HOLZ.add(V.ebene,mat(gx+sx*0.056,(0.12+H)/2,(z1+z2)/2,z2-z1,H-0.12,1,0,sx*Math.PI/2,0),'#FFFFFF','welt');}
 }
 const blech=leinwand(128,128,(g,w,h)=>{
  const v=g.createLinearGradient(0,0,0,h);
  v.addColorStop(0,'#536171');v.addColorStop(.42,'#ADB7B9');v.addColorStop(.85,'#A9B2B1');v.addColorStop(1,'#6B7478');
  g.fillStyle=v;g.fillRect(0,0,w,h);
  for(let i=0;i<8;i++)for(let j=0;j<7;j++){
   g.fillStyle='#455461';g.beginPath();g.arc(i*16+8,j*17+10,1.65,0,7);g.fill();
  }
 });
 scene.add(lochblech.mesh(glanz({map:blech})));
 /* Gangschilder, von beiden Seiten lesbar */
 for(const a of welt.GAENGE){
  S.quader(a.x-0.01,2.9,9.5-0.01,a.x+0.01,DECKE,9.5+0.01,'#6E7880');
  for(const s of [-1,1])schildFlaeche(gangSchild[a.nr],a.x,2.62,9.5+s*0.035,1.9,0.5,s>0?0:Math.PI);
  S.quader(a.x-0.97,2.35,9.5-0.012,a.x+0.97,2.88,9.5+0.012,'#0F3B2E');
 }

 /* ===== Waren platzieren ===== */
 const produceShade=new Sammler();
 function produceTray(p,w,xa,xb,y){
  const id=w.id,d=vegetables[id],model=crop(id);
  const mid=(p.a+p.b)*.5,depth=xb-xa-.12,width=p.b-p.a-.274;
  const side=p.seite.art==='insel'&&xa<5?-1:1;
  const angle=-side*(p.seite.art==='insel'?.208:.12);
  const pivot=mat((xa+xb)/2,y+.5*depth*Math.abs(Math.sin(angle))-.032,mid,1,1,1,0,0,angle);
  const box=(x,h,z,b,t,l,c)=>S.add(V.box,pivot.clone().multiply(mat(x,h,z,b,t,l)),c);
  // A sloping felt-lined tray, with a timber lip, mitred dividers and end caps.
  box(0,-.077,0,depth+.024,.15,width+.016,'#372e1c');
  box(0,-.002,0,depth,.006,width,id==='potatoes'?'#573923':'#536238');
  for(const s of [-1,1]){
   box(0,-.025,s*(width/2+.011),depth+.034,.16,.022,'#946036');
   box(0,.055,s*(width/2+.011),depth+.035,.012,.026,'#d7a35a');
   box(s*(depth/2+.01),-.012,0,.022,.123,width,'#ad7542');
   box(s*(depth/2+.01),.05,0,.026,.008,width,'#e1ac68');
  }
  const rng=L.zufall(3187+Math.round(xa*121+mid*88));
  const nx=Math.max(1,Math.floor(depth/d.x+.22)),nz=Math.max(1,Math.floor(width/d.z+.25));
  const dx=depth/nx,dz=width/nz,slots=[],long=d.x>.25;
  const plant=(i,j,top)=>{
   const x=(i+.5-nx/2+(rng()-.5)*.11)*dx;
   const z=(j+.5-nz/2+(rng()-.5)*.11)*dz;
   if(!top)produceShade.add(V.ebene,pivot.clone().multiply(mat(x,.004,z,dx*1.45,dz*1.45,1,-Math.PI/2)),'#fff',[0,0,1,1]);
   const turn=long&&rng()<(id==='cucumber'?.5:top?.78:.19);
   const spin=long?(side>0?0:Math.PI)+(turn?Math.PI:0)+(rng()-.5)*(top?.48:.23):rng()*6.28;
   const size=(.89+.15*rng())*Math.min(1.05,dx/d.x,dz/d.z);
   const height=top?(id==='tomatoes'?.066:id==='potatoes'?.06:.056):.001;
   const m=mat(x,height,z,size*(.96+.07*rng()),size*(.92+.19*rng()),size);
   m.multiply(mat(0,0,0,1,1,1,(rng()-.5)*.25,spin,(rng()-.5)*(long?.07:.42)));
   const score=top?4:0;
   slots.push({m:pivot.clone().multiply(m),score:score+side*x-Math.abs(z)*.32,tint:new THREE.Color().setRGB(.83+rng()*.26,.78+rng()*.3,.8+rng()*.17)});
  };
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)plant(i,j,false);
  if(id!=='lettuce'){
   for(let i=0;i<nx-1;i++)for(let j=0;j<nz-1;j++){
    const chance=(long?1:.88)-.52*Math.abs(2*(j+1)/nz-1);
    if(rng()<chance)plant(i+(long?.12+.35*rng():.5),j+.5,true);
   }
  }
  // Remove upper items first, without changing the positions of their neighbours.
  slots.sort((a,b)=>a.score-b.score);
  const batch=new THREE.InstancedMesh(model.far,model.material,slots.length);
  slots.forEach(({m,tint},i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,tint);});
  batch.computeBoundingSphere();batch.boundingSphere.radius+=.2;
  scene.add(batch);
  if(!lots.has(id))lots.set(id,[]);
  lots.get(id).push({batch,model,size:slots.length,x:(xa+xb)/2,z:mid});
 }
 function displayProduce(st){
  for(const [id,trays] of lots){
   const count=st.cart?.[id]||0;
   for(const [i,t] of trays.entries()){
    const close=(st.views||[st]).some(v=>Math.hypot(v.x-t.x,v.z-t.z)<3.15);
    t.batch.geometry=close&&schoen?t.model.near:t.model.far;
    t.batch.count=t.size-Math.min(t.size,Math.floor((count+trays.length-1-i)/trays.length));
   }
  }
 }

 const regale=[];
 for(const p of welt.plaetze){
  S=new Sammler();
  const w=welt.byId[p.id],s=p.seite,mitte=(p.a+p.b)/2;
  if(s.art==='regal'||s.art==='holz'){
   const front=s.nx>0?s.x2:s.x1;
   reihe(p,w,BOEDEN,welt.GT,front,14);
   preisschild(w,front+s.nx*0.012,BOEDEN[2]-0.045,mitte,s.nx,0);
  }else if(s.art==='kuehl'||s.art==='tiefkuehl'){
   const tief=s.art==='kuehl'?BOEDEN.map(y=>y+0.03):[0.15,0.58,1.01,1.44];
   const front=s.achse==='x'?s.z2-0.12:(s.nx<0?s.x1+0.12:s.x2-0.12);
   reihe(p,w,tief,0.6,front,12);
   if(s.achse==='x')preisschild(w,mitte,tief[2]-0.045,front+0.012,0,1);
   else preisschild(w,front+s.nx*0.012,tief[2]-0.045,mitte,s.nx,0);
  }else if(s.art==='kisten'||s.art==='insel'){
   kisten(p,w);
  }
  // Sichtbarkeit je Fach statt fuer den gesamten Markt berechnen.
  if(S.p.length){
   // The rear of each shelf is shaded by the row above.
   if(schoen&&s.art==='regal'){
    for(let i=0;i<S.p.length;i+=3){
     const depth=Math.abs(S.p[i]-(s.nx>0?s.x2:s.x1));
     const light=1.09-.54*Math.min(1,depth/.5);
     for(let j=0;j<3;j++)S.c[i+j]*=light;
    }
   }
   const fach=S.mesh(productMaterial(w));fach.receiveShadow=studio;
   if(s.art==='regal'||s.art==='holz')regale.push({fach,s});
   scene.add(fach);
  }
  S=S0;
 }

 /* Obst- und Gemuesekisten: Holzkisten, gefuellt */
 function kisten(platz,w){
  const p=platz.seite.art==='insel'?{...platz,a:platz.a-.088,b:platz.b+.088}:platz;
  const s=p.seite,f=F[w.form],mitte=(p.a+p.b)/2,breit=p.b-p.a-0.2;
  const stufen=s.art==='kisten'?[[s.x2-0.55,s.x2,0.55],[s.x1+0.1,s.x2-0.55,0.95]]:[[s.x1,(s.x1+s.x2)/2,0.8],[(s.x1+s.x2)/2,s.x2,0.8]];
  for(const [xa,xb,y] of stufen){
   S.quader(xa+0.02,0,p.a+0.1,xb-0.02,y-0.12,p.b-0.1,'#8A6A47');                    // Unterbau
   S.quader(xa+0.02,y-0.12,p.a+0.1,xb-0.02,y-0.1,p.b-0.1,'#A47A4E');
   for(const [za,zb] of [[p.a+0.1,p.a+0.13],[p.b-0.13,p.b-0.1]])S.quader(xa+0.02,y-0.1,za,xb-0.02,y+0.02,zb,'#C08A55');
   for(const xx of [xa+0.02,xb-0.05])S.quader(xx,y-0.1,p.a+0.1,xx+0.03,y+0.02,p.b-0.1,'#C08A55');
   for(const sign of [-1,1]){
    const x=sign===1?xb-.019:xa+.019;
    HOLZ.add(V.ebene,mat(x,y*.5,mitte,breit,y,1,0,sign*Math.PI/2),'#FFF6ED','welt');
    for(const zz of [p.a+.16,p.b-.16]){
     S.quader(x-.012,.04,zz-.034,x+.012,y+.03,zz+.034,'#6B442E');
     for(const yy of [.103,y-.046])S.add(V.zyl6,mat(x+sign*.014,yy,zz,.009,.009,.009,0,0,Math.PI/2),'#E6D6B2');
    }
    for(let yy=.13;yy<y-.03;yy+=.137)S.quader(x-.004,yy,p.a+.1,x+.004,yy+.005,p.b-.1,'#603C25');
    S.quader(x-.012,.012,p.a+.1,x+.012,.066,p.b-.1,'#36291E');
   }
   if(vegetables[w.id]){produceTray(p,w,xa,xb,y);continue;}
   const nx=Math.max(1,Math.floor((xb-xa-0.12)/(f.r*2.1))),nz=Math.max(1,Math.floor((breit-0.06)/(f.r*2.1)));
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const X=xa+0.07+(i+0.5)*(xb-xa-0.14)/nx,Z=p.a+0.13+(j+0.5)*(breit-0.06)/nz;
    const r=.93+zufall()*.12;
    const huegel=.038*Math.sin(Math.PI*(j+.5)/nz)*Math.sin(Math.PI*(i+.5)/nx);
    BASIS=mat(X+(zufall()-.5)*.014,y-.047+f.r*.5+huegel+zufall()*.013,Z+(zufall()-.5)*.014,r,r,r,
     (zufall()-.5)*.34,zufall()*Math.PI*2,(zufall()-.5)*.26);
    record(w,Math.abs(j-nz/2)+nx-i,()=>f.bau(BASIS,w,null,i+j));
   }
  }
  /* Preisschild am Stab */
  if(s.art==='kisten'){S.quader(s.x2-0.02,0.4,mitte-0.01,s.x2,0.72,mitte+0.01,'#6E7880');preisschild(w,s.x2+0.012,0.72,mitte,1,0);}
  else{for(const sx of [-1,1]){const xx=sx<0?s.x1:s.x2;preisschild(w,xx+sx*0.012,0.6,mitte,sx,0,0.36,0.15);}}
 }
 /* Aufhaengung, Rueckwand und Marktleuchten */
 const obstTafel=new Atlas(1024,512),rahmen=new Sammler();
 for(const platz of welt.plaetze.filter(p=>p.seite.art==='kisten')){
  const z=(platz.a+platz.b)/2,breite=platz.b-platz.a-.06;
  HOLZ.add(V.ebene,mat(.058,1.54,z,breite,.74,1,0,Math.PI/2),'#EEE5D9','welt');
  const w=welt.byId[platz.id];
  const rect=obstTafel.add(480,160,(g,b,h)=>{
   g.fillStyle='#153B33';g.fillRect(0,0,b,h);
   g.strokeStyle='#C9BA82';g.lineWidth=2;g.strokeRect(8,8,b-16,h-16);
   for(const s of [-1,1]){
    g.save();g.translate(b/2+s*139,h/2);g.scale(s,1);
    g.strokeStyle='#9DB882';g.lineWidth=3;g.beginPath();g.moveTo(-44,28);g.quadraticCurveTo(8,30,51,-36);g.stroke();
    for(let i=0;i<6;i++){
     g.fillStyle=i%2?'#729972':'#C4CA8E';g.beginPath();
     g.ellipse(-31+i*14,18-i*i*1.7+(i%2?13:-12),17,6,i%2?-.25:-1.45,0,7);g.fill();
    }
    g.restore();
   }
   g.textAlign='center';g.textBaseline='middle';g.font='114px '+EMOJI;g.fillText(w.emo,b/2,h/2+4);
  });
  rahmen.add(V.ebene,mat(.066,1.54,z,breite-.07,.665,1,0,Math.PI/2),'#FFFFFF',rect);
  S.add(V.zyl,mat(.86,2.77,z,.011,1.65,.011),'#34433B');
  S.add(V.kegel,mat(.86,1.983,z,.148,.135,.148),'#2F4D3D');
  LEUCHT.add(V.zyl,mat(.86,1.912,z,.14,.012,.14),'#FFF3BA');
 }
 obstTafel.malen();scene.add(rahmen.mesh(new THREE.MeshBasicMaterial({map:obstTafel.tex})));
 /* Obst-Wand: Schild und Markise */
 schildFlaeche(schild('Fresh Fruit & Veg','#2E7D32','Local and seasonal',720,150),0.04,2.68,9,3.2,0.66,Math.PI/2);
 for(let z=3;z<15;z+=1)S.add(V.box,mat(1.15,2.15,z+0.5,0.5,0.04,1.0,0,0,-0.35),z%2?'#2E9E4F':'#F4F1E6');
 /* Timber market stall with a striped canvas roof and hemmed valance. */
 const inselOrt=welt.SEITEN.find(q=>q.art==='insel').ort;
 const timber='#65402c',brass='#d6a461',pine='#184937';
 S.quader(5.04,0,5.07,5.16,inselOrt==='gemuese'?.96:.785,12.93,timber);
 for(const side of [-1,1]){
  const edge=5.1+side*1.05,end=9+side*3.95;
  S.quader(edge-.04,2.1,5,edge+.04,2.22,13,timber);
  S.quader(4,2.1,end-.04,6.2,2.22,end+.04,timber);
  for(const x of [4.05,6.15]){
   S.quader(x-.04,0,end-.04,x+.04,2.23,end+.04,timber);
   for(const h of [.09,.79,2.03])S.add(V.box,mat(x,h,end,.087,.047,.087),brass);
  }
  for(let i=0;i<24;i++){
   const z=4.92+(i+.5)*.34,c=i%2?'#fff1c8':'#307559';
   S.add(V.box,mat(5.1+side*.612,2.365,z,1.27,.033,.34,0,0,-side*.27),c);
   S.add(V.box,mat(5.1+side*1.217,2.119,z,.023,.163,.34),c);
   S.add(V.box,mat(5.1+side*1.217,2.045,z,.026,.014,.34),'#eac280');
  }
  for(let i=0;i<5;i++){
   const z=5.8+i*1.6,x=5.1+side*.64;
   S.add(V.box,mat(5.1+side*.56,2.333,z,1.17,.063,.056,0,0,-side*.27),timber);
   S.add(V.zyl,mat(x,2.18,z,.009,.29,.009),timber);
   S.add(V.zyl,mat(x,2.058,z,.045,.069,.045),brass);
   S.add(V.kegel,mat(x,1.986,z,.158,.112,.158),pine);
   S.add(V.zyl,mat(x,1.93,z,.16,.012,.16),brass);
   LEUCHT.add(V.zyl,mat(x,1.922,z,.153,.01,.153),'#fff2bb');
  }
  const z=9+side*4.095,face=side>0?0:Math.PI;
  S.add(V.box,mat(5.1,2.29,z,1.57,.412,.066),timber);
  schildFlaeche(ortSchild[inselOrt],5.1,2.29,z+side*.035,1.51,.354,face);
  for(let i=0;i<6;i++){
   HOLZ.add(V.ebene,mat(5.1,.07+i*.13,end+side*.041,2.06,.124,1,0,face),'#f1d0ad','welt');
  }
  S.add(V.box,mat(5.1,.45,end+side*.061,1.54,.409,.053),brass);
  schildFlaeche(ortSchild[inselOrt],5.1,.45,end+side*.089,1.5,.37,face);
 }
 /* ===== Kuehlregale (Norden) ===== */
 {const s=welt.SEITEN.find(s=>s.ort==='kuehl');
  S.quader(s.a,0,0,s.b,0.12,s.z2,'#46515B');S.quader(s.a,0.12,0,s.b,2.1,0.08,'#E9F3FA');
  LEUCHT.quader(s.a,2.02,0.1,s.b,2.05,s.z2-0.1,'#FFFFFF');
  GLUEH.add(V.ebene,mat((s.a+s.b)/2,1.1,s.z2+0.05,s.b-s.a,2.2,1),'#9FE3FF',[0,0,1,1]);
  for(const y of BOEDEN.slice(1).map(y=>y+0.03))S.quader(s.a,y-0.02,0.08,s.b,y,s.z2-0.12,'#C4CCD3');
  S.quader(s.a,2.1,0,s.b,2.45,s.z2,'#5DADE2');S.quader(s.a,2.1,s.z2-0.01,s.b,2.45,s.z2+0.01,'#3B8BC0');
  for(let x=s.a+3;x<s.b-1;x+=6)schildFlaeche(ortSchild.kuehl,x,2.28,s.z2+0.04,1.25,0.31,0);
  for(let x=s.a;x<=s.b+0.01;x+=1.25){S.quader(x-0.025,0.12,s.z2-0.06,x+0.025,2.1,s.z2,'#AEB7BF');if(x<s.b-0.5){KGLAS.add(V.ebene,mat(x+0.625,1.11,s.z2-0.03,1.2,1.98,1),'#FFFFFF',[0,0,1,1]);LEUCHT.quader(x+0.04,2.03,s.z2-0.012,x+1.21,2.05,s.z2-0.002,'#9FE3FF');LEUCHT.quader(x+0.04,0.16,s.z2-0.012,x+1.21,0.175,s.z2-0.002,'#9FE3FF');S.quader(x+1.1,0.85,s.z2,x+1.13,1.45,s.z2+0.04,'#7A858F');}}
  for(const x of [s.a-0.02,s.b])S.quader(x,0,0,x+0.02,2.45,s.z2,'#AEB7BF');
  /* Eckschraenke */
  S.quader(0.05,0,0.05,1.95,1.0,0.95,'#C9D2D9');S.quader(27.05,0,0.05,29.95,1.0,0.95,'#C9D2D9');
 }
 /* ===== Tiefkuehlregale (Osten) ===== */
 {const s=welt.SEITEN.find(s=>s.ort==='tiefkuehl');
  S.quader(s.x1,0,s.a,W,0.12,s.b,'#46515B');S.quader(W-0.08,0.12,s.a,W,2.1,s.b,'#E1EEF8');
  LEUCHT.quader(s.x1+0.1,2.02,s.a,W-0.1,2.05,s.b,'#EAF6FF');
  GLUEH.add(V.ebene,mat(s.x1-0.05,1.1,(s.a+s.b)/2,s.b-s.a,2.2,1,0,-Math.PI/2,0),'#9FE3FF',[0,0,1,1]);
  for(const y of [0.15,0.58,1.01,1.44])S.quader(s.x1+0.12,y-0.02,s.a,W-0.08,y,s.b,'#C4CCD3');
  S.quader(s.x1,2.1,s.a,W,2.45,s.b,'#7FA6C9');
  for(let z=s.a+2;z<s.b;z+=4)schildFlaeche(ortSchild.tiefkuehl,s.x1-0.04,2.28,z,1.25,0.31,-Math.PI/2);
  for(let z=s.a;z<=s.b+0.01;z+=1.2){S.quader(s.x1,0.12,z-0.025,s.x1+0.06,2.1,z+0.025,'#AEB7BF');if(z<s.b-0.5){KGLAS.add(V.ebene,mat(s.x1+0.03,1.11,z+0.6,1.15,1.98,1,0,Math.PI/2,0),'#FFFFFF',[0,0,1,1]);LEUCHT.quader(s.x1+0.002,2.03,z+0.04,s.x1+0.012,2.05,z+1.16,'#9FE3FF');LEUCHT.quader(s.x1+0.002,0.16,z+0.04,s.x1+0.012,0.175,z+1.16,'#9FE3FF');S.quader(s.x1-0.04,0.85,z+1.05,s.x1,1.45,z+1.08,'#7A858F');}}
  for(const z of [s.a-0.02,s.b])S.quader(s.x1,0,z,W,2.45,z+0.02,'#AEB7BF');
  S.quader(28.9,0,15.2,29.95,1.0,23.3,'#E6EAEE');S.quader(28.9,1.0,15.2,29.95,1.03,23.3,'#9AA3AB');
 }

 /* ===== Kassen ===== */
 for(const k of welt.KASSEN){
  S.quader(k.x1,0,k.z1,k.x2,0.85,k.z2,'#3A4750');S.quader(k.x1-0.02,0.85,k.z1,k.x2+0.02,0.9,k.z2,'#D5DADF');
  S.quader(k.x1+0.12,0.9,k.z1+0.1,k.x2-0.12,0.92,k.z2-1.0,'#1E2328');                // Band
  GLAS.add(V.ebene,mat(k.x1+0.45,0.921,k.z2-0.7,0.3,0.3,1,-Math.PI/2,0,0),'#9AD3F5');    // Scanner
  S.quader(k.x2,0,k.z1+1,k.x2+1.1,0.75,k.z1+1.05,'#3A4750');                         // Kabinenwand
  /* Hocker steht hinter der Kassiererin (sie arbeitet im Stehen) */
  S.add(V.zyl,mat(k.x2+0.92,0.3,k.z2-0.2,0.04,0.6,0.04),'#555F68');S.add(V.zyl,mat(k.x2+0.92,0.02,k.z2-0.2,0.18,0.04,0.18),'#555F68');S.add(V.zyl,mat(k.x2+0.92,0.62,k.z2-0.2,0.17,0.05,0.17),'#2E3A44');
  S.quader(k.x2-0.05,0.9,k.z2-0.45,k.x2+0.1,1.25,k.z2-0.3,'#2C3A44');S.quader(k.x2-0.06,1.05,k.z2-0.45,k.x2-0.05,1.23,k.z2-0.3,'#7CC4F0');
  const display=AG.add(180,160,(g,w,h)=>{
   g.fillStyle='#132F31';g.fillRect(0,0,w,h);
   g.fillStyle='#9FFACF';g.font='800 28px '+TEXT;g.textAlign='center';
   g.fillText(k.offen?'WELCOME':k.nr===2&&schoen?'BUSY':'CLOSED',w/2,58);
   g.font='600 17px '+TEXT;g.fillText('Hilltop Market',w/2,113);
   g.fillRect(18,81,144,2);
  });
  schildFlaeche(display,k.x2-.061,1.14,k.z2-.375,.15,.18,-Math.PI/2);
  S.quader(k.x1+.3,.906,k.z2-.85,k.x1+.6,.918,k.z2-.55,'#26333E');
  for(const d of [-.09,0,.09])LEUCHT.quader(k.x1+.32,.919,k.z2-.7+d,k.x1+.58,.923,k.z2-.696+d,'#E54335');
  for(const x of [k.x1+.083,k.x2-.083])S.quader(x-.029,.909,k.z1+.09,x+.029,.938,k.z2-.95,'#798488');
  /* Saeule mit Nummer und Licht */
  S.add(V.zyl,mat(k.x1+0.1,1.5,k.z1+0.1,0.025,1.2,0.025),'#6E7880');
  S.add(V.kugel,mat(k.x1+0.1,2.13,k.z1+0.1,0.07,0.07,0.07),k.offen?'#36C26A':k.nr===2&&schoen?'#FFC845':'#E04B4B');
  schildFlaeche(kasseSchild[k.nr-1],k.x1+0.45,2.55,k.z1-0.035,1.0,0.36,Math.PI);
  schildFlaeche(kasseSchild[k.nr-1],k.x1+0.45,2.55,k.z1+0.035,1.0,0.36,0);
  S.quader(k.x1-0.05,2.3,k.z1-0.01,k.x2+0.05,2.8,k.z1+0.01,'#2C3A44');
  /* Quengelware: kleines Regal am Band */
  S.quader(k.x1-0.35,0,k.z1+0.1,k.x1-0.02,1.1,k.z1+0.9,'#3A4750');
  for(let i=0;i<3;i++)for(let j=0;j<4;j++)S.quader(k.x1-0.33,0.45+i*0.22,k.z1+0.14+j*0.19,k.x1-0.27,0.6+i*0.22,k.z1+0.29+j*0.19,['#E9573F','#F6BB42','#3BAFDA','#D770AD'][(i+j)%4]);
 }
 /* Korbstapel und Blumenstand */
 for(let i=0;i<6;i++){const y=i*0.11;S.quader(0.55,y,20.8,1.45,y+0.1,21.4,'#D93B2B');S.quader(0.55,y,21.7,1.45,y+0.1,22.3,'#D93B2B');}
 S.quader(0.5,0,20.7,1.5,0.02,22.4,'#7A858F');
 {const x=26.5,z=19.5;S.quader(x,0,z,x+2,0.25,z+2,'#8A6A47');S.quader(x+0.2,0.25,z+0.2,x+1.8,0.65,z+1.8,'#A47A4E');
  const bl=['#E9573F','#F6BB42','#D770AD','#FFFFFF','#967ADC'];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const X=x+0.4+i*0.4,Z=z+0.4+j*0.4;S.add(V.zyl,mat(X,0.82,Z,0.13,0.34,0.13),'#4A5A66');
   for(let b=0;b<5;b++)S.add(V.kugel0,mat(X+Math.cos(b*1.3)*0.08,1.1+(b%2)*0.06,Z+Math.sin(b*1.3)*0.08,0.06,0.05,0.06),bl[(i+j+b)%5]);
   S.add(V.kugel0,mat(X,1.02,Z,0.13,0.08,0.13),'#4C8A43');}
  S.add(V.zyl,mat(x+1,1.6,z+1,0.02,1.2,0.02),'#6E7880');schildFlaeche(angebot,x+1,2.15,z+1.01,1.0,0.3,0);schildFlaeche(angebot,x+1,2.15,z+0.99,1.0,0.3,Math.PI);}
 /* Plakate an den Waenden */
 schildFlaeche(poster[0],0.04,1.85,17.2,1.2,0.43,Math.PI/2);
 schildFlaeche(poster[1],29.96,1.85,18.4,1.2,0.43,-Math.PI/2);
 schildFlaeche(poster[2],7.7,3.0,0.04,1.2,0.43,0);
 /* Backwaren: Schild ueber der Holzseite */


 /* ===== Einkaufswagen am Eingang ===== */
 function wagen(x,z,ry,ziel){
  const S=ziel||S0,T=mat(x,0,z,1,1,1,0,ry,0),dr='#C9CED3';
  const wb=(cx,cy,cz,sx,sy,sz,f,rx)=>S.add(V.box,T.clone().multiply(mat(cx,cy,cz,sx,sy,sz,rx||0,0,0)),f||dr);
  const d=0.012,B2=0.26,z1=-0.4,z2=0.45,y1=0.45,y2=0.9;
  if(schoen){
   for(let z=z1+.03;z<z2;z+=.044)wb(0,y1+.004,z,.51,.006,.006,'#8e9da4');
   for(const side of [-1,1]){
    wb(side*B2,y2,z2,.045,.039,.068,'#166a53');
    wb(side*B2,y2-.019,z2-.042,.036,.027,.039,'#124436');
    wb(side*B2,y2-.011,.025,.014,.006,.85,'#647584');
   }
  }
  for(const y of [y1,y2,0.67])for(const sx of [-1,1])wb(sx*B2,y,(z1+z2)/2,d,d,z2-z1);
  for(const y of [y1,y2])for(const zz of [z1,z2])wb(0,y,zz,2*B2,d,d);
  for(let zz=z1;zz<=z2+0.01;zz+=0.1)for(const sx of [-1,1])wb(sx*B2,(y1+y2)/2,zz,d,y2-y1,d);
  for(let xx=-B2;xx<=B2+0.01;xx+=0.087){wb(xx,(y1+y2)/2,z2,d,y2-y1,d);wb(xx,y1,(z1+z2)/2,d,d,z2-z1);}
  wb(0,1.0,z1-0.12,0.58,0.04,0.04,'#D93B2B');for(const sx of [-1,1]){wb(sx*0.26,0.95,z1-0.06,0.014,0.014,0.15,dr,0.65);wb(sx*0.26,1.0,z1-0.12,0.03,0.05,0.05,'#D93B2B');}
  for(const sx of [-1,1]){wb(sx*0.2,0.12,0.02,0.025,0.025,0.86);wb(sx*0.2,0.28,z1+0.02,0.02,0.32,0.02);wb(sx*0.2,0.28,z2-0.02,0.02,0.32,0.02);}
  for(const sx of [-1,1])wb(sx*0.2,0.22,0.02,d,d,0.8);for(let xx=-0.2;xx<=0.21;xx+=0.1)wb(xx,0.22,0.02,d,d,0.8);
  for(const sx of [-1,1])for(const zz of [z1+0.04,z2-0.04])S.add(V.zyl,T.clone().multiply(mat(sx*0.2,0.05,zz,0.05,0.035,0.05,0,0,Math.PI/2)),'#22272B');
 }
 for(const zz of [18.55,18.95,19.35])wagen(1.0,zz,Math.PI);

 /* ===== Aktionsware vor den Regalen ===== */
 const angebotSchild=schild('Special offer','#E9573F','Great prices!',420,150);
 for(const gx of welt.GONDEL){
  const x1=gx-welt.GT,x2=gx+welt.GT,z1=welt.GZ2,s1=welt.SEITEN.find(q=>q.achse==='z'&&q.x1===gx),f=FARBE[s1?s1.ort:'snacks'];
  S.quader(x1+0.05,0,z1+0.03,x2-0.05,0.12,z1+0.52,'#B88A55');
  const produkt=welt.waren.filter(w=>w.ort===s1?.ort&&etikett[w.id]);
  for(let l=0;l<3;l++)for(let i=0;i<4;i++){const bx=x1+0.1+i*0.25,by=0.12+l*0.22;S.quader(bx,by,z1+0.08,bx+0.23,by+0.21,z1+0.47,(i+l)%2?f:'#F7F2E8');
   if(produkt.length)ET.add(V.ebene,mat(bx+.115,by+.105,z1+.472,.192,.192,1),'#FFFFFF',etikett[produkt[(i+l)%produkt.length].id]);
   else S.quader(bx+.04,by+.06,z1+.471,bx+.19,by+.15,z1+.475,'#F7F2E8');}
  S.add(V.zyl,mat(gx,0.95,z1+0.3,0.012,0.6,0.012),'#6E7880');
  schildFlaeche(angebotSchild,gx,1.32,z1+0.32,0.8,0.29,0);
 }

 /* ===== Bodenmarkierungen ===== */
 const bodenNr={};
 for(const a2 of welt.GAENGE)bodenNr[a2.nr]=AG.add(128,128,(g,w,h)=>{g.fillStyle='#FFC845';g.beginPath();g.arc(w/2,h/2,w*0.46,0,7);g.fill();g.strokeStyle='#0F3B2E';g.lineWidth=7;g.beginPath();g.arc(w/2,h/2,w*0.38,0,7);g.stroke();
  g.fillStyle='#0F3B2E';g.font='800 64px '+SCHRIFT;g.textAlign='center';g.textBaseline='middle';g.fillText(String(a2.nr),w/2,h/2+3);});
 const pfeil=AG.add(384,128,(g,w,h)=>{g.fillStyle='#FFC845';g.beginPath();g.moveTo(10,h*0.3);g.lineTo(w-90,h*0.3);g.lineTo(w-90,h*0.08);g.lineTo(w-8,h*0.5);g.lineTo(w-90,h*0.92);g.lineTo(w-90,h*0.7);g.lineTo(10,h*0.7);g.closePath();g.fill();
  g.fillStyle='#0F3B2E';g.font='800 40px '+SCHRIFT;g.textAlign='center';g.textBaseline='middle';g.fillText('CHECKOUT',w/2-40,h/2+2);});
 const BODEN=new Sammler();
 for(const a2 of welt.GAENGE)BODEN.add(V.ebene,mat(a2.x,0.012,15.95,0.8,0.8,1,-Math.PI/2,0,0),'#FFFFFF',bodenNr[a2.nr]);
 BODEN.add(V.ebene,mat(9.6,0.012,17.0,1.8,0.6,1,-Math.PI/2,0,0),'#FFFFFF',pfeil);

 /* ===== Haengelampen ueber Obst und Backwaren ===== */
 for(const [x,z] of [[2.65,5],[2.65,9],[2.65,13],[7.55,6],[7.55,12]]){
  S.add(V.zyl,mat(x,3.15,z,0.006,0.9,0.006),'#2B2B2B');
  S.add(V.kegel,mat(x,2.62,z,0.24,0.2,0.24),'#1F5B3F');
  LEUCHT.add(V.kugel,mat(x,2.53,z,0.075,0.06,0.075),'#FFF2C9');
 }

 /* ===== Wanduhr mit echter Uhrzeit ===== */
 const zifferblatt=AG.add(256,256,(g,w,h)=>{g.fillStyle='#0F3B2E';g.beginPath();g.arc(w/2,h/2,w/2-2,0,7);g.fill();g.fillStyle='#FFFFFF';g.beginPath();g.arc(w/2,h/2,w/2-16,0,7);g.fill();
  g.fillStyle='#1D2A33';for(let i=0;i<12;i++){g.save();g.translate(w/2,h/2);g.rotate(i*Math.PI/6);g.fillRect(-3,-(w/2-26),6,i%3?14:24);g.restore();}
  g.font='700 20px '+SCHRIFT;g.textAlign='center';g.fillStyle='#2E9E4F';g.fillText('Hilltop',w/2,h*0.68);});
 schildFlaeche(zifferblatt,23.5,3.05,0.03,0.6,0.6,0);
 const uhr=new THREE.Group();uhr.position.set(23.5,3.05,0.045);scene.add(uhr);
 const zeiger=[[0.16,0.022],[0.23,0.014]].map(([l,b])=>{const g2=new THREE.BoxGeometry(b,l,0.006);g2.translate(0,l/2-0.02,0);const m=new THREE.Mesh(g2,new THREE.MeshBasicMaterial({color:'#1D2A33'}));uhr.add(m);return m;});

 /* ===== Weiche Schatten am Boden ===== */
 const schattenBild=(rund)=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  if(rund){const v=g.createRadialGradient(64,64,4,64,64,62);v.addColorStop(0,'rgba(0,0,0,.9)');v.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=v;g.fillRect(0,0,128,128);}
  else{g.shadowColor='rgba(0,0,0,1)';g.shadowBlur=20;g.shadowOffsetX=1000;g.fillStyle='#000';g.fillRect(-1000+26,26,76,76);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
 const SCHATTEN=new Sammler();
 for(const h of welt.hin){if(h.art==='wand'||h.art==='tuerfeld')continue;const pad=h.art==='kasse'||h.art==='kabine'?0.18:0.32;
  SCHATTEN.add(V.ebene,mat((h.x1+h.x2)/2,0.008,(h.z1+h.z2)/2,h.x2-h.x1+2*pad,h.z2-h.z1+2*pad,1,-Math.PI/2,0,0),'#FFFFFF',[0,0,1,1]);}
 const schattenMat=new THREE.MeshBasicMaterial({map:schattenBild(false),color:'#2A2218',transparent:true,opacity:0.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 scene.add(SCHATTEN.mesh(schattenMat));
 if(schoen){
  scene.add(KONTAKT.mesh(new THREE.MeshBasicMaterial({map:schattenBild(false),color:'#1E1208',transparent:true,opacity:0.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})));
  const gl=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const v=g.createRadialGradient(64,64,2,64,64,62);v.addColorStop(0,'rgba(255,255,255,.9)');v.addColorStop(0.35,'rgba(255,255,255,.35)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);return t;})();
  const gm=GLUEH.mesh(new THREE.MeshBasicMaterial({map:gl,vertexColors:true,transparent:true,opacity:0.32,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));gm.renderOrder=4;scene.add(gm);
 }
 const rundSchatten=new THREE.MeshBasicMaterial({map:schattenBild(true),color:'#2A2218',transparent:true,opacity:0.45,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
 scene.add(produceShade.mesh(rundSchatten));
 /* ===== Menschen =====
    Profilkoerper mit Gelenken, Gesicht vorn (+z), Fuesse auf y=0.
    Arme mit Ellbogen und Hand mit Daumen; Kleidung: Hemd, Jacke, Schuerze,
    Schuhe mit Sohle. Posen: gehen, greifen (ins Regal), schieben (Wagen),
    scannen (Kassiererin), winken. */
 /* Gelenke bleiben einzeln beweglich. Alle starren Teile eines Gelenks
    teilen sich einen Zeichenaufruf und benutzen lokale Koordinaten. */
 const stoff=glanz({vertexColors:true,shininess:14,specular:0x0C0D10});
 const kugel=new THREE.SphereGeometry(1,schoen?14:10,schoen?10:7).toNonIndexed();
 const randRing=new THREE.TorusGeometry(1,0.085,6,24).toNonIndexed();
 const kontur=punkte=>new THREE.LatheGeometry(punkte.map(([x,y])=>new THREE.Vector2(x,y)),schoen?20:12).toNonIndexed();
 const gesicht=kontur([[0,-.139],[.044,-.131],[.075,-.11],[.104,-.068],[.118,-.019],[.119,.047],[.108,.091],[.072,.125],[0,.14]]);
 const torso=kontur([[0,.862],[.19,.862],[.198,.875],[.194,.94],[.164,1.08],[.18,1.23],[.204,1.35],[.211,1.405],[.196,1.449],[.135,1.482],[.069,1.506],[0,1.506]]);
 const streifen=new THREE.CylinderGeometry(1.012,.99,.99,20,1,true).toNonIndexed();
 const schenkel=kontur([[0,-.485],[.055,-.475],[.073,-.427],[.079,-.34],[.092,-.19],[.096,-.055],[.087,.022],[0,.048]]);
 const wade=kontur([[0,-.421],[.054,-.418],[.054,-.36],[.071,-.175],[.074,-.105],[.069,-.01],[.053,.035],[0,.044]]);
 const aermelForm=kontur([[0,-.34],[.047,-.33],[.057,-.3],[.071,-.12],[.074,-.03],[.059,.024],[.03,.044],[0,.046]]);
 const unterarm=kontur([[0,-.305],[.039,-.3],[.041,-.23],[.055,-.12],[.057,-.045],[.048,.013],[0,.032]]);

 const gruppe=(el,x=0,y=0,z=0)=>{const a=new THREE.Group();a.position.set(x,y,z);el.add(a);return a;};
 const catalog=new Map();
 function mensch(o,name){
  const g=new THREE.Group(),k=gruppe(g),teile=new Map();
  function form(el,geo,farbe,x,y,z,b=1,h=1,t=1,rx=0,ry=0,rz=0){
   if(!teile.has(el))teile.set(el,new Sammler());
   teile.get(el).add(geo,mat(x,y,z,b,h,t,rx,ry,rz),farbe);
  }
  const ball=(el,...p)=>form(el,kugel,...p),box=(el,...p)=>form(el,V.box,...p);
  const haut=o.haut,haar=o.haar,hemd=o.hemd,hose=o.hose||'#34495E',stoffF=o.jacke||hemd;
  const dunkel=f=>mischen(f,'#10121A',.35),hell=f=>mischen(f,'#FFF5EA',.13);
  const scale=o.kind?.72:o.brille?.95:o.bart?1.035:1;
  k.scale.setScalar(scale);
  const beine=[],knie=[],fuesse=[],arme=[],ellbogen=[],haende=[],augen=[],schatten=[];
  for(const s of [-1,1]){
   const b=gruppe(k,s*.09,.9),kn=gruppe(b,0,-.43),f=gruppe(kn,0,-.41);
   beine.push(b);knie.push(kn);fuesse.push(f);
   form(b,schenkel,hose,0,0,0,1,1,1.09);
   form(kn,wade,hose,0,0,0,1,1,1);
   form(kn,V.zyl,dunkel(hose),0,-.361,0,.06,.034,.064);
   const leder=o.kind?'#F6E5CB':o.schuh||'#273244';
   ball(f,'#D6C9B6',0,-.067,.053,.069,.021,.144);
   ball(f,leder,0,-.041,.051,.068,.043,.144);
   ball(f,leder,0,-.012,-.003,.064,.061,.084);
   for(let j=0;j<3;j++)box(f,hell(leder),0,.022-j*.008,.051+j*.017,.067,.006,.007,.26);
   const sch=new THREE.Mesh(V.ebene,rundSchatten);sch.rotation.x=-Math.PI/2;sch.scale.set(.32*scale,.52*scale,1);g.add(sch);schatten.push(sch);
  }
  ball(k,hose,0,.884,0,.184,.113,.139);
  const breite=o.bart?1.09:o.kind?.93:1;
  form(k,torso,stoffF,0,0,0,breite,1,o.bart?.81:.74);
  form(k,V.zyl,haut,0,1.519,0,.062,.141,.064);
  form(k,randRing,dunkel(stoffF),0,1.498,0,.087,.078,.115,Math.PI/2);
  if(o.jacke){
   // Hemdeinsatz und Knopfleiste folgen dem Profil des Oberkoerpers.
   const band=gruppe(k),b=new Sammler();
   const profil=[[.88,.154],[.94,.152],[1.08,.129],[1.23,.143],[1.35,.161],[1.405,.167],[1.449,.154],[1.482,.107]];
   for(let j=1;j<profil.length;j++){
    const [y,z]=profil[j-1],[y2,z2]=profil[j];
    const pos=(u,h,d)=>[u,h,d*(o.bart?1.09:1)-Math.abs(u)*.16];
    for(const [x,x2,c] of [[-.086,-.066,dunkel(stoffF)],[-.066,0,hemd],[0,.066,hemd],[.066,.086,dunkel(stoffF)]]){
     b.quad(pos(x,y,z),pos(x2,y,z),pos(x2,y2,z2),pos(x,y2,z2),c);
    }
    if(j<7)ball(k,'#C29951',.074,y,z*(o.bart?1.09:1)-.009,.008,.008,.005);
   }
   teile.set(band,b);
   for(const s of [-1,1])ball(k,hell(stoffF),s*.094,1.413,.134,.034,.101,.017,0,s*.32,-s*.43);
  }else if(!o.schuerze){
   for(const h of [1.293,1.335]){
    const radius=.18+(h-1.23)*.2+.004;
    form(k,streifen,hell(hemd),0,h,0,radius*breite,.018,radius*.74);
   }
  }
  if(o.schuerze){
   form(k,V.zyl,o.schuerze,0,1.06,0,.185,.035,.15);
   const stoffBahn=new Sammler();
   for(const sx of [-1,1]){
    const zeilen=[[.789,.176,.153],[1.09,.164,.158],[1.28,.136,.175],[1.39,.111,.169]];
    for(let i=1;i<zeilen.length;i++){
     const [a,b,c]=zeilen[i-1],[d,e,f]=zeilen[i];
     const p=[0,a,c],q=[sx*b,a,c-.039],r=[sx*e,d,f-.039],t=[0,d,f];
     stoffBahn.quad(...(sx>0?[p,q,r,t]:[q,p,t,r]),o.schuerze);
    }
   }
   k.add(stoffBahn.mesh(stoff));
   for(const s of [-1,1])box(k,o.schuerze,s*.079,1.42,.107,.033,.164,.022,-.52);
   box(k,'#F9FAEE',.07,1.321,.162,.093,.045,.009);
   box(k,'#18735B',.07,1.324,.169,.066,.013,.005);
   box(k,dunkel(o.schuerze),0,1.006,.159,.163,.09,.009);
  }
  const kopf=gruppe(k,0,1.655,.014);
  if(o.kind)kopf.scale.setScalar(1.17);
  form(kopf,gesicht,haut,0,0,0,1,1,1.045);
  const rot=mischen(haut,'#993630',.29),lippe=mischen(haut,'#6F2124',.63);
  for(const s of [-1,1]){
   const au=gruppe(kopf,s*.044,.008,.115);augen.push(au);au.rotation.y=s*.34;
   ball(au,'#FFFAEC',0,0,0,.023,.014,.007);
   ball(au,'#422A20',-s*.002,0,.006,.011,.013,.004);
   ball(au,'#141623',-s*.002,0,.009,.007,.009,.003);
   ball(au,'#FFFFFF',-.004,.005,.012,.003,.003,.001);
   ball(au,dunkel(haar),0,.012,.003,.024,.0025,.004,0,0,-s*.04);
   ball(kopf,dunkel(haar),s*.046,.036,.115,.029,.006,.006,0,s*.36,s*.05);
   ball(kopf,haut,s*.118,-.012,-.002,.021,.033,.022);
   ball(kopf,rot,s*.126,-.012,.013,.009,.019,.009);
   if(o.brille){
    form(kopf,randRing,'#412D2A',s*.046,.008,.136,.037,.03,.037,0,s*.16);
    box(kopf,'#412D2A',s*.104,.012,.069,.006,.007,.131,0,-s*.34);
   }
  }
  if(o.brille)box(kopf,'#412D2A',0,.01,.141,.022,.005,.005);
  ball(kopf,haut,0,-.012,.123,.012,.031,.013,-.27);
  ball(kopf,haut,0,-.028,.133,.018,.013,.014);
  ball(kopf,lippe,0,-.063,.112,.027,.005,.006);
  for(const s of [-1,1])ball(kopf,lippe,s*.024,-.059,.108,.012,.0038,.004,0,s*.23,s*.46);
  const fr=o.frisur||'kurz';
  // Haaransatz, Schlaefen und einzelne Straehnen.
  ball(kopf,haar,0,.017,-.062,.129,.135,.093);
  if(fr!=='glatze'){
   ball(kopf,haar,0,.099,-.003,.133,.073,.135);
   for(const s of [-1,1])ball(kopf,haar,s*.106,.054,-.016,.025,.075,.09,.32);
   for(let j=0;j<6;j++){
    const x=(j-2.5)*.032;
    ball(kopf,j%3?haar:mischen(haar,'#E8C299',.045),x,.116-.023*Math.abs(j-2.5)/2.5,.064-.038*Math.abs(x)*6,.05,.044,.074,-.28,.24,-.24);
   }
  }
  if(fr==='kappe'){
   ball(kopf,o.kappe,0,.108,0,.149,.087,.155);
   ball(kopf,o.kappe,0,.069,.129,.119,.012,.116,.07);
  }
  if(fr==='zopf'||fr==='lang'){
   for(const sx of [-1,1])ball(kopf,haar,.113*sx,.002,-.018,.027,.093,.076,-.26);
   ball(kopf,haar,-.057,.091,.095,.082,.038,.038,0,-.55,.29);
  }
  if(fr==='dutt')ball(kopf,haar,0,.132,-.104,.082,.08,.08);
  if(fr==='zopf'||fr==='lang'){
   ball(kopf,haar,0,.018,-.133,.059,.069,.058);
   for(const s of fr==='lang'?[-1,0,1]:[0])ball(kopf,haar,s*.082,-.08,-.138,.061,.164,.049,.18);
  }
  if(o.bart){
   for(const s of [-1,1]){
    ball(kopf,haar,s*.086,-.071,.054,.03,.072,.036,.13,s*.51,-s*.36);
    ball(kopf,haar,s*.024,-.049,.113,.029,.009,.01,0,s*.23,-s*.18);
   }
   ball(kopf,haar,0,-.108,.061,.086,.049,.046);
  }
  for(const s of [-1,1]){
   const a=gruppe(k,s*.203*breite,1.416),e=gruppe(a,0,-.3),h=gruppe(e,0,-.31,.01);
   arme.push(a);ellbogen.push(e);haende.push(h);
   const lang=o.langarm||o.jacke;
   ball(a,stoffF,0,0,0,.074,.056,.076);
   form(a,aermelForm,lang?stoffF:haut,0,0,0);
   if(!lang)form(a,aermelForm,stoffF,0,0,0,1.12,.62,1.12);
   ball(e,lang?stoffF:haut,0,0,0,.056,.055,.056);
   form(e,unterarm,lang?stoffF:haut,0,0,0);
   if(lang)form(e,V.zyl,dunkel(stoffF),0,-.261,0,.047,.045,.047);
   ball(h,haut,0,-.008,0,.034,.058,.044);
   for(let j=0;j<4;j++)ball(h,haut,-s*.009,-.058,.026-j*.017,.015,.029,.01,0,0,-s*.28);
   ball(h,haut,-s*.027,-.01,.037,.016,.034,.017,-.4);
  }
  const ding=gruppe(haende[1],-.045,-.053,.035);
  ding.visible=false;
  let korb=null;
  if(o.korb){
   korb=gruppe(haende[0],0,-.045,.012);
   for(const y of [-.3,-.24,-.18,-.134]){
    for(const s of [-1,1]){
     box(korb,'#C93729',s*.118,y,0,.014,.025,.372);
     box(korb,'#C93729',0,y,s*.18,.24,.025,.014);
    }
   }
   box(korb,'#A92D25',0,-.298,0,.244,.017,.36);
   for(const s of [-1,1]){
    for(let i=-4;i<=4;i++)box(korb,'#D6402F',s*.118,-.213,i*.043,.016,.166,.013);
    for(let i=-2;i<=2;i++)box(korb,'#D6402F',i*.047,-.213,s*.18,.013,.166,.016);
    box(korb,'#373C46',0,-.069,s*.091,.015,.236,.014,-s*.93);
   }
   if(name){
    const juice=product('orangejuice'),apple=product('apple');
    juice.position.set(-.04,-.17,-.07);juice.rotation.x=-.14;
    apple.position.set(.03,-.24,.08);korb.add(juice,apple);
   }else{
    box(korb,'#F6C053',-.042,-.205,-.054,.108,.186,.078,-.12);
    ball(korb,'#83A431',.04,-.233,.083,.061,.06,.056);
   }
  }
  if(o.wagen){
   const wagenBau=new Sammler();wagen(0,.92,0,wagenBau);g.add(wagenBau.mesh(glanz({...polish,vertexColors:true})));
   for(const [id,x,y,z,yaw] of [
    ['lemonade',-.17,.62,.68,.18],['milk',-.04,.59,.68,-.32],['water',.09,.62,.68,.2],
    ['cornflakes',-.11,.61,.94,-.33],['crisps',.1,.58,.96,.2],['bread',-.1,.53,1.18,.16],
    ['cola',.15,.53,1.17,.23],['cola',.15,.53,1.26,.23]]){
    const item=product(id);item.position.set(x,y,z);item.rotation.y=yaw;g.add(item);
   }
  }
  const bones=actor(name,k,o.schuerze);
  if(bones){
   k.children.slice().forEach(child=>{if(!child.isSkinnedMesh)k.remove(child);});
   const grip=(index,i,obj)=>{const pivot=gruppe(bones[index]);pivot.quaternion.copy(rest[1-i]);pivot.add(obj);};
   grip(7,1,ding);if(korb)grip(10,0,korb);
   k.children[0].castShadow=studio;
  }
  for(const [obj,bau] of teile)if(!bones||obj===g||obj===korb)obj.add(bau.mesh(stoff));
  const sch=new THREE.Mesh(V.ebene,rundSchatten);sch.rotation.x=-Math.PI/2;sch.position.y=.007;sch.scale.setScalar(.91*scale);g.add(sch);
  g.userData={bones,k,beine,knie,fuesse,arme,ellbogen,haende,kopf,augen,ding,korb,schatten,scale,amt:0,wagen:!!o.wagen,versatz:(haut.charCodeAt(2)+hemd.charCodeAt(3))%17,kopfYaw:0};
  return g;
 }
 /* Zeit und Spielerpositionen fuer Blinzeln und Hinschauen (in welt3d gesetzt) */
 let ZEIT=0,SPIELER=[];
 /* Grundhaltung und Gehen: Oberschenkel pendeln, Knie beugen sich beim Vorschwingen,
    Fuesse rollen ab, Huefte schwingt leicht, Arme pendeln gegengleich. */
 function bewege(m,phase,ziel,dt){
  const u=m.userData;u.time=ZEIT;u.amt+=(ziel-u.amt)*(1-Math.exp(-dt*11));
  const a=u.amt,b=u.bones;
  const cycleMetres=b?1.44*(-b[12].position.y-b[13].position.y)*u.scale:1.28;
  const q=phase*2*Math.PI/((u.follows?5.5:4.2)*cycleMetres),s1=Math.sin(q);
  u.reach=0;
  u.q=q;const hub=.914-.056*s1*s1*a;
  u.k.position.y=(hub-.9+Math.sin(ZEIT*1.6+u.versatz)*.003*(1-a))*u.scale;
  u.k.position.z=0;
  u.k.position.x=.018*Math.cos(q)*a;
  u.k.rotation.set(0,0,0);
  // Standphase: linearer Weg unter der Huefte. In der Schwungphase
  // heben sich Ferse und Zehen. Zwei Knochen bis zum Sprunggelenk.
  for(const i of [0,1]){
   const ph=q+i*Math.PI,schwung=Math.max(0,Math.cos(ph));
   const z=.31*a*Math.asin(Math.sin(ph))*2/Math.PI;
   const lift=.105*schwung**2*a,dy=hub-.086-lift;
   const knie=Math.acos(THREE.MathUtils.clamp((dy*dy+z*z-.43**2-.41**2)/(2*.43*.41),-1,1));
   const huefte=-Math.atan2(z,dy)-Math.atan2(.41*Math.sin(knie),.43+.41*Math.cos(knie));
   u.beine[i].rotation.x=huefte;u.knie[i].rotation.x=knie;
   u.fuesse[i].rotation.x=-huefte-knie-.43*schwung**2*Math.sin(ph)*a;
   const sch=u.schatten[i];
   sch.position.set((i?1:-1)*.09*u.scale+u.k.position.x,.009,(z+.05)*u.scale);
   sch.scale.x=(.32-lift)*u.scale;
   u.arme[i].rotation.set((i?1:-1)*Math.sin(q-.15)*.32*a+.06,0,(i?1:-1)*.092);
   u.ellbogen[i].rotation.x=-.17-.13*a+(i?-1:1)*Math.sin(q-.32)*a*.10;
   u.haende[i].rotation.z=0;
  }
  if(u.korb){
   const arm=u.arme[0],ell=u.ellbogen[0];
   arm.rotation.set(-.105-s1*.095*a,0,-.214);ell.rotation.x=-.19;
   u.korb.rotation.set(-arm.rotation.x-ell.rotation.x+.082*a*Math.sin(q-.6),0,.214,'XZY');
  }
  u.ding.visible=false;
  /* Blinzeln: alle paar Sekunden kurz die Augen zu */
  const z=(ZEIT+u.versatz*0.37)%3.8,zu=1-.94*Math.max(0,1-Math.abs(z-.076)/.076);u.augen[0].scale.y=u.augen[1].scale.y=zu;
  /* Hinschauen: Kopf dreht sich zur naechsten Spielfigur in der Naehe */
  let gw=0;
  if(SPIELER.length&&m.visible){const p=m.getWorldPosition(_v);let best=null;
   for(const sp of SPIELER){const d=Math.hypot(sp.x-p.x,sp.z-p.z);if(d<3.2&&d>0.4&&(!best||d<best.d))best={d,sp};}
   if(best){const welt=Math.atan2(best.sp.x-p.x,best.sp.z-p.z);let r=welt-m.rotation.y;r=Math.atan2(Math.sin(r),Math.cos(r));if(Math.abs(r)<1.6)gw=Math.max(-0.9,Math.min(0.9,r));}}
  u.kopfYaw+=(gw-u.kopfYaw)*Math.min(1,dt*4);u.kopf.rotation.set(.035+Math.sin(ZEIT*1.9+u.versatz)*.027,u.kopfYaw+.043*Math.sin(ZEIT+u.versatz),.022*Math.cos(q)*a);
  if(u.wagen)schieben(m);
 }
 /* Gesten im Stehen. f: 0..1..0 */
 function geste(m,art,f){
  const u=m.userData;
  if(art==='uhr'&&!u.korb){u.arme[0].rotation.set(-1.1*f,0.3*f,-0.08);u.ellbogen[0].rotation.x=-0.18-1.5*f;u.kopf.rotation.x=0.35*f;u.kopf.rotation.y*=1-f;}
  if(art==='kratzen'){u.arme[1].rotation.set(-0.4*f,0,0.08+2.3*f);u.ellbogen[1].rotation.x=-0.18-1.6*f;u.haende[1].rotation.z=Math.sin(ZEIT*14)*0.3*f;u.kopf.rotation.z=-0.12*f;}
  if(art==='denken'){u.arme[1].rotation.set(-0.9*f,0,0.15*f);u.ellbogen[1].rotation.x=-0.18-1.9*f;u.kopf.rotation.x=-0.12*f;}
 }
 function schieben(m){const u=m.userData;for(const i of [0,1]){const dy=1.416-(1-u.k.position.y)/u.scale,z=.39/u.scale;
   const winkel=Math.acos(THREE.MathUtils.clamp((dy*dy+z*z-.3**2-.31**2)/(.6*.31),-1,1));
   u.arme[i].rotation.set(-Math.atan2(z,dy)+winkel*.51,0,0);u.ellbogen[i].rotation.x=-winkel;}u.k.rotation.x=0;}
 // Dasselbe Produktmodell wie im Fach, mit eigenem Ursprung in der Hand.
 const handEtikett=glanz({map:AE.tex,shininess:30});
 function inHand(u,id){
  const ding=u.ding;
  if(ding.userData.id!==id){
   for(const teil of ding.children)if(!teil.userData.crop)teil.geometry.dispose();
   ding.clear();
   if(vegetables[id]){
    const {near,material}=crop(id),item=new THREE.Mesh(near,material);
    item.userData.crop=true;item.position.copy(near.boundingBox.getCenter(new THREE.Vector3())).negate();
    ding.add(item);
   }else{
   const w=welt.byId[id],f=F[w.form],altS=S,altET=ET;
   S=new Sammler();ET=new Sammler();
   try{
    ware(w,0,-(f.h||0)*.5,0,0,1);
    ding.add(S.mesh(productMaterial(w)));
    if(ET.p.length)ding.add(ET.mesh(handEtikett));
   }finally{S=altS;ET=altET;}
   }
   ding.userData.id=id;
  }
  ding.rotation.x=-u.arme[1].rotation.x-u.ellbogen[1].rotation.x;
  ding.visible=true;
 }
 /* f: 0 ... 1 ... 0 waehrend des Greifens; ab der Mitte liegt etwas in der Hand */
 function greifen(m,f,hand,id="crisps"){const u=m.userData;u.arme[1].rotation.x=-1.25*f;u.arme[1].rotation.z=0.08+0.1*f;u.ellbogen[1].rotation.x=-0.15-0.35*f;u.k.position.z+=.018*f;u.reach=f;
  u.kopf.rotation.x=.19*f;u.kopf.rotation.y=u.kopf.rotation.y*(1-f)+.24*f;u.ding.visible=hand;
  if(hand){
   const carry=1-f;
   u.ellbogen[1].rotation.x-=1.4*carry;u.arme[1].rotation.x-=.33*carry;
   u.arme[1].rotation.y=-.31*carry;u.kopf.rotation.x=.21+.08*carry;
   inHand(u,id);
  }}
 function scannen(m,t,id='cola'){const u=m.userData,w=Math.sin(t*3.2);
  u.arme[1].rotation.set(-1.15,0,0.1+w*0.35);u.ellbogen[1].rotation.x=-0.55;u.ding.visible=w>-0.2;
  u.arme[0].rotation.set(-0.9,0,-0.1-w*0.15);u.ellbogen[0].rotation.x=-0.7;u.kopf.rotation.x=0.25;if(u.ding.visible)inHand(u,id);}
 /* Kassiererin */
 const kassiererin=mensch({haut:'#E8B48A',haar:'#5A3825',frisur:'zopf',hemd:'#2E9E4F',schuerze:'#FFC845',hose:'#2C3A44'},'oversized');
 {const k=welt.KASSEN[0];kassiererin.position.set(k.x2+0.55,0,k.z2-0.6);kassiererin.rotation.y=-Math.PI/2;scene.add(kassiererin);}
 /* Mitarbeiterin beim Auffuellen */
 const personalWare=welt.plaetze.find(p=>p.nx===1&&Math.abs(p.x2-welt.PERSONAL.x)<.5&&
  p.a<=welt.PERSONAL.z+.2&&p.b>welt.PERSONAL.z+.2)?.id;
 const personal=mensch({haut:'#C68B5E',haar:'#2B1B12',frisur:'dutt',hemd:'#2E9E4F',schuerze:'#FFC845',hose:'#2C3A44',langarm:true},'tracksuit');
 {const P=welt.PERSONAL;personal.position.set(P.x,0,P.z);personal.rotation.y=Math.PI-P.yaw;scene.add(personal);}
 const second=schoen?mensch({haut:'#C68B5E',haar:'#2B1B12',hemd:'#2E9E4F',schuerze:'#FFC845'},'polo'):null;
 if(second){second.position.set(19.95,0,20.4);second.rotation.y=-Math.PI/2;scene.add(second);}
 /* Kundschaft: Aussehen je look (aus logik.js) */
 const AUSSEHEN=[
  {haut:'#F1C7A5',haar:'#CFCAC2',frisur:'dutt',hemd:'#F2E6D8',jacke:'#8E5BA8',hose:'#493B5A',brille:true,korb:true},
  {haut:'#B07A50',haar:'#1E1A18',frisur:'kurz',hemd:'#DCE7F2',jacke:'#2F5D8A',hose:'#2C3E50',bart:true,wagen:true},
  {haut:'#F5D0B0',haar:'#D9A441',frisur:'zopf',hemd:'#F06292',hose:'#5C6BC0',kind:true},
  {haut:'#E8B996',haar:'#A8A8A8',frisur:'glatze',hemd:'#F4F1E8',jacke:'#6B8E23',hose:'#5D4037',brille:true,korb:true},
  {haut:'#8D5A3B',haar:'#151515',frisur:'kurz',hemd:'#FFB300',hose:'#1565C0',kind:true},
  {haut:'#6B4226',haar:'#1A1A1A',frisur:'lang',hemd:'#E64A19',jacke:'#A1432F',hose:'#243345',korb:true},
  {haut:'#5A3620',haar:'#121212',frisur:'zopf',hemd:'#4FC3F7',hose:'#F48FB1',kind:true},
  {haut:'#E9BFA0',haar:'#7B4A2E',frisur:'zopf',hemd:'#26A69A',hose:'#37474F',korb:true}];
 const kunden={};
 function kundenFigur(look){if(!kunden[look]){const m=mensch(AUSSEHEN[look===9?3:look%AUSSEHEN.length],names[[0,1,2,3,4,5,6,4,7,3][look]]);scene.add(m);kunden[look]=m;}return kunden[look];}


 /* ===== Raum und Stimmung ===== */
 /* Fliesenspiegel hinter Obst und Gemuese (Westwand) */
 STRUKTUR.add(V.ebene,mat(0.034,1.2,9,13.2,2.0,1,0,Math.PI/2,0),'#FFFFFF','welt');
 /* Lueftungsrohre unter der Decke mit Haltern und Auslaessen */
 for(const z of [6.5,12.5]){
  S.add(V.zyl,mat(W/2,3.3,z,0.2,W-1,0.2,0,0,Math.PI/2),'#C3C8CD');
  for(let x=1.5;x<W-1;x+=3){S.add(V.zyl,mat(x,3.3,z,0.215,0.05,0.215,0,0,Math.PI/2),'#A9AFB5');S.quader(x-0.01,3.5,z-0.01,x+0.01,DECKE,z+0.01,'#7A808A');}
  for(let x=4;x<W-2;x+=6){S.add(V.zyl,mat(x,3.1,z,0.09,0.06,0.09),'#A9AFB5');S.add(V.zyl,mat(x,3.06,z,0.16,0.02,0.16),'#D7DBDF');}
 }
 /* Pflanzen im Eingangsbereich */
 /* Zimmerpflanze: offener Topf mit Rand, Erde knapp unter dem Rand (nicht
    gleich hoch - sonst flimmert es), breite Blaetter an duennen Stielen. */
 function pflanze(x,z,gross){
  const H=0.44,R=0.26;
  S.add(V.topf,mat(x,H/2,z,R,H,R),'#E8E2D8');S.add(V.boden,mat(x,0.004,z,R*0.76,R*0.76,1,-Math.PI/2,0,0),'#D6CEC0');
  S.add(V.rand,mat(x,H,z,R+0.005,R+0.005,R*0.9,Math.PI/2,0,0),'#D6CEC0');
  S.add(V.boden,mat(x,H-0.025,z,R*0.985,R*0.985,1,-Math.PI/2,0,0),'#4A3A2A');
  for(let i=0;i<5;i++)S.add(V.kugel0,mat(x+Math.cos(i*1.7)*0.12,H-0.022,z+Math.sin(i*1.7)*0.12,0.025,0.008,0.02),'#3B2E22');
  const n=gross?11:8,Y=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),q2=new THREE.Quaternion(),m=new THREE.Matrix4();
  for(let i=0;i<n;i++){
   const a=i*2.4,e=0.18+(i%4)*0.17,L=(0.32+(i%3)*0.13)*(gross?1.35:1);
   const d=new THREE.Vector3(Math.sin(e)*Math.cos(a),Math.cos(e),Math.sin(e)*Math.sin(a)).normalize();
   const fuss=new THREE.Vector3(x,H-0.02,z),ende=fuss.clone().addScaledVector(d,L);
   q.setFromUnitVectors(Y,d);
   m.compose(fuss.clone().addScaledVector(d,L/2),q,new THREE.Vector3(0.007,L,0.007));S.add(V.zyl,m.clone(),'#5C8A3A');
   /* Blatt: etwas nach aussen geneigt, flach, laenglich, mit heller Mittelrippe */
   const db=d.clone().add(new THREE.Vector3(Math.cos(a)*0.5,-0.15,Math.sin(a)*0.5)).normalize();
   q.setFromUnitVectors(Y,db);q2.setFromAxisAngle(Y,-a+Math.PI/2);q.multiply(q2);
   const breit=(0.06+(i%3)*0.012)*(gross?1.2:1),lang=(0.15+(i%2)*0.04)*(gross?1.25:1);
   const mitte=ende.clone().addScaledVector(db,lang*0.9);
   m.compose(mitte,q,new THREE.Vector3(breit,lang,0.006));S.add(V.blatt,m.clone(),i%3?'#2F6B33':'#3F8A43');
   m.compose(mitte,q,new THREE.Vector3(0.006,lang*0.95,0.0075));S.add(V.blatt,m.clone(),'#8DBF6A');
  }
 }
 pflanze(2.3,23.1,true);pflanze(8.2,23.1,false);pflanze(29.2,23.0,true);
 /* Kreidetafel mit Angeboten */
 const kreide=AG.add(256,340,(g,w,h)=>{g.fillStyle='#8A5A32';g.fillRect(0,0,w,h);g.fillStyle='#223029';g.fillRect(12,12,w-24,h-24);
  g.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<60;i++)g.fillRect(zufall()*w,zufall()*h,30,2);
  g.fillStyle='#FFFFFF';g.textAlign='center';g.font='700 36px '+SCHRIFT;g.fillText("Today's",w/2,62);g.fillText('offers',w/2,100);
  g.font='600 26px '+SCHRIFT;g.fillStyle='#FFD8E4';g.fillText('Strawberries',w/2,160);g.font='800 34px '+SCHRIFT;g.fillText('£2.25',w/2,198);
  g.fillStyle='#FFE9A8';g.font='600 26px '+SCHRIFT;g.fillText('Fresh bread',w/2,250);g.font='800 34px '+SCHRIFT;g.fillText('£1.25',w/2,288);});
 {const x=9.35,z=21.8;S.add(V.zyl,mat(x,1.035,z,0.02,0.6,0.02,0,0,Math.PI/2),'#5A3A20');
  for(const s2 of [-1,1]){const T=mat(x,0.52,z+s2*0.16,1,1,1,-s2*0.28,0,0);
   S.add(V.box,T.clone().multiply(mat(0,0,0,0.62,1.04,0.03)),'#8A5A32');
   SCH.add(V.ebene,T.clone().multiply(mat(0,0,s2*0.017,0.58,0.98,1,0,s2>0?0:Math.PI,0)),'#FFFFFF',kreide);}}
 /* Tageslicht: helle Flecken auf dem Boden und schwache Lichtbahnen aus den Schaufenstern */
 for(let x=1;x<W;x+=2){if(x+1>welt.TUER.x1&&x-1<welt.TUER.x2)continue;
  STRAHL.add(V.ebene,mat(x+0.35,0.009,D-1.6,1.5,2.2,1,-Math.PI/2,0,0.18),'#FFFFFF',[0,0,1,1]);
  STRAHL.add(V.ebene,mat(x+0.2,1.25,D-0.9,1.5,2.6,1,-0.62,0.18,0),'#FFFFFF',[0,0,1,1]);}
 /* ===== Rollwagen der Mitarbeiterin mit Kartons ===== */
 {const P=welt.PERSONAL;const x1=P.wx1,x2=P.wx2,z1=P.wz1,z2=P.wz2;
  S.quader(x1,0.12,z1,x2,0.16,z2,'#5B6670');for(const [x,z] of [[x1+0.06,z1+0.06],[x2-0.06,z1+0.06],[x1+0.06,z2-0.06],[x2-0.06,z2-0.06]])S.add(V.zyl,mat(x,0.06,z,0.05,0.04,0.05,0,0,Math.PI/2),'#22272B');
  S.quader(x2-0.03,0.16,z1,x2,1.0,z1+0.03,'#7A858F');S.quader(x2-0.03,0.16,z2-0.03,x2,1.0,z2,'#7A858F');S.quader(x2-0.03,0.97,z1,x2,1.0,z2,'#D93B2B');
  const karton=(x,y,z,w,h,d)=>{S.quader(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,'#C69A6B');S.quader(x-w/2-0.002,y+h-0.002,z-0.03,x+w/2+0.002,y+h+0.002,z+0.03,'#E2C9A0');S.quader(x-w/2-0.002,y+h*0.35,z-d/2-0.002,x-w/2+0.002,y+h*0.6,z+d/2+0.002,'#3BAFDA');};
  karton((x1+x2)/2-0.08,0.16,z1+0.17,0.4,0.3,0.3);karton((x1+x2)/2-0.08,0.46,z1+0.2,0.36,0.26,0.28);karton((x1+x2)/2-0.1,0.16,z2-0.16,0.36,0.28,0.26);
  schildFlaeche(schild('Sorry for the mess!','#2E9E4F','We are filling the shelves',520,150),(x1+x2)/2,1.25,z2+0.02,0.7,0.2,0);
  S.add(V.zyl,mat((x1+x2)/2,1.12,z2,0.008,0.24,0.008),'#6E7880');}
 /* ===== Schild 'Caution: wet floor' mit Eimer und Mopp ===== */
 {const N=welt.NASS;
  const nass=AG.add(256,340,(g,w,h)=>{g.fillStyle='#FFD43B';g.fillRect(0,0,w,h);g.fillStyle='#1D2A33';g.textAlign='center';g.textBaseline='middle';
   g.font='900 46px '+SCHRIFT;g.fillText('CAUTION',w/2,52);g.beginPath();g.moveTo(w/2,92);g.lineTo(w/2+62,198);g.lineTo(w/2-62,198);g.closePath();g.lineWidth=10;g.lineJoin='round';g.stroke();
   g.font='900 70px '+SCHRIFT;g.fillText('!',w/2,165);g.font='800 40px '+SCHRIFT;g.fillText('WET',w/2,250);g.fillText('FLOOR',w/2,296);});
  S.add(V.zyl,mat(N.x,0.825,N.z,0.012,0.03,0.25,0,0,Math.PI/2),'#E0A800');
  for(const s2 of [-1,1]){const T=mat(N.x,0.42,N.z+s2*0.13,1,1,1,-s2*0.3,0,0);
   S.add(V.box,T.clone().multiply(mat(0,0,0,0.34,0.84,0.02)),'#FFC107');
   SCH.add(V.ebene,T.clone().multiply(mat(0,0.02,s2*0.012,0.3,0.4,1,0,s2>0?0:Math.PI,0)),'#FFFFFF',nass);}
  const bx=N.x+0.42,bz=N.z+0.05;S.add(V.becher,mat(bx,0.16,bz,0.15,0.32,0.15,Math.PI,0,0),'#3B82C4');S.add(V.zyl,mat(bx,0.3,bz,0.135,0.01,0.135),'#9CC9E8');
  S.add(V.ring,mat(bx,0.38,bz,0.12,0.12,0.12,0,0,Math.PI/2),'#6E7880');
  S.add(V.zyl,mat(bx+0.06,0.85,bz-0.02,0.012,1.4,0.012,0.08,0,-0.25),'#B8874F');S.add(V.kugel,mat(bx-0.06,0.2,bz,0.1,0.06,0.1),'#E8E2D8');
  /* nasse Stelle auf dem Boden */
  BODEN.add(V.ebene,mat(N.x+0.1,0.011,N.z+0.9,1.4,0.9,1,-Math.PI/2,0,0.3),'#FFFFFF',AG.add(128,96,(g,w,h)=>{const v=g.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2);v.addColorStop(0,'rgba(170,210,235,.55)');v.addColorStop(1,'rgba(170,210,235,0)');g.fillStyle=v;g.fillRect(0,0,w,h);}));}
 AG.malen();
 /* ===== Meshes erzeugen ===== */
 const fittings=S.mesh(matFarbe);fittings.receiveShadow=studio;scene.add(fittings);
 /* Putz, Fliesen, Holz, beschlagenes Glas, Tageslicht */
 const putz=leinwand(256,256,(g,w,h)=>{g.fillStyle='#F4EFE5';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=['rgba(0,0,0,.035)','rgba(255,255,255,.25)','rgba(150,130,100,.05)'][i%3];g.fillRect(zufall()*w,zufall()*h,2,2);}});
 putz.repeat.set(1/2.5,1/2.5);
 scene.add(WAND.mesh(glanz({map:putz,vertexColors:true,shininess:6,specular:0x080808})));
 const fliesen=leinwand(128,64,(g,w,h)=>{g.fillStyle='#C9CBC4';g.fillRect(0,0,w,h);
  for(const [x,y] of [[0,0],[w/2,0],[-w/4,h/2],[w/4,h/2],[3*w/4,h/2]]){const v=g.createLinearGradient(0,y,0,y+h/2);v.addColorStop(0,'#FFFFFF');v.addColorStop(1,'#E9EBE6');g.fillStyle=v;g.fillRect(x+2,y+2,w/2-4,h/2-4);}});
 fliesen.repeat.set(1/0.3,1/0.15);
 scene.add(STRUKTUR.mesh(glanz({map:fliesen,vertexColors:true,shininess:70,specular:0x444444})));
 scene.add(HOLZ.mesh(schoen?surface('wood',.66,.003):glanz({color:'#B8834E',vertexColors:true})));
 const frost=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const g=c.getContext('2d');
  const v=g.createLinearGradient(0,0,0,256);v.addColorStop(0,'rgba(255,255,255,.55)');v.addColorStop(0.18,'rgba(235,248,255,.12)');v.addColorStop(0.7,'rgba(235,248,255,.1)');v.addColorStop(1,'rgba(255,255,255,.6)');
  g.fillStyle=v;g.fillRect(0,0,64,256);const s1=g.createLinearGradient(0,0,64,0);s1.addColorStop(0,'rgba(255,255,255,.35)');s1.addColorStop(0.12,'rgba(255,255,255,0)');s1.addColorStop(0.88,'rgba(255,255,255,0)');s1.addColorStop(1,'rgba(255,255,255,.35)');
  g.fillStyle=s1;g.fillRect(0,0,64,256);for(let i=0;i<220;i++){g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.arc(zufall()*64,zufall()*256*(i%2?0.25:1)+(i%2?190:0),zufall()*1.6,0,7);g.fill();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
 const kg=KGLAS.mesh(glanz({...polish,map:frost,vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));kg.renderOrder=2;scene.add(kg);
 const sonnenTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const v=g.createLinearGradient(0,0,0,128);v.addColorStop(0,'rgba(255,240,210,0)');v.addColorStop(0.3,'rgba(255,240,210,1)');v.addColorStop(0.7,'rgba(255,240,210,1)');v.addColorStop(1,'rgba(255,240,210,0)');
  g.fillStyle=v;g.fillRect(16,0,96,128);const t=new THREE.CanvasTexture(c);return t;})();
 const strahl=STRAHL.mesh(new THREE.MeshBasicMaterial({map:sonnenTex,color:'#FFF1D6',transparent:true,opacity:schoen?0.13:0.08,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));strahl.renderOrder=3;scene.add(strahl);

 const lamps=LEUCHT.mesh(new THREE.MeshBasicMaterial({vertexColors:true}));
 scene.add(lamps);
 scene.add(ET.mesh(glanz({map:AE.tex,shininess:45,specular:0x333333})));
 for(const slots of stock.values()){
  slots.sort((a,b)=>a.score-b.score);slots.length=Math.min(12,slots.length);
  for(const slot of slots)slot.parts=slot.parts.filter(([,a,b])=>b>a).map(([m,a,b])=>[m.position,a,b]);
  slots.count=0;
 }
 scene.add(SCH.mesh(new THREE.MeshBasicMaterial({map:AG.tex,alphaTest:0.5})));
 scene.add(BODEN.mesh(new THREE.MeshBasicMaterial({map:AG.tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4})));
 const tagLeicht=TAG_L.mesh(new THREE.MeshBasicMaterial({map:AS.tex})),tagProfi=TAG_P.mesh(new THREE.MeshBasicMaterial({map:AS.tex}));
 scene.add(tagLeicht);scene.add(tagProfi);
 const glas=GLAS.mesh(glanz({...polish,vertexColors:true,transparent:true,opacity:0.22,depthWrite:false,side:THREE.DoubleSide}));glas.renderOrder=2;scene.add(glas);
 function setProfi(b){tagLeicht.visible=!b;tagProfi.visible=!!b;}
 setProfi(!!opts.profi);

 /* Markierung des angesehenen Regalplatzes */
 const marke=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:'#FFC845',transparent:true,opacity:0.95}));
 const markeFlaeche=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:'#FFC845',transparent:true,opacity:0.08,depthWrite:false}));
 marke.visible=markeFlaeche.visible=false;scene.add(marke);scene.add(markeFlaeche);

 function resize(){const w=canvas.clientWidth||300,h=canvas.clientHeight||300;if(renderer.getPixelRatio()!==pixelRatio())renderer.setPixelRatio(pixelRatio());renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 resize();
 /* Spielfiguren der Teams (nur im geteilten Bildschirm sichtbar) */
 const figuren=['#E9573F','#1F78B4'].map((farbe,i)=>{const m=mensch({haut:i?'#C68B5E':'#F0C8A8',haar:'#3B2A20',frisur:'kappe',kappe:farbe,hemd:farbe,korb:true});m.visible=false;scene.add(m);m.userData.alt=null;return m;});
 function markieren(h,t){
  if(h){marke.visible=markeFlaeche.visible=true;
   const pad=0.02,sx=h.x2-h.x1+pad,sy=h.y2-h.y1+pad,sz=h.z2-h.z1+pad;
   marke.position.set((h.x1+h.x2)/2,(h.y1+h.y2)/2,(h.z1+h.z2)/2);marke.scale.set(sx,sy,sz);
   markeFlaeche.position.copy(marke.position);markeFlaeche.scale.copy(marke.scale);
   markeFlaeche.material.opacity=0.07+Math.sin(t*4)*0.03;}
  else marke.visible=markeFlaeche.visible=false;
 }
 let tAlt=0;
 function welt3d(st,t){
  const dt=Math.max(0,Math.min(0.1,t-tAlt));tAlt=t;
  /* Tueren oeffnen sich, wenn jemand nah ist */
  const leute=st.views||[st];ZEIT=t;SPIELER=leute;
  const nah=leute.some(v=>Math.hypot(v.x-(welt.TUER.x1+welt.TUER.x2)/2,v.z-welt.D)<3.6);
  for(const tg of tueren){const ziel=nah?tg.userData.auf:tg.userData.zu;tg.position.x+=(ziel-tg.position.x)*0.12;}
  /* Kassiererin winkt, wenn jemand in der Naehe ist */
  const k=welt.KASSEN[0],dk=Math.min(...leute.map(v=>Math.hypot(v.x-k.x1,v.z-(k.z1+k.z2)/2))),ku=kassiererin.userData;
  bewege(kassiererin,0,0,dt);
  bewege(personal,0,0,dt);
  {
   const p=(t%5)/5,kurve=x=>(1-Math.cos(Math.PI*THREE.MathUtils.clamp(x,0,1)))/2;
   const dreh=kurve((p-.16)/.27)-kurve((p-.64)/.31);
   personal.rotation.y=Math.PI/2+Math.PI*dreh;
   const griff=kurve((p-.39)/.12)-kurve((p-.52)/.13);
   greifen(personal,griff*.66,p>.13&&p<.51,personalWare);
   if(p<.16)personal.userData.kopf.rotation.x=.48;
  }
  if(st.kasse)scannen(kassiererin,t,st.scan);
  else if(dk<5){
   const f=Math.min(1,5-dk)*Math.max(0,Math.sin(t*1.35));
   ku.arme[1].rotation.z+=f*(2.14+Math.sin(t*9)*.26);
   ku.ellbogen[1].rotation.x=-.3;ku.haende[1].rotation.z=f*Math.sin(t*11)*.4;
  }
  else if(Math.sin(t*0.35)>0.55)scannen(kassiererin,t);
  /* Uhr */
  const jetzt=new Date(),min=jetzt.getMinutes()+jetzt.getSeconds()/60,std=(jetzt.getHours()%12)+min/60;
  zeiger[0].rotation.z=-std/12*Math.PI*2;zeiger[1].rotation.z=-min/60*Math.PI*2;
  /* Kundschaft */
  const kl=st.leute||[];
  const sichtbar=new Set();
  kl.forEach(q=>{const look=q.look!=null?q.look:q.nr,m=kundenFigur(look);sichtbar.add(look);m.visible=true;m.position.set(q.x,0,q.z);
   const ziel=Math.PI-q.yaw;let d=ziel-m.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));if(!m.userData.bereit){m.rotation.y=ziel;m.userData.bereit=true;}else m.rotation.y+=d*(1-Math.exp(-dt*8));
   m.userData.follows=q.folgt!=null;
   bewege(m,q.phase||0,q.geht?1:0,dt);
   const basket=m.userData.korb;
   if(basket&&q.picked!==basket.userData.id){
    basket.userData.extra?.removeFromParent();
    basket.userData.id=q.picked;
    if(q.picked){
     const item=product(q.picked);item.scale.setScalar(.18/item.userData.size);
     item.position.set(.04,-.16,.06);item.rotation.z=-.2;
     basket.add(item);basket.userData.extra=item;
    }
   }
   if(q.queue===1){
    const progress=t%3/3;
    greifen(m,Math.sin(progress*Math.PI)**2,progress<.52,['milk','tea','cola'][Math.floor(t/3)%3]);
   }else if(q.greift&&q.griffStart){const p=1-Math.max(0,q.warte)/q.griffStart,f=Math.sin(Math.PI*Math.min(1,p*1.22))**2;greifen(m,f,p>.4&&p<.96,q.fach?.ware);}
   else if(!q.geht&&!q.wagen&&m.userData.amt<0.2){
    /* Gesten im Stehen: abwechselnd, je Person zeitversetzt, jeweils 4 s von 9 s */
    const z=(t+m.userData.versatz*1.3)%9,art=['uhr','kratzen','denken'][Math.floor((t+m.userData.versatz*1.3)/9+look)%3];
    if(z<4)geste(m,art,Math.sin(Math.PI*z/4));}});
  if(second){bewege(second,0,0,dt);scannen(second,t,['milk','tea','cola'][Math.floor(t/2)%3]);pose(second);}
  pose(personal);pose(kassiererin);for(const m of Object.values(kunden))if(m.visible)pose(m);
  for(const [look,m] of Object.entries(kunden))if(!sichtbar.has(+look))m.visible=false;
 }
 function kamera(v,aspect,fov){
  // Die geschlossene Rueckwand verdeckt die gegenueberliegende Ware.
  for(const {fach,s} of regale)fach.visible=s.nx>0?v.x>=s.x1:v.x<=s.x2;
  camera.position.set(v.x,AUGE+(v.bob||0),v.z);camera.rotation.set(v.pitch||0,-v.yaw,0,'YXZ');
  fov=fov||70;
  if(camera.aspect!==aspect||Math.abs(camera.fov-fov)>0.01){camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();}
 }
 // Isolated product stage. Share one WebGL context with the shop and trolley.
 function litScene(){
  const s=new THREE.Scene(),key=new THREE.DirectionalLight(0xfff1de,1.8);
  key.position.set(3,5,4);s.add(key,new THREE.HemisphereLight(0xfcffff,0xcac1b2,1.86));return s;
 }
 const gallery=litScene(),lens=new THREE.PerspectiveCamera(32,1,.01,8);
 gallery.background=new THREE.Color('#f6f2e9');lens.position.z=2;

 function product(id){
  if(!catalog.has(id)){
   const model=new THREE.Group(),w=welt.byId[id];
   inHand({ding:model,arme:[null,{rotation:{x:0}}],ellbogen:[null,{rotation:{x:0}}]},id);
   if(['water','cola','coffee','jam','honey','tuna','beans','soup','tintomatoes','lemonade'].includes(id)){
    model.children[0].material=glanz({...polish,vertexColors:true,
     ...(id==='water'?{transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}:{})});
   }
   const bounds=new THREE.Box3().setFromObject(model);
   model.position.copy(bounds.getCenter(new THREE.Vector3())).negate();
   const pivot=new THREE.Group();pivot.add(model);
   const span=bounds.getSize(new THREE.Vector3());
   pivot.userData.size=span.length();pivot.userData.height=span.y;catalog.set(id,pivot);
  }
  return catalog.get(id).clone();
 }
 function preview(container,id,interactive=true){
  const c=document.createElement('canvas'),p=product(id);
  c.width=c.height=interactive?320:108;container.replaceChildren(c);
  let angle=-.32,tilt=vegetables[id]?.5:['ham','sausages','eggs','pizza','bread','doughnut'].includes(id)?.64:.2;
  function paint(){
   const width=canvas.clientWidth,height=canvas.clientHeight;
   const side=Math.floor(Math.min(width,height,c.width/renderer.getPixelRatio()));
   if(side<1)return;
   const d=Math.round(side*renderer.getPixelRatio());
   p.scale.setScalar(1/p.userData.size);p.rotation.set(tilt,angle,0,'XYZ');
   gallery.add(p);renderer.setViewport(0,0,side,side);
   renderer.setScissor(0,0,side,side);renderer.setScissorTest(true);
   renderer.render(gallery,lens);
   c.getContext('2d').drawImage(canvas,0,canvas.height-d,d,d,0,0,c.width,c.height);
   renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);gallery.remove(p);
  }
  paint();if(!interactive)return;
  c.tabIndex=0;c.setAttribute('aria-label','Rotate product with arrow keys or drag');
  container.classList.add('inspect');
  let x,y;
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY;e.stopPropagation();};
  c.onpointermove=e=>{
   if(!c.hasPointerCapture(e.pointerId))return;
   angle+=(e.clientX-x)*.025;tilt=THREE.MathUtils.clamp(tilt+(e.clientY-y)*.02,-1.5,1.5);
   x=e.clientX;y=e.clientY;paint();
  };
  c.onkeydown=e=>{
   if(!e.key.startsWith('Arrow'))return;e.preventDefault();e.stopPropagation();
   angle+=e.key==='ArrowRight'?.35:e.key==='ArrowLeft'?-.35:0;
   tilt+=e.key==='ArrowDown'?.25:e.key==='ArrowUp'?-.25:0;paint();
  };
 }
 // Live till portrait, rendered from the same rig as the cashier.
 const booth=litScene(),host=mensch({haut:'#E8B48A',haar:'#5A3825',hemd:'#2E9E4F',schuerze:'#FFC845',hose:'#2C3A44'},'oversized');
 const helper=mensch({haut:'#C68B5E',haar:'#2B1B12',hemd:'#2E9E4F',schuerze:'#FFC845'},'tracksuit');
 booth.add(host,helper);booth.background=new THREE.Color('#d6e8df');
 const closeUp=new THREE.PerspectiveCamera(33,.8,.05,4);

 let lastPortrait=-1,lastCanvas;
 function portrait(t,help){
  const box=document.querySelector((help?'#frag':'#kasse')+':not([hidden]) .avatar');
  if(!box)return;
  let c=box.querySelector('canvas');
  if(!c){
   c=document.createElement('canvas');c.width=240;c.height=300;
   box.replaceChildren(c);
  }
  if(c===lastCanvas&&Math.abs(lastPortrait-t)<.06)return;
  lastCanvas=c;
  lastPortrait=t;
  host.visible=!help;helper.visible=help;
  const speaker=help?helper:host,u=speaker.userData;
  const y=u.bones?(help?1.53:1.47):1.57;
  closeUp.position.set(0,y+.035,.809);closeUp.lookAt(0,y,0);
  bewege(speaker,0,0,.06);
  u.portrait=true;
  const talking=window.speechSynthesis?.speaking&&!window.speechSynthesis.paused;
  u.talk=talking?Math.round(2+1.4*Math.sin(t*24)+.6*Math.cos(t*37))*.25:0;
  u.kopf.rotation.set(.01+.036*Math.sin(t*3)+.04*u.talk,.09*Math.sin(t*1.9),.035*Math.sin(t*2.4));
  pose(speaker);
  const ratio=renderer.getPixelRatio(),h=Math.min(300/ratio,canvas.clientHeight),w=.8*h;
  renderer.setViewport(0,0,w,h);renderer.setScissor(0,0,w,h);renderer.setScissorTest(true);
  renderer.render(booth,closeUp);
  c.getContext('2d').drawImage(canvas,0,canvas.height-h*ratio,w*ratio,h*ratio,0,0,240,300);
  renderer.setScissorTest(false);renderer.setViewport(0,0,canvas.clientWidth,canvas.clientHeight);
 }
 const trolley=litScene(),view=new THREE.PerspectiveCamera(64,1,.05,4),load=new THREE.Group();
 const frameParts=new Sammler();wagen(0,0,0,frameParts);
 trolley.add(frameParts.mesh(glanz({...polish,vertexColors:true})),load);
 let lastCart='',previous={},lastYaw,sway=0;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const cartGroup=new THREE.Group();
 cartGroup.add(...trolley.children.filter(o=>!o.isLight));trolley.add(cartGroup);
 function drawCart(st,aspect){
  const key=JSON.stringify(st.cart);
  if(lastCart!==key){
   load.clear();lastCart=key;
   const items=Object.entries(st.cart).flatMap(([id,n])=>Array(Math.min(n,18)).fill(id)).slice(-18);
   const seen={};
   items.forEach((id,i)=>{
    const p=product(id),size=Math.min(.222,p.userData.size);
    p.scale.setScalar(size/p.userData.size);
    p.position.set((i%3-1)*.153,.472+p.userData.height*p.scale.y*.5+Math.floor(i/9)*.145,.32-Math.floor(i%9/3)*.214);
    p.rotation.set(-.1,Math.PI+.3*Math.sin(i),.18*Math.cos(i));
    seen[id]=(seen[id]||0)+1;
    if(!reduced&&seen[id]>(previous[id]||0))p.userData.drop={at:st.t,base:p.position.clone(),roll:p.rotation.z};
    load.add(p);
   });
   previous={...st.cart};
  }

  for(const p of load.children){
   const d=p.userData.drop;if(!d)continue;
   const u=THREE.MathUtils.clamp((st.t-d.at)/.54,0,1);
   const bounce=u<.77?1-(u/.77)**2:.085*Math.sin(Math.PI*(u-.77)/.23);
   p.position.copy(d.base);p.position.y+=bounce*.71;
   p.position.x-=d.base.x*(1-u);p.rotation.z=d.roll+.58*(1-u)**2;
   if(u===1)delete p.userData.drop;
  }
  if(!reduced){
   const turn=THREE.MathUtils.clamp(st.yaw-(lastYaw??st.yaw),-.15,.15);
   lastYaw=st.yaw;sway=.82*sway+.18*turn;
   cartGroup.rotation.y=-sway;cartGroup.position.x=-.48*sway;
  }
  view.aspect=aspect;view.updateProjectionMatrix();
  view.position.set((st.bob||0)*.24,1.62+(st.bob||0)*.28,-.89);
  view.rotation.set(-.18+Math.min(.24,Math.max(-.12,st.pitch||0)),Math.PI,0,'YXZ');
  renderer.autoClear=false;renderer.clearDepth();renderer.render(trolley,view);renderer.autoClear=true;
 }
 // Reuse a single instanced mesh for the optional floor guide.
 const arrow=new THREE.Shape();
 arrow.moveTo(0,.15);arrow.lineTo(-.145,-.005);arrow.lineTo(-.145,-.115);
 arrow.lineTo(0,.023);arrow.lineTo(.145,-.115);arrow.lineTo(.145,-.005);arrow.closePath();
 const guide=new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow),new THREE.MeshBasicMaterial({
  color:0x007963,transparent:true,opacity:.91,depthWrite:false,side:THREE.DoubleSide}),72);
 guide.frustumCulled=false;guide.visible=false;scene.add(guide);
 function guidePath(path,t){
  guide.visible=!!path?.length;if(!guide.visible)return;
  let count=0,dist=.32;
  for(let i=1;i<path.length&&count<72;i++){
   const a=path[i-1],b=path[i],x=b.x-a.x,z=b.z-a.z,length=Math.hypot(x,z);
   while(dist<length&&count<72){
    const k=reduced?1:1+.16*Math.sin(t*5-count*.8);
    const m=mat(a.x+x*dist/length,.032,a.z+z*dist/length,k,k,1,-Math.PI/2,0,Math.atan2(-x,-z));
    guide.setMatrixAt(count++,m);dist+=.58;
   }
   dist-=length;
  }
  guide.count=count;guide.instanceMatrix.needsUpdate=true;
 }
 // Depth-only ambient occlusion in view metres, followed by a soft
 // highlight roll-off. Keep the HUD and inspection canvases ungraded.
 function finishPass(){
  const depth=new THREE.DepthTexture(1,1);
  const target=new THREE.WebGLRenderTarget(1,1,{depthTexture:depth,samples:2,type:THREE.HalfFloatType});
  const screen=new THREE.Scene(),lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const fx=new THREE.ShaderMaterial({
   uniforms:{picture:{value:target.texture},depthImage:{value:depth},scale:{value:new THREE.Vector2()}},
   vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 coord;
    uniform sampler2D picture,depthImage;
    uniform vec2 scale;
    float distanceAt(vec2 uv){return 12./(120.-texture2D(depthImage,uv).r*119.9);}
    vec3 surface(vec2 uv){return vec3((uv-.5)*scale,-1.)*distanceAt(uv);}
    void main(){
     vec3 p=surface(coord);
     vec3 n=normalize(cross(dFdx(p),dFdy(p)));
     vec2 dir=vec2(.82,.57);
     float shade=0.;
     for(int i=0;i<14;i++){
      float r=(float(i)+1.)/14.;
      vec2 uv=coord+dir*(.012+.32*r*r)/(scale*max(.35,-p.z));
      vec3 d=surface(uv)-p;
      float len=length(d);
      shade+=max(0.,dot(n,d)-.0018-.09*len)/(.001+len)*(1.-smoothstep(.05,.46,len));
      dir=mat2(-.737,.676,-.676,-.737)*dir;
     }
     vec3 c=texture2D(picture,coord).rgb;
     c*=1.-min(.54,shade*.139);
     c=pow(max(c,vec3(0.)),vec3(1.065))*1.12;
     c=min(c,.73)+.27*(1.-exp(-max(c-.73,0.)/.27));
     vec2 v=coord-.5;
     gl_FragColor=vec4(c*(1.-.21*dot(v,v)),1.);
     #include <colorspace_fragment>
    }`
  });
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),fx);screen.add(quad);
  return {
   draw(){
    target.setSize(canvas.width,canvas.height);
    const sy=2*Math.tan(camera.fov*Math.PI/360);
    fx.uniforms.scale.value.set(sy*camera.aspect,sy);
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(screen,lens);
   },
   dispose(){target.dispose();quad.geometry.dispose();fx.dispose();}
  };
 }
 if(schoen)lightStore();
 const finish=studio&&!opts.mobil&&renderer.extensions.has('EXT_color_buffer_float')?finishPass():null;
 function frame(st){
  guidePath(st.path,st.t);
  const delta=Math.max(0,Math.min(.1,(st.t||0)-tAlt));
  const t=st.t||0,w=canvas.clientWidth||300,h=canvas.clientHeight||300;
  if(t<tAlt){previous={};lastYaw=undefined;sway=0;lastCart='';}
  displayProduce(st);syncStock(st.cart);welt3d(st,t);if(st.kasse||st.help)portrait(t,st.help);
  if(st.views){

   /* Teamfiguren laufen, wenn sich ihr Team bewegt */
   figuren.forEach((f,j)=>{const o=st.views[j];if(!o)return;const u=f.userData,alt=u.alt||{x:o.x,z:o.z};
    const weg=Math.hypot(o.x-alt.x,o.z-alt.z);u.phase=(u.phase||0)+weg*4.2;u.alt={x:o.x,z:o.z};
    f.position.set(o.x,0,o.z);f.rotation.y=Math.PI-o.yaw;bewege(f,u.phase,weg>delta*.1?1:0,delta);});
   /* Geteilter Bildschirm: links Team 1, rechts Team 2 */
   renderer.setScissorTest(true);
   st.views.forEach((v,i)=>{
    figuren.forEach((f,j)=>{const o=st.views[j];f.visible=j!==i&&!!o;});
    kamera(v,(w/2)/h,v.fov);markieren(v.hover,t);
    renderer.setViewport(i*w/2,0,w/2,h);renderer.setScissor(i*w/2,0,w/2,h);
    renderer.render(scene,camera);
   });
   renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
   return;
  }
  figuren.forEach(f=>f.visible=false);
  kamera(st,w/h,st.fov);markieren(st.hover,t);
  if(finish)finish.draw();else renderer.render(scene,camera);
  if(st.cart&&st.showCart)drawCart(st,w/h);
 }
 /* Alles freigeben (Neuaufbau bei "Shuffle day") */
 function weg(){
  for(const item of [trolley,booth,...catalog.values()])item.traverse(o=>{o.skeleton?.dispose();o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>{m.map?.dispose();m.userData.detail?.dispose();m.dispose();});else o.material?.dispose();});
  for(const trays of lots.values())for(const t of trays)t.batch.dispose();
  for(const {near,far} of crops.values()){near.dispose();far.dispose();}
  for(const m of surfaces.values()){m.bumpMap.dispose();m.map.dispose();m.dispose();}
  finish?.dispose();guide.dispose();boden.userData.contact?.dispose();env?.dispose();sonne.shadow.dispose();scene.traverse(o=>{o.skeleton?.dispose();if(o.geometry)o.geometry.dispose();const m=o.material;(Array.isArray(m)?m:m?[m]:[]).forEach(x=>{if(x.map)x.map.dispose();x.userData.detail?.dispose();x.dispose();});});renderer.dispose();}
 return {frame,preview,resize,setProfi,renderer,weg,layout:welt.layout};
}
await packs;
window.ShopRender={init};
window.dispatchEvent(new Event('shoprender'));
