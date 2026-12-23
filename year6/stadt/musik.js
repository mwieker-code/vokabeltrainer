/* =========================================================================
   TOWN RACE – Musik, Motoren und Geraeusche (Web Audio)
   window.StadtMusik:
     start() / stop()     Renn-Musik (Afterglow Circuit)
     leise(ja)            Musik gedaempft (Pause, Ergebnis)
     motor(i,tempo,gas,boost,split)   Motorgeraeusch von Kart i (0/1); motorAus()
     sfx(name)            piep, los, richtig, falsch, boost, stoss, ziel,
                          klick, hupe, wende
     setze(an), wecken(), blockiert
   Toene folgen der Einstellung der App (vt:feedback:v1); Musik hat einen
   eigenen Schalter (vt6:stadt:musik).
   ========================================================================= */
(function(){
'use strict';
const KEY='vt6:stadt:musik';
let an=(()=>{try{return localStorage.getItem(KEY)!=='aus';}catch(e){return true;}})();
const AC=window.AudioContext||window.webkitAudioContext;
let ac=null,master=null,bus=null,fx=null,noise=null,laeuft=false;
let sprachMix=null,spricht=false;
const regler=document.getElementById('musikPegel');
let pegel=55,gedaempft=false;
try{const wert=localStorage.getItem(KEY+':pegel');if(wert!==null&&+wert>=0&&+wert<=100)pegel=+wert;}catch(e){}
function lautstaerke(){
 if(regler){
  regler.value=pegel;
  document.getElementById('musikWert').textContent=pegel+'%';
 }
 if(ac)master.gain.setTargetAtTime(pegel*.005*(gedaempft?.32:1),ac.currentTime,.065);
}
if(regler){
 lautstaerke();
 regler.addEventListener('input',()=>{
  pegel=+regler.value;lautstaerke();
  try{localStorage.setItem(KEY+':pegel',pegel);}catch(e){}
 });
}
const hz=n=>440*Math.pow(2,(n-69)/12);
function bereit(){
 if(!AC)return false;
 if(!ac){
  try{ac=new AC();}catch(e){return false;}
  master=ac.createGain();master.gain.value=0;lautstaerke();const mix=ac.createGain();
  mix.connect(ac.destination);master.connect(mix);
  bus=ac.createBiquadFilter();bus.frequency.value=19000;bus.Q.value=-3;bus.connect(master);
  fx=ac.createGain();fx.gain.value=0.5;fx.connect(mix);
  // Sprache kommt vom System. Bei Ansagen beide Spielbusse absenken.
  sprachMix=mix;
  const len=ac.sampleRate;noise=ac.createBuffer(1,len,ac.sampleRate);
  const d=noise.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
 }
 if(ac.state==='suspended')try{ac.resume();}catch(e){}
 return true;
}
function ton(f,t,dauer,typ,laut,ziel,cut){
 const o=ac.createOscillator(),g=ac.createGain();let out=g;o.type=typ;o.frequency.setValueAtTime(f,t);
 if(cut){const fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=cut;g.connect(fl);out=fl;}
 out.connect(ziel||bus);o.connect(g);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(laut,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);
 o.start(t);o.stop(t+dauer+0.03);
}
function rauschen(t,dauer,typ,freq,laut,ziel){
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
 s.buffer=noise;f.type=typ;f.frequency.value=freq;s.connect(f);f.connect(g);g.connect(ziel||bus);
 g.gain.setValueAtTime(laut,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);s.start(t,Math.random()*0.5);s.stop(t+dauer+0.02);
}
// Erst nach einer Nutzeraktion laden. Kein Rennen wartet auf den Decoder.
const dateien={musik:'audio/afterglow.mp3',effekte:'audio/pit-lane.mp3'};
const cache={};
let clips=null,spur=null,auftrag=0,rennen=0;
function laden(name){
 if(!cache[name])cache[name]=fetch(dateien[name]).then(r=>{
  if(!r.ok)throw Error(r.status);
  return r.arrayBuffer();
 }).then(bytes=>ac.decodeAudioData(bytes)).then(buffer=>{
  // Kurze Randblenden verhindern Klicks am Loop-Punkt.
  if(name==='musik'){
   const n=Math.floor(.006*buffer.sampleRate);
   const ende=Math.min(buffer.length,80*buffer.sampleRate);
   for(let kanal=0;kanal<buffer.numberOfChannels;kanal++){
    const daten=buffer.getChannelData(kanal);
    for(let i=0;i<n;i++){daten[i]*=i/n;daten[ende-1-i]*=i/n;}
   }
  }
  return buffer;
 }).catch(()=>{
  delete cache[name];return null;
 });
 return cache[name];
}
function effekteLaden(){
 if(!clips&&toene()&&!cache.effekte)laden('effekte').then(buffer=>{clips=buffer;});
}
async function start(){
 if(!an||!bereit()||laeuft)return;
 effekteLaden();
 laeuft=true;
 const id=++auftrag,buffer=await laden('musik');
 if(id!==auftrag)return;
 if(!buffer){laeuft=false;return;}
 const quelle=ac.createBufferSource(),blende=ac.createGain(),t=ac.currentTime;
 quelle.buffer=buffer;quelle.loop=true;quelle.loopEnd=Math.min(80,buffer.duration);
 quelle.connect(blende);blende.connect(bus);
 blende.gain.setValueAtTime(0,t);blende.gain.linearRampToValueAtTime(1,t+.14);
 // Neue Rennen steigen an unterschiedlichen Phrasen ein (120 BPM).
 quelle.start(t,[0,16,32,64][rennen++%4]);
 spur={quelle,blende};
}
function stop(){
 ++auftrag;laeuft=false;
 if(!spur)return;
 const {quelle,blende}=spur,t=ac.currentTime;
 spur=null;
 blende.gain.cancelScheduledValues(t);
 blende.gain.setTargetAtTime(0,t,.045);quelle.stop(t+.26);
}
function leise(ja){
 gedaempft=ja;lautstaerke();
 if(ac){
  bus.frequency.setTargetAtTime(ja?1650:19000,ac.currentTime,.15);
  if(ja&&spricht){spricht=false;sprachMix.gain.setTargetAtTime(1,ac.currentTime,.24);}
 }
}

/* ---------------- Motoren ---------------- */
function toene(){try{const p=JSON.parse(localStorage.getItem('vt:feedback:v1'));return !p||p.sound!==false;}catch(e){return true;}}
const MOTOR=[null,null];
function motor(i,tempo,gas,boost,split,vorbei=0,kart={},rival=0,doppler=0,otherSpeed=0){
 if(!bereit())return;
 const t=ac.currentTime;
 if(i===0){
  const aktiv=!!window.speechSynthesis?.speaking;
  if(aktiv!==spricht){
   spricht=aktiv;
   sprachMix.gain.setTargetAtTime(aktiv?0.29:1,t,aktiv?0.045:0.24);
  }
 }
 if(!toene()){if(MOTOR[i]||REIFEN[i])motorAus();return;}
 let m=MOTOR[i];
 if(!m){
  m=MOTOR[i]={};
  m.g=ac.createGain();m.g.gain.value=0;
  m.f=ac.createBiquadFilter();m.f.type='lowpass';m.f.Q.value=0.7;
  // Ungleich starke Zuendimpulse, dazu ein leiser mechanischer Oberton.
  m.o1=ac.createOscillator();
  m.o1.setPeriodicWave(ac.createPeriodicWave(new Float32Array(10),
   new Float32Array([0,0.62,1,0.24,0.42,0.13,0.22,0.09,0.12,0.06])));
  m.o2=ac.createOscillator();m.o2.type='triangle';
  const g2=ac.createGain();g2.gain.value=0.17;
  m.o1.connect(m.f);m.o2.connect(g2);g2.connect(m.f);m.f.connect(m.g);
  const out=split&&ac.createStereoPanner?ac.createStereoPanner():fx;
  if(out!==fx){out.pan.value=i?0.52:-0.52;out.connect(fx);}
  m.g.connect(out);
  // One short, filtered reflection from each side of the street.
  if(ac.createDelay){
   m.echo=ac.createGain();m.echo.gain.value=0;
   const wall=ac.createBiquadFilter();wall.type='lowpass';wall.frequency.value=1470;
   m.g.connect(wall);wall.connect(m.echo);
   for(const side of [-1,1]){
    const delay=ac.createDelay(.12);delay.delayTime.value=side<0?.045:.073;
    m.echo.connect(delay);
    if(ac.createStereoPanner){
     const pan=ac.createStereoPanner();pan.pan.value=side*.57;delay.connect(pan);pan.connect(out);
    }else delay.connect(out);
   }
  }
  // Fahrtwind und Rollgeraeusch
  m.wind=ac.createBufferSource();m.wind.buffer=noise;m.wind.loop=true;
  m.filter=ac.createBiquadFilter();m.filter.type='bandpass';m.filter.Q.value=0.62;
  m.pegel=ac.createGain();m.pegel.gain.value=0;
  m.wind.connect(m.filter);m.filter.connect(m.pegel);m.pegel.connect(out);
  // Vorbeifahrt an geparkten Autos. Gefiltertes Rauschen im selben Audiobus.
  m.pass=ac.createBiquadFilter();m.pass.type='bandpass';m.pass.Q.value=1.4;
  m.passGain=ac.createGain();m.passGain.gain.value=0;
  m.wind.connect(m.pass);m.pass.connect(m.passGain);
  if(!split&&ac.createStereoPanner){
   m.pan=ac.createStereoPanner();m.passGain.connect(m.pan);m.pan.connect(out);
  }else m.passGain.connect(out);
  // Separate tyre bed, transmission whine and passing opponent.
  m.road=ac.createBiquadFilter();m.road.type='bandpass';
  m.rolling=ac.createGain();m.rolling.gain.value=0;
  m.wind.connect(m.road);m.road.connect(m.rolling);m.rolling.connect(out);
  m.gear=ac.createOscillator();m.gear.type='sine';
  m.whine=ac.createGain();m.whine.gain.value=0;
  m.gear.connect(m.whine);m.whine.connect(out);m.gear.start();
  if(ac.createStereoPanner){
   m.rival=ac.createStereoPanner();m.rivalGain=ac.createGain();m.rivalGain.gain.value=0;
   m.other=ac.createOscillator();m.other.type='triangle';m.other.start();
   m.other.connect(m.rivalGain);m.rivalGain.connect(m.rival);m.rival.connect(fx);
  }
  m.wind.start(t,i*0.43);m.o1.start(t);m.o2.start(t);
 }
 const v=Math.abs(tempo||0),last=boost||kart.sling||kart.exitBoost?1:gas||0;
 const cut=kart.shift>.072?.46:1;
 m.echo?.gain.setTargetAtTime((kart.canyon||0)*.145,t,.11);
 if(m.lastGear&&m.lastGear!==kart.gear){
  ton(94,t,.067,'triangle',.061,fx);rauschen(t,.056,'bandpass',890,.037,fx);
 }
 if(m.load>.72&&last<.12&&kart.rpm>5000&&t>(m.pop||0)){
  rauschen(t,.069,'lowpass',820,.077,fx);ton(77,t+.038,.068,'triangle',.053,fx);m.pop=t+.38;
 }
 if(kart.scrape&&t>=(m.kratzen||0)){rauschen(t,.058,'bandpass',2350,.026,fx);m.kratzen=t+.052;}
 m.lastGear=kart.gear;m.load=last;
 const spin=kart.luft?8:0;
 const f=22+(kart.rpm||1200)/76+last*7+i*1.6+spin+Math.sin(t*21)*.85;
 const ground=kart.surface,stone=ground==='stone',grass=ground==='grass';
 m.gear.frequency.setTargetAtTime(f*5.93,t,.045);
 m.whine.gain.setTargetAtTime(Math.min(1,v/16)*(boost?.023:.007+last*.005),t,.05);
 m.road.frequency.setTargetAtTime(stone?390:grass?820:kart.wet?2250:530,t,.05);
 m.road.Q.value=stone?2:.76;
 const texture=stone?.14+.064*Math.sin(kart.rad*5):grass?.135:kart.wet?.055:.023;
 m.rolling.gain.setTargetAtTime(kart.luft?0:Math.min(1,v/12)*texture,t,stone?.006:.055);
 if(m.rival){
  m.other.frequency.setTargetAtTime((76+Math.abs(otherSpeed)*6.5)*343/(343-doppler),t,.038);
  m.rival.pan.setTargetAtTime(Math.sign(rival)*.86,t,.07);
  m.rivalGain.gain.setTargetAtTime(Math.abs(rival)*.075,t,.07);
 }
 m.o1.frequency.setTargetAtTime(f,t,0.075);
 m.o2.frequency.setTargetAtTime(f*3.014,t,0.09);
 m.f.frequency.setTargetAtTime(145+f*3.1+last*cut*408,t,0.07);
 m.g.gain.setTargetAtTime((0.045+last*cut*0.054+v*0.0011)*(split?0.7:1),t,0.06);
 const naehe=Math.abs(vorbei);
 if(m.pan)m.pan.pan.setTargetAtTime(Math.sign(vorbei)*0.82,t,0.055);
 m.pass.frequency.setTargetAtTime(370+naehe*720,t,0.08);
 m.passGain.gain.setTargetAtTime(naehe*Math.min(1,v/18)*0.22,t,0.06);
 m.filter.frequency.setTargetAtTime(180+v*27,t,0.12);
 m.pegel.gain.setTargetAtTime(Math.min(1,v/23)**2*(split?0.069:0.095),t,0.1);
}
/* Reifenquietschen beim Driften (0..1) */
const REIFEN=[null,null];
function reifen(i,staerke){
 if(!toene()||!ac)return;
 let r=REIFEN[i];
 if(!r){if(!staerke)return;r=REIFEN[i]={};r.s=ac.createBufferSource();r.s.buffer=noise;r.s.loop=true;r.f=ac.createBiquadFilter();r.f.type='bandpass';r.f.frequency.value=2300;r.f.Q.value=6;
  r.g=ac.createGain();r.g.gain.value=0;r.s.connect(r.f);r.f.connect(r.g);r.g.connect(fx);r.s.start();}
 const t=ac.currentTime;r.g.gain.setTargetAtTime(staerke?0.068*Math.min(1,staerke):0,t,0.05);r.f.frequency.setTargetAtTime(1500+Math.min(1,staerke)*640,t,0.1);
}
function motorAus(){for(let i=0;i<2;i++){const r=REIFEN[i];if(r){try{r.g.gain.setTargetAtTime(0,ac.currentTime,0.05);r.s.stop(ac.currentTime+0.3);}catch(e){}REIFEN[i]=null;}}
 for(let i=0;i<2;i++){const m=MOTOR[i];if(!m)continue;try{const t=ac.currentTime;m.g.gain.setTargetAtTime(0,t,0.05);m.pegel.gain.setTargetAtTime(0,t,0.05);m.passGain.gain.setTargetAtTime(0,t,0.05);m.rolling.gain.setTargetAtTime(0,t,.05);m.whine.gain.setTargetAtTime(0,t,.05);m.rivalGain?.gain.setTargetAtTime(0,t,.05);m.echo?.gain.setTargetAtTime(0,t,.03);m.gear.stop(t+.4);m.other?.stop(t+.4);m.wind.stop(t+0.4);m.o1.stop(t+0.4);m.o2.stop(t+0.4);}catch(e){}MOTOR[i]=null;}}

/* ---------------- Geraeusche ---------------- */
function piep(t,f1,f2,dauer,typ,laut){const o=ac.createOscillator(),g=ac.createGain();o.type=typ;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dauer*0.85);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(laut,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);o.connect(g);g.connect(fx);o.start(t);o.stop(t+dauer+0.02);}
function zisch(t,f1,f2,dauer,laut){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type='bandpass';f.Q.value=1.1;
 f.frequency.setValueAtTime(f1,t);f.frequency.exponentialRampToValueAtTime(f2,t+dauer);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(laut,t+dauer*0.3);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);
 s.connect(f);f.connect(g);g.connect(fx);s.start(t,Math.random()*0.4);s.stop(t+dauer+0.02);}
