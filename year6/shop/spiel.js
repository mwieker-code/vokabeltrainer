/* =========================================================================
   SPIEL "Shopping Trip" (Year 6) - Auftraege, Korb, Kasse, Duell,
   Kassenbon, Steuerung und Karte. Laeuft auch ohne 3D (Tests): Die
   Darstellung kommt aus render.js und meldet sich mit "shoprender".
   ========================================================================= */
(function(){
'use strict';
const L=window.ShopLogik,DAT=window.SHOP_DATEN;
let welt=L.bauen(DAT);   // wird bei "Shuffle day" je Spiel neu gebaut
const jahr10=new URLSearchParams(window.location.search).get('year')==='10';
if(jahr10){
 document.title=document.title.replace('Year 6','Year 10');
 const titel=document.querySelector('header span');
 titel.textContent=titel.textContent.replace('YEAR 6','YEAR 10');
 document.querySelector('header a').href='../../year10/games/';
}
const KEY=(jahr10?'vt10':'vt6')+':shop:v1',TEMPO=2.7,DREH=2.0,FOV=70,GREIF=4.6,KASSIERERIN='Amy';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const G={modus:null,zustand:'menu',p:{x:welt.START.x,z:welt.START.z,yaw:welt.START.yaw,pitch:0},korb:{},liste:null,auftrag:null,
 profi:false,tafel:false,lang:false,name:'',t:0,schritt:0,hover:null,ware:null,kasse:null,duell:null,ergebnis:null,gelaufen:0};
const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
const eingabe={keys:new Set(),stick:{x:0,y:0},look:{x:0,y:0},pad:new Set()};
const ton=k=>{try{window.LearningFeedback&&window.LearningFeedback.tone(k);}catch(e){}};
/* Musik und Geraeusche (musik.js); ohne Web Audio tut das nichts */
const musik=(f,...a)=>{try{const m=window.ShopMusik;if(m&&m[f])m[f](...a);}catch(e){}};
const sfx=(n,a)=>musik('sfx',n,a);

/* ---------------- Speicher ---------------- */
function laden(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return {};}}
function sichern(d){try{localStorage.setItem(KEY,JSON.stringify(d));}catch(e){}}

/* ---------------- Sprache ---------------- */
function sprich(text,rate){
 const sp=window.speechSynthesis;if(!sp||typeof SpeechSynthesisUtterance==='undefined'||!text)return false;
 sp.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-GB';u.rate=rate||0.9;
 const st=sp.getVoices();const v=st.find(v=>/^en-GB/i.test(v.lang))||st.find(v=>/^en/i.test(v.lang));if(v)u.voice=v;
 sp.speak(u);return true;
}
const aufzaehlen=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];

/* ---------------- Einstellungen ---------------- */
function einstellungen(){
 const wert=n=>{const e=document.querySelector('input[name="'+n+'"]:checked');return e?e.value:'';};
 G.lang=wert('laenge')==='lang';G.profi=wert('schild')==='profi';
 G.tafel=!!($('tafel')&&$('tafel').checked);
 G.studio=$('quality').value==='studio';G.selfScan=$('selfScan').checked;
 G.schoen=!$('schoen')||$('schoen').checked;
 G.mischen=!!($('mischen')&&$('mischen').checked);
 G.name=($('name')&&$('name').value.trim())||'';
 const d=laden();d.einst={mischen:G.mischen,duellArt:$('duellArt')?$('duellArt').value:'finden',schoen:G.schoen,studio:G.studio,selfScan:G.selfScan,lang:G.lang,profi:G.profi,tafel:G.tafel,name:G.name,
  team1:$('team1')?$('team1').value:'',team2:$('team2')?$('team2').value:'',runden:$('runden')?$('runden').value:'4',frist:$('frist')?$('frist').value:'90',duellHoeren:!!($('duellHoeren')&&$('duellHoeren').checked),duellSplit:!!($('duellSplit')&&$('duellSplit').checked)};
 sichern(d);
}
function einstellungenLaden(){
 const e=laden().einst;
 /* Handys starten ohne schoene Grafik, Tablets, Tafeln und Rechner mit */
 if(!e){try{if($('schoen')&&typeof screen!=='undefined'&&('ontouchstart' in window)&&Math.min(screen.width,screen.height)<600)$('schoen').checked=false;}catch(_){}return;}
 const setze=(n,v)=>{const el=document.querySelector('input[name="'+n+'"][value="'+v+'"]');if(el)el.checked=true;};
 setze('laenge',e.lang?'lang':'kurz');setze('schild',e.profi?'profi':'leicht');
 if($('tafel'))$('tafel').checked=!!e.tafel;if($('mischen')&&e.mischen!==undefined)$('mischen').checked=!!e.mischen;if($('duellArt')&&e.duellArt)$('duellArt').value=e.duellArt;if($('schoen')&&e.schoen!==undefined)$('schoen').checked=!!e.schoen;if($('name'))$('name').value=e.name||'';
 if($('team1')&&e.team1)$('team1').value=e.team1;if($('team2')&&e.team2)$('team2').value=e.team2;
 if($('runden')&&e.runden)$('runden').value=e.runden;if($('frist')&&e.frist)$('frist').value=e.frist;
 if($('duellHoeren'))$('duellHoeren').checked=!!e.duellHoeren;
 if($('duellSplit'))$('duellSplit').checked=!!e.duellSplit;
}

/* ---------------- Start ---------------- */
function zeige(id){for(const s of ['menu','stage','over'])if($(s))$(s).hidden=s!==id;document.body.classList.toggle('im-spiel',id==='stage');}
function start(modus,rnd){
 const grafik=G.schoen,studio=G.studio;
 einstellungen();
 if(R&&(grafik!==G.schoen||studio!==G.studio)){R.weg();R=null;}
 G.vel={v:0,s:0};G.fov=FOV;G.fov2=FOV;G.sprint=0;G.zuletzt=[];
 G.split=false;G.p2=null;G.hover2=null;G.sperre=[0,0];document.body.classList.remove('split');
 /* Shuffle day: bei jedem Spiel eine neue Anordnung */
 const neu=G.mischen?L.bauen(DAT,{mischen:1+Math.floor((rnd||Math.random)()*2147483000)}):(welt.gemischt?L.bauen(DAT):welt);
 if(neu!==welt){welt=neu;plan=null;if(R){try{R.weg();}catch(e){}R=null;}}
 G.target=null;G.path=[];G.schritt=0;G.fertigGemeldet=false;G.bob=0;
 G.modus=modus;G.korb={};G.liste=null;G.auftrag=null;G.kasse=null;G.duell=null;G.ergebnis=null;G.ware=null;G.hover=null;G.gelaufen=0;G.t=0;
 Object.assign(G.p,{x:welt.START.x,z:welt.START.z,yaw:welt.START.yaw,pitch:0});
 G.leute=L.kundschaft(welt,G.schoen?6:3,rnd);
 document.body.classList.toggle('tafel',G.tafel||modus==='duell');
 document.body.dataset.modus=modus;
 document.body.classList.toggle('schoen',!!G.schoen);
 for(const id of ['ware','korb','kasse','frag','ansage','grosskarte','meldung'])if($(id))$(id).hidden=true;G.frage=null;
 if(modus==='liste'||modus==='hoeren')G.liste=L.liste(welt,{n:G.lang?7:5,mengen:G.lang},rnd);
 if(modus==='budget'){const b=DAT.BUDGET,d=laden(),letzte=d.letztesBudget;
  const wahl=b.filter(x=>x.id!==letzte);G.auftrag=wahl[Math.floor((rnd||Math.random)()*wahl.length)];d.letztesBudget=G.auftrag.id;sichern(d);}
 G.zustand=modus==='frei'?'frei':'laden';
 zeige('stage');
 musik('stop');musik('start',modus==='duell'?'duell':'laden');musikKnopf();
 G.naechsteDurchsage=25;G.tuerNah=false;
 $('steuer').hidden=!(G.tafel||modus==='duell');
 if(modus==='duell')duellStart(rnd);
 G.mission=null;if(MISSIONEN.includes(modus))missionStart(modus,rnd);
 zettel();korbKnopf();
 if(R&&R.setProfi)R.setProfi(G.profi);
 if(!R){const l=$('laden');if(l){l.hidden=false;l.textContent=G.mischen?'Shuffle day! The shop looks different today …':'Loading 3D …';}setTimeout(starte3d,60);}else starte3d();
 if(modus==='hoeren'||modus==='wo')setTimeout(()=>vorlesen(),600);
}
function menu(){
 if(window.speechSynthesis)try{speechSynthesis.cancel();}catch(e){}
 G.zustand='menu';zeige('menu');musik('stop');document.body.classList.remove('tafel');
 const d=laden(),b=d.best||{};
 for(const m of ['liste','hoeren','budget',...MISSIONEN]){const el=document.querySelector('[data-best="'+m+'"]');if(el)el.textContent=b[m]?'Best: '+'★'.repeat(b[m])+'☆'.repeat(3-b[m]):'';}
}

/* ---------------- Zettel (Liste oder Budget) ---------------- */
function zettel(){
 const box=$('zettel');if(!box)return;
 box.hidden=G.modus==='frei'||(G.modus==='duell'&&!(preisDuell()&&!G.split));
 $('duell').hidden=G.modus!=='duell';
 $('progress').hidden=!G.liste;
 if(box.hidden)return;
 const ul=$('zListe'),bud=$('zBudget');
 $('woerter').innerHTML=DAT.WOERTER.map(([e,d])=>'<dt lang="en">'+esc(e)+'</dt><dd>'+esc(d)+'</dd>').join('');
 $('zAufgabe').hidden=!G.mission&&!preisDuell();
 if(G.mission){ul.innerHTML='';bud.hidden=true;return missionZettel();}
 if(G.liste){
  const st=L.listeStand(welt,G.liste,G.korb),hoeren=G.modus==='hoeren';
  const done=st.zeilen.filter(z=>z.ok).length;
  $('progress').textContent=done+' / '+st.zeilen.length;
  box.style.setProperty('--done',100*done/st.zeilen.length+'%');
  if(st.alleDa)G.target='checkout';
  else if(G.target==='checkout'||st.zeilen.some(z=>z.id===G.target&&z.ok))G.target=null;
  $('zTitel').textContent=hoeren?'Listen and shop':'Shopping list';
  $('zInfo').textContent=hoeren?'Tap 🔊 to hear a line.':'Tap ? for directions.';
  ul.innerHTML=st.zeilen.map((z,k)=>{
   const offen=!hoeren||z.ok;
   return '<li class="'+(z.ok?'ok':z.zuviel?'zuviel':'')+'">'
    +'<span class="haken" aria-hidden="true">'+(z.ok?'✓':z.zuviel?'!':'')+'</span>'
    +(offen?'<span class="txt">'+esc(z.text)+'</span>':'<button class="hoer" data-hoer="'+k+'">🔊 Item '+(k+1)+'</button>')
    +(z.zuviel?'<small>too many in your basket</small>':'')
    +(!hoeren&&!z.ok?'<button class="wo" data-wo="'+z.id+'" aria-pressed="'+(G.target===z.id)+'" aria-label="Where is it?">?</button>':'')
    +'</li>';}).join('')
   +st.extra.map(e=>'<li class="extra"><span class="haken" aria-hidden="true">✗</span><span class="txt">'+esc(L.menge(welt.byId[e.id],e.n))+'</span><small>not on your list</small></li>').join('');
  bud.hidden=true;
  if(st.alleDa)$('zInfo').textContent='Follow the arrows to checkout 1.';
  if(st.alleDa&&!G.fertigGemeldet&&G.zustand==='laden'){G.fertigGemeldet=true;meldung(st.extra.length?'You\'ve got everything – but there is something in your basket that isn\'t on your list.':'You\'ve got everything! Go to checkout 1 and pay. 🛒',4000);ton('ok');}
  if(!st.alleDa)G.fertigGemeldet=false;
 }else if(G.auftrag){
  const st=L.budgetStand(welt,G.auftrag,G.korb);
  G.target=G.modus==='budget'&&st.gruppen.every(g=>g.ok)?'checkout':null;
  $('zTitel').textContent=G.auftrag.titel;
  $('zInfo').innerHTML='You\'ve got <b>'+L.betrag(G.auftrag.budget)+'</b>. Buy:';
  ul.innerHTML=st.gruppen.map(g=>'<li class="'+(g.ok?'ok':'')+'"><span class="haken" aria-hidden="true">'+(g.ok?'✓':'')+'</span><span class="txt">'+esc(g.en)
   +(g.ids.length?' <small>('+g.ids.map(id=>esc(welt.byId[id].schild)+(G.korb[id]>1?' ×'+G.korb[id]:'')).join(', ')+')</small>':'')+'</span></li>').join('')
   +st.extra.map(e=>'<li class="extra"><span class="haken" aria-hidden="true">✗</span><span class="txt">'+esc(L.menge(welt.byId[e.id],e.n))+'</span><small>not on your list</small></li>').join('');
  bud.hidden=false;
  const anteil=Math.min(1,st.summe/st.budget);
  bud.querySelector('span').style.width=(anteil*100)+'%';
  bud.classList.toggle('drueber',!st.imBudget);
  if(preisDuell()){const zA=$('zAufgabe');zA.innerHTML='<button id="pFertig" class="primaer">✔ We\'re done!</button>';$('pFertig').onclick=()=>preisFertig(G.duell.aktiv);}
  bud.querySelector('p').textContent=st.imBudget?'Spent: '+L.betrag(st.summe)+' · left: '+L.betrag(st.rest):'Too expensive! '+L.betrag(-st.rest)+' over your budget.';
 }
}
function vorlesen(){
 if(G.liste){const z=G.liste.map(e=>e.text);return sprich('Please buy '+aufzaehlen(z)+'.',0.85);}
 if(G.auftrag)return sprich(G.auftrag.titel+'. You have got '+L.betrag(G.auftrag.budget).replace('£','')+' pounds. Please buy '+aufzaehlen(G.auftrag.gruppen.map(g=>g.en))+'.',0.9);
 if(G.duell&&G.duell.ziel)return sprich(G.duell.typ==='kunde'?G.duell.ziel.sagt:'Please find '+G.duell.ziel.en+'.',0.85);
 const M=G.mission;
 if(M&&M.art==='rezept')return sprich(M.rezept.titel+'. '+M.rezept.text,0.85);
 if(M&&M.art==='wo')return sprich(M.frage,0.9);
 if(M&&M.art==='detektiv'&&M.raetsel)return sprich(M.raetsel.text,0.85);
 return false;
}

