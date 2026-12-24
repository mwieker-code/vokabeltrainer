/* =========================================================================
   FREE KICK TOUR – Freistoss-Tour mit den Vokabeln (Year 6, Year 9, History)
   Ueber dem Tor steht das deutsche Wort, im Tor haengen vier Tafeln mit
   englischen Woertern - eine in jeder Ecke. Wer vom Ball zur richtigen
   Tafel wischt, schiesst dorthin. Fuenfzehn Schuesse an drei Orten:
     Bolzplatz  nur der Torwart
     Schulhof   dazu Mauer und Wind
     Stadion    Flutlicht, groessere Mauer, mehr Wind, die Tafeln wandern
   Steuerung: Die Richtung und das Ende des Wischens bestimmen das Ziel,
   die Vorschau folgt der berechneten Flugbahn. Normal stabilisiert das
   Tempo und korrigiert Wind. Ein Bogen im Wischen gibt dem Ball Effet.
   Fair bleibt es so: Nur eine falsche Tafel kostet ein Herz. Gehalten,
   Mauer, Pfosten oder daneben kosten die Serie, nie ein Herz.
   Wie bei den anderen Spielen zaehlt nichts in die Lernfaecher; gespeichert
   werden nur Bestwerte, Touren und die Wahl - je Fach unter eigenem
   Schluessel (z. B. vt6:kick:v1). Die Vokabeln kommen aus window.GAME_DATA
   (games/data.js des Fachs, erzeugt von tools/spiele.cjs) mit allen Units;
   im Menue waehlt man Unit und Abschnitt. Fehlt GAME_DATA, gilt CLIMB_DATA
   (Year 6, Unit 2). Die Spiellogik (start, shoot, update)
   braucht keine Zeichenflaeche, damit die Tests sie ohne Browser spielen.
   ========================================================================= */
(function(){
'use strict';
/* Vokabelquelle: alle Units des Fachs; gespielt wird in der gewaehlten Unit */
const QUELLE=window.GAME_DATA||{fach:'Year 6',schluessel:'vt6',trainer:'../',units:[{id:'y6u2',name:window.CLIMB_DATA.unit,parts:window.CLIMB_DATA.parts}]};
const UNITS=QUELLE.units;
let D=UNITS[0];
const KEY=QUELLE.schluessel+':kick:v1',M=window.KickMusik||null,SP=window.Spieler;
const $=id=>document.getElementById(id);
const menu=$('menu'),stage=$('stage'),over=$('over'),canvas=$('feld'),promptEl=$('prompt'),chips=$('chips');
let ctx=null;try{ctx=canvas.getContext?canvas.getContext('2d'):null;}catch(e){ctx=null;}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const r10=v=>Math.round(v/10)*10;
const ruhig=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)').matches:false;

/* ----------------------------------------------------------------- Regeln */
const SHOTS=15,PER=5,HEARTS=3,UNLOCK=3;
const WINKEL=[10,18,25];   // groesster seitlicher Winkel je Station (Grad); der erste Schuss jeder Station kommt von vorn
/* Torwart in drei Stufen, frei waehlbar. hecht: weitester Sprung (m). Die
   Punkte gleichen aus, damit der leichte Torwart keine Bestwerte verschenkt. */
const TORWART={leicht:{name:'Leicht',read:-0.12,react:0.08,dive:0.85,hecht:1.5,punkte:0.8,info:'langsamer, rät öfter daneben'},
               normal:{name:'Normal',read:0,react:0,dive:1,hecht:2.0,punkte:1,info:'wie gewohnt'},
               stark:{name:'Stark',read:0.12,react:-0.04,dive:1.1,hecht:2.4,punkte:1.25,info:'schneller, ahnt mehr'}};
const torwart=()=>TORWART[G.torwart]||TORWART.normal;
const GW=3.66,GH=2.44,BR=0.11,POST=0.12,WALLZ=9.15,WALLH=1.95;
const RUNUP=0.46,KRAFT_MAX=2800;      // Anlauf (s), hoechstes Tempo der Kraftleiste
/* Zeitlupe: Der Flug wird etwas gedehnt gezeigt, aber nie laenger als 1,25 s. */
const zeitlupe=T=>clamp(T*1.35,0.55,1.25)/T;
/* Drei Orte. D: Abstand zum Tor (m), wall: Spieler in der Mauer, wind: hoechster
   Seitenwind am Tor (m), move: wie weit die Tafeln wandern (m). Der Torwart:
   read = wie oft er die Ecke ahnt, react = Reaktionszeit (s), dive = m/s. */
const ORTE=[
  {id:'bolzplatz',name:'Bolzplatz',D:14,wall:0,wind:0,  move:0,   read:0.25,react:0.34,dive:4.4,info:'Nur du und der Torwart. Wische vom Ball zum richtigen Wort!'},
  {id:'schulhof', name:'Schulhof', D:17,wall:3,wind:0.9,move:0,   read:0.3, react:0.3, dive:4.6,info:'Jetzt mit Mauer und Wind. Wische im Bogen für Kurve!'},
  {id:'stadion',  name:'Stadion',  D:20,wall:4,wind:1.3,move:0.32,read:0.36,react:0.27,dive:4.8,info:'Flutlicht! Die Wörter wandern – ziel genau.'}];
// Die Zielhilfe gilt ausschließlich in Arcade. Wind ist die seitliche
// Abweichung in Metern an der Torlinie, preview der sichtbare Fluganteil.
const MODI={
 arcade:{name:'Arcade',info:'Volle Fluglinie · Wisch oder Doppeltipp',punkte:1,sweet:[600,2400],read:0,react:0,dive:1,wind:1,preview:1,inset:[0,0],lernen:0},
 sport:{name:'Sport',info:'40 % Fluglinie · leichter Wind',punkte:1,sweet:[1000,1770],read:.03,react:.02,dive:1.04,wind:.56,preview:.4,inset:[.19,.1],lernen:.48},
 profi:{name:'Profi',info:'Freies Zielen · voller Wind · ×1,5',punkte:1.5,sweet:[1160,1550],read:.09,react:.045,dive:1.12,wind:1.25,preview:0,inset:[.4,.17],lernen:.75}
};
const boosted={...MODI.sport,sweet:[800,2050]};
const modus=()=>G.duel?.skill==='sniper'?boosted:MODI[G.modus]||MODI.sport;
const manuell=()=>G.modus!=='arcade';
const ort=()=>ORTE[Math.min(ORTE.length-1,Math.floor(G.k/PER))];
const multiplier=()=>(1+0.1*Math.min(G.streak,10))*modus().punkte*torwart().punkte;
const bestKey=id=>(manuell()?G.modus+':':'')+teilKey(id);
/* Die vier Tafeln: 0 oben links, 1 oben rechts, 2 unten links, 3 unten rechts */
const ZONEN=['oben links','oben rechts','unten links','unten rechts'];
const ZFARBE=['#FF7A59','#3CCFBE','#FFC857','#B993FF'];
function tafel(i,zeit){
  const m=(G.mode==='result'?ORTE[G.station]:ort()).move*Math.sin((zeit||0)*0.8+i*1.9),links=i%2===0,oben=i<2;
  return {x0:(links?-3.3:0.4)+m,x1:(links?-0.4:3.3)+m,y0:oben?1.36:0.14,y1:oben?2.3:1.08};
}
const mitte=(i,zeit)=>{const t=tafel(i,zeit);return {x:(t.x0+t.x1)/2,y:(t.y0+t.y1)/2};};
function tafelAn(x,y,zeit){
  for(let i=0;i<4;i++){const t=tafel(i,zeit);if(x>=t.x0-BR*0.5&&x<=t.x1+BR*0.5&&y>=t.y0-BR*0.5&&y<=t.y1+BR*0.5)return i;}
  return -1;
}

// Ursprüngliche IDs aus bestehenden Spielständen übernehmen.
const alteNamen=new Map([['leo','jaro'],['mia','amara'],['messi','rafa'],['ronaldo','davi'],['popp','freya']]);
function spielerId(id){
  const key=alteNamen.get(id)||id;
  return typeof key==='string'&&Object.hasOwn(SP.KADER,key)?key:'jaro';
}
let saved={best:{},tours:{},player:'jaro',modus:'sport',torwart:'normal',unit:null};
try{const p=JSON.parse(localStorage.getItem(KEY));if(p&&p.best&&typeof p.best==='object'&&p.tours&&typeof p.tours==='object')saved={best:p.best,tours:p.tours,player:spielerId(p.player),modus:['profi','arcade'].includes(p.modus)?p.modus:'sport',torwart:TORWART[p.torwart]?p.torwart:'normal',unit:typeof p.unit==='string'?p.unit:null};}catch(e){}
let pokale={};
try{pokale=JSON.parse(localStorage.getItem(KEY+':pokale'))||{};}catch(e){}
const auszeichnungen=[
 ['Hattrick','3 Tore in Serie',()=>G.topSerie>=3],
 ['Winkelkönig','In den Winkel treffen',()=>G.winkel],
 ['Traumkurve','Mit Effet an der Mauer vorbei',()=>G.effet],
 ['Weiße Weste','Tour ohne Wortfehler',()=>G.won&&G.hearts===HEARTS],
 ['Perfekte Tour','Alle 15 Schüsse verwandeln',()=>G.goals===SHOTS]
];
function trophäen(){
 $('pokale').innerHTML=auszeichnungen.map(([name,info])=>'<li class="'+(pokale[name]?'frei':'')+'"><strong>'+(pokale[name]?'★ ':'☆ ')+name+'</strong><span>'+info+'</span></li>').join('');
}
const totalTours=()=>Object.values(saved.tours).reduce((a,b)=>a+(Number(b)||0),0);
const unlocked=()=>totalTours()>=UNLOCK;
const player=()=>G.duel?G.duel.kit:saved.player==='flash'&&!unlocked()?'jaro':saved.player;
function save(){try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(e){}}

const waehleUnit=id=>{D=UNITS.find(u=>u.id===id)||UNITS.find(u=>u.id===QUELLE.start)||UNITS[0];};
waehleUnit(saved.unit);
/* "Ganze Unit": Bestwerte je Unit; Year 6, Unit 2 behaelt den alten Schluessel "all" */
const teilKey=id=>id!=='all'||UNITS.length===1||D.id===QUELLE.altAll?id:'all:'+D.id;
const ALL={id:'all',get name(){return QUELLE.alleName||'Ganze Unit';}};
const wordsOf=id=>id==='all'?D.parts.flatMap(p=>p.words):(D.parts.find(p=>p.id===id)||{words:[]}).words;
const pool=()=>D.parts.flatMap(p=>p.words);
/* Unit-Auswahl im Menue (nur wenn es mehrere gibt) */
function zeigeUnits(){
  let box=$('units');
  if(UNITS.length<2){if(box)box.hidden=true;return;}
  if(!box){box=document.createElement('div');box.id='units';box.className='units';box.setAttribute('role','group');box.setAttribute('aria-label','Unit wählen');$('levels').before(box);}
  box.hidden=false;
  box.innerHTML=UNITS.map(u=>'<button data-unit="'+esc(u.id)+'" aria-pressed="'+(u===D)+'">'+esc(u.name)+'</button>').join('');
  box.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{waehleUnit(b.dataset.unit);saved.unit=D.id;save();showMenu();});
}

const frisch=()=>({mode:'menu',part:null,queue:[],k:0,q:null,options:[],right:0,hearts:HEARTS,score:0,streak:0,topSerie:0,winkel:false,effet:false,goals:0,verlauf:[],
  missed:new Map(),requeued:new Set(),t:0,time:0,aimTime:0,paused:false,shot:null,ft:0,wind:0,wallX:0,lean:0,kx:0,golden:false,
  muster:[],tendenz:0,drall:0,marker:null,markerZone:-1,charge:null,drag:null,bits:[],confetti:[],sparks:[],popups:[],rings:[],shake:0,jubel:0,flash:0,won:false,
  noKeeper:false,bx:0,kbase:0,wallSide:1,modus:saved.modus,torwart:saved.torwart,station:0});
const G=frisch();
let duel;

