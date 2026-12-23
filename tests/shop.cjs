/* Shopping Trip (Year 6): Waren und Abteilungen vollstaendig, jeder Regalplatz
   ist vom Eingang aus erreichbar, Waende und Regale halten auf, der Blickstrahl
   trifft die richtige Ware, Listen, Budget, Kasse, Wechselgeld, Kassenbon und
   Team-Duell funktionieren. Gespielt wird ohne 3D. */
const {JSDOM,VirtualConsole}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),dir=path.join(root,'year6/shop');let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://example.org/year6/shop/',virtualConsole:new VirtualConsole()});
for(const f of ['daten.js','bild.js','logik.js','spiel.js'])dom.window.eval(fs.readFileSync(path.join(dir,f),'utf8'));
const w=dom.window,d=w.document,L=w.ShopLogik,S=w.ShopSpiel,welt=S.welt,DAT=w.SHOP_DATEN,G=S.G;
d.getElementById('mischen').checked=false;   // feste Anordnung fuer die Tests; Shuffle day wird unten eigens geprueft
const fassung=JSON.parse(fs.readFileSync(path.join(root,'fassung.json'),'utf8')).fassung;

/* Seite */
/* Versionsnummer der Spieldateien: Der Offline-Speicher (sw.js) liefert Dateien
   mit bekannter Nummer aus dem Lager. Aendert sich eine Datei, muss die Nummer
   in index.html steigen - sonst spielen Geraete mit dem alten Stand weiter.
   year6/shop/stand.json haelt Nummer und Pruefsumme fest. */
const marken=[...html.matchAll(/(?:href|src)="((?:style\.css|[a-z]+\.js))\?v=([^"]+)"/g)];
ok(marken.length===7&&new Set(marken.map(m=>m[2])).size===1&&/^\d{8}-[a-z]+$/.test(marken[0][2]),'alle Spieldateien mit derselben Versionsnummer');
const marke=marken[0][2],stand=JSON.parse(fs.readFileSync(path.join(dir,'stand.json'),'utf8'));
const summe=require('node:crypto').createHash('sha256');for(const m of marken)summe.update(fs.readFileSync(path.join(dir,m[1])));
const pruef=summe.digest('hex').slice(0,16);
ok(stand.marke===marke,'stand.json passt zur Versionsnummer in index.html ('+marke+')');
ok(stand.pruefsumme===pruef,'Spieldateien geaendert: Versionsnummer in year6/shop/index.html erhoehen und year6/shop/stand.json auf {"marke":"<neu>","pruefsumme":"'+pruef+'"} setzen');
ok(fs.readFileSync(path.join(root,'year6/games/index.html'),'utf8').includes('assets/games/shop.webp'),'Titelbild auf der Spieleseite');
ok(/data-eigenes-design/.test(html)&&d.querySelector('header a').getAttribute('href')==='../games/','eigenes Design, Weg zur Spieleseite');
ok(/from '\.\.\/schule\/vendor\/three\.module\.min\.js'/.test(fs.readFileSync(path.join(dir,'render.js'),'utf8')),'three.js aus dem Schul-Spiel');
/* Das Spiel ist englisch */
ok(!d.querySelector('.lehrkraft')&&!/Lehrkr/.test(html),'keine Hinweise fuer Lehrkraefte');
{const kopie=d.body.cloneNode(true);kopie.querySelectorAll('script').forEach(e=>e.remove());
 const t=kopie.textContent+' '+[...kopie.querySelectorAll('[aria-label],[placeholder]')].map(e=>(e.getAttribute('aria-label')||'')+' '+(e.getAttribute('placeholder')||'')).join(' ');
 ok(!/[äöüÄÖÜß]|\b(und|oder|der|die|das|nicht|Spiel|Ware|Korb|Kasse)\b/.test(t),'Menue und Spielflaeche ohne deutsche Texte');}
ok(['liste','hoeren','budget','rezept','wo','detektiv','duell','frei'].every(m=>d.querySelector('[data-modus="'+m+'"]')),'acht Spielarten im Menue');

/* Daten */
const ids=new Set(DAT.WAREN.map(x=>x.id));
ok(ids.size===DAT.WAREN.length&&DAT.WAREN.length>=60,'mindestens 60 Waren, eindeutige ids');
for(const x of DAT.WAREN){
 ok(/^(a|an) /.test(x.en)&&x.pl&&x.de&&x.schild&&x.emo,x.id+': Texte vollstaendig');
 ok(Number.isInteger(x.p)&&x.p>0&&x.p<1000,x.id+': Preis in Pence');
 ok(DAT.ORTE[x.ort],x.id+': Abteilung bekannt');
}
ok(Object.keys(DAT.ORTE).every(o=>DAT.WAREN.some(x=>x.ort===o)),'jede Abteilung hat Waren');
ok(L.menge(welt.byId.apple,3)==='three apples'&&L.menge(welt.byId.water,2)==='two bottles of water'&&L.menge(welt.byId.bread,1)==='a loaf of bread','Mengenangaben');
ok(L.preis(65)==='65p'&&L.preis(275)==='£2.75'&&L.betrag(5)==='£0.05','Preise schreiben');

/* Grundriss */
ok(welt.plaetze.length===DAT.WAREN.length,'jede Ware hat genau einen Regalplatz');
const erreichbar=L.erreichbar(welt);
for(const p of welt.plaetze){
 ok(p.vorne.some(v=>erreichbar(v.x,v.z)),p.id+': vom Eingang aus erreichbar');
 const v=p.vorne[0],t=L.treffer(welt,[v.x,L.AUGE,v.z],(()=>{const dx=(p.x1+p.x2)/2-v.x,dy=1.0-L.AUGE,dz=(p.z1+p.z2)/2-v.z,l=Math.hypot(dx,dy,dz);return [dx/l,dy/l,dz/l];})(),5);
 ok(t&&t.platz.id===p.id,p.id+': Blick aufs Regal trifft die Ware');
}
for(const k of welt.KASSEN)ok(erreichbar(k.x1-0.8,(k.z1+k.z2)/2),'Kasse '+k.nr+' erreichbar');
const z=welt.KASSEN_ZONE;ok(erreichbar((z.x1+z.x2)/2,(z.z1+z.z2)/2),'Bereich vor Kasse 1 erreichbar');
/* Bewegung */
const p1={x:12,z:9};for(let i=0;i<60;i++)L.bewegen(welt,p1,-0.1,0);
ok(p1.x>=welt.GONDEL[0]+welt.GT+welt.R-1e-9,'Regal haelt auf');
const p2={x:5,z:22.3};for(let i=0;i<60;i++)L.bewegen(welt,p2,0,0.1);
ok(p2.z<23.6,'nicht durch die Tuer hinaus');
const p3={x:12,z:9};for(let i=0;i<30;i++)L.bewegen(welt,p3,-0.1,-0.1);
ok(p3.z<8&&p3.x>10,'am Regal entlang gleiten');
/* Strahl durch die Bildmitte = Blickrichtung */
const s=L.strahl({x:3,z:4,yaw:0.7,pitch:-0.2},0,0,70,1.5),r=L.richtung(0.7,-0.2);
ok(s.d.every((v,i)=>Math.abs(v-r[i])<1e-9),'Bildmitte = Blickrichtung');

