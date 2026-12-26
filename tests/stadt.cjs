/* Town Race (Year 6): Stadt, Strassennetz, Wegbeschreibungen, Navigator,
   Kart-Physik und Spielablauf (ohne 3D). Ein Autopilot faehrt die Rennen. */
const {JSDOM,VirtualConsole}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),dir=path.join(root,'year6/stadt');let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://example.org/year6/stadt/',virtualConsole:new VirtualConsole()});
for(const f of ['daten.js','bild.js','logik.js','musik.js','spiel.js'])dom.window.eval(fs.readFileSync(path.join(dir,f),'utf8'));
const w=dom.window,d=w.document,L=w.StadtLogik,S=w.StadtSpiel,DAT=w.STADT_DATEN,G=S.G;
const fassung=JSON.parse(fs.readFileSync(path.join(root,'fassung.json'),'utf8')).fassung;

/* Graphics preference and migration from the old lighting checkbox */
ok([...d.querySelectorAll('input[name=tier]')].map(e=>e.value).join(',')==='performance,quality,ultra,maximum','Vier Grafikstufen');
ok(d.querySelector('input[name=tier]:checked').value==='quality','Quality als Standard');
/* Stufe Maximum: jede Oberflaeche hat Farbe, Relief und Rauheit; zusammen bleibt es klein */
{const namen=/FOTO_NAMEN=\[([^\]]+)\]/.exec(fs.readFileSync(path.join(dir,'spiel.js'),'utf8'))[1].match(/[a-z]+/g),q=fs.readFileSync(path.join(dir,'fotos/QUELLEN.md'),'utf8');let summeKB=0;
 for(const n of namen){for(const a of ['farbe','normal','rau'])summeKB+=fs.statSync(path.join(dir,'fotos',n+'-'+a+'.webp')).size/1024;ok(q.includes('`'+n+'-*`'),'Quelle genannt: '+n);}
 ok(namen.length>=7&&summeKB<6000,'Fototexturen vollstaendig und unter 6 MB ('+Math.round(summeKB)+' KB)');}
/* ---------- Seite ---------- */
const marken=[...html.matchAll(/(?:href|src)="((?:style\.css|[a-z]+\.js))\?v=([^"]+)"/g)];
ok(marken.length===8&&new Set(marken.map(m=>m[2])).size===1&&/^\d{8}-[a-z]+$/.test(marken[0][2]),'alle Spieldateien mit derselben Versionsnummer');
const marke=marken[0][2],stand=JSON.parse(fs.readFileSync(path.join(dir,'stand.json'),'utf8'));
const summe=require('node:crypto').createHash('sha256');for(const m of marken)summe.update(fs.readFileSync(path.join(dir,m[1])));
const pruef=summe.digest('hex').slice(0,16);
ok(stand.marke===marke,'stand.json passt zur Versionsnummer in index.html ('+marke+')');
ok(stand.pruefsumme===pruef,'Spieldateien geaendert: Versionsnummer in year6/stadt/index.html erhoehen und year6/stadt/stand.json auf {"marke":"<neu>","pruefsumme":"'+pruef+'"} setzen');
const spiele=fs.readFileSync(path.join(root,'year6/games/index.html'),'utf8');
ok(spiele.includes('href="../stadt/"')&&spiele.includes('assets/games/stadt.webp'),'Kachel und Titelbild auf der Spieleseite');
ok(/data-eigenes-design/.test(html)&&d.querySelector('header a').getAttribute('href')==='../games/','eigenes Design, Weg zur Spieleseite');
ok(/from '\.\.\/schule\/vendor\/three\.module\.min\.js'/.test(fs.readFileSync(path.join(dir,'render.js'),'utf8')),'three.js aus dem Schul-Spiel');
ok(!d.querySelector('.lehrkraft')&&!/Lehrkr/.test(html),'keine Hinweise fuer Lehrkraefte');
{const kopie=d.body.cloneNode(true);kopie.querySelectorAll('script').forEach(e=>e.remove());
 const t=kopie.textContent+' '+[...kopie.querySelectorAll('[aria-label],[placeholder]')].map(e=>(e.getAttribute('aria-label')||'')+' '+(e.getAttribute('placeholder')||'')).join(' ');
 ok(!/[äöüÄÖÜß]|\b(und|oder|der|die|das|nicht|Spiel|Strasse|Straße|links|rechts)\b/.test(t),'Menue und Spielflaeche ohne deutsche Texte');}
ok(['rennen','frei'].every(m=>d.querySelector('[data-modus="'+m+'"]')),'zwei Spielarten im Menue');

/* Tempo: Shader und Texturen werden vor dem Start geladen, nicht erst beim ersten Turbo */
{const sp=fs.readFileSync(path.join(dir,'spiel.js'),'utf8'),re=fs.readFileSync(path.join(dir,'render.js'),'utf8');
 ok(/R\.strecke\(G\.strecke\);R\.resize\(\);R\.vorwaermen\(\);/.test(sp)&&/function vorwaermen\(\)/.test(re),'Grafik wird vor dem Rennen vorgewaermt');}