/* ---------------- Meldung ---------------- */
let meldUhr=null;
function meldung(text,ms){const m=$('meldung');if(!m)return;m.textContent=text;m.hidden=false;clearTimeout(meldUhr);meldUhr=setTimeout(()=>{m.hidden=true;},ms||2600);}

/* ---------------- Ware ansehen und nehmen ---------------- */
function oeffneWare(id){
 if(G.zustand!=='laden'&&G.zustand!=='frei'&&!(G.duell&&G.duell.phase==='suche'))return false;
 const w=welt.byId[id];if(!w)return false;
 G.ware={id,anz:1,de:false};
 zeichneWare();sfx('klick');
 return true;
}
function zeichneWare(){
 const box=$('ware'),a=G.ware;if(!box||!a)return;
 const w=welt.byId[a.id],farbe=L.ORTFARBE[w.ort],imKorb=G.korb[a.id]||0,name=!G.profi;
 const M=G.mission,waehlen=!!M&&(M.art==='detektiv'||(M.art==='wo'&&M.phase==='zeigen'));
 const frei=G.modus==='frei'||(!!M&&M.art==='wo'&&!waehlen),duell=(G.modus==='duell'&&!preisDuell())||waehlen;
 box.innerHTML='<button class="zu" id="wZu" aria-label="Close">✕</button>'
  +'<div class="w-kopf"><div class="w-bild" style="--a:'+w.farbe+';--b:'+w.akzent+'"><span aria-hidden="true">'+w.emo+'</span></div>'
  +'<div class="w-text"><span class="w-ort" style="--o:'+farbe+'" lang="en">'+esc(DAT.ORTE[w.ort].en)+'</span>'
  +(name?'<b class="w-name" lang="en">'+esc(L.gross(w.en))+'</b>':'<b class="w-name w-profi">What is it? <small>Pro mode: no name</small></b>')
  +'<span class="w-preis">'+(w.alt?'<span class="w-sale">SALE</span> <s>'+L.preis(w.alt)+'</s> ':'')+L.preis(w.p)+(w.menge?' <small lang="en">each</small>':'')+'</span>'
  +(name?'<span class="w-de">'+(a.de?esc(w.de):'<button id="wDe" class="link">In German?</button>')+'</span>':'')
  +'</div></div>'
  +(duell?'<div class="w-knoepfe"><button id="wNehmen" class="primaer gross">'+(waehlen?'✔ That\'s it!':'✔ We\'ll take it!')+'</button></div>'
   :frei?'<div class="w-knoepfe">'+(name?'<button id="wHoer" class="klein">🔊 Listen</button>':'')+'</div>'
   :'<div class="w-menge"><button id="wMinus" aria-label="one less">−</button><b id="wAnz">'+a.anz+'</b><button id="wPlus" aria-label="one more">+</button></div>'
    +'<div class="w-knoepfe">'+(name?'<button id="wHoer" class="klein">🔊</button>':'')+'<button id="wNehmen" class="primaer">Put in basket · '+L.preis(w.p*a.anz)+'</button></div>'
    +(imKorb?'<p class="w-info">Already in your basket: '+imKorb+'</p>':''));
 box.hidden=false;
 R?.preview(box.querySelector('.w-bild'),a.id);
 $('wZu').onclick=schliesseWare;
 if($('wDe'))$('wDe').onclick=()=>{a.de=true;zeichneWare();};
 if($('wHoer'))$('wHoer').onclick=()=>sprich(w.en);
 if($('wMinus'))$('wMinus').onclick=()=>{a.anz=Math.max(1,a.anz-1);zeichneWare();};
 if($('wPlus'))$('wPlus').onclick=()=>{a.anz=Math.min(6,a.anz+1);zeichneWare();};
 if($('wNehmen'))$('wNehmen').onclick=()=>waehlen?missionWahl(a.id):duell?duellWahl(a.id):nehmen(a.id,a.anz);
}
function schliesseWare(){G.ware=null;if($('ware'))$('ware').hidden=true;}
function nehmen(id,anz){
 if(G.zustand!=='laden'&&!(preisDuell()&&G.duell.phase==='suche'&&!G.split))return false;
 G.korb[id]=(G.korb[id]||0)+(anz||1);sfx(['dose','konserve','flachdose'].includes(welt.byId[id].form)?'tin':['tuete','sack'].includes(welt.byId[id].form)?'bag':'korb');
 G.zuletzt=(G.zuletzt||[]).filter(x=>x!==id).concat(id);
 schliesseWare();korbKnopf(true);zettel();
 if(!G.fertigGemeldet)meldung(L.gross(L.menge(welt.byId[id],anz||1))+' – in your basket.',1550);
 return true;
}
function korbKnopf(hupf){
 const k=$('korbKnopf');if(!k)return;
 k.hidden=G.modus==='frei'||(G.modus==='duell'&&!(preisDuell()&&!G.split))||G.modus==='wo'||G.modus==='detektiv';
 $('korbZahl').textContent=L.korbAnzahl(G.korb);$('korbSumme').textContent=L.betrag(L.korbSumme(welt,G.korb));
 const em=$('korbEmo');if(em){G.zuletzt=(G.zuletzt||[]).filter(id=>G.korb[id]);em.textContent=G.zuletzt.slice(-4).map(id=>welt.byId[id].emo).join('');}
 if(hupf){k.classList.remove('hupf');void k.offsetWidth;k.classList.add('hupf');}
}
function zeigeKorb(){
 const box=$('korb');if(!box)return;
 const z=Object.entries(G.korb).filter(([,n])=>n>0);
 box.innerHTML='<button class="zu" id="kZu" aria-label="Close">✕</button><h3>Your basket</h3>'
  +(z.length?'<ul class="k-liste">'+z.map(([id,n])=>{const w=welt.byId[id];return '<li><span class="k-emo" aria-hidden="true">'+w.emo+'</span><span class="k-name" lang="en">'+esc(L.menge(w,n))+'</span><span class="k-preis">'+L.betrag(w.p*n)+'</span>'
    +'<button data-weg="'+id+'" aria-label="put one back">−</button></li>';}).join('')+'</ul>'
    +'<p class="k-summe">Total: <b>'+L.betrag(L.korbSumme(welt,G.korb))+'</b></p>'
   :'<p class="k-leer">Your basket is empty. Tap something on a shelf.</p>')
  +'<p class="k-tipp">You pay at checkout 1, at the front next to the entrance.</p>';
 box.hidden=false;
 if(R)box.querySelectorAll('.k-emo').forEach((el,i)=>R.preview(el,z[i][0],false));
 $('kZu').onclick=()=>{box.hidden=true;};
 box.querySelectorAll('[data-weg]').forEach(b=>b.onclick=()=>{weglegen(b.dataset.weg);zeigeKorb();});
}
function weglegen(id){if(!G.korb[id])return false;G.korb[id]--;if(!G.korb[id])delete G.korb[id];korbKnopf();zettel();return true;}

/* ---------------- Kasse ---------------- */
function kasseOeffnen(trotzdem){
 if(G.zustand!=='laden')return false;
 if(!L.korbAnzahl(G.korb)){meldung('Your basket is empty.');return false;}
 const box=$('kasse');
 const fertig=G.liste?L.listeStand(welt,G.liste,G.korb).alleDa:L.budgetStand(welt,G.auftrag,G.korb).gruppen.every(g=>g.ok);
 if(!fertig&&!trotzdem){
  if(box){box.innerHTML='<div class="k-karte k-frage"><p class="k-gross">Something on your list is still missing.</p><p>Do you want to pay anyway?</p>'
   +'<p><button id="kWeiterSuchen" class="primaer">Keep shopping</button> <button id="kTrotzdem" class="zweit">Pay anyway</button></p></div>';
   box.hidden=false;$('kWeiterSuchen').onclick=()=>{box.hidden=true;};$('kTrotzdem').onclick=()=>kasseOeffnen(true);}
  return false;
 }
 const summe=L.korbSumme(welt,G.korb);
 const geld=DAT.GELD.slice();while(geld.reduce((a,b)=>a+b,0)<summe)geld.unshift(2000);
 G.kasse={geld,schritte:L.kassenSchritte(welt,summe),i:0,richtig:0,anzahl:0,summe,auswahl:[],gezahlt:0,wechsel:0,antwort:null};
 G.zustand='kasse';schliesseWare();if($('korb'))$('korb').hidden=true;
 musik('leise',true);
 const K=G.kasse;
 K.items=Object.entries(G.korb).flatMap(([id,n])=>Array(n).fill(id));K.scan=K.items[0];
 if(G.selfScan&&box){
  K.pending=true;
  box.innerHTML='<div class="k-karte"><h2>Self-checkout</h2><p id="scanCount" aria-live="polite"></p><div class="w-bild" id="scanItem"></div><button class="primaer" id="scanOne">Scan item</button> <button class="zweit" id="scanAll">Scan all</button></div>';
  box.hidden=false;
  let index=0,subtotal=0;
  const next=()=>{
   K.scan=K.items[index];
   $('scanCount').textContent=(index+1)+' / '+K.items.length+' · '+L.preis(subtotal);
   $('scanItem').textContent=welt.byId[K.scan].emo;R?.preview($('scanItem'),K.scan);
  };
  const scan=all=>{
   const n=all?K.items.length-index:1;sfx('scan',n);
   for(let j=0;j<n;j++)subtotal+=welt.byId[K.items[index++]].p;
   if(index<K.items.length)next();else{K.pending=false;kasseSchritt();}
  };
  $('scanOne').onclick=()=>scan(false);$('scanAll').onclick=()=>scan(true);next();return true;
 }
 if(motion?.matches)sfx('scan',1);
 kasseSchritt();
 return true;
}
function kasseSchritt(){
 const K=G.kasse,box=$('kasse');if(!K)return;
 const s=K.schritte[K.i];if(!s)return ende();
 if(s.art==='wechsel'){K.wechsel=K.gezahlt-K.summe;if(K.wechsel===0){s.sagt='Thank you. That\'s exactly right!';s.exakt=true;}else{s.sagt='Here\'s your change.';s.optionen=L.wechselOptionen(K.wechsel).map(L.betrag);s.richtig=L.betrag(K.wechsel);s.de='How much change do you get?';s.warum='You paid '+L.betrag(K.gezahlt)+' − '+L.betrag(K.summe)+' = '+L.betrag(K.wechsel);}}
 if(s.art==='geld'){s.sagt=K.schritte[K.i-1]?K.schritte[K.i-1].sagt:'That\'s '+L.betrag(K.summe)+', please.';}
 const bon=L.bon(welt,G.korb);
 const sagt=s.art==='frage'?(K.antwort||'…'):s.sagt;
 if(!box)return;
 box.innerHTML='<div class="k-buehne">'
  +(K.i===0&&!G.selfScan&&!motion?.matches?'<div class="k-band" aria-hidden="true"><div class="k-band-lauf"></div>'+K.items.slice(0,10).map((id,k)=>'<span style="--i:'+k+'">'+welt.byId[id].emo+'</span>').join('')+'<i class="k-scanner"></i></div>':'')
  +'<div class="k-display" aria-label="Till display"><div class="k-posten">'+bon.zeilen.map((z,k)=>'<div style="--i:'+k+'"><span>'+(z.n>1?z.n+'× ':'')+esc(z.name)+'</span><span>'+L.betrag(z.summe)+'</span></div>').join('')+'</div>'
  +'<div class="k-total"><span>TOTAL</span><b>'+L.betrag(K.summe)+'</b></div></div>'
  +'<div class="k-person"><div class="avatar" aria-hidden="true"><i class="haar"></i><i class="gesicht"></i><i class="koerper"></i></div><span class="k-schild">'+KASSIERERIN+'</span></div>'
  +'<div class="k-blase" lang="en"><p id="kSagt">'+esc(sagt)+'</p>'+(sagt&&sagt!=='…'?'<button id="kHoer" class="klein" aria-label="Listen">🔊</button>':'')+'</div>'
  +'</div><div class="k-aufgabe" id="kAufgabe"></div>'
  +'<p class="k-fort">Checkout · step '+(K.i+1)+' of '+K.schritte.length+'</p>';
 box.hidden=false;
 box.querySelectorAll('.k-band span').forEach((el,i)=>{
  if(R)R.preview(el,K.items[i],false);
  el.onanimationend=e=>{
   if(e.animationName!=='aufsBand'||G.kasse!==K||K.i||G.zustand!=='kasse')return;
   K.scan=K.items[i];sfx('piep');
   const beam=box.querySelector('.k-scanner');
   beam?.animate?.([{opacity:1},{opacity:.4}],{duration:170});
  };
 });
 if($('kHoer'))$('kHoer').onclick=()=>sprich(sagt);
 if(sagt&&sagt!=='…')sprich(sagt);
 const auf=$('kAufgabe');
 if(s.art==='geld')return geldAuswahl(auf);
 if(s.exakt){K.richtig++;K.anzahl++;auf.innerHTML='<p class="k-gut">The exact amount – no change. 👍</p><button id="kWeiter" class="primaer">Next</button>';$('kWeiter').onclick=weiterKasse;return;}
 const hinweis=s.art==='frage'?s.de:s.art==='wechsel'?s.de:'What do you say?';
 auf.innerHTML='<p class="k-hinweis">'+esc(hinweis)+'</p><div class="k-optionen" lang="en">'+s.optionen.map((o,k)=>'<button data-opt="'+k+'">'+esc(o)+'</button>').join('')+'</div><p id="kRueck" class="k-rueck" aria-live="polite"></p>';
 auf.querySelectorAll('[data-opt]').forEach(b=>b.onclick=()=>antworte(s.optionen[+b.dataset.opt]));
}
function antworte(text){
 const K=G.kasse;if(!K||K.pending)return false;const s=K.schritte[K.i];if(!s||s.beantwortet)return false;
 s.beantwortet=true;const ok=text===s.richtig;K.anzahl++;if(ok)K.richtig++;
 ton(ok?'ok':'no');
 const auf=$('kAufgabe');
 if(auf){auf.querySelectorAll('[data-opt]').forEach(b=>{const t=s.optionen[+b.dataset.opt];b.disabled=true;if(t===s.richtig)b.classList.add('richtig');else if(t===text)b.classList.add('falsch');});
  const r=$('kRueck');if(r)r.innerHTML=(ok?'<b class="k-gut">Right!</b> ':'<b class="k-schlecht">Not quite.</b> ')+esc(s.warum||'')+' <button id="kWeiter" class="primaer">Next</button>';
  if($('kWeiter'))$('kWeiter').onclick=weiterKasse;}
 if(s.art==='frage'){K.antwort=s.antwort;const p=$('kSagt');if(p)p.textContent=s.antwort;sprich(s.antwort);}
 return ok;
}
function weiterKasse(){const K=G.kasse;if(!K)return;K.i++;if(K.schritte[K.i]&&K.schritte[K.i].art!=='frage')K.antwort=null;kasseSchritt();}
const MUENZE=v=>v>=500?'schein s'+v:v>=100?'gold m'+v:v>=5?'silber m'+v:'kupfer m'+v;
function geldAuswahl(auf){
 const K=G.kasse;
 const zeichne=()=>{
  K.gezahlt=L.bezahlt({GELD:K.geld},K.auswahl);
  auf.innerHTML='<p class="k-hinweis">Pay <b>'+L.betrag(K.summe)+'</b>. Tap the notes and coins.</p>'
   +'<div class="geld">'+K.geld.map((v,i)=>K.auswahl.includes(i)?'<span class="platz"></span>':'<button class="'+MUENZE(v)+'" data-geld="'+i+'" aria-label="'+L.preis(v)+'">'+(v>=100?'£'+v/100:v+'p')+'</button>').join('')+'</div>'
   +'<div class="theke"><span>On the counter: <b>'+L.betrag(K.gezahlt)+'</b></span><div>'+K.auswahl.map(i=>'<button class="'+MUENZE(K.geld[i])+' klein-geld" data-zurueck="'+i+'" aria-label="'+L.preis(K.geld[i])+' – take back">'+(K.geld[i]>=100?'£'+K.geld[i]/100:K.geld[i]+'p')+'</button>').join('')+'</div></div>'
   +'<button id="kZahlen" class="primaer"'+(K.gezahlt<K.summe?' disabled':'')+'>'+(K.gezahlt<K.summe?L.betrag(K.summe-K.gezahlt)+' still missing':'Pay')+'</button>';
  auf.querySelectorAll('[data-geld]').forEach(b=>b.onclick=()=>{K.auswahl.push(+b.dataset.geld);sfx('muenze');zeichne();});
  auf.querySelectorAll('[data-zurueck]').forEach(b=>b.onclick=()=>{K.auswahl=K.auswahl.filter(i=>i!==+b.dataset.zurueck);zeichne();});
  $('kZahlen').onclick=bezahlen;
 };
 zeichne();
}
function bezahlen(){const K=G.kasse;if(!K||K.gezahlt<K.summe)return false;sfx('kasse');K.i++;kasseSchritt();return true;}
/* Fuer Tests und Tastatur: passend oder mit dem 10-Pfund-Schein zahlen */
function zahleMit(indizes){const K=G.kasse;if(!K)return false;K.auswahl=indizes.slice();K.gezahlt=L.bezahlt({GELD:K.geld},K.auswahl);return bezahlen();}