/* ------------------------------------------------------------- Ablauf */
function start(partId){
  G.duel=null;G.tv=null;
  const words=wordsOf(partId);if(words.length<4)return;
  let queue=[];while(queue.length<SHOTS)queue=queue.concat(shuffle(words));
  eingabeAus();$('pause').textContent='Ⅱ';$('pause').setAttribute('aria-label','Pause');
  const keep=G.noKeeper;Object.assign(G,frisch(),{part:partId,queue,noKeeper:keep});
  menu.hidden=true;over.hidden=true;stage.hidden=false;document.querySelector('main.kick')?.classList.add('spielt');
  try{window.scrollTo(0,0);}catch(e){}
  resize();next();hud();loop();
  M?.stop();M?.start();musikKnopf();M?.sfx('pfiff');
}
function distractors(q){
  const others=pool().filter(w=>w.id!==q.id&&w.en!==q.en&&w.de!==q.de);
  const out=[];
  for(const w of [...shuffle(others.filter(w=>w.pos===q.pos)),...shuffle(others.filter(w=>w.pos!==q.pos))]){
    if(!out.some(o=>o.en===w.en||o.de===w.de))out.push(w);if(out.length===3)break;}
  return out;
}
function next(){
  G.q=G.queue.shift();G.options=shuffle([G.q,...distractors(G.q)]);G.right=G.options.indexOf(G.q);
  eingabeAus();G.drall=0;$('drall').value='0';drallAnzeige();
  $('technik').hidden=!manuell();
  chips.setAttribute('aria-label',manuell()?'Antwort wählen':'Antworten: einmal tippen zielt, nochmal tippen schießt');
  G.shot=null;G.ft=0;G.aimTime=0;G.marker=null;G.markerZone=-1;G.charge=null;G.drag=null;
  const o=ort(),md=modus(),neu=G.k%PER===0;G.station=ORTE.indexOf(o);
  G.wind=o.wind?(Math.random()<0.5?-1:1)*o.wind*md.wind*(0.35+0.65*Math.random()):0;
  const ang=neu?0:(Math.random()<0.5?-1:1)*WINKEL[G.station]*(0.45+0.55*Math.random())*Math.PI/180;
  G.bx=Math.tan(ang)*o.D;
  /* Die Mauer steht auf der Linie vom Ball zu einer der beiden Torhaelften. */
  G.wallSide=Math.random()<0.5?-1:1;
  G.wallX=o.wall?G.bx+(G.wallSide*1.85-G.bx)*WALLZ/o.D:0;
  G.lean=Math.random()<0.45?(Math.random()<0.5?-1:1)*(0.3+Math.random()*0.25):0;
  /* Kommt der Ball von der Seite, deckt der Torwart den kurzen Pfosten etwas mehr. */
  G.tendenz=tendenz();
  G.kbase=G.lean+G.tendenz*.28+clamp(G.bx*0.06,-0.6,0.6);G.kx=G.kbase;
  G.golden=G.k>=2&&Math.random()<0.16;
  if(G.duel){
    const d=G.duel;
    G.bx=d.bx;G.wind=d.skill==='ice'?0:d.wind;G.wallSide=d.wall;
    G.wallX=G.bx+(G.wallSide*1.85-G.bx)*WALLZ/o.D;
    G.lean=G.kbase=G.kx=d.human?0:d.lean;G.golden=false;
  }
  G.mode=neu?'intro':'aim';G.t=0;
  layout();
  promptEl.textContent=G.q.de;
  chips.innerHTML=G.options.map((w,i)=>'<button data-zone="'+i+'" lang="en" aria-label="'+ZONEN[i]+': '+esc(w.en)+'"><span aria-hidden="true">'+['↖','↗','↙','↘'][i]+'</span>'+esc(w.en)+'</button>').join('');
  chips.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>chip(Number(b.dataset.zone)));
  mark();hud();
  resize();
  if(neu&&G.k>0&&!G.duel)M?.sfx('pfiff');
}
function mark(){
  $('hilfe').textContent=!manuell()?'Zum Wort wischen oder 2× tippen':
    G.tendenz?'Torwart erwartet '+(G.tendenz<0?'links':'rechts')+' · Im Grün loslassen':
    G.marker?(G.duel?'Goldring für die Statistik · Im Grün loslassen':'Goldring +60 · Im Grün loslassen'):'Wort wählen und im Tor zielen';
  $('schuss').disabled=G.paused||!G.marker||G.mode!=='aim';
  $('drall').disabled=G.paused||G.mode!=='aim'||!G.marker||!!G.charge;
  $('schussText').textContent=G.charge?'Loslassen':G.marker?'Schuss halten':'Ziel wählen';
  const [lo,hi]=modus().sweet;
  $('kraft').style.setProperty('--von',(100*(lo-300)/(KRAFT_MAX-300))+'%');
  $('kraft').style.setProperty('--bis',(100*(hi-300)/(KRAFT_MAX-300))+'%');
  $('kraft').style.setProperty('--stand','0%');
  chips.querySelectorAll('[data-zone]').forEach(b=>{const i=Number(b.dataset.zone),R=G.shot&&G.shot.done?G.shot:null;
    b.setAttribute('aria-pressed',String(i===G.markerZone));
    b.classList.toggle('right',!!R&&i===G.right&&(R.kind==='tor'||R.kind==='falsch'));
    b.classList.toggle('wrong',!!R&&R.kind==='falsch'&&i===R.antwort);});
}
function popup(text,color,big){G.popups.push({text,color:color||'#FFC857',life:big?1.8:1.3,big:!!big,age:0});}

/* Ein Schuss: Ziel (tx, ty) in der Torebene in Metern, Wischtempo u, Effet c
   (m Ausbeulung in der Flugmitte). Alles wird beim Abschuss entschieden und
   danach nur noch gezeigt. */