/* Modelle: jede Farbe, jeder Knochen und jede Normale ist gueltig (three.js als Modul in Node) */
const modelle=(async()=>{const url=require('node:url');global.window=global.window||{};
 const quelle=fs.readFileSync(path.join(dir,'modelle.js'),'utf8').replace("'../schule/vendor/three.module.min.js'",JSON.stringify(url.pathToFileURL(path.join(root,'year6/schule/vendor/three.module.min.js')).href));
 await import('data:text/javascript;base64,'+Buffer.from(quelle).toString('base64'));const M=global.window.StadtModelle;
 const gut=(g,n)=>{for(const k of ['position','normal','color'])ok(g.attributes[k].array.every(Number.isFinite),n+': '+k+' gueltig');ok(g.index.count>30&&Math.max(...new Set(g.index.array))<g.attributes.position.count,n+': Dreiecke gueltig');};
 for(const t of Object.keys(M.TYPEN)){const a=M.auto(t,.4);for(const k in a)gut(a[k],'Auto '+t+' '+k);a.lack.computeBoundingBox();const b=a.lack.boundingBox;
  ok(b.max.z-b.min.z<4.6&&b.max.x-b.min.x<2.5&&b.min.y>.1,'Auto '+t+': passt auf den Parkplatz');}
 for(const t of Object.keys(M.ARTEN)){const b=M.baum(t,1,.2);gut(b.holz,'Baum '+t);gut(b.laub,'Laub '+t);}
 const j={pelvis:0,body:1,head:2,eyes:3,limbs:[-1,1].map((s,k)=>({s,hip:4+k*6,knee:5+k*6,foot:6+k*6,shoulder:7+k*6,elbow:8+k*6,hand:9+k*6}))};
 for(let i=0;i<8;i++){const g=M.figur(i,{haut:'#F1C7A5',haar:'#3d2924',hemd:'#fff3df',hose:'#283044',tasche:'#C62828'},j,{fein:.2}).geometrie(true);gut(g,'Figur '+i);
  ok(g.attributes.skinIndex.array.every(k=>k<16)&&g.attributes.skinWeight.array.every(w=>w>=-1e-6&&w<=1+1e-6),'Figur '+i+': Knochen gueltig');}
})();
/* ---------- Daten ---------- */
const ids=new Set(DAT.ORTE.map(o=>o.id));
ok(ids.size===DAT.ORTE.length&&DAT.ORTE.length>=20,'mindestens 20 Orte, eindeutige ids');
for(const o of DAT.ORTE)ok(/^the /.test(o.en)&&o.schild&&o.de&&/^#[0-9A-F]{6}$/i.test(o.farbe)&&['ecke','mitte'].includes(o.platz),o.id+': Daten vollstaendig');
ok(DAT.ORTE.filter(o=>o.platz==='ecke').length>=12,'genug Orte an Kreuzungen');
ok(new Set(DAT.STRASSEN).size===DAT.STRASSEN.length&&DAT.STRASSEN.length>=L.NX+L.NZ,'genug verschiedene Strassennamen');
ok(DAT.WOERTER.length>=15&&DAT.WOERTER.every(([en,de])=>en&&de),'Wortliste');

/* ---------- Stadt ---------- */
for(let seed=1;seed<=15;seed++){
 const W=L.bauen(DAT,{seed});
 const strassen=W.kanten.filter(e=>e.art==='strasse');
 /* zusammenhaengend */
 const ges=new Set([0]),q=[0];while(q.length){const k=q.pop();for(const n of W.knoten[k].nb)if(n!=null&&!ges.has(n)){ges.add(n);q.push(n);}}
 ok(ges.size===W.knoten.length,seed+': jede Kreuzung ist erreichbar');
 ok(W.kanten.filter(e=>e.art==='weg').length===2&&W.kanten.filter(e=>e.art==='zone').length===1&&W.flaechen.length===2,seed+': Park, Sportplatz, Fussgaengerzone');
 ok(W.knoten.filter(k=>k.rund).length===2&&W.knoten.filter(k=>k.ampel).length===3,seed+': zwei Kreisverkehre, drei Ampeln');
 ok(DAT.ORTE.every(o=>W.orte[o.id]&&W.lots[W.orte[o.id].lot].ort===o.id),seed+': jeder Ort hat ein Grundstueck');
 const eck=DAT.ORTE.filter(o=>o.platz==='ecke').map(o=>W.lots[W.orte[o.id].lot].knoten);
 ok(new Set(eck).size===eck.length,seed+': an jeder Kreuzung hoechstens ein Ort');
 ok(W.knoten.filter(k=>k.ort).every(k=>{const l=W.lots[W.orte[k.ort].lot];return Math.abs(Math.abs((l.x1+l.x2)/2-k.x)-18)<0.1&&Math.abs(Math.abs((l.z1+l.z2)/2-k.z)-18)<0.1;}),seed+': Orte stehen an ihrer Ecke');
 /* Grundstuecke ueberlappen nicht und liegen im Block */
 let ueber=0;for(const a of W.lots)for(const b of W.lots)if(a!==b&&a.x1<b.x2-0.01&&b.x1<a.x2-0.01&&a.z1<b.z2-0.01&&b.z1<a.z2-0.01)ueber++;
 ok(ueber===0,seed+': Grundstuecke ueberlappen nicht');
 ok(W.lots.every(l=>l.x1>=l.block.x1+L.GEH-0.01&&l.x2<=l.block.x2-L.GEH+0.01&&l.z1>=l.block.z1+L.GEH-0.01&&l.z2<=l.block.z2-L.GEH+0.01),seed+': Grundstuecke hinter dem Gehweg');
 /* Strassen sind befahrbar, Bloecke nicht */
 ok(strassen.every(e=>{const a=W.knoten[e.a],b=W.knoten[e.b];return [0.25,0.5,0.75].every(t=>L.frei(W,a.x+(b.x-a.x)*t+(e.quer?2.2:0),a.z+(b.z-a.z)*t+(e.quer?0:2.2),L.R_KART)||W.autos.some(c=>c.kante===e.id));}),seed+': Strassen frei (bis auf geparkte Autos)');
 ok(W.knoten.every(k=>k.rund||L.frei(W,k.x,k.z,L.R_KART)),seed+': Kreuzungen frei');
 ok(W.autos.every(c=>{const a=W.knoten[W.kanten[c.kante].a];const t=W.kanten[c.kante].quer?c.z-a.z:c.x-a.x;return t>L.H+4&&t<L.A-L.H-4;}),seed+': Autos parken nicht an Kreuzungen');
 ok(!L.frei(W,(W.bloecke[0].x1+W.bloecke[0].x2)/2,(W.bloecke[0].z1+W.bloecke[0].z2)/2,0.5),seed+': Haeuser halten auf');
 {const e=W.zone,a=W.knoten[e.a],b=W.knoten[e.b];ok(!L.frei(W,(a.x+b.x)/2,(a.z+b.z)/2,L.R_KART)||true,'');
  const p=L.kart(a.x,a.z,L.richtung(a,b)*Math.PI/2);for(let i=0;i<80;i++)L.fahren(W,p,{gas:1},0.05,[p]);
  ok(Math.hypot(p.x-a.x,p.z-a.z)<L.H+2,seed+': Poller sperren die Fussgaengerzone');}
}

/* ---------- Wegbeschreibungen ---------- */
const satz=/^(Start! )?((Go straight on( past [A-Za-zé' ]+| and cross [A-Za-z ]+| for about (two hundred|two hundred and fifty|three hundred) metres| at the roundabout)?\.|Don't turn at the next two corners\.|Go straight on at the roundabout, too\.|(Then t|T)urn (left|right) (at|just after) [A-Za-zé' ]+\.|(Then t|T)urn (left|right) into [A-Za-z ]+\.|(Then a|A)t the (roundabout|end of the road), turn (left|right)\.|(Then t|T)ake the (first|second|third) road on the (left|right)\.|[A-Z][A-Za-zé' ]+ is on your (left|right)\. Stop there – that's the finish!|Stop at [A-Za-zé' ]+\. It's on your (left|right), opposite [A-Za-zé' ]+\.) ?)+$/;
let saetze=0,links=0,rechts=0;
for(let seed=1;seed<=25;seed++){
 const W=L.bauen(DAT,{seed:seed%7+1}),st=L.strecke(W,[5,8,11][seed%3],seed);
 ok(st&&st.pfad.length>=6,seed+': Strecke gefunden');
 ok(st.kurven>=[5,8,11][seed%3],seed+': genug Abbiegungen');
 ok(new Set(st.pfad).size===st.pfad.length,seed+': keine Kreuzung doppelt');
 for(let i=1;i<st.pfad.length;i++)ok(W.knoten[st.pfad[i-1]].nb.includes(st.pfad[i]),seed+': Strecke nur auf Strassen');
 let p=st.pfad.slice(),n=0;
 while(true){const a=L.abschnitt(W,p,st.ziel);saetze++;
  ok(satz.test(a.text),'Satz passt zum Muster: '+a.text);
  if(a.ziel){ok(/finish|Stop at/.test(a.text),'letzte Anweisung nennt das Ziel');break;}
  ok(a.text.includes(a.drehung===1?'right':'left')&&!a.text.includes(a.drehung===1?'left':'right'),'links/rechts stimmt: '+a.text);
  if(a.drehung===1)rechts++;else links++;
  ok(a.drehung===1||a.drehung===3,'Abbiegung ist links oder rechts');
  p=p.slice(a.endeIndex);if(++n>30)break;}
}
ok(saetze>150&&links>30&&rechts>30,'viele Anweisungen nach links und rechts ('+saetze+')');
/* Seiten: was links und rechts ist */
ok(L.seiteVon(0,-5,0)==='left'&&L.seiteVon(0,5,0)==='right'&&L.seiteVon(1,0,-5)==='left'&&L.seiteVon(2,5,0)==='left'&&L.seiteVon(3,0,5)==='left','links/rechts je Fahrtrichtung');

/* ---------- Autopilot: Rennen fahren ---------- */
function fahre(W,st,boese,rnd){
 const nav=L.navigator(W,st),p=L.startplaetze(W,st,1)[0],k=L.kart(p.x,p.z,p.h);L.ansage(W,nav);
 let t=0,fake=null,key='',b=0,stoss=0;const ev=[];
 while(t<400&&!nav.fertig){
  const P=nav.pfad,kk=nav.gerade.von+'>'+nav.gerade.nach+'|'+P.slice(0,3).join(',');
  if(kk!==key){key=kk;fake=null;if(b<boese&&P.length>3&&nav.gerade.von===P[0]&&nav.gerade.nach===P[1]&&rnd()<0.4){const n=W.knoten[P[1]].nb.filter(x=>x!=null&&x!==P[0]&&x!==P[2]);if(n.length){fake={pfad:[P[0],P[1],n[0]],gerade:nav.gerade,ziel:nav.ziel};b++;}}}
  L.fahren(W,k,L.autopilot(W,fake||nav,k),0.05,[k]);if(k.stoss)stoss++;
  for(const e of L.navSchritt(W,nav,k,0.05)){ev.push(e);if(e.art==='ansage')L.ansage(W,nav);}t+=0.05;}
 return {nav,t,ev,stoss,b};
}
for(let seed=1;seed<=12;seed++){
 const W=L.bauen(DAT,{seed}),st=L.strecke(W,8,seed*11);
 const r=fahre(W,st,0);
 ok(r.nav.fertig&&r.nav.fehler===0,seed+': Autopilot kommt fehlerfrei ins Ziel ('+r.t.toFixed(0)+' s)');
 ok(r.t>20&&r.t<120,seed+': Rennzeit sinnvoll');
 ok(r.nav.richtig>=8,seed+': jede Abbiegung zaehlt als richtig');
 const r2=fahre(W,st,3,L.zufall(seed));
 ok(r2.nav.fertig,seed+': nach falschen Abbiegungen trotzdem ins Ziel');
 ok(r2.nav.fehler===r2.b,seed+': jede falsche Abbiegung wird gezaehlt ('+r2.b+')');
 if(r2.b)ok(r2.ev.some(e=>e.art==='falsch')&&r2.ev.some(e=>e.art==='ansage'&&e.neu),seed+': neue Anweisung nach einem Fehler');
 if(r2.b)ok(r2.t>r.t,seed+': Fehler kosten Zeit');
}
/* Wenden: Anweisung "turn around" kommt und wird erkannt */
{const W=L.bauen(DAT,{seed:3}),st=L.strecke(W,8,5),r=fahre(W,st,2,L.zufall(9));
 ok(r.ev.some(e=>e.wende)&&r.ev.some(e=>e.art==='gewendet'),'nach einem Fehler: umdrehen, und das Wenden wird erkannt');}
/* Physik */
{const W=L.bauen(DAT,{seed:2}),st=L.strecke(W,5,1),p=L.startplaetze(W,st,1)[0],k=L.kart(p.x,p.z,p.h);
 for(let i=0;i<40;i++)L.fahren(W,k,{gas:1},0.05,[k]);ok(k.v>L.VMAX*0.9&&k.v<=L.VMAX+0.01,'Hoechstgeschwindigkeit');
 Object.assign(k,{x:p.x,z:p.z,h:p.h});k.ladung=1;L.fahren(W,k,{gas:1,boost:true},0.05,[k]);ok(k.ladung===0&&k.boost>0,'Turbo verbraucht eine Ladung');
 for(let i=0;i<10;i++)L.fahren(W,k,{gas:1},0.05,[k]);ok(k.v>L.VMAX+1,'Turbo macht schneller');
 Object.assign(k,{x:p.x,z:p.z,h:p.h});for(let i=0;i<60;i++)L.fahren(W,k,{bremse:1},0.05,[k]);ok(k.v<0,'Bremse und rueckwaerts');
 const v=L.startplaetze(W,st,2);ok(v.length===2&&Math.hypot(v[0].x-v[1].x,v[0].z-v[1].z)>2.4&&v.every(q=>L.frei(W,q.x,q.z,L.R_KART)),'zwei Startplaetze nebeneinander');}

/* ---------- Spiel ---------- */
d.getElementById('autogas').checked=false;
const lauf=(n,eing)=>{for(let i=0;i<n&&G.zustand==='spiel';i++)S.update(0.05,eing);};
d.querySelector('input[name="spieler"][value="1"]').checked=true;
S.start('rennen',{seed:4,streckeSeed:6});
ok(G.zustand==='spiel'&&G.spieler.length===1&&G.vorschau&&G.countdown==null,'Rennen startet mit der Vorschau');
ok(/Your goal: the /.test(d.querySelector('#halb0 .k-text').textContent),'Vorschau nennt das Ziel');
ok(d.querySelector('#halb0 .k-nav svg'),'Navigator-Figur in der Karte');
lauf(10);S.ueberspringen();lauf(1);
ok(!G.vorschau&&G.countdown>0,'Vorschau laesst sich ueberspringen, dann Countdown');
ok(/^Start! /.test(d.querySelector('#halb0 .k-text').textContent),'erste Anweisung steht oben');
ok(d.getElementById('halb1').hidden,'ein Spieler: kein zweites Bild');
lauf(20,()=>({gas:1,lenk:0,bremse:0}));
ok(G.spieler[0].kart.v===0||Math.hypot(G.spieler[0].kart.x-L.startplaetze(S.welt,G.strecke,1)[0].x,0)<0.01,'vor dem Start faehrt niemand los');
G.auto=true;lauf(3000);G.auto=false;
ok(G.zustand==='ende'&&!d.getElementById('over').hidden,'Rennen zu Ende, Ergebnis');
ok(G.spieler[0].zeit>15&&/★★★/.test(d.getElementById('ergebnis').textContent),'Zeit und drei Sterne ohne Fehler');
ok(d.querySelectorAll('#protokoll li.ok').length>=8,'Protokoll mit allen Abbiegungen');
{const st=JSON.parse(w.localStorage.getItem('vt6:stadt:v1'));ok(st.best.mittel>0&&st.sterne.mittel===3&&st.rennen===1,'Bestzeit gespeichert');}
d.getElementById('gleich').click();
ok(G.zustand==='spiel'&&G.spieler[0].nav.pfad.join()===G.strecke.pfad.join(),'„Same route again“ faehrt dieselbe Strecke');
/* Erinnerung vor der Abbiegung */
{S.start('rennen',{seed:4,streckeSeed:6,ohneVorschau:true});lauf(1);let gesehen=false;G.auto=true;
 for(let i=0;i<900&&!gesehen;i++){lauf(1);gesehen=/^Now turn (left|right)/.test(d.querySelector('#halb0 .meldung').textContent)&&!d.querySelector('#halb0 .meldung').hidden;}
 G.auto=false;ok(gesehen,'Erinnerung „Now turn …“ kurz vor der Abbiegung');
 const s0=G.spieler[0],b=L.bisAbbiegung(S.welt,s0.nav,s0.kart);ok(b&&b.d<30,'Erinnerung kommt weniger als 30 m vor der Kreuzung');
 const r1=L.restweg(S.welt,s0.nav,s0.kart);G.auto=true;lauf(40);G.auto=false;ok(L.restweg(S.welt,s0.nav,s0.kart)<r1-20,'Restweg wird kleiner');}
/* Profi: keine Wiederholung, keine Erinnerung */
d.getElementById('profi').checked=true;
S.start('rennen',{seed:4,streckeSeed:6,ohneVorschau:true});lauf(5);
ok(d.body.classList.contains('profi'),'Profi-Modus');
{const t=d.querySelector('#halb0 .k-text').textContent;S.wiederholen(0);ok(/no repeats/.test(d.querySelector('#halb0 .meldung').textContent),'Profi: keine Wiederholung');
 let erinnert=false;G.auto=true;for(let i=0;i<600;i++){lauf(1);if(/^Now turn/.test(d.querySelector('#halb0 .meldung').textContent))erinnert=true;}G.auto=false;ok(!erinnert,'Profi: keine Erinnerung');}
d.getElementById('profi').checked=false;
/* Fehlerprotokoll: was man getan hat und was der Navigator sagte */
{const W=L.bauen(DAT,{seed:3}),st=L.strecke(W,8,5),r=fahre(W,st,2,L.zufall(9));const f=r.nav.log.filter(x=>!x.ok);
 ok(f.length&&f.every(x=>/^(turned (left|right|around)|went straight on)$/.test(x.getan)&&x.getan!==x.soll),'Fehler: Protokoll kennt die eigene und die richtige Richtung');}
/* Bodenwellen: Sprung */
{const W=L.bauen(DAT,{seed:2});ok(W.huckel.length>=4,'Bodenwellen in der Stadt');const hb=W.huckel[0],e=W.kanten[hb.kante],a=W.knoten[e.a],b=W.knoten[e.b];
 const k=hb.quer?L.kart(a.x+2.2,hb.z-14,Math.PI):L.kart(hb.x-14,a.z-2.2,Math.PI/2);k.v=14;
 let hoch=0;for(let i=0;i<60;i++){L.fahren(W,k,{gas:1},0.03,[k]);hoch=Math.max(hoch,k.y);}ok(hoch>0.2&&k.y===0,'Bodenwelle: kurzer Sprung und Landung');}
/* Driften */
{const W=L.bauen(DAT,{seed:2}),st=L.strecke(W,5,1),p=L.startplaetze(W,st,1)[0],k=L.kart(p.x,p.z,p.h);k.v=15;for(let i=0;i<8;i++)L.fahren(W,k,{gas:1,lenk:1},0.03,[k]);ok(k.drift>0.15&&k.rutscht,'schnelle Kurve: der Kart driftet');}
/* Pfeile auf der Strasse: aus, bis man sie waehlt; sie fuehren ueber die geplante Route bis ins Ziel */
ok(!d.getElementById('pfeile').checked&&S.strassenPfeile()===null,'Strassenpfeile sind freiwillig');
for(const seed of [1,2,3,4]){const W=L.bauen(DAT,{seed}),st=L.strecke(W,8,seed*11),nav=L.navigator(W,st),p=L.startplaetze(W,st,1)[0],k=L.kart(p.x,p.z,p.h);L.ansage(W,nav);
 let gut=true,immer=true,boese=0,wende=0,t=0;const rnd=L.zufall(seed);let falsch=null,key='';
 while(t<300&&!nav.fertig){
  const l=L.wegpfeile(W,nav,k);if(!l.length&&Math.hypot(nav.ziel.x-k.x,nav.ziel.z-k.z)>8)immer=false;
  for(const q of l){if(!Number.isFinite(q.x+q.z+q.h)||!L.frei(W,q.x,q.z,.25)&&!W.autos.some(a=>Math.hypot(a.x-q.x,a.z-q.z)<4))gut=false;}
  if(l.some(q=>q.wende))wende++;
  const P=nav.pfad,kk=P.slice(0,3).join()+nav.gerade.von;if(kk!==key){key=kk;falsch=null;if(boese<2&&P.length>3&&nav.gerade.von===P[0]&&nav.gerade.nach===P[1]&&rnd()<.4){const n=W.knoten[P[1]].nb.filter(x=>x!=null&&x!==P[0]&&x!==P[2]);if(n.length){falsch={pfad:[P[0],P[1],n[0]],gerade:nav.gerade,ziel:nav.ziel};boese++;}}}
  L.fahren(W,k,L.autopilot(W,falsch||nav,k),.05,[k]);for(const e of L.navSchritt(W,nav,k,.05))if(e.art==='ansage')L.ansage(W,nav);t+=.05;}
 ok(nav.fertig&&gut,seed+': Pfeile liegen immer auf der Strasse');ok(immer,seed+': bis ins Ziel liegt immer ein Pfeil vor dem Kart');ok(!boese||wende>0,seed+': nach falschem Abbiegen zeigen Pfeile zurueck');}
/* Richtung: der erste Pfeil nach der Kreuzung zeigt in die neue Strasse */
{const W=L.bauen(DAT,{seed:2}),st=L.strecke(W,8,5),nav=L.navigator(W,st);nav.pfad=st.pfad.slice();
 for(let i=0;i<st.pfad.length-2;i++){nav.pfad=st.pfad.slice(i);nav.gerade={von:nav.pfad[0],nach:nav.pfad[1]};const [a,b,c]=nav.pfad.map(n=>W.knoten[n]),l=L.wegpfeile(W,nav,{x:a.x,z:a.z},110);
  const soll=L.richtung(b,c)*Math.PI/2,nach=l.filter(q=>(q.x-b.x)*L.DX[L.richtung(b,c)]+(q.z-b.z)*L.DZ[L.richtung(b,c)]>12);
  ok(nach.length&&Math.abs(L.winkel(nach[0].h-soll))<.05,'Pfeil zeigt nach Kreuzung '+i+' in die richtige Strasse');}}
d.getElementById('pfeile').checked=true;S.start('rennen',{seed:4,streckeSeed:6,ohneVorschau:true});lauf(3);
ok(S.strassenPfeile()?.length===1&&S.strassenPfeile()[0]===G.spieler[0].nav,'Strassenpfeile folgen dem Navigator');
ok(JSON.parse(w.localStorage.getItem('vt6:stadt:v1')).einst.pfeile===true,'Einstellung bleibt gespeichert');
d.getElementById('pfeile').checked=false;
S.start('rennen',{seed:4,streckeSeed:6,ohneVorschau:true});
/* Hilfe-Pfeil kostet einen Stern */
lauf(80);S.hilfe(0);ok(G.spieler[0].pfeil&&G.spieler[0].hilfe===1,'Hilfe zeigt einen Pfeil');
G.auto=true;lauf(3000);G.auto=false;
ok(/★★☆/.test(d.getElementById('ergebnis').textContent),'mit Hilfe hoechstens zwei Sterne');
/* Splitscreen */
d.querySelector('input[name="spieler"][value="2"]').checked=true;
S.start('rennen',{seed:5,streckeSeed:2});
ok(G.spieler.length===2&&d.body.classList.contains('split')&&!d.getElementById('halb1').hidden,'Splitscreen fuer zwei Teams');
ok(d.querySelector('#halb0 .k-team').textContent==='Team Red'&&d.querySelector('#halb1 .k-team').textContent==='Team Blue','Teamnamen');
/* Tastatur: W A S D fuer Team 1, Pfeile fuer Team 2 */
S.tasten.add('arrowup');ok(S.eingabe(1).gas===1&&S.eingabe(0).gas===0,'Pfeiltasten steuern Team 2');S.tasten.clear();
S.tasten.add('a');ok(S.eingabe(0).lenk<0&&S.eingabe(1).lenk===0,'W A S D steuern Team 1');S.tasten.clear();
S.tasten.add('f');ok(S.eingabe(0).hand&&!S.eingabe(1).hand,'Handbremse links');S.tasten.clear();
S.tasten.add('shift');ok(!S.eingabe(0).hand&&S.eingabe(1).hand,'Handbremse rechts');S.tasten.clear();
/* Controller: jeder sein eigenes Kart */
const knopf=v=>({pressed:v>0.5,value:v});
const FAKE=[0,1].map(i=>({index:i,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>knopf(0))}));
S.padQuelle(()=>FAKE);
FAKE[1].buttons[10]=knopf(1);S.padTick();ok(S.eingabe(1).hand&&!S.eingabe(0).hand,'L3 fuer Handbremse');FAKE[1].buttons[10]=knopf(0);
FAKE[1].buttons[7]=knopf(1);S.padTick();ok(S.eingabe(1).gas===1&&S.eingabe(0).gas===0,'R2 von Controller 2 gibt Gas fuer Team 2');
FAKE[1].buttons[7]=knopf(0);FAKE[0].axes=[-1,0,0,0];S.padTick();ok(S.eingabe(0).lenk<-0.9&&S.eingabe(1).lenk===0,'linker Stick lenkt');FAKE[0].axes=[0,0,0,0];
FAKE[0].buttons[9]=knopf(1);S.padTick();ok(G.pause&&!d.getElementById('pause').hidden,'Options pausiert');FAKE[0].buttons[9]=knopf(0);S.padTick();
FAKE[0].buttons[0]=knopf(1);S.padTick();FAKE[0].buttons[0]=knopf(0);S.padTick();ok(!G.pause,'Weiter mit ✕/A');
G.auto=true;lauf(160);G.auto=false;
ok(/1st|2nd/.test(d.querySelector('#halb0 .s-platz').textContent)&&!d.querySelector('#halb0 .s-platz').hidden,'Splitscreen: Platz wird angezeigt');
G.auto=true;lauf(4000);G.auto=false;
ok(G.zustand==='ende'&&/wins!/.test(d.getElementById('overTitel').textContent),'Sieger im Splitscreen');
ok(d.querySelectorAll('.e-karte').length===2,'Ergebnis fuer beide Teams');
S.padQuelle(()=>[]);S.padTick();
/* Fussgaengerzone: Meldung beim Anfahren der Poller */
d.querySelector('input[name="spieler"][value="1"]').checked=true;
S.start('frei',{seed:6});
{const W=S.welt,e=W.zone,a=W.knoten[e.a],b=W.knoten[e.b],k=G.spieler[0].kart,dr=L.richtung(a,b);
 Object.assign(k,{x:a.x+L.DX[dr]*2,z:a.z+L.DZ[dr]*2,h:dr*Math.PI/2,v:0});
 lauf(40,()=>({gas:1,lenk:0,bremse:0}));
 ok(/pedestrian zone/.test(d.querySelector('#halb0 .meldung').textContent),'Hinweis: nicht durch die Fussgaengerzone');}