/* ---------------- Ergebnis und Kassenbon ---------------- */
function auswerten(){
 const K=G.kasse,kasse=K&&K.anzahl?K.richtig/K.anzahl:0;
 let einkauf=0,sparsam=true,info={};
 if(G.liste){const st=L.listeStand(welt,G.liste,G.korb);
  const pkt=st.zeilen.filter(z=>z.ok).length-0.5*st.extra.reduce((a,e)=>a+e.n,0);
  einkauf=Math.max(0,pkt)/st.zeilen.length;info.liste=st;}
 if(G.auftrag){const st=L.budgetStand(welt,G.auftrag,G.korb);
  einkauf=st.gruppen.filter(g=>g.ok).length/st.gruppen.length-0.15*st.extra.length;
  if(!st.imBudget)einkauf*=0.5;einkauf=Math.max(0,einkauf);
  sparsam=st.imBudget&&st.summe<=st.min+0.35*(st.budget-st.min);
  info.budget=st;info.vergleiche=L.vergleiche(welt,st);}
 let s=L.sterne(0.6*einkauf+0.4*kasse);
 if(G.auftrag){if(!info.budget.imBudget)s=1;else if(!sparsam)s=Math.min(s,2);}
 return {einkauf,kasse,sterne:s,sparsam,...info,richtig:K?K.richtig:0,anzahl:K?K.anzahl:0};
}
function ende(){
 if(window.speechSynthesis)try{speechSynthesis.cancel();}catch(e){}
 const E=auswerten();G.ergebnis=E;G.zustand='ende';
 musik('stop');if(E.sterne===3)sfx('fanfare');
 const d=laden();d.best=d.best||{};const alt=d.best[G.modus]||0;if(E.sterne>alt)d.best[G.modus]=E.sterne;d.einkaeufe=(d.einkaeufe||0)+1;sichern(d);
 $('kasse').hidden=true;
 const o=$('over');if(!o)return;
 const bon=L.bon(welt,G.korb),K=G.kasse,datum=new Date();
 let einkauf='';
 if(E.liste)einkauf='<ul class="e-liste">'+E.liste.zeilen.map(z=>'<li class="'+(z.ok?'ok':'nein')+'"><span>'+(z.ok?'✓':'✗')+'</span><span lang="en">'+esc(z.text)+'</span>'+(z.ok?'':'<small>'+(z.hat?'in your basket: '+z.hat:'missing')+'</small>')+'</li>').join('')
  +E.liste.extra.map(e=>'<li class="nein"><span>✗</span><span lang="en">'+esc(L.menge(welt.byId[e.id],e.n))+'</span><small>not on your list</small></li>').join('')+'</ul>';
 if(E.budget)einkauf='<p class="e-budget '+(E.budget.imBudget?'gut':'schlecht')+'">'+(E.budget.imBudget?'You stayed in your budget: ':'Over your budget: ')+L.betrag(E.budget.summe)+' of '+L.betrag(E.budget.budget)
  +(E.sparsam&&E.budget.imBudget?' – very thrifty! 💚':E.budget.imBudget?' – you could buy cheaper things.':'')+'</p>'
  +'<ul class="e-liste">'+E.budget.gruppen.map(g=>'<li class="'+(g.ok?'ok':'nein')+'"><span>'+(g.ok?'✓':'✗')+'</span><span lang="en">'+esc(g.en)+'</span></li>').join('')+'</ul>'
  +(E.vergleiche.length?'<h3>Cheaper or the cheapest?</h3><ul class="e-saetze" lang="en">'+E.vergleiche.map(v=>'<li class="'+(v.gut?'gut':'')+'">'+(v.gut?'👍 ':'💡 ')+esc(v.text)+'</li>').join('')+'</ul>':'');
 o.innerHTML='<div class="e-kopf"><h1 tabindex="-1">'+(E.sterne===3?'Brilliant!':E.sterne===2?'Well done!':'Good try!')+'</h1>'
  +'<p class="e-sterne" aria-label="'+E.sterne+' of 3 stars">'+'★'.repeat(E.sterne)+'<span>'+'★'.repeat(3-E.sterne)+'</span></p></div>'
  +'<div class="e-raster"><div class="e-karten">'
  +'<section class="e-karte"><h2>'+(G.auftrag?esc(G.auftrag.titel):'Your shopping list')+'</h2>'+einkauf+'</section>'
  +'<section class="e-karte"><h2>At the checkout</h2><p>'+E.richtig+' of '+E.anzahl+' answers right.</p></section>'
  +'<section class="e-karte e-aktion"><label>Your name for the receipt <input id="bonName" type="text" maxlength="30" value="'+esc(G.name)+'" placeholder="First name"></label>'
  +'<p class="e-knoepfe"><button id="bonDruck" class="zweit">🖨 Print</button> <button id="bonBild" class="zweit">💾 Save as picture</button></p>'
  +'<p class="e-knoepfe"><button id="nochmal" class="primaer">Play again</button> <button id="zumMenu" class="zweit">Menu</button></p></section></div>'
  +'<div class="bon" id="bon" lang="en">'+bonHtml(bon,K,datum,E)+'</div></div>';
 zeige('over');
 const nameFeld=$('bonName');
 nameFeld.oninput=()=>{G.name=nameFeld.value.trim();const n=$('bonKunde');if(n)n.textContent=G.name||'________________';const d2=laden();d2.einst=d2.einst||{};d2.einst.name=G.name;sichern(d2);if($('name'))$('name').value=G.name;};
 $('bonDruck').onclick=()=>{try{window.print();}catch(e){}};
 $('bonBild').onclick=()=>bonSpeichern(bon,K,datum,E);
 $('nochmal').onclick=()=>start(G.modus);$('zumMenu').onclick=menu;
 if(E.sterne===3)konfetti(o);
 o.querySelector('h1').focus();
}
const zeit=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear()+'  '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
function aufgabeName(){return G.modus==='hoeren'?'Listen and shop':G.modus==='budget'?'Budget: '+G.auftrag.titel:'Shopping list';}
function bonHtml(bon,K,datum,E){
 return '<p class="b-laden">'+esc(DAT.laden)+'</p><p class="b-klein">'+esc(DAT.adresse)+'</p><p class="b-klein">'+zeit(datum)+' · Till 1 · '+KASSIERERIN+'</p><hr>'
  +bon.zeilen.map(z=>'<div class="b-zeile"><span>'+(z.n>1?z.n+' x ':'')+esc(z.name.toUpperCase())+(z.n>1?'<small> @ '+L.betrag(z.einzel)+'</small>':'')+'</span><span>'+L.betrag(z.summe)+'</span></div>').join('')
  +'<hr><div class="b-zeile b-total"><span>TOTAL</span><span>'+L.betrag(bon.summe)+'</span></div>'
  +'<div class="b-zeile"><span>CASH</span><span>'+L.betrag(K?K.gezahlt:0)+'</span></div><div class="b-zeile"><span>CHANGE</span><span>'+L.betrag(K?Math.max(0,K.gezahlt-bon.summe):0)+'</span></div><hr>'
  +'<p class="b-klein">'+esc(aufgabeName())+'</p><p class="b-sterne">'+'★'.repeat(E.sterne)+'☆'.repeat(3-E.sterne)+'</p>'
  +'<p class="b-klein">Checkout talk: '+E.richtig+'/'+E.anzahl+'</p>'
  +'<p class="b-kunde">Customer: <span id="bonKunde">'+esc(G.name||'________________')+'</span></p>'
  +'<div class="b-code" aria-hidden="true"></div><p class="b-danke">Thank you for shopping<br>at '+esc(DAT.laden)+'!</p>';
}
function bonSpeichern(bon,K,datum,E){
 const c=document.createElement('canvas'),zeilen=bon.zeilen.length,Wd=420,H=520+zeilen*30;c.width=Wd*2;c.height=H*2;
 const g=c.getContext&&c.getContext('2d');if(!g)return false;
 g.scale(2,2);g.fillStyle='#FFFDF7';g.fillRect(0,0,Wd,H);
 const mono='"JetBrains Mono", ui-monospace, Menlo, monospace';
 let y=46;const mitte=(t,f)=>{g.font=f;g.textAlign='center';g.fillText(t,Wd/2,y);};
 g.fillStyle='#1D2A33';mitte(DAT.laden.toUpperCase(),'800 26px '+mono);y+=24;
 mitte(DAT.adresse,'400 13px '+mono);y+=20;mitte(zeit(datum)+' · Till 1 · '+KASSIERERIN,'400 13px '+mono);y+=18;
 const strich=()=>{g.setLineDash([4,4]);g.strokeStyle='#888';g.beginPath();g.moveTo(24,y);g.lineTo(Wd-24,y);g.stroke();g.setLineDash([]);y+=26;};
 strich();
 const zeile=(l,r,f)=>{g.font=f||'500 15px '+mono;g.textAlign='left';g.fillText(l,28,y);g.textAlign='right';g.fillText(r,Wd-28,y);y+=30;};
 for(const z of bon.zeilen)zeile((z.n>1?z.n+' x ':'')+z.name.toUpperCase(),L.betrag(z.summe));
 strich();zeile('TOTAL',L.betrag(bon.summe),'800 19px '+mono);zeile('CASH',L.betrag(K?K.gezahlt:0));zeile('CHANGE',L.betrag(K?Math.max(0,K.gezahlt-bon.summe):0));strich();
 mitte(aufgabeName(),'600 14px '+mono);y+=34;g.fillStyle='#E0A100';mitte('★'.repeat(E.sterne)+'☆'.repeat(3-E.sterne),'400 30px sans-serif');y+=28;
 g.fillStyle='#1D2A33';mitte('Checkout talk: '+E.richtig+'/'+E.anzahl,'400 13px '+mono);y+=30;
 mitte('Customer: '+(G.name||'________________'),'700 16px '+mono);y+=28;
 for(let i=0;i<60;i++){const b=(i*7919)%5;g.fillRect(70+i*4.6,y,b>2?3:1.5,46);}y+=76;
 mitte('Thank you for shopping','400 14px '+mono);y+=20;mitte('at '+DAT.laden+'!','400 14px '+mono);
 try{const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='receipt'+(G.name?'-'+G.name.replace(/[^\wäöüÄÖÜß-]+/g,'_'):'')+'.png';document.body.append(a);a.click();a.remove();}catch(e){return false;}
 return true;
}
function konfetti(host){
 const farben=['#E9573F','#F6BB42','#8CC152','#3BAFDA','#D770AD'];
 for(let i=0;i<40;i++){const s=document.createElement('i');s.className='konfetti';s.style.left=(Math.random()*100)+'%';s.style.background=farben[i%5];
  s.style.animationDelay=(Math.random()*0.6)+'s';s.style.setProperty('--dx',(Math.random()*160-80)+'px');host.append(s);setTimeout(()=>s.remove(),3200);}
}

