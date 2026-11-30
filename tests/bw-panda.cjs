/* Black & White (Year 6, Unit 2). Teil 3: Kapitel 3 "Panda Roll".
   Der Panda rollt auf drei Waldwegen; quer steht je Vokabel eine Bambuswand
   mit genau einem richtigen und zwei verschiedenen falschen Toren. Vor der
   Wand gilt eine Mindestlesezeit (frei von Steinen). Richtiges Tor: Durchbruch
   und Punkte; falsches: Abprall, ein Herz, dann durch das offene richtige Tor.
   Baby-Pandas schliessen sich der Kette an (Multiplikator) und purzeln bei
   einem Fehler weg, kommen aber wieder. Nach jeder vierten Vokabel eine
   Lichtung: die richtige Bambusstange antippen, Stabhochsprung ueber die
   Mauer zum Baby (Bonus); falsche Stange: Knack, ein Herz. Nach 16 Vokabeln: Karte, Stempel, Ergebnis. Ohne Zeichenflaeche. */
const {JSDOM,VirtualConsole}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),dir=path.join(root,'year6/bw');let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const dom=new JSDOM(fs.readFileSync(path.join(dir,'index.html'),'utf8'),{runScripts:'outside-only',url:'https://example.org/year6/bw/',virtualConsole:new VirtualConsole()});
for(const f of ['year6/climb/data.js','year6/figuren.js','year6/bw/musik.js','year6/bw/morph.js','year6/bw/reise.js','year6/bw/frage.js','year6/bw/pinguin.js','year6/bw/orca.js','year6/bw/pandafigur.js','year6/bw/panda.js','year6/bw/zebrafigur.js','year6/bw/loewefigur.js','year6/bw/zebra.js','year6/bw/game.js'])dom.window.eval(fs.readFileSync(path.join(root,f),'utf8'));
const w=dom.window,d=w.document,B=w.BWGame,P=w.BWPandaRoll,O=P.O,D=w.CLIMB_DATA;
const tick=(n=1,dt=1/30)=>{for(let i=0;i<n;i++)P.update(dt);};
const richtigLane=()=>{const o=(O.gate?O.gate.opts:O.lichtung.opts).find(o=>o.w===O.q);return o.lane;};
const falschLane=()=>{const o=(O.gate?O.gate.opts:O.lichtung.opts).find(o=>o.w!==O.q);return o.lane;};
/* eine Vokabel spielen: auf der Strecke den Weg waehlen, auf der Lichtung werfen */
const vokabel=(wahl,max=40)=>{const k=O.k;let t=0;
 while(O.k===k&&O.mode==='play'&&t<max){
  const L=O.lichtung;
  if(L&&L.phase==='waehlen')P.lane(wahl());
  else if(!L&&O.gate&&O.gate.offen<0&&!O.gate.erledigt){O.items=O.items.filter(i=>i.typ!=='stein');P.lane(wahl());}
  tick();t+=1/30;}
 return t;};
const ruhe=()=>{let n=0;while((O.mode==='ziel'||O.mode==='lost')&&n++<200)P.update(0.05);};
const fake={getBoundingClientRect:()=>({left:0,top:0,width:360,height:640})};

ok(P.laneY(0)<P.laneY(1)&&P.laneY(1)<P.laneY(2),'drei Wege hintereinander');
for(let i=0;i<3;i++)ok(P.laneOf(P.laneY(i))===i,'Weg '+i+' wird erkannt');
ok(w.PandaFigur&&typeof w.PandaFigur.panda==='function'&&w.PandaFigur.SCHLEIFEN.length>=4,'Panda-Figur mit Schleifen');
ok(P.istLichtung(3)&&P.istLichtung(7)&&!P.istLichtung(4)&&[...Array(16).keys()].filter(P.istLichtung).length===4,'vier Lichtungen');

