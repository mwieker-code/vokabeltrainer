/* Year 6 Grammar: gemeinsame Uebungsseite mit Erklaerung (Possessives, Relative clauses).
   Erwartet window.GRAMMAR_DATA (Kategorien mit Regel, Beispiel und Aufgaben),
   window.GRAMMAR_ERKLAERUNG (Lernkarte: Abschnitte mit Text, Tabelle und Merksatz)
   und window.GRAMMAR_SEITE = {titel, key, intro}.
   Ablauf wie bei Comparison: Kategorie oder gemischte Runde, falsche Antworten
   kommen am Ende noch einmal, der Stand bleibt im Browser. */
(function(){
'use strict';
const groups=window.GRAMMAR_DATA,erkl=window.GRAMMAR_ERKLAERUNG||[],S=window.GRAMMAR_SEITE,app=document.getElementById('app'),key=S.key;
const KURZ=8,GEMISCHT=12;
let results={},queue=[],at=0,correct=0,locked=false,current='mixed',missed=[],initial=0,limit=GEMISCHT;
try{const x=JSON.parse(localStorage.getItem(key)||'{}');if(x&&typeof x==='object'&&!Array.isArray(x))results=Object.fromEntries(Object.entries(x).filter(([k,v])=>groups.some(g=>g.items.some(q=>q.id===k))&&typeof v==='boolean'));}catch(e){document.getElementById('storage').textContent='Speicher nicht verfügbar. Du kannst trotzdem üben.';}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normal=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/[.,?!;:"“”„–—\/]/g,' ').replace(/(^|\s)-(\s|$)/g,' ').replace(/\s+/g,' ').trim();
const shuffle=a=>a.map(x=>({x,r:Math.random()})).sort((a,b)=>a.r-b.r).map(o=>o.x);
const richtig=g=>g.items.filter(q=>results[q.id]===true).length;
function show(html){app.innerHTML='<nav class="breadcrumb" aria-label="Navigationspfad"><a href="../../">Year 6</a><span>›</span><a href="../">Grammar</a><span>›</span><span>'+esc(S.titel)+'</span></nav>'+html;const h=app.querySelector('h1');h.tabIndex=-1;h.focus();}
function home(){
 show('<h1>'+esc(S.titel)+'</h1><p>'+esc(S.intro)+'</p><div class="actions"><button id="erklaerung" class="primary">Erklärung lesen</button><button id="mixed">Gemischt üben · '+GEMISCHT+' Aufgaben</button></div><div class="grid">'
  +groups.map(g=>'<button class="panel" data-group="'+g.id+'"><h2>'+esc(g.title)+'</h2><p>'+richtig(g)+' / '+g.items.length+' zuletzt richtig beantwortet</p><progress value="'+richtig(g)+'" max="'+g.items.length+'" aria-label="Progress in '+esc(g.title)+'"></progress><span>Lernen und üben →</span></button>').join('')
  +'</div><p>Jede Kategorie enthält '+groups[0].items.length+' Aufgaben. Du kannst alle oder eine kurze Runde mit '+KURZ+' Aufgaben wählen. Falsche Antworten wiederholst du am Ende einmal. Die Ergebnisse zeigen deinen Übungsstand und sind keine Schulnote.</p>');
 app.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>lesson(b.dataset.group));
 document.getElementById('mixed').onclick=()=>{limit=GEMISCHT;start('mixed');};
 document.getElementById('erklaerung').onclick=erklaerung;
}
/* Lernkarte: Inhalte stammen aus data.js (eigene Texte mit einfachem Markup) */
function erklaerung(){
 show('<button id="home">← Kategorien</button><h1>Erklärung</h1>'+erkl.map(a=>'<section class="panel erklaerung"><h2>'+esc(a.titel)+'</h2><p>'+a.text+'</p>'
  +(a.tabelle?'<div class="tabelle-box"><table class="tabelle"><thead><tr>'+(a.spalten||[]).map(s=>'<th scope="col">'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+a.tabelle.map(z=>'<tr>'+z.map((c,i)=>i?'<td>'+c+'</td>':'<th scope="row">'+c+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>':'')
  +(a.merke?'<p class="merke"><strong>Merke:</strong> '+a.merke+'</p>':'')+'</section>').join('')
  +'<div class="actions"><button id="home2" class="primary">Zu den Übungen</button></div>');
 document.getElementById('home').onclick=home;document.getElementById('home2').onclick=home;
}
function lesson(id){const g=groups.find(g=>g.id===id);show('<button id="home">← Kategorien</button><h1>'+esc(g.title)+'</h1><section class="panel"><h2>Die Regel</h2><p>'+esc(g.rule)+'</p><p class="quote">'+esc(g.example)+'</p><div class="actions"><button id="start" class="primary">Alle '+g.items.length+' Aufgaben üben</button><button id="short">Kurze Runde · '+KURZ+' Aufgaben</button></div></section>');document.getElementById('home').onclick=home;document.getElementById('start').onclick=()=>{limit=g.items.length;start(id);};document.getElementById('short').onclick=()=>{limit=KURZ;start(id);};}
function start(id){current=id;const pool=id==='mixed'?groups.flatMap(g=>g.items):groups.find(g=>g.id===id).items;queue=[...shuffle(pool.filter(q=>results[q.id]!==true)),...shuffle(pool.filter(q=>results[q.id]===true))].slice(0,limit).map(q=>({...q,retry:false}));initial=queue.length;at=0;correct=0;missed=[];question();}
function taskMarkup(prompt,id){
 const text=prompt.trim();let instruction='',material=text;
 const colon=text.indexOf(': ');
 if(colon>=0){instruction=text.slice(0,colon+1);material=text.slice(colon+2).trim();}
 const pieces=material.split(' / ');
 return '<div class="task" data-question-id="'+esc(id)+'">'+(instruction?'<p class="task-instruction">'+esc(instruction)+'</p>':'')+
  (pieces.length>1?'<ul class="sentence-pieces" aria-label="Words for your sentence">'+pieces.map(part=>'<li>'+esc(part)+'</li>').join('')+'</ul>':'<p class="task-material">'+esc(material)+'</p>')+'</div>';
}
function question(){locked=false;if(at>=queue.length)return done();const q=queue[at];show('<button id="home">← Kategorien</button><h1>'+(q.retry?'Noch einmal versuchen':'Du bist dran')+'</h1><p>'+(at+1)+' von '+queue.length+'</p><progress value="'+at+'" max="'+queue.length+'" aria-label="Fortschritt der Runde"></progress><section class="panel">'+taskMarkup(q.prompt,q.id)+'<form id="form"><label for="answer">Deine Antwort</label><input id="answer" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" required><button class="primary">Antwort prüfen</button> <button type="button" id="reveal">Lösung zeigen</button></form><details><summary>Tipp anzeigen</summary><p>'+esc(q.hint)+'</p></details><div id="feedback" role="status"></div></section>');document.getElementById('home').onclick=home;document.getElementById('form').onsubmit=e=>{e.preventDefault();grade(false);};document.getElementById('reveal').onclick=()=>grade(true);}
function grade(reveal){if(locked)return;const q=queue[at],input=document.getElementById('answer'),value=input.value;if(!reveal&&!value.trim())return;locked=true;const right=!reveal&&q.answers.some(a=>normal(a)===normal(value));results[q.id]=right;if(right&&!q.retry)correct++;if(!right&&!q.retry){missed.push(q);queue.push({...q,retry:true});}try{localStorage.setItem(key,JSON.stringify(results));document.getElementById('storage').textContent='Fortschritt in diesem Browser gespeichert.';}catch(e){document.getElementById('storage').textContent='Speichern nicht möglich. Du kannst in dieser Runde weiterüben.';}app.querySelectorAll('#form button,#answer').forEach(b=>b.disabled=true);document.getElementById('feedback').innerHTML='<div class="feedback '+(right?'feedback-correct':'feedback-review')+'"><strong>'+(right?'Richtig!':reveal?'Schau dir die Lösung an.':'Noch nicht ganz.')+'</strong><p class="answer">'+esc(q.answers[0])+'</p><p>'+esc(q.hint)+'</p>'+(!right&&!q.retry?'<p>Diese Aufgabe kommt am Ende noch einmal.</p>':'')+'<button id="next" class="primary">Weiter</button></div>';document.getElementById('next').onclick=()=>{at++;question();};document.getElementById('next').focus();window.LearningFeedback?.signal(right?'ok':'no');}
function done(){window.LearningFeedback?.tone('done');show('<h1>Runde abgeschlossen</h1><section class="panel"><h2>'+correct+' / '+initial+' beim ersten Versuch richtig</h2><p>'+missed.filter(q=>results[q.id]).length+' / '+missed.length+' Fehler bei der Wiederholung korrigiert.</p><div class="actions"><button id="again" class="primary">Weitere Runde</button><button id="home">Kategorie wählen</button></div></section>'+(missed.length?'<h2>Zum Weiterüben</h2><ul class="summary-list">'+missed.map(q=>'<li>'+esc(q.prompt)+'<br><strong>'+esc(q.answers[0])+'</strong></li>').join('')+'</ul>':''));document.getElementById('again').onclick=()=>start(current);document.getElementById('home').onclick=home;}
home();
})();