function shoot(inp){
  if(G.paused||G.mode!=='aim')return null;
  if(G.duel&&!G.duel.released){duel.seal(inp);return null;}
  const R=plan(inp);
  if(G.duel?.defense)window.KickDuel.defend(R,G.duel.defense);
  // Nur abgegebene Schüsse verändern das Gedächtnis. Vier Versuche pro Tour merken.
  if(Math.abs(R.fx)>.25){
    G.muster.push(Math.sign(R.fx));if(G.muster.length>4)G.muster.shift();
  }
  R.umspielt=!!ort().wall&&Math.abs(R.c)>.3&&!R.blocked&&flugbahn({...inp,c:0}).blocked;
  G.shot=R;G.mode='anlauf';G.t=0;G.marker=null;G.markerZone=-1;G.charge=null;G.drag=null;mark();
  return R;
}
/* Plant einen Schuss, ohne ihn abzugeben (auch fuer die Tests). */
function flugbahn(inp){
  const o=ort(),md=modus(),[lo,hi]=md.sweet;
  const u=clamp(Number(inp.u)||0,0,4000),c=clamp(Number(inp.c)||0,-2.4,2.4)*(G.duel?.skill==='tornado'?1.45:1);
  let tx=clamp(Number(inp.tx)||0,-8,8),ty=Number(inp.ty)||0;
  let v=14+clamp((u-400)/1400,0,1.3)*16,kraft='gut';
  if(u>hi){ty+=(u-hi)/700;kraft='fest';}
  if(u<lo){const f=(lo-u)/lo;ty-=f*1.6;v*=1-f*0.45;kraft='schwach';}
  ty=clamp(ty,BR,8);
  if(G.duel?.skill==='rocket')v*=1.24;
  const bx=G.bx,fx=tx+G.wind,fy=ty,T=Math.hypot(tx-bx,o.D)/v,slow=zeitlupe(T),Tv=T*slow,arc=0.3+0.75*fy+(kraft==='schwach'?0.35:0);
  const zeit=G.time+runTime()+Tv;
  const R={tx,ty,fx,fy,u,c,T,Tv,slow,arc,kraft,wind:G.wind,D:o.D,zeit,src:inp.src||'wisch',golden:G.golden,station:G.station,done:false};
  R.bx=bx;
  R.at=t=>({x:bx+(tx-bx)*t+c*4*t*(1-t)+R.wind*t*t,y:Math.max(BR,BR+(fy-BR)*t+arc*4*t*(1-t)),z:o.D*t});
  /* Mauer */
  let blocked=false;
  if(o.wall){const tw=WALLZ/o.D,p=R.at(tw);blocked=Math.abs(p.x-G.wallX)<o.wall*0.25+BR&&p.y<WALLH+BR+(G.duel?.pressure||0)*.21;R.tw=tw;}
  /* Torebene */
  R.inGoal=Math.abs(fx)<=GW-BR&&fy<=GH-BR;
  const zone=R.inGoal?tafelAn(fx,fy,zeit):-1;
  R.zone=zone;R.knew=zone===G.right;R.blocked=blocked;
  return R;
}
function tendenz(){
  const m=G.muster;
  if(m.length<2||!modus().lernen)return 0;
  const last=m[m.length-1];
  if(last===m[m.length-2])return last;
  const sum=m.reduce((x,y)=>x+y,0);
  return Math.abs(sum)>=2?Math.sign(sum):0;
}
function praezision(i,zeit){
  const t=tafel(i,zeit),[dx,dy]=modus().inset;
  const x0=t.x0+dx,x1=t.x1-dx,y0=t.y0+dy,y1=t.y1-dy;
  return {x0,x1,y0,y1,x:i%2?x1-.23:x0+.23,y:i<2?y1-.17:y0+.17};
}
function plan(inp){
  const R=flugbahn(inp);
  const {fx,fy,T,zone,blocked}=R,o=ort(),md=modus();
  const inGoal=R.inGoal,frame=!inGoal&&Math.abs(fx)<GW+POST+BR&&fy<GH+POST+BR;
  /* Torwart: ahnt er die Ecke, fliegt er dorthin, sonst bleibt er stehen oder
     springt auf gut Glueck in eine Ecke. Weiter als torwart().hecht Meter kommt er nicht - ein scharfer Schuss nah an
     den Pfosten ist immer drin, auch wenn er sich schon zur Ecke lehnt. */
  const tw=G.duel?.spider?TORWART.stark:torwart(),read=clamp(o.read+md.read+tw.read,0,0.95),react=Math.max(0.12,o.react-md.react+tw.react),dive=o.dive*md.dive*tw.dive,kx0=G.kx;
  const vorgriff=G.tendenz!==0&&md.lernen>0&&Math.random()<md.lernen;
  const reads=G.duel?.skill==='fake'?false:vorgriff?Math.sign(fx)===G.tendenz:Math.random()<read;
  const aimX=G.duel?.skill==='fake'?-Math.sign(fx)*2.1:vorgriff?G.tendenz*2.35:reads?fx:Math.random()<0.3?kx0:(Math.random()<0.5?-1:1)*2.4;
  const startzeit=vorgriff?Math.max(.09,react-.12):react;
  const reach=Math.max(0,T-startzeit),dist=aimX-kx0,kxT=kx0+Math.sign(dist)*Math.min(Math.abs(dist),dive*reach,tw.hecht);
  const weit=fy>1.95?0.55:fy<0.45?0.6:0.75;
  const saved_=!G.noKeeper&&(Math.abs(fx-kxT)<weit||(Math.abs(kxT-kx0)<0.5&&Math.abs(fx-kx0)<0.55&&fy<1.4));
  R.keeper={kx0,kxT,aimX,aimY:reads?fy:1.25,react:startzeit,vorgriff,reads,saved:saved_,caught:saved_&&Math.abs(fx-kxT)<0.4};
  // Die Antwort steht vor dem Anlauf fest. Ein Schussfehler kostet nur die Serie.
  R.antwort=manuell()&&Number.isInteger(inp.antwort)&&inp.antwort>=0&&inp.antwort<4?inp.antwort:zone;
  R.knew=R.antwort===G.right;
  const feld=zone<0?null:praezision(zone,R.zeit);
  R.punktgenau=manuell()&&!!feld&&Math.hypot((fx-feld.x)/.23,(fy-feld.y)/.17)<=1;
  if(R.antwort>=0&&!R.knew)R.kind='falsch';
  else if(blocked)R.kind='mauer';
  else if(manuell()&&feld&&(zone!==G.right||fx<feld.x0||fx>feld.x1||fy<feld.y0||fy>feld.y1))R.kind='knapp';
  else if(zone===G.right)R.kind=saved_?'gehalten':'tor';
  else if(frame)R.kind=fy>=GH-BR-0.02&&Math.abs(fx)<GW?'latte':'pfosten';
  else if(inGoal)R.kind='zwischen';
  else R.kind=fy>GH?'drueber':'daneben';
  R.tEvent=blocked?R.tw:R.kind==='gehalten'?(o.D-0.35)/o.D:1;
  return R;
}
function requeue(){
  if(!G.requeued.has(G.q.id)){G.requeued.add(G.q.id);G.queue.splice(Math.min(3,G.queue.length),0,G.q);}
}
const TEXT={knapp:'KNAPP VORBEI',tor:'TOR!',gehalten:'GEHALTEN!',mauer:'MAUER!',pfosten:'PFOSTEN!',latte:'LATTE!',zwischen:'ZWISCHEN DEN WÖRTERN',daneben:'DANEBEN',drueber:'DRÜBER',falsch:'FALSCHES WORT'};
function resolve(R){
  G.verlauf.push(R.kind);R.done=true;G.k++;G.mode='result';G.t=0;
  const md=modus(),[lo,hi]=md.sweet,secs=G.aimTime;
  R.bonus=[];
  if(R.kind==='tor'){
    let pts=r10(100*multiplier()*(R.golden?2:1));
    if(R.punktgenau)R.bonus.push(['Präzision',60]);
    if(Math.abs(R.fx)>2.8&&R.fy>1.75)R.bonus.push(['Winkel',50]);
    if(ORTE[R.station].wall&&Math.abs(R.c)>=0.7)R.bonus.push(['Kurve',50]);
    if((R.src==='wisch'||manuell())&&R.u>=lo+(hi-lo)*0.3&&R.u<=hi-(hi-lo)*0.3)R.bonus.push(['Perfekt',30]);
    if(secs<5)R.bonus.push(['Schnell',r10((5-secs)*12)]);
    R.bonus=R.bonus.filter(b=>b[1]>0);
    if(R.bonus.some(([n])=>n==='Winkel'))G.winkel=true;
    if(R.bonus.some(([n])=>n==='Kurve')&&(R.src==='wisch'||manuell())&&R.umspielt)G.effet=true;
    R.points=pts+R.bonus.reduce((a,b)=>a+b[1],0);
    G.score+=R.points;G.streak++;G.topSerie=Math.max(G.topSerie,G.streak);G.goals++;G.jubel=1;G.flash=1;
    if(!G.duel)popup('+'+R.points,R.golden?'#FFD447':'#FFC857');
    if(!G.duel)R.bonus.forEach(b=>popup(b[0]+' +'+b[1],'#7FE0D0'));
    if(!ruhig)konfetti(60);
    G.rings.push({x:R.fx,y:R.fy,life:1});
    M?.sfx('netz');M?.sfx('jubel');
    window.LearningFeedback?.signal('ok');
  }else if(R.kind==='falsch'){
    G.streak=0;G.hearts--;G.shake=0.5;G.missed.set(G.q.id,G.q);requeue();
    M?.fehler();M?.sfx('falsch');
    window.LearningFeedback?.signal('no');
  }else{
    G.streak=0;
    if(!R.knew)requeue();
    M?.sfx(R.kind==='gehalten'?'gehalten':R.kind==='mauer'?'mauer':R.kind==='pfosten'||R.kind==='latte'?'pfosten':'ooh');
    if(R.kind==='pfosten'||R.kind==='latte')funken(R.fx,Math.min(R.fy,GH),R.D);
  }
  if(G.duel)duel.record(R);
  mark();hud();
}
const runTime=()=>G.duel?.feint ? .84 : RUNUP;
function update(dt){
  if(G.paused||G.mode==='menu'||G.mode==='over')return;
  if(G.mode==='lock')return;
  if(G.mode==='tv')return duel.film(dt);
  G.time+=dt;
  if(G.shake>0)G.shake-=dt;if(G.jubel>0)G.jubel-=dt*0.4;if(G.flash>0)G.flash-=dt*2.5;
  for(const b of G.bits){b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=520*dt;b.life-=dt*1.5;}G.bits=G.bits.filter(b=>b.life>0);
  for(const b of G.confetti){b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy=Math.min(b.vy+160*dt,90);b.vx*=1-dt*0.9;b.rot+=b.vr*dt;b.life-=dt*0.4;}G.confetti=G.confetti.filter(b=>b.life>0&&b.y<H+20);
  for(const f of G.sparks){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=(f.g||60)*dt;f.life-=dt*0.8;}G.sparks=G.sparks.filter(f=>f.life>0);
  for(const r of G.rings)r.life-=dt*1.2;G.rings=G.rings.filter(r=>r.life>0);
  for(const p of G.popups){p.life-=dt;p.age+=dt;}G.popups=G.popups.filter(p=>p.life>0);
  if(M)M.tempo(1+0.05*Math.min(G.streak,10));
  if(G.mode==='intro'){G.t+=dt;G.kx=G.kbase;if(G.t>=(ruhig?0.8:2.4)){G.mode='aim';G.t=0;}}
  else if(G.mode==='aim'){
    G.aimTime+=dt;G.kx=G.kbase+(ruhig||G.duel?.human?0:Math.sin(G.time*1.4)*0.16);
    if(G.charge){
      G.charge.t+=dt;
      $('kraft').style.setProperty('--stand',100*kraftAus(ladezeit())+'%');
    }
  }else if(G.mode==='anlauf'){
    G.t+=dt;
    if(G.t>=runTime()){G.mode='flight';G.ft=0;if(G.duel)M?.pressure?.(G.duel,'strike');M?.sfx('schuss');grass();}
  }else if(G.mode==='flight'||G.mode==='result'){
    G.ft+=dt;
    if(G.mode==='flight'&&G.ft/G.shot.Tv>=G.shot.tEvent)resolve(G.shot);
    else if(G.mode==='result'){
      G.t+=dt;
      if(G.t>=(G.shot.kind==='falsch'?2.4:G.shot.kind==='tor'?1.9:1.6)){
        if(G.duel)return duel.after();
        if(G.hearts<=0)return finish(false);
        if(G.k>=SHOTS){G.mode='celebrate';G.t=0;promptEl.textContent='Tour geschafft!';chips.innerHTML='';M?.ziel();return;}
        next();
      }
    }
  }else if(G.mode==='celebrate'){
    G.t+=dt;G.jubel=1;
    if(!ruhig&&Math.random()<dt*5)feuerwerk();
    if(!ruhig&&Math.random()<dt*3)konfetti(14);
    if(G.t>=(ruhig?0.4:2.8))finish(true);
  }
}
function finish(won){
  G.mode='over';G.won=won;
  const neu=[];
  for(const [name,,erreicht] of auszeichnungen){
    if(!pokale[name]&&erreicht()){pokale[name]=true;neu.push(name);}
  }
  try{localStorage.setItem(KEY+':pokale',JSON.stringify(pokale));}catch(e){}
  if(!won)M?.abpfiff();
  const id=G.part,key=bestKey(id),old=saved.best[key]||0,record=G.score>old;
  if(record)saved.best[key]=G.score;
  const before=unlocked();
  if(won)saved.tours[teilKey(id)]=(saved.tours[teilKey(id)]||0)+1;
  const fresh=!before&&unlocked();
  save();
  const missed=[...G.missed.values()];
  const sterne=G.goals>=12?3:G.goals>=8?2:G.goals>=4?1:0;
  stage.hidden=true;over.hidden=false;document.querySelector('main.kick')?.classList.remove('spielt');
  over.innerHTML='<h1>'+(won?'Tour geschafft!':'Abpfiff.')+'</h1>'
    +'<p class="sterne" aria-label="'+sterne+' von 3 Sternen">'+'★'.repeat(sterne)+'<span>'+'★'.repeat(3-sterne)+'</span></p>'
    +'<p class="result">'+G.goals+' Tore aus '+G.k+' Schüssen · '+G.score+' Punkte'+(record&&G.score?' · <strong>neuer Bestwert!</strong>':'')+'</p>'
    +(neu.length?'<p class="unlock">★ Neu gewonnen · '+neu.join(' · ')+'</p>':'')
    +'<p class="rekord">Beste Serie · '+G.topSerie+' Tore &nbsp; / &nbsp; Richtige Ziele · '+G.verlauf.filter(x=>x==='tor'||x==='gehalten').length+'</p>'
    +(fresh?'<p class="unlock">Neu freigeschaltet: Flash der Fuchs spielt jetzt in deinem Team!</p>':'')
    +'<p class="muted">Torwart: '+torwart().name+' · Bestwert'+(' ('+modus().name+')')+': '+(saved.best[key]||0)+' Punkte'+(won?'':' · Drei falsche Wörter beenden die Tour.')+'</p>'
    +'<div class="actions"><button id="again" class="go">Nochmal spielen</button><button id="toMenu">Anderen Abschnitt wählen</button></div>'
    +(missed.length?'<h2>Diese Wörter solltest du noch üben</h2><ul class="missed">'+missed.map(w=>'<li><span>'+esc(w.de)+'</span><strong lang="en">'+esc(w.en)+'</strong></li>').join('')
      +'</ul><p><a class="train" href="'+esc(QUELLE.trainer||'../')+'">Im Vokabeltrainer üben →</a></p>':'<p class="muted">Kein einziges falsches Wort – stark!</p>');
  $('again').onclick=()=>start(id);$('toMenu').onclick=showMenu;
  const h=over.querySelector('h1');h.tabIndex=-1;h.focus();
  window.LearningFeedback?.tone?.('done');
}
function hud(){
  if(G.duel){
    $('shots').textContent='⚽ '+(1+G.duel.pair);$('shots').setAttribute('aria-label','Runde '+(1+G.duel.pair));
    $('points').textContent='SPORT';$('hearts').textContent=G.duel.human?'GK':'VS';
    $('hearts').removeAttribute('aria-label');$('serie').textContent=G.duel.human?'Verdeckter Schuss':'Quick Duel';
    return;
  }
  const ziel=[4,8,12,15].find(n=>n>G.goals);
  $('serie').textContent=G.streak+' in Serie · '+(ziel?G.goals+'/'+ziel+' Tore '+(ziel===15?'🏆':'★'):'Perfekte Tour!');
  $('fortschritt').innerHTML=Array.from({length:SHOTS},(_,i)=>'<i class="'+(G.verlauf[i]||(i===G.k?'aktiv':''))+'"></i>').join('');
  const n=Math.min(G.k+1,SHOTS);$('shots').textContent='⚽ '+n+'/'+SHOTS;$('shots').setAttribute('aria-label','Schuss '+n+' von '+SHOTS);
  $('points').textContent=G.score+' P';
  $('hearts').textContent='♥'.repeat(Math.max(0,G.hearts))+'♡'.repeat(HEARTS-Math.max(0,G.hearts));
  $('hearts').setAttribute('aria-label',Math.max(0,G.hearts)+' von '+HEARTS+' Herzen');
}
function showPlayers(){
  const box=$('players');if(!box)return;
  const missing=Math.max(0,UNLOCK-totalTours());
  const knopf=(id,name,frei,info)=>'<button data-player="'+id+'" aria-pressed="'+(player()===id)+'"'+(frei?'':' disabled')+'><span class="p-bild" aria-hidden="true"></span><span>'+name+(info?'<small>'+info+'</small>':'')+'</span></button>';
  box.innerHTML=Object.entries(SP.KADER).map(([id,k])=>{
    const name=k.name[0]+k.name.slice(1).toLowerCase();
    if(k.fuchs)return knopf(id,name,unlocked(),unlocked()?'der Fuchs':'noch '+missing+'× Tour');
    return knopf(id,name,true,'Nr. '+k.nr);
  }).join('');
  box.querySelectorAll('[data-player]').forEach(b=>{
    b.onclick=()=>{if(b.disabled)return;saved.player=b.dataset.player;save();showPlayers();};

  });
}
function showModes(){
  const box=$('modes');if(!box)return;
  box.innerHTML=Object.entries(MODI).map(([k,m])=>'<button data-modus="'+k+'" aria-pressed="'+(saved.modus===k)+'"><span>'+m.name+'</span><small>'
    +m.info+'</small></button>').join('');
  box.querySelectorAll('[data-modus]').forEach(b=>b.onclick=()=>{saved.modus=b.dataset.modus;G.modus=saved.modus;save();showMenu();});
}
function showKeepers(){
  const box=$('keepers');if(!box)return;
  box.innerHTML=Object.entries(TORWART).map(([k,t])=>'<button data-torwart="'+k+'" aria-pressed="'+(saved.torwart===k)+'"><span>'+t.name+'</span><small>'
    +t.info+(t.punkte!==1?', Punkte ×'+String(t.punkte).replace('.',','):'')+'</small></button>').join('');
  box.querySelectorAll('[data-torwart]').forEach(b=>b.onclick=()=>{saved.torwart=b.dataset.torwart;G.torwart=saved.torwart;save();showKeepers();});
}
function showMenu(){
  if(G.paused){G.paused=false;M?.pause(false);}
  G.mode='menu';G.modus=saved.modus;document.querySelector('main.kick')?.classList.remove('spielt');stage.hidden=true;over.hidden=true;menu.hidden=false;G.torwart=saved.torwart;showPlayers();showModes();showKeepers();M?.stop();musikKnopf();
  zeigeUnits();trophäen();
  $('schnell').onclick=()=>start('all');
  $('schnellInfo').textContent=D.name+' · '+wordsOf('all').length+' Wörter · '+modus().name;
  $('levels').innerHTML=[...D.parts.filter(p=>!p.klein),ALL].map(p=>{
    const n=wordsOf(p.id).length,best=saved.best[bestKey(p.id)]||0,fin=saved.tours[teilKey(p.id)]||0;
    return '<button data-part="'+p.id+'"'+(p.id==='all'?' class="all"':'')+'><span class="l-name">'+esc(p.name)+'</span>'
      +'<span class="l-info">'+n+' Wörter'+(best?' · Bestwert '+best+' P':'')+(fin?' · '+fin+'× Tour geschafft':'')+'</span></button>';
  }).join('');
  $('levels').querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>start(b.dataset.part));
}
function pause(on){
  if(G.mode==='menu'||G.mode==='over'||G.mode==='lock')return;
  if(on)eingabeAus();
  G.paused=on;$('pause').textContent=on?'▶':'II';$('pause').setAttribute('aria-label',on?'Weiter':'Pause');
  mark();M?.pause(on);
}
function musikKnopf(){
  const an=!M||M.an;
  for(const id of ['musik','musikMenu']){const b=$(id);if(!b)continue;
    b.setAttribute('aria-pressed',String(an));b.classList.toggle('aus',!an);
    if(id==='musikMenu')b.textContent=an?'♫ Musik: an':'♫ Musik: aus';
    b.hidden=!M||!M.verfuegbar;}
}
function musikUmschalten(){
  if(!M)return;M.setze(!M.an);
  if(M.an&&!stage.hidden&&G.mode!=='over'&&G.mode!=='celebrate'){M.start();if(G.paused)M.pause(true);}
  musikKnopf();
}

/* ----------------------------------------------------------- Steuerung */
/* Die Antwort lässt sich bis zum Aufladen ändern. */
function chip(i){
  if(G.paused)return pause(false);
  if(G.mode==='intro'){G.mode='aim';G.t=0;}
  if(G.mode!=='aim'||G.drag||G.charge)return;
  if(!manuell()&&G.markerZone===i&&G.marker)return shoot(markerSchuss('knopf'));
  const m=mitte(i,G.time);G.marker={x:m.x,y:m.y};G.markerZone=i;mark();M?.sfx('klick');
}
/* Wischen: in Zeichenflaeche-Einheiten erfasst, damit es auf jedem Geraet
   gleich schnell wirkt. */
