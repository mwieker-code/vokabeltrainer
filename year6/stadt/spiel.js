/* =========================================================================
   TOWN RACE – Spielsteuerung: Menue, Rennen, Navigator-Ansagen, Eingabe
   (Tastatur, Controller, Touch), Splitscreen, Kamera, Ergebnis mit Karte.
   3D kommt aus render.js (Modul); ohne 3D (Tests) laeuft alles andere.
   ========================================================================= */
(function(){
'use strict';
const L=window.StadtLogik,DAT=window.STADT_DATEN;
const jahr10=new URLSearchParams(window.location.search).get('year')==='10';
if(jahr10){
 document.title=document.title.replace('Year 6','Year 10');
 const titel=document.querySelector('header span');
 titel.textContent=titel.textContent.replace('YEAR 6','YEAR 10');
 document.querySelector('header a').href='../../year10/games/';
}
const KEY=(jahr10?'vt10':'vt6')+':stadt:v1',FARBE=['#E9573F','#1F78B4'],KURVEN={kurz:5,mittel:8,lang:11};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const musik=(f,...a)=>{try{const m=window.StadtMusik;if(m&&m[f])return m[f](...a);}catch(e){}};
const sfx=(n,staerke)=>musik('sfx',n,staerke);
const uhr=()=>(typeof performance!=='undefined'?performance.now():Date.now())/1000;
let welt=null,seed=1;
const G={zustand:'menu',modus:null,spieler:[],strecke:null,t:0,countdown:null,laeuft:false,pause:false,einst:{},fertigZeit:null};

/* ---------------- Speicher ---------------- */
function laden(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return {};}}
function sichern(d){try{localStorage.setItem(KEY,JSON.stringify(d));}catch(e){}}

/* ---------------- Sprache ---------------- */
let stimme=null;
function stimmeWaehlen(){try{const v=speechSynthesis.getVoices();stimme=v.find(x=>/en[-_]GB/i.test(x.lang)&&/Daniel|Serena|Kate|Google UK/i.test(x.name))||v.find(x=>/en[-_]GB/i.test(x.lang))||v.find(x=>/^en/i.test(x.lang))||null;}catch(e){}}
try{stimmeWaehlen();speechSynthesis.onvoiceschanged=stimmeWaehlen;}catch(e){}
function sprich(text,i,vorne){
 if(G.co||G.einst.ansage==='lesen')return;
 try{if(!window.speechSynthesis)return;
  if(vorne||G.spieler.length<2)speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.lang='en-GB';if(stimme)u.voice=stimme;u.rate=0.95;
  const k=i!=null?document.querySelector('#halb'+i+' .karte'):null;
  u.onstart=()=>{if(k)k.classList.add('spricht');};u.onend=u.onerror=()=>{if(k)k.classList.remove('spricht');};
  speechSynthesis.speak(u);}catch(e){}
}

/* ---------------- Einstellungen ---------------- */
const wert=n=>{const e=document.querySelector('input[name="'+n+'"]:checked');return e?e.value:null;};
function einstellungen(){
 const e={pfeile:!!$('pfeile')?.checked,kit:$('kit')?.selectedIndex||0,line:$('line').checked,profile:wert('profile')||'sport',view:wert('view')||'chase',vibration:$('vibration').checked,licht:wert('licht')||'tag',spieler:Number(wert('spieler')||1),laenge:wert('laenge')||'mittel',ansage:wert('ansage')||'beides',
  mischen:!!($('mischen')&&$('mischen').checked),autogas:!!($('autogas')&&$('autogas').checked),tafel:!!($('tafel')&&$('tafel').checked),
  musik:!$('musikAn')||$('musikAn').checked,tier:wert('tier')||'quality',
  erinnerung:!$('erinnerung')||$('erinnerung').checked,profi:!!($('profi')&&$('profi').checked),
  teams:[($('team1')&&$('team1').value.trim())||'Team Red',($('team2')&&$('team2').value.trim())||'Team Blue']};
 const d=laden();d.einst=e;sichern(d);return e;
}
function einstellungenLaden(){
 const e=(laden().einst)||{};
 const setze=(n,v)=>{const x=document.querySelector('input[name="'+n+'"][value="'+v+'"]');if(x)x.checked=true;};
 setze('tier',e.tier||(e.schoen===false?'performance':'quality'));
 $('line').checked=!!e.line;if($('pfeile'))$('pfeile').checked=!!e.pfeile;
 if(e.profile)setze('profile',e.profile);
 if(e.view)setze('view',e.view);
 if(e.vibration!=null)$('vibration').checked=e.vibration;
 if($('kit'))$('kit').selectedIndex=e.kit||0;if(e.licht)setze('licht',e.licht);
 if(e.spieler)setze('spieler',e.spieler);if(e.laenge)setze('laenge',e.laenge);if(e.ansage)setze('ansage',e.ansage);
 for(const [id,k] of [['mischen','mischen'],['autogas','autogas'],['tafel','tafel'],['musikAn','musik'],['erinnerung','erinnerung'],['profi','profi']])if($(id)&&typeof e[k]==='boolean')$(id).checked=e[k];
 if(e.teams){if($('team1'))$('team1').value=e.teams[0];if($('team2'))$('team2').value=e.teams[1];}
 if($('autogas')&&typeof e.autogas!=='boolean'&&beruehrung)$('autogas').checked=true;
}
function bestwerte(){
 const d=laden(),b=d.best||{};
 const el=document.querySelector('[data-best="rennen"]');
 if(el){const t=['kurz','mittel','lang'].filter(k=>b[k]).map(k=>({kurz:'Short',mittel:'Medium',lang:'Long'}[k])+' '+L.zeitText(b[k])+' '+'★'.repeat((d.sterne||{})[k]||0)).join(' · ');el.textContent=t?'Best: '+t:'';}
}

/* Co-driver. The second window is optional and receives text only. */
let reader=null;
function readerOpen(){
 try{return !!reader&&!reader.closed&&!!reader.document.getElementById('calls');}catch(_){return false;}
}
function openReader(){
 if(!readerOpen()){
  reader=window.open('','_blank','popup,width=780,height=580');
  if(!reader){$('readerInfo').textContent='Window blocked. Read the cards on the race screen.';return;}
  const doc=reader.document;
  doc.title='Hilltop • Co-driver';
  doc.documentElement.lang='en';
  const style=doc.createElement('style');
  style.textContent='body{background:#07162c;color:white;font:700 22px system-ui;margin:4vw}header{color:#ffce66;letter-spacing:.12em}article{padding:3vw;background:#142b49;border-radius:20px;margin-top:3vw;border-left:9px solid #ff5762}article+article{border-color:#53caff}p{font-size:clamp(20px,min(4.6vw,5.4vh),62px);line-height:1.16;margin:.35em 0}b{color:#ffcf64;text-transform:uppercase}';
  doc.head.append(style);
  doc.body.innerHTML='<header>TOWN RACE · CO-DRIVER</header><main id="calls" aria-live="polite">Read the directions aloud. Start a race in the main window.</main>';
 }
 $('coDriver').checked=true;
 $('readerInfo').textContent='Move the cards to a second screen. Click the race window to drive.';
 reader.focus();
}
function syncReader(){
 const separate=G.co&&readerOpen();
 document.body.classList.toggle('separate',!!separate);
 if(!separate)return;
 reader.document.getElementById('calls').innerHTML=G.spieler.map(s=>
  '<article><b>'+esc(G.spieler.length===1?'Co-driver':s.name)+'</b><p>'+esc(s.zeit!=null?'Finish!':G.vorschau?s.zielText:s.text)+'</p></article>').join('');
}
function readerStandby(){
 if(readerOpen())reader.document.getElementById('calls').textContent='Get ready for the next race. Read the directions aloud.';
}

/* Single elimination, in playing order. Each pair feeds one slot in the next round. */
let tournament=null;
const roundName=count=>count===8?'Quarter-finals':count===4?'Semi-finals':'Final';
function entries(){
 const count=Number($('teamCount').value);
 const fields=$('entries');
 if(!fields.children.length)for(let i=0;i<8;i++){
  const label=document.createElement('label');
  label.textContent=String(i+1).padStart(2,'0');
  const input=document.createElement('input');input.maxLength=18;
  input.value=['Falcons','Sharks','Lions','Wolves','Rockets','Tigers','Dragons','Eagles'][i];
  label.append(input);fields.append(label);
 }
 Array.from(fields.children).forEach((el,i)=>el.hidden=i>=count);
}
function board(){
 G.zustand='board';G.laeuft=false;musik('stop');readerStandby();
 document.body.classList.remove('split');
 zeige('board');
 const t=tournament;
 $('setup').hidden=!!t;
 $('draw').hidden=!t;
 $('matchStart').hidden=!!t?.champion;
 $('resetDraw').hidden=!t;
 $('boardTitle').textContent=t?.champion?t.champion+' wins!':'Championship';
 $('board').classList.toggle('winner',!!t?.champion);
 $('readerInfo').textContent=readerOpen()?'Cards open in the second window.':'';
 if(t){
  $('tree').innerHTML=t.rounds.map((teams,r)=>{
   let pairs='';
   for(let j=0;j<teams.length;j+=2){
    const win=t.rounds[r+1]?.[j/2]||(!t.rounds[r+1]?t.champion:null);
    const active=r===t.r&&j===t.pos&&!t.champion;
    pairs+='<div class="pair'+(active?' live':'')+'">'+teams.slice(j,j+2).map(name=>
      '<span class="'+(name&&win===name?'won':'')+'">'+esc(name||'TBD')+'</span>').join('')+'</div>';
   }
   return '<div class="round"><h3>'+roundName(teams.length)+'</h3>'+pairs+'</div>';
  }).join('');
  connectRounds();
  if(t.champion)$('champ').querySelector('.m-name').textContent='Championship results';
  $('versus').textContent=t.champion?'🏆 Hilltop champion · '+t.champion:
   t.rounds[t.r].slice(t.pos,t.pos+2).join('   vs   ');
  $('roles').textContent=t.champion?'':(t.co?'Co-drivers, read aloud. ':'')+'Red drives with WASD. Blue uses the arrow keys.';
  $('matchStart').textContent=t.tie?'Replay tied race':'Start match';
 }
 $('boardTitle').focus();
 $('board').scrollIntoView?.({block:'start'});
}
function connectRounds(){
 const tree=$('tree'),box=tree.getBoundingClientRect();
 const rounds=tree.querySelectorAll('.round');
 tree.querySelector('svg')?.remove();
 if(!box.width||rounds.length<2)return;
 let d='';
 for(let r=1;r<rounds.length;r++){
  const prev=rounds[r-1].querySelectorAll('.pair');
  rounds[r].querySelectorAll('.pair').forEach((el,i)=>{
   const end=el.getBoundingClientRect(),to=end.top+end.height/2-box.top;
   for(const j of [2*i,2*i+1]){
    const a=prev[j].getBoundingClientRect(),x=a.right-box.left,y=a.top+a.height/2-box.top;
    d+='M'+x+' '+y+' H'+(x+(end.left-a.right)/2)+' V'+to+' H'+(end.left-box.left);
   }
  });
 }
 tree.insertAdjacentHTML('beforeend','<svg aria-hidden="true" width="100%" height="100%"><path d="'+d+'" stroke="#7394bb" stroke-width="2" fill="none"/></svg>');
}
function newDraw(){
 const names=Array.from($('entries').querySelectorAll('input')).slice(0,Number($('teamCount').value)).map(x=>x.value.trim());
 if(names.some(n=>!n)||new Set(names.map(n=>n.toLowerCase())).size!==names.length){
  $('nameError').textContent='Give every team a different name.';return;
 }
 $('nameError').textContent='';
 const rounds=[names];
 for(let n=names.length/2;n>=2;n/=2)rounds.push(Array(n).fill(null));
 tournament={rounds,r:0,pos:0,champion:null,tie:false,co:$('boardCo').checked};
 $('champ').querySelector('.m-name').textContent='Resume championship';
 board();
}
function advance(winner){
 const t=tournament;
 t.tie=!winner;
 if(!winner){t.replay={welt,seed,strecke:G.strecke};return;}
 t.replay=null;
 if(t.r===t.rounds.length-1){t.champion=winner.name;return;}
 t.rounds[t.r+1][t.pos/2]=winner.name;
 t.pos+=2;
 if(t.pos===t.rounds[t.r].length){t.r++;t.pos=0;}
}
function startMatch(){
 const t=tournament;
 if(!t||t.champion)return;
 if(t.tie){
  welt=t.replay.welt;seed=t.replay.seed;G.strecke=t.replay.strecke;weltNeu=true;
 }
 start('rennen',{match:true,gleich:t.tie});
}

/* ---------------- Start ---------------- */
function zeige(id){for(const s of ['menu','stage','over','board'])if($(s))$(s).hidden=s!==id;document.body.classList.toggle('im-spiel',id==='stage');}
let touring=false,stopIndex=0;
function endTour(){touring=false;document.body.classList.remove('touring');}
function start(modus,opt){
 endTour();
 opt=opt||{};
 for(const s of G.spieler)clearTimeout(s.meldUhr);
 const bisher=G.einst;
 G.einst=einstellungen();G.modus=modus;
 if(opt.tour&&G.einst.tier==='performance')G.einst.tier='quality';
 if(bisher.kit!==G.einst.kit||bisher.tier!==G.einst.tier||bisher.licht!==G.einst.licht)weltNeu=true;
 const neueStadt=!opt.gleich&&(G.einst.mischen||!welt);
 if(neueStadt||opt.seed){seed=opt.seed||(G.einst.mischen?Math.floor(Math.random()*1e6)+1:1);welt=L.bauen(DAT,{seed});weltNeu=true;}
 // The cup is local to this session and leaves the regular player setting intact.
 if(opt.cup)G.cup={score:[0,0],round:1};
 else if(!opt.keepCup)G.cup=null;
 G.match=!!opt.match;
 G.co=modus==='rennen'&&(G.match?tournament.co:$('coDriver').checked);
 if(G.co){
  G.einst.ansage='lesen';G.einst.erinnerung=false;
  try{speechSynthesis.cancel();}catch(_){}
 }
 document.body.classList.toggle('co',G.co);
 if(G.match)G.einst.teams=tournament.rounds[tournament.r].slice(tournament.pos,tournament.pos+2);
 const n=modus==='frei'?1:G.cup||G.match?2:Math.min(2,G.einst.spieler);
 if(modus==='rennen'){
  if(!opt.gleich||!G.strecke)G.strecke=L.strecke(welt,KURVEN[G.einst.laenge]||8,opt.streckeSeed||Math.floor(Math.random()*1e6)+1);
 }else G.strecke=null;
 const plaetze=G.strecke?L.startplaetze(welt,G.strecke,n):freiStart(n);
 if(G.cup&&G.cup.round===2)plaetze.reverse();
 G.spieler=plaetze.map((p,i)=>({i,name:n>1?G.einst.teams[i]:(G.einst.teams[0]==='Team Red'?'You':G.einst.teams[0]),kart:L.kart(p.x,p.z,p.h),
  nav:G.strecke?L.navigator(welt,G.strecke):null,zeit:null,cam:null,meldUhr:null,spur:[],hilfe:0,pfeilBis:0,stossUhr:0,pollerUhr:0,text:'',wende:false,wackeln:0,erinnert:null,platzUhr:0}));
 G.wartenBis=null;
 G.film=[];G.lastCapture=-1;G.firstFinish=null;
 for(const s of G.spieler){
  s.view=G.einst.view;s.clean=true;s.corners=0;
  s.kart.profile=G.einst.profile;s.kart.wet=['nacht','rain'].includes(G.einst.licht);
  $('halb'+s.i).querySelector('.driveInfo').hidden=true;
 }
 $('duelBar').hidden=n!==2;
 if(n===2){
  $('redTeam').textContent=G.spieler[0].name;
  $('blueTeam').textContent=G.spieler[1].name;
  $('redScore').textContent=G.cup?G.cup.score[0]:'P1';
  $('blueScore').textContent=G.cup?G.cup.score[1]:'P2';
  $('round').textContent=G.match?['QF','SF','Final'][3-tournament.rounds.length+tournament.r]:G.cup?(G.cup.score.every(x=>x===1)?'Final':'Race '+G.cup.round):'Duel';
 }
 G.t=0;G.countdown=null;G.vorschau=modus==='rennen'?{t:0,dauer:opt.ohneVorschau?0:4.6}:null;G.laeuft=modus!=='rennen';G.pause=false;G.fertigZeit=null;G.renn=0;
 document.body.classList.toggle('split',n>1);document.body.classList.toggle('tafel',G.einst.tafel);document.body.classList.toggle('beruehrung',beruehrung||G.einst.tafel);
 document.body.classList.toggle('nur-hoeren',G.einst.ansage==='hoeren');
 document.body.classList.toggle('profi',G.einst.profi);
 document.body.classList.toggle('frei-modus',modus==='frei');
 for(let i=0;i<2;i++){const h=$('halb'+i);if(!h)continue;h.hidden=i>=n;
  h.querySelector('.k-team').textContent=n>1?G.spieler[i]?.name||'':'';h.style.setProperty('--team',FARBE[i]);
  h.querySelector('.tempo').classList.remove('an');
  h.querySelector('.s-platz').hidden=true;
  h.querySelector('.meldung').hidden=true;h.querySelector('.ziel-banner').hidden=true;
  h.querySelector('.karte').hidden=modus==='frei';h.querySelector('.status').hidden=modus==='frei';}
 if($('frei'))$('frei').hidden=modus!=='frei';
 if($('karteKnopf'))$('karteKnopf').hidden=modus!=='frei';
 ['pause','woerter','grosskarte'].forEach(id=>{if($(id))$(id).hidden=true;});
 zeige('stage');
 if(G.strecke){const ziel=welt.orte[G.strecke.ziel.ort].en;
  G.spieler.forEach(s=>{const a=L.ansage(welt,s.nav);s.text='Start! '+a.text;s.zielText='🏁 Your goal: '+ziel+'.';zeigeText(s,s.zielText+' Listen to the navigator!');});
  const s0=G.spieler[0];setTimeout(()=>{if(G.spieler[0]===s0&&G.vorschau)sprich('Drive to '+ziel+'. Listen to the navigator!',null,true);},400);
  sfx('whoosh');}
 syncReader();
 if($('countdown'))$('countdown').hidden=true;
 if($('vorschauHinweis'))$('vorschauHinweis').hidden=modus!=='rennen';
 if(G.einst.musik)musik('start');else musik('stop');musik('leise',false);
 starte3d();
 tonHinweis();
}
let weltNeu=true;
function freiStart(n){const e=welt.kanten.find(k=>k.art==='strasse'&&!k.quer&&k.reihe===Math.floor(L.NZ/2));const a=welt.knoten[e.a];return [{x:a.x+20,z:a.z-2.2,h:Math.PI/2}].slice(0,n);}
/* Vorschau vorbei: Countdown und erste Anweisung */
function vorschauEnde(){
 if(!G.vorschau)return;G.vorschau=null;if($('vorschauHinweis'))$('vorschauHinweis').hidden=true;
 G.countdown=3.2;countdownAnzeige();
 G.spieler.forEach(s=>karteText(s));
 const s0=G.spieler[0];sprich(s0.text,null,true);
}
function ueberspringen(){if(G.vorschau&&G.vorschau.t>0.4)G.vorschau.t=G.vorschau.dauer;}
function menu(){endTour();
 readerStandby();G.cup=null;G.match=false;G.co=false;G.zustand='menu';G.laeuft=false;musik('stop');musik('motorAus');try{speechSynthesis.cancel();}catch(e){}
 zeige('menu');bestwerte();document.body.classList.remove('split');
}

/* ---------------- Anzeige ---------------- */
function karteText(s){
 const h=$('halb'+s.i);if(!h)return;
 const t=h.querySelector('.k-text');if(!t)return;
 t.textContent=G.einst.ansage==='hoeren'?'🎧 Listen! (△ / Y / R = again)':s.text;
 syncReader();
 const k=h.querySelector('.karte');k.classList.remove('neu');void k.offsetWidth;k.classList.add('neu');
 k.classList.toggle('wende',!!s.wende);
}
function zeigeText(s,text){const h=$('halb'+s.i);if(!h)return;const t=h.querySelector('.k-text');if(t)t.textContent=text;const k=h.querySelector('.karte');if(k){k.classList.remove('wende');k.classList.remove('neu');void k.offsetWidth;k.classList.add('neu');}}
function melde(s,text,art,ms){
 const h=$('halb'+s.i);if(!h)return;const m=h.querySelector('.meldung');if(!m)return;
 m.textContent=text;m.className='meldung '+(art||'');m.hidden=false;clearTimeout(s.meldUhr);s.meldUhr=setTimeout(()=>{m.hidden=true;},ms||1800);
}
/* Text nur setzen, wenn er sich geaendert hat (spart Layout in jedem Bild) */
const texte=new WeakMap();
function schreibe(h,wahl,text){let m=texte.get(h);if(!m)texte.set(h,m={});const e=m[wahl]||(m[wahl]={el:h.querySelector(wahl)});if(e.text===text&&e.el.textContent===text)return false;e.text=text;e.el.textContent=text;return true;}
function statusAnzeige(){
 for(const s of G.spieler){const h=$('halb'+s.i);if(!h)continue;
  h.classList.toggle('inside',s.view==='cockpit'&&!G.vorschau&&s.zeit==null);
  const tacho=h.querySelector('.tacho'),kmh=Math.round(Math.abs(s.kart.v)*3.6);
  if(tacho.dataset.v!==String(kmh)){
   tacho.dataset.v=kmh;tacho.firstElementChild.textContent=kmh;
   tacho.style.setProperty('--speed',Math.min(1,kmh/(L.VBOOST*3.6)));
  }
  tacho.classList.toggle('boost',s.kart.boost>0||s.kart.exitBoost>0||s.kart.sling>0);
  const rpm=Math.round(s.kart.rpm/100)*100;
  schreibe(h,'.rev',(s.kart.v<-.2?'R':s.kart.gear)+' · '+rpm+' rpm');
  tacho.style.setProperty('--rpm',rpm/8800);
  const z=s.zeit!=null?s.zeit:Math.max(0,G.renn);
  schreibe(h,'.s-zeit',L.zeitText(z));
  if(s.nav)schreibe(h,'.s-fehler','✗ '+s.nav.fehler);
  if(schreibe(h,'.s-turbo','⚡'.repeat(s.kart.ladung)||'⚡ 0'))h.querySelector('.s-turbo').classList.toggle('leer',!s.kart.ladung);
  const pl=h.querySelector('.s-platz');
  if(pl){if(G.spieler.length<2||!s.nav||!G.laeuft){pl.hidden=true;}
   else if(G.t>s.platzUhr){s.platzUhr=G.t+0.3;const o=G.spieler[1-s.i];
    const r=x=>x.zeit!=null?-1e6+x.zeit:L.restweg(welt,x.nav,x.kart);const a=r(s),b=r(o),vorn=a<=b;
    if(s.wasAhead===false&&vorn&&s.zeit==null&&o.zeit==null&&G.renn>2&&Math.hypot(s.kart.x-o.kart.x,s.kart.z-o.kart.z)<15)s.kart.passUntil=G.t+1.5;
    s.wasAhead=vorn;
    pl.hidden=false;pl.textContent=Math.abs(a-b)<.35&&s.zeit==null&&o.zeit==null?'Joint 1st':vorn?'🥇 1st'+(s.zeit==null&&o.zeit==null&&b-a>=10?' · '+Math.round((b-a)/10)*10+' m ahead':''):'2nd'+(o.zeit==null&&s.zeit==null&&a-b>=10?' · '+Math.round((a-b)/10)*10+' m behind':'');
    pl.classList.toggle('vorn',vorn);}}}
}
function countdownAnzeige(){
 const c=$('countdown');if(!c)return;
 if(G.countdown==null){c.hidden=true;return;}
 const n=Math.ceil(G.countdown-0.2);
 c.hidden=false;c.textContent=n>=1?String(n):'GO!';c.classList.toggle('go',n<1);
}

/* ---------------- Navigator ---------------- */
function navEreignisse(s,ev,end=G.renn,step=0){
 for(const e of ev){
  if(e.art==='richtig'){
   const k=s.kart,exit=welt.knoten[s.nav.gerade.nach],origin=welt.knoten[s.nav.gerade.von];
   const aligned=(Math.sin(k.h)*(exit.x-origin.x)-Math.cos(k.h)*(exit.z-origin.z))/L.A;
   const perfect=s.clean&&k.v>=8&&!k.rutscht&&!k.contact&&aligned>.88&&Math.abs(k.drift)<.12;
   k.ladung=Math.min(3,k.ladung+1);
   if(perfect){
    s.corners++;k.charge+=.5;
    if(k.charge>=1){k.charge--;k.ladung=Math.min(3,k.ladung+1);}
   }
   s.clean=true;sfx('richtig');melde(s,perfect?'Perfect Corner! +⚡':'✔ Good! +⚡','gut');
  }
  if(e.art==='falsch'){s.clean=false;sfx('falsch');melde(s,'✗ Wrong way!','schlecht',2400);}
  if(e.art==='gewendet'){sfx('wende');s.wende=false;s.text=s.text.replace(/^Turn around\. /,'');karteText(s);melde(s,'✔ Good!','gut');}
  if(e.art==='ansage'){
   const a=L.ansage(welt,s.nav);s.wende=!!e.wende;
   s.text=(e.wende?'Turn around. ':'')+a.text;
   if(e.neu){karteText(s);sprich((ev.some(x=>x.art==='falsch')?'Oops! Wrong way. ':'')+s.text,s.i);}
   else{const t=$('halb'+s.i)?.querySelector('.k-text');if(t&&G.einst.ansage!=='hoeren')t.textContent=s.text;syncReader();}
  }
  if(e.art==='ziel')imZiel(s,end-step*(1-(e.fraction??1)));
 }
}
function wiederholen(i){if(G.co)return;const s=G.spieler[i];if(!s||!G.strecke||s.zeit!=null||G.vorschau)return;
 if(G.einst.profi){melde(s,'Pro: no repeats!','info',1200);return;}
 sprich(s.text,s.i,true);karteText(s);}
/* Erinnerung kurz vor der Abbiegung: "Now turn left!" */
function erinnern(s){
 if(!G.einst.erinnerung||G.einst.profi||!s.nav||s.zeit!=null||!G.laeuft)return;
 const b=L.bisAbbiegung(welt,s.nav,s.kart);if(!b)return;
 const key=(b.ziel?'z':b.knoten)+':'+s.nav.pfad.length;
 if(s.erinnert===key)return;
 if(b.ziel){if(b.d<40){s.erinnert=key;const t='Nearly there! Look for '+welt.orte[s.nav.ziel.ort].en+'.';melde(s,t,'info',2200);sprich(t,s.i);}return;}
 if(b.d<30&&b.d>9){s.erinnert=key;const lr=b.drehung===1?'right':'left';
  const t=b.rund?'Now turn '+lr+' at the roundabout!':'Now turn '+lr+'!';
  sfx('erinnerung');melde(s,t,'info',1600);sprich(t,s.i);}
}
/* Hinweis: Pfeil an der naechsten Abbiegung (kostet einen Stern) */
function hilfe(i){
 if(G.co)return false;
 const s=G.spieler[i];if(!s||!s.nav||s.zeit!=null||!G.laeuft)return false;
 const P=s.nav.pfad,a=L.ansage(welt,s.nav);
 let ziel=null;
 if(s.nav.gerade.von!==P[0]||s.nav.gerade.nach!==P[1]){const k=welt.knoten[s.nav.gerade.nach];ziel={x:k.x,z:k.z,h:L.richtung(welt.knoten[s.nav.gerade.nach],welt.knoten[s.nav.gerade.von])*Math.PI/2};}
 else if(a.ende!=null){const idx=P.indexOf(a.ende),k=welt.knoten[a.ende],n=welt.knoten[P[idx+1]];ziel={x:k.x,z:k.z,h:L.richtung(k,n)*Math.PI/2};}
 else ziel={x:G.strecke.ziel.x,z:G.strecke.ziel.z,h:L.richtung(welt.knoten[s.nav.ziel.von],welt.knoten[s.nav.ziel.nach])*Math.PI/2};
 s.pfeil=ziel;s.pfeilBis=G.t+5;s.hilfe++;melde(s,'Follow the yellow arrow (help: −1 ★)','info',2600);return true;
}
function imZiel(s,time){
 s.zeit=Math.round(time*1000)/1000;syncReader();s.zielT=G.t-(G.renn-time);
 G.firstFinish=Math.min(G.firstFinish??Infinity,s.zielT);sfx('ziel');
 try{if(R&&R.partikel)R.partikel('konfetti',s.kart.x,1.2,s.kart.z,160);}catch(e){}
 zeigeText(s,'🏁 You found '+welt.orte[G.strecke.ziel.ort].en+'. Well done!');
 const h=$('halb'+s.i);
 const erster=G.spieler.filter(x=>x.zeit!=null).length===1;
 if(h){const b=h.querySelector('.ziel-banner');b.hidden=false;b.innerHTML='<b>🏁 Finish!</b><span>'+L.zeitText(s.zeit)+'</span>';}
 if(G.spieler.every(x=>x.zeit!=null)){G.fertigZeit=G.t+1.5;}
 else if(G.spieler.length>1&&erster){G.fertigZeit=null;G.wartenBis=G.t+45;}
}

/* ---------------- Ergebnis ---------------- */
function turnHistory(log){
 if(!log.length)return '';
 let run=0,best=0;
 const marks=log.map(step=>{
  run=step.ok?run+1:0;
  best=Math.max(best,run);
  return step.ok?'<i>✓</i>':'<i class="miss">×</i>';
 });
 return '<div class="turns"><strong>Best streak · '+best+' in a row</strong><div aria-hidden="true">'+marks.join('')+'</div></div>';
}
function garageState(n){
 const kit=$('kit');if(!kit)return;
 const count=n||0,next=[1,3,6].find(a=>a>count);
 [0,1,3,6].forEach((a,i)=>kit.options[i].disabled=count<a);
 $('kitInfo').textContent=next?count+' / '+next+' races · Next kit at '+next:'All four kits unlocked';
}
function ergebnis(){
 if(G.zustand==='ende')return;
 G.laeuft=false;G.zustand='ende';musik('leise',true);musik('motorAus');try{speechSynthesis.cancel();}catch(e){}
 const d=laden();d.best=d.best||{};d.sterne=d.sterne||{};d.rennen=(d.rennen||0)+1;
 const lg=G.einst.laenge,teile=[];let neuBest=false;
 const sortiert=G.spieler.slice().sort((a,b)=>(a.zeit==null?1e9:a.zeit)-(b.zeit==null?1e9:b.zeit));
 const photo=sortiert.length===2&&sortiert[1].zeit!=null&&Math.round((sortiert[1].zeit-sortiert[0].zeit)*1000)<=600;
 $('filmActions').hidden=!R||G.film.length<2;
 $('photo').hidden=!photo;
 if(photo)$('photo').textContent='Photo finish · '+(sortiert[1].zeit-sortiert[0].zeit).toFixed(3)+' s';
 const draw=sortiert.length===2&&sortiert[0].zeit!=null&&sortiert[0].zeit===sortiert[1].zeit;
 const winner=!draw&&sortiert[0].zeit!=null?sortiert[0]:null;
 for(const s of G.spieler){
  const st=s.zeit==null?0:Math.max(1,L.sterne(s.nav)-(s.hilfe?1:0));
  if(s.zeit!=null&&(!d.best[lg]||s.zeit<d.best[lg])){d.best[lg]=Math.round(s.zeit*10)/10;neuBest=true;}
  d.sterne[lg]=Math.max(d.sterne[lg]||0,st);
  teile.push('<div class="e-karte" style="--team:'+FARBE[s.i]+'"><p class="e-name">'+(G.spieler.length>1&&winner===s?'🏆 ':'')+esc(s.name)+'</p>'
   +'<p class="e-sterne" aria-label="'+st+' stars">'+'★'.repeat(st)+'☆'.repeat(3-st)+'</p>'
   +'<p class="e-zeit">'+(s.zeit!=null?(photo?s.zeit.toFixed(3)+' s':L.zeitText(s.zeit)):'did not finish')+'</p>'
   +'<p>'+s.nav.richtig+' correct · '+s.nav.fehler+' wrong '+(s.nav.fehler===1?'turn':'turns')+(s.hilfe?' · help: '+s.hilfe:'')+'</p><p class="tech">'+s.corners+' perfect · '+(s.kart.driftWins||0)+' drift boosts'+(s.launch?' · Perfect Start':'')+'</p>'+turnHistory(s.nav.log)+'</div>');
 }
 sichern(d);
 $('cupResult').hidden=$('cupActions').hidden=!G.cup;
 $('gleich').parentElement.hidden=!!G.cup||G.match;
 $('matchActions').hidden=!G.match;
 readerStandby();
 if(G.match){
  advance(winner);
  $('showDraw').textContent=tournament.champion?'View champion':tournament.tie?'Replay tied race':'View bracket';
 }
 let title=draw?'Dead heat!':G.spieler.length>1&&winner?winner.name+' wins!':neuBest?'New best time!':'Finish!';
 if(G.cup){
  const cup=G.cup;
  if(winner)cup.score[winner.i]++;
  cup.done=cup.score.includes(2);
  cup.draw=draw;
  if(cup.done)title=winner.name+' wins the cup!';
  else if(winner)title=winner.name+' wins race '+cup.round+'!';
  $('cupResult').innerHTML='<span>'+esc(G.spieler[0].name)+'</span><b>'+cup.score.join(' – ')+'</b><span>'+esc(G.spieler[1].name)+'</span>';
  $('cupNext').textContent=cup.done?'New cup':draw?'Replay this race':cup.score.every(x=>x===1)?'Start the final':'Next race';
 }
 garageState(d.rennen);
 $('gift').textContent=({1:'Gulf mint',3:'Midnight gold',6:'Prism'})[d.rennen]?$('kit').options[[1,3,6].indexOf(d.rennen)+1].text+' unlocked · Team garage':'';
 $('overTitel').textContent=G.match&&tournament.champion?tournament.champion+' wins the championship!':title;
 if(G.spieler.length===2){
  document.querySelector('.l-0').textContent='— '+G.spieler[0].name;
  document.querySelector('.l-1').textContent='— '+G.spieler[1].name;
 }else document.querySelector('.l-0').textContent='— Your route';
 $('ergebnis').innerHTML='<div class="e-raster">'+teile.join('')+'</div><p class="e-ziel">The finish was at <b lang="en">'+esc(welt.orte[G.strecke.ziel.ort].en)+'</b>.</p>';
 /* Protokoll: alle Abbiegungen */
 $('protokoll').innerHTML=G.spieler.map(s=>'<div class="p-spalte" style="--team:'+FARBE[s.i]+'"><h3>'+(G.spieler.length>1?esc(s.name)+': ':'')+'your directions</h3><ol lang="en">'
  +s.nav.log.map(x=>{const t=esc(x.text.replace(/^Start! /,'').replace(/^Turn around\. /,''));
   return x.ok?'<li class="ok">✔ '+t+'</li>':'<li class="nein">✗ '+(x.getan?'You '+x.getan+'. ':'')+'The navigator said: <i>'+t+'</i></li>';}).join('')+'</ol></div>').join('');
 document.body.classList.toggle('zwei',G.spieler.length>1);
 zeige('over');
 karteZeichnen($('ergebnisKarte'),{route:G.strecke.pfad,spuren:G.spieler.map(s=>s.spur),ziel:G.strecke.ziel});
 try{$('overTitel').focus();}catch(e){}
 if(photo&&!calmMotion())beginReplay(true);
}

/* ---------------- Karte (2D) ---------------- */
function karteZeichnen(cv,o){
 if(!cv||!cv.getContext)return;const g=cv.getContext('2d');if(!g)return;
 o=o||{};const W=cv.width,H=cv.height,X2=(L.NX-1)*L.A,Z2=(L.NZ-1)*L.A,rand=24;
 const sk=Math.min((W-2*rand)/(X2+2*L.H),(H-2*rand)/(Z2+2*L.H)),ox=(W-(X2)*sk)/2,oz=(H-(Z2)*sk)/2;
 const px=x=>ox+x*sk,pz=z=>oz+z*sk;
 g.fillStyle='#7BAE5E';g.fillRect(0,0,W,H);
 g.fillStyle='#55595F';g.fillRect(px(-L.H),pz(-L.H),(X2+2*L.H)*sk,(Z2+2*L.H)*sk);
 for(const b of welt.bloecke)if(b.art==='normal'){g.fillStyle='#C9C6BE';g.fillRect(px(b.x1),pz(b.z1),(b.x2-b.x1)*sk,(b.z2-b.z1)*sk);
  for(const l of b.lots){g.fillStyle=l.typ==='ort'?'#F4E3B5':'#B9A79A';g.fillRect(px(l.x1)+1,pz(l.z1)+1,(l.x2-l.x1)*sk-2,(l.z2-l.z1)*sk-2);}}
 for(const f of welt.flaechen){g.fillStyle=f.modell==='park'?'#4E8A3E':'#5FA04A';g.fillRect(px(f.x1),pz(f.z1),(f.x2-f.x1)*sk,(f.z2-f.z1)*sk);}
 {const e=welt.zone,a=welt.knoten[e.a],b=welt.knoten[e.b];g.fillStyle='#B98C6E';
  if(e.quer)g.fillRect(px(a.x-L.H),pz(a.z+L.H),2*L.H*sk,(b.z-a.z-2*L.H)*sk);else g.fillRect(px(a.x+L.H),pz(a.z-L.H),(b.x-a.x-2*L.H)*sk,2*L.H*sk);}
 for(const k of welt.knoten)if(k.rund){g.fillStyle='#7BAE5E';g.beginPath();g.arc(px(k.x),pz(k.z),L.INSEL*sk,0,7);g.fill();}
 /* Namen der Orte */
 if(o.namen!==false){g.textAlign='center';g.textBaseline='middle';
  for(const l of welt.lots)if(l.typ==='ort'){const O=welt.orte[l.ort];const fs=Math.max(9,Math.round(sk*4.2));g.font='700 '+fs+'px Inter, system-ui, sans-serif';
   const t=(O.kurz||O.schild).replace("ST MARY'S ",'');const cx=px((l.x1+l.x2)/2),cz=pz((l.z1+l.z2)/2);
   g.fillStyle=O.farbe;const w=g.measureText(t).width+8;g.fillRect(cx-w/2,cz-fs*0.7,w,fs*1.4);g.fillStyle='#FFFFFF';g.fillText(t,cx,cz+1);}
  for(const f of welt.flaechen){g.font='800 '+Math.max(10,Math.round(sk*5))+'px Inter, system-ui, sans-serif';g.fillStyle='#FFFFFF';g.fillText(f.schild,px((f.x1+f.x2)/2),pz((f.z1+f.z2)/2));}
  /* Strassennamen */
  g.font='italic 600 '+Math.max(9,Math.round(sk*3.6))+'px Inter, system-ui, sans-serif';g.fillStyle='#FFFFFF';
  for(let j=0;j<L.NZ;j++){g.save();g.translate(px(L.A*0.5),pz(j*L.A));g.fillText(welt.reiheName[j],0,1);g.restore();}
  for(let i=0;i<L.NX;i++){g.save();g.translate(px(i*L.A),pz(L.A*1.5));g.rotate(-Math.PI/2);g.fillText(welt.spalteName[i],0,1);g.restore();}
 }
 /* Route und Spuren */
 if(o.route){g.setLineDash([10,8]);g.strokeStyle='#FFC845';g.lineWidth=5;g.beginPath();o.route.forEach((n,i)=>{const k=welt.knoten[n];if(i===0)g.moveTo(px(k.x),pz(k.z));else g.lineTo(px(k.x),pz(k.z));});
  if(o.ziel)g.lineTo(px(o.ziel.x),pz(o.ziel.z));g.stroke();g.setLineDash([]);}
 (o.spuren||[]).forEach((sp,i)=>{if(!sp.length)return;g.strokeStyle=FARBE[i];g.lineWidth=3.5;g.beginPath();sp.forEach((p,j)=>{if(j===0)g.moveTo(px(p[0]),pz(p[1]));else g.lineTo(px(p[0]),pz(p[1]));});g.stroke();});
 if(o.ziel){g.font='26px "Apple Color Emoji","Segoe UI Emoji",sans-serif';g.textAlign='center';g.fillText('🏁',px(o.ziel.x),pz(o.ziel.z)-6);}
 if(o.route){const k=welt.knoten[o.route[0]];g.fillStyle='#2E9E4F';g.beginPath();g.arc(px(k.x),pz(k.z),7,0,7);g.fill();}
 /* eigener Standort */
 (o.karts||[]).forEach((k,i)=>{g.save();g.translate(px(k.x),pz(k.z));g.rotate(k.h);g.fillStyle=FARBE[i];g.strokeStyle='#FFFFFF';g.lineWidth=2;
  g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.closePath();g.fill();g.stroke();g.restore();});
}

/* ---------------- Eingabe ---------------- */
const beruehrung=typeof window!=='undefined'&&('ontouchstart' in window||(navigator.maxTouchPoints||0)>0);
const tasten=new Set();
const touch=[{},{}];
const KN={R2:7,A:0,B:1,X:2,Y:3,LB:4,RB:5,SELECT:8,START:9,HOCH:12,RUNTER:13,LINKS:14,RECHTS:15};
let padQuelle=()=>{try{return navigator.getGamepads?[...navigator.getGamepads()]:[];}catch(e){return [];}};
const PAD={alt:new Map(),stand:[],fokus:null,bereich:undefined,anzahl:-1};
const tot=v=>Math.abs(v||0)<0.15?0:(v-Math.sign(v)*0.15)/0.85;
function padLesen(){
 const roh=(padQuelle()||[]).filter(p=>p&&p.connected!==false&&p.buttons&&p.buttons.length);
 PAD.stand=roh.map(p=>{const halt=new Set();p.buttons.forEach((b,i)=>{if(b&&(b.pressed||b.value>0.5))halt.add(i);});
  const alt=PAD.alt.get(p.index)||new Set(),neu=new Set([...halt].filter(i=>!alt.has(i)));PAD.alt.set(p.index,halt);
  const a=p.axes||[],w=i=>{const b=p.buttons[i];return b?Math.max(b.value||0,b.pressed?1:0):0;};
  return {device:p,index:p.index,lx:tot(a[0]),ly:tot(a[1]),l2:w(6),r2:w(7),halt,neu};});
 return PAD.stand;
}
/* Eingabe fuer Spieler i */
function eingabe(i){
 const n=G.spieler.length,p=PAD.stand,c=n>1?p[i]:(p.length?p[0]:null);
 const k=t=>tasten.has(t);
 let lenk=0,gas=0,bremse=0,boost=false,device='keys';
 let hand=n===1?k('f')||k('shift'):i?k('shift'):k('f');
 const links=n>1?(i?k('arrowleft'):k('a')):(k('a')||k('arrowleft')),rechts=n>1?(i?k('arrowright'):k('d')):(k('d')||k('arrowright'));
 const vor=n>1?(i?k('arrowup'):k('w')):(k('w')||k('arrowup')),zur=n>1?(i?k('arrowdown'):k('s')):(k('s')||k('arrowdown'));
 if(links)lenk-=1;if(rechts)lenk+=1;if(vor)gas=1;if(zur)bremse=1;
 const T=touch[i]||{};hand||=!!T.hand;if(T.links||T.rechts)device='touch';if(T.links)lenk-=1;if(T.rechts)lenk+=1;if(T.gas)gas=1;if(T.bremse)bremse=1;
 const alle=n>1?(c?[c]:[]):p;
 for(const q of alle){if(q.lx){device='pad';lenk+=q.lx*(.58+.42*q.lx*q.lx);}
  hand||=q.halt.has(10);if(q.halt.has(KN.LINKS))lenk-=1;if(q.halt.has(KN.RECHTS))lenk+=1;gas=Math.max(gas,q.r2,q.halt.has(KN.A)?1:0);bremse=Math.max(bremse,q.l2,q.halt.has(KN.B)?1:0);
  if(q.neu.has(KN.X)||q.neu.has(KN.RB))boost=true;}
 if(G.einst.autogas&&!bremse)gas=Math.max(gas,0.85);
 return {device,hand,lenk:Math.max(-1,Math.min(1,lenk)),gas,bremse,boost:boost||!!T.boostJetzt};
}
const DIALOGE=['pause','woerter','grosskarte'];
function padBereich(){
 if(G.zustand==='replay')return $('review');
 if(!$('board').hidden)return $('board');
 if($('stage')&&!$('stage').hidden){for(const id of DIALOGE){const e=$(id);if(e&&!e.hidden)return e;}return null;}
 if($('over')&&!$('over').hidden)return $('over');
 if($('menu')&&!$('menu').hidden)return $('menu');
 return null;
}
const sichtbar=e=>!!e&&!e.disabled&&!e.closest('[hidden]');
function padZiele(b){return b?[...b.querySelectorAll('button,input,select,summary,a[href]')].filter(sichtbar):[];}
function padFokus(e){document.querySelectorAll('.pad-fokus').forEach(x=>x.classList.remove('pad-fokus'));PAD.fokus=e||null;if(e){e.classList.add('pad-fokus');try{e.focus({preventScroll:true});}catch(_){}try{e.scrollIntoView&&e.scrollIntoView({block:'nearest'});}catch(_){}}}
function padSchritt(liste,d){if(!liste.length)return;let i=liste.indexOf(PAD.fokus);if(i<0)i=d>0?-1:liste.length;padFokus(liste[(i+d+liste.length)%liste.length]);}
function padAnzeige(n){
 if(n===PAD.anzahl)return;PAD.anzahl=n;
 const el=$('padStatus');if(el){el.textContent=n?'🎮 '+n+(n===1?' controller connected':' controllers connected')+(n>=2?' – two teams can race in split screen.':'.'):'🎮 No controller found. Connect a controller (Bluetooth or cable) and press a button.';el.classList.toggle('an',n>0);}
}
function padTick(){
 const P=padLesen();padAnzeige(P.length);
 if(!P.length)return;
 const neu=new Set();P.forEach(p=>p.neu.forEach(x=>neu.add(x)));
 if(neu.size)musik('wecken');
 const b=padBereich();
 if(b!==PAD.bereich){PAD.bereich=b;padFokus(b&&b.id!=='menu'&&b.id!=='over'||b&&neu.size?padZiele(b).find(e=>e.matches('.primaer'))||padZiele(b)[0]:null);if(b)return;}
 if(b){
  const z=padZiele(b);
  if(PAD.fokus&&(!b.contains(PAD.fokus)||!sichtbar(PAD.fokus)))padFokus(null);
  const hoch=neu.has(KN.HOCH)||neu.has(KN.LINKS)||neu.has(KN.LB),runter=neu.has(KN.RUNTER)||neu.has(KN.RECHTS)||neu.has(KN.RB);
  if((hoch||runter)&&!PAD.fokus){padFokus(z.find(e=>e.matches('.primaer'))||z[0]);return;}
  if(hoch)padSchritt(z,-1);if(runter)padSchritt(z,1);
  if(neu.has(KN.A)){if(PAD.fokus)PAD.fokus.click();else padFokus(z.find(e=>e.matches('.primaer'))||z[0]);}
  if(neu.has(KN.B)){if(b.id==='review')stopReplay();else if(b.id==='pause')fortsetzen();else if(b.id==='woerter'||b.id==='grosskarte')b.hidden=true;}
  if(neu.has(KN.START)&&b.id==='pause')fortsetzen();
  return;
 }
 /* im Spiel */
 const n=G.spieler.length;
 P.forEach((p,j)=>{const i=n>1?j:0;if(i>=n)return;
  if(p.neu.has(KN.A)||p.neu.has(KN.X)||p.neu.has(KN.R2))ueberspringen();
  if(p.neu.has(KN.Y))wiederholen(i);
  if(p.neu.has(KN.SELECT))hilfe(i);
  if(p.neu.has(11))changeCamera(i);
  if(p.neu.has(KN.LB))sfx('hupe');
  if(p.neu.has(KN.START))pausieren();
 });
}
function padSchleife(){try{padTick();}catch(e){}requestAnimationFrame(padSchleife);}

/* A bounded history of poses. Playback never calls the driving or scoring code. */
const calmMotion=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function recordRace(){
 if(!G.strecke||!G.laeuft||G.t-G.lastCapture<.025)return;
 if(G.firstFinish!=null&&G.t>G.firstFinish+1.15)return;
 G.lastCapture=G.t;
 const karts=G.spieler.map(({kart:k})=>({...k,wheels:k.wheels.slice(),wheelSpeed:k.wheelSpeed.slice()}));
 G.film.push({t:G.t,karts});
 while(G.film.length>260||G.film[0].t<G.t-7)G.film.shift();
}
function reviewView(karts,mode,focus){
 const k=karts[focus],a=k.h,fx=Math.sin(a),fz=-Math.cos(a);
 if(G.review.orbit){const o=G.review.orbit;
  return {cam:[o.x+Math.sin(o.a)*o.d*Math.cos(o.p),.87+Math.sin(o.p)*o.d,o.z+Math.cos(o.a)*o.d*Math.cos(o.p)],ziel:[o.x,.87,o.z],fov:o.fov};}
 if(mode===3||mode===4){
  const side=mode===3?1:-1;
  if(!L.frei(welt,k.x+side*Math.cos(a)*3.54+fx*2,k.z+side*Math.sin(a)*3.54+fz*2,.24))return reviewView(karts,0,focus);
  return {cam:[k.x+side*Math.cos(a)*3.54+fx*2,.68,k.z+side*Math.sin(a)*3.54+fz*2],ziel:[k.x,.8,k.z],fov:49};
 }
 if(mode===0)return {cam:[k.x-fx*5.7,2.18,k.z-fz*5.7],ziel:[k.x+fx*3,1,k.z+fz*3],fov:64};
 if(mode===1)return {cam:[k.x-2,12,k.z+4],ziel:[k.x,.2,k.z],fov:58};
 const z=G.strecke.ziel,axis=welt.kanten[z.kante].quer;
 // Follow the approach, then lock the camera to the timing line.
 const distance=axis?k.z-z.z:k.x-z.x;
 const pan=Math.sign(distance)*Math.max(0,Math.abs(distance)-3.4);
 const x=z.x+(axis?0:pan),y=z.z+(axis?pan:0);
 return {cam:[x+(axis?6.45:0),4.45,y+(axis?0:6.45)],ziel:[x,.7,y],fov:74};
}
function beginReplay(photo=false){
 if(!R||G.film.length<2||G.zustand!=='ende')return;
 const winner=G.spieler.findIndex(s=>s.zeit!=null&&G.spieler.every(o=>o.zeit==null||s.zeit<=o.zeit));
 const first=G.firstFinish??G.film.at(-1).t;
 G.review={time:Math.max(G.film[0].t,first-(photo?1.1:5.5)),first,photo,mode:photo?2:0,focus:Math.max(0,winner),idx:0,manual:false};
 G.zustand='replay';document.body.classList.add('review');
 $('review').hidden=false;
 $('reviewTitle').textContent=photo?'PHOTO FINISH':'INSTANT REPLAY';
 $('speedSelect').textContent=photo?'¼×':'1×';
 G.review.speed=photo?.25:1;
 zeige('stage');R.resize();$('reviewDone').focus();
}
function stopReplay(){
 document.body.classList.remove('orbit');$('orbit').textContent='Photo mode';G.zustand='ende';G.review=null;document.body.classList.remove('review');
 $('review').hidden=true;zeige('over');$('overTitel').focus();
}
function replayFrame(dt){
 const r=G.review,film=G.film;
 const slowFinish=!r.manual&&!r.photo&&r.speed===1&&Math.abs(r.time-r.first)<.42;
 if(!r.orbit)r.time+=dt*r.speed*(slowFinish?.35:1);
 $('speedSelect').textContent=slowFinish?'0.35×':r.speed===1?'1×':'¼×';
 if(r.time>=film.at(-1).t){stopReplay();return;}
 while(r.idx<film.length-2&&film[r.idx+1].t<r.time)r.idx++;
 const a=film[r.idx],b=film[r.idx+1],u=Math.max(0,Math.min(1,(r.time-a.t)/(b.t-a.t)));
 const karts=a.karts.map((k,i)=>{
  const next=b.karts[i],pose={...k};
  for(const key of ['x','z','y','rad','drift','v','lenk','roll','pitch','heave'])pose[key]+=(next[key]-k[key])*u;
  pose.h+=L.winkel(next.h-k.h)*u;
  return pose;
 });
 if(!r.manual&&!r.photo)r.mode=r.time>r.first-.75?2:r.time>r.first-2?4:r.time>r.first-3.6?1:3;
 $('reviewAngle').textContent=['Chase','Aerial','Finish line','Track left','Track right'][r.mode]+' ↻';
 $('reviewClock').textContent=(r.time-r.first).toFixed(2)+' s';
 r.pose=karts[r.focus];R.frame({t:r.time,karts,views:[reviewView(karts,r.mode,r.focus)],laeuft:true,replay:true});
}
function rumble(s,power,duration,bass=.78){
 if(!G.einst.vibration||G.t<(s.buzzUntil||0)&&power<.65)return;
 const pad=PAD.stand[s.i]?.device;
 if(!pad)return;
 try{
  const actor=pad.vibrationActuator||pad.hapticActuators?.[0];
  const job=actor?.playEffect?actor.playEffect('dual-rumble',{duration,startDelay:0,weakMagnitude:power,strongMagnitude:Math.min(1,power*bass)}):actor?.pulse?.(power,duration);
  job?.catch(()=>{});
  s.buzzUntil=G.t+duration/1000+.045;
 }catch(_){}
}
function changeCamera(i){
 const s=G.spieler[i];if(!s)return;
 s.view=nextView(s.view);s.cam=null;
}
const nextView=v=>({chase:'low',low:'bumper',bumper:'cockpit',cockpit:'chase'}[v]||'chase');

/* ---------------- Kamera ---------------- */
const ruheWunsch=window.matchMedia?.('(prefers-reduced-motion: reduce)');
function kamera(s,dt){
 const k=s.kart,c=s.cam||(s.cam={yaw:k.h,x:k.x,z:k.z,fov:70});
 /* nach dem Ziel: langsam um den Kart herum */
 if(s.zeit!=null){const a=c.yaw+Math.PI+(calmMotion()?0:(G.t-s.zielT)*.78);
  let r=6.5;
  for(let d=1;d<6.5;d+=.3)if(!L.frei(welt,k.x+Math.sin(a)*d,k.z-Math.cos(a)*d,.3)){r=Math.max(1.7,d-.4);break;}return {cam:[k.x+Math.sin(a)*r,3.2,k.z-Math.cos(a)*r],ziel:[k.x,1.0,k.z],fov:62};}
 // Blick in die Kurve, sanftes Ausfedern hinter Hindernissen.
 const ruhig=ruheWunsch?.matches;
 const v=Math.max(0,k.v),kurve=k.lenk*Math.min(1,v/12);
 const folge=rate=>1-Math.exp(-rate*dt);
 c.yaw+=L.winkel(k.h-c.yaw)*folge(5+v*0.26);
 c.blick=(c.blick||0)+(kurve-(c.blick||0))*folge(6);
 const easy=k.profile==='easy',low=s.view==='low';
 const motion=ruhig?0:easy?.48:1;
 c.slide=(c.slide||0)+(k.drift-(c.slide||0))*folge(5);
 const grid=G.strecke?Math.max(0,1-v/9):0;
 const surge=k.boost>0||k.exitBoost>0||k.sling>0;
 c.pull=(c.pull||0)+((surge?.48:0)-k.load*.39-(c.pull||0))*folge(7);
 c.sway=(c.sway||0)+(k.yawRate*.103-(c.sway||0))*folge(4.5);
 c.bump=(c.bump||0)+((k.landung?.28:0)-(c.bump||0))*folge(k.landung?48:9);
 const dist=(low?4.22:5.14)+v*.032+grid*.81+motion*c.pull;
 const trail=c.yaw-(c.slide*.39+c.sway*.36)*motion,fx=Math.sin(trail),fz=-Math.cos(trail);
 let frei=dist;
 for(let t=1;t<=dist;t+=0.35)if(!L.frei(welt,k.x-fx*t,k.z-fz*t,0.4)){frei=Math.max(1.6,t-0.55);break;}
 const d=c.dist=Math.min(frei,(c.dist||frei)+(dist-(c.dist||frei))*folge(4));
 const fov=ruhig?67:62+motion*(v*.58+(surge?9:0));c.fov+=(fov-c.fov)*folge(4);
 s.wackeln=Math.max(0,(s.wackeln||0)-dt*2.2);
 const r=()=>ruhig?0:(Math.random()-0.5)*s.wackeln*0.55;
 const blick=c.yaw+(c.blick*.24+c.slide*.25+c.sway*.69)*motion;
 const normal={cam:[k.x-fx*d+r(),(low?.69:1.65)+d*.126+k.y*.6+motion*(k.heave*.56-c.bump-k.load*.13)+r(),k.z-fz*d+r()],
  ziel:[k.x+Math.sin(blick)*5,(low?.97:1.39)+.42*grid+k.y*.5,k.z-Math.cos(blick)*5],
  roll:-motion*(.026*c.blick+.21*k.roll),fov:c.fov};
 if(s.view==='bumper'&&!G.vorschau){
  return {nose:s.i,cam:[k.x+Math.sin(k.h)*1.31,.45+k.y+motion*k.heave,k.z-Math.cos(k.h)*1.31],ziel:[k.x+Math.sin(k.h+c.blick*.12)*12,.76+k.y,k.z-Math.cos(k.h+c.blick*.12)*12],fov:c.fov+11,roll:-motion*k.roll*.3};
 }
 if(s.view==='cockpit' &&!G.vorschau){
  const h=k.h+k.drift*.56+motion*(c.blick*.13+c.sway*.38),y=1.19+k.y+motion*(k.heave*.65-k.load*.087-c.bump*.45);
  return {cockpit:s.i,cam:[k.x-motion*Math.cos(h)*c.sway*.34,y,k.z-motion*Math.sin(h)*c.sway*.34],ziel:[k.x+Math.sin(h)*8,y-.68+motion*k.pitch*2,k.z-Math.cos(h)*8],roll:-k.roll*motion*.4,fov:c.fov+10};
 }
 if(G.vorschau&&G.strecke){/* Vorschau: vom Ziel zurueck zum Start */
  const V=G.vorschau,f=Math.min(1,V.t/Math.max(0.01,V.dauer)),e=f<0.35?0:(f-0.35)/0.65,sm=e*e*(3-2*e);
  const Z=G.strecke.ziel,lot=welt.lots[Z.lot],lx=(lot.x1+lot.x2)/2,lz=(lot.z1+lot.z2)/2;
  const ax=Z.x+(Z.x-lx)*0.9,az=Z.z+(Z.z-lz)*0.9,dreh=(1-f)*0.6;
  if(!ruhig&&f>.67&&f<.855){
   const a=k.h+.71+(f-.67)*2.8;
   return {cam:[k.x+Math.sin(a)*2.61,1.14,k.z-Math.cos(a)*2.61],ziel:[k.x,1.05,k.z],fov:43};
  }
  const von={cam:[ax+Math.sin(dreh)*8,10+22*(1-f),az+Math.cos(dreh)*8],ziel:[(Z.x+lx)/2,2.5,(Z.z+lz)/2]};
  const m=(a,b)=>a.map((x,i)=>x+(b[i]-x)*sm);
  return {cam:m(von.cam,normal.cam),ziel:m(von.ziel,normal.ziel),fov:62+(c.fov-62)*sm};
 }
 return normal;
}

/* ---------------- Schleife ---------------- */
function update(dt,eing){
 if(G.zustand!=='spiel'&&G.zustand!=='laden')return;
 if(G.pause)return;
 if(G.co&&document.body.classList.contains('separate')&&!readerOpen()){
  syncReader();$('readerInfo').textContent='Cards are back on the race screen.';
 }
 G.t+=dt;
 if(G.vorschau){G.vorschau.t+=dt;if(G.vorschau.t>=G.vorschau.dauer)vorschauEnde();}
 if(G.countdown!=null){
  const alt=Math.ceil(G.countdown-0.2);G.countdown-=dt;const n=Math.ceil(G.countdown-0.2);
  if(n!==alt){if(n>=1)sfx('piep');else{sfx('los');G.laeuft=true;}}
  if(G.countdown<=-0.8)G.countdown=null;
  countdownAnzeige();
 }
 if(G.laeuft)G.renn+=dt;
 const karts=G.spieler.map(s=>s.kart);
 for(const s of G.spieler){
  let inp=eing?eing(s.i):G.auto&&s.nav?L.autopilot(welt,s.nav,s.kart):eingabe(s.i);
  const pressed=inp.gas>.55;
  if(!G.laeuft&&G.countdown!=null){
   const rev=pressed?7900:1200;
   s.kart.launchRPM=(s.kart.launchRPM||1200)+(rev-(s.kart.launchRPM||1200))*(1-Math.exp(-dt*12));
  }
  if(G.countdown!=null&&!G.einst.autogas&&pressed&&!s.throttle&&Math.abs(G.countdown-.2)<.18)s.armed=true;
  s.throttle=pressed;
  if(!pressed)s.armed=false;
  if(G.laeuft&&s.armed){
   s.armed=false;
   if(pressed){s.kart.boost=.48;s.launch=true;melde(s,'Perfect Start!','gut',1100);sfx('boost',.83);rumble(s,.52,160);}
  }
  if(!G.laeuft||s.zeit!=null){inp={lenk:s.zeit!=null?0:inp.lenk,gas:0,bremse:s.zeit!=null&&s.kart.v>.6?.4:0,boost:false};}
  if(touch[s.i])touch[s.i].boostJetzt=false;
  const {exitCount,nearMiss,passes,gear}=s.kart;
  const vorher=s.kart.geboostet||0,drifts=s.kart.driftWins||0;
  /* in kleinen Schritten rechnen: genaue Kollision auch bei schneller Fahrt */
  const n=Math.max(1,Math.ceil(dt/0.017));
  let stoss=0,landung=false;
  for(let j=0;j<n;j++){L.fahren(welt,s.kart,j?Object.assign({},inp,{boost:false}):inp,dt/n,karts);
   stoss=Math.max(stoss,s.kart.stoss);landung||=s.kart.landung;
   if(s.kart.contact||s.kart.rutscht||s.kart.surface==='grass')s.clean=false;
   if(s.nav&&G.laeuft&&s.zeit==null)navEreignisse(s,L.navSchritt(welt,s.nav,s.kart,dt/n),G.renn-dt+(j+1)*dt/n,dt/n);}
  s.kart.stoss=stoss;s.kart.landung=landung;
  if(s.kart.driftWins>drifts)melde(s,'Drift Boost! +⚡','gut',1000);
  if(!G.laeuft&&G.countdown!=null)s.kart.rpm=s.kart.launchRPM;
  if(s.kart.exitCount>exitCount&&s.zeit==null){
   const name=['','Mini','Super','Ultra'][s.kart.exitLevel];
   melde(s,name+' Turbo!'+(s.kart.combo>1?' ×'+s.kart.combo:''),'gut',850);sfx('boost',.68);rumble(s,.4,95);
  }else if(s.kart.nearMiss>nearMiss)melde(s,'Near miss! +23%','gut',780);
  else if(s.kart.passes>passes)melde(s,'Slipstream Plus!','gut',900);
  if(stoss>4||landung)rumble(s,Math.min(1,.65+stoss*.02),115);
  else if(s.kart.scrape)rumble(s,.45,62,.32);
  else if(s.kart.rutscht)rumble(s,s.kart.slip*.4,65,.41);
  else if(gear!==s.kart.gear)rumble(s,.24,42,1.3);
  else if(s.kart.v>5&&!s.kart.luft){
   if(s.kart.surface!=='road')rumble(s,s.kart.surface==='stone'?.18:.26,70,.58);
   else if(s.kart.rpm>6800)rumble(s,.072,60,.35);
  }
  if(s.kart.geboostet>vorher){rumble(s,.58,190);sfx('boost');melde(s,'⚡ Turbo!','info',900);}
  if(s.kart.stoss>4&&G.t>s.stossUhr){sfx('stoss',Math.min(1,.36+s.kart.stoss/24));s.stossUhr=G.t+0.4;s.wackeln=Math.min(0.55,s.kart.stoss*0.035);
   try{if(R&&R.partikel){const fx=Math.sin(s.kart.h),fz=-Math.cos(s.kart.h);R.partikel('funken',s.kart.x+fx*1.3,0.5,s.kart.z+fz*1.3,16);}}catch(e){}
   if(G.t>s.pollerUhr&&welt.kisten.some(b=>b.art==='poller'&&s.kart.x>b.x1-2.5&&s.kart.x<b.x2+2.5&&s.kart.z>b.z1-2.5&&s.kart.z<b.z2+2.5)){s.pollerUhr=G.t+6;melde(s,"You can't drive through the pedestrian zone!",'schlecht',2600);sprich("You can't drive through the pedestrian zone.",s.i);}}
  if(G.laeuft&&s.zeit==null&&(!s.spur.length||G.t-s.spurT>0.25)){s.spur.push([s.kart.x,s.kart.z]);s.spurT=G.t;}
  if(s.pfeil&&G.t>s.pfeilBis)s.pfeil=null;
  if(s.kart.landung)sfx('landung');
  erinnern(s);
  s.kart.bremst=inp.bremse>0.1||!!inp.hand;
  const kart=s.kart;
  let vorbei=0;
  if(kart.v>6)for(const auto of welt.autos){
   const dx=auto.x-kart.x,dz=auto.z-kart.z,d2=dx*dx+dz*dz;
   if(d2>=64)continue;
   const seite=dx*Math.cos(kart.h)+dz*Math.sin(kart.h);
   const pegel=(1-d2/64)**2*Math.min(1,(kart.v-6)/5);
   if(pegel>Math.abs(vorbei))vorbei=Math.sign(seite)*pegel;
  }
  const rival=karts[1-s.i];
  let pass=0,doppler=0;
  if(rival){
   const dx=rival.x-kart.x,dz=rival.z-kart.z;
   const d=Math.max(1,Math.hypot(dx,dz));
   const vx=kart.v*Math.sin(kart.h)-rival.v*Math.sin(rival.h);
   const vz=rival.v*Math.cos(rival.h)-kart.v*Math.cos(kart.h);
   doppler=(dx*vx+dz*vz)/d;
   pass=(Math.sign(dx*Math.cos(kart.h)+dz*Math.sin(kart.h))||1)*Math.max(0,1-d/12)*Math.min(1,Math.hypot(vx,vz)/8);
  }
  kart.canyon=Math.min(1,Math.max(0,(Math.max(Math.abs(kart.x-L.A*Math.round(kart.x/L.A)),Math.abs(kart.z-L.A*Math.round(kart.z/L.A)))-7)/9));
  if(kart.x<7||kart.z<7||kart.x>(L.NX-1)*L.A-7||kart.z>(L.NZ-1)*L.A-7)kart.canyon*=.4;
  musik('motor',s.i,kart.v,inp.gas,kart.boost>0,G.spieler.length>1,vorbei,kart,pass,doppler,rival?.v);
  const indicator=$('halb'+s.i).querySelector('.driveInfo');
  const launch=G.countdown!=null&&!G.laeuft&&!G.einst.autogas;
  const ready=launch&&G.countdown<.38;
  indicator.hidden=s.zeit!=null||!(launch||kart.charge>.005||kart.draft>.15||kart.rutscht||kart.exitBoost||kart.sling);
  if(!indicator.hidden){
   const level=kart.stage,stages=['Drifting','Mini','Super','Ultra'];
   indicator.firstElementChild.textContent=launch?(s.armed?'Hold!':pressed?'Release':ready?'Go now!':'Ready')+' · '+Math.round(kart.rpm/100)*100+' rpm':
    kart.rutscht?stages[level]+' slide':kart.sling?'Slipstream Plus':kart.exitBoost?'Exit boost ×'+kart.combo:kart.draft>.15?'Slipstream':'Boost energy';
   indicator.style.setProperty('--energy',launch?Math.min(1,Math.max(0,1-(G.countdown-.2)/3)):kart.rutscht?Math.min(1,kart.driftTime/.94):kart.sling||kart.exitBoost||(kart.draft>.15?kart.draft:kart.charge));
   indicator.style.setProperty('--bar',launch?(pressed&&!s.armed?'#ff6655':ready?'#68ff97':'#ffd468'):['#67ffdf','#55cfff','#ff9734','#cc87ff'][level]);
  }
  musik('reifen',s.i,kart.luft?0:Math.max(0,(kart.slip-.23)*1.25));
  const hb=$('halb'+s.i);if(hb){const tl=hb.querySelector('.tempo');if(tl)tl.classList.toggle('an',s.kart.boost>0);}
 }
 if(G.modus==='rennen'){
  recordRace();
  if(G.fertigZeit!=null&&G.t-G.fertigZeit>2.5)return ergebnis();
  if(G.wartenBis&&G.t>G.wartenBis&&G.spieler.some(s=>s.zeit==null)){G.wartenBis=null;G.fertigZeit=G.t-1.5;}
 }
 statusAnzeige();
 if(G.modus==='frei')freiAnzeige();
}
let freiUhr=0;
function freiAnzeige(){
 if(G.t-freiUhr<0.25)return;freiUhr=G.t;
 const k=G.spieler[0].kart,o=L.ort(welt,k.x,k.z);let t='';
 if(o.kante!=null){const e=welt.kanten[o.kante];t='📍 '+e.name;const orte=L.orteAnKante(welt,e);if(orte.length)t+=' · '+orte.slice(0,2).map(id=>welt.orte[id].en).join(', ');}
 else if(o.knoten!=null){const n=welt.knoten[o.knoten];const s=[...new Set(n.kante.filter(Boolean).map(e=>e.name))];t='📍 '+(s.length>1?'the corner of '+s.join(' and '):s[0]||'');if(n.ort)t+=' · '+welt.orte[n.ort].en;if(n.rund)t='📍 the roundabout';}
 if($('freiOrt'))$('freiOrt').textContent=t;
 karteZeichnen($('mini'),{namen:false,karts:[k]});
}
/* Stufe Maximum: Fototexturen laden (nur wenn gewaehlt, einmal je Besuch).
   Gelingt das nicht, etwa ohne Netz, laeuft das Spiel in der Stufe Ultra. */
const FOTO_NAMEN=['ziegel','putz','asphalt','pflaster','zone','gras','stein'];
const FOTO_V=(()=>{const s=document.querySelector('script[src*="spiel.js"]');return s&&s.src.includes('?')?'?'+s.src.split('?')[1]:'';})();
let fotos=null,fotosLaeuft=null;
function fotosLaden(){
 return fotosLaeuft||(fotosLaeuft=Promise.all(FOTO_NAMEN.flatMap(n=>['farbe','normal','rau'].map(a=>new Promise((gut,schlecht)=>{
  const b=new Image();b.onload=()=>gut([n,a,b]);b.onerror=()=>schlecht(new Error(n+'-'+a));b.src='fotos/'+n+'-'+a+'.webp'+FOTO_V;}))))
  .then(l=>{const f={};for(const [n,a,b] of l)(f[n]=f[n]||{})[a]=b;fotos=f;})
  .catch(()=>{fotosLaeuft=null;fotos=null;}));
}
let R=null,zuletzt=0,schleifeLaeuft=false;
function starte3d(ohneFotos){
 G.zustand='laden';
 const fertig=()=>{if($('laden'))$('laden').hidden=true;G.zustand='spiel';};
 if(!window.StadtRender){if($('laden'))$('laden').hidden=false;
  /* ohne 3D (z. B. in Tests) trotzdem spielbar */
  fertig();return;}
 if(G.einst.tier==='maximum'&&!fotos&&!ohneFotos){
  /* Das Rennen wartet, bis die Fotos da sind; Menue oder neuer Start brechen das ab */
  const spieler=G.spieler;if($('laden')){$('laden').hidden=false;$('laden').textContent='Loading photo textures …';}
  fotosLaden().then(()=>{if(G.spieler!==spieler||G.zustand!=='laden')return;
   const fehlt=!fotos;starte3d(fehlt);if(fehlt)melde(G.spieler[0],'No photo textures – playing in Ultra.','info',3200);});
  return;}
 try{
  if(R&&weltNeu){R.weg();R=null;}
  if(!R){const c=$('welt');R=window.StadtRender.init(c,welt,{kit:G.einst.kit,weather:G.einst.licht,night:G.einst.licht==='nacht',abend:G.einst.licht==='abend',tier:G.einst.tier,fotos,mobil:beruehrung});weltNeu=false;}
  R.strecke(G.strecke);R.resize();R.vorwaermen();
  document.body.classList.toggle('strahlen',R.strahlen);
 }catch(e){console.error(e);}
 fertig();
 if(!schleifeLaeuft){schleifeLaeuft=true;zuletzt=uhr();requestAnimationFrame(schleife);}
}
/* Hat das Geraet die Grafik entzogen (App im Hintergrund), die Stadt danach neu aufbauen */
if($('welt'))$('welt').addEventListener('webglcontextrestored',()=>{if(G.zustand==='spiel'&&R){weltNeu=true;starte3d();}});
window.addEventListener('stadtrender',()=>{if(G.zustand==='spiel'||G.zustand==='laden')starte3d();});
/* Pfeile auf der Strasse: je Team die eigene Route. Im Co-Driver-Spiel lotst das Teammitglied. */
const strassenPfeile=()=>G.einst.pfeile&&!G.co&&!G.vorschau?G.spieler.map(s=>s.nav&&s.zeit==null?s.nav:null):null;
function schleife(){
 const jetzt=uhr(),dt=Math.min(0.05,Math.max(0,jetzt-zuletzt));zuletzt=jetzt;
 if(G.zustand==='spiel'&&touring&&R){
  if(!document.hidden&&!calmMotion())G.t+=dt;
  const view=R.tour(stopIndex,G.t);
  if(view)R.frame({t:G.t,views:[view],karts:[],laeuft:false});
 }else if(G.zustand==='spiel'){
  const slow=G.fertigZeit!=null&&G.spieler.every(s=>s.zeit!=null)&&G.t<G.fertigZeit-.9&&!calmMotion();
  try{update(slow?dt*.4:dt);}catch(e){console.error(e);}
  if(R&&G.zustand==='spiel'){const views=G.spieler.map(s=>kamera(s,dt));
   const arrows=G.spieler.map(s=>s.pfeil);
   try{R.frame({t:G.t,wege:strassenPfeile(),line:G.einst.line&&!G.co&&!G.match&&!G.cup&&!G.vorschau&&G.spieler.length===1&&G.spieler[0].zeit==null?G.spieler[0].nav:null,laeuft:G.laeuft,karts:G.spieler.map(s=>s.kart),views,countdown:G.countdown==null?null:G.countdown-0.2,arrows});}catch(e){console.error(e);}}
 }else if(G.zustand==='replay')replayFrame(dt);
 requestAnimationFrame(schleife);
}

/* ---------------- Pause ---------------- */
function releaseInputs(){
 tasten.clear();touch[0]={};touch[1]={};
 document.querySelectorAll('[data-t].an').forEach(b=>b.classList.remove('an'));
}
function pausieren(){if(touring)return;if(G.zustand!=='spiel'||G.pause)return;G.pause=true;releaseInputs();cameraLabels();musik('leise',true);musik('motorAus');try{speechSynthesis.pause();}catch(e){}$('pause').hidden=false;}
function fortsetzen(){G.pause=false;musik('leise',false);try{speechSynthesis.resume();}catch(e){}['pause','woerter','grosskarte'].forEach(id=>{if($(id))$(id).hidden=true;});zuletzt=uhr();}
function woerterZeigen(){const t=$('woerterListe');if(t)t.innerHTML=DAT.WOERTER.map(([en,de])=>'<tr><td lang="en">'+esc(en)+'</td><td lang="de">'+esc(de)+'</td></tr>').join('');$('woerter').hidden=false;}
function grosseKarte(){$('grosskarte').hidden=false;karteZeichnen($('karteBild'),{karts:G.spieler.map(s=>s.kart)});}

/* ---------------- Ton-Hinweis ---------------- */
function tonHinweis(){const b=$('tonAus');if(!b)return;setTimeout(()=>{b.hidden=!(window.StadtMusik&&window.StadtMusik.blockiert);},1200);}

/* ---------------- Binden ---------------- */
function cameraLabels(){
 $('cam1').hidden=G.spieler.length<2;
 for(const s of G.spieler)$('cam'+s.i).textContent=(G.spieler.length>1?'P'+(s.i+1)+' ':'')+'Camera · '+s.view+' ↻';
}
function binden(){
 document.querySelectorAll('[data-modus]').forEach(b=>b.addEventListener('click',()=>start(b.dataset.modus)));
 const klick=(id,f)=>{const e=$(id);if(e)e.addEventListener('click',f);};
 for(const i of [0,1])klick('cam'+i,()=>{changeCamera(i);cameraLabels();});
 klick('instant',()=>beginReplay());klick('photo',()=>beginReplay(true));
 garageState(laden().rennen);
 klick('orbit',()=>{
  const r=G.review,k=r?.pose;if(!k)return;
  r.orbit=r.orbit?null:{x:k.x,z:k.z,a:-k.h+.64,d:4.7,p:.29,fov:48};
  document.body.classList.toggle('orbit',!!r.orbit);
  $('orbit').textContent=r.orbit?'Resume':'Photo mode';
  $('reviewTitle').textContent=r.orbit?'DRAG TO ORBIT · SHIFT TO PAN · SCROLL TO ZOOM':r.photo?'PHOTO FINISH':'INSTANT REPLAY';
 });
 const lens=$('welt');
 klick('zoomIn',()=>{const o=G.review?.orbit;if(o)o.d=Math.max(1.5,o.d*.78);});
 klick('zoomOut',()=>{const o=G.review?.orbit;if(o)o.d=Math.min(32,o.d*1.28);});
 let drag=null;
 lens.addEventListener('pointerdown',e=>{if(G.review?.orbit){lens.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];}});
 lens.addEventListener('pointermove',e=>{
  const o=G.review?.orbit;if(!o||!drag||!lens.hasPointerCapture(e.pointerId))return;
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=[e.clientX,e.clientY];
  if(e.shiftKey){o.x-=(dx*Math.cos(o.a)+dy*Math.sin(o.a))*.013;o.z+=(dx*Math.sin(o.a)-dy*Math.cos(o.a))*.013;}
  else{o.a-=dx*.009;o.p=Math.max(-.075,Math.min(1.54,o.p+dy*.008));}
 });
 lens.addEventListener('wheel',e=>{const o=G.review?.orbit;if(o){e.preventDefault();o.d=Math.max(1.5,Math.min(32,o.d*Math.exp(e.deltaY*.0015)));}},{passive:false});

 const stops=['People','Houses','Bakery','Books','Coffee','Market','Florist','Walkers'];
 const switchStop=i=>{stopIndex=(i+stops.length)%stops.length;$('tourTitle').textContent=stops[stopIndex];};
 klick('tourStart',()=>{
  start('frei',{seed:1,tour:true});touring=true;switchStop(0);document.body.classList.add('touring');
 });
 klick('tourBack',()=>switchStop(stopIndex-1));klick('tourNext',()=>switchStop(stopIndex+1));klick('tourEnd',menu);
 klick('reviewDone',stopReplay);
 klick('speedSelect',()=>{const r=G.review;r.speed=r.speed===1?.25:1;$('speedSelect').textContent=r.speed===1?'1×':'¼×';});
 klick('reviewAngle',()=>{const r=G.review;r.manual=true;r.mode=(r.mode+1)%5;});
 klick('pauseKnopf',pausieren);klick('weiter',fortsetzen);klick('nochmal',()=>{fortsetzen();start(G.modus,{gleich:true,keepCup:true,match:G.match});});
 klick('zumMenu',()=>{fortsetzen();menu();});klick('woerterKnopf',woerterZeigen);klick('woerterZu',()=>{$('woerter').hidden=true;});
 klick('karteKnopf',grosseKarte);klick('karteZu',()=>{$('grosskarte').hidden=true;});
 entries();
 $('teamCount').addEventListener('change',entries);
 klick('reader',openReader);
 klick('champ',()=>{$('boardCo').checked=$('coDriver').checked;board();});
 klick('leaveBoard',menu);
 klick('buildDraw',newDraw);klick('matchStart',startMatch);
 klick('showDraw',()=>tournament.tie?startMatch():board());
 klick('resetDraw',()=>{
  if(!tournament.champion&&!window.confirm('Clear this bracket and start a new tournament?'))return;
  tournament=null;$('champ').querySelector('.m-name').textContent='Championship';board();
 });
 klick('cup',()=>start('rennen',{cup:true}));
 klick('cupExit',menu);
 klick('cupNext',()=>{
  if(G.zustand!=='ende'||!G.cup)return;
  if(G.cup.done)return start('rennen',{cup:true});
  if(!G.cup.draw)G.cup.round++;
  start('rennen',{keepCup:true,gleich:G.cup.draw});
 });
 klick('gleich',()=>start('rennen',{gleich:true}));klick('neu',()=>start('rennen'));klick('overMenu',menu);
 klick('tonAus',()=>{musik('wecken');if(G.einst.musik)musik('start');$('tonAus').hidden=true;});
 if($('welt'))$('welt').addEventListener('pointerdown',ueberspringen);
 if($('vorschauHinweis'))$('vorschauHinweis').addEventListener('click',ueberspringen);
 /* Navigator-Figur in jede Anweisungskarte */
 document.querySelectorAll('.karte').forEach(k=>{if(k.querySelector('.k-nav'))return;const n=document.createElement('span');n.className='k-nav';n.setAttribute('aria-hidden','true');
  n.innerHTML='<svg viewBox="0 0 64 64" width="56" height="56"><circle cx="32" cy="34" r="22" fill="#F1C7A5"/><path d="M10 30a22 22 0 0 1 44 0v4h-4v-4a18 18 0 0 0-36 0v4h-4z" fill="#2B2F33"/>'
   +'<path d="M14 18c4-10 32-12 38 0-6-4-12-6-19-6s-14 2-19 6z" fill="#7B4A2E"/><rect x="6" y="30" width="9" height="14" rx="4" fill="#E9573F"/><rect x="49" y="30" width="9" height="14" rx="4" fill="#E9573F"/>'
   +'<path d="M12 42q4 10 14 10" stroke="#2B2F33" stroke-width="2.5" fill="none"/><circle cx="27" cy="52" r="3" fill="#2B2F33"/>'
   +'<g class="augen"><circle cx="24" cy="34" r="3" fill="#1D2A33"/><circle cx="40" cy="34" r="3" fill="#1D2A33"/></g>'
   +'<ellipse class="mund" cx="32" cy="45" rx="6" ry="2.4" fill="#A0413A"/></svg>';k.insertBefore(n,k.firstChild);});
 document.querySelectorAll('[data-hoer]').forEach(b=>b.addEventListener('click',()=>wiederholen(Number(b.dataset.hoer))));
 if($('musikAn'))$('musikAn').addEventListener('change',()=>musik('setze',$('musikAn').checked));
 /* Touch-Knoepfe */
 for(let i=0;i<2;i++){const h=$('halb'+i);if(!h)continue;
  h.querySelectorAll('[data-t]').forEach(b=>{const t=b.dataset.t;
   const an=e=>{e.preventDefault();musik('wecken');if(t==='turbo')touch[i].boostJetzt=true;else touch[i][t]=true;b.classList.add('an');};
   const aus=e=>{if(t!=='turbo')touch[i][t]=false;b.classList.remove('an');};
   b.addEventListener('pointerdown',an);b.addEventListener('pointerup',aus);b.addEventListener('pointercancel',aus);b.addEventListener('pointerleave',aus);});}
 const SPIELTASTEN=['f','shift','w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','e','q','r','enter','backspace','h','m','escape','p'];
 window.addEventListener('keydown',e=>{
  musik('wecken');
  if(e.target&&/input|select|textarea/i.test(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(G.zustand==='replay'&&k==='escape'){stopReplay();return;}
  if(touring){if(e.key==='Escape')menu();return;}
  if(G.zustand!=='spiel'){return;}
  if(!$('pause').hidden||!$('woerter').hidden||!$('grosskarte').hidden){if(k==='escape'){fortsetzen();e.preventDefault();}return;}
  if(SPIELTASTEN.includes(k))e.preventDefault();
  tasten.add(k);
  const zwei=G.spieler.length>1;
  if(!e.repeat){
   if(G.vorschau)ueberspringen();
   if(k===' '||(zwei&&k==='e')||(!zwei&&k==='e'))touch[0].boostJetzt=true;
   if(zwei&&k==='enter')touch[1].boostJetzt=true;
   if(k==='r'||(k==='q'))wiederholen(0);
   if(zwei&&k==='backspace')wiederholen(1);
   if(k==='c')changeCamera(0);if(zwei&&k==='v')changeCamera(1);
   if(k==='h')hilfe(0);
   if(k==='escape'||k==='p')pausieren();
   if(k==='m'&&G.modus==='frei')grosseKarte();
  }
 });
 window.addEventListener('keyup',e=>{tasten.delete(e.key.toLowerCase());});
 window.addEventListener('blur',releaseInputs);
 window.addEventListener('resize',()=>{if(R)R.resize();if(!$('board').hidden)connectRounds();});
 for(const ev of ['pointerdown','touchstart','mousedown'])window.addEventListener(ev,()=>musik('wecken'),{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.zustand==='spiel')pausieren();});
}
einstellungenLaden();bestwerte();binden();padAnzeige(0);
if(typeof requestAnimationFrame!=='undefined')requestAnimationFrame(padSchleife);
try{window.addEventListener('gamepadconnected',()=>padAnzeige(padLesen().length));}catch(e){}

window.StadtSpiel={strassenPfeile,get R(){return R;},vorschauEnde,ueberspringen,G,get welt(){return welt;},start,menu,update,eingabe,ergebnis,wiederholen,hilfe,pausieren,fortsetzen,karteZeichnen,padTick,PAD,KN,
 padQuelle:f=>{padQuelle=f;},tasten,touch,navEreignisse};
})();
