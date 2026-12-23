/* Free Kick Tour (Year 6, Unit 2): Vier Tafeln im Tor, genau eine passt zum
   deutschen Wort. Wer fuenfzehnmal schiesst und dabei hoechstens zwei
   falsche Woerter trifft, schafft die Tour. Nur ein falsches Wort kostet ein
   Herz; Torwart, Mauer, Pfosten und daneben kosten nur die Serie. Mauer,
   Wind, Kurve, Kraft und Steuerung werden ohne Zeichenflaeche geprueft. */
const {JSDOM,VirtualConsole}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),dir=path.join(root,'year6/kick');let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const dom=new JSDOM(fs.readFileSync(path.join(dir,'index.html'),'utf8'),{runScripts:'outside-only',url:'https://example.org/year6/kick/',virtualConsole:new VirtualConsole()});
const w=dom.window,d=w.document;
w.eval(fs.readFileSync(path.join(root,'year6/games/data.js'),'utf8'));
for(const f of ['spieler.js','game.js'])w.eval(fs.readFileSync(path.join(dir,f),'utf8'));
const S=w.KickGame,G=S.G,D=w.GAME_DATA.units.find(u=>u.id==='y6u2'),TEILE=D.parts.filter(p=>!p.klein);
const step=()=>S.update(0.02);
const until=(cond,max)=>{let n=0;while(!cond()&&n++<(max||3000))step();return n;};
/* Ein sauberer Schuss mitten auf Tafel i: Wind ausgeglichen, gutes Tempo,
   und wenn die Mauer im Weg steht, mit Kurve drumherum. */
function ideal(i){
 const m=S.mitte(i,G.time+S.RUNUP+0.9);
 for(const c of [0,1.8,-1.8,2.3,-2.3]){const inp={tx:m.x-G.wind,ty:m.y,u:1300,c};if(!S.plan(inp).blocked)return inp;}
 return {tx:m.x-G.wind,ty:m.y,u:1300,c:0};
}
const toAim=()=>{if(G.mode==='intro')d.getElementById('feld').dispatchEvent(new w.Event('pointerdown'));until(()=>G.mode==='aim'||G.mode==='celebrate'||G.mode==='over');};
let last=null;
const fire=inp=>{const R=S.shoot(inp);last=R;until(()=>G.mode==='result');const k=R&&R.kind;until(()=>G.mode!=='result');return k;};

ok(d.querySelectorAll('#levels [data-part]').length===TEILE.length+1&&d.querySelector('[data-unit="y6u2"]').getAttribute('aria-pressed')==='true','Auswahl: Unit 2 voreingestellt, Abschnitte und die ganze Unit');
ok(d.querySelectorAll('#players [data-player]').length===6,'sechs Spieler zur Wahl');
for(const [id,k] of Object.entries(w.Spieler.KADER)){
 const btn=d.querySelector('[data-player="'+id+'"]');
 ok(btn.textContent.toUpperCase().startsWith(k.name),'Name in der Auswahl entspricht dem Rückendruck');
}
{const r=d.querySelector('[data-player="davi"]');
 ok(!r.disabled&&/Davi/.test(r.textContent)&&/Nr\. 7/.test(r.textContent),'Davi mit Nr. 7 sofort waehlbar');
 r.click();ok(S.player()==='davi'&&JSON.parse(w.localStorage.getItem('vt6:kick:v1')).player==='davi','Davi gewaehlt und gespeichert');
 ok(w.Spieler.KADER.davi.name==='DAVI'&&w.Spieler.KADER.davi.nr==='7'&&w.Spieler.KADER.davi.trikot==='#C8102E','Trikot: DAVI, 7, Portugal-Rot');}
{const pp=d.querySelector('[data-player="freya"]');
 ok(!pp.disabled&&/Freya/.test(pp.textContent)&&/Nr\. 11/.test(pp.textContent),'Freya mit Nr. 11 sofort waehlbar');
 pp.click();ok(S.player()==='freya'&&JSON.parse(w.localStorage.getItem('vt6:kick:v1')).player==='freya','Freya gewaehlt und gespeichert');
 ok(w.Spieler.KADER.freya.name==='FREYA'&&w.Spieler.KADER.freya.nr==='11'&&w.Spieler.KADER.freya.flammen&&w.Spieler.KADER.freya.binde,'Trikot: FREYA, 11, Schulterflammen, Kapitaensbinde');}
{const m=d.querySelector('[data-player="rafa"]');
 ok(!m.disabled&&/Rafa/.test(m.textContent)&&!/GOAT/.test(m.textContent)&&/Nr\. 10/.test(m.textContent),'Rafa mit Nr. 10 sofort waehlbar');
 m.click();ok(S.player()==='rafa'&&JSON.parse(w.localStorage.getItem('vt6:kick:v1')).player==='rafa','Rafa gewaehlt und gespeichert');
 ok(w.Spieler.KADER.rafa.name==='RAFA'&&w.Spieler.KADER.rafa.nr==='10'&&w.Spieler.KADER.rafa.streifen,'Trikot: RAFA, 10, gestreift');
 d.querySelector('[data-player="jaro"]').click();}