function punkt(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*W/(r.width||W),y:(e.clientY-r.top)*H/(r.height||H),t:(e.timeStamp||performance.now())/1000};}
function auswerten(pts){
  if(pts.length<2)return null;
  const S=pts[0],E=pts[pts.length-1],dx=E.x-S.x,dy=E.y-S.y,len=Math.hypot(dx,dy);
  if(len<40||dy>-30)return null;
  // Die ganze Geste bestimmt das Tempo. Eine Pause am Ende ändert es nicht.
  let ende=pts.length-1;
  while(ende>1&&Math.hypot(E.x-pts[ende-1].x,E.y-pts[ende-1].y)<3)ende--;
  const u=len/Math.max(.016,pts[ende].t-S.t);
  /* Bogen: groesste seitliche Abweichung vom geraden Weg */
  let dev=0;for(const p of pts){const d=(dx*(p.y-S.y)-dy*(p.x-S.x))/len;if(Math.abs(d)>Math.abs(dev))dev=d;}
  const ratio=dev/len,c=Math.abs(ratio)<0.05?0:clamp(ratio*9,-2.4,2.4);
  /* Ziel: das Ende des Wischens in der Torebene. Endet er unterhalb des Tors,
     wird die Richtung bis auf Hoehe der unteren Tafeln verlaengert. */
  const o=ort(),yLow=SY(0.6,o.D,0);
  let X=E.x,Y=E.y,flach=false;
  if(E.y>SY(.05,o.D,ebene(E.x,E.y).x)){const f=(yLow-S.y)/(E.y-S.y);X=S.x+dx*f;Y=yLow;flach=true;}
  const e=ebene(X,Y);
  return {tx:e.x,ty:flach?0.6:e.y,u,c,src:'wisch'};
}
// Hilfen behandeln alle vier Ziele gleich. Keine Abfrage der richtigen Antwort.
function zielhilfe(inp,automatisch=false){
  if(!inp||manuell())return inp;
  const s={...inp};
  s.u=inp.src==='knopf'?1250:clamp(1070+(inp.u-600)*.48,1070,2140);
  const i=tafelAn(s.tx,s.ty,G.time);
  if(i>=0){
    const t=tafel(i,G.time);
    s.ty=clamp(s.ty,t.y0+.09,t.y1-.09);
    s.tx=clamp(s.tx,t.x0+.13,t.x1-.13);
  }
  s.tx-=G.wind;
  // Ohne Wischgeste lässt sich keine Kurve zeichnen. Freie Seite ermitteln.
  if(automatisch){
    const r=flugbahn(s);
    if(r.blocked){
      const p=r.at(r.tw);
      s.c=(G.wallX-p.x-G.wallSide*(ort().wall*.25+BR+.13))/(4*r.tw*(1-r.tw));
    }
  }
  return s;
}
function markerSchuss(src){
  const u=G.charge?300+kraftAus(ladezeit())*(KRAFT_MAX-300):1250;
  return zielhilfe({tx:G.marker.x,ty:G.marker.y,u,c:G.drall,antwort:G.markerZone,src},true);
}
function vorschuss(){
  if(G.mode!=='aim'||G.paused)return null;
  if(G.drag&&!manuell())return zielhilfe(auswerten(G.drag));
  return G.marker?markerSchuss(G.charge?'taste':'knopf'):null;
}
function eingabeAus(){
  G.drag=null;G.finger=null;G.charge=null;
  if(G.mode==='aim')mark();
}
function drallAnzeige(){
  G.drall=Number($('drall').value)/100;
  const text=G.drall===0?'Gerade':(G.drall<0?'Links ':'Rechts ')+Math.round(Math.abs(G.drall)/2.4*100)+' %';
  $('drallWert').textContent=text;$('drall').setAttribute('aria-valuetext',text);
}
$('drall').oninput=drallAnzeige;
function ladezeit(){
  return Math.max(G.charge.t,(performance.now()-G.charge.start)/1000);
}
function laden(quelle){
  if(G.mode!=='aim'||G.paused||!G.marker||G.charge||G.drag)return false;
  G.charge={quelle,t:0,start:performance.now()};mark();return true;
}
function abgeben(quelle){
  if(G.charge?.quelle!==quelle||G.mode!=='aim'||G.paused)return;
  shoot(markerSchuss(typeof quelle==='number'?'knopf':'taste'));
}
const schuss=$('schuss');
schuss.onpointerdown=e=>{
  if(e.button!==0||e.isPrimary===false||!laden(e.pointerId))return;
  e.preventDefault();schuss.setPointerCapture?.(e.pointerId);
};
schuss.onpointerup=e=>abgeben(e.pointerId);
schuss.onpointercancel=schuss.onlostpointercapture=e=>{
  if(G.charge?.quelle===e.pointerId)eingabeAus();
};
schuss.oncontextmenu=e=>e.preventDefault();
function visiere(p,neu){
  const ziel=ebene(p.x,p.y),i=tafelAn(ziel.x,ziel.y,G.time);
  if(neu&&i>=0)G.markerZone=i;
  if(G.markerZone<0)return;
  G.marker={x:clamp(ziel.x,-4.8,4.8),y:clamp(ziel.y,.14,2.4)};
  mark();
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||G.drag||G.charge||e.isPrimary===false)return;
  if(G.paused)return pause(false);
  if(G.mode==='intro'){G.mode='aim';G.t=0;}
  if(G.mode!=='aim')return;
  canvas.focus({preventScroll:true});
  G.finger=e.pointerId;G.drag=[punkt(e)];
  if(manuell()){
    const p=G.drag[0];G.vomBall=p.y>SY(0,ort().D,0)+22;
    if(!G.vomBall)visiere(p,true);
  }
  try{canvas.setPointerCapture(e.pointerId);}catch(err){}
});
canvas.addEventListener('pointermove',e=>{
  if(!G.drag||G.finger!==e.pointerId||G.mode!=='aim')return;
  const p=punkt(e),q=G.drag[G.drag.length-1];
  if(Math.hypot(q.x-p.x,q.y-p.y)<.6)return;
  G.drag.push(p);
  if(manuell()&&p.y<SY(0,ort().D,0)+22)visiere(p,G.vomBall);
  if(G.drag.length>180)G.drag=G.drag.filter((_,i)=>i%2===0);
});
canvas.addEventListener('pointerup',e=>{
  if(!G.drag||G.finger!==e.pointerId)return;
  const p=punkt(e),q=G.drag[G.drag.length-1];
  if(Math.hypot(q.x-p.x,q.y-p.y)>2)G.drag.push(p);
  if(manuell()){
    if(p.y<SY(0,ort().D,0)+22)visiere(p,G.vomBall);
    eingabeAus();return;
  }
  const s=vorschuss(),ziel=ebene(p.x,p.y),i=tafelAn(ziel.x,ziel.y,G.time);
  const tap=G.drag.every(q=>Math.hypot(p.x-q.x,p.y-q.y)<9);
  eingabeAus();
  if(s)shoot(s);
  else if(tap&&i>=0)chip(i);
  else if(G.mode==='aim')G.hinweis=1.6;
});
for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(e.pointerId===G.finger)eingabeAus();
});
window.addEventListener('blur',eingabeAus);
// Die Ladezeit ist unabhängig von der Bildrate.
const kraftAus=t=>manuell()?clamp(t/(G.modus==='sport'?1.1:.88),0,1):.5-.5*Math.cos(t*Math.PI*2/1.5);
document.addEventListener('keydown',e=>{
  if(stage.hidden||duel?.locked)return;
  const k=e.key;
  if(k==='p'||k==='Escape'){e.preventDefault();if(!e.repeat)pause(!G.paused);return;}
  if(k==='m'){e.preventDefault();if(!e.repeat)musikUmschalten();return;}
  if(G.charge&&G.charge.quelle===k){e.preventDefault();return;}
  if(G.drag||G.paused||G.charge)return;
  if(['1','2','3','4'].includes(k)){
    e.preventDefault();if(!e.repeat){chip(Number(k)-1);canvas.focus({preventScroll:true});}return;
  }
  if(k===' '||k==='Enter'){
    if(e.repeat||e.target.closest?.('.bar')||k==='Enter'&&e.target.closest?.('#chips'))return;
    if(!G.marker&&e.target.closest?.('#chips'))return;
    e.preventDefault();if(!G.marker&&!manuell())chip(0);laden(k);return;
  }
  if(!G.marker||G.mode!=='aim')return;
  if(manuell()&&['a','d','s'].includes(k.toLowerCase())){
    e.preventDefault();$('drall').value=k.toLowerCase()==='s'?0:clamp(Math.round(G.drall*100)+(k.toLowerCase()==='a'?-20:20),-240,240);
    drallAnzeige();return;
  }
  if(!k.startsWith('Arrow')||e.target===$('drall'))return;
  e.preventDefault();
  if(k==='ArrowLeft'||k==='ArrowRight')G.marker.x=clamp(G.marker.x+(k==='ArrowLeft'?-1:1)*(manuell() ? .15 : .45),-4.8,4.8);
  else if(manuell())G.marker.y=clamp(G.marker.y+(k==='ArrowUp' ? .08 : -.08),.14,2.4);
  else G.marker.y=k==='ArrowUp'?1.83:.61;
  if(!manuell())G.markerZone=tafelAn(G.marker.x,G.marker.y,G.time);
  mark();
});
document.addEventListener('keyup',e=>{
  if(!stage.hidden&&G.charge?.quelle===e.key){e.preventDefault();abgeben(e.key);}
});
$('pause').onclick=()=>pause(!G.paused);
if($('musik'))$('musik').onclick=musikUmschalten;
if($('musikMenu'))$('musikMenu').onclick=musikUmschalten;
$('quit').onclick=()=>G.duel?duel.exit():showMenu();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!duel?.locked)pause(true);});
window.addEventListener('resize',resize);

/* ============================================================ Zeichnen
   Kamera hinter dem Ball: Was z Meter vor dem Ball liegt, steht d = z + CZ
   vor der Kamera und wird mit F/d verkleinert. Die Kamera steht CH hoch;
   F und CH werden je Ort so gewaehlt, dass das Tor immer gleich breit ist
   und der Ball unten im Bild liegt. */
const W=360;let H=560;
const CZ=9;let F=900,CH=3,Y0=190;
const FONT='Inter,system-ui,-apple-system,"Segoe UI",sans-serif';
const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
/* Die Kamera steht hinter dem Ball und blickt zur Tormitte. Liegt der Ball
   seitlich (G.bx), ist sie gedreht: (cfx, cfz) ist ihre Blickrichtung, (CX, CZW)
   ihr Standort. Tiefe und Seite eines Punktes haengen dann von x und z ab -
   deshalb nimmt SY und sc ein x mit. Fehlt es, gilt das x des letzten SX. */