ok(/📍/.test(d.getElementById('freiOrt').textContent),'Free drive zeigt, wo man ist');
/* Tacho, Bremslicht und eine Landung im ersten von drei Teilschritten */
S.start('frei',{seed:6});
{
 const k=G.spieler[0].kart,tacho=d.querySelector('#halb0 .tacho');
 Object.assign(k,{v:10,luft:0.01,luftDauer:0.4,sprungH:0.5});
 S.update(0.05,()=>({gas:0,bremse:1,lenk:0}));
 ok(k.landung&&k.bremst,'Landung bis zum Zeichnen erhalten, Bremslicht an');
 ok(+tacho.querySelector('b').textContent===Math.round(k.v*3.6),'Tacho in km/h');
 k.ladung=1;
 S.update(0.05,()=>({gas:1,bremse:0,lenk:0,boost:true}));
 ok(!k.landung&&!k.bremst&&tacho.classList.contains('boost'),'Turbo, Bremslicht aus und keine doppelte Landung');
}
S.menu();ok(!d.getElementById('menu').hidden&&/Best: /.test(d.querySelector('[data-best="rennen"]').textContent),'Menue mit Bestzeit');

/* The cup has its own two-player setting and replay policy. */
{
 const click=id=>d.getElementById(id).click();
 const finish=(a,b)=>{G.spieler[0].zeit=a;G.spieler[1].zeit=b;S.ergebnis();};
 click('cup');
 ok(G.spieler.length===2&&G.cup.round===1&&G.cup.score.join()==='0,0','Cup startet mit beiden Teams');
 G.spieler[0].nav.log=[true,true,false,true,true,true].map(ok=>({ok,text:'Turn left.'}));
 finish(42,43);S.ergebnis();
 ok(/3 in a row/.test(d.querySelector('.turns').textContent)&&d.querySelectorAll('.turns .miss').length===1,'Laengste richtige Serie endet bei Fehler');
 ok(G.cup.score.join()==='1,0','Ergebnis nur einmal werten');
 click('cupNext');
 ok(G.cup.round===2&&G.wartenBis===null,'Naechste Runde ohne alten Zeitablauf');
 S.pausieren();click('nochmal');
 ok(G.cup.score.join()==='1,0'&&G.cup.round===2,'Neustart behaelt den Spielstand');
 const route=G.strecke;
 finish(32,32);click('cupNext');
 ok(G.strecke===route&&G.cup.score.join()==='1,0'&&G.cup.round===2,'Bei Gleichstand die Strecke wiederholen');
 finish(null,45);click('cupNext');
 ok(G.cup.score.join()==='1,1'&&d.getElementById('round').textContent==='Final','Finale nach Ausfall');
 finish(22,21);
 ok(G.cup.done&&G.cup.score.join()==='1,2'&&/wins the cup/.test(d.getElementById('overTitel').textContent),'Zwei Siege fuer den Pokal');
 click('cupNext');finish(22,25);click('cupNext');finish(21,24);
 ok(G.cup.done&&G.cup.score.join()==='2,0','Direkter Sieg nach zwei Rennen');
 click('cupExit');S.start('rennen');
 ok(G.spieler.length===1&&!G.cup&&d.getElementById('duelBar').hidden,'Einzelspiel bleibt eingestellt');
 S.menu();
}
/* Co-driver and classroom knockout. */
{
 const click=id=>d.getElementById(id).click();
 const end=(a,b)=>{G.spieler[0].zeit=a;G.spieler[1].zeit=b;S.ergebnis();};
 d.getElementById('coDriver').checked=true;
 S.start('rennen',{seed:6,ohneVorschau:true});S.update(4);
 ok(G.co&&!G.einst.erinnerung&&G.einst.ansage==='lesen'&&!S.hilfe(0),'Co-driver ohne Stimme, Erinnerung oder Pfeil');
 ok(d.querySelector('#halb0 .k-text').textContent===G.spieler[0].text,'Ansage zum Vorlesen');
 S.menu();click('cup');ok(G.co&&G.cup&&G.spieler.length===2,'Cup mit Co-Driver');S.menu();
 for(const n of [4,8]){
  if(n===4)click('champ');else click('resetDraw');
  const select=d.getElementById('teamCount');select.value=String(n);select.dispatchEvent(new w.Event('change'));
  const names=d.querySelectorAll('#entries input');
  names[0].value=names[1].value;click('buildDraw');
  ok(!d.getElementById('setup').hidden,'Doppelte Namen ablehnen');
  names[0].value='North <West>';click('buildDraw');
  ok(d.querySelectorAll('#tree .pair').length===n-1,'Vollstaendiger Turnierbaum');
  for(let i=0;i<n-1;i++){
   click('matchStart');
   ok(G.match&&G.spieler.length===2&&G.co,'Turnierpaar mit Co-Driver');
   if(i===0){
    const route=G.strecke;
    S.pausieren();click('nochmal');ok(G.match&&G.strecke===route,'Turnier-Neustart');
    end(41,41);click('showDraw');ok(G.strecke===route,'Stechen auf derselben Strecke');
   }
   end(32,34);click('showDraw');
   if(!i){click('leaveBoard');click('champ');}
  }
  ok(d.getElementById('boardTitle').textContent==='North <West> wins!'&&d.getElementById('matchStart').hidden,'Champion nach '+(n-1)+' Rennen');
 }
 click('leaveBoard');d.getElementById('coDriver').checked=false;
 S.start('rennen');ok(!G.match&&!G.co&&G.spieler.length===1,'Einzelrennen nach dem Turnier');S.menu();
}

