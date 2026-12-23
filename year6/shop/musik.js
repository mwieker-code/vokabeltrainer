/* Shopping Trip · Basket Groove. Die Musik wird beim ersten Start geladen.
   Geräusche und Musik lassen sich unabhängig schalten. */
(function(){
'use strict';
const KEY='vt6:shop:musik';
let an=true;try{an=localStorage.getItem(KEY)!=='aus';}catch(e){}

const hz=n=>440*Math.pow(2,(n-69)/12);
const AC=window.AudioContext||window.webkitAudioContext;
let ac=null,bus=null,filter=null,master=null,noise=null,fx=null;
let quelle=null,aufnahme=null,auftrag=0,art='laden',laeuft=false;
function bereit(){
 if(!AC)return false;
 if(!ac){
  try{ac=new AC();}catch(e){return false;}
  master=ac.createGain();master.gain.value=0.2;master.connect(ac.destination);
  filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=16000;filter.connect(master);

  fx=ac.createGain();fx.gain.value=0.5;fx.connect(ac.destination);
  const len=ac.sampleRate;noise=ac.createBuffer(1,len,ac.sampleRate);
  const d=noise.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
 }
 if(ac.state==='suspended')ac.resume?.();
 return true;
}

function laden(){
 if(!aufnahme)aufnahme=fetch('audio/basket-groove.mp3').then(r=>{
  if(!r.ok)throw Error(r.status);
  return r.arrayBuffer();
 }).then(bytes=>ac.decodeAudioData(bytes)).then(buffer=>{
  // Sanfte Kanten am Übergang zwischen Ende und Anfang.
  const n=Math.floor(.008*buffer.sampleRate);
  for(let i=0;i<buffer.numberOfChannels;i++){
   const kanal=buffer.getChannelData(i);
   for(let j=0;j<n;j++){kanal[j]*=j/n;kanal[kanal.length-1-j]*=j/n;}
  }
  return buffer;
 }).catch(()=>{aufnahme=null;return null;});
 return aufnahme;
}
async function start(neueArt){
 if(!an||!bereit())return;
 const modus=neueArt||'laden';
 if(laeuft&&art===modus)return;
 if(laeuft)stop();
 art=modus;laeuft=true;
 const id=++auftrag;
 leise(false);
 const buffer=await laden();
 if(id!==auftrag)return;
 if(!buffer){laeuft=false;return;}
 const t=ac.currentTime;
 quelle=ac.createBufferSource();quelle.buffer=buffer;quelle.loop=true;
 bus=ac.createGain();bus.gain.setValueAtTime(0,t);
 bus.gain.linearRampToValueAtTime(1,t+.25);
 quelle.connect(bus);bus.connect(filter);
 quelle.start(t,art==='duell'?67.2:0);
}
function stop(){
 ++auftrag;laeuft=false;
 if(!quelle)return;
 const t=ac.currentTime;
 bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(0,t,.055);
 quelle.stop(t+.32);quelle=null;bus=null;
}
function leise(ja){
 if(!ac||!filter)return;const t=ac.currentTime;
 filter.frequency.cancelScheduledValues(t);filter.frequency.setValueAtTime(filter.frequency.value,t);
 filter.frequency.exponentialRampToValueAtTime(ja?900:16000,t+0.6);
 master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(ja?0.11:0.2,t+0.6);
}

/* ------------------------------------------------------- Geraeusche */
function toene(){try{const p=JSON.parse(localStorage.getItem('vt:feedback:v1'));return !p||p.sound!==false;}catch(e){return true;}}
function piep(t,f1,f2,dauer,typ,laut){
 const o=ac.createOscillator(),g=ac.createGain();o.type=typ;
 o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dauer*0.85);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(laut,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);
 o.connect(g);g.connect(fx);o.start(t);o.stop(t+dauer+0.02);
}
function zisch(t,f1,f2,dauer,laut,q){
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
 s.buffer=noise;f.type='bandpass';f.Q.value=q||1.2;f.frequency.setValueAtTime(f1,t);f.frequency.exponentialRampToValueAtTime(f2,t+dauer);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(laut,t+dauer*0.3);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);
 s.connect(f);f.connect(g);g.connect(fx);s.start(t,Math.random()*0.4);s.stop(t+dauer+0.02);
}
/* Glocke: Grundton mit unharmonischen Obertoenen */
function glocke(t,f,laut,dauer){[1,2.76,5.4].forEach((m,i)=>piep(t,f*m,f*m*0.998,dauer*(1-i*0.25),'sine',laut*(i?0.3:1)));}
const GERAEUSCH={
 step:(t,side)=>{
  const f=(side?126:111)+Math.random()*9;
  piep(t,f,61,.112,'sine',.085);zisch(t+.018,1250,440,.116,.039,.65);
  zisch(t+.079,2400,860,.066,.016,.8);
 },
 wheels:(t,n)=>{
  zisch(t,490,325,.33,.029,.85);
  for(let i=0;i<2;i++){
   const hit=t+.045+i*.094;
   piep(hit,Math.max(180,360-n*2),145,.062,'triangle',.022);
   zisch(hit,2700,1440,.056,.022,2);
  }
 },
 /* Scanner an der Kasse */
 piep:t=>piep(t,2350,2350,0.09,'square',0.06),
 scan:(t,n)=>{for(let i=0;i<Math.min(n||1,12);i++)piep(t+i*0.22,2350,2350,0.08,'square',0.055);},
 /* Registrierkasse: Klingeln und Schublade */
 kasse:t=>{glocke(t,1568,0.18,0.9);glocke(t+0.08,2093,0.14,0.8);zisch(t+0.12,600,200,0.25,0.25,0.9);piep(t+0.3,140,60,0.12,'sine',0.35);},
 /* Muenze auf der Theke */
 muenze:t=>{glocke(t,3200+Math.random()*600,0.08,0.25);glocke(t+0.05,2600,0.05,0.2);},
 /* Ware in den Korb */
 bag:t=>{for(let i=0;i<5;i++)zisch(t+i*.045,4600-i*410,1200,.09,.13,1.3);},
 tin:t=>{glocke(t,865,.09,.22);glocke(t+.075,1120,.06,.12);piep(t,180,80,.11,'sine',.26);},
 korb:t=>{piep(t,260,120,0.12,'sine',0.35);zisch(t,1800,700,0.12,0.12,0.8);},
 /* Automatische Schiebetuer */
 tuer:t=>{zisch(t,300,900,0.55,0.12,0.6);zisch(t+0.25,900,400,0.5,0.08,0.6);},
 klick:t=>piep(t,1400,1500,0.035,'triangle',0.12),
 /* Lautsprecher-Gong: ding-dong-ding */
 gong:t=>{glocke(t,784,0.16,1.1);glocke(t+0.42,659,0.16,1.1);glocke(t+0.84,523,0.18,1.6);},
 tick:t=>piep(t,1100,1000,0.05,'square',0.07),
 falsch:t=>{piep(t,330,300,0.16,'square',0.1);piep(t+0.18,250,220,0.28,'square',0.1);},
 fanfare:t=>{[[72,0],[76,0.12],[79,0.24],[84,0.36]].forEach(([n,s])=>{piep(t+s,hz(n),hz(n),s===0.36?0.9:0.14,'square',0.07);piep(t+s,hz(n-12),hz(n-12),s===0.36?0.9:0.14,'triangle',0.08);});
  glocke(t+0.36,hz(84),0.08,1.2);}
};
function sfx(name,n){
 if(!toene()||!GERAEUSCH[name]||!bereit())return;
 try{GERAEUSCH[name](ac.currentTime+0.01,n);}catch(e){}
}
function setze(on){
 an=!!on;try{localStorage.setItem(KEY,an?'an':'aus');}catch(e){}
 if(!an)stop();
}
/* Browser geben Ton erst nach einer echten Eingabe frei (Klick, Tippen, Taste).
   wecken() bei jeder solchen Eingabe aufrufen; blockiert sagt, ob der Ton gerade
   gesperrt ist, obwohl er laufen soll. */
function wecken(){if(!ac)return bereit();if(ac.state!=='running')try{ac.resume();}catch(e){}return true;}
window.ShopMusik={start,stop,leise,setze,sfx,wecken,get blockiert(){return !!ac&&ac.state!=='running'&&(laeuft||toene());},geraeusche:Object.keys(GERAEUSCH),
 get an(){return an;},get laeuft(){return laeuft;},get art(){return art;},verfuegbar:!!AC};
})();