const GERAEUSCH={
 piep:t=>piep(t,660,660,0.22,'triangle',0.105),
 los:t=>{piep(t,1320,1320,0.5,'triangle',0.105);piep(t,660,660,0.5,'triangle',0.1);},
 richtig:t=>{piep(t,hz(84),hz(84),0.12,'triangle',0.16);piep(t+0.1,hz(88),hz(88),0.12,'triangle',0.16);piep(t+0.2,hz(91),hz(91),0.25,'triangle',0.16);},
 falsch:t=>{piep(t,220,200,0.18,'triangle',0.10);piep(t+0.2,180,160,0.3,'triangle',0.10);},
 wende:t=>{piep(t,500,700,0.12,'triangle',0.12);},
 boost:t=>{zisch(t,250,4600,0.52,0.33);piep(t,95,48,0.36,'sine',0.32);piep(t,360,1140,0.84,'triangle',0.07);zisch(t+0.16,2700,420,1.42,0.17);},
 stoss:t=>{piep(t,120,50,0.18,'sine',0.5);zisch(t,1800,190,0.22,0.38);piep(t+0.04,205,83,0.18,'triangle',0.18);zisch(t+0.1,3100,600,0.16,0.12);},
 klick:t=>piep(t,1400,1500,0.035,'triangle',0.12),
 landung:t=>{piep(t,140,60,0.16,'sine',0.35);zisch(t,600,200,0.12,0.12);},
 erinnerung:t=>{piep(t,hz(79),hz(79),0.1,'sine',0.14);piep(t+0.11,hz(84),hz(84),0.16,'sine',0.14);},
 whoosh:t=>zisch(t,400,2400,0.8,0.18),
 hupe:t=>{piep(t,415,415,0.35,'triangle',0.065);piep(t,523,523,0.35,'triangle',0.05);},
 ziel:t=>{[[72,0],[76,0.13],[79,0.26],[84,0.39],[79,0.6],[84,0.72]].forEach(([n,s],i)=>{const l=i===5?1.0:0.13;piep(t+s,hz(n),hz(n),l,'triangle',0.065);piep(t+s,hz(n-12),hz(n-12),l,'triangle',0.1);});
  zisch(t+0.7,2000,6000,1.2,0.12);}
};
// Pit Lane enthält fünf getrennte Aufnahmen in Zwei-Sekunden-Fenstern.
// Offset, Dauer, Lautstärke, Abspielrate und Sperrzeit für gleichzeitige Treffer.
const fenster={
 stoss:[0,.48,.68,.94,.13],landung:[0,.48,.34,.78,.12],
 richtig:[2,1.3,.28,.94,.26],whoosh:[4,1.27,.39,1,.45],
 ziel:[6,1.88,.53,1,1.35],boost:[8,1.38,.46,1,.22]
};
const zuletzt={};
function sfx(name,staerke=1){
 if(!toene()||!GERAEUSCH[name]||!bereit())return;
 const t=ac.currentTime+.01;
 if(!clips||!fenster[name]){GERAEUSCH[name](t);return;}
 const [offset,dauer,laut,rate,sperre]=fenster[name];
 if(t<(zuletzt[name]||0))return;
 zuletzt[name]=t+sperre;
 const quelle=ac.createBufferSource(),g=ac.createGain();
 quelle.buffer=clips;
 quelle.playbackRate.value=rate*(name==='boost'?1.35-.35*staerke:name==='stoss'?1.16-.24*staerke:1);
 g.gain.value=laut*staerke;
 quelle.connect(g);g.connect(fx);quelle.start(t,offset,dauer);
}
function setze(on){an=!!on;try{localStorage.setItem(KEY,an?'an':'aus');}catch(e){}if(!an)stop();}
function wecken(){if(!bereit())return false;effekteLaden();return true;}
window.StadtMusik={reifen,start,stop,leise,motor,motorAus,sfx,setze,wecken,geraeusche:Object.keys(GERAEUSCH),
 get blockiert(){return !!ac&&ac.state!=='running'&&(laeuft||toene());},get an(){return an;},get laeuft(){return laeuft;},verfuegbar:!!AC};
})();