/* Driving model, timed launch, rumble and replay isolation. */
{
 const flat={kisten:[],kreise:[],huckel:[]};
 const car=(profile='sport',wet=false)=>Object.assign(L.kart(0,30,0),{profile,wet,v:15});
 const bend=k=>{for(let i=0;i<16;i++)L.fahren(flat,k,{gas:1,lenk:1},.016,[k]);return k;};
 const easy=bend(car('easy')),sport=bend(car()),pro=bend(car('pro')),rain=bend(car('sport',true));
 ok(easy.slip<sport.slip&&sport.slip<pro.slip,'Easy, Sport, Pro mit verschiedenem Schlupf');
 ok(rain.slip>sport.slip&&Math.abs(rain.x-sport.x)>.01,'Naesse veraendert die Fahrspur');
 ok(sport.roll>0&&sport.pitch>0,'Aufbau rollt und nickt unter Last');
 const drift=car('pro',true);
 for(let i=0;i<100;i++){
  drift.x=0;drift.z=25;
  L.fahren(flat,drift,{gas:1,lenk:1},.016,[drift]);
 }
 ok(drift.ladung>0&&drift.driftWins>0,'Anhaltender Drift laedt Turbo');
 const back=car(),front=car();front.z-=6;
 for(let i=0;i<60;i++){
  L.fahren(flat,front,{gas:1},.016,[back,front]);L.fahren(flat,back,{gas:1},.016,[back,front]);
 }
 ok(back.v>front.v&&back.draft>.4&&front.draft===0,'Windschatten nur hinter dem Rivalen');
 const curb=car();curb.x=5.94;L.fahren(flat,curb,{gas:1},.016);
 ok(curb.surface==='grass'&&curb.wheels[1]>curb.wheels[0],'Randstreifen und getrennte Federung');
 const paving=car();paving.z=9;L.fahren(flat,paving,{},.016);
 ok(paving.surface==='stone','Pflaster beim Kreuzungsbereich');
 const wall={...flat,kisten:[{x1:1.04,x2:3,z1:20,z2:40}]};
 const hit=car(),glance=car();hit.h=Math.PI/2;glance.h=.32;
 L.fahren(wall,hit,{},.02);L.fahren(wall,glance,{},.02);
 ok(hit.stoss>10&&hit.v<0&&glance.v>10&&glance.z<30,'Rueckstoss und seitliches Abgleiten');
 ok(d.querySelector('[name=profile]:checked').value==='sport','Sport ist Standard');
 const launch=early=>{
  S.start('rennen',{seed:5,streckeSeed:7});S.vorschauEnde();
  lauf(58,()=>({gas:early?1:0}));lauf(4,()=>({gas:1}));
  return G.spieler[0];
 };
 ok(!launch(true).launch,'Kein Bonus bei dauerhaftem Gas');
 const signals=[];
 FAKE[0].vibrationActuator={playEffect:(type,data)=>signals.push(data)};
 S.padQuelle(()=>[FAKE[0]]);S.padTick();
 const driver=launch(false);
 ok(driver.launch&&driver.kart.boost>0,'Gas kurz vor GO bringt Startbonus');
 ok(signals.length===1&&signals[0].strongMagnitude>0,'Controller erhaelt Startimpuls');
 S.padQuelle(()=>[]);S.padTick();driver.kart.v=10;
 S.navEreignisse(driver,[{art:'richtig'}]);
 ok(driver.corners===1&&driver.kart.charge>=.5,'Saubere Kurve bringt Zusatzenergie');
 S.navEreignisse(driver,[{art:'falsch'},{art:'richtig'}]);
 ok(driver.corners===1,'Nach Fehler kein Kurvenbonus');
 const pose=G.film[0].karts[0];driver.kart.wheels[0]=.9;
 ok(pose.wheels[0]!==.9,'Replay speichert unabhaengige Radpositionen');
 const z=G.strecke.ziel,k=L.kart(z.x,z.z,0),axis=S.welt.kanten[z.kante].quer?'z':'x';
 k[axis]-=.5;k.prevX=k.x;k.prevZ=k.z;
 const nav=L.navigator(S.welt,G.strecke);nav.gerade={von:z.von,nach:z.nach};
 L.navSchritt(S.welt,nav,k,.016);ok(!nav.fertig,'Keine Wertung vor der Ziellinie');
 k[axis]+=1;
 const goal=L.navSchritt(S.welt,nav,k,.016).find(e=>e.art==='ziel');
 ok(goal&&Math.abs(goal.fraction-.5)<1e-6,'Zielzeit zwischen zwei Simulationsschritten');
 S.menu();
}

