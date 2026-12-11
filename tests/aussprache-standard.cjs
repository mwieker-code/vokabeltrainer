/* "Aussprache automatisch" ist standardmaessig an: ohne gespeicherte Wahl
   spricht die Seite das Wort; aus nur, wenn jemand es ausgeschaltet hat. */
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'..','assets/learning.js'),'utf8');
const m=src.match(/function aussprecheAuto\(\)\{[^\n]*\}/);assert.ok(m,'aussprecheAuto gefunden');
let n=0;const ok=(x,t)=>{assert.ok(x,t);n++;};
const pruefe=(wert,wirft)=>{const ls={getItem:k=>{if(wirft)throw new Error('kein Speicher');return k==='eb:aussprache'?wert:null;}};
 return new Function('localStorage','const AUSSPRACHE="eb:aussprache";'+m[0]+';return aussprecheAuto();')(ls);};
ok(pruefe(null)===true,'ohne Wahl: an');
ok(pruefe('an')===true,'eingeschaltet: an');
ok(pruefe('aus')===false,'ausgeschaltet: aus');
ok(pruefe(null,true)===true,'ohne Speicher: an');
console.log('aussprache-standard: '+n+' Pruefungen bestanden');