/* ---------------- Aufgaben 4-6: Recipe mission, Where is ...?, Price detective ---------------- */
const MISSIONEN=['rezept','wo','detektiv'],RUNDEN=5;
function missionStart(art,rnd){
 rnd=rnd||Math.random;const d=laden();
 if(art==='rezept'){const wahl=DAT.REZEPTE.filter(r=>r.id!==d.letztesRezept);const r=wahl[Math.floor(rnd()*wahl.length)];d.letztesRezept=r.id;sichern(d);
  G.mission={art,rezept:r};}
 else{G.mission={art,nr:0,punkte:0,max:art==='wo'?RUNDEN*3:RUNDEN*2,log:[],erledigt:[],rnd};missionRunde();}
}
function missionRunde(){
 const M=G.mission,rnd=M.rnd;
 if(M.art==='wo'){
  let ziel;do{ziel=welt.waren[Math.floor(rnd()*welt.waren.length)];}while(M.erledigt.includes(ziel.id)||M.erledigt.some(id=>welt.byId[id].ort===ziel.ort)&&M.erledigt.length<6);
  M.ziel=ziel;M.kunde=DAT.KUNDEN[M.nr%DAT.KUNDEN.length];M.frage=L.kundenFrage(welt,ziel.id);M.wahl=L.lageOptionen(welt,ziel.id,rnd);
  M.phase='frage';M.rueck='';M.eintrag={frage:M.frage,richtig:M.wahl.richtig,antwort:false,gezeigt:false};
 }else{
  M.raetsel=L.raetsel(welt,rnd,M.erledigt);M.versuche=0;M.rueck='';M.eintrag={text:M.raetsel.text,id:M.raetsel.id,punkte:0};
 }
 zettel();
}
function missionZettel(){
 const M=G.mission,zA=$('zAufgabe');
 if(M.art==='rezept'){
  $('zTitel').textContent=M.rezept.emo+' '+M.rezept.titel;
  $('zInfo').textContent='Read the recipe. What do you need? Put all the ingredients in your basket.';
  const n=L.korbAnzahl(G.korb);
  zA.innerHTML='<p class="m-text" lang="en">'+esc(M.rezept.text)+'</p><p class="m-stand">In your basket: <b>'+n+'</b> '+(n===1?'thing':'things')+'</p><button id="mKochen" class="primaer">🍳 Done – let\'s cook!</button>';
  $('mKochen').onclick=kochen;
 }else if(M.art==='wo'){
  $('zTitel').textContent='Where is …? · '+(M.nr+1)+'/'+RUNDEN;
  $('zInfo').textContent=M.phase==='frage'?'You work in the shop. What do you say?':'Show '+M.kunde.name+' the product: go there and tap it.';
  zA.innerHTML='<div class="m-kunde"><span class="m-emo" aria-hidden="true">'+M.kunde.emo+'</span><p lang="en"><small>'+esc(M.kunde.name)+'</small>„'+esc(M.frage)+'“</p></div>'
   +(M.phase==='frage'?'<div class="m-optionen" lang="en">'+M.wahl.optionen.map((o,k)=>'<button data-mopt="'+k+'">'+esc(o)+'</button>').join('')+'</div>'
    :'<p class="m-rueck">'+M.rueck+'</p><p lang="en" class="m-zeig">Show '+M.kunde.sie+' the '+esc(M.ziel.schild.toLowerCase())+'!</p><button id="mWeiter" class="klein">Skip →</button>');
  zA.querySelectorAll('[data-mopt]').forEach(b=>b.onclick=()=>woAntwort(M.wahl.optionen[+b.dataset.mopt]));
  if($('mWeiter'))$('mWeiter').onclick=missionWeiter;
 }else{
  $('zTitel').textContent='Price detective · '+(M.nr+1)+'/'+RUNDEN;
  $('zInfo').textContent='Read the riddle, compare the price tags and tap the right product.';
  zA.innerHTML='<p class="m-text m-raetsel" lang="en">🔍 '+esc(M.raetsel.text)+'</p>'+(M.rueck?'<p class="m-rueck">'+M.rueck+'</p>':'')
   +'<p class="m-stand">'+(M.versuche?'One more try.':'Two tries.')+' Points: <b>'+M.punkte+'</b></p>';
 }
}
function woAntwort(text){
 const M=G.mission;if(!M||M.art!=='wo'||M.phase!=='frage')return false;
 const ok=text===M.wahl.richtig;if(ok){M.punkte+=2;M.eintrag.antwort=true;}ton(ok?'ok':'no');
 M.rueck=ok?'<b class="k-gut">Right!</b>':'<b class="k-schlecht">Not quite.</b> The right answer is: <span lang="en">'+esc(M.wahl.richtig)+'</span>';
 M.phase='zeigen';sprich(M.wahl.richtig);zettel();return ok;
}
function missionWahl(id){
 const M=G.mission;if(!M)return false;schliesseWare();
 const w=welt.byId[id];
 if(M.art==='wo'){
  if(M.phase!=='zeigen')return false;
  if(id===M.ziel.id){M.punkte+=1;M.eintrag.gezeigt=true;ton('ok');meldung(M.kunde.emo+' „Thank you so much!“',2600);sprich('Thank you so much!');missionWeiter();return true;}
  ton('no');meldung('„No, that\'s '+w.en+'. Can you look again?“',3200);return false;
 }
 if(M.art==='detektiv'){
  if(id===M.raetsel.id){const p=M.versuche?1:2;M.punkte+=p;M.eintrag.punkte=p;ton('ok');meldung('🔍 Yes! It\'s '+w.en+'. Great detective work!',3000);missionWeiter();return true;}
  M.versuche++;ton('no');
  if(M.versuche>=2){meldung('Sorry, no. The answer was: '+L.gross(welt.byId[M.raetsel.id].en)+'.',3600);missionWeiter();return false;}
  M.rueck='<span lang="en">No – that\'s '+esc(w.en)+' ('+L.preis(w.p)+').</span> Read the riddle again.';zettel();return false;
 }
 return false;
}
function missionWeiter(){
 const M=G.mission;if(!M)return false;
 M.log.push(M.eintrag);M.erledigt.push(M.art==='wo'?M.ziel.id:M.raetsel.id);M.nr++;
 if(M.nr>=RUNDEN)return missionEnde();
 missionRunde();if(M.art==='wo')setTimeout(vorlesen,500);return true;
}
function kochen(){
 if(!L.korbAnzahl(G.korb)){meldung('Your basket is empty.');return false;}
 return missionEnde();
}
function markiere(text,zutaten){
 let h=esc(text);
 for(const z of zutaten){const re=new RegExp('\\b('+z.wort.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')\\b','i');h=h.replace(re,'<mark class="'+(z.ok?'ok':'nein')+'">$1</mark>');}
 return h;
}
function missionEnde(){
 if(window.speechSynthesis)try{speechSynthesis.cancel();}catch(e){}
 const M=G.mission;schliesseWare();
 let anteil,inhalt;
 if(M.art==='rezept'){
  const st=L.rezeptStand(welt,M.rezept,G.korb);anteil=st.anteil;M.stand=st;
  inhalt='<section class="e-karte"><h2>'+M.rezept.emo+' '+esc(M.rezept.titel)+' <small>('+esc(M.rezept.de)+')</small></h2>'
   +'<ul class="e-liste">'+st.zutaten.map(z=>'<li class="'+(z.ok?'ok':'nein')+'"><span>'+(z.ok?'✓':'✗')+'</span><span lang="en">'+esc(welt.byId[z.id].en)+'</span><small>'+(z.ok?'✓':'missing')+'</small></li>').join('')
   +st.extra.map(e=>'<li class="nein"><span>✗</span><span lang="en">'+esc(L.menge(welt.byId[e.id],e.n))+'</span><small>not in the recipe</small></li>').join('')+'</ul>'
   +'<h3>The recipe</h3><p class="e-rezept" lang="en">'+markiere(M.rezept.text,st.zutaten)+'</p></section>';
 }else if(M.art==='wo'){
  anteil=M.punkte/M.max;
  inhalt='<section class="e-karte"><h2>Where is …? · '+M.punkte+' / '+M.max+' points</h2><ul class="e-saetze" lang="en">'
   +M.log.map(e=>'<li class="'+(e.antwort&&e.gezeigt?'gut':'')+'"><b>'+esc(e.frage)+'</b><br>'+esc(e.richtig)+'<br><small lang="de">'+(e.antwort?'✓ answer':'✗ answer')+' · '+(e.gezeigt?'✓ shown':'✗ not shown')+'</small></li>').join('')+'</ul></section>';
 }else{
  anteil=M.punkte/M.max;
  inhalt='<section class="e-karte"><h2>Price detective · '+M.punkte+' / '+M.max+' points</h2><ul class="e-saetze" lang="en">'
   +M.log.map(e=>'<li class="'+(e.punkte?'gut':'')+'">'+esc(e.text)+'<br><b>→ '+esc(L.gross(welt.byId[e.id].en))+' ('+L.preis(welt.byId[e.id].p)+')</b> <small lang="de">'+(e.punkte===2?'✓ first try':e.punkte===1?'✓ second try':'✗')+'</small></li>').join('')+'</ul></section>';
 }
 const st=L.sterne(anteil);G.ergebnis={sterne:st,anteil};G.zustand='ende';
 musik('stop');if(st===3)sfx('fanfare');
 const d=laden();d.best=d.best||{};if(st>(d.best[G.modus]||0))d.best[G.modus]=st;d.einkaeufe=(d.einkaeufe||0)+1;sichern(d);
 const o=$('over');if(!o)return true;
 o.innerHTML='<div class="e-kopf"><h1 tabindex="-1">'+(st===3?'Brilliant!':st===2?'Well done!':'Good try!')+'</h1>'
  +'<p class="e-sterne" aria-label="'+st+' of 3 stars">'+'★'.repeat(st)+'<span>'+'★'.repeat(3-st)+'</span></p></div>'
  +'<div class="e-einzeln">'+inhalt+'<p class="e-knoepfe mitte"><button id="nochmal" class="primaer">Play again</button> <button id="zumMenu" class="zweit">Menu</button></p></div>';
 zeige('over');$('nochmal').onclick=()=>start(G.modus);$('zumMenu').onclick=menu;
 if(st===3)konfetti(o);o.querySelector('h1').focus();
 return true;
}

/* ---------------- Mitarbeiterin Jess ansprechen ----------------
   Man waehlt, was man sucht, dann die richtige Frage; Jess antwortet mit
   der Lage im Laden (lageSatz). Nicht im Duell und nicht in den Rollen-
   spielen "Where is ...?" und "Price detective". */
const PERSONAL_NAME='Jess';
const fragenErlaubt=()=>(G.zustand==='laden'||G.zustand==='frei')&&!['wo','detektiv','duell'].includes(G.modus)&&!G.split;
function gesuchteWaren(){
 let ids=[];
 if(G.liste)ids=L.listeStand(welt,G.liste,G.korb).zeilen.filter(z=>!z.ok).map(z=>z.id);
 else if(G.auftrag)ids=L.budgetStand(welt,G.auftrag,G.korb).gruppen.filter(g=>!g.ok).flatMap(g=>g.aus);
 else if(G.mission&&G.mission.art==='rezept')ids=G.mission.rezept.zutaten.map(z=>z[0]).filter(id=>!G.korb[id]);
 if(ids.length<4){const rest=L.mischen(welt.waren.map(w=>w.id).filter(id=>!ids.includes(id)),Math.random);ids=ids.concat(rest.slice(0,6-ids.length));}
 return [...new Set(ids)].slice(0,6);
}
function fragenOeffnen(){
 if(!fragenErlaubt()||!L.nahBeiPersonal(welt,G.p))return false;
 schliesseWare();G.frage={phase:'was',waren:gesuchteWaren()};
 sprich('Hi! Can I help you?');zeichneFrage();return true;
}
function zeichneFrage(){
 const box=$('frag'),F=G.frage;if(!box||!F)return;
 const kopf='<div class="k-buehne f-buehne"><div class="k-person"><div class="avatar" aria-hidden="true"><i class="haar"></i><i class="gesicht"></i><i class="koerper"></i></div><span class="k-schild">'+PERSONAL_NAME+'</span></div>'
  +'<div class="k-blase" lang="en"><p id="fSagt">'+esc(F.sagt||'Hi! Can I help you?')+'</p><button id="fHoer" class="klein" aria-label="Listen">🔊</button></div></div>';
 let unten='';
 if(F.phase==='was')unten='<p class="k-hinweis">What are you looking for?</p><div class="k-optionen f-waren" lang="en">'
  +F.waren.map(id=>'<button data-fware="'+id+'"><span aria-hidden="true">'+welt.byId[id].emo+'</span> '+esc(welt.byId[id].schild.toLowerCase())+'</button>').join('')
  +'<button data-fware="">No, thanks. I\'m just looking.</button></div>';
 else if(F.phase==='wie')unten='<p class="k-hinweis">How do you ask?</p><div class="k-optionen" lang="en">'+F.formen.optionen.map((o,k)=>'<button data-fform="'+k+'">'+esc(o)+'</button>').join('')+'</div>';
 else unten='<p class="k-rueck">'+F.rueck+'</p><p><button id="fNochmal" class="zweit">Ask something else</button> <button id="fZu" class="primaer">Thank you!</button></p>';
 box.innerHTML='<div class="k-karte f-karte"><button class="zu" id="fX" aria-label="Close">✕</button>'+kopf+'<div class="k-aufgabe">'+unten+'</div></div>';
 box.hidden=false;
 $('fX').onclick=fragenZu;$('fHoer').onclick=()=>sprich(F.sagt||'Hi! Can I help you?');
 box.querySelectorAll('[data-fware]').forEach(b=>b.onclick=()=>fragenWas(b.dataset.fware));
 box.querySelectorAll('[data-fform]').forEach(b=>b.onclick=()=>fragenWie(F.formen.optionen[+b.dataset.fform]));
 if($('fNochmal'))$('fNochmal').onclick=()=>{G.frage={phase:'was',waren:gesuchteWaren(),sagt:'Anything else?'};sprich('Anything else?');zeichneFrage();};
 if($('fZu'))$('fZu').onclick=()=>{sprich('You\'re welcome! Have a nice day!');fragenZu();};
}
function fragenWas(id){
 const F=G.frage;if(!F||F.phase!=='was')return false;
 if(!id){sprich('OK, no problem!');fragenZu();return true;}
 F.id=id;F.formen=L.frageFormen(welt,id);F.phase='wie';zeichneFrage();return true;
}
function fragenWie(text){
 const F=G.frage;if(!F||F.phase!=='wie')return false;
 const ok=text===F.formen.richtig,lage=L.lageSatz(welt,F.id);
 F.sagt=(ok?'':'Sorry? Oh, you mean: „'+F.formen.richtig+'“ ')+lage;
 F.rueck=ok?'<b class="k-gut">Well asked! 👍</b>':'<b class="k-schlecht">Better:</b> <span lang="en">'+esc(F.formen.richtig)+'</span>';
 F.phase='antwort';F.ok=ok;ton(ok?'ok':'no');sprich(ok?lage:F.formen.richtig+' '+lage);zeichneFrage();return ok;
}
function fragenZu(){G.frage=null;if($('frag'))$('frag').hidden=true;}