let cfx=0,cfz=1,CX=0,CZW=-CZ,LX=0;
const tiefe=(x,z)=>Math.max(0.3,(x-CX)*cfx+(z-CZW)*cfz);
const seite=(x,z)=>(x-CX)*cfz-(z-CZW)*cfx;
const sc=(z,x)=>F/tiefe(x===undefined?LX:x,z);
const SX=(x,z)=>{LX=x;return W/2+seite(x,z)*F/tiefe(x,z);};
const SY=(y,z,x)=>Y0+(CH-y)*sc(z,x);
const ballSX=()=>SX(G.bx,0),ballSY=()=>SY(0,0,G.bx);
/* Bildpunkt -> Punkt in der Torebene (z = D) */
function ebene(X,Y){
  const D=ort().D,a=(X-W/2)/F,d=(D-CZW)/Math.max(0.05,cfz-cfx*a);
  return {x:CX+d*(cfz*a+cfx),y:CH-(Y-Y0)*d/F};
}
function layout(){
  /* Weiter weg wirkt das Tor etwas kleiner; auf kleinen Bildschirmen auch. */
  const o=ort(),L=Math.hypot(G.bx,o.D);cfx=-G.bx/L;cfz=o.D/L;CX=G.bx-cfx*CZ;CZW=-cfz*CZ;
  const dG=L+CZ,breite=310*Math.sqrt(14/o.D)*clamp(H/470,0.8,1.04);F=breite*dG/(2*GW);
  const ballY=H*0.87,topY=Math.max(H*0.3,124);
  CH=clamp((ballY-topY-GH*F/dG)/(F*(1/CZ-1/dG)),1.2,5);Y0=ballY-CH*F/CZ;
}
function resize(){
  if(!ctx||stage.hidden)return;
  const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
  const dpr=clamp(r.width/W*(window.devicePixelRatio||1),2,3);
  H=Math.max(200,Math.round(W*r.height/r.width));
  if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  layout();
}
function rounded(x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function quad(x1,z1,x2,z2,y){ctx.beginPath();ctx.moveTo(SX(x1,z1),SY(y||0,z1));ctx.lineTo(SX(x2,z1),SY(y||0,z1));ctx.lineTo(SX(x2,z2),SY(y||0,z2));ctx.lineTo(SX(x1,z2),SY(y||0,z2));ctx.closePath();}
function fitLines(text,max,size,weight){
  ctx.font=(weight||800)+' '+size+'px '+FONT;
  const words=String(text).split(' ');let lines=[],line='';
  for(const w of words){const probe=line?line+' '+w:w;if(ctx.measureText(probe).width<=max||!line)line=probe;else{lines.push(line);line=w;}}
  if(line)lines.push(line);return lines;
}
/* Schrift so gross wie moeglich, hoechstens zwei Zeilen */
const fitCache=new Map();
function fitText(text,max,big,small,weight){
  const key=text+'|'+Math.round(max)+'|'+Math.round(big)+'|'+small+'|'+weight;
  if(fitCache.has(key))return fitCache.get(key);
  if(fitCache.size>400)fitCache.clear();
  const r=fitTextNeu(text,max,big,small,weight);fitCache.set(key,r);return r;
}
function fitTextNeu(text,max,big,small,weight){
  big=Math.round(big);
  for(let s=big;s>=small;s--){const l=fitLines(text,max,s,weight);if(l.length<=2&&l.every(x=>ctx.measureText(x).width<=max))return {size:s,lines:l};}
  const l=fitLines(text,max,small,weight);if(l.length>2){l.length=2;l[1]=l[1].replace(/.{0,2}$/,'…');}return {size:small,lines:l};
}

/* --------------------------------------------------------- Hintergruende */
function himmel(c){
  const g=ctx.createLinearGradient(0,0,0,Y0+4);c.forEach((f,i)=>g.addColorStop(i/(c.length-1),f));
  ctx.fillStyle=g;ctx.fillRect(-40,-40,W+80,Y0+44);
}
function wolken(a,farbe){
  for(let i=0;i<4;i++){const cx=((rnd(i+7)*W*1.6+G.time*(3+i*1.5))%(W+160))-80,cy=Y0*(0.12+rnd(i+70)*0.35);
    ctx.fillStyle=farbe||'rgba(255,255,255,'+a+')';ctx.beginPath();ctx.ellipse(cx,cy,30,8,0,0,7);ctx.ellipse(cx+20,cy+4,24,7,0,0,7);ctx.ellipse(cx-18,cy+4,20,6,0,0,7);ctx.fill();}
}
function sonne(x,y,r,kern,halo){
  const g=ctx.createRadialGradient(x,y,2,x,y,r*4.5);g.addColorStop(0,halo);g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(x-r*5,y-r*5,r*10,r*10);ctx.fillStyle=kern;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
}
function baumkrone(x,z,h,seed,farbe){
  const X=SX(x,z),Yb=SY(0,z),s=sc(z),r=h*0.32*s;
  ctx.fillStyle='#4A3526';ctx.fillRect(X-r*0.12,Yb-h*0.45*s,r*0.24,h*0.45*s);
  ctx.fillStyle=farbe;for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(X+(rnd(seed+i)-0.5)*r*1.1,Yb-h*s*(0.62+rnd(seed+i+9)*0.2),r*(0.7+rnd(seed+i+3)*0.4),0,7);ctx.fill();}
}
function bolzplatzHinten(){
  const o=ort();
  himmel(['#4F9BE0','#9CCBF0','#FFE2B8']);
  sonne(W*0.78,Y0*0.42,16,'#FFF6DA','rgba(255,236,190,.7)');
  wolken(0.7);
  /* Haeuser am Horizont */
  for(let i=0;i<9;i++){const x=-40+i*24,z=o.D+60,w=10+rnd(i)*8,h=6+rnd(i+3)*9,X=SX(x,z),Yb=SY(0,z),s=sc(z);
    ctx.fillStyle=['#C98B6B','#B9775C','#D4A27F'][i%3];ctx.fillRect(X,Yb-h*s,w*s,h*s);
    ctx.fillStyle='#8E4E3B';ctx.beginPath();ctx.moveTo(X-1,Yb-h*s);ctx.lineTo(X+w*s/2,Yb-(h+4)*s);ctx.lineTo(X+w*s+1,Yb-h*s);ctx.fill();
    ctx.fillStyle='rgba(255,240,200,.75)';for(let j=0;j<2;j++)ctx.fillRect(X+(2+j*4)*s,Yb-(h-2)*s,2*s,2*s);}
  for(let i=0;i<12;i++)baumkrone(-34+i*6.2+rnd(i)*3,o.D+14+rnd(i+5)*8,8+rnd(i+2)*4,i*5,i%2?'#3F7F4E':'#356E43');
  /* Maschendrahtzaun */
  const zf=o.D+5,hf=3.2;
  ctx.strokeStyle='rgba(60,70,80,.32)';ctx.lineWidth=1;
  for(let x=-30;x<30;x+=0.8){ctx.beginPath();ctx.moveTo(SX(x,zf),SY(0,zf));ctx.lineTo(SX(x+hf*0.5,zf),SY(hf,zf));ctx.moveTo(SX(x+hf*0.5,zf),SY(0,zf));ctx.lineTo(SX(x,zf),SY(hf,zf));ctx.stroke();}
  ctx.strokeStyle='#5E6A75';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(SX(-30,zf),SY(hf,zf));ctx.lineTo(SX(30,zf),SY(hf,zf));ctx.stroke();
  for(let x=-30;x<=30;x+=4){ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(SX(x,zf),SY(0,zf));ctx.lineTo(SX(x,zf),SY(hf,zf));ctx.stroke();}
}
function schulhofHinten(){
  const o=ort(),zb=o.D+13;
  himmel(['#2E3A86','#8E5BA8','#FF9E6B','#FFD19A']);
  sonne(W*0.2,Y0*0.78,18,'#FFE7B0','rgba(255,170,110,.75)');
  wolken(0,'rgba(255,190,170,.45)');
  /* Schulgebaeude aus Backstein */
  const x0=-17,x1=17,h=9.5,X0=SX(x0,zb),Yb0=SY(0,zb,x0),Yt0=SY(h,zb,x0),X1=SX(x1,zb),Yb1=SY(0,zb,x1),Yt1=SY(h,zb,x1),s=sc(zb,0);
  ctx.fillStyle='#B5523B';ctx.beginPath();ctx.moveTo(X0,Yt0);ctx.lineTo(X1,Yt1);ctx.lineTo(X1,Yb1);ctx.lineTo(X0,Yb0);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(90,30,20,.22)';ctx.lineWidth=0.8;
  for(let f=0.03;f<1;f+=0.035){ctx.beginPath();ctx.moveTo(X0,lerp(Yt0,Yb0,f));ctx.lineTo(X1,lerp(Yt1,Yb1,f));ctx.stroke();}
  ctx.fillStyle='#4A2B2B';ctx.beginPath();ctx.moveTo(X0-4,Yt0-5);ctx.lineTo(X1+4,Yt1-5);ctx.lineTo(X1+4,Yt1+1);ctx.lineTo(X0-4,Yt0+1);ctx.closePath();ctx.fill();
  for(let r=0;r<2;r++)for(let i=0;i<10;i++){const wx=SX(x0+1.2+i*3.3,zb),wy=SY(h-1.6-r*3.6,zb),lit=rnd(i+r*10)>0.45;
    ctx.fillStyle=lit?'#FFD98A':'#3E4F6A';ctx.fillRect(wx,wy,2.2*s,1.8*s);ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillRect(wx+1.05*s,wy,0.12*s,1.8*s);}
  /* Eingang, Schild und Uhr */
  ctx.fillStyle='#2F3A4F';ctx.fillRect(SX(-1.2,zb),SY(2.6,zb),2.4*s,2.6*s);
  ctx.fillStyle='#F4F1EA';rounded(SX(-3.2,zb),SY(3.6,zb),6.4*s,0.9*s,2);ctx.fill();
  ctx.fillStyle='#2F3A4F';ctx.font='800 '+Math.max(6,0.62*s)+'px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('SCHOOL',SX(0,zb),SY(3.15,zb));
  const cx=SX(0,zb),cy=SY(h+0.9,zb),cr=0.85*s;ctx.fillStyle='#F4F1EA';ctx.beginPath();ctx.arc(cx,cy,cr,0,7);ctx.fill();
  ctx.strokeStyle='#2F3A4F';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx,cy-cr*0.7);ctx.moveTo(cx,cy);ctx.lineTo(cx+cr*0.5,cy+cr*0.2);ctx.stroke();
  for(let i=0;i<6;i++)baumkrone(i<3?-26+i*3:20+i*2.4,zb-2+rnd(i)*3,9+rnd(i+1)*3,i*7,'#2F6B44');
  /* Hecke */
  const zh=o.D+3.5;ctx.fillStyle='#2E6B3F';ctx.beginPath();ctx.moveTo(SX(-30,zh),SY(0,zh));
  for(let x=-30;x<=30;x+=1.5)ctx.lineTo(SX(x,zh),SY(1.1+Math.sin(x*1.7)*0.12,zh));ctx.lineTo(SX(30,zh),SY(0,zh));ctx.closePath();ctx.fill();
  fahne(11,o.D+7,7.5);
}
/* Fahne zeigt den Wind: Richtung und Staerke */
function fahne(x,z,h){
  const X=SX(x,z),Yb=SY(0,z),Yt=SY(h,z),s=sc(z),w=G.wind,st=Math.min(1,Math.abs(w)/1.3);
  ctx.strokeStyle='#D8DDE4';ctx.lineWidth=Math.max(1.2,0.1*s);ctx.beginPath();ctx.moveTo(X,Yb);ctx.lineTo(X,Yt);ctx.stroke();
  const len=1.6*s*(0.55+0.45*st),dir=w>=0?1:-1,fl=ruhig?0:G.time*(4+st*6);
  ctx.fillStyle='#FF7A59';ctx.beginPath();ctx.moveTo(X,Yt);
  for(let i=0;i<=8;i++){const f=i/8;ctx.lineTo(X+dir*len*f,Yt+Math.sin(fl+f*5)*(1-st*0.6)*f*3+f*(1-st)*6);}
  for(let i=8;i>=0;i--){const f=i/8;ctx.lineTo(X+dir*len*f,Yt+0.9*s+Math.sin(fl+f*5+0.6)*(1-st*0.6)*f*3+f*(1-st)*6);}
  ctx.closePath();ctx.fill();
}
function stadionHinten(){
  const o=ort(),j=Math.max(0,G.jubel);
  himmel(['#060A1F','#121C46','#24306A']);
  for(let i=0;i<30;i++){ctx.fillStyle='rgba(255,255,255,'+(0.4+0.5*rnd(i+3))+')';ctx.fillRect(rnd(i)*W,rnd(i+40)*Y0*0.45,1.4,1.4);}
  /* Tribuene in drei Rängen mit Publikum */
  const zt=o.D+7;
  for(let rang=0;rang<3;rang++){
    const y0=rang*4.2,y1=y0+4.6,zz=zt+rang*5;
    ctx.fillStyle=['#1B2244','#161C3A','#111631'][rang];
    ctx.beginPath();ctx.moveTo(SX(-40,zz),SY(y0,zz));ctx.lineTo(SX(40,zz),SY(y0,zz));ctx.lineTo(SX(40,zz+4),SY(y1,zz+4));ctx.lineTo(SX(-40,zz+4),SY(y1,zz+4));ctx.closePath();ctx.fill();
    const s=sc(zz+2),cols=['#FF7A59','#FFC857','#3CCFBE','#F4F1EA','#B993FF','#E0413B'];
    for(let i=0;i<(lite?70:170);i++){const x=-38+rnd(i+rang*200)*76,yy=y0+0.6+rnd(i+rang*300)*3.2,zz2=zz+0.5+(yy-y0)/4.6*3;
      const hop=j>0?Math.abs(Math.sin(G.time*9+i))*0.45*j:Math.abs(Math.sin(G.time*1.5+i))*0.04;
      ctx.fillStyle=cols[Math.floor(rnd(i+rang*90)*cols.length)];const X=SX(x,zz2);ctx.beginPath();ctx.arc(X,SY(yy+hop,zz2),clamp(0.17*sc(zz2,x),1,2.6),0,7);ctx.fill();}
  }
  /* Blitzlichter beim Tor */
  if(j>0.3&&!ruhig)for(let i=0;i<6;i++)if(Math.random()<0.35){const fx=Math.random()*W,fy=SY(2+Math.random()*10,zt+5);
    const g=ctx.createRadialGradient(fx,fy,0,fx,fy,9);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(fx-9,fy-9,18,18);}
  /* Flutlichtmasten */
  for(const side of [-1,1]){const x=side*26,z=o.D+12,Xb=SX(x,z),Xt=Xb,Yt=SY(24,z),s=sc(z);
    ctx.strokeStyle='#2A3358';ctx.lineWidth=Math.max(1.5,0.35*s);ctx.beginPath();ctx.moveTo(Xb,SY(0,z));ctx.lineTo(Xt,Yt);ctx.stroke();
    ctx.fillStyle='#2A3358';ctx.fillRect(Xt-2.6*s,Yt-1.6*s,5.2*s,2*s);
    if(!lite){const g=ctx.createRadialGradient(Xt,Yt,1,Xt,Yt,90);g.addColorStop(0,'rgba(255,250,225,.9)');g.addColorStop(0.15,'rgba(255,245,210,.35)');g.addColorStop(1,'rgba(255,245,210,0)');ctx.fillStyle=g;ctx.fillRect(Xt-90,Yt-90,180,180);}
    ctx.fillStyle='#FFFBEA';for(let i=0;i<4;i++)for(let k=0;k<2;k++)ctx.fillRect(Xt-2.2*s+i*1.15*s,Yt-1.3*s+k*0.8*s,0.9*s,0.6*s);
    if(!lite){ctx.fillStyle='rgba(255,250,220,.05)';ctx.beginPath();ctx.moveTo(Xt,Yt);ctx.lineTo(W/2+side*-40,H);ctx.lineTo(W/2+side*140,H);ctx.closePath();ctx.fill();}
  }
  /* Werbebande mit englischen Rufen */
  const zw=o.D+3,yB0=SY(0,zw,0),yB1=SY(0.9,zw,0);
  ctx.fillStyle='#0A0E1A';ctx.fillRect(-10,yB1,W+20,yB0-yB1);
  ctx.fillStyle='#FF7A59';ctx.fillRect(-10,yB1,W+20,1.5);
  const txt='GOAL!  ·  WELL DONE  ·  GREAT SHOT  ·  KEEP GOING  ·  YOU CAN DO IT  ·  ';
  ctx.font='900 '+Math.max(7,(yB0-yB1)*0.62)+'px '+FONT;ctx.textBaseline='middle';ctx.textAlign='left';
  const tw=ctx.measureText(txt).width,off=-(G.time*28%tw);
  ctx.fillStyle=j>0.2?(Math.floor(G.time*6)%2?'#FFC857':'#FF7A59'):'#3CCFBE';
  for(let x=off;x<W;x+=tw)ctx.fillText(txt,x,(yB0+yB1)/2+0.5);
}
function boden(){
  const o=ORTE[G.station],st=G.station;
  const farben=[['#7DBA55','#5E9E40'],['#44A95E','#2F8C4A'],['#2FA04C','#1F7F3A']][st];
  const g=ctx.createLinearGradient(0,Y0,0,H);g.addColorStop(0,farben[1]);g.addColorStop(1,farben[0]);
  ctx.fillStyle=g;ctx.fillRect(-40,Y0,W+80,H-Y0+40);
  /* Maehstreifen */
  for(let z=-CZ+1,i=0;z<o.D+6;z+=2,i++){if(i%2)continue;ctx.fillStyle=st===2?'rgba(255,255,255,.07)':'rgba(255,255,255,.045)';quad(-40,z,40,Math.min(z+2,o.D+6));ctx.fill();}
  /* Bolzplatz: abgewetzte Stellen vor dem Tor und am Ball */
  if(st===0){ctx.fillStyle='rgba(150,110,70,.45)';for(const [x,z,r] of [[0,o.D-1.2,2.2],[G.bx,0.4,1.2],[-2.5,o.D-3,1]]){ctx.beginPath();ctx.ellipse(SX(x,z),SY(0,z),r*sc(z),r*sc(z)*0.28*CH/2,0,0,7);ctx.fill();}}
  /* Linien */
  ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineCap='butt';
  const lin=(x1,z1,x2,z2)=>{const za=Math.max(z1,-CZ+1.5),zb=Math.max(z2,-CZ+1.5);ctx.lineWidth=Math.max(1,0.12*sc((za+zb)/2));ctx.beginPath();ctx.moveTo(SX(x1,za),SY(0,za));ctx.lineTo(SX(x2,zb),SY(0,zb));ctx.stroke();};
  lin(-30,o.D,30,o.D);
  lin(-9.16,o.D,-9.16,o.D-5.5);lin(9.16,o.D,9.16,o.D-5.5);lin(-9.16,o.D-5.5,9.16,o.D-5.5);
  lin(-20.16,o.D,-20.16,o.D-16.5);lin(20.16,o.D,20.16,o.D-16.5);if(o.D-16.5>-CZ+1.5)lin(-20.16,o.D-16.5,20.16,o.D-16.5);
  ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.ellipse(SX(0,o.D-11),SY(0,o.D-11),0.14*sc(o.D-11),0.05*sc(o.D-11),0,0,7);ctx.fill();
  /* Stadion: Lichtkegel auf dem Rasen */
  if(st===2&&!lite){const lg=ctx.createRadialGradient(W/2,SY(0,o.D*0.5,0),10,W/2,SY(0,o.D*0.5,0),W*0.8);lg.addColorStop(0,'rgba(255,255,230,.12)');lg.addColorStop(1,'rgba(255,255,230,0)');ctx.fillStyle=lg;ctx.fillRect(0,Y0,W,H-Y0);}
}