/* Listen */
const rnd=L.zufall(42);
for(let k=0;k<30;k++){const li=L.liste(welt,{n:7,mengen:true},rnd);
 ok(li.length===7&&new Set(li.map(e=>e.id)).size===7,'Liste: sieben verschiedene Waren');
 ok(new Set(li.map(e=>welt.byId[e.id].ort)).size>=5,'Liste: mindestens fuenf Abteilungen');
 ok(li.every(e=>e.n===1||welt.byId[e.id].menge),'Zahlen nur bei zaehlbaren Waren');}
/* Budget */
for(const a of DAT.BUDGET){
 const alle=a.gruppen.flatMap(g=>g.aus);ok(new Set(alle).size===alle.length&&alle.every(id=>ids.has(id)),a.id+': Gruppen getrennt, Waren bekannt');
 ok(L.minimum(welt,a)<=a.budget*0.8,a.id+': mit dem Budget gut zu schaffen');
 const korb={};for(const g of a.gruppen){const b=g.aus.map(id=>welt.byId[id]).sort((x,y)=>x.p-y.p)[0];korb[b.id]=(korb[b.id]||0)+(g.n||1);}
 const st=L.budgetStand(welt,a,korb);ok(st.fertig&&st.imBudget&&st.summe===st.min,a.id+': billigste Wahl erfuellt alles');
 ok(L.vergleiche(welt,st).every(v=>v.gut),a.id+': billigste Wahl wird gelobt');
}
const pic=DAT.BUDGET.find(b=>b.id==='picnic'),teuer=L.budgetStand(welt,pic,{orangejuice:1,strawberries:1,bread:1,honey:1,popcorn:1});
ok(L.vergleiche(welt,teuer).some(v=>v.text==='A bottle of water (65p) is cheaper than a carton of orange juice (£1.40).'),'Vergleichssatz mit cheaper than');
ok(!L.budgetStand(welt,pic,{orangejuice:4,cake:1}).imBudget,'Budget ueberschritten erkannt');
/* Wechselgeld */
for(const c of [0,5,95,410,1390]){const o=L.wechselOptionen(c,rnd);ok(o.length===3&&o.includes(c)&&new Set(o).size===3&&o.every(v=>v>=0),'Wechselgeld-Auswahl fuer '+c);}
ok(DAT.GELD.reduce((a,b)=>a+b,0)>=DAT.BUDGET.reduce((a,b)=>Math.max(a,b.budget),0),'Geldbeutel reicht fuer jedes Budget');
/* Kassensaetze: genau eine richtige Antwort */
for(const [art,liste] of Object.entries(DAT.KASSE))for(const v of liste)ok(v.ant.length===3&&new Set(v.ant).size===3&&v.warum,'Kasse '+art+': drei verschiedene Antworten mit Erklaerung');
const schritte=L.kassenSchritte(welt,735,rnd);
ok(schritte.map(x=>x.art).join()==='gruss,tuete,frage,zahlen,geld,wechsel,bon,tschuess','Ablauf an der Kasse');
ok(schritte[3].sagt==='That\'s £7.35, please.','Summe wird genannt');

/* ---------- Spielablauf ohne 3D ---------- */
d.querySelector('[data-modus="liste"]').click();
ok(!d.getElementById('stage').hidden&&G.liste.length===5,'Shopping list startet mit fuenf Sachen');
ok(d.querySelectorAll('#zListe li').length===5,'Zettel zeigt fuenf Zeilen');
const e0=G.liste[0];
ok(S.oeffneWare(e0.id)&&!d.getElementById('ware').hidden,'Ware ansehen');
d.getElementById('wNehmen').click();
ok(G.korb[e0.id]===1&&d.querySelector('#zListe li.ok'),'in den Korb, Zeile abgehakt');
const fremd=DAT.WAREN.find(x=>!G.liste.some(e=>e.id===x.id)).id;
S.nehmen(fremd,1);ok(d.querySelector('#zListe li.extra'),'falsche Ware wird markiert');
S.weglegen(fremd);ok(!G.korb[fremd],'zuruecklegen');
/* Kasse mit unvollstaendiger Liste fragt nach */
ok(!S.kasseOeffnen()&&/still missing/.test(d.getElementById('kasse').textContent),'Rueckfrage bei fehlenden Sachen');
for(const e of G.liste)G.korb[e.id]=e.n;S.zettel();
ok(S.kasseOeffnen()&&G.zustand==='kasse','an die Kasse');
const K=G.kasse;
while(K.schritte[K.i]&&K.schritte[K.i].art!=='geld'){const x=K.schritte[K.i];ok(S.antworte(x.richtig),'Kasse: '+x.art+' richtig beantwortet');S.weiterKasse();}
ok(d.querySelectorAll('[data-geld]').length===DAT.GELD.length,'Geldbeutel angezeigt');
ok(!S.zahleMit([]),'ohne Geld kein Bezahlen');
ok(S.zahleMit([0,1]),'mit 15 Pfund bezahlt');
const ws=K.schritte[K.i];ok(ws.art==='wechsel'&&ws.richtig===L.betrag(1500-K.summe),'Wechselgeld richtig berechnet');
S.antworte(ws.richtig);S.weiterKasse();
while(K.schritte[K.i]){S.antworte(K.schritte[K.i].richtig);S.weiterKasse();}
ok(G.zustand==='ende'&&!d.getElementById('over').hidden,'Ergebnis angezeigt');
ok(!/[äöüÄÖÜß]|\b(und|nicht|Runde|Antworten)\b/.test(d.getElementById('over').textContent),'Ergebnis auf Englisch');
ok(G.ergebnis.sterne===3&&G.ergebnis.richtig===G.ergebnis.anzahl,'alles richtig = drei Sterne');
const bonText=d.getElementById('bon').textContent;
ok(bonText.includes('TOTAL')&&bonText.includes(L.betrag(K.summe))&&bonText.includes('CHANGE'),'Kassenbon mit Summe und Wechselgeld');
d.getElementById('bonName').value='Mia';d.getElementById('bonName').dispatchEvent(new w.Event('input'));
ok(d.getElementById('bonKunde').textContent==='Mia','Name auf dem Bon');
ok(JSON.parse(w.localStorage.getItem('vt6:shop:v1')).best.liste===3,'Bestwert gespeichert');

