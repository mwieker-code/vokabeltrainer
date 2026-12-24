/* Local competition. Player IDs stay stable as winners move through the draw. */
(function(){
'use strict';
const names={quick:'Quick Duel',battle:'Keeper Battle',cup:'Championship'};
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const fresh=()=>({goals:0,saves:0,correct:0,questions:0,shots:[],speed:0,precision:0,energy:50,used:0});
function fixture(a,b,round,group=-1){
 return {pair:[a,b],round,group,stats:[fresh(),fresh()],turn:0,winner:null};
}
function knockout(c,ids){
 if(ids.length===1){c.champion=ids[0];return;}
 const size=2**Math.ceil(Math.log2(ids.length)),bye=size-ids.length;
 c.advancing=ids.slice(0,bye);
 c.roundStart=c.games.length;
 const round=({2:'Finale',4:'Halbfinale',8:'Viertelfinale',16:'Achtelfinale'})[size];
 for(let i=bye;i<ids.length;i+=2)c.games.push(fixture(ids[i],ids[i+1],round));
}
function competition(mode,players,groups,keeper,unit){
 const c={mode,players,keeper,unit,index:0,games:[],groups:[],champion:null};
 const ids=players.map((_,i)=>i);
 if(groups&&ids.length>=3){
  const n=ids.length<=4?1:ids.length<=8?2:4;
  for(let i=0;i<n;i++){
   const group=ids.filter(id=>id%n===i);c.groups.push(group);
   group.forEach((a,j)=>group.slice(j+1).forEach(b=>c.games.push(fixture(a,b,'Gruppe '+String.fromCharCode(65+i),i))));
  }
 }else knockout(c,ids);
 return c;
}
function table(c,g){
 const rows=c.groups[g].map(id=>({id,points:0,diff:0,goals:0,words:0}));
 for(const m of c.games)if(m.group===g&&m.winner!==null){
  m.pair.forEach((id,i)=>{
   const row=rows.find(t=>t.id===id),s=m.stats[i];
   row.points+=m.winner===id?3:0;row.goals+=s.goals;row.diff+=s.goals-m.stats[1-i].goals;row.words+=s.correct;
  });
 }
 return rows.sort((a,b)=>b.points-a.points||b.diff-a.diff||b.goals-a.goals||b.words-a.words||a.id-b.id);
}
function advance(c){
 const m=c.games[c.index++];
 if(m.group<0)c.advancing.push(m.winner);
 if(c.index<c.games.length)return;
 const ids=m.group<0?c.advancing:c.groups.flatMap((_,i)=>table(c,i).slice(0,c.groups.length===1?2:1).map(t=>t.id));
 knockout(c,ids);
}
function score(m,s){
 const i=m.turn%2,a=m.stats[i],b=m.stats[1-i],goal=s.kind==='tor',save=s.kind==='gehalten';
 a.shots.push(s.kind);a.goals+=+goal;a.correct+=+s.knew;a.questions++;
 a.speed=Math.max(a.speed,s.speed);a.precision+=+(goal&&s.precise);
 b.spider=false;
 if(s.skill==='spider')a.spider=true;
 if(s.skill){a.energy-=50;a.used++;}
 if(s.gloves){b.energy-=50;b.used++;}
 if(s.quiz!==null){b.correct+=+s.quiz;b.questions++;b.saves+=+save;}
 a.energy=Math.min(100,a.energy+(s.knew?15:0)+(goal?20:0));
 b.energy=Math.min(100,b.energy+(s.quiz?15:0)+(save&&s.quiz!==null?30:0));
 m.turn++;
 if(m.turn>=10&&m.turn%2===0&&a.goals!==b.goals)m.winner=m.pair[a.goals>b.goals?i:1-i];
}
// Human saves depend on the chosen corner and how close the jump was to contact.
function defend(r,d){
 const dir=d.zone%2?1:-1,high=d.zone<2;
 const timing=cap(1-Math.abs(d.error)/.46,0,1);
 const reach=1.23+1.18*timing+(d.quiz ? .38 : 0)+(d.gloves ? .46 : 0)-Math.max(0,1-r.T/.75)*.42;
 const onSide=Math.sign(r.fx)===dir&&(r.fy>1.22)===high;
 const saved=onSide&&timing>.1&&Math.abs(r.fx)<=reach+.36;
 const x=dir*(saved?Math.abs(r.fx):reach);
 r.keeper={kx0:0,kxT:x,aimX:x,aimY:saved?r.fy:high?1.92:.53,react:cap(.14+d.error*.45-(d.quiz ? .06 : 0),0,r.T*.72),
  reads:onSide,saved,caught:saved&&timing>.82};
 if(r.kind==='tor'&&saved){r.kind='gehalten';r.tEvent=(r.D-.35)/r.D;}
 r.perfect=r.kind==='gehalten'&&timing>.82;
}
window.KickDuel={competition,advance,score,table,defend,mount};
function mount(api){
 const {G,esc,shuffle,M,SP,units,key,words,choices,begin,release,leave,resize,quiet}=api;
 const $=id=>document.getElementById(id);
 const root=$('duel'),tv=$('tv'),slot=key+':cup2';
 const kits=Object.keys(SP.KADER);
 const skills={sniper:'Sniper · Mehr Grün',tornado:'Tornado · Mehr Effet',rocket:'Rocket · Mehr Tempo',ice:'Ice Cold · Wind aus',fake:'Mind Games · Finte',spider:'Spider · Eigener Keeper beim nächsten Gegenschuss'};
 const action=(id,label,cls='primary')=>'<button type="button" class="'+cls+'" id="du-'+id+'">'+label+'</button>';
 const bind=(id,fn)=>$('du-'+id).onclick=fn;
 const face=id=>'<span class="portrait" style="--x:'+id%3*50+'%;--y:'+Math.floor(id/3)*100+'%"></span>';
 const portrait=p=>'<div class="star">'+face(p.kit)+'<b>'+esc(p.name)+'</b><small>'+SP.KADER[kits[p.kit]].name+'</small></div>';
 const versus=()=>'<div class="versus">'+portrait(person(0))+'<em>VS</em>'+portrait(person(1))+'</div>';
 let c,m,mode,deck=[],roster=[],phase='',token=0,armed='',keeper,shot,summary,memoryOK=true,stored=null;
 const side=()=>m.turn%2,person=i=>c.players[m.pair[i]],sudden=()=>m.turn>=10;
 const weather=()=>['Klar','Regen','Abendrot'][c.index%3];
 const can=s=>s.energy>=50&&s.used<2;
 const matchball=()=>m.turn>=9&&side()===1&&Math.abs(m.stats[0].goals-m.stats[1].goals)<=1||m.turn===8&&m.stats[0].goals===m.stats[1].goals+1;
 const title=()=>sudden()?'Sudden Death':matchball()?'Matchball':mode==='cup'?m.round:names[mode];
 function restore(){
  try{const t=JSON.parse(localStorage.getItem(slot));if(t?.mode==='cup'&&units.some(u=>u.id===t.unit)&&t.games[t.index]&&t.champion===null)stored=t;}catch{}
  $('resumeCup').hidden=!stored;
 }
 function persist(){
  if(c.mode!=='cup')return;
  try{
   if(c.champion===null)localStorage.setItem(slot,JSON.stringify(c));else localStorage.removeItem(slot);
   memoryOK=true;
  }catch{memoryOK=false;}
  stored=c.champion===null?c:null;$('resumeCup').hidden=!stored;
 }
 function cancel(){token++;}
 function screen(id,heading,content,tag=names[mode],extra=''){
  cancel();phase=id;root.hidden=false;root.className=extra;root.scrollTop=0;
  $('stage').inert=true;$('menu').inert=true;
  root.innerHTML='<article><div class="du-top"><span>FKT &nbsp; / &nbsp; '+esc(tag)+'</span>'+action('exit','Schließen','ghost')+'</div><h1>'+heading+'</h1>'+content+'</article>';
  bind('exit',exit);$('du-exit').focus({preventScroll:true});
 }
 function clear(){
  cancel();phase='';root.hidden=true;root.innerHTML='';$('stage').inert=false;$('menu').inert=false;
 }
 function exit(){
  if(c?.mode==='cup'&&!memoryOK&&!confirm('Speichern nicht möglich. Turnier verlassen?'))return;
  $('stage').classList.remove('cinematic');clear();tv.hidden=true;tv.innerHTML='';G.duel=null;c=null;deck=[];leave();restore();
 }
 function setup(kind){
  mode=kind;c=null;roster=[];deck=[];
  const cup=mode==='cup';
  screen('setup',names[kind],'<p>'+(cup?'2 bis 16 Personen · Nach jedem Schuss lokal gespeichert.':kind==='battle'?'Schuss verdeckt einstellen, Gerät übergeben, Vokabel lösen und abspringen. Nach jedem Versuch wechselt ihr.':'Abwechselnd fünf Schüsse gegen den Computer. Gleiche Bedingungen für beide pro Runde.')+'</p>'+
    '<div class="du-form"><label>Wortschatz<select id="du-unit">'+units.map(u=>'<option value="'+esc(u.id)+'" '+(u.id===api.current()?'selected':'')+'>'+esc(u.name)+'</option>').join('')+'</select></label>'+
    (cup?'<label>Teilnehmer<select id="du-count">'+Array.from({length:15},(_,i)=>'<option '+(i===2?'selected':'')+'>'+(i+2)+'</option>').join('')+'</select></label><label>Turnier<select id="du-format"><option>K.-o.</option><option>Gruppen + K.-o.</option></select></label><label>Duell<select id="du-play"><option>Quick Duel</option><option>Keeper Battle</option></select></label>':'')+'</div>'+
    '<div id="roster"></div><p class="du-note">Sport · 5 Schüsse pro Person · Bei Gleichstand zählt das nächste vollständige Schusspaar. Nur richtige Wörter können Tore werden.</p>'+
    action('go',cup?'Turnier starten':'Zum Anpfiff'));
  function rows(){
   const n=cup?+$('du-count').value:2;
   while(roster.length<n){const i=roster.length;roster.push({name:i<6?SP.KADER[kits[i]].name:'Team '+(i+1),kit:i%6});}
   $('roster').innerHTML=roster.slice(0,n).map((p,i)=>'<div><button aria-label="Trikot '+(i+1)+' wechseln">'+face(p.kit)+'<small>⇄ Trikot</small></button><input maxlength="16" aria-label="Name '+(i+1)+'" value="'+esc(p.name)+'"></div>').join('');
   Array.from($('roster').children).forEach((el,i)=>{
    el.querySelector('button').onclick=()=>{roster[i].kit=(roster[i].kit+1)%kits.length;rows();};
    el.querySelector('input').oninput=e=>roster[i].name=e.target.value;
   });
   if(cup){$('du-format').disabled=n===2;if(n===2)$('du-format').selectedIndex=0;}
  }
  rows();if(cup)$('du-count').onchange=rows;
  bind('go',()=>{
   const ps=roster.slice(0,cup?+$('du-count').value:2).map((p,i)=>({...p,name:p.name.trim()||'Team '+(i+1)}));
   if(new Set(ps.map(p=>p.name.toLowerCase())).size!==ps.length)return alert('Bitte verschiedene Namen wählen.');
   if(cup&&stored&&!confirm('Das gespeicherte Turnier durch ein neues ersetzen?'))return;
   c=competition(mode,cup?shuffle(ps):ps,cup&&$('du-format').selectedIndex===1,mode==='battle'||cup&&$('du-play').selectedIndex===1,$('du-unit').value);
   persist();M?.start();if(cup)bracket();else intro();
  });
 }
 function bracket(){
  m=c.games[c.index];
  const rounds=[...new Set(c.games.map(g=>g.round))];
  const tree=rounds.map(r=>'<section><h3>'+r+'</h3>'+c.games.filter(g=>g.round===r).map(g=>'<div class="fixture '+(g===m?'current':'')+'">'+g.pair.map((id,i)=>'<div class="'+(g.winner===id?'winner':'')+'">'+esc(c.players[id].name)+'<b>'+g.stats[i].goals+'</b></div>').join('')+'</div>').join('')+'</section>').join('');
  const ranks=c.groups.map((_,i)=>'<section><h3>Gruppe '+String.fromCharCode(65+i)+' · Punkte</h3>'+table(c,i).map((t,j)=>'<div class="rank '+(j<(c.groups.length===1?2:1)?'winner':'')+'">'+esc(c.players[t.id].name)+'<b>'+t.points+'</b></div>').join('')+'</section>').join('');
  screen('tree',m?'Turnierbaum':'Championship', (m?'<p>'+m.round+' · '+esc(person(0).name)+' gegen '+esc(person(1).name)+'</p>'+action('start',m.turn?'Spiel fortsetzen':'Nächstes Spiel'):'<p>🏆 '+esc(c.players[c.champion].name)+'</p>')+
   '<div class="bracket">'+tree+'</div>'+(ranks?'<p>Gruppensieg entscheidet über den Einzug. Bei einer Gruppe kommen die besten zwei weiter. Bei Punktgleichheit zählen Tordifferenz, Tore, richtige Antworten und dann die Auslosung.</p><div class="bracket">'+ranks+'</div>':'')+
   (c.advancing?.length&&m?'<p>Qualifiziert oder Freilos · '+c.advancing.map(i=>esc(c.players[i].name)).join(' · ')+'</p>':'')+
   '<p>'+(memoryOK?m?'Lokal gespeichert':'Turnier abgeschlossen':'Speichern nicht möglich. Dieses Fenster offen lassen.')+'</p>');
  if(m)bind('start',intro);
  root.querySelector('.current')?.scrollIntoView?.({block:'nearest',inline:'center'});
 }
 function intro(){
  m=c.games[c.index];deck=[];
  screen('intro',mode==='cup'?m.round:names[mode],versus()+'<p>'+esc(units.find(u=>u.id===c.unit).name)+' · '+weather()+' · '+(c.keeper?'Keeper Battle':'Quick Duel')+'</p>'+
   '<p>Momentum steigt bei richtigen Antworten, Toren und Paraden. Eine Fähigkeit kostet 50 %. Maximal zwei pro Person und Spiel.</p>'+action('play',m.turn?'Weiter':'Anpfiff'),'MATCHDAY  /  '+String(c.index+1).padStart(2,'0'),'matchIntro');
  bind('play',turn);
 }
 function drawWord(exclude){
  if(!deck.some(w=>w.en!==exclude))deck=shuffle(words(c.unit));
  const i=deck.findIndex(w=>w.en!==exclude&&w.de!==G.q?.de);return deck.splice(Math.max(0,i),1)[0];
 }
 function turn(){
  if(G.duel)M?.pressure?.(G.duel,'between');
  armed='';keeper={quiz:null,gloves:false};shot=null;
  const i=side(),p=person(i),s=m.stats[i],pair=Math.floor(m.turn/2);
  if(!m.conditions||m.conditions.pair!==pair){
   const station=pair===0?0:pair<3?1:2;
   m.conditions={pair,station,bx:pair===0?0:(Math.random()-.5)*Math.min(11,3+pair*2),
    wall:Math.random()<.5?-1:1,wind:pair===0?0:(Math.random()<.5?-1:1)*Math.min(1.35,.2*pair+.12*Math.random()+(weather()==='Regen'?.15:0)),lean:(Math.random()-.5)*.6};
  }
  const options=['sniper','tornado','rocket','ice','fake'].filter(k=>k!=='ice'||m.conditions.wind);
  if(!c.keeper)options.push('spider');
  screen('turn',esc(p.name)+' schießt',board()+'<p>'+(c.keeper?'Keeper schaut weg. Schuss einstellen und erst danach übergeben.':'Ziele auf die richtige Übersetzung.')+'</p>'+
   '<div class="meter"><i style="width:'+s.energy+'%"></i></div><p>Momentum '+s.energy+' % · '+(2-s.used)+' Einsätze übrig</p>'+
   (can(s)?'<label>Fähigkeit<select id="du-skill"><option value="">Für später sparen</option>'+options.map(k=>'<option value="'+k+'">'+skills[k]+'</option>').join('')+'</select></label>':'')+
   action('aim','Zum Freistoß'),title()+' / '+(pair+1));
  bind('aim',()=>{
   armed=$('du-skill')?.value||'';
   const q=drawWord(m.lastWord);m.lastWord=q.en;
   clear();
   const v={...m.conditions,unit:c.unit,keeperKit:person(1-i).kit,spider:m.stats[1-i].spider,skill:armed,kit:kits[p.kit],print:p.name.toUpperCase(),human:c.keeper,pressure:Math.min(1,pair/5),decisive:matchball()||sudden(),rain:weather()==='Regen',warm:weather()==='Abendrot',sudden:sudden()};
   begin(v,q);M?.pressure?.(v,'opening');
   if(m.turn===0||v.decisive)cinema('opening',quiet ? .01 : 1.75);else live();
  });
 }
 function board(){
  return '<div class="scoreline">'+m.stats.map((s,i)=>'<div class="'+(side()===i?'active':'')+'"><strong>'+esc(person(i).name)+'</strong><b>'+s.goals+'</b><span>'+Array.from({length:Math.max(s.shots.length,5)},(_,j)=>'<i class="'+(s.shots[j]==='tor'?'hit':s.shots[j]?'miss':'')+'"></i>').join('')+'</span></div>').join('')+'</div>';
 }
 function lower(text){
  tv.hidden=false;tv.innerHTML='<div class="broadcast"><strong>'+text+'</strong>'+board()+'</div>';
 }
 function live(){
  $('stage').classList.remove('cinematic');
  phase='live';G.mode='aim';G.tv=null;G.t=0;
  lower((sudden()?'SUDDEN DEATH':matchball()?'MATCHBALL':'LIVE')+' · '+esc(person(side()).name)+' am Ball');
  M?.pressure?.(G.duel,'live');resize();
 }
 function seal(inp){
  if(phase!=='live')return;
  shot={...inp};G.drag=null;G.charge=null;G.marker=null;G.markerZone=-1;
  G.mode='lock';tv.hidden=true;
  if(!c.keeper)return kick();
  M?.pressure?.(G.duel,'hush');
  const p=person(1-side()),q=drawWord(G.q.en);
  screen('handoff','Wechsel ins Tor',portrait(p)+'<p>Schuss verdeckt gespeichert. Gerät an '+esc(p.name)+' übergeben.</p>'+action('ready','Ich bin im Tor'),'KEEPER BATTLE');
  bind('ready',()=>{
   const options=choices(q);
   screen('quiz',esc(q.de),'<p>Richtige Übersetzung wählen für einen schnelleren Absprung.</p><div class="answers">'+options.map((w,i)=>action('q'+i,esc(w.en),'ghost')).join('')+'</div>','KEEPER / REAKTION');
   options.forEach((w,i)=>bind('q'+i,()=>{keeper.quiz=w===q;direction(q);}));
  });
 }
 function direction(q){
  const s=m.stats[1-side()];
  const hint=Math.sign(shot.tx)*(armed==='fake'?-1:1);
  G.duel.look=hint;
  screen('direction',keeper.quiz?'Reflexbonus!':'Grundtempo', '<p>'+esc(q.de)+' → '+esc(q.en)+'</p>'+
   '<p>Wähle die Ecke aus Sicht des Schützen. Achte auf den Blick des Schützen. Er kann dich täuschen!</p>'+
   '<div class="readFace"><canvas id="du-face" width="600" height="230"></canvas><b>Blick '+(hint<0?'← links':'rechts →')+'</b></div>'+
   (can(s)?'<label class="spider"><input type="checkbox" id="du-spider"> Spider · Mehr Reichweite (50 %)</label>':'')+
   '<div class="corners">'+['↖ Links hoch','Rechts hoch ↗','↙ Links tief','Rechts tief ↘'].map((l,i)=>action('d'+i,l,'ghost')).join('')+'</div>','KEEPER / RICHTUNG');
  const frame=token;
  function glance(t){
   if(token!==frame)return;
   api.glance($('du-face'),t/1000);
   if(!quiet)requestAnimationFrame(glance);
  }
  requestAnimationFrame(glance);
  for(let i=0;i<4;i++)bind('d'+i,()=>{keeper.zone=i;keeper.gloves=!!$('du-spider')?.checked;timing();});
 }
 function timing(){
  screen('timing','Absprung','<p>Drücke im grünen Bereich. Nach dem Start hast du einen Versuch.</p><div class="jump"><i></i></div>'+action('jump','Anlauf starten')+'<p>Leertaste oder antippen</p>','KEEPER / TIMING');
  const button=$('du-jump'),bar=root.querySelector('.jump'),cursor=bar.firstChild;
  const target=.58+Math.random()*.22,duration=1650-G.duel.pressure*350;
  bar.style.setProperty('--target',target*100+'%');
  const id=token;
  button.onclick=()=>{
   button.textContent='Jetzt springen';const start=performance.now();
   const finish=now=>{
    if(token!==id)return;
    keeper.error=(now-start)/duration-target;
    button.disabled=true;
    button.textContent=Math.abs(keeper.error)<.083?'Perfektes Timing!':keeper.error<0?'Zu früh':'Zu spät';
    cursor.style.left=cap((now-start)/duration,0,1)*100+'%';
    cancel();const active=token;setTimeout(()=>{if(active===token)kick();},420);
   };
   button.onclick=()=>finish(performance.now());
   function tick(now){
    if(id!==token)return;
    const t=cap((now-start)/duration,0,1);cursor.style.left=t*100+'%';
    if(t>=1)finish(start+duration*1.35);else requestAnimationFrame(tick);
   }
   requestAnimationFrame(tick);
  };
  button.focus({preventScroll:true});
 }
 function kick(){
  clear();phase='shot';G.mode='aim';
  G.duel.defense=c.keeper?keeper:null;
  if(armed==='fake')G.duel.feint=true;
  lower((armed?skills[armed].split(' ·')[0].toUpperCase():'LIVE')+(keeper.gloves?' · SPIDER':'')+' / '+esc(person(side()).name));
  M?.pressure?.(G.duel,'hush');
  release(shot);
 }
 function record(r){
  const shooter=side(),speed=Math.round(Math.hypot(r.D,r.tx-r.bx)/r.T*3.6);
  summary={kind:r.kind,speed,precise:r.punktgenau,knew:r.knew,skill:armed,shooter,...keeper};
  score(m,summary);
  if(m.winner!==null)advance(c);
  persist();
  lower((r.perfect?'PERFEKTE PARADE':api.text[r.kind])+' · '+speed+' km/h');
  M?.pressure?.(G.duel,'crowd');
 }
 function cinema(type,duration){
  $('stage').classList.add('cinematic');resize();phase=type;G.mode='tv';G.tv={type,duration,elapsed:0};
  const replay=type!=='opening';
  lower(replay?'REPLAY  /  '+(type==='goalcam'?'TORLINIE':'SEITENLINIE')+' · '+summary.speed+' km/h':esc(title().toUpperCase())+' · '+weather());
  tv.insertAdjacentHTML('beforeend',action('skip','Überspringen ›','skip'));
  bind('skip',replay?report:live);
 }
 function after(){
  if(!quiet&&['tor','gehalten'].includes(G.shot.kind))cinema('sideline',2.45);
  else report();
 }
 function film(dt){
  const v=G.tv;v.elapsed+=dt;
  if(v.elapsed<v.duration)return;
  if(v.type==='opening')live();
  else if(v.type==='sideline')cinema('goalcam',2);
  else report();
 }
 function report(){
  $('stage').classList.remove('cinematic');tv.hidden=true;G.mode='lock';G.tv=null;
  const s=summary,r=G.shot;
  const timingText=s.quiz===null?'':Math.abs(s.error)<.083?'Perfektes Timing':s.error<0?'Zu früh gesprungen':'Zu spät gesprungen';
  screen('report',r.perfect?'Glanzparade!':api.text[s.kind],board()+
   '<p>'+esc(G.q.de)+' → <b>'+esc(G.q.en)+'</b></p><p>'+s.speed+' km/h · '+(s.knew?'Wort richtig':'Wort falsch')+(s.precise&&s.kind==='tor'?' · Goldring':'')+'</p>'+
   (timingText?'<p>'+esc(person(1-s.shooter).name)+' · '+timingText+'</p>':'')+
   action('next',m.winner!==null?'Zur Siegerehrung':esc(person(side()).name)+' übernimmt')+
   (['tor','gehalten'].includes(s.kind)?action('replay','↻ Wiederholung','ghost'):'')+
   (!memoryOK?'<p>Speichern fehlgeschlagen</p>':''),'ANALYSE / '+m.turn);
  bind('next',m.winner!==null?podium:turn);
  if($('du-replay'))bind('replay',()=>{clear();cinema('sideline',2.45);});
 }
 function podium(){
  const winner=c.players[m.winner],cup=mode==='cup',final=c.champion!==null;
  const rating=s=>5*s.goals+4*s.saves+s.correct+2*s.precision;
  const best=m.stats.map(rating),star=best[0]===best[1]?winner:person(best[0]>best[1]?0:1);
  const stats=m.stats.map((s,i)=>'<section>'+portrait(person(i))+'<b>'+s.goals+' Tore · '+s.saves+' Paraden</b><p>'+s.speed+' km/h Spitze<br>'+Math.round(s.correct*100/s.questions)+' % Vokabeln<br>'+s.precision+' Goldringe</p></section>').join('');
  screen('podium',esc(winner.name)+' gewinnt!', '<div class="trophy"><span>🏆</span><canvas id="du-cup" width="800" height="380" hidden></canvas></div><div class="du-stats">'+stats+'</div><p>Player of the Match · <b>'+esc(star.name)+'</b></p>'+
   action('continue',cup?'Zum Turnierbaum':'Revanche')+action('home','Hauptmenü','ghost')+
   Array.from({length:44},(_,i)=>'<i class="confetti" style="left:'+((i*37)%100)+'%;animation-delay:-'+i*.21+'s"></i>').join(''),final?'CHAMPION':'SPIELENDE','celebration');
  const id=token,now=performance.now(),canvas=$('du-cup');
  function lift(t){
   if(token!==id)return;
   const elapsed=quiet?3:(t-now)/1000;
   api.glance(canvas,elapsed,kits[winner.kit]);
   if(elapsed<3)requestAnimationFrame(lift);
  }
  if(window.KickArena)requestAnimationFrame(lift);
  M?.sfx('jubel');bind('home',exit);bind('continue',()=>{
   if(cup)return bracket();
   c=competition(mode,[...c.players].reverse(),false,c.keeper,c.unit);intro();
  });
 }
 document.querySelectorAll('[data-duel]').forEach(b=>b.onclick=()=>setup(b.dataset.duel));
 $('resumeCup').onclick=()=>{mode='cup';c=stored;deck=[];M?.start();bracket();};
 document.addEventListener('keydown',e=>{
  if(root.hidden)return;
  if(e.key==='Escape'){e.preventDefault();exit();}
  if(phase==='timing'&&e.key===' '){e.preventDefault();if(!e.repeat)$('du-jump').click();}
  if(['quiz','direction'].includes(phase)&&/^[1-4]$/.test(e.key)&&!e.repeat)$('du-'+(phase==='quiz'?'q':'d')+(+e.key-1)).click();
 });
 restore();
 return {seal,record,after,film,exit,get locked(){return !root.hidden;}};
}
})();
