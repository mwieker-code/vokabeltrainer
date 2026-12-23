/* Games-Rubrik: Sled Run, Summit Climb und Free Kick Tour in Year 6, Year 9 und History.
   Daten und Seiten kommen aus tools/spiele.cjs (auf dem Stand der
   Vokabelseiten), jedes Fach hat eine Spieleseite und eine Games-Kachel.
   Im Spiel waehlt man Unit und Abschnitt; Bestwerte sind je Fach getrennt.
   Gespielt wird ohne Zeichenflaeche. */
const {JSDOM,VirtualConsole}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const {dateien,FAECHER,MIN_TEIL}=require('../tools/spiele.cjs');
const alle=dateien();
for(const [datei,inhalt] of Object.entries(alle))ok(fs.existsSync(path.join(root,datei))&&fs.readFileSync(path.join(root,datei),'utf8')===inhalt,datei+' ist aktuell (sonst: node tools/spiele.cjs)');
const learning=fs.readFileSync(path.join(root,'assets/learning.js'),'utf8');
{const re=/if\(\/\^vt\(5\|6\|7\|8\|9\|10\):progress\$\/\.test\(KEY\)\)view\.insertAdjacentHTML\('beforeend',GAMES_KACHEL\)/;
 const m=learning.match(/\^vt\(([0-9|]+)\):progress/);
 ok(re.test(learning)&&m&&m[1].split('|').sort().join()==['5','6','7','8','9','10'].sort().join()&&/KEY==='vt:bili:history:progress'\|\|KEY==='vt:bili:geography:progress'\)view\.insertAdjacentHTML\('beforeend',GAMES_KACHEL\)/.test(learning)&&learning.includes('href="games/"'),'Games-Kachel in Year 5 bis 10, History und Geography');
 for(const f of FAECHER){const key=f.schluessel+':progress',idx=fs.readFileSync(path.join(root,f.dir,'index.html'),'utf8');ok(idx.includes('const KEY = "'+key+'"'),f.fach+': Fachseite mit Schluessel '+key);}}