/* ---------------- Team-Duell ----------------
   Drei Arten (Auswahl "Duel type"):
     finden  Find it: eine bestimmte Ware finden, dann Bonusfrage
     kunde   Customer service: ein Anliegen, jede passende Ware zaehlt
     preis   Price war: Einkauf mit Budget - alles da und am guenstigsten gewinnt
   Abwechselnd (ein Team ist dran) oder mit zwei Controllern im Splitscreen. */
const preisDuell=()=>!!(G.duell&&G.duell.typ==='preis');
function duellStart(rnd){
 rnd=rnd||Math.random;
 const n=+($('runden')?$('runden').value:4)||4,frist=+($('frist')?$('frist').value:90)||90;
 const typ=($('duellArt')&&$('duellArt').value)||'finden';
 const namen=[($('team1')&&$('team1').value.trim())||'Team Red',($('team2')&&$('team2').value.trim())||'Team Blue'];
 const aufgaben=typ==='kunde'?L.wuensche(welt,2*n,rnd):typ==='preis'?L.mischen(DAT.BUDGET,rnd).concat(L.mischen(DAT.BUDGET,rnd)).slice(0,n):L.duellAufgaben(welt,2*n,rnd);
 G.duell={typ,teams:namen.map(name=>({name,punkte:0})),runden:n,frist:typ==='preis'?Math.max(120,Math.round(frist*1.5)):frist,rest:frist,
  hoeren:typ!=='preis'&&!!($('duellHoeren')&&$('duellHoeren').checked),aufgaben,nr:0,phase:'ansage',ziel:null,letzte:null,rnd,aktiv:0,split:false,koerbe:[{},{}],stapel:[[],[]],fertig:[false,false]};
 if($('duellSplit')&&$('duellSplit').checked){
  if(padLesen().length>=2){G.split=true;G.duell.split=true;G.p.x=4.3;G.p2={x:5.7,z:welt.START.z,yaw:welt.START.yaw,pitch:0};G.sperre=[0,0];G.hover2=null;}
  else meldung('Split screen needs two connected controllers (press a button on each). The teams will take turns instead.',6000);
 }
 document.body.classList.toggle('split',G.split);
 document.body.dataset.duell=typ;
 duellAnzeige();duellAnsage();
}
/* Wie viele Zuege gibt es, und welcher Auftrag gehoert zu Zug nr? */
const duellZuege=D=>D.typ==='preis'?(D.split?D.runden:2*D.runden):2*D.runden;
const duellAuftrag=(D,nr)=>D.typ==='preis'&&!D.split?D.aufgaben[Math.floor(nr/2)]:D.aufgaben[nr];
const rundeText=D=>D.split?'Round '+(D.nr+1)+' of '+duellZuege(D):'Round '+(Math.floor(D.nr/2)+1)+' of '+D.runden;
function passt(D,id){return D.typ==='kunde'?D.ziel.aus.includes(id):D.ziel.id===id;}
function auftragHtml(D,kurz){
 if(D.typ==='kunde')return D.hoeren?'🎧 Listen to the customer!':(kurz?'':'<span class="a-kunde">'+D.ziel.wer+'</span> ')+'„'+esc(D.ziel.sagt)+'“'+(kurz?'':'<br><small>Find something that helps '+esc(D.ziel.name)+'!</small>');
 if(D.typ==='preis')return esc(D.ziel.titel)+' · '+L.betrag(D.ziel.budget)+(kurz?': '+D.ziel.gruppen.map(g=>esc(g.en)).join(' · '):'<br><small>Buy: '+D.ziel.gruppen.map(g=>esc(g.en)).join(' · ')+'</small><br><small>Everything on the list, and spend as little as you can!</small>');
 return D.hoeren?'🎧 Listen carefully!':'Find '+esc(D.ziel.en)+'!';
}
function duellAnzeige(){
 const D=G.duell;if(!D)return;
 document.querySelectorAll('#duell .d-team').forEach(el=>{const t=D.teams[+el.dataset.team];el.querySelector('.d-name').textContent=t.name;el.querySelector('.d-punkte').textContent=t.punkte;el.classList.toggle('dran',!D.split&&+el.dataset.team===D.nr%2);});
 D.teams.forEach((t,i)=>{const n=$('halbName'+i);if(!n)return;
  if(D.typ==='preis'&&D.split&&D.ziel){const st=L.budgetStand(welt,D.ziel,D.koerbe[i]);n.textContent=t.name+' · '+L.betrag(st.summe)+' / '+L.betrag(D.ziel.budget)+' · '+st.gruppen.filter(g=>g.ok).length+'/'+st.gruppen.length+(D.fertig[i]?' ✔':'');}
  else n.textContent=t.name;});
 $('dUhr').textContent=Math.ceil(D.rest);$('dUhr').classList.toggle('knapp',D.phase==='suche'&&D.rest<=15);
 $('dRunde').textContent=rundeText(D).replace(' of ','/');
 const a=$('dAuftrag');
 if(a){const zeigen=D.phase==='suche'&&!(D.typ==='preis'&&!D.split);a.hidden=!zeigen;
  if(zeigen)a.innerHTML=D.hoeren?'<button id="dHoer" class="klein">🔊 Listen again</button>':auftragHtml(D,true)+(D.typ==='preis'?'<small class="d-tipp"> ✕/A take · ○/B put back · □/X done</small>':'');
  if($('dHoer'))$('dHoer').onclick=vorlesen;}
}
function duellAnsage(){
 const D=G.duell,box=$('ansage');D.phase='ansage';D.ziel=duellAuftrag(D,D.nr);D.rest=D.frist;
 D.aktiv=D.split?null:D.nr%2;G.zustand='duell';
 if(D.typ==='preis'){D.koerbe=[{},{}];D.stapel=[[],[]];D.fertig=[false,false];G.auftrag=D.ziel;G.korb=D.split?{}:D.koerbe[D.aktiv];}
 const teamName=D.split?D.teams.map(t=>t.name).join(' vs '):D.teams[D.aktiv].name;
 if(box){box.innerHTML='<div class="a-karte"><p class="a-runde">'+rundeText(D)+'</p><p class="a-team">'+esc(teamName)+'</p>'
  +'<p class="a-auftrag" lang="en">'+auftragHtml(D,false)+'</p>'
  +(D.hoeren?'<p><button id="aHoer" class="zweit">🔊 Listen</button></p>':'')
  +'<button id="aLos" class="primaer gross">Go! ⏱ '+D.frist+' s</button></div>';
  box.hidden=false;$('aLos').onclick=duellLos;if($('aHoer'))$('aHoer').onclick=vorlesen;}
 if(D.hoeren)setTimeout(vorlesen,1500);
 sfx('gong');duellAnzeige();zettel();korbKnopf();
}
function duellLos(){const D=G.duell;if(!D||D.phase!=='ansage')return false;D.phase='suche';$('ansage').hidden=true;duellAnzeige();zettel();korbKnopf();return true;}
function duellWahl(id){
 const D=G.duell;if(!D||D.phase!=='suche'||D.typ==='preis')return false;
 schliesseWare();
 if(passt(D,id)){const p=L.duellPunkte(D.rest,D.frist);D.teams[D.aktiv].punkte+=p;D.letzte={ok:true,punkte:p,id};ton('ok');
  if(D.typ==='kunde'){sprich('Oh, thank you! That\'s perfect.');}
  duellBonus();}
 else{D.letzte={ok:false,punkte:0,id};ton('no');duellErgebnis();}
 return true;
}
function duellBonus(){
 const D=G.duell,box=$('ansage');D.phase='bonus';
 const K=DAT.KASSE,arten=['gruss','tuete','frage','bon','tschuess'],art=arten[Math.floor(D.rnd()*arten.length)],v=K[art][Math.floor(D.rnd()*K[art].length)];
 const opt=L.mischen(v.ant,D.rnd);D.bonus={richtig:v.ant[0],warum:v.warum};
 if(box){box.innerHTML='<div class="a-karte">'+(D.split?'<p class="a-team t'+D.aktiv+'">'+esc(D.teams[D.aktiv].name)+'</p><p class="a-nur">🎮 Only '+esc(D.teams[D.aktiv].name)+' can answer.</p>':'')+'<p class="a-gut">✔ Right! +'+D.letzte.punkte+'</p>'
  +(D.typ==='kunde'?'<p lang="en">'+D.ziel.wer+' „Thank you! '+esc(L.gross(welt.byId[D.letzte.id].en))+' is perfect.“</p>':'')
  +'<p class="a-runde">Bonus question: +50</p>'
  +(art==='frage'?'<p class="a-de">'+esc(v.de)+'</p>':'<p class="a-auftrag" lang="en">„'+esc(v.sagt)+'“</p><p class="a-de">What do you say?</p>')
  +'<div class="k-optionen" lang="en">'+opt.map(o=>'<button data-bonus="'+esc(o)+'">'+esc(o)+'</button>').join('')+'</div></div>';
  box.hidden=false;box.querySelectorAll('[data-bonus]').forEach(b=>b.onclick=()=>duellBonusAntwort(b.dataset.bonus));}
 duellAnzeige();
}
function duellBonusAntwort(text){
 const D=G.duell;if(!D||D.phase!=='bonus')return false;
 const ok=text===D.bonus.richtig;if(ok){D.teams[D.aktiv].punkte+=50;D.letzte.punkte+=50;}D.letzte.bonus=ok;ton(ok?'ok':'no');
 duellErgebnis();return ok;
}
/* Price war: Ein Team (oder im Splitscreen beide) ist fertig */
function preisFertig(i){
 const D=G.duell;if(!D||D.typ!=='preis'||D.phase!=='suche')return false;
 if(D.split){D.fertig[i]=true;duellAnzeige();if(!D.fertig.every(Boolean)){halbMeldung(i,'✔ Done! Wait for the other team.');return true;}}
 schliesseWare();$('korb').hidden=true;
 const teams=D.split?[0,1]:[D.aktiv];
 D.letzte={preis:teams.map(t=>{const w=L.preisWertung(welt,D.ziel,D.koerbe[t]);D.teams[t].punkte+=w.punkte;return {t,w};})};
 ton('ok');duellErgebnis();return true;
}
function preisKarte(D,t,w){
 return '<div class="p-karte">'+(D.split?'<b>'+esc(D.teams[t].name)+'</b>':'')+'<ul>'+w.gruppen.map(g=>'<li class="'+(g.ok?'ok':'nein')+'">'+(g.ok?'✓ ':'✗ ')+esc(g.en)+(g.ids.length?' <small>('+g.ids.map(id=>esc(welt.byId[id].schild)).join(', ')+')</small>':'')+'</li>').join('')
  +w.extra.map(e=>'<li class="nein">✗ '+esc(welt.byId[e.id].schild)+' <small>not on the list</small></li>').join('')+'</ul>'
  +'<p>'+(w.imBudget?'Spent '+L.betrag(w.summe)+' · left '+L.betrag(w.rest):'Over budget: '+L.betrag(w.summe))+'</p><p class="a-gut">+'+w.punkte+' points</p></div>';
}
function duellErgebnis(){
 const D=G.duell,box=$('ansage'),l=D.letzte||{ok:false,punkte:0};D.phase='ergebnis';
 const naechstes=D.nr+1<duellZuege(D);
 const gute=()=>D.ziel.aus.map(id=>esc(welt.byId[id].en)).join(', ');
 let txt;
 if(l.preis){txt='<div class="p-raster">'+l.preis.map(x=>preisKarte(D,x.t,x.w)).join('')+'</div>';
  if(l.preis.length===2){const [a,b]=l.preis;txt+='<p class="a-runde">'+(a.w.punkte===b.w.punkte?'Draw!':esc(D.teams[a.w.punkte>b.w.punkte?0:1].name)+' wins this round!')+'</p>';}
  const v=L.vergleiche(welt,l.preis[0].w).filter(x=>!x.gut)[0];if(v)txt+='<p lang="en">💡 '+esc(v.text)+'</p>';}
 else if(l.ok)txt='<p class="a-gut">+'+l.punkte+' points</p>'+(l.bonus===undefined?'':l.bonus?'<p>Bonus question right! 🎉</p>':'<p>Bonus question – the right answer was: <span lang="en">„'+esc(D.bonus.richtig)+'“</span></p>');
 else if(D.typ==='kunde')txt='<p class="a-schlecht">'+(l.zeit?'⏱ Time\'s up!':'✗ That doesn\'t help.')+'</p>'+(l.id?'<p lang="en">'+D.ziel.wer+' „Hmm, '+esc(welt.byId[l.id].en)+'? That doesn\'t help me.“</p>':'')+'<p lang="en">Good ideas: '+gute()+'</p>';
 else if(l.zeit)txt='<p class="a-schlecht">⏱ Time\'s up!</p><p lang="en">'+esc(L.gross(D.ziel.en))+': '+esc(L.wo(welt,D.ziel.id))+'</p>';
 else txt='<p class="a-schlecht">✗ Sorry, wrong.</p><p lang="en">That\'s '+esc(welt.byId[l.id].en)+'.<br>'+esc(L.gross(D.ziel.en))+': '+esc(L.wo(welt,D.ziel.id))+'</p>';
 if(box){box.innerHTML='<div class="a-karte"><p class="a-team">'+esc(D.aktiv==null?'Both teams':D.teams[D.aktiv].name)+'</p>'+txt
  +'<button id="aWeiter" class="primaer gross">'+(naechstes?(D.split?'Next round →':'Next: '+esc(D.teams[(D.nr+1)%2].name)):'See the results 🏆')+'</button></div>';
  box.hidden=false;$('aWeiter').onclick=duellWeiter;}
 duellAnzeige();
}
function duellWeiter(){const D=G.duell;if(!D||D.phase!=='ergebnis')return false;D.nr++;if(D.nr>=duellZuege(D))return duellEnde();duellAnsage();return true;}
function duellZeitAus(){const D=G.duell;D.rest=0;if(D.typ==='preis'){D.fertig=[true,true];return preisFertig(D.aktiv||0);}D.letzte={ok:false,punkte:0,zeit:true};schliesseWare();sfx('falsch');duellErgebnis();}
function duellEnde(){
 const D=G.duell;G.zustand='ende';$('ansage').hidden=true;
 musik('stop');sfx('fanfare');
 const [a,b]=D.teams,sieg=a.punkte===b.punkte?null:a.punkte>b.punkte?a:b;
 const o=$('over');
 o.innerHTML='<div class="e-kopf"><p class="pokal" aria-hidden="true">🏆</p><h1 tabindex="-1">'+(sieg?esc(sieg.name)+' wins!':'It\'s a draw!')+'</h1></div>'
  +'<div class="e-duell">'+D.teams.map(t=>'<div class="'+(t===sieg?'sieg':'')+'"><span>'+esc(t.name)+'</span><b>'+t.punkte+'</b></div>').join('')+'</div>'
  +'<p class="e-knoepfe mitte"><button id="nochmal" class="primaer">Play again</button> <button id="zumMenu" class="zweit">Menu</button></p>';
 zeige('over');$('nochmal').onclick=()=>start('duell');$('zumMenu').onclick=menu;konfetti(o);o.querySelector('h1').focus();
}