ok(d.querySelector('[data-player="flash"]').disabled&&S.player()==='jaro','Flash anfangs gesperrt, Jaro voreingestellt');
ok(/noch 3× Tour/.test(d.querySelector('[data-player="flash"]').textContent),'Sperre nennt die fehlenden Touren');
d.querySelector('[data-player="amara"]').click();
ok(S.player()==='amara'&&JSON.parse(w.localStorage.getItem('vt6:kick:v1')).player==='amara','Amara gewaehlt und gespeichert');
d.querySelector('[data-player="jaro"]').click();ok(S.player()==='jaro','zurueck zu Jaro');

/* Volle Touren ohne Torwart: jeder Schuss sitzt */
G.noKeeper=true;
for(const id of [...TEILE.map(p=>p.id),'all']){
 d.querySelector('[data-part="'+id+'"]').click();
 ok(!d.getElementById('stage').hidden&&G.mode==='intro'&&G.hearts===S.HEARTS,'Tour beginnt mit dem Bolzplatz: '+id);
 const orte=new Set();
 for(let k=0;k<S.SHOTS;k++){
  toAim();
  orte.add(S.ort().id);
  ok(S.ort()===S.ORTE[Math.floor(k/S.PER)],'Station passt zum Schuss '+(k+1));
  const en=G.options.map(o=>o.en),de=G.options.map(o=>o.de);
  ok(G.options.length===4&&new Set(en).size===4&&new Set(de).size===4,'vier verschiedene Antworten');
  ok(G.options[G.right]===G.q&&d.getElementById('prompt').textContent===G.q.de,'genau eine richtige Tafel zur Frage');
  ok([...d.querySelectorAll('#chips [data-zone]')].map(b=>b.textContent.slice(1)).join('|')===en.join('|'),'Antworten als Knoepfe in Tafelreihenfolge');
  if(S.ort().wall)ok(Math.abs(G.wallX)>0,'Mauer steht vor einer Seite');
  const kind=fire(ideal(G.right));
  ok(kind==='tor','sauberer Schuss auf die richtige Tafel ist ein Tor ('+kind+', Schuss '+(k+1)+')');
 }
 ok(orte.size===3,'drei Stationen: Bolzplatz, Schulhof, Stadion');
 ok(G.mode==='celebrate'&&G.goals===S.SHOTS&&G.hearts===S.HEARTS,'nach fuenfzehn Schuessen ist die Tour geschafft');
 until(()=>G.mode==='over');
 ok(G.won&&/Tour geschafft/.test(d.querySelector('#over h1').textContent),'Abschluss: '+id);
 ok(/Kein einziges falsches Wort/.test(d.getElementById('over').textContent)&&d.querySelectorAll('#over .sterne').length===1,'Abschluss ohne Fehlerliste, mit Sternen');
 d.getElementById('toMenu').click();
 ok(/Tour geschafft/.test(d.querySelector('[data-part="'+id+'"]').textContent),'Tour in der Auswahl vermerkt');
}
ok(S.unlocked()&&!d.querySelector('[data-player="flash"]').disabled,'Flash nach drei Touren frei');
d.querySelector('[data-player="flash"]').click();ok(S.player()==='flash','Flash spielt');