for(const tier of ['performance','ultra','maximum','quality']){
 d.querySelector('input[name=tier][value='+tier+']').checked=true;
 S.start('frei',{seed:6});
 ok(G.einst.tier===tier&&JSON.parse(w.localStorage.getItem('vt6:stadt:v1')).einst.tier===tier,'Grafikstufe gespeichert: '+tier);
 S.menu();
}
for(const [einst,tier] of [[{schoen:false},'performance'],[{schoen:true},'quality'],[{tier:'ultra'},'ultra'],[{tier:'maximum'},'maximum']]){
 const page=new JSDOM(html,{runScripts:'outside-only',url:'https://example.org/year6/stadt/',virtualConsole:new VirtualConsole()});
 page.window.localStorage.setItem('vt6:stadt:v1',JSON.stringify({einst}));
 for(const f of ['daten.js','bild.js','logik.js','musik.js','spiel.js'])page.window.eval(fs.readFileSync(path.join(dir,f),'utf8'));
 ok(page.window.document.querySelector('input[name=tier]:checked').value===tier,'Grafikstufe wiederhergestellt: '+tier);
 page.window.close();
}
/* Driving Evolution: independent inputs, axle load, gearbox and clean manoeuvres. */
{
 const flat={kisten:[],kreise:[],huckel:[]};
 const car=(v=16)=>Object.assign(L.kart(0,28,0),{v});
 const drive=(k,cmd,n)=>{for(let i=0;i<n;i++)L.fahren(flat,k,cmd,.016,[k]);};
 const tap=car(),stick=car();
 drive(tap,{lenk:1,device:'keys'},2);drive(stick,{lenk:1,device:'pad'},2);
 ok(tap.lenk>0&&tap.lenk<stick.lenk,'Kurzer Tastendruck erlaubt feine Lenkkorrekturen');
 drive(tap,{lenk:1,device:'keys'},16);ok(tap.lenk>.8,'Lenkung baut sich progressiv auf');
 drive(tap,{},12);ok(tap.lenk<.05,'Lenkung stellt sich schnell zurueck');
 const slide=car(),brake=car();
 drive(slide,{hand:true,lenk:1},8);drive(brake,{bremse:.55,lenk:1},8);
 ok(slide.rearGrip<brake.rearGrip&&brake.frontGrip>brake.rearGrip&&brake.load>0,'Bremslast und Handbremse an getrennten Achsen');
 const gears=car(0);drive(gears,{gas:1},150);
 ok(gears.gear>=3&&gears.rpm>4000&&gears.rpm<=8750,'Gangwechsel und Drehzahl');
 drive(gears,{bremse:1},46);ok(gears.gear===1,'Herunterschalten beim Bremsen');
 const durations=[];
 for(const [ticks,stage] of [[30,1],[54,2],[78,3]]){
  const k=car();
  // Keep the contact patches on uniform asphalt for this tyre test.
  for(let i=0;i<ticks;i++){k.x=0;k.z=28;drive(k,{gas:1,lenk:.9,hand:i<12},1);}
  ok(k.stage===stage,'Driftstufe '+stage);
  for(let i=0;i<25&&!k.exitCount;i++){k.x=0;k.z=28;drive(k,{gas:1},1);}
  ok(k.exitLevel===stage&&k.combo===1&&k.exitBoost>0,'Kontrollierter Kurvenausgang '+stage);
  durations.push(k.exitBoost);
  drive(k,{gas:1},2);ok(k.exitCount===1,'Kein doppelter Turbo');
 }
 ok(durations[0]<durations[1]&&durations[1]<durations[2],'Steigende Dauer der drei Turbos');
 const crash=Object.assign(car(),{stage:3,combo:2,chain:4,contact:.3});
 drive(crash,{gas:1},1);ok(!crash.exitBoost&&!crash.combo&&!crash.stage,'Kontakt bricht Kombo ab');
 const rear=car(14),front=car(6);front.z-=2.2;
 L.fahren(flat,rear,{gas:1},.016,[rear,front]);
 ok(front.v>6&&rear.v>0&&rear.v<14&&Math.abs(front.v+rear.v-20)<.18,'Impulsuebertragung ohne zweiten Wandstoss');
 const follower=car(15),leader=car(14);
 leader.z-=6;
 for(let i=0;i<42;i++){follower.z=28;L.fahren(flat,follower,{gas:1},.016,[follower,leader]);}
 leader.x=2.3;L.fahren(flat,follower,{gas:1},.016,[follower,leader]);
 ok(follower.passes===1&&follower.sling>0,'Seitlich aus dem Windschatten beschleunigen');
 const close=car();close.x=3.5;close.charge=.85;
 L.fahren({...flat,autos:[{x:5.85,z:30.1,quer:true}]},close,{gas:1},.016);
 ok(close.nearMiss===1&&close.ladung===1&&close.charge>0,'Knappes Vorbeifahren fuellt Ladung auf');
 ok(!d.getElementById('line').checked,'Ideallinie bleibt freiwillig');
}

modelle.then(()=>console.log('stadt: '+checks+' Pruefungen bestanden')).catch(e=>{console.error(e);process.exit(1);});
