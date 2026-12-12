/* Year 10, Unit 1: Einteilung in Introduction, Part A, B und C wie im Buch
   (Abgleich mit den Vokabelseiten): A = award-winning ... (to) type,
   B = equality ... improvement, C = cell ... single. */
const fs=require('fs'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../year10/index.html','utf8');
const a=s.indexOf('const SETS = '),b=s.indexOf('\n};',a)+2,SETS=JSON.parse(s.slice(a+13,b));
let n=0;const ok=(x,m)=>{assert.ok(x,m);n++;};
const teil=(id,anzahl,erstes,letztes)=>{const w=SETS[id];ok(w.length===anzahl,id+': '+anzahl+' Woerter (ist '+w.length+')');ok(w[0].en===erstes&&w.at(-1).en===letztes,id+': von '+erstes+' bis '+letztes);};
teil('u1-introduction',18,'in their (late) teens','(to) prefer sb. to do sth.');
teil('u1-part-a',74,'award-winning','(to) type');
teil('u1-part-b',51,'equality','improvement');
teil('u1-part-c',53,'cell','single');
ok(SETS['u1-part-a'].some(v=>v.en==='yet')&&SETS['u1-part-a'].some(v=>v.en==='poetry'),'yet und poetry in Part A');
ok(SETS['u1-part-b'].some(v=>v.en==='opinion piece')&&!SETS['u1-part-c'].some(v=>v.en==='equality'),'equality und opinion piece in Part B');
/* Uebersetzungen wie im Buch (Klammern, Hinweise im deutschen Feld, damit die Aussprache nur Englisch liest) */
{const de=id=>Object.values(SETS).flat().find(v=>v.id===id).de,en=id=>Object.values(SETS).flat().find(v=>v.id===id).en;
 for(const [id,d] of [['u1-030','(jm. zu)zwinkern'],['u1-031','(sich) rasieren'],['u1-050','reflektieren, (wider)spiegeln'],['u1-084','Schrift(art)'],['u1-110','(schließlich) doch'],['u1-151','(ur)alt; antik']])ok(de(id)===d,id+': '+d);
 ok(en('u1-029')==='alarm'&&/kurz für: alarm clock/.test(de('u1-029'))&&en('u1-098')==='nonexistent'&&/non-existent/.test(de('u1-098')),'Hinweise stehen im deutschen Feld');}
const ids=Object.values(SETS).flat().map(v=>v.id);ok(new Set(ids).size===ids.length,'jede Wort-ID nur einmal');
console.log('year10-unit1: '+n+' Pruefungen bestanden');