/* Falsches Wort: ein Herz weg, das Wort kommt wieder, steht am Ende in der Liste */
d.querySelector('[data-part="y6u2-parta"]').click();toAim();
const q=G.q,falsch=(G.right+1)%4;
let kind=fire(ideal(falsch));
ok(kind==='falsch'&&G.hearts===S.HEARTS-1&&G.streak===0,'falsches Wort kostet ein Herz');
ok(G.queue.slice(0,4).includes(q),'das Wort kommt bald wieder');
toAim();kind=fire(ideal((G.right+1)%4));toAim();kind=fire(ideal((G.right+2)%4));
ok(G.hearts===0&&G.mode==='over'&&!G.won,'drei falsche Woerter beenden die Tour');
ok(/Abpfiff/.test(d.querySelector('#over h1').textContent)&&d.querySelectorAll('#over ul.missed li').length>=2,'Abschluss mit Woertern zum Ueben');
ok(d.querySelector('#over a.train').getAttribute('href')==='../','Link zurueck zum Vokabeltrainer');
d.getElementById('toMenu').click();

/* Geschick statt Wissen: kostet kein Herz */
d.querySelector('[data-part="y6u2-partb"]').click();toAim();
const pfosten=S.plan({tx:S.GW,ty:1.0,u:1300,c:0});ok(pfosten.kind==='pfosten','Pfosten erkannt');
const latte=S.plan({tx:1.5,ty:S.GH,u:1300,c:0});ok(latte.kind==='latte','Latte erkannt');
ok(S.plan({tx:0,ty:1.22,u:1300,c:0}).kind==='zwischen','zwischen zwei Tafeln zaehlt nicht');
ok(S.plan({tx:6,ty:1,u:1300,c:0}).kind==='daneben','neben das Tor');
ok(S.plan({tx:-2,ty:3.4,u:1300,c:0}).kind==='drueber','uebers Tor');
G.streak=3;let h=G.hearts;kind=fire({tx:6,ty:1,u:1300,c:0});
ok(kind==='daneben'&&G.hearts===h&&G.streak===0,'daneben kostet die Serie, kein Herz');
/* Kraft: zu langsam sackt ab, zu schnell steigt */
toAim();
const m0=S.mitte(0,G.time);
const schwach=S.plan({tx:m0.x,ty:m0.y,u:200,c:0}),gut=S.plan({tx:m0.x,ty:m0.y,u:1300,c:0}),fest=S.plan({tx:m0.x,ty:m0.y,u:3600,c:0});
ok(schwach.kraft==='schwach'&&schwach.fy<gut.fy-0.5&&schwach.T>gut.T,'zu langsam: Ball sackt ab und ist langsamer');
ok(fest.kraft==='fest'&&fest.fy>gut.fy+1&&fest.kind==='drueber','zu schnell: Ball steigt uebers Tor');
ok(gut.kraft==='gut'&&Math.abs(gut.fy-m0.y)<1e-9,'gutes Tempo: Ball fliegt dorthin, wo der Finger loslaesst');
/* Torwart: ahnt er die Ecke und steht nah, haelt er - ohne Herz */
G.noKeeper=false;const rand=w.Math.random;
w.Math.random=()=>0;G.kx=S.mitte(G.right,G.time).x;
const sicher=S.plan({tx:S.mitte(G.right,G.time).x,ty:S.mitte(G.right,G.time).y,u:900,c:0});
ok(sicher.kind==='gehalten'&&sicher.keeper.reads,'Torwart haelt, wenn er die Ecke ahnt und dort steht');
w.Math.random=()=>0.99;G.lean=-0.55;G.kx=-0.55;
ok(S.plan({tx:3.0,ty:1.9,u:2200,c:0}).keeper.aimX>0,'nicht geahnt: Lehnen zwingt ihn nicht in diese Ecke');
/* Auch wenn er sich zur Ecke lehnt und sie ahnt: Ein scharfer Schuss nah an
   den Pfosten ist in Arcade nicht zu halten, in jeder Station. */
w.Math.random=()=>0;
for(const station of [0,1,2])for(const md of ['arcade']){
 const k0=G.k,m0d=G.modus;G.k=station*S.PER;G.modus=md;G.lean=0.55;G.kx=0.55;
 for(const ty of [0.4,1.9]){const r=S.plan({tx:3.15,ty,u:2300,c:0});
  ok(!r.keeper.saved&&r.keeper.reads,'scharf an den Pfosten schlaegt den Torwart ('+S.ORTE[station].name+', '+md+', '+(ty<1?'unten':'oben')+')');}
 G.k=k0;G.modus=m0d;}