/* jeder Abschnitt fehlerfrei bis zum Nest */
for(const id of [...D.parts.map(p=>p.id),'all']){
 d.querySelector('[data-kap="2"]').click();d.querySelector('[data-part="'+id+'"]').click();
 ok(B.G.mode==='play'&&B.G.kap===2&&O.mode==='play'&&/^Wand 1\/16/.test(d.getElementById('floe').textContent),id+': Panda-Kapitel laeuft');
 ok(/Lichtung/.test(d.getElementById('hint').textContent),id+': Hinweis');
 for(let k=0;k<P.GOAL;k++){
  const opts=O.gate?O.gate.opts:O.lichtung.opts;
  ok(!!O.gate!==!!O.lichtung&&!!O.lichtung===P.istLichtung(k),id+': Wand oder Lichtung an der richtigen Stelle');
  ok(opts.length===3&&opts.filter(o=>o.w===O.q).length===1,id+': genau ein richtiges Wort');
  ok(new Set(opts.map(o=>o.lane)).size===3&&new Set(opts.map(o=>o.w.en)).size===3&&new Set(opts.map(o=>o.w.de)).size===3,id+': drei Wege, drei verschiedene Woerter');
  ok(d.getElementById('prompt').textContent===O.q.de&&d.querySelectorAll('#choices button').length===3,id+': Frage und Knoepfe');
  if(O.gate){ok((O.gate.x-O.x)/P.grundTempo()>=P.MINREAD,id+': Mindestlesezeit');
   ok(!O.items.some(i=>i.typ==='stein'&&i.x>O.gate.x-P.ruheStrecke()),id+': vor der Wand keine Steine');}
  const s0=O.score,h0=O.hearts,b0=O.babys,lich=!!O.lichtung;vokabel(richtigLane);
  ok(O.score>s0&&O.hearts===h0,id+': richtige Antwort bringt Punkte');
  if(lich)ok(O.babys===b0+1,id+': auf der Lichtung ein Baby gerettet');
 }
 ruhe();
 ok(O.gerettet===4&&O.babys>=4,id+': vier Babys von den Lichtungen');
 ok(B.G.mode==='reise'&&!d.getElementById('reise').hidden,id+': am Nest die Reise');
 const A=w.BWReise.ORTE[2];ok(d.getElementById('reise').textContent.includes(A.satz)&&/Weiter: Tanzania/.test(d.getElementById('reise').textContent),id+': Stempel China, weiter nach Tanzania');
 const punkte=O.score;d.getElementById('weiter').click();
 ok(B.G.kap===3&&w.BWZebra.O.mode==='play'&&w.BWZebra.O.score===punkte,id+': Zebra-Kapitel mit den Punkten');
 {const r=B.saved().reise,ls=JSON.parse(w.localStorage.getItem('vt6:bw:v1')).reise;
  ok(r&&r.kap===3&&r.part===id&&r.score===punkte&&r.stats.panda&&ls&&ls.kap===3&&ls.score===punkte,id+': Stand der Reise gespeichert (naechstes Kapitel, Punkte)');}
 d.getElementById('quit').click();
 /* im Menue: Reise fortsetzen */
 {const fb=d.getElementById('fortsetzen');ok(fb&&!fb.hidden&&/Kapitel 4/.test(fb.textContent)&&/Zebra Dash/.test(fb.textContent)&&fb.textContent.includes(punkte+' P'),id+': Menue zeigt „Reise fortsetzen“');
  d.getElementById('weiterReise').click();
  ok(B.G.mode==='play'&&B.G.kap===3&&B.G.part===id&&w.BWZebra.O.score===punkte&&B.G.stats.panda,id+': fortgesetzt beim Zebra mit den Punkten');
  d.getElementById('quit').click();}
}
ok(B.saved().stempel.includes('panda'),'Stempel fuer den Panda');