/* ---------------- Controller (PlayStation, Xbox, ... ueber die Gamepad-Schnittstelle) ----------------
   Standard-Belegung: 0 = Kreuz/A, 1 = Kreis/B, 2 = Quadrat/X, 3 = Dreieck/Y, 4/5 = L1/R1 (LB/RB),
   8 = Share/View, 9 = Options/Menu, 12-15 = Steuerkreuz. In Fenstern waehlt das Steuerkreuz,
   Kreuz/A bestaetigt. Im Laden laeuft man mit dem linken Stick und sieht sich mit dem rechten um. */
const KN={A:0,B:1,X:2,Y:3,LB:4,RB:5,SELECT:8,START:9,HOCH:12,RUNTER:13,LINKS:14,RECHTS:15};
const uhr=()=>(typeof performance!=='undefined'?performance.now():Date.now())/1000;
let padQuelle=()=>{try{return navigator.getGamepads?[...navigator.getGamepads()]:[];}catch(e){return [];}};
const PAD={alt:new Map(),stand:[],fokus:null,fokusZeit:0,bereich:undefined,anzahl:-1};
const tot=v=>Math.abs(v||0)<0.2?0:(v-Math.sign(v)*0.2)/0.8;
function padLesen(){
 const liste=(padQuelle()||[]).filter(p=>p&&p.connected!==false&&p.buttons).sort((a,b)=>a.index-b.index);
 PAD.stand=liste.map(p=>{
  const alt=PAD.alt.get(p.index)||[],halt=new Set(),neu=new Set();
  const jetzt=[...p.buttons].map(b=>!!(b&&(b.pressed||b.value>0.5)));
  jetzt.forEach((d,i)=>{if(d){halt.add(i);if(!alt[i])neu.add(i);}});PAD.alt.set(p.index,jetzt);
  const a=p.axes||[],wert=i=>{const b=p.buttons[i];return b?Math.max(b.value||0,b.pressed?1:0):0;};
  return {index:p.index,lx:tot(a[0]),ly:tot(a[1]),rx:tot(a[2]),ry:tot(a[3]),l2:wert(6),r2:wert(7),halt,neu};});
 return PAD.stand;
}
function padSumme(liste){
 const s={lx:0,ly:0,rx:0,ry:0,l2:0,r2:0,halt:new Set(),neu:new Set()},k=v=>Math.max(-1,Math.min(1,v));
 for(const p of liste){s.lx=k(s.lx+p.lx);s.ly=k(s.ly+p.ly);s.rx=k(s.rx+p.rx);s.ry=k(s.ry+p.ry);s.l2=Math.max(s.l2,p.l2||0);s.r2=Math.max(s.r2,p.r2||0);p.halt.forEach(i=>s.halt.add(i));p.neu.forEach(i=>s.neu.add(i));}
 return s;
}
const DIALOGE=['kasse','frag','ansage','ware','korb','grosskarte'];
function padBereich(){
 if($('stage')&&!$('stage').hidden){for(const id of DIALOGE){const e=$(id);if(e&&!e.hidden)return e;}return null;}
 if($('over')&&!$('over').hidden)return $('over');
 if($('menu')&&!$('menu').hidden)return $('menu');
 return null;
}
const sichtbar=e=>!!e&&!e.disabled&&!e.closest('[hidden]');
function padZiele(b){return b?[...b.querySelectorAll('button,input,select,summary,a[href]')].filter(sichtbar):[];}
function padStandard(b){const z=padZiele(b);return z.find(e=>e.matches('.primaer'))||z.find(e=>e.matches('[data-opt],[data-mopt],[data-bonus],[data-geld],[data-modus]'))||z[0]||null;}
function padFokus(e){
 document.querySelectorAll('.pad-fokus').forEach(x=>x.classList.remove('pad-fokus'));
 PAD.fokus=e||null;PAD.fokusZeit=uhr();
 /* Beim Geldzaehlen merken, an welcher Stelle man war - nach dem Antippen
    wird die Muenzleiste neu gezeichnet */
 PAD.geldStelle=e&&e.dataset&&e.dataset.geld!==undefined?[...e.parentNode.querySelectorAll('[data-geld]')].indexOf(e):null;
 if(e){e.classList.add('pad-fokus');try{e.focus({preventScroll:true});}catch(_){}try{e.scrollIntoView&&e.scrollIntoView({block:'nearest'});}catch(_){}}
}
function padSchritt(liste,d){if(!liste.length)return;let i=liste.indexOf(PAD.fokus);if(i<0)i=d>0?-1:liste.length;padFokus(liste[(i+d+liste.length)%liste.length]);}
function padZurueck(b){
 if(b.id==='ware')schliesseWare();
 else if(b.id==='frag')fragenZu();
 else if(b.id==='korb'||b.id==='grosskarte')b.hidden=true;
}
function padAnzeige(n){
 if(n===PAD.anzahl)return;PAD.anzahl=n;
 const el=$('padStatus');if(el){el.textContent=n?'🎮 '+n+(n===1?' controller connected':' controllers connected')+(n>=2?' – split screen is possible in Team duel.':'.'):'🎮 No controller found. Connect a controller (Bluetooth or cable) and press a button.';el.classList.toggle('an',n>0);}
 const sp=$('duellSplit');if(sp)sp.closest('label').classList.toggle('aus',n<2);
}
function padTick(){
 const P=padLesen();padAnzeige(P.length);
 if(!P.length)return;
 const S=padSumme(P),b=padBereich();
 if(S.neu.size)musik('wecken');
 /* Bonusfrage im Splitscreen: nur der Controller des Teams, das die Ware gefunden hat */
 const D0=G.duell,nurTeam=G.split&&D0&&D0.phase==='bonus'&&b&&b.id==='ansage'?P[D0.aktiv]:null;
 const neu=nurTeam?nurTeam.neu:S.neu;
 if(b!==PAD.bereich){PAD.bereich=b;padFokus(b&&b.id!=='menu'&&b.id!=='over'||b&&neu.size?padStandard(b):null);if(b)return;}
 if(b){
  const z=padZiele(b);
  if(PAD.fokus&&(!b.contains(PAD.fokus)||!sichtbar(PAD.fokus))){
   let wieder=null;
   if(PAD.geldStelle!=null){const zahlen=$('kZahlen');
    if(zahlen&&sichtbar(zahlen))wieder=zahlen;   // genug Geld auf der Theke: gleich zum Bezahlen
    else{const g=[...b.querySelectorAll('[data-geld]')].filter(sichtbar);wieder=g[Math.min(PAD.geldStelle,g.length-1)]||null;}}
   padFokus(wieder||(b.id==='menu'||b.id==='over'?null:padStandard(b)));
  }
  const hoch=neu.has(KN.HOCH)||neu.has(KN.LINKS)||neu.has(KN.LB),runter=neu.has(KN.RUNTER)||neu.has(KN.RECHTS)||neu.has(KN.RB);
  if((hoch||runter)&&!PAD.fokus){padFokus(padStandard(b));return;}
  if(hoch)padSchritt(z,-1);
  if(runter)padSchritt(z,1);
  if(neu.has(KN.A)){if(PAD.fokus){const f=PAD.fokus;f.click();}else padFokus(padStandard(b));}
  if(neu.has(KN.B))padZurueck(b);
  if(neu.has(KN.START)&&b.id==='grosskarte')b.hidden=true;
  return;
 }
 /* im Laden, kein Fenster offen */
 if(G.split&&G.duell&&G.duell.phase==='suche'){P.slice(0,2).forEach((p,i)=>{if(p.neu.has(KN.A))splitNehmen(i);if(p.neu.has(KN.B))splitZurueck(i);if(p.neu.has(KN.X)&&preisDuell())preisFertig(i);});return;}
 const hud=padZiele($('stage')).filter(e=>e.closest('#zAufgabe')||e.id==='zurKasse');
 if(neu.has(KN.LB)||neu.has(KN.RB))padSchritt(hud,neu.has(KN.RB)?1:-1);
 if(neu.has(KN.A)){
  if(PAD.fokus&&hud.includes(PAD.fokus)&&uhr()-PAD.fokusZeit<6){const f=PAD.fokus;padFokus(null);f.click();}
  /* vor der Kasse: Kreuz/A bezahlt */
  else if(fragenErlaubt()&&L.nahBeiPersonal(welt,G.p)&&!L.blickTreffer(welt,G.p,GREIF))fragenOeffnen();
  else if(G.zustand==='laden'&&L.inKassenZone(welt,G.p)&&['liste','hoeren','budget'].includes(G.modus)&&!L.blickTreffer(welt,G.p,GREIF))kasseOeffnen();
  else if(G.zustand==='laden'||G.zustand==='frei'||(G.duell&&G.duell.phase==='suche'))nehmenMitte();
 }
 if(neu.has(KN.Y)&&$('korbKnopf')&&!$('korbKnopf').hidden)zeigeKorb();
 if(neu.has(KN.X))vorlesen();
 if(neu.has(KN.START))$('grosskarte').hidden=false;
}
function padSchleife(){try{padTick();}catch(e){}requestAnimationFrame(padSchleife);}

/* Geteilter Bildschirm: jedes Team nimmt mit Kreuz/A die Ware in seiner Bildmitte */
function splitNehmen(i){
 const D=G.duell;if(!D||!D.split||D.phase!=='suche')return false;
 if(uhr()<G.sperre[i])return false;
 const p=i?G.p2:G.p,h=L.blickTreffer(welt,p,GREIF);
 if(!h){halbMeldung(i,'Look straight at a product and go closer.');return false;}
 const id=h.platz.id;
 if(D.typ==='preis'){if(D.fertig[i])return false;const k=D.koerbe[i];k[id]=(k[id]||0)+1;D.stapel[i].push(id);sfx(['dose','konserve','flachdose'].includes(welt.byId[id].form)?'tin':['tuete','sack'].includes(welt.byId[id].form)?'bag':'korb');
  halbMeldung(i,'+ '+welt.byId[id].schild+' · '+L.preis(welt.byId[id].p));duellAnzeige();return true;}
 if(passt(D,id)){D.aktiv=i;return duellWahl(id);}
 G.sperre[i]=uhr()+3;sfx('falsch');halbMeldung(i,'✗ That\'s '+welt.byId[id].en+'. Wait 3 seconds!');
 return false;
}
function splitZurueck(i){const D=G.duell;if(!D||D.typ!=='preis'||D.phase!=='suche'||D.fertig[i])return false;const id=D.stapel[i].pop();if(!id)return false;
 const k=D.koerbe[i];k[id]--;if(!k[id])delete k[id];halbMeldung(i,'− '+welt.byId[id].schild);duellAnzeige();return true;}