w.Math.random=rand;
G.kx=S.mitte(G.right,G.time).x;G.lean=G.kx;w.Math.random=()=>0;h=G.hearts;G.streak=2;const gehaltenId=G.q.id;
kind=fire({tx:S.mitte(G.right,G.time+1).x,ty:S.mitte(G.right,G.time+1).y,u:900,c:0});w.Math.random=rand;
ok(kind==='gehalten'&&G.hearts===h&&G.streak===0,'gehalten kostet die Serie, kein Herz');
ok(!G.missed.has(gehaltenId)&&!G.requeued.has(gehaltenId),'gehaltenes Wort zaehlt nicht als Fehler');
G.noKeeper=true;

/* Mauer und Kurve, Wind */
G.k=S.PER;G.mode='result';G.t=99;G.shot=Object.assign(G.shot||{},{kind:'tor'});step();toAim();
ok(S.ort().id==='schulhof'&&S.ort().wall===3,'Schulhof mit Mauer');
const seite=G.wallSide,unten=seite<0?2:3,mu=S.mitte(unten,G.time+1);
const gerade=S.plan({tx:mu.x-G.wind,ty:mu.y,u:1300,c:0});
ok(gerade.blocked,'flacher Schuss auf der Mauerseite bleibt haengen');
const kurve=S.plan({tx:mu.x-G.wind,ty:mu.y,u:1300,c:seite*-2.2});
ok(!kurve.blocked,'mit Kurve um die Mauer herum');
const hoch=S.plan({tx:S.mitte(unten-2,G.time+1).x-G.wind,ty:S.mitte(unten-2,G.time+1).y,u:1300,c:0});
ok(!hoch.blocked,'hohe Ecke geht ueber die Mauer');
ok(Math.abs(gerade.fx-(gerade.tx+G.wind))<1e-9,'Wind versetzt den Ball');
G.wind=1;ok(S.plan({tx:0.9,ty:0.6,u:1300,c:0}).fx===1.9,'Wind von links schiebt nach rechts');

/* Bonus: Winkel und Kurve; Serie hebt die Punkte */
d.getElementById('quit').click();
d.querySelector('[data-part="y6u2-parta"]').click();toAim();
G.right=1;G.q=G.options[1];
let before=G.score;kind=fire({tx:3.1,ty:2.15,u:1300,c:0});
ok(kind==='tor'&&last.bonus.some(b=>b[0]==='Winkel'),'Tor in den Winkel gibt einen Bonus');
ok(last.bonus.some(b=>b[0]==='Perfekt'),'perfektes Wischtempo gibt einen Bonus');
toAim();G.aimTime=10;const m1=S.multiplier();
ok(Math.abs(m1-1.1)<1e-9,'Serie: jedes Tor hebt die Punkte um ein Zehntel');
before=G.score;kind=fire(ideal(G.right));
ok(kind==='tor'&&G.score-before===Math.round(100*1.1/10)*10+last.bonus.reduce((a,b)=>a+b[1],0),'Punkte: 100 mal Serie plus Bonus');
toAim();G.golden=true;G.aimTime=10;before=G.score;const m2=S.multiplier();kind=fire(ideal(G.right));
ok(G.score-before===Math.round(200*m2/10)*10+last.bonus.reduce((a,b)=>a+b[1],0),'Goldball zaehlt doppelt');

