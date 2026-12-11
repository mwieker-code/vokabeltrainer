/* Year 6 Grammar: Possessives und Relative clauses - je fuenf Kategorien mit
   16 Aufgaben, eine Erklaerung mit Tabellen, Runden laufen durch, die Eingabe
   verzeiht Satzzeichen und Gross/klein, aber keine fehlenden Apostrophe. */
const fs=require('fs'),{JSDOM}=require('jsdom'),assert=require('node:assert/strict');
let count=0;const ok=(x,m)=>{assert.ok(x,m);count++};
const hub=fs.readFileSync(__dirname+'/../year6/grammar/index.html','utf8');
for(const [ordner,titel,key,anz] of [['possessives','Possessives','vt6:grammar:possessives:v1',5],['relative-clauses','Relative clauses','vt6:grammar:relative-clauses:v1',5],['adverbs','Adverbs','vt6:grammar:adverbs:v1',6]]){
 const dir=__dirname+'/../year6/grammar/'+ordner+'/',html=fs.readFileSync(dir+'index.html','utf8');
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'http://localhost/year6/grammar/'+ordner+'/'}),w=dom.window,d=w.document;
 w.eval(fs.readFileSync(dir+'data.js','utf8'));for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))w.eval(m[1]);w.eval(fs.readFileSync(dir+'../uebung.js','utf8'));
 const all=w.GRAMMAR_DATA.flatMap(g=>g.items);
 ok(w.GRAMMAR_DATA.length===anz,titel+': '+anz+' Kategorien');ok(new Set(all.map(q=>q.id)).size===all.length,titel+': eindeutige IDs');
 ok(hub.includes('href="'+ordner+'/"'),titel+': Kachel auf der Grammatikseite');
 ok(d.title.startsWith(titel)&&d.querySelector('h1').textContent===titel,titel+': Titel');
 for(const q of all)ok(q.answers.length&&q.answers.every(a=>a.trim())&&q.hint&&q.prompt.includes(': '),titel+': Aufgabe vollstaendig '+q.id);
 /* Erklaerung */
 d.querySelector('#erklaerung').click();
 ok(d.querySelector('h1').textContent==='Erklärung'&&d.querySelectorAll('section.erklaerung').length===w.GRAMMAR_ERKLAERUNG.length&&d.querySelectorAll('table.tabelle').length>=3,titel+': Erklaerung mit Tabellen');
 d.querySelector('#home2').click();ok(d.querySelector('[data-group]'),titel+': zurueck zu den Kategorien');
 const answer=v=>{d.querySelector('#answer').value=v;d.querySelector('#form').dispatchEvent(new w.Event('submit',{cancelable:true}));return d.querySelector('#feedback strong').textContent;};
 const task=()=>all.find(q=>q.id===d.querySelector('.task').dataset.questionId);
 for(const g of w.GRAMMAR_DATA){
  ok(g.items.length===16&&new Set(g.items.map(q=>q.prompt)).size===16,titel+': 16 verschiedene Aufgaben '+g.id);
  d.querySelector('[data-group="'+g.id+'"]').click();ok(d.querySelector('.quote').textContent===g.example,titel+': Regel und Beispiel '+g.id);
  d.querySelector('#start').click();let n=0;
  while(d.querySelector('#form')){const q=task();ok(q);
   /* jede hinterlegte Antwort wird erkannt, auch in Grossbuchstaben ohne Satzzeichen am Ende */
   ok(answer(q.answers[n%q.answers.length].toUpperCase().replace(/[.?!]$/,''))==='Richtig!','richtig erkannt: '+q.id);d.querySelector('#next').click();ok(++n<=16);}
  ok(d.querySelector('h2').textContent==='16 / 16 beim ersten Versuch richtig',titel+': Rundenende '+g.id);d.querySelector('#home').click();
 }
 /* Kurze und gemischte Runde, Speicher */
 d.querySelector('[data-group="'+w.GRAMMAR_DATA[0].id+'"]').click();d.querySelector('#short').click();let n=0;
 while(d.querySelector('#reveal')){d.querySelector('#reveal').click();d.querySelector('#next').click();ok(++n<=16);}ok(n===16,titel+': kurze Runde 8 Aufgaben + 8 Wiederholungen');d.querySelector('#home').click();
 d.querySelector('#mixed').click();n=0;while(d.querySelector('#form')){answer(task().answers[0]);d.querySelector('#next').click();ok(++n<=12);}ok(n===12,titel+': gemischte Runde mit 12 Aufgaben');
 ok(JSON.parse(w.localStorage.getItem(key))&&w.localStorage.getItem('vt6:grammar:comparison:v1')===null,titel+': eigener Speicher');
 dom.window.close();
}
/* Adverbs: Ausnahmen und Stellung */
{const w={};new Function('window',fs.readFileSync(__dirname+'/../year6/grammar/adverbs/data.js','utf8'))(w);
 const qs=w.GRAMMAR_DATA.flatMap(g=>g.items),a=e=>qs.find(q=>q.prompt.endsWith(e)).answers[0];
 ok(a(': happy')==='happily'&&a(': responsible')==='responsibly'&&a(': careful')==='carefully','Adverbs: -ily, -ly bei -le, careful → carefully');
 ok(a('She swims ___. (good)')==='well'&&a('They can run very ___. (fast)')==='fast','Adverbs: well und fast');
 ok(a('Sam shook his head. (slow)')==='Sam shook his head slowly.'&&a('Tom is late for school. (never)')==='Tom is never late for school.','Adverbs: Stellung im Satz');}
/* Apostrophe zaehlen */
{const w={};new Function('window',fs.readFileSync(__dirname+'/../year6/grammar/possessives/data.js','utf8'))(w);
 const qs=w.GRAMMAR_DATA.flatMap(g=>g.items),norm=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/[.,?!;:"“”„–—\/]/g,' ').replace(/\s+/g,' ').trim();
 const q=qs.find(q=>q.prompt.endsWith('the playground of the children'));ok(q&&norm('the childrens playground')!==norm(q.answers[0]),'fehlender Apostroph ist falsch');
 ok(qs.find(q=>q.prompt.endsWith('the rooms of the girls')).answers[0]==="the girls' rooms",'Plural: s’');}
console.log(count+' possessives/relative-clauses checks passed.');