/* falsches Tor: Abprall, Herz, offenes richtiges Tor, Baby purzelt weg */
d.querySelector('[data-kap="2"]').click();d.querySelector('[data-part="y6u2-partb"]').click();
{O.babys=1;O.kette=[{schleife:'#FF6FA3'}];const q=O.q,r=richtigLane();let offen=false,abprall=false,minB=9,maxV=0;const k=O.k;
 while(O.k===k&&O.mode==='play'){O.items=O.items.filter(i=>i.typ!=='stein'&&!(i.typ==='baby'&&O.gate&&!O.gate.ergebnis));if(O.gate&&O.gate.offen<0&&!O.gate.ergebnis)P.lane(falschLane());if(O.gate&&O.gate.offen>=0)offen=true;if(O.abprall>0)abprall=true;minB=Math.min(minB,O.babys);maxV=Math.max(maxV,O.verloren);tick();}
 ok(abprall&&offen&&O.hearts===P.HEARTS-1&&O.streak===0&&O.missed.has(q.en),'falsches Tor: Abprall, ein Herz, das richtige Tor oeffnet');
 ok(O.queue.slice(0,3).includes(q),'das Wort kommt bald wieder');
 ok(minB===0&&maxV===1,'ein Baby purzelt weg');
 let wieder=false;for(let t=0;t<30*30&&!wieder;t++){wieder=O.items.some(i=>i.typ==='baby');tick();}ok(wieder,'das Baby wartet weiter vorn');}
/* Baby einsammeln: Multiplikator steigt */
{O.hearts=3;const m0=P.mult();O.items.push({typ:'baby',x:O.x+5,lane:Math.round(O.lane),schleife:'#5FD3C6'});tick(3);ok(O.babys>=1&&P.mult()>m0&&O.kette.length===O.babys,'Baby in der Kette, mehr Punkte');}
/* Bambus und Stein */
{const s0=O.score;O.items.push({typ:'bambus',x:O.x+3,lane:Math.round(O.lane)});tick(3);ok(O.bambus>0&&O.score>s0,'Bambus gibt Punkte');
 O.streak=4;const h0=O.hearts;O.items.push({typ:'stein',x:O.x+3,lane:Math.round(O.lane)});tick(3);ok(O.stun>0&&O.streak===0&&O.hearts===h0,'Stein bremst, kostet kein Herz');
 O.items.push({typ:'bambus',x:O.x+3,lane:(Math.round(O.lane)+1)%3});const b=O.bambus;tick(3);ok(O.bambus===b,'Bambus auf anderem Weg bleibt liegen');}
/* Lichtung: Stange antippen, Stabhochsprung */
{let n=0;while(!O.lichtung&&O.mode==='play'&&n++<20)vokabel(richtigLane);
 let t=0;while(O.lichtung.phase!=='waehlen'&&t<20){tick();t+=1/30;}
 ok(O.lichtung.phase==='waehlen'&&P.speed()===0,'auf der Lichtung steht der Panda vor den Stangen');
 P.tipp(fake,2,5);tick();ok(O.lichtung.phase==='waehlen','Tippen ins Leere: nichts passiert');
 const r=richtigLane(),px=P.stangeX(O.lichtung,r)-O.x+P.PX;
 ok(P.stangeBei({x:px+4,y:P.laneY(r)-40})===r,'Stange wird am Finger erkannt');
 P.tipp(fake,px+4,P.laneY(r)-40);ok(O.lichtung.phase==='hin'&&O.lichtung.wahl===r,'Antippen: der Panda rollt zur Stange');
 const b0=O.babys,h0=O.hearts,j0=O.jumps,k=O.k;let hub=0,gebogen=0,phasen=new Set();t=0;
 while(O.k===k&&t<10){tick();t+=1/30;if(O.lichtung){phasen.add(O.lichtung.phase);gebogen=Math.max(gebogen,O.lichtung.opts.find(o=>o.lane===r).biege);}hub=Math.max(hub,O.hub);}
 ok(['hin','hoch','flug','landung'].every(p=>phasen.has(p)),'hin, hoch, Flug, Landung');
 ok(gebogen>0.3&&hub>P.laneY(1)-P.laneY(0)+60,'die Stange biegt sich, der Panda fliegt ueber die Mauer');
 ok(O.babys===b0+1&&O.hearts===h0&&O.jumps===j0+1&&O.hub===0,'Landung beim Baby: gerettet');}