/* --------------------------------------------------------- Tor und Tafeln */
function netz(){
  const o=ort(),z0=o.D,z1=o.D+1.7,top=GH,back=1.5;
  const wackel=G.rings.length?G.rings[0].life:0;
  ctx.fillStyle='rgba(255,255,255,.06)';
  ctx.beginPath();ctx.moveTo(SX(-GW,z0),SY(top,z0));ctx.lineTo(SX(GW,z0),SY(top,z0));ctx.lineTo(SX(GW,z1),SY(back,z1));ctx.lineTo(SX(GW,z1),SY(0,z1));ctx.lineTo(SX(-GW,z1),SY(0,z1));ctx.lineTo(SX(-GW,z1),SY(back,z1));ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=0.8;
  const off=wackel*Math.sin(G.time*30)*2;
  for(let x=-GW;x<=GW+0.01;x+=0.35){ctx.beginPath();ctx.moveTo(SX(x,z0),SY(top,z0));ctx.lineTo(SX(x,z1)+off,SY(back,z1));ctx.lineTo(SX(x,z1)+off,SY(0,z1));ctx.stroke();}
  for(let y=0;y<=back+0.01;y+=0.35){ctx.beginPath();ctx.moveTo(SX(-GW,z1)+off,SY(y,z1));ctx.lineTo(SX(GW,z1)+off,SY(y,z1));ctx.stroke();}
  for(const s of [-1,1])for(let y=0;y<=top;y+=0.35){const yb=Math.min(y,back);ctx.beginPath();ctx.moveTo(SX(s*GW,z0),SY(y,z0));ctx.lineTo(SX(s*GW,z1),SY(yb,z1));ctx.stroke();}
}
function tafeln(nurText){
  const o=ORTE[G.station],z=o.D,R=G.shot&&G.shot.done?G.shot:null;
  for(let i=0;i<4;i++){
    const t=tafel(i,G.time),x0=SX(t.x0,z),x1=SX(t.x1,z),y0=SY(t.y1,z,(t.x0+t.x1)/2),y1=SY(t.y0,z,(t.x0+t.x1)/2),w=x1-x0,h=y1-y0;
    if(nurText&&!(o.wall&&Math.sign((t.x0+t.x1)/2)===G.wallSide))continue;
    let col=ZFARBE[i],alpha=0.92,glow=null,txt='#151B2B';
    if(R&&(R.kind==='tor'||R.kind==='falsch')){
      if(i===G.right){col='#35C46A';glow='#35C46A';}
      else if(R.kind==='falsch'&&i===R.antwort){col='#E0413B';txt='#FFFFFF';}
      else alpha=0.35;
    }
    // Freie Sicht auf Flug, Parade und Netzkontakt.
    if(G.mode==='flight')alpha*=.08;
    if(G.mode==='anlauf')alpha*=1-.87*G.t/RUNUP;
    if(R&&G.t<.65)alpha*=.15+.85*clamp((G.t-.3)/.35,0,1);
    if(!nurText){
      ctx.globalAlpha=alpha;
      if(glow&&!lite){ctx.shadowColor=glow;ctx.shadowBlur=22;}
      ctx.fillStyle='#08192bdb';rounded(x0,y0,w,h,5);ctx.fill();ctx.shadowBlur=0;txt='#fff';
      ctx.strokeStyle=col;ctx.lineWidth=1.2;rounded(x0,y0,w,h,5);ctx.stroke();
      ctx.fillStyle=col;rounded(x0+3,y0+5,2.4,h-10,1);ctx.fill();
      if(!manuell()&&i===G.markerZone&&G.mode==='aim'){ctx.strokeStyle='#FFFFFF';ctx.lineWidth=3;ctx.setLineDash([5,4]);rounded(x0-3,y0-3,w+6,h+6,9);ctx.stroke();ctx.setLineDash([]);}
    }
    const f=fitText(G.options[i]?G.options[i].en:'',w-10,Math.min(16,h*0.42),9);
    ctx.globalAlpha=nurText?alpha*.96:alpha;
    if(nurText){ctx.fillStyle='rgba(13,16,23,.78)';rounded(x0+4,y0+h/2-f.lines.length*f.size*0.62-3,w-8,f.lines.length*f.size*1.24+6,6);ctx.fill();txt='#FFFFFF';}
    ctx.fillStyle=txt;ctx.font='800 '+f.size+'px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';
    f.lines.forEach((l,n)=>ctx.fillText(l,(x0+x1)/2,y0+h/2+(n-(f.lines.length-1)/2)*f.size*1.12+1,w-12));
    ctx.globalAlpha=1;
  }
}
function pfosten(){
  const o=ort(),z=o.D;
  const pw=x=>Math.max(2.5,POST*sc(z,x));
  const xl=SX(-GW,z),ybl=SY(0,z,-GW),ytl=SY(GH,z,-GW),xr=SX(GW,z),ybr=SY(0,z,GW),ytr=SY(GH,z,GW),wl=pw(-GW),wr=pw(GW);
  ctx.strokeStyle='rgba(10,30,15,.25)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(xl,ybl+0.5);ctx.lineTo(xr,ybr+0.5);ctx.stroke();
  ctx.fillStyle='#F7F8FA';
  ctx.fillRect(xl-wl,ytl-wl,wl,ybl-ytl+wl);ctx.fillRect(xr,ytr-wr,wr,ybr-ytr+wr);
  ctx.beginPath();ctx.moveTo(xl-wl,ytl-wl);ctx.lineTo(xr+wr,ytr-wr);ctx.lineTo(xr+wr,ytr);ctx.lineTo(xl-wl,ytl);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(0,0,0,.12)';ctx.fillRect(xl-wl*0.35,ytl,wl*0.35,ybl-ytl);ctx.fillRect(xr+wr*0.65,ytr,wr*0.35,ybr-ytr);
  ctx.beginPath();ctx.moveTo(xl,ytl-wl*0.3);ctx.lineTo(xr,ytr-wr*0.3);ctx.lineTo(xr,ytr);ctx.lineTo(xl,ytl);ctx.closePath();ctx.fill();
}
/* Die Anzeigetafel ueber dem Tor - je Ort anders gebaut */
function anzeige(){
  const f=fitText(G.q.de,304,21,11,900),h=f.lines.length*f.size*1.14+12;
  const y=Math.max(40,Math.min(64,SY(GH,ORTE[G.station].D,0)-h-10));
  ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font='900 '+f.size+'px '+FONT;
  const w=Math.min(338,Math.max(112,...f.lines.map(l=>ctx.measureText(l).width+34)));
  ctx.fillStyle='#071425eb';rounded((W-w)/2,y,w,h,8);ctx.fill();
  ctx.fillStyle='#fff';f.lines.forEach((l,i)=>ctx.fillText(l,W/2,y+6+(i+.5)*f.size*1.14,w-15));
  ctx.restore();
}