/* Budget-Runde, zu teuer = ein Stern */
S.start('budget',L.zufall(7));
ok(G.auftrag&&d.getElementById('zBudget').hidden===false,'Budget-Zettel mit Balken');
const a=G.auftrag;for(const g of a.gruppen){const t=g.aus.map(id=>welt.byId[id]).sort((x,y)=>y.p-x.p)[0];G.korb[t.id]=(G.korb[t.id]||0)+(g.n||1)*4;}
G.korb.cake=6;
S.zettel();ok(d.getElementById('zBudget').classList.contains('drueber'),'Balken zeigt: zu teuer');
S.kasseOeffnen();const K2=G.kasse;
while(K2.schritte[K2.i]){const x=K2.schritte[K2.i];if(x.art==='geld'){ok(S.zahleMit(K2.geld.map((_,i)=>i)),'teurer Einkauf: Geld reicht trotzdem');continue;}if(x.optionen&&!x.exakt)S.antworte(x.richtig);S.weiterKasse();}
ok(G.ergebnis&&G.ergebnis.sterne===1,'ueber dem Budget hoechstens ein Stern');

/* Hoeren: Zeilen erst nach dem Finden lesbar */
S.start('hoeren');
ok(d.querySelectorAll('#zListe [data-hoer]').length===G.liste.length,'Hoerliste zeigt nur Knoepfe');
S.nehmen(G.liste[0].id,G.liste[0].n);ok(d.querySelectorAll('#zListe [data-hoer]').length===G.liste.length-1,'gefundene Zeile wird lesbar');

/* Team-Duell */
d.getElementById('runden').value='3';
S.start('duell',L.zufall(3));
const D=G.duell;ok(D.aufgaben.length===6&&!d.getElementById('ansage').hidden,'Duell: Ansage fuer Team 1');
ok(S.duellLos()&&D.phase==='suche','Duell: Suche laeuft');
S.update(10,{keys:new Set(),pad:new Set(),look:{x:0,y:0},stick:{x:0,y:0}});
ok(D.rest<D.frist,'Duell: Uhr laeuft');
ok(S.duellWahl(D.ziel.id)&&D.phase==='bonus'&&D.teams[0].punkte>=100,'Duell: richtige Ware gibt Punkte');
S.duellBonusAntwort(D.bonus.richtig);ok(D.teams[0].punkte>=150&&D.phase==='ergebnis','Duell: Bonusfrage');
S.duellWeiter();S.duellLos();
const falsch=welt.waren.find(x=>x.id!==D.ziel.id).id;S.duellWahl(falsch);
ok(D.teams[1].punkte===0&&/Sorry, wrong/.test(d.getElementById('ansage').textContent),'Duell: falsche Ware gibt keine Punkte');
while(G.zustand!=='ende'){S.duellWeiter();if(G.zustand==='ende')break;S.duellLos();S.duellWahl(D.ziel.id);if(D.phase==='bonus')S.duellBonusAntwort('x');}
ok(/wins!|draw/.test(d.getElementById('over').textContent),'Duell: Sieger angezeigt');