/* Wischen: Ende = Ziel, Bogen = Kurve, Tempo aus der letzten Zehntelsekunde */
toAim();
const o=S.ort(),zx=S.SX(1.9,o.D),zy=S.SY(1.8,o.D),bx=S.ballSX(),by=S.ballSY();
const zug=(n,dauer,bogen)=>Array.from({length:n+1},(_,i)=>{const f=i/n;return {x:bx+(zx-bx)*f+(bogen||0)*Math.sin(f*Math.PI),y:by+(zy-by)*f,t:f*dauer};});
let a=S.auswerten(zug(10,0.15));
ok(Math.abs(a.tx-1.9)<0.02&&Math.abs(a.ty-1.8)<0.02&&a.c===0,'gerader Wisch zielt auf das Ende');
ok(a.u>1000&&a.u<2600,'zuegiger Wisch hat gutes Tempo ('+Math.round(a.u)+')');
ok(S.auswerten(zug(10,0.9)).u<600,'langsames Ziehen ist zu schwach');
ok(S.auswerten(zug(10,0.15,-30)).c<-0.5&&S.auswerten(zug(10,0.15,30)).c>0.5,'Bogen nach links gibt Kurve nach links, nach rechts nach rechts');
ok(S.auswerten([{x:bx,y:by,t:0},{x:bx+5,y:by-5,t:0.1}])===null,'kurzes Tippen schiesst nicht');
ok(S.auswerten([{x:bx,y:by,t:0},{x:bx,y:by+80,t:0.1}])===null,'nach unten wischen schiesst nicht');
const kurz=S.auswerten([{x:bx,y:by,t:0},{x:bx+20,y:by-60,t:0.08}]);
ok(Math.abs(kurz.ty-0.6)<1e-6&&kurz.tx>0,'kurzer Wisch: flach in Wischrichtung');

/* Knoepfe und Tastatur */
G.modus='arcade';
const chip=d.querySelector('#chips [data-zone="2"]');chip.click();
ok(G.markerZone===2&&chip.getAttribute('aria-pressed')==='true'&&G.mode==='aim','erster Tipp zielt');
chip.click();ok(G.mode==='anlauf'&&G.shot.src==='knopf'&&G.shot.u===1250,'zweiter Tipp schiesst');
until(()=>G.mode!=='result'&&G.mode!=='anlauf'&&G.mode!=='flight');toAim();
d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'4'}));ok(G.markerZone===3,'Taste 4 zielt unten rechts');
d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowUp'}));ok(G.markerZone===1,'Pfeil hoch: obere Reihe');
d.dispatchEvent(new w.KeyboardEvent('keydown',{key:' '}));ok(G.charge,'Leertaste laedt');
for(let i=0;i<20;i++)step();
d.dispatchEvent(new w.KeyboardEvent('keyup',{key:' '}));ok(G.mode==='anlauf'&&G.shot.src==='taste','Loslassen schiesst');
S.pause(true);const t0=G.t;S.update(1);ok(G.t===t0,'Pause haelt das Spiel an');S.pause(false);

/* Profi-Modus: eigene Bestwerte, staerker, mehr Punkte */
d.getElementById('quit').click();
ok(d.querySelector('[data-modus="sport"]').getAttribute('aria-pressed')==='true','Sport ist voreingestellt');
d.querySelector('[data-modus="profi"]').click();
ok(JSON.parse(w.localStorage.getItem('vt6:kick:v1')).modus==='profi','Profi gewaehlt und gespeichert');
ok(!/Bestwert/.test(d.querySelector('[data-part="y6u2-intro"]').textContent),'Profi hat eigene Bestwerte');
d.querySelector('[data-part="y6u2-intro"]').click();toAim();
ok(G.modus==='profi'&&Math.abs(S.multiplier()-1.5)<1e-9,'Profi gibt anderthalbfache Punkte');
ok(S.modus().sweet[1]-S.modus().sweet[0]<S.MODI.sport.sweet[1]-S.MODI.sport.sweet[0],'Profi: engeres Kraftfenster');

/* Winkel: Der erste Schuss jeder Station kommt von vorn, danach seitlich -
   je Station hoechstens so schraeg wie erlaubt. Kamera, Wischen und Mauer
   folgen dem Ball. */