ok(!learning.includes('href="sled/"')&&!learning.includes('href="climb/"'),'die Spiele stehen nicht mehr einzeln auf der Fachseite');
const fassung=JSON.parse(fs.readFileSync(path.join(root,'fassung.json'),'utf8')).fassung;
const laden=(dir,spiel,vorher)=>{
 const html=fs.readFileSync(path.join(root,dir,spiel,'index.html'),'utf8');
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://example.org/'+dir+'/'+spiel+'/',virtualConsole:new VirtualConsole()});
 if(vorher)for(const [k,v] of Object.entries(vorher))dom.window.localStorage.setItem(k,v);
 const srcs=[...html.matchAll(/<script src="([^"?]+)\?v=([^"]+)"><\/script>/g)];
 for(const [,src,v] of srcs){ok(v===(spiel==='kick'&&/(game|musik|spieler)\.js$/.test(src)?'20261224-floodlight':fassung),dir+'/'+spiel+': '+src+' mit aktueller Versionsnummer');dom.window.eval(fs.readFileSync(path.resolve(root,dir,spiel,src),'utf8'));}
 return dom.window;
};
for(const f of FAECHER){
 const w0={};new Function('window',fs.readFileSync(path.join(root,f.dir,'games/data.js'),'utf8'))(w0);const Q=w0.GAME_DATA;
 ok(Q.fach===f.fach&&Q.units.length>=1&&Q.units.every(u=>u.parts.length&&u.parts.every(p=>p.words.every(v=>v.en&&v.de))),f.fach+': Daten mit Units und Abschnitten');
 ok(Q.units.every(u=>u.parts.reduce((n,p)=>n+p.words.length,0)>=6),f.fach+': jede Unit hat genug Woerter');
 /* Spieleseite */
 const hub=fs.readFileSync(path.join(root,f.dir,'games/index.html'),'utf8');
 ok(hub.includes('href="../sled/"')&&hub.includes('href="../climb/"')&&hub.includes('href="../kick/"')&&hub.includes('← '+f.fach)&&/data-eigenes-design/.test(hub),f.fach+': Spieleseite mit beiden Spielen und Weg zurueck');
 const hw=new JSDOM(hub,{runScripts:'outside-only',url:'https://example.org/'+f.dir+'/games/',virtualConsole:new VirtualConsole()}).window;
 hw.localStorage.setItem(f.schluessel+':sled:v1',JSON.stringify({best:{x:120,y:340},finishes:{x:2,y:1}}));
 hw.localStorage.setItem(f.schluessel+':kick:v1',JSON.stringify({best:{x:510},tours:{x:2}}));
 for(const m of hub.matchAll(/<script(?: src="([^"?]+)[^"]*")?>([\s\S]*?)<\/script>/g))hw.eval(m[1]?fs.readFileSync(path.resolve(root,f.dir,'games',m[1]),'utf8'):m[2]);
 ok(/Bestwert 340 P · 3× im Ziel/.test(hw.document.querySelector('[data-stand="sled"]').textContent)&&/Noch nicht gespielt/.test(hw.document.querySelector('[data-stand="climb"]').textContent)&&/Bestwert 510 P · 2× Tour geschafft/.test(hw.document.querySelector('[data-stand="kick"]').textContent),f.fach+': Spieleseite zeigt den eigenen Stand');
 /* Black & White: Kachel mit Vorschaubild und Stand, eigener Spielstand je Fach */
 {const hw2=new JSDOM(hub,{runScripts:'outside-only',url:'https://example.org/'+f.dir+'/games/',virtualConsole:new VirtualConsole()}).window;
  const u0=Q.units[0];
  hw2.localStorage.setItem(f.schluessel+':bw:v1',JSON.stringify({best:{all:245},stempel:['pinguin','orca'],reise:{part:'all',unit:u0.id,kap:2,score:245,stats:{},missed:[]}}));
  for(const m of hub.matchAll(/<script(?: src="([^"?]+)[^"]*")?>([\s\S]*?)<\/script>/g))hw2.eval(m[1]?fs.readFileSync(path.resolve(root,f.dir,'games',m[1]),'utf8'):m[2]);
  ok(hub.includes('href="../bw/"')&&hw2.document.querySelector('[data-stand="bw"]').textContent==='2/4 Stempel · Bestwert 245 P · Weiter bei Kapitel 3',f.fach+': Black & White auf der Spieleseite mit eigenem Stand');
  const bilder=[...hw2.document.querySelectorAll('.spiel img')];
  const extra=['year6','year10'].includes(f.dir);
  ok(bilder.length===(extra?6:4)&&bilder.every(img=>fs.existsSync(path.resolve(root,f.dir,'games',img.getAttribute('src')))),f.fach+': alle Titelbilder vorhanden');
  if(f.dir==='year10')for(const spiel of ['shop','stadt'])ok(hub.includes('../../year6/'+spiel+'/?year=10'),'Year 10 öffnet '+spiel+' mit eigenem Spielstand');}
 /* Black & White selbst: Unit-Wahl, Woerter aus der gewaehlten Unit, Spielstand im Fach */
 {const w=laden(f.dir,'bw'),d=w.document,B=w.BWGame;
  ok(d.querySelector('header a').getAttribute('href')==='../games/'&&d.title==='Black & White · '+f.fach&&B.QUELLE.fach===f.fach,f.fach+' bw: Titel, Weg zur Spieleseite, Daten des Fachs');
  const units=d.querySelectorAll('#units [data-unit]');ok(Q.units.length>1?units.length===Q.units.length:!units.length,f.fach+' bw: Unit-Auswahl');
  const u=Q.units[Q.units.length-1];
  if(Q.units.length>1){d.querySelector('[data-unit="'+u.id+'"]').click();ok(B.unit().id===u.id&&JSON.parse(w.localStorage.getItem(f.schluessel+':bw:v1')).unit===u.id,f.fach+' bw: Unit gewaehlt und gemerkt');}
  const knoepfe=[...d.querySelectorAll('#levels [data-part]')].map(b=>b.dataset.part);
  ok(knoepfe.length===u.parts.filter(p=>p.words.length>=MIN_TEIL).length+1&&knoepfe.at(-1)==='all',f.fach+' bw: Abschnitte (ohne ganz kleine) und ganze Unit');
  d.querySelector('[data-kap="0"]').click();d.querySelector('#levels [data-part="all"]').click();
  const P=w.BWPinguin,erlaubt=new Set(u.parts.flatMap(p=>p.words.map(v=>v.en)));
  const wahl=[...d.querySelectorAll('#choices button')].map(b=>b.textContent.replace(/^[^a-zA-Z(]+/,''));
  ok(B.G.mode==='play'&&P.O.mode==='play'&&erlaubt.has(P.O.q.en)&&wahl.length===3&&wahl.every(t=>erlaubt.has(t)),f.fach+' bw: Fragen und Antworten aus der gewaehlten Unit');
  d.getElementById('quit').click();
  ok(f.schluessel==='vt6'||w.localStorage.getItem('vt6:bw:v1')===null,f.fach+' bw: eigener Spielstand');
  w.close();}
 for(const spiel of ['sled','climb','kick']){
  const w=laden(f.dir,spiel),d=w.document,S=spiel==='sled'?w.SledGame:spiel==='kick'?w.KickGame:w.ClimbGame;
  ok(d.querySelector('header a').getAttribute('href')==='../games/'&&d.title.includes(f.fach),f.fach+' '+spiel+': Titel und Weg zur Spieleseite');
  const units=d.querySelectorAll('#units [data-unit]');
  if(Q.units.length>1){
   ok(units.length===Q.units.length,f.fach+' '+spiel+': Unit-Auswahl');
   for(const u of Q.units){
    d.querySelector('[data-unit="'+u.id+'"]').click();
    const knoepfe=[...d.querySelectorAll('#levels [data-part]')].map(b=>b.dataset.part);
    ok(knoepfe.length===u.parts.filter(p=>p.words.length>=MIN_TEIL).length+1&&knoepfe.at(-1)==='all',f.fach+' '+spiel+' '+u.name+': Abschnitte (ohne ganz kleine) und ganze Unit');
    ok(d.querySelector('[data-unit="'+u.id+'"]').getAttribute('aria-pressed')==='true',f.fach+' '+spiel+': gewaehlte Unit markiert');
   }
   ok(JSON.parse(w.localStorage.getItem(f.schluessel+':'+spiel+':v1')).unit===Q.units.at(-1).id,f.fach+' '+spiel+': gewaehlte Unit gemerkt');
  }else{
   ok(units.length===0||d.getElementById('units').hidden,f.fach+' '+spiel+': nur eine Unit, keine Auswahl');
   ok(/Alle Themen/.test(d.querySelector('[data-part="all"]').textContent),f.fach+' '+spiel+': "Alle Themen"');
  }
  /* ganze Unit spielen: Antworten kommen aus der Unit */
  const u=Q.units.at(-1),unitWorte=new Set(u.parts.flatMap(p=>p.words.map(v=>v.en)));
  d.querySelector('[data-part="all"]').click();
  if(spiel==='sled'){const G=S.G;let n=0;while(G.mode!=='ride'&&n++<200)S.update(0.02);
   ok(G.mode==='ride'&&G.options.length===3&&G.options.every(o=>unitWorte.has(o.en)),f.fach+' sled: drei Antworten aus der gewaehlten Unit');}
  else if(spiel==='kick'){const G=S.G;ok((G.mode==='intro'||G.mode==='aim')&&G.options.length===4&&G.options.every(o=>unitWorte.has(o.en)),f.fach+' kick: vier Antworten aus der gewaehlten Unit');}
  else{const G=S.G;ok(G.holds.length===3&&G.holds.every(h=>unitWorte.has(h.w.en)),f.fach+' climb: drei Antworten aus der gewaehlten Unit');}
  ok(d.getElementById('stage').hidden===false,f.fach+' '+spiel+': Spiel laeuft');
 }
}
/* Bestwerte je Fach getrennt; Year 6, Unit 2 behaelt alte Bestwerte */
{const w=laden('year6','sled',{'vt6:sled:v1':JSON.stringify({best:{all:777},finishes:{all:4},rider:'kid',modus:'normal'})});
 const d=w.document;d.querySelector('[data-unit="y6u2"]').click();
 ok(/Bestwert 777 P/.test(d.querySelector('[data-part="all"]').textContent),'Year 6, Unit 2: alter Bestwert bleibt');
 d.querySelector('[data-unit="y6u1"]').click();ok(!/777/.test(d.querySelector('[data-part="all"]').textContent),'andere Unit: eigener Bestwert');
 ok(w.localStorage.getItem('vt9:sled:v1')===null,'Year 9 unberuehrt');}
ok(fs.readFileSync(path.join(root,'build.cjs'),'utf8').includes("'year9/games'"),'Build prueft die neuen Seiten');
console.log('spiele: '+checks+' Pruefungen bestanden');