/* ---------- Aufgaben 4-6 ---------- */
/* Lage: Satz passt zu den Nachbarn im Regal, genau eine richtige Antwort */
for(const x of DAT.WAREN){
 const satz=L.lageSatz(welt,x.id),n=L.nachbarn(welt,x.id);
 ok(n.length>=1&&n.every(id=>welt.plaetze.find(p=>p.id===id).seite===welt.plaetze.find(p=>p.id===x.id).seite),x.id+': Nachbarn im selben Regal');
 ok(/^It's (in|at) .+, (next to|between) the .+\.$/.test(satz)&&!satz.includes('undefined'),x.id+': Lagesatz '+satz);
 const o=L.lageOptionen(welt,x.id,rnd);ok(o.optionen.length===3&&new Set(o.optionen).size===3&&o.optionen.filter(t=>t===satz).length===1,x.id+': drei verschiedene Antworten, eine richtig');
 ok(/^Excuse me, where (is|are) the .+\?$/.test(L.kundenFrage(welt,x.id)),x.id+': Kundenfrage');
}
ok(L.kundenFrage(welt,'apple')==='Excuse me, where are the apples?'&&L.kundenFrage(welt,'honey')==='Excuse me, where is the honey?','is / are');
ok(L.lageSatz(welt,'cola')==='It\'s in aisle 2, between the lemonade and the apple juice.','Beispiel: Cola');
/* Raetsel: genau eine Ware im Bereich passt */
for(let k=0;k<200;k++){
 const q=L.raetsel(welt,rnd);ok(q&&welt.byId[q.id],'Raetsel erzeugt');
 const b=L.bereich(welt,q.id),gruppe=welt.waren.filter(x=>L.bereich(welt,x.id).key===b.key),name=x=>'the '+x.schild.toLowerCase();
 let passt;
 if(/the cheapest/.test(q.text))passt=gruppe.filter(x=>gruppe.every(y=>y.p>=x.p));
 else if(/the most expensive/.test(q.text))passt=gruppe.filter(x=>gruppe.every(y=>y.p<=x.p));
 else{const m=q.text.match(/cheaper than (.+), but more expensive than (.+)\. What/);const A=gruppe.find(x=>name(x)===m[1]),B=gruppe.find(x=>name(x)===m[2]);
  ok(A&&B,'Raetsel nennt Waren aus demselben Bereich: '+q.text);passt=gruppe.filter(x=>x.p<A.p&&x.p>B.p);}
 ok(passt.length===1&&passt[0].id===q.id,'Raetsel eindeutig: '+q.text);
}
/* Rezepte */
for(const r of DAT.REZEPTE){
 ok(r.zutaten.length>=4&&r.zutaten.every(([id,wort])=>ids.has(id)&&new RegExp('\\b'+wort+'\\b','i').test(r.text)),r.id+': Zutaten bekannt und im Text');
 const korb={};r.zutaten.forEach(([id])=>korb[id]=1);ok(L.rezeptStand(welt,r,korb).anteil===1,r.id+': alle Zutaten = volle Punktzahl');
 korb.cola=1;ok(L.rezeptStand(welt,r,korb).extra.length===1,r.id+': falsche Ware erkannt');
}
/* Ablauf: Recipe mission */
S.start('rezept',L.zufall(11));
const R0=G.mission.rezept;ok(/cook/.test(d.getElementById('zAufgabe').textContent)&&d.getElementById('zListe').children.length===0,'Rezept im Zettel');
for(const [id] of R0.zutaten)S.nehmen(id,1);
ok(S.kochen()&&G.ergebnis.sterne===3&&d.querySelectorAll('#over mark.ok').length===R0.zutaten.length,'Rezept komplett: drei Sterne, Zutaten markiert');
/* Ablauf: Where is ...? */
S.start('wo',L.zufall(12));
for(let k=0;k<5;k++){const M=G.mission;
 ok(d.querySelectorAll('[data-mopt]').length===3,'Where is: drei Antworten (Runde '+(k+1)+')');
 ok(S.woAntwort(M.wahl.richtig)&&M.phase==='zeigen','Where is: richtige Antwort');
 S.oeffneWare(M.ziel.id);ok(/That's it/.test(d.getElementById('ware').textContent),'Where is: Ware zeigen');
 ok(S.missionWahl(M.ziel.id),'Where is: gezeigt');}
ok(G.zustand==='ende'&&G.ergebnis.sterne===3,'Where is: alles richtig = drei Sterne');
/* Ablauf: Price detective */
S.start('detektiv',L.zufall(13));
const M3=G.mission,erstes=M3.raetsel.id,falsch3=welt.waren.find(x=>x.id!==erstes).id;
ok(!S.missionWahl(falsch3)&&M3.versuche===1&&M3.nr===0,'Detektiv: falsche Ware, zweiter Versuch');
ok(S.missionWahl(erstes)&&M3.punkte===1,'Detektiv: im zweiten Versuch ein Punkt');
while(G.zustand!=='ende')S.missionWahl(G.mission.raetsel.id);
ok(M3.punkte===9&&new Set(M3.log.map(e=>e.id)).size===5,'Detektiv: fuenf verschiedene Raetsel');
ok(['rezept','wo','detektiv'].every(m=>JSON.parse(w.localStorage.getItem('vt6:shop:v1')).best[m]),'Bestwerte der neuen Spielarten gespeichert');

/* ---------- Controller ---------- */
const FAKE=[0,1].map(i=>({index:i,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
let anzahl=1;S.padQuelle(()=>FAKE.slice(0,anzahl));
const K_=S.KN,tick=()=>S.padTick();
const druck=(i,k)=>{FAKE[i].buttons[k].pressed=true;tick();FAKE[i].buttons[k].pressed=false;tick();};
const ohne={keys:new Set(),pad:new Set(),look:{x:0,y:0},stick:{x:0,y:0}};
S.menu();tick();
ok(/1 controller connected/.test(d.getElementById('padStatus').textContent),'Controller wird erkannt');
druck(0,K_.RUNTER);ok(d.activeElement&&d.activeElement.dataset.modus&&d.querySelector('.pad-fokus'),'Menue mit dem Steuerkreuz waehlen');
while(d.activeElement.dataset.modus!=='liste')druck(0,K_.RUNTER);
druck(0,K_.A);ok(G.modus==='liste'&&!d.getElementById('stage').hidden,'Kreuz/A startet die Spielart');
tick();
/* laufen und umsehen */
Object.assign(G.p,{x:12,z:12,yaw:0,pitch:0});
FAKE[0].axes=[0,-1,0,0];for(let i=0;i<20;i++){tick();S.update(0.05,ohne);}FAKE[0].axes=[0,0,0,0];tick();
ok(G.p.z<11,'linker Stick: vorwaerts laufen');
const yaw0=G.p.yaw;FAKE[0].axes=[0,0,1,0];tick();S.update(0.05,ohne);FAKE[0].axes=[0,0,0,0];tick();
ok(G.p.yaw>yaw0,'rechter Stick: umsehen');
/* R2 / RT: schnell laufen, L2 / LT: zoomen */
{const strecke=r2=>{Object.assign(G.p,{x:12,z:13,yaw:0,pitch:0});G.vel={v:0,s:0};FAKE[0].axes=[0,-1,0,0];FAKE[0].buttons[7]={pressed:r2>0.5,value:r2};
  for(let i=0;i<20;i++){tick();S.update(0.05,ohne);}FAKE[0].axes=[0,0,0,0];FAKE[0].buttons[7]={pressed:false,value:0};tick();return 13-G.p.z;};
 const normal=strecke(0),schnell=strecke(1),halb=strecke(0.5);
 ok(schnell>normal*1.5&&halb>normal*1.2&&halb<schnell,'R2: schneller laufen, stufenlos ('+normal.toFixed(2)+' / '+halb.toFixed(2)+' / '+schnell.toFixed(2)+' m)');
 FAKE[0].buttons[6]={pressed:true,value:1};for(let i=0;i<30;i++){tick();S.update(0.05,ohne);}
 ok(G.fov<40,'L2: heranzoomen (Blickwinkel '+G.fov.toFixed(0)+')');
 FAKE[0].buttons[6]={pressed:false,value:0};for(let i=0;i<30;i++){tick();S.update(0.05,ohne);}
 ok(G.fov>68,'L2 loslassen: Zoom geht zurueck');
 const k2={keys:new Set(['z']),pad:new Set(),look:{x:0,y:0},stick:{x:0,y:0}};for(let i=0;i<30;i++)S.update(0.05,k2);ok(G.fov<40,'Taste Z zoomt');
 for(let i=0;i<30;i++)S.update(0.05,ohne);}
/* Ware in der Mitte ansehen und in den Korb */
Object.assign(G.p,{x:12,z:9,yaw:-Math.PI/2,pitch:-0.1});S.update(0.01,ohne);
druck(0,K_.A);ok(!d.getElementById('ware').hidden,'Kreuz/A: Ware in der Bildmitte ansehen');
tick();ok(d.querySelector('#ware .pad-fokus')&&d.querySelector('#ware .pad-fokus').id==='wNehmen','„In den Korb“ ist vorausgewaehlt');
druck(0,K_.A);ok(L.korbAnzahl(G.korb)===1&&d.getElementById('ware').hidden,'Kreuz/A: in den Korb');
druck(0,K_.A);tick();druck(0,K_.B);ok(d.getElementById('ware').hidden,'Kreis/B schliesst');
druck(0,K_.Y);ok(!d.getElementById('korb').hidden,'Dreieck/Y oeffnet den Korb');druck(0,K_.B);ok(d.getElementById('korb').hidden,'und Kreis/B schliesst ihn');
/* Kasse komplett mit dem Controller */
for(const k of Object.keys(G.korb))delete G.korb[k];
for(const e of G.liste)G.korb[e.id]=e.n;S.zettel();
Object.assign(G.p,{x:13.2,z:19.5,yaw:Math.PI,pitch:0.3});S.update(0.01,ohne);
ok(L.inKassenZone(welt,G.p),'vor Kasse 1');
druck(0,K_.A);ok(G.zustand==='kasse','Kreuz/A vor der Kasse: bezahlen');tick();
let sicher=0;
while(G.zustand==='kasse'&&sicher++<600){
 const KS=G.kasse,x=KS.schritte[KS.i];
 if(x.art==='geld'){ /* Muenzen nacheinander auf die Theke, bis es reicht */
  const f=d.querySelector('#kasse .pad-fokus');
  if(KS.gezahlt>=KS.summe){ok(d.querySelector('#kasse .pad-fokus#kZahlen'),'genug Geld: Bezahlen ist ausgewaehlt');druck(0,K_.A);tick();continue;}
  if(!f||!f.dataset.geld){druck(0,K_.RUNTER);continue;}
  druck(0,K_.A);tick();ok(d.querySelector('#kasse .pad-fokus'),'nach einer Muenze bleibt eine Auswahl');continue;}
 const f=d.querySelector('#kasse .pad-fokus');
 if(f&&f.id==='kWeiter'){druck(0,K_.A);tick();continue;}
 if(x.optionen&&!x.beantwortet){while(!(d.querySelector('#kasse .pad-fokus')||{}).dataset||d.querySelector('#kasse .pad-fokus').textContent!==x.richtig)druck(0,K_.RUNTER);druck(0,K_.A);tick();continue;}
 druck(0,K_.RUNTER);
}
ok(G.zustand==='ende'&&G.ergebnis.richtig===G.ergebnis.anzahl,'Kassengespraech und Bezahlen komplett mit dem Controller');

/* Geteilter Bildschirm mit zwei Controllern */
anzahl=2;S.menu();tick();
ok(/2 controllers connected/.test(d.getElementById('padStatus').textContent),'zwei Controller erkannt');
d.getElementById('duellSplit').checked=true;S.start('duell',L.zufall(21));
const DS=G.duell;ok(G.split&&DS.split&&G.p2&&d.body.classList.contains('split'),'Splitscreen-Duell startet');
tick();druck(0,K_.A);ok(DS.phase==='suche','Los mit Kreuz/A');
const a0={x:G.p.x,z:G.p.z},b0={x:G.p2.x,z:G.p2.z};
FAKE[1].axes=[0,-1,0,0];for(let i=0;i<10;i++){tick();S.update(0.05,ohne);}FAKE[1].axes=[0,0,0,0];tick();
ok(G.p.z===a0.z&&G.p2.z<b0.z,'jeder Controller steuert sein eigenes Team');
/* Team 2 nimmt die falsche Ware: Pause; Team 1 die richtige: Punkte fuer Team 1 */
const ziel=welt.plaetze.find(q=>q.id===DS.ziel.id),falschP=welt.plaetze.find(q=>q.seite.art==='regal'&&q.id!==DS.ziel.id);
const vor=(p,q)=>{const v=q.vorne[0];Object.assign(p,{x:v.x,z:v.z,pitch:-0.25,yaw:Math.atan2((q.x1+q.x2)/2-v.x,-((q.z1+q.z2)/2-v.z))});};
vor(G.p2,falschP);S.update(0.01,ohne);
ok(!S.splitNehmen(1)&&G.sperre[1]>0&&!d.getElementById('halb1').hidden,'falsche Ware: Team 2 hat 3 Sekunden Pause');
vor(G.p,ziel);S.update(0.01,ohne);
ok(S.splitNehmen(0)&&DS.aktiv===0&&DS.teams[0].punkte>=100&&DS.teams[1].punkte===0,'richtige Ware: Punkte fuer Team 1');
ok(DS.phase==='bonus'&&/Team Red/.test(d.getElementById('ansage').textContent),'Bonusfrage fuer das Siegerteam');
{const vorher=DS.teams[0].punkte;tick();for(let i=0;i<3;i++){druck(1,K_.RUNTER);druck(1,K_.A);}
ok(DS.phase==='bonus'&&DS.teams[0].punkte===vorher&&/Only Team Red can answer/.test(d.getElementById('ansage').textContent),'Bonusfrage: der Controller des anderen Teams kann nicht antworten');}
druck(0,K_.A);ok(DS.phase==='ergebnis','Bonusfrage: das Siegerteam antwortet mit seinem Controller');
anzahl=0;tick();S.padQuelle(()=>[]);

/* An ein Regal herantreten, nur dort greifen, in die Gangmitte zurueckkehren. */
{
 const K=L.kundschaft(welt,1,L.zufall(21)),q=K.leute[0];
 K.leute=[q];
 const ziel=K.B.knoten.findIndex(n=>n.i===2&&n.j===1);
 const n=K.B.knoten[ziel];
 Object.assign(q,{ziel,x:n.x,z:n.z,warte:0,tempo:1});
 L.kundschaftSchritt(welt,K,.05,[],()=>.1);
 ok(q.fach&&!q.greift,'erst zum Regal gehen');
 let griff=false;
 for(let i=0;i<180&&q.fach;i++){
  L.kundschaftSchritt(welt,K,.05,[],()=>.1);
  if(q.greift){
   assert.ok(!q.geht&&Math.abs(q.x-q.fach.x)<.011&&welt.byId[q.fach.ware]);
   griff=true;
  }
 }
 ok(griff&&!q.fach&&!q.greift&&Math.abs(q.x-n.x)<.011,'am Fach greifen und wieder im Gang stehen');
 Object.assign(q,{ziel,x:n.x,z:n.z,warte:0});
 for(let i=0;i<4;i++)L.kundschaftSchritt(welt,K,.05,[{x:n.x+.64,z:n.z}],()=>.1);
 ok(!q.greift&&!q.fach,'bei versperrtem Weg den Griff auslassen');
}
/* ---------- Kundschaft, Einrichtung, Musik ---------- */
{const K=L.kundschaft(welt,6,L.zufall(5)),r=L.zufall(6),spieler=[{x:5,z:22.3}];let inWand=0,zuNah=0;const felder=new Set();
 for(let i=0;i<8000;i++){L.kundschaftSchritt(welt,K,0.05,spieler,r);
  for(const q of K.leute){if(!L.frei(welt,q.x,q.z,0.2))inWand++;felder.add(Math.round(q.x/3)+','+Math.round(q.z/3));}
  for(const a of K.leute)for(const b of K.leute)if(a!==b&&Math.hypot(a.x-b.x,a.z-b.z)<(a.folgt===b.nr||b.folgt===a.nr?0.3:0.5))zuNah++;}
 ok(inWand===0,'Kundschaft laeuft nie in Regale oder Waende');
 ok(zuNah===0,'Kundschaft laeuft nicht ineinander');
 const kind=K.leute.find(q=>q.folgt!=null),mama=K.leute.find(q=>q.nr===kind.folgt);
 {let beide=0,nurMama=0;const K2=L.kundschaft(welt,6,L.zufall(8)),r2=L.zufall(9),k2=K2.leute.find(q=>q.folgt!=null),m2=K2.leute.find(q=>q.nr===k2.folgt);
  for(let i=0;i<3000;i++){L.kundschaftSchritt(welt,K2,0.05,[],r2);if(m2.geht){if(k2.geht)beide++;else nurMama++;}}
  ok(beide>10*nurMama,'das Kind bewegt die Beine, wenn es hinter der Mutter herlaeuft ('+beide+' / '+nurMama+')');}ok(Math.hypot(kind.x-mama.x,kind.z-mama.z)<2.5,'das Kind bleibt bei seiner Begleitung');
 ok(K.leute.some(q=>q.wagen),'eine Person schiebt einen Einkaufswagen');
 ok(felder.size>=25,'Kundschaft verteilt sich im ganzen Laden ('+felder.size+' Bereiche)');
 /* durch Personen laeuft man nicht hindurch */
 const q0=K.leute.find(q=>q.fest),p={x:q0.x-1.2,z:q0.z};for(let i=0;i<40;i++)L.bewegen(welt,p,0.05,0,K.leute);
 ok(Math.hypot(p.x-q0.x,p.z-q0.z)>=welt.R+0.25,'man laeuft nicht durch Personen hindurch');}
ok(!L.frei(welt,1.0,19,0.1)&&!L.frei(welt,welt.GONDEL[1],15.3,0.1),'Einkaufswagen und Aktionsware sind Hindernisse');
ok(DAT.DURCHSAGEN.length>=5&&DAT.DURCHSAGEN.every(t=>/^[A-Z].*[.!]$/.test(t)),'Lautsprecherdurchsagen');
ok(DAT.WAREN.find(x=>x.id==='milk').form==='milch','Milch als Flasche mit Griff');
{const w2={};new Function('window',fs.readFileSync(path.join(dir,'musik.js'),'utf8'))(w2);const M=w2.ShopMusik;
 ok(M&&!M.verfuegbar&&M.geraeusche.includes('kasse')&&M.geraeusche.includes('scan'),'Musik-Modul vorhanden, ohne Web Audio still');
 ok(fs.statSync(path.join(dir,'audio/basket-groove.mp3')).size>100000&&fs.readFileSync(path.join(dir,'musik.js'),'utf8').includes('audio/basket-groove.mp3'),'Basket Groove im Spiel eingebunden');
 M.start('duell');M.sfx('kasse');M.stop();ok(!M.laeuft,'Musik ohne Web Audio wirft keine Fehler');}

/* Ton gesperrt: Hinweis zum Antippen erscheint, nach dem Freischalten verschwindet er */
{w.ShopMusik={blockiert:true,an:true,wecken(){this.geweckt=true;this.blockiert=false;},start(){},stop(){},leise(){},sfx(){}};
 S.start('frei');for(let i=0;i<70;i++)S.tonHinweis();
 ok(!d.getElementById('tonAus').hidden,'gesperrter Ton: Hinweis erscheint');
 d.getElementById('tonAus').dispatchEvent(new w.Event('pointerdown',{bubbles:true}));S.tonHinweis();
 ok(w.ShopMusik.geweckt&&d.getElementById('tonAus').hidden,'Antippen schaltet den Ton frei');
 delete w.ShopMusik;S.menu();}

/* ---------- Shuffle day ---------- */
{const lagen=new Set();
 for(let k=1;k<=12;k++){const m=L.bauen(DAT,{mischen:k*7919});lagen.add(m.layout);
  const e=L.erreichbar(m);
  ok(m.plaetze.length===DAT.WAREN.length&&m.plaetze.every(p=>p.vorne.some(v=>e(v.x,v.z))),'Shuffle '+k+': alle Waren erreichbar');
  ok(m.plaetze.filter(p=>p.ort==='kuehl').every(p=>p.seite.art==='kuehl')&&m.plaetze.filter(p=>p.ort==='tiefkuehl').every(p=>p.seite.art==='tiefkuehl'),'Shuffle '+k+': Kuehlware bleibt im Kuehlregal');
  ok(m.GAENGE.length===5&&m.GAENGE.every(g=>g.orte.length>=1),'Shuffle '+k+': fuenf Gaenge mit Abteilungen');
  ok(m.plaetze.every(p=>/^It's in /.test(L.wo(m,p.id))),'Shuffle '+k+': Ortsangaben');
  for(let r=0;r<20;r++){const q=L.raetsel(m,L.zufall(k*100+r));const b=L.bereich(m,q.id),gr=m.waren.filter(x=>L.bereich(m,x.id).key===b.key);
   if(/the cheapest/.test(q.text))ok(gr.every(y=>y.p>=m.byId[q.id].p),'Shuffle-Raetsel eindeutig');}}
 ok(lagen.size>=10,'Shuffle day: jedes Mal eine andere Anordnung');
 d.getElementById('mischen').checked=true;S.start('frei');const l1=S.welt.layout;S.start('frei');
 ok(S.welt.layout!==l1&&S.welt.gemischt,'Spielstart mit Shuffle day mischt neu');
 d.getElementById('mischen').checked=false;S.start('frei');ok(!S.welt.gemischt&&S.welt.layout===welt.layout,'ohne Shuffle day: feste Anordnung');S.menu();}

/* ---------- SALE, Mitarbeiterin, Wischschild ---------- */
{ok(welt.angebote.length===0&&DAT.WAREN.every(x=>!x.alt),'ohne Shuffle day keine Angebote, Daten unveraendert');
 for(let k=1;k<=10;k++){const m=L.bauen(DAT,{mischen:k*104729});
  ok(m.angebote.length===3&&m.angebote.every(x=>x.alt>x.p&&x.p%5===0&&x.id!=='strawberries'&&x.id!=='bread'),'Shuffle '+k+': drei echte Angebote');
  const a=m.angebote[0];ok(L.korbSumme(m,{[a.id]:1})===a.p&&L.bon(m,{[a.id]:1}).summe===a.p,'Shuffle '+k+': Angebotspreis gilt im Korb und auf dem Bon');}
 ok(!L.frei(welt,welt.PERSONAL.x,welt.PERSONAL.z,0.1)&&!L.frei(welt,(welt.PERSONAL.wx1+welt.PERSONAL.wx2)/2,(welt.PERSONAL.wz1+welt.PERSONAL.wz2)/2,0.1)&&!L.frei(welt,welt.NASS.x,welt.NASS.z,0.1),'Mitarbeiterin, Rollwagen und Wischschild sind Hindernisse');
 const e=L.erreichbar(welt);ok(e(welt.PERSONAL.x+1.6,welt.PERSONAL.z)&&e(welt.NASS.x+1.2,welt.NASS.z)&&e(welt.NASS.x,welt.NASS.z-0.9),'man kommt an ihnen vorbei');}

/* ---------- Jess fragen ---------- */
{for(const x of DAT.WAREN){const f=L.frageFormen(welt,x.id,rnd);ok(f.optionen.length===3&&new Set(f.optionen).size===3&&f.optionen.includes(f.richtig)&&f.richtig===L.kundenFrage(welt,x.id),x.id+': Fragen an Jess');}
 const P=welt.PERSONAL;
 ok(L.nahBeiPersonal(welt,{x:P.x+1.5,z:P.z,yaw:-Math.PI/2})&&!L.nahBeiPersonal(welt,{x:P.x+1.5,z:P.z,yaw:Math.PI/2})&&!L.nahBeiPersonal(welt,{x:P.x+4,z:P.z,yaw:-Math.PI/2}),'nah und hinschauen: ansprechbar');
 S.start('liste',L.zufall(61));Object.assign(G.p,{x:P.x+1.5,z:P.z,yaw:-Math.PI/2,pitch:0});
 ok(S.fragenOeffnen()&&!d.getElementById('frag').hidden,'Jess: Gespraech oeffnet');
 const fehlt=G.liste.map(e=>e.id);ok(G.frage.waren.slice(0,G.liste.length).every(id=>fehlt.includes(id)),'Jess: bietet die fehlenden Sachen der Liste an');
 const id=G.frage.waren[0];S.fragenWas(id);
 const falsch=G.frage.formen.optionen.find(o=>o!==G.frage.formen.richtig);
 ok(!S.fragenWie(falsch)&&G.frage.sagt.includes(L.lageSatz(welt,id))&&/Better:/.test(d.getElementById('frag').textContent),'Jess: falsche Frage - sie verbessert und antwortet trotzdem');
 S.fragenZu();S.fragenOeffnen();S.fragenWas(id);
 ok(S.fragenWie(G.frage.formen.richtig)&&/Well asked/.test(d.getElementById('frag').textContent),'Jess: richtige Frage wird gelobt');
 const x0=G.p.x;S.update(0.5,{keys:new Set(['w']),pad:new Set(),look:{x:0,y:0},stick:{x:0,y:0}});ok(G.p.x===x0,'im Gespraech bleibt man stehen');
 S.fragenZu();S.start('wo',L.zufall(62));Object.assign(G.p,{x:P.x+1.5,z:P.z,yaw:-Math.PI/2});ok(!S.fragenOeffnen(),'bei Where is …? nicht ansprechbar (man ist selbst Verkaeufer)');S.menu();}

/* ---------- Team duel: Customer service ---------- */
{const ids=new Set(DAT.WAREN.map(x=>x.id));
 ok(DAT.WUENSCHE.length>=15&&DAT.WUENSCHE.every(x=>x.aus.length&&x.aus.every(i=>ids.has(i))&&/[.?!]$/.test(x.sagt)),'Kundenanliegen vollstaendig');
 ok(DAT.WUENSCHE.every(x=>x.aus.every(i=>!new RegExp('\\b'+DAT.WAREN.find(y=>y.id===i).schild.toLowerCase()+'\\b').test(x.sagt.toLowerCase()))),'Anliegen nennen die Ware nicht beim Namen');
 d.getElementById('duellArt').value='kunde';d.getElementById('duellSplit').checked=false;d.getElementById('runden').value='3';
 S.start('duell',L.zufall(31));const D=G.duell;
 ok(D.typ==='kunde'&&D.aufgaben.length===6&&/Find something that helps/.test(d.getElementById('ansage').textContent),'Customer service: Ansage mit Anliegen');
 S.duellLos();const zweite=D.ziel.aus[D.ziel.aus.length-1];
 ok(S.duellWahl(zweite)&&D.phase==='bonus'&&D.teams[0].punkte>=100,'Customer service: jede passende Ware zaehlt');
 S.duellBonusAntwort('x');S.duellWeiter();S.duellLos();
 const falsch=DAT.WAREN.find(x=>!D.ziel.aus.includes(x.id)).id;S.duellWahl(falsch);
 ok(D.teams[1].punkte===0&&/Good ideas:/.test(d.getElementById('ansage').textContent),'Customer service: falsche Ware, gute Ideen werden gezeigt');}

/* ---------- Team duel: Price war ---------- */
{d.getElementById('duellArt').value='preis';d.getElementById('runden').value='3';
 S.start('duell',L.zufall(41));const D=G.duell;
 ok(D.typ==='preis'&&D.aufgaben.length===3&&D.frist>=120,'Price war: drei Auftraege, mehr Zeit');
 ok(/Buy:/.test(d.getElementById('ansage').textContent),'Price war: Ansage mit Einkaufszettel');
 S.duellLos();
 ok(!d.getElementById('zettel').hidden&&!d.getElementById('zBudget').hidden&&d.getElementById('pFertig'),'Price war: Budget-Zettel und Fertig-Knopf');
 /* Team 1 kauft die billigste Loesung */
 const A=D.ziel;for(const g of A.gruppen){const b=g.aus.map(id=>welt.byId[id]).sort((x,y)=>x.p-y.p)[0];for(let i=0;i<(g.n||1);i++){S.oeffneWare(b.id);d.getElementById('wNehmen').click();}}
 const soll=100+Math.round((A.budget-L.minimum(welt,A))/5);
 d.getElementById('pFertig').click();
 ok(D.teams[0].punkte===soll&&/points/.test(d.getElementById('ansage').textContent),'Price war: Punkte = 100 + gespartes Geld ('+soll+')');
 S.duellWeiter();ok(D.ziel===A&&L.korbAnzahl(G.korb)===0,'Price war: Team 2 bekommt denselben Zettel und einen leeren Korb');
 S.duellLos();
 for(const g of A.gruppen){const t=g.aus.map(id=>welt.byId[id]).sort((x,y)=>y.p-x.p)[0];for(let i=0;i<(g.n||1);i++)S.nehmen(t.id,1);}
 d.getElementById('pFertig').click();
 ok(D.teams[1].punkte<D.teams[0].punkte,'Price war: teurer einkaufen gibt weniger Punkte');
 ok(/cheaper than/.test(d.getElementById('ansage').textContent)||L.vergleiche(welt,L.budgetStand(welt,A,G.korb)).every(v=>v.gut),'Price war: Tipp mit cheaper than');
 S.menu();d.getElementById('duellArt').value='finden';}
/* Price war im Splitscreen: beide gleichzeitig, B legt zurueck, X ist fertig */
{S.padQuelle(()=>FAKE.slice(0,2));S.padTick();
 d.getElementById('duellArt').value='preis';d.getElementById('duellSplit').checked=true;d.getElementById('runden').value='3';
 S.start('duell',L.zufall(51));const D=G.duell;
 ok(D.split&&D.typ==='preis'&&D.aufgaben.length===3,'Price war Splitscreen: drei gemeinsame Runden');
 S.duellLos();const A=D.ziel;
 const vor=(p,q)=>{const v=q.vorne[0];Object.assign(p,{x:v.x,z:v.z,pitch:-0.25,yaw:Math.atan2((q.x1+q.x2)/2-v.x,-((q.z1+q.z2)/2-v.z))});};
 for(const g of A.gruppen){const b=g.aus.map(id=>welt.byId[id]).sort((x,y)=>x.p-y.p)[0],q=welt.plaetze.find(x=>x.id===b.id);
  for(let i=0;i<(g.n||1);i++){vor(G.p,q);S.update(0.01,ohne);ok(S.splitNehmen(0),'Team 1 nimmt '+b.id);}}
 const g0=A.gruppen[0],t=welt.plaetze.find(x=>x.id===g0.aus[0]);vor(G.p2,t);S.update(0.01,ohne);S.splitNehmen(1);S.splitNehmen(1);
 druck(1,K_.B);ok(L.korbAnzahl(D.koerbe[1])===1,'Kreis/B legt die letzte Ware zurueck');
 druck(0,K_.X);ok(D.fertig[0]&&D.phase==='suche','Team 1 ist fertig, Team 2 sucht weiter');
 druck(1,K_.X);ok(D.phase==='ergebnis'&&D.teams[0].punkte>D.teams[1].punkte&&/wins this round/.test(d.getElementById('ansage').textContent),'beide fertig: Wertung, Team 1 gewinnt die Runde');
 S.menu();d.getElementById('duellArt').value='finden';d.getElementById('duellSplit').checked=false;S.padQuelle(()=>[]);}

/* Selbstbedienung: jede Einheit genau einmal, danach das gewohnte Gespraech. */
{
 const choice=d.getElementById('quality'),self=d.getElementById('selfScan');
 for(const level of ['light','normal','studio']){
  choice.value=level;choice.onchange();self.checked=true;S.start('liste',L.zufall(9));
  ok(G.studio===(level==='studio')&&G.schoen===(level!=='light'),'Grafikstufe '+level);
  S.nehmen('apple',2);S.nehmen('milk',1);
  ok(S.kasseOeffnen(true)&&G.kasse.pending,'Waren am Scanner');
  d.getElementById('scanOne').click();
  ok(d.getElementById('scanCount').textContent.startsWith('2 / 3'),'zweite Einheit');
  d.getElementById('scanOne').click();
  ok(G.kasse.scan==='milk','Milch als letzte Ware');
  d.getElementById(level==='normal'?'scanOne':'scanAll').click();
  ok(!G.kasse.pending&&G.kasse.i===0&&d.getElementById('kSagt')&&G.kasse.summe===L.korbSumme(welt,G.korb),'Gespraech und Gesamtpreis');
  S.menu();
 }
}
/* Wegweiser: kein Segment darf Regale oder Kassen schneiden. */
for(const seed of [0,5,11]){
 const shop=L.bauen(DAT,{mischen:seed}),random=L.zufall(seed+1),reachable=L.erreichbar(shop);
 for(const id of [...shop.waren.map(w=>w.id),'checkout']){
  let start=shop.START;
  if(seed)do{start={x:random()*shop.W,z:random()*shop.D};}
   while(!L.frei(shop,start.x,start.z)||!reachable(start.x,start.z));
  const path=L.route(shop,start,id);
  const target=path.at(-1),shelf=shop.plaetze.find(p=>p.id===id);
  ok(target&&(shelf?shelf.vorne.includes(target):L.inKassenZone(shop,target)),id+' Ziel vor dem Regal oder an der Kasse');
  ok(path.every((b,i)=>{
   if(!i)return true;
   const a=path[i-1],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.01);
   for(let j=1;j<=n;j++)if(!L.frei(shop,a.x+(b.x-a.x)*j/n,a.z+(b.z-a.z)*j/n))return false;
   return true;
  }),id+' freier Weg bei Anordnung '+seed);
 }
}

/* Spieleseite */
const hub=fs.readFileSync(path.join(root,'year6/games/index.html'),'utf8');
ok(hub.includes('href="../shop/"')&&hub.includes('assets/games/shop.webp'),'Year 6: Kachel auf der Spieleseite');
ok(!fs.readFileSync(path.join(root,'year9/games/index.html'),'utf8').includes('href="../shop/"'),'Year 9 ohne Shopping Trip');

console.log('shop: '+checks+' Pruefungen bestanden');