const halbUhr=[null,null];
function halbMeldung(i,text){const m=$('halb'+i);if(!m)return;m.textContent=text;m.hidden=false;clearTimeout(halbUhr[i]);halbUhr[i]=setTimeout(()=>{m.hidden=true;},2800);}

/* ---------------- Bewegung ---------------- */
/* faktor: 1 = normal, bis 1,8 = schnell laufen (R2 / RT oder Shift) */
const SPRINT=0.8,ZOOM=34;
function laufe(p,vor,seit,dt,faktor){
 faktor=faktor||1;
 const m=Math.hypot(vor,seit);if(m>1){vor/=m;seit/=m;}
 if(m<=0.02)return 0;
 const fx=Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=Math.cos(p.yaw),rz=Math.sin(p.yaw);
 const x0=p.x,z0=p.z;
 L.bewegen(welt,p,(fx*vor+rx*seit)*TEMPO*faktor*dt,(fz*vor+rz*seit)*TEMPO*faktor*dt,G.leute?G.leute.leute:null);
 return Math.hypot(p.x-x0,p.z-z0);
}
/* Controller-Achsen und Steuerkreuz auf eine Spielfigur */
function padLaufen(p,c,dt){
 if(!c)return 0;
 const h=c.halt,vor=-c.ly+(h.has(KN.HOCH)?1:0)-(h.has(KN.RUNTER)?1:0),seit=c.lx;
 const ruhig=1-0.55*(c.l2||0);
 p.yaw+=(c.rx*2.4*ruhig+((h.has(KN.RECHTS)?1:0)-(h.has(KN.LINKS)?1:0))*DREH)*dt;
 p.pitch=Math.max(-1.0,Math.min(0.9,p.pitch-c.ry*1.7*ruhig*dt));
 /* beim Zoomen langsamer umsehen, damit man zielen kann */
 return laufe(p,vor,seit,dt,1+SPRINT*(c.r2||0));
}
function update(dt,inp){
 inp=inp||eingabe;
 const D=G.duell;
 if(D&&D.phase==='suche'){D.rest-=Math.min(dt,0.5);if(D.rest<=0)duellZeitAus();}
 dt=Math.min(dt,0.05);G.t+=dt;
 if(G.leute&&G.zustand!=='menu'&&G.zustand!=='ende')L.kundschaftSchritt(welt,G.leute,dt,[G.p,G.p2]);
 const laufen=!G.frage&&(G.zustand==='laden'||G.zustand==='frei'||(D&&D.phase==='suche'));
 if(!laufen)return;
 const p=G.p,k=inp.keys||new Set(),pad=inp.pad||new Set();
 let vor=(k.has('w')||k.has('arrowup')||pad.has('vor')?1:0)-(k.has('s')||k.has('arrowdown')||pad.has('zurueck')?1:0)-(inp.stick?inp.stick.y:0);
 let seit=(k.has('d')?1:0)-(k.has('a')?1:0)+(inp.stick?inp.stick.x:0);
 const dreh=(k.has('arrowright')||pad.has('rechts')?1:0)-(k.has('arrowleft')||pad.has('links')?1:0);
 p.yaw+=dreh*DREH*dt;
 if(inp.look){p.yaw+=inp.look.x;p.pitch=Math.max(-1.0,Math.min(0.9,p.pitch-inp.look.y));inp.look.x=0;inp.look.y=0;}
 if(pad.size&&!inp.look.y)p.pitch*=Math.pow(0.1,dt);
 G.vel=G.vel||{v:0,s:0};const glatt=Math.min(1,dt*9);G.vel.v+=(vor-G.vel.v)*glatt;G.vel.s+=(seit-G.vel.s)*glatt;
 if(Math.abs(G.vel.v)<0.01&&!vor)G.vel.v=0;if(Math.abs(G.vel.s)<0.01&&!seit)G.vel.s=0;
 const P1=PAD.stand.length?(G.split?PAD.stand[0]:padSumme(PAD.stand)):null;
 G.sprint=Math.max(k.has('shift')?1:0,P1?P1.r2||0:0);
 let s=laufe(p,G.vel.v,G.vel.s,dt,1+SPRINT*G.sprint);
 /* Zoom: L2 / LT (stufenlos) oder Z; Warenkarte zoomt leicht */
 const z1=Math.max(k.has('z')?1:0,P1?P1.l2||0:0),z2=G.split&&PAD.stand[1]?PAD.stand[1].l2||0:0;
 G.fov=(G.fov||FOV)+(((G.ware?56:FOV)-ZOOM*z1)-(G.fov||FOV))*Math.min(1,dt*8);
 G.fov2=(G.fov2||FOV)+((FOV-ZOOM*z2)-(G.fov2||FOV))*Math.min(1,dt*8);
 /* Controller: ohne geteilten Bildschirm steuern alle Controller dieselbe Figur */
 const frei=!padBereich(),jetzt=uhr();
 if(PAD.stand.length&&frei){
  if(G.split){
   if(jetzt>=G.sperre[0])s+=padLaufen(p,PAD.stand[0],dt);
   if(jetzt>=G.sperre[1]&&G.p2)padLaufen(G.p2,PAD.stand[1],dt);
  }else s+=padLaufen(p,padSumme(PAD.stand),dt);
 }
 const before=Math.floor(G.schritt/.68);
 G.gelaufen+=s;G.schritt+=s;
 const quiet=motion?.matches;
 G.bob+=(Math.min(1,s/Math.max(.001,dt*2.7))-G.bob)*Math.min(1,dt*9);
 if(quiet)G.bob=0;
 if(Math.floor(G.schritt/.68)!==before&&!G.split&&!window.speechSynthesis?.speaking){
  sfx('step',before%2);
  if(before%3===0&&G.zustand==='laden'&&!G.duell)sfx('wheels',L.korbAnzahl(G.korb));
 }
 const prev=G.path[0];
 if(!G.target||G.target==='checkout'&&L.inKassenZone(welt,p))G.path=[];
 else if(G.target!==G.pathTarget||!prev||Math.hypot(prev.x-p.x,prev.z-p.z)>.48){
  G.path=L.route(welt,p,G.target);G.pathTarget=G.target;
 }
 const h=L.blickTreffer(welt,p,GREIF);G.hover=h?h.platz:null;
 if(G.split&&G.p2){const h2=L.blickTreffer(welt,G.p2,GREIF);G.hover2=h2?h2.platz:null;}
}
function nehmenMitte(){const h=L.blickTreffer(welt,G.p,GREIF);if(h)return oeffneWare(h.platz.id);meldung('Look straight at a product and go closer.');return false;}

/* ---------------- Karte ---------------- */
let plan=null;
function grundriss(){
 if(plan)return plan;
 if(typeof document==='undefined')return null;
 const k=24,c=document.createElement('canvas');c.width=welt.W*k;c.height=welt.D*k;
 const g=c.getContext&&c.getContext('2d');if(!g)return null;
 g.fillStyle='#EFE8DA';g.fillRect(0,0,c.width,c.height);
 g.fillStyle='#E2D8C6';for(let x=0;x<welt.W;x+=2)for(let z=(x/2)%2*2;z<welt.D;z+=4)g.fillRect(x*k,z*k,2*k,2*k);
 const r=(x1,z1,x2,z2,f)=>{g.fillStyle=f;g.fillRect(x1*k,z1*k,(x2-x1)*k,(z2-z1)*k);};
 for(const h of welt.hin){if(h.art==='wand'||h.art==='tuerfeld')continue;r(h.x1,h.z1,h.x2,h.z2,h.art==='kasse'?'#56616B':h.art==='kabine'?'#8C97A1':'#B9AF9D');}
 for(const p of welt.plaetze)r(p.x1,p.z1,p.x2,p.z2,L.ORTFARBE[p.ort]);
 for(const p of welt.plaetze){g.strokeStyle='rgba(255,255,255,.65)';g.lineWidth=2;g.strokeRect(p.x1*k+1,p.z1*k+1,(p.x2-p.x1)*k-2,(p.z2-p.z1)*k-2);}
 r(welt.TUER.x1,welt.D-0.35,welt.TUER.x2,welt.D,'#3BAFDA');
 g.fillStyle='#1D2A33';g.textAlign='center';g.textBaseline='middle';
 for(const a of welt.GAENGE){g.font='800 30px Inter, system-ui, sans-serif';g.fillText(String(a.nr),a.x*k,9.5*k);}
 g.font='700 19px Inter, system-ui, sans-serif';
 const t=(s,x,z,rot)=>{g.save();g.translate(x*k,z*k);if(rot)g.rotate(rot);g.fillText(s,0,0);g.restore();};
 const kurz=o=>DAT.ORTE[o].en.split(' ')[0];const ws=a=>welt.SEITEN.find(q=>q.art===a).ort;
 t(kurz(ws('kisten')),2.1,9,-Math.PI/2);t(kurz(ws('insel')),5.1,9,-Math.PI/2);t('Dairy & Meat',14.5,1.6);t('Frozen',28.2,9,Math.PI/2);
 t('Checkout',18.5,22.2);t('Entrance',5,23.2);
 return plan={c,k};
}
function zeichneKarte(cv,gross){
 if(!cv||!cv.getContext)return;const g=cv.getContext('2d');if(!g)return;
 const dpr=window.devicePixelRatio||1,Wc=cv.clientWidth||180,Hc=cv.clientHeight||144;
 if(cv.width!==Math.round(Wc*dpr)){cv.width=Math.round(Wc*dpr);cv.height=Math.round(Hc*dpr);}
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,Wc,Hc);
 const P=grundriss();if(!P)return;
 const sk=Math.min(Wc/welt.W,Hc/welt.D),ox=(Wc-welt.W*sk)/2,oy=(Hc-welt.D*sk)/2;
 g.fillStyle='#1D2A33';g.fillRect(0,0,Wc,Hc);
 g.drawImage(P.c,ox,oy,welt.W*sk,welt.D*sk);
 if(G.path?.length){
  g.save();g.beginPath();g.lineJoin=g.lineCap='round';
  for(const a of G.path)g.lineTo(ox+a.x*sk,oy+a.z*sk);
  g.lineWidth=gross?8:4;g.strokeStyle='#fff';g.stroke();
  g.lineWidth=gross?5:2;g.strokeStyle='#007963';g.stroke();
  const b=G.path[G.path.length-1];g.beginPath();g.arc(ox+b.x*sk,oy+b.z*sk,gross?7:4,0,7);
  g.fillStyle='#ffcb42';g.fill();g.stroke();g.restore();
 }
 if(G.ware||G.hover){const pl=welt.plaetze.find(p=>p.id===(G.ware?G.ware.id:G.hover.id));if(pl){g.strokeStyle='#FFC845';g.lineWidth=gross?4:2;g.strokeRect(ox+pl.x1*sk,oy+pl.z1*sk,(pl.x2-pl.x1)*sk,(pl.z2-pl.z1)*sk);}}
 const figuren=G.split&&G.p2?[[G.p,'#E9573F'],[G.p2,'#1F78B4']]:[[G.p,'#E9573F']];
 for(const [p,farbe] of figuren){g.save();g.translate(ox+p.x*sk,oy+p.z*sk);g.rotate(p.yaw);
  g.fillStyle='rgba(255,200,69,.35)';g.beginPath();g.moveTo(0,0);g.arc(0,0,gross?60:22,-Math.PI/2-0.55,-Math.PI/2+0.55);g.closePath();g.fill();
  const s=gross?1.8:1;g.fillStyle=farbe;g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(0,-8*s);g.lineTo(6*s,6*s);g.lineTo(0,3*s);g.lineTo(-6*s,6*s);g.closePath();g.fill();g.stroke();g.restore();}
}