d.getElementById('quit').click();
d.querySelector('[data-part="all"]').click();
let schraeg=0;
for(let k=0;k<S.SHOTS;k++){
 toAim();const o=S.ort(),grad=Math.abs(Math.atan2(G.bx,o.D))*180/Math.PI;
 if(k%S.PER===0)ok(G.bx===0,'erster Schuss der Station von vorn');
 else{ok(grad<=S.WINKEL[G.station]+1e-9&&grad>0,'Winkel in der Station erlaubt ('+grad.toFixed(1)+'°)');schraeg++;}
 ok(Math.abs(S.ballSX()-180)<1e-6,'Ball liegt mittig im Bild, die Kamera blickt ueber ihn zum Tor');
 for(const [x,y] of [[-2.5,0.6],[1.9,1.8],[3.0,2.1]]){const e=S.ebene(S.SX(x,o.D),S.SY(y,o.D,x));ok(Math.abs(e.x-x)<1e-6&&Math.abs(e.y-y)<1e-6,'Wischziel trifft auch schraeg genau ('+x+', '+y+')');}
 if(o.wall){const tw=S.WALLZ/o.D,ziel=G.wallSide*1.85,x=G.bx+(ziel-G.bx)*tw;ok(Math.abs(x-G.wallX)<1e-9,'Mauer steht auf der Linie zum Tor');}
 const R=S.plan({tx:0,ty:1,u:1300,c:0});ok(R.at(0).x===G.bx&&Math.abs(R.at(1).x-G.wind)<1e-9,'Ball fliegt vom Freistosspunkt los');
 fire(ideal(G.right));
}
ok(schraeg===12,'zwoelf Schuesse aus dem Winkel');
until(()=>G.mode==='over');d.getElementById('toMenu').click();

/* Torwart-Staerke: frei waehlbar, gespeichert, Punkte gleichen aus */
d.getElementById('quit').click();
ok(d.querySelectorAll('#keepers [data-torwart]').length===3&&d.querySelector('[data-torwart="normal"]').getAttribute('aria-pressed')==='true','drei Torwart-Stufen, Normal voreingestellt');
d.querySelector('[data-modus="arcade"]').click();
const halten=tw=>{d.querySelector('[data-torwart="'+tw+'"]').click();
 d.querySelector('[data-part="y6u2-intro"]').click();toAim();G.k=2*S.PER;G.noKeeper=false;
 const r0=w.Math.random;let n=0;w.Math.random=()=>0;
 for(const x of [1.6,2.0,2.4,2.8,3.1])for(const u of [900,1500,2100]){G.lean=0.4;G.kx=0.4;if(S.plan({tx:x,ty:1.6,u,c:0}).keeper.saved)n++;}
 w.Math.random=r0;const m=S.multiplier();d.getElementById('quit').click();return {n,m};};
const leicht=halten('leicht'),normal=halten('normal'),stark=halten('stark');
ok(leicht.n<normal.n&&normal.n<stark.n,'leicht haelt weniger, stark mehr ('+leicht.n+' / '+normal.n+' / '+stark.n+')');
ok(Math.abs(leicht.m-0.8)<1e-9&&normal.m===1&&Math.abs(stark.m-1.25)<1e-9,'Punkte: leicht ×0,8, stark ×1,25');
ok(JSON.parse(w.localStorage.getItem('vt6:kick:v1')).torwart==='stark'&&d.querySelector('[data-torwart="stark"]').getAttribute('aria-pressed')==='true','Wahl gespeichert und sichtbar');
d.querySelector('[data-torwart="normal"]').click();