/* daneben auf der Lichtung */
{O.hearts=3;let n=0;while(!O.lichtung&&O.mode==='play'&&n++<20)vokabel(richtigLane);
 const b0=O.babys,g0=O.gerettet;vokabel(falschLane);ok(O.hearts===2&&O.babys===b0&&O.gerettet===g0,'Lichtung daneben: ein Herz, das Baby bleibt Bonus');}
/* falsche Stange: Knack, dann mit der richtigen hinueber */
{O.hearts=3;let n=0;while(!O.lichtung&&O.mode==='play'&&n++<20)vokabel(richtigLane);
 const f=falschLane(),k=O.k;let knack=false,kaputt=false,t=0;while(O.k===k&&t<15){if(O.lichtung&&O.lichtung.phase==='waehlen')P.lane(f);if(O.lichtung&&O.lichtung.phase==='knack')knack=true;if(O.lichtung&&O.lichtung.opts.find(o=>o.lane===f).kaputt)kaputt=true;tick();t+=1/30;}
 ok(knack&&kaputt&&O.hearts===2&&O.k===k+1,'falsche Stange: Knack, ein Herz, dann weiter');}
/* verlieren */
{let n=0;while(O.mode==='play'&&n++<10)vokabel(falschLane);}
ruhe();ok(B.G.mode==='over'&&/Nickerchen/.test(d.getElementById('over').textContent)&&/noch üben/.test(d.getElementById('over').textContent),'ohne Herzen ist Schluss');
d.getElementById('again').click();ok(B.G.kap===2&&O.mode==='play'&&O.hearts===P.HEARTS&&O.k===0,'Kapitel 3 nochmal');
/* Steuerung */
d.querySelector('#choices [data-lane="2"]').click();ok(O.ziel===2,'Knopf waehlt den Weg');
d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'1'}));ok(O.ziel===0,'Zifferntaste waehlt den Weg');
P.zeiger(fake,200,P.laneY(1)+5);ok(O.ziel===1,'Finger waehlt den Weg');
{let n=0;while(!(O.gate&&!O.gate.ergebnis&&O.x>O.gate.x-P.ruheStrecke())&&n++<400)tick();P.lane(1);const r=P.schildRechteck(O.gate,0);P.tipp(fake,r.x+r.b/2,r.y+r.h/2);ok(O.ziel===0,'Tippen auf ein Wortschild waehlt den Weg');P.lane(1);}
P.taste(1,0.3);ok(O.ziel===2,'Pfeiltaste: ein Weg weiter');
B.pause(true);const x0=O.x;P.update(0.5);ok(O.x===x0,'Pause haelt an');B.pause(false);P.update(0.05);ok(O.x>x0,'und weiter');
/* Neu starten loescht den Stand */
{d.getElementById('quit').click();if(!B.saved().reise)B.saved().reise={part:'all',kap:2,score:12,stats:{},missed:[]};B.showMenu();
 ok(!d.getElementById('fortsetzen').hidden,'Fortsetzen sichtbar');d.getElementById('neuReise').click();
 ok(B.saved().reise===null&&d.getElementById('fortsetzen').hidden&&JSON.parse(w.localStorage.getItem('vt6:bw:v1')).reise===null,'Neu starten: kein Fortsetzen mehr');}
/* Musik */
const Mu=w.BWMusik.STUECKE.panda;ok(Mu&&Mu.takte.length>=32&&Mu.takte[0].chord==='F'&&Mu.max>Mu.bpm,'eigenes Panda-Stueck in F-Dur');
ok(Mu.takte.every(t=>t.melody.every(n=>n.n>=55&&n.n<=96&&n.step+n.len<=16)),'Panda-Noten im Takt');
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');ok(['pandafigur.js','panda.js'].every(f=>html.includes(f+'?v=')),'Dateien eingebunden');
console.log('bw-panda: '+checks+' Pruefungen bestanden');