/* ---------------- 3D und Schleife ---------------- */
let R=null,laeuft=false,zuletzt=0;
const beruehrung=typeof window!=='undefined'&&('ontouchstart' in window||(navigator.maxTouchPoints||0)>0);
function starte3d(){
 if(R||!window.ShopRender)return;
 try{R=window.ShopRender.init($('welt'),welt,{mobil:beruehrung,studio:G.studio,profi:G.profi,schoen:G.schoen});const l=$('laden');if(l)l.hidden=true;}
 catch(e){const l=$('laden');if(l){l.hidden=false;l.textContent='Sorry, 3D does not work on this device.';}return;}
 if(!laeuft&&typeof requestAnimationFrame==='function'){laeuft=true;zuletzt=performance.now();requestAnimationFrame(schleife);}
}
window.addEventListener('shoprender',()=>{if(G.zustand!=='menu')starte3d();});
function direction(){
 const el=$('direction'),path=G.path;
 el.hidden=G.zustand!=='laden'||!path?.length||!!G.ware||!!G.frage||!$('korb').hidden;
 if(el.hidden)return;
 const a=path.find((p,i)=>i>0&&Math.hypot(p.x-G.p.x,p.z-G.p.z)>.55);
 const shelf=welt.plaetze.find(p=>p.id===G.target);
 const goal=a||(shelf&&{x:(shelf.x1+shelf.x2)/2,z:(shelf.z1+shelf.z2)/2});
 if(!goal){el.hidden=true;return;}
 const angle=Math.atan2(goal.x-G.p.x,G.p.z-goal.z)-G.p.yaw;
 el.firstElementChild.style.transform='rotate('+angle+'rad)';
 const label=shelf?DAT.ORTE[shelf.ort].en:'Checkout 1';
 if(el.lastElementChild.textContent!==label)el.lastElementChild.textContent=label;
}
function hinweis(){
 direction();
 if(G.split){[G.hover,G.hover2].forEach((hv,i)=>{const e=$(i?'hinweis2':'hinweis');if(!e)return;const an=!!hv&&G.duell&&G.duell.phase==='suche';e.hidden=!an;if(!an)return;
  const txt=(preisDuell()&&!G.profi?welt.byId[hv.id].schild+' · ':'')+L.preis(welt.byId[hv.id].p);if(e.dataset.t!==txt){e.dataset.t=txt;e.innerHTML='<span lang="en">'+esc(txt)+'</span><small>✕ / A = take</small>';}});return;}
 const h=$('hinweis');if(!h)return;
 const zeigen=G.hover&&!G.ware&&(G.zustand==='laden'||G.zustand==='frei'||(G.duell&&G.duell.phase==='suche'));
 h.hidden=!zeigen;if(!zeigen)return;
 const w=welt.byId[G.hover.id],txt=(w.alt?'SALE! ':'')+(G.profi||(G.modus==='duell'&&!preisDuell())?'':w.schild+' · ')+L.preis(w.p)+(w.menge?' each':'');
 const wie=PAD.stand.length?'✕ / A':beruehrung?'tap':'click or E';
 if(h.dataset.t!==txt+wie){h.dataset.t=txt+wie;h.innerHTML='<span lang="en">'+esc(txt)+'</span><small>'+wie+'</small>';}
}
function schleife(jetzt){
 const dt=(jetzt-zuletzt)/1000;zuletzt=jetzt;
 if(G.zustand!=='menu'&&G.zustand!=='ende'){
  update(dt);
  const kb=$('zurKasse');if(kb){const an=G.zustand==='laden'&&(G.modus==='liste'||G.modus==='hoeren'||G.modus==='budget')&&L.inKassenZone(welt,G.p);kb.hidden=!an;
   const t='🛒 Pay at checkout 1'+(PAD.stand.length?' (✕ / A)':'');if(an&&kb.textContent!==t)kb.textContent=t;}
  if(G.duell){const u=$('dUhr'),v=String(Math.ceil(Math.max(0,G.duell.rest)));if(u&&u.textContent!==v){if(G.duell.phase==='suche'&&+v<=10&&+v>0)sfx('tick');u.textContent=v;u.classList.toggle('knapp',G.duell.phase==='suche'&&G.duell.rest<=15);}}
  hinweis();geraeuscheImLaden();tonHinweis();
  const fb=$('fragen');if(fb){const an=!G.frage&&!G.ware&&fragenErlaubt()&&L.nahBeiPersonal(welt,G.p);fb.hidden=!an;const t='💬 Talk to '+PERSONAL_NAME+(PAD.stand.length?' (✕ / A)':'');if(an&&fb.textContent!==t)fb.textContent=t;}
  const leute=G.leute?G.leute.leute:[];
  if(R&&G.split&&G.p2)R.frame({t:G.t,leute,views:[{x:G.p.x,z:G.p.z,yaw:G.p.yaw,pitch:G.p.pitch,hover:G.hover,fov:G.fov},{x:G.p2.x,z:G.p2.z,yaw:G.p2.yaw,pitch:G.p2.pitch,hover:G.hover2,fov:G.fov2}]});
  else if(R)R.frame({leute,path:G.zustand==='laden'?G.path:null,help:!!G.frage,cart:G.korb,showCart:G.zustand==='laden'&&!G.ware&&['liste','hoeren','budget','rezept'].includes(G.modus),scan:G.kasse?.scan,fov:G.fov,kasse:G.zustand==='kasse',x:G.p.x,z:G.p.z,yaw:G.p.yaw,pitch:G.p.pitch,t:G.t,bob:G.bob*Math.sin(G.schritt*9.24)*(.014+.009*(G.sprint||0)),hover:G.ware?welt.plaetze.find(p=>p.id===G.ware.id):G.hover});
  zeichneKarte($('karte'));
  if(!$('grosskarte').hidden)zeichneKarte($('grosskarte').querySelector('canvas'),true);
 }
 requestAnimationFrame(schleife);
}

/* ---------------- Geraeusche im Laden: Schiebetuer und Durchsagen ---------------- */
function geraeuscheImLaden(){
 const tuer=[G.p,G.p2].some(p=>p&&Math.hypot(p.x-(welt.TUER.x1+welt.TUER.x2)/2,p.z-welt.D)<3.6);
 if(tuer&&!G.tuerNah)sfx('tuer');G.tuerNah=tuer;
 /* Lautsprecherdurchsage auf Englisch - nicht, wenn gerade zugehoert werden muss */
 const ruhig=['hoeren','wo','duell'].includes(G.modus)||G.zustand!=='laden'&&G.zustand!=='frei'||G.ware||!(window.ShopMusik&&window.ShopMusik.an);
 if(ruhig||G.t<G.naechsteDurchsage)return;
 G.naechsteDurchsage=G.t+70+Math.random()*50;
 try{if(window.speechSynthesis&&speechSynthesis.speaking)return;}catch(e){}
 const sale=welt.angebote.map(w=>'Special offer today: '+w.schild.toLowerCase()+' – now only '+L.preis(w.p)+'! The old price was '+L.preis(w.alt)+'.');
 const pool=DAT.DURCHSAGEN.concat(sale,sale),text=pool[Math.floor(Math.random()*pool.length)];
 sfx('gong');setTimeout(()=>{if(G.zustand==='laden'||G.zustand==='frei'){meldung('📢 '+text,6000);sprich(text,0.9);}},1700);
}
function musikKnopf(){
 const b=$('musik'),an=!!(window.ShopMusik&&window.ShopMusik.an);
 if(b){b.setAttribute('aria-pressed',String(an));b.classList.toggle('aus',!an);b.textContent=an?'♫':'♫̸';}
 const c=$('musikAn');if(c)c.checked=an;
}

/* ---------------- Eingabe ---------------- */
function tippen(cx,cy){
 const cv=$('welt'),r=cv.getBoundingClientRect(),w=r.width||1,h=r.height||1;
 const s=L.strahl(G.p,((cx-r.left)/w)*2-1,-(((cy-r.top)/h)*2-1),G.fov||FOV,w/h);
 const t=L.treffer(welt,s.o,s.d,12);
 if(!t)return false;
 if(t.t>GREIF){meldung('Go closer!');return false;}
 return oeffneWare(t.platz.id);
}
function binden(){
 const cv=$('welt');if(!cv)return;
 const tasten=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','z'];
 addEventListener('keydown',e=>{
  if(G.zustand==='menu'||G.zustand==='ende')return;
  if(e.target&&/input|select|textarea/i.test(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(tasten.includes(k)){eingabe.keys.add(k);e.preventDefault();}
  if(k==='escape'){schliesseWare();$('korb').hidden=true;$('grosskarte').hidden=true;}
  if((k==='e'||k==='enter')&&!G.ware&&document.activeElement===document.body){nehmenMitte();e.preventDefault();}
  if(k==='m')$('grosskarte').hidden=!$('grosskarte').hidden;
 });
 addEventListener('keyup',e=>eingabe.keys.delete(e.key.toLowerCase()));
 addEventListener('blur',()=>{eingabe.keys.clear();eingabe.pad.clear();});
 const zeiger=new Map(),knauf=$('stick');
 cv.addEventListener('pointerdown',e=>{
  const links=e.pointerType!=='mouse'&&e.clientX<innerWidth*0.4;
  zeiger.set(e.pointerId,{rolle:links?'stick':'blick',x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,t0:performance.now(),weg:0});
  if(links&&knauf){knauf.hidden=false;knauf.style.left=e.clientX+'px';knauf.style.top=e.clientY+'px';knauf.firstElementChild.style.transform='';}
  try{cv.setPointerCapture(e.pointerId);}catch(_){}
  e.preventDefault();
 });
 cv.addEventListener('pointermove',e=>{const z=zeiger.get(e.pointerId);if(!z)return;
  z.weg+=Math.hypot(e.clientX-z.x,e.clientY-z.y);
  if(z.rolle==='stick'){const dx=e.clientX-z.x0,dy=e.clientY-z.y0,m=Math.hypot(dx,dy),r=50,f=m>r?r/m:1;
   eingabe.stick.x=dx*f/r;eingabe.stick.y=dy*f/r;if(knauf)knauf.firstElementChild.style.transform='translate('+dx*f+'px,'+dy*f+'px)';}
  else{const sk=e.pointerType==='mouse'?0.0045:0.0065;eingabe.look.x+=(e.clientX-z.x)*sk;eingabe.look.y+=(e.clientY-z.y)*sk;}
  z.x=e.clientX;z.y=e.clientY;});
 const los=e=>{const z=zeiger.get(e.pointerId);if(!z)return;zeiger.delete(e.pointerId);
  if(z.rolle==='stick'){eingabe.stick.x=0;eingabe.stick.y=0;if(knauf)knauf.hidden=true;}
  if(e.type==='pointerup'&&z.weg<12&&performance.now()-z.t0<450)tippen(e.clientX,e.clientY);};
 cv.addEventListener('pointerup',los);cv.addEventListener('pointercancel',los);
 cv.addEventListener('contextmenu',e=>e.preventDefault());
 /* Steuerkreuz: halten = laufen bzw. drehen */
 document.querySelectorAll('#steuer [data-pad]').forEach(b=>{
  const k=b.dataset.pad;
  if(k==='nehmen'){b.onclick=nehmenMitte;return;}
  const an=e=>{eingabe.pad.add(k);b.classList.add('an');e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch(_){}};
  const aus=()=>{eingabe.pad.delete(k);b.classList.remove('an');};
  b.addEventListener('pointerdown',an);b.addEventListener('pointerup',aus);b.addEventListener('pointercancel',aus);b.addEventListener('lostpointercapture',aus);
 });
 $('quit').onclick=menu;
 if($('musik'))$('musik').onclick=()=>{const m=window.ShopMusik;if(!m)return;m.setze(!m.an);if(m.an)m.start(G.modus==='duell'?'duell':'laden');musikKnopf();};
 if($('musikAn'))$('musikAn').onchange=()=>{const m=window.ShopMusik;if(m)m.setze($('musikAn').checked);};
 $('vorlesen').onclick=vorlesen;
 $('woerterKnopf').onclick=()=>{const w=$('woerter');w.hidden=!w.hidden;$('woerterKnopf').setAttribute('aria-expanded',String(!w.hidden));};
 $('falten').onclick=()=>{const b=$('zettel');b.classList.toggle('zu');const zu=b.classList.contains('zu');$('falten').textContent=zu?'▾':'▴';$('falten').setAttribute('aria-label',zu?'Open the list':'Close the list');};
 $('zListe').addEventListener('click',e=>{const h=e.target.closest('[data-hoer]');if(h){const z=G.liste[+h.dataset.hoer];if(z)sprich(z.text,0.8);}
  const w=e.target.closest('[data-wo]');if(w){
   G.target=G.target===w.dataset.wo?null:w.dataset.wo;
   $('zListe').querySelectorAll('[data-wo]').forEach(b=>b.setAttribute('aria-pressed',String(G.target===b.dataset.wo)));
   meldung(G.target?L.gross(welt.byId[G.target].en)+' – '+L.wo(welt,G.target):'Directions off',3000);
  }});
 $('korbKnopf').onclick=()=>{if($('korb').hidden)zeigeKorb();else $('korb').hidden=true;};
 $('zurKasse').onclick=()=>kasseOeffnen();
 if($('fragen'))$('fragen').onclick=fragenOeffnen;
 $('karte').onclick=()=>{$('grosskarte').hidden=false;};
 $('grosskarte').onclick=()=>{$('grosskarte').hidden=true;};
 addEventListener('resize',()=>{if(R)R.resize();});
 document.querySelectorAll('[data-modus]').forEach(b=>b.onclick=()=>start(b.dataset.modus));
 if($('heldBild')&&window.ShopBild)try{window.ShopBild($('heldBild'));}catch(e){}
}
einstellungenLaden();
$('quality').value=!$('schoen').checked?'light':laden().einst?.studio===false?'normal':'studio';
$('quality').onchange=()=>{$('schoen').checked=$('quality').value!=='light';};
$('selfScan').checked=!!laden().einst?.selfScan;
binden();menu();musikKnopf();
/* Die gemeinsame Leiste "Toene / Animationen" (assets/feedback.js) hier englisch beschriften */
/* Ton freischalten: jede echte Eingabe weckt ihn auf */
for(const art of ['pointerdown','touchend','keydown','click'])addEventListener(art,()=>musik('wecken'),{capture:true,passive:true});
function tonHinweis(){
 const h=$('tonAus');if(!h)return;
 const zu=!!(window.ShopMusik&&window.ShopMusik.blockiert)&&G.zustand!=='menu';
 if(zu)G.tonGesperrt=(G.tonGesperrt||0)+1;else G.tonGesperrt=0;
 h.hidden=!(G.tonGesperrt>60);
}
function leisteEnglisch(){document.querySelectorAll('[data-feedback-pref]').forEach(b=>{const t=b.textContent,neu=t.replace('Töne','Sound').replace('Animationen','Animations').replace(': an',': on').replace(': aus',': off');if(neu!==t)b.textContent=neu;});}
if(typeof MutationObserver!=='undefined'&&document.body){new MutationObserver(leisteEnglisch).observe(document.body,{subtree:true,childList:true,characterData:true});}

if(typeof window!=='undefined'){addEventListener('gamepadconnected',()=>padTick());addEventListener('gamepaddisconnected',()=>padTick());}
padAnzeige(0);if(typeof requestAnimationFrame==='function')requestAnimationFrame(padSchleife);

window.ShopSpiel={G,get welt(){return welt;},start,menu,update,oeffneWare,nehmen,weglegen,kasseOeffnen,antworte,zahleMit,bezahlen,weiterKasse,auswerten,ende,
 fragenOeffnen,fragenWas,fragenWie,fragenZu,duellLos,duellWahl,duellBonusAntwort,duellWeiter,tonHinweis:()=>tonHinweis(),padTick,splitNehmen,padQuelle:f=>{padQuelle=f;},PAD,KN,woAntwort,missionWahl,missionWeiter,kochen,zettel,vorlesen,tippen,nehmenMitte,eingabe,bonSpeichern};
})();