/* Dieselbe Flugbahn für Vorschau und Schuss, auch nach einer Zielpause. */
ok(d.querySelectorAll('#pokale .frei').length>=3,'Tour, Hattrick und fehlerfreie Runde werden geehrt');
d.getElementById('schnell').click();toAim();
for(const station of [0,1,2]){
 G.k=S.PER*station;G.station=station;G.bx=[0,-4,8][station];S.layout();
 for(const seite of [-1,1]){
  G.wind=seite*S.ort().wind;G.wallSide=seite;
  G.wallX=G.bx+(seite*1.85-G.bx)*S.WALLZ/S.ort().D;
  for(let i=0;i<4;i++){
   const m=S.mitte(i,G.time);
   for(const u of [80,1400,3800]){
    const eingabe=S.zielhilfe({tx:m.x,ty:m.y,u,c:0,src:'wisch'});
    const v=S.flugbahn(eingabe),r=S.plan(eingabe);
    ok(r.zone===i&&Math.abs(r.fx-m.x)<.001&&Math.abs(r.fy-m.y)<.001,'Normal trifft das gewählte Feld unabhängig vom Tempo');
    ok(v.blocked===r.blocked&&v.T===r.T&&v.at(.45).x===r.at(.45).x,'Vorschau berücksichtigt Wind, Mauer und Effet');
   }
   const klick=S.flugbahn(S.zielhilfe({tx:m.x,ty:m.y,u:1250,c:0,src:'knopf'},true));
   ok(!klick.blocked&&klick.zone===i,'Tastenziel bleibt bei Wind und Mauer erreichbar');
  }
 }
}
G.drag=[{x:180,y:470,t:0},{x:120,y:220,t:.21}];
const vor=S.vorschuss();G.drag.push({x:120,y:220,t:2});
ok(S.vorschuss().u===vor.u,'Stillhalten ändert das Tempo nicht');
S.pause(true);ok(!G.drag&&!G.charge&&!S.vorschuss(),'Pause verwirft angefangene Gesten');
S.showMenu();
/* Getrennte Wortwahl und Schusstechnik in Sport */
d.querySelector('[data-modus="sport"]').click();
S.start('all');toAim();G.noKeeper=true;
ok(!d.getElementById('technik').hidden&&S.modus().preview===.4&&S.MODI.profi.preview===0,'Sport mit Teilvorschau, Profi ohne');
const taste=(key,type='keydown')=>d.dispatchEvent(new w.KeyboardEvent(type,{key}));
S.chip(0);S.chip(0);const x0=G.marker.x;
taste('ArrowRight');taste('d');
ok(G.mode==='aim'&&G.markerZone===0&&Math.abs(G.marker.x-x0-.15)<1e-6&&S.vorschuss().c===.2,'Doppeltipp zielt, Pfeil justiert, D setzt Effet');
taste('s');taste(' ');
S.pause(true);S.pause(false);taste(' ','keyup');
ok(G.mode==='aim'&&!G.charge&&!G.drall,'Pause verwirft Ladevorgang');
G.wind=.45;
ok(S.flugbahn(S.vorschuss()).fx===G.marker.x+.45&&!G.muster.length,'Vorschau kompensiert keinen Wind und beeinflusst den Torwart nicht');
G.wind=0;G.right=0;
taste(' ');for(let n=0;n<23;n++)step();taste(' ','keyup');
ok(G.mode==='anlauf'&&G.shot.kraft==='gut'&&G.muster.length===1,'Leertaste im Grün abgegeben');
toAim();G.right=0;
ok(fire({tx:-2.88,ty:2.03,u:1300,c:0,antwort:0})==='tor'&&last.bonus.some(([name,p])=>name==='Präzision'&&p===60),'Goldring gibt 60 Punkte');
toAim();G.right=0;
ok(G.tendenz===-1,'Zwei linke Schüsse bleiben im Gedächtnis');
w.Math.random=()=>0;
const sprung=S.plan({tx:2,ty:2,u:1300,antwort:1}).keeper;
w.Math.random=rand;
ok(sprung.vorgriff&&!sprung.reads&&sprung.aimX<0,'Seitenwechsel spielt den vorausahnenden Torwart aus');
const leben=G.hearts;
ok(fire({tx:-3.24,ty:2,u:1300,antwort:0})==='knapp'&&G.hearts===leben,'Randtreffer kostet kein Herz');
toAim();G.right=0;G.wind=1.2;
ok(fire({tx:-.6,ty:2,u:1300,antwort:0})==='knapp'&&last.zone===1&&G.hearts===leben,'Abdrift auf eine andere Tafel ist kein Wortfehler');
toAim();G.right=0;
ok(fire({tx:-1.6,ty:2,u:1300,antwort:1})==='falsch'&&G.hearts===leben-1,'Falsche Wortwahl zählt unabhängig von der Landung');
S.start('all');ok(!G.muster.length&&!G.tendenz,'Neue Tour setzt das Torwartgedächtnis zurück');
S.showMenu();
/* Einbindung */
ok(fs.readFileSync(path.join(root,'year6/games/index.html'),'utf8').includes('href="../kick/"')&&fs.readFileSync(path.join(root,'assets/learning.js'),'utf8').includes('Free Kick Tour mit deinen Vokabeln'),'in der Games-Rubrik von Year 6');
ok(fs.readFileSync(path.join(root,'build.cjs'),'utf8').includes("'year6/kick'"),'Seite im Build');
console.log('Free Kick Tour: '+checks+' Pruefungen bestanden');