/* ---------------------------------------------------- Figuren und Ball */
const KFARBE=[['#9AA3AE','#6F7884'],['#FF9A3C','#D9741C'],['#C6F432','#8DB81A']];
function keeperLage(){
  const R=G.shot,o=ort();
  if(!R||G.mode==='anlauf'||G.mode==='aim'||G.mode==='intro')return {x:G.kx,pose:'bereit',p:0,dir:Math.sign(G.lean)||1};
  const k=R.keeper,ft=G.ft,flug=Math.max(0,ft)/R.slow,dir=Math.sign(k.aimX-k.kx0)||1;
  const p=clamp((flug-k.react)/Math.max(0.15,R.T-k.react),0,1.4);
  const x=lerp(k.kx0,k.kxT,clamp(p,0,1));
  if(G.mode==='result'&&G.t>0.5){
    if(R.kind==='gehalten')return {x,pose:G.t>0.9?'jubel':'hecht',p:1,dir};
    if(R.kind==='tor')return {x,pose:'liegt',p:1,dir};
  }
  return {x,pose:p>0?'hecht':'bereit',p:Math.min(1,p),dir};
}
function torwartZeichnen(){
  const o=ORTE[G.station],z=o.D-0.35,L=keeperLage(),s=sc(z,L.x),k=s*1.9/138;
  const R=G.shot,ball=R&&G.mode!=='aim'&&G.mode!=='intro'?ballLage():null;
  SP.torwart(ctx,SX(L.x,z),SY(0,z),k,{pose:L.pose,p:L.p,dir:L.dir,t:G.time,farbe:KFARBE[G.station],blick:ball?clamp((ball.x-L.x)/2,-1,1):clamp(-L.x/2,-1,1)});
}
function mauerZeichnen(){
  const o=ORTE[G.station];if(!o.wall)return;
  const s=sc(WALLZ,G.wallX),k=s*1.6/125,R=G.shot;
  let sp=0;
  if(R&&(G.mode==='flight'||G.mode==='result')){const t=G.ft/R.Tv,d=t-(R.tw||0.5);sp=d>-0.35&&d<0.2?Math.sin((d+0.35)/0.55*Math.PI):0;}
  const farbe=G.station===1?'#2F6FE0':'#E0413B';
  for(let i=0;i<o.wall;i++){const x=G.wallX+(i-(o.wall-1)/2)*0.5;
    SP.mauer(ctx,SX(x,WALLZ),SY(0,WALLZ),k,{sprung:Math.max(0,sp)*(0.8+0.4*rnd(i)),farbe,haut:['#E2B08A','#B87A52','#F0C8A0','#8D5A3B'][i%4],seed:rnd(i+G.k*3)});}
}
/* Wo der Ball gerade ist (Meter) - im Flug, abgeprallt oder im Netz */
function ballLage(){
  const R=G.shot;if(!R||G.mode==='aim'||G.mode==='intro'||G.mode==='anlauf')return {x:G.bx,y:BR,z:0,spin:0,alpha:1};
  const t=G.ft/R.Tv;
  if(t<=R.tEvent)return Object.assign(R.at(t),{spin:t*R.D*3,alpha:1});
  const e=R.at(R.tEvent),a=(t-R.tEvent)*R.Tv,v=R.D/R.T;
  const fall=(y0,vy)=>Math.max(BR,y0+vy*a-4.9*a*a);
  if(R.kind==='tor'||R.kind==='falsch'&&!R.blocked&&!R.keeper.saved){
    const into=Math.min(1.35,a*v*0.6/(1+a*6));return {x:e.x+(R.c*0.3)*a,y:fall(e.y,-0.5),z:R.D+into,spin:R.D*3,alpha:1};
  }
  if(R.kind==='mauer'||R.blocked)return {x:e.x+(e.x-G.wallX)*a*2.5,y:fall(e.y,2.5),z:Math.max(0.5,e.z-a*6),spin:R.D*3-a*8,alpha:1};
  if(R.kind==='gehalten'||(R.kind==='falsch'&&R.keeper.saved)){
    const L=keeperLage();
    if(R.keeper.caught)return {x:L.x+L.dir*0.35*Math.min(1,a*3),y:Math.max(BR,e.y*(1-Math.min(1,a*1.5))+0.3),z:R.D-0.5,spin:R.D*3,alpha:1};
    return {x:e.x+L.dir*a*4,y:fall(e.y,3),z:e.z-a*3,spin:R.D*3+a*10,alpha:1};
  }
  if(R.kind==='pfosten'||R.kind==='latte')return {x:e.x-Math.sign(e.x||1)*a*(R.kind==='pfosten'?4:1),y:fall(e.y,R.kind==='latte'?3.5:1.5),z:R.D-a*5,spin:R.D*3-a*8,alpha:1};
  /* daneben, drueber, zwischen den Woertern (geht ins Tor, zaehlt aber nicht) */
  if(R.kind==='zwischen'||R.kind==='knapp')return {x:e.x,y:fall(e.y,-0.5),z:R.D+Math.min(1.3,a*4),spin:R.D*3,alpha:1};
  return {x:e.x+(e.x-0)*a*0.3,y:fall(e.y,1),z:R.D+a*v*0.5,spin:R.D*3,alpha:clamp(1-a*0.8,0,1)};
}
function ballZeichnen(b){
  const s=sc(b.z,b.x),r=Math.max(2.2,BR*s*1.35),X=SX(b.x,b.z),Yg=SY(0,b.z),Y=SY(b.y,b.z)-(r-BR*s);
  ctx.globalAlpha=b.alpha;
  ctx.fillStyle='rgba(10,30,15,'+(0.35*clamp(1-b.y/6,0.2,1))+')';ctx.beginPath();ctx.ellipse(X,Yg,r*1.1,r*0.32,0,0,7);ctx.fill();
  const gold=G.golden||(G.shot&&G.shot.golden);
  if(gold&&!lite){ctx.shadowColor='#FFD447';ctx.shadowBlur=16;}
  const g=ctx.createRadialGradient(X-r*0.35,Y-r*0.4,r*0.15,X,Y,r);
  if(gold){g.addColorStop(0,'#FFF6C8');g.addColorStop(0.6,'#FFC83A');g.addColorStop(1,'#B9861A');}
  else{g.addColorStop(0,'#FFFFFF');g.addColorStop(0.7,'#EDEFF2');g.addColorStop(1,'#B8BEC8');}
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(X,Y,r,0,7);ctx.fill();ctx.shadowBlur=0;
  if(r>3){
    ctx.save();ctx.beginPath();ctx.arc(X,Y,r,0,7);ctx.clip();
    ctx.fillStyle=gold?'rgba(120,80,10,.65)':'#20242C';
    const rot=b.spin||0;
    for(let i=0;i<5;i++){const a=rot+i*Math.PI*2/5,cx=X+Math.cos(a)*r*0.72,cy=Y+Math.sin(a)*r*0.72*0.9;
      ctx.beginPath();for(let k=0;k<5;k++){const aa=a+k*Math.PI*2/5;ctx.lineTo(cx+Math.cos(aa)*r*0.24,cy+Math.sin(aa)*r*0.24);}ctx.closePath();ctx.fill();}
    ctx.beginPath();for(let k=0;k<5;k++){const aa=rot*0.5+k*Math.PI*2/5;ctx.lineTo(X+Math.cos(aa)*r*0.3,Y+Math.sin(aa)*r*0.3);}ctx.closePath();ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha=1;
}
/* Der Schuetze steht links hinter dem Ball. Seine Groesse richtet sich nach
   dem Bild, nicht nach der Kamera - sonst verdeckte er die unteren Tafeln. */
function schuetzeZeichnen(){
  let pose='stand',p=0,f=0;
  if(G.mode==='anlauf'){p=clamp(G.t/RUNUP,0,1);if(p<0.7){pose='anlauf';f=p/0.7;p=f;}else{pose='schuss';f=1;p=(p-0.7)/0.3*0.45;}}
  else if(G.mode==='flight'){pose='schuss';f=1;p=clamp(0.45+G.ft/0.35*0.55,0.45,1);}
  else if(G.mode==='result'){const R=G.shot;f=1;
    if(G.t<0.25){pose='schuss';p=1;}else pose=R.kind==='tor'?'jubel':R.kind==='falsch'||R.kind==='gehalten'||R.kind==='pfosten'||R.kind==='latte'?'traurig':'stand';}
  else if(G.mode==='celebrate'){pose='jubel';f=1;}
  const bx=ballSX(),by=ballSY(),h=clamp(H*0.24,84,124);
  const X=lerp(bx-W*0.2,bx-h*0.2,f),Y=lerp(by+H*0.045,by+4,f),k=h/125*lerp(1,0.94,f);
  SP.schuetze(ctx,X,Y,k,player(),{pose,p,t:G.time});
}
/* --------------------------------------------------------------- Effekte */
function grass(){if(ruhig)return;for(let i=0;i<14;i++)G.bits.push({x:ballSX()+(Math.random()-.5)*16,y:ballSY(),vx:(Math.random()-.5)*140,vy:-80-Math.random()*120,r:1.5+Math.random()*2,life:1,c:i%3?'#5E9E40':'#3E7A2C'});}
function konfetti(n){const cols=['#FF7A59','#FFC857','#3CCFBE','#B993FF','#F4F1EA','#35C46A'];
  for(let i=0;i<n;i++)G.confetti.push({x:Math.random()*W,y:-10-Math.random()*60,vx:(Math.random()-.5)*80,vy:20+Math.random()*60,w:4+Math.random()*4,h:2+Math.random()*3,rot:Math.random()*6,vr:(Math.random()-.5)*12,c:cols[i%cols.length],life:1.8});}
function funken(x,y,z){const X=SX(x,z),Y=SY(y,z);for(let i=0;i<18;i++){const a=Math.random()*Math.PI*2,v=40+Math.random()*90;G.sparks.push({x:X,y:Y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:0.7,c:i%2?'#FFFFFF':'#FFE08A',g:200});}}
function feuerwerk(){
  const x=40+Math.random()*(W-80),y=20+Math.random()*Y0*0.6,cols=['#FFC857','#FF7A59','#7FE0D0','#B993FF','#FFFFFF','#FF5A9E'],c=cols[Math.floor(Math.random()*cols.length)];
  for(let i=0;i<30;i++){const a=i/30*Math.PI*2,v=50+Math.random()*45;G.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,c});}
}
function partikel(){
  for(const b of G.bits){ctx.globalAlpha=clamp(b.life,0,1);ctx.fillStyle=b.c;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,7);ctx.fill();}
  for(const f of G.sparks){ctx.globalAlpha=clamp(f.life,0,1);ctx.fillStyle=f.c;ctx.beginPath();ctx.arc(f.x,f.y,1.4+f.life*1.4,0,7);ctx.fill();}
  for(const c of G.confetti){ctx.globalAlpha=clamp(c.life,0,1);ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.rot);ctx.fillStyle=c.c;ctx.fillRect(-c.w/2,-c.h/2*Math.abs(Math.cos(c.rot*1.3)),c.w,c.h*Math.abs(Math.cos(c.rot*1.3))+0.5);ctx.restore();}
  ctx.globalAlpha=1;
  const o=ort();
  for(const r of G.rings){const X=SX(r.x,o.D+0.3),Y=SY(r.y,o.D+0.3),k=1-r.life;ctx.strokeStyle='rgba(255,255,255,'+(r.life*0.8)+')';ctx.lineWidth=2;
    for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(X,Y,6+k*(28+i*14),4+k*(16+i*8),0,0,7);ctx.stroke();}}
}
/* Wischspur, Zielkreuz und Kraftanzeige */
function fluglinie(r){
  const end=!manuell()&&r.blocked?r.tw:1,farbe=manuell()?'#70ffdf':r.blocked?'#ff8b57':r.zone<0?'#ffd661':'#70ffdf';
  // In der Perspektive decken die ersten Meter mehr Bildfläche ab.
  // Deshalb erst projizieren, dann nach sichtbarer Bogenlänge kürzen.
  const pfad=new Path2D(),punkte=[];
  let laenge=0;
  for(let i=0;i<=48;i++){
    const p=r.at(end*i/48),x=SX(p.x,p.z),y=SY(p.y,p.z,p.x);
    if(i)laenge+=Math.hypot(x-punkte[i-1].x,y-punkte[i-1].y);
    punkte.push({x,y,laenge});
  }
  const grenze=laenge*modus().preview;
  pfad.moveTo(punkte[0].x,punkte[0].y);
  for(let i=1;i<punkte.length;i++){
    const a=punkte[i-1],b=punkte[i];
    if(b.laenge>grenze){
      const f=(grenze-a.laenge)/(b.laenge-a.laenge);
      pfad.lineTo(lerp(a.x,b.x,f),lerp(a.y,b.y,f));break;
    }
    pfad.lineTo(b.x,b.y);
  }
  ctx.save();ctx.lineCap='round';ctx.lineWidth=4;ctx.strokeStyle='#04152180';ctx.stroke(pfad);
  ctx.strokeStyle=farbe;ctx.lineWidth=2;ctx.setLineDash([3,5]);ctx.lineDashOffset=ruhig?0:-G.time*20;
  ctx.stroke(pfad);ctx.setLineDash([]);
  if(manuell()){ctx.restore();return;}
  const p=r.at(end),x=SX(p.x,p.z),y=SY(p.y,p.z,p.x);
  ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=farbe;ctx.beginPath();ctx.arc(x,y,2,0,7);ctx.fill();
  const label=(r.blocked?'Mauer · Bogen ziehen':r.zone<0?'Außerhalb des Ziels':Math.round(3.6*r.D/r.T)+' km/h'+(Math.abs(r.c)>.3?' · Effet':''));
  ctx.font='800 10px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';
  const w=ctx.measureText(label).width+18;
  ctx.fillStyle='#061724ed';rounded(W-w-10,H-36,w,23,11);ctx.fill();
  ctx.fillStyle=farbe;ctx.fillText(label,W-w/2-10,H-24);
  ctx.restore();
}
function steuerHilfen(){
  const o=ort(),s=vorschuss();
  if(s&&modus().preview)fluglinie(flugbahn(s));
  if(manuell()&&G.mode==='aim'){
    if(!G.marker)return;
    const f=praezision(G.markerZone,G.time),X=x=>SX(x,o.D),Y=(x,y)=>SY(y,o.D,x);
    ctx.save();ctx.beginPath();
    ctx.moveTo(X(f.x0),Y(f.x0,f.y0));ctx.lineTo(X(f.x1),Y(f.x1,f.y0));
    ctx.lineTo(X(f.x1),Y(f.x1,f.y1));ctx.lineTo(X(f.x0),Y(f.x0,f.y1));ctx.closePath();
    ctx.lineWidth=1.5;ctx.strokeStyle='#ffffffbd';ctx.setLineDash([5,3]);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.ellipse(X(f.x),Y(f.x,f.y),Math.abs(X(f.x+.23)-X(f.x)),Math.abs(Y(f.x,f.y+.17)-Y(f.x,f.y)),0,0,7);
    ctx.strokeStyle='#ffda65';ctx.lineWidth=2;ctx.fillStyle='#ffbc1640';ctx.fill();ctx.stroke();
    const x=X(G.marker.x),y=Y(G.marker.x,G.marker.y);
    ctx.beginPath();ctx.arc(x,y,9,0,7);
    for(const d of [-1,1]){
      ctx.moveTo(x+5*d,y);ctx.lineTo(x+13*d,y);ctx.moveTo(x,y+5*d);ctx.lineTo(x,y+13*d);
    }
    ctx.lineWidth=4;ctx.strokeStyle='#041521cc';ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke();
    ctx.restore();return;
  }
  if(G.charge){
    const p=kraftAus(G.charge.t),[lo,hi]=modus().sweet,bx=ballSX()+28,by=ballSY()-80,bh=70;
    ctx.fillStyle='rgba(13,16,23,.75)';rounded(bx-4,by-4,20,bh+8,8);ctx.fill();
    const a=(lo-300)/(KRAFT_MAX-300),b=Math.min(1,(hi-300)/(KRAFT_MAX-300));ctx.fillStyle='rgba(53,196,106,.45)';ctx.fillRect(bx,by+bh*(1-b),12,bh*(b-a));
    ctx.fillStyle=p>=a&&p<=b?'#35C46A':'#FF7A59';ctx.fillRect(bx,by+bh*(1-p),12,bh*p);
    ctx.fillStyle='#FFFFFF';ctx.fillRect(bx-3,by+bh*(1-p)-1,18,2);
  }
  if(G.mode==='aim'&&!G.drag&&!G.marker&&G.k===0&&G.aimTime>1&&totalTours()===0&&!ruhig){
    ctx.save();ctx.strokeStyle='#fdffffaa';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.ellipse(ballSX(),ballSY(),20+3*Math.sin(G.time*4),6,0,0,7);ctx.stroke();ctx.restore();
  }
  if(G.hinweis>0){G.hinweis-=1/60;banner('Wische vom Ball nach oben zum Tor',(ballSY()+SY(0,o.D,0))/2+6,13);}
}
function banner(text,y,size){
  ctx.font='700 '+size+'px '+FONT;const w=ctx.measureText(text).width+24;
  ctx.fillStyle='rgba(13,16,23,.78)';rounded((W-w)/2,y-size,w,size*2,size);ctx.fill();
  ctx.fillStyle='#F4F1EA';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,W/2,y);
}
/* Anzeige oben links: Ort, Wind, Serie, Goldball, Profi */
function status(){
  if(G.mode==='celebrate')return;
  const pills=[],o=ORTE[G.station];
  pills.push({w:Math.max(80,o.name.length*7.6+30),draw:(x,y)=>{ctx.fillStyle='#7FE0D0';ctx.font='800 11px '+FONT;ctx.fillText((G.station+1)+' · '+o.name.toUpperCase(),x+10,y+14);}});
  if(G.wind){const n=Math.max(1,Math.min(3,Math.ceil(Math.abs(G.wind)/0.5))),pf=(G.wind<0?'←':'→').repeat(n);
    pills.push({w:58+n*8,draw:(x,y)=>{ctx.fillStyle='#A9B4C8';ctx.font='700 10px '+FONT;ctx.fillText('WIND',x+10,y+14);ctx.fillStyle='#FFFFFF';ctx.font='900 13px '+FONT;ctx.fillText(pf,x+44,y+14);}});}
  if(!G.duel)pills.push({w:50,draw:(x,y)=>{ctx.fillStyle='#FFFFFF';ctx.font='800 13px '+FONT;ctx.fillText('×'+multiplier().toFixed(1).replace('.',','),x+10,y+14);}});
  if(G.golden&&G.mode!=='result')pills.push({w:84,bg:'rgba(255,200,58,.95)',draw:(x,y)=>{ctx.fillStyle='#2A1C00';ctx.font='900 11px '+FONT;ctx.fillText('GOLDBALL ×2',x+9,y+14);}});
  if(G.torwart!=='normal')pills.push({w:G.torwart==='stark'?92:96,bg:G.torwart==='stark'?'rgba(224,65,59,.92)':'rgba(127,224,208,.92)',draw:(x,y)=>{ctx.fillStyle='#10141C';ctx.font='900 10px '+FONT;ctx.fillText('TORWART '+torwart().name.toUpperCase(),x+9,y+14);}});
  if(G.modus==='profi')pills.push({w:52,bg:'rgba(185,147,255,.92)',draw:(x,y)=>{ctx.fillStyle='#1A0B33';ctx.font='900 11px '+FONT;ctx.fillText('PROFI',x+10,y+14);}});
  ctx.textBaseline='middle';ctx.textAlign='left';
  let x=8,y=8;
  for(const p of pills){if(x+p.w>W-8){x=8;y+=33;}ctx.fillStyle=p.bg||'rgba(13,16,23,.7)';rounded(x,y,p.w,28,14);ctx.fill();p.draw(x,y);x+=p.w+6;}
}
function ergebnis(){
  const R=G.shot;if(!R||G.mode!=='result')return;
  const a=clamp(G.t*5,0,1),pop=1+Math.max(0,0.35-G.t)*1.4,y=lerp(SY(0,ort().D,0),ballSY(),0.34);
  const gross=R.kind==='tor'||R.kind==='gehalten'||R.kind==='mauer'||R.kind==='pfosten'||R.kind==='latte';
  const col=R.kind==='tor'?'#FFC857':R.kind==='falsch'?'#FF6B6B':'#F4F1EA';
  ctx.save();ctx.translate(W/2,y);ctx.scale(pop,pop);ctx.globalAlpha=a;
  ctx.font='900 '+(gross?44:24)+'px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=7;ctx.strokeStyle='rgba(13,16,23,.85)';ctx.lineJoin='round';ctx.strokeText(TEXT[R.kind],0,0);
  ctx.fillStyle=col;ctx.fillText(TEXT[R.kind],0,0);
  ctx.restore();ctx.globalAlpha=1;
  if(R.kind==='falsch'){
    ctx.fillStyle='rgba(224,65,59,'+(0.18*(1-G.t/2.4))+')';ctx.fillRect(0,0,W,H);
    const by=y+30;ctx.fillStyle='rgba(13,16,23,.86)';rounded(30,by,W-60,58,16);ctx.fill();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#A9B4C8';ctx.font='600 12px '+FONT;ctx.fillText('Richtig wäre:',W/2,by+17);
    const f=fitText(G.q.en,W-90,18,12,800);ctx.fillStyle='#7FE0D0';ctx.font='800 '+f.size+'px '+FONT;ctx.fillText(f.lines.join(' ').length>40?f.lines[0]+'…':f.lines.join(' '),W/2,by+39);
  }else if(R.kind!=='tor'){
    const sub={knapp:'Richtiges Wort! Triff den gestrichelten Bereich.',gehalten:'Richtiges Wort! Schärfer und näher an den Pfosten.',mauer:R.knew?'Richtiges Wort – schieß mit Kurve um die Mauer!':'Die Mauer stand im Weg.',
      pfosten:'Knapp! Ziel etwas weiter nach innen.',latte:'Knapp! Etwas flacher zielen.',zwischen:'Ziele mitten auf eine Tafel.',
      daneben:R.kraft==='fest'?'Zu fest – nimm etwas Kraft raus.':'Ziele auf eine Tafel im Tor.',drueber:R.kraft==='fest'?'Zu fest – nimm etwas Kraft raus.':'Ziele etwas tiefer.'}[R.kind];
    if(sub)banner(sub,y+36,12);
  }
  /* Kraftanzeige des Schusses */
  if((manuell()||R.src==='wisch')&&G.t<1.4&&R.kind!=='falsch'){const t=R.kraft==='gut'?'':R.kraft==='fest'?'Zu fest':'Zu schwach';if(t)banner(t,y+66,11);}
}
function intro(){
  if(G.mode!=='intro')return;
  const o=ort(),a=clamp(Math.min(G.t*4,(2.4-G.t)*4),0,1);
  ctx.globalAlpha=a;ctx.fillStyle='rgba(8,12,22,.62)';ctx.fillRect(0,0,W,H);
  const y=H*0.46;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#7FE0D0';ctx.font='800 13px '+FONT;ctx.fillText('STATION '+(G.station+1)+' VON 3',W/2,y-44);
  ctx.fillStyle='#FFFFFF';ctx.font='900 40px '+FONT;ctx.fillText(o.name,W/2,y-8);
  const info=manuell()?['Wort wählen, im Tor zielen und Schuss im Grün loslassen.','Gegen den Wind zielen und mit Effet um die Mauer schießen.',o.info][G.station]:o.info;
  const l=fitLines(info,W-70,14,600);ctx.fillStyle='#E6EAF2';ctx.font='600 14px '+FONT;l.forEach((t,i)=>ctx.fillText(t,W/2,y+30+i*19));
  ctx.fillStyle='#A9B4C8';ctx.font='500 12px '+FONT;ctx.fillText('Tippen zum Start',W/2,y+30+l.length*19+18);
  ctx.globalAlpha=1;
}
function draw(){
  if(!ctx||stage.hidden||G.mode==='lock')return;
  if(G.mode==='tv'){
    // Sample the original shot without running simulation events or mutating scores.
    const {ft,t,time}=G,v=G.tv,f=v.elapsed/v.duration;
    const frame=v.type==='opening'?-1:(v.type==='sideline'?-.22+1.4*f:.62+.57*f);
    G.mode=frame<0?'anlauf':frame<1?'flight':'result';
    if(v.type==='opening')G.mode='aim';
    G.ft=frame*(G.shot?.Tv||0);G.t=frame<0?Math.max(0,runTime()+frame*2):Math.max(0,G.ft-G.shot.Tv);
    G.time=G.shot?G.shot.zeit-G.shot.Tv+G.ft:time+v.elapsed;
    try{draw();}finally{Object.assign(G,{ft,t,time,mode:'tv'});}
    return;
  }
  ctx.save();
  if(G.shake>0&&!ruhig)ctx.translate((Math.random()-.5)*12*G.shake,(Math.random()-.5)*12*G.shake);
  ctx.clearRect(-12,-12,W+24,H+24);
  if(!G.tv&&!ruhig&&G.shot&&(G.mode==='flight'||G.mode==='result')){
    const f=clamp(G.ft/G.shot.Tv,0,1),zoom=.12*f*f*(G.mode==='result'?1-clamp(G.t/.76,0,1):1);
    const x=SX(G.shot.fx,G.shot.D),y=SY(G.shot.fy,G.shot.D,G.shot.fx);
    ctx.translate(-clamp(x/W,0,1)*W*zoom,-clamp(y/H,0,1)*H*zoom);ctx.scale(1+zoom,1+zoom);
  }
  const scene=G.q&&window.KickArena?.draw(ctx,{G,W,H,F,CH,Y0,CX,CZW,cfx,cfz,o:ORTE[G.station],b:ballLage(),
    keeper:keeperLage(),kit:SP.KADER[player()],lite,ruhig,runup:runTime(),aim:G.marker?.x||G.shot?.fx});
  if(scene&&G.tv){
    ctx.restore();ctx.fillStyle='#061322';ctx.fillRect(0,0,W,H*.055);ctx.fillRect(0,H*.945,W,H*.055);
    ctx.fillStyle='#fff';ctx.font='800 11px '+FONT;ctx.textAlign='left';
    ctx.fillText(G.paused?'PAUSE':G.tv.type==='opening'?'FKT SPORTS   /   LIVE':'▶  REPLAY    /    '+(G.tv.type==='sideline'?'CAM 02':'CAM 03'),12,H*.977);
    return;
  }
  if(scene==='goal'){
    ctx.restore();ctx.save();
    const shade=ctx.createLinearGradient(0,H*.61,0,H);
    shade.addColorStop(0,'#07152200');shade.addColorStop(1,'#06101fee');ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#d5ff51';ctx.font='900 22px '+FONT;
    ctx.fillText(G.duel?'TOR!':'TOR!  +'+G.shot.points+' P',W/2,H-73);
    ctx.fillStyle='#fff';ctx.font='800 16px '+FONT;ctx.fillText(G.q.en,W/2,H-48,W-24);
    ctx.font='600 12px '+FONT;ctx.fillText(G.q.de,W/2,H-26,W-24);
    if(G.paused){
      ctx.fillStyle='#06101fcc';ctx.fillRect(0,0,W,H);
      ctx.font='800 24px '+FONT;ctx.fillStyle='white';ctx.fillText('Pause',W/2,H/2);
    }
    ctx.restore();return;
  }
  if(scene){
    tafeln(false);
    if(G.mode==='flight'&&!ruhig){
      const r=G.shot,p=ballLage();
      ctx.save();ctx.lineCap='round';
      ctx.strokeStyle=r.golden?'#ffde5d':'#fff';ctx.lineWidth=1.1;
      ctx.globalAlpha=.78;ctx.beginPath();
      ctx.arc(SX(p.x,p.z),SY(p.y,p.z,p.x),BR*sc(p.z,p.x)+1,0,Math.PI*2);ctx.stroke();
      for(let j=12;j>0;j--){
        const t=G.ft/r.Tv-j*.008;if(t<0)continue;
        const u=r.at(t),v=r.at(t+.009);
        ctx.strokeStyle=r.golden?'#ffde5d':'#fff';ctx.globalAlpha=(13-j)*.045;
        ctx.lineWidth=.11*sc(u.z,u.x)*(13-j)/12;
        ctx.beginPath();ctx.moveTo(SX(u.x,u.z),SY(u.y,u.z,u.x));ctx.lineTo(SX(v.x,v.z),SY(v.y,v.z,v.x));ctx.stroke();
      }
      ctx.restore();
    }
    anzeige();
  }else{
  [bolzplatzHinten,schulhofHinten,stadionHinten][G.station]();
  boden();
  if(G.q){
    netz();tafeln(false);
    /* von hinten nach vorn: Torwart, Pfosten, Mauer, Ball, Schuetze */
    const b=ballLage(),o=ort();
    const things=[{z:o.D-0.35,f:torwartZeichnen},{z:o.D,f:pfosten},{z:WALLZ,f:mauerZeichnen},{z:-0.7,f:schuetzeZeichnen},{z:b.z,f:()=>ballZeichnen(b)}];
    if(b.z>o.D)things.push({z:o.D+0.01,f:()=>{}});
    things.sort((p,q)=>q.z-p.z);
    for(const t of things)t.f();
    if(o.wall)tafeln(true);
    anzeige();
  }
  }
  if(G.duel?.rain&&!ruhig){
    ctx.strokeStyle='#e2f6ff60';ctx.lineWidth=.85;ctx.beginPath();
    for(let i=0;i<100;i++){const y=(i*163+G.time*380)%H,x=(i*97+y*.18)%W;ctx.moveTo(x,y);ctx.lineTo(x+2,y+10);}
    ctx.stroke();
  }
  partikel();
  if(G.flash>0&&!ruhig){ctx.fillStyle='rgba(255,255,255,'+(G.flash*0.25)+')';ctx.fillRect(0,0,W,H);}
  ctx.restore();
  if(G.tv)return;
  steuerHilfen();
  status();
  ctx.textAlign='center';ctx.textBaseline='middle';
  const py=lerp(SY(0,ort().D,0),ballSY(),0.62);
  G.popups.forEach((q,i)=>{const a=clamp(q.life,0,1),y=py-(1.3-q.life)*26+i*22;
    ctx.globalAlpha=a;ctx.font='900 '+(i===0?22:15)+'px '+FONT;ctx.lineWidth=5;ctx.strokeStyle='rgba(13,16,23,.75)';ctx.strokeText(q.text,W*0.76,y);ctx.fillStyle=q.color;ctx.fillText(q.text,W*0.76,y);});
  ctx.globalAlpha=1;
  ergebnis();
  intro();
  if(G.mode==='celebrate'){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 34px '+FONT;ctx.lineWidth=7;ctx.strokeStyle='rgba(13,16,23,.85)';
    const y=lerp(SY(0,ort().D,0),ballSY(),0.34);ctx.strokeText('TOUR GESCHAFFT!',W/2,y);ctx.fillStyle='#FFC857';ctx.fillText('TOUR GESCHAFFT!',W/2,y);}
  if(G.paused){
    ctx.fillStyle='rgba(13,16,23,.72)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#F4F1EA';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='800 26px '+FONT;ctx.fillText('Pause',W/2,H/2-12);ctx.font='500 14px '+FONT;ctx.fillText('Tippen zum Weiterspielen',W/2,H/2+18);
  }
}
/* Sparstufe: Laeuft das Spiel zu langsam, faellt Beiwerk weg. */
let lite=false,slowFor=0;
let running=false,last=0;
function loop(){
  if(running||!window.requestAnimationFrame)return;
  running=true;last=0;
  const frame=now=>{
    if(G.mode==='menu'||G.mode==='over'){running=false;return;}
    const raw=last?(now-last)/1000:0,dt=Math.min(0.05,raw);last=now;
    if(!lite&&raw>0){slowFor=raw>1/36?slowFor+raw:Math.max(0,slowFor-raw*0.5);if(slowFor>2.5)lite=true;}
    update(dt);draw();requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

window.KickGame={G,start,shoot,plan,ebene,ballSX,ballSY,WINKEL,TORWART,torwart,update,finish,showMenu,pause,chip,auswerten,tafel,mitte,tafelAn,ort,ORTE,MODI,modus,multiplier,player,unlocked,
  flugbahn,zielhilfe,vorschuss,SHOTS,PER,HEARTS,UNLOCK,GW,GH,WALLZ,RUNUP,KRAFT_MAX,layout,SX,SY};
duel=window.KickDuel?.mount({
 G,esc,shuffle,M,SP,units:UNITS,key:KEY,text:TEXT,quiet:ruhig,current:()=>D.id,resize,
 words:id=>UNITS.find(u=>u.id===id).parts.flatMap(p=>p.words),
 choices:q=>shuffle([q,...distractors(q)]),
 begin(d,q){
  waehleUnit(d.unit);Object.assign(G,frisch(),{duel:d,tv:null,queue:[q],modus:'sport',k:d.station*PER,noKeeper:d.human,mode:'lock'});
  menu.hidden=over.hidden=true;stage.hidden=false;document.querySelector('main.kick').classList.add('spielt','duelling');
  $('pause').textContent='Ⅱ';$('pause').setAttribute('aria-label','Pause');
  next();G.mode='aim';resize();loop();musikKnopf();
 },
 release(inp){G.duel.released=true;shoot(inp);},
 glance(el,t,winner){
  const g=el.getContext('2d');if(!g)return;
  const scene=window.KickArena?.draw(g,{G:{...G,mode:'aim',time:t,tv:{type:winner?'cup':'glance',elapsed:winner?t:0,duration:3}},
   W:el.width,H:el.height,F,CH,Y0,CX,CZW,cfx,cfz,o:ort(),b:ballLage(),keeper:keeperLage(),
   kit:SP.KADER[winner||player()],lite:true,ruhig,runup:RUNUP,aim:G.duel.look});
  if(winner&&scene){
   el.hidden=false;el.previousElementSibling.hidden=true;
  }else if(!scene)el.style.display='none';
 },
 leave(){G.tv=null;G.noKeeper=false;G.paused=false;M?.pause(false);M?.pressure?.(null);waehleUnit(saved.unit);
  document.querySelector('main.kick').classList.remove('duelling');showMenu();}
});
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);
showMenu();
})();
