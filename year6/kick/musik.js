/* Free Kick Tour · Floodlight Fever. Die Tour wartet nie auf die Audiodatei. */
(function(){
'use strict';
const KEY='vt6:kick:musik';
let an=true;try{an=localStorage.getItem(KEY)!=='aus';}catch(e){}
const AC=window.AudioContext||window.webkitAudioContext;
let ac=null,filter=null,master=null,noise=null,fx=null;
let laeuft=false,pausiert=false,aufnahme=null,spur=null,auftrag=0,tour=0,serie=0;
const datei=document.currentScript?.src
  ?new URL('audio/floodlight-fever.mp3',document.currentScript.src).href
  :'audio/floodlight-fever.mp3';
function bereit(){
  if(!AC)return false;
  if(!ac){
    try{ac=new AC();}catch(e){return false;}
    master=ac.createGain();master.gain.value=0.235;master.connect(ac.destination);
    filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=18000;filter.connect(master);
    fx=ac.createGain();fx.gain.value=0.5;fx.connect(ac.destination);
    const len=ac.sampleRate*1;noise=ac.createBuffer(1,len,ac.sampleRate);
    const d=noise.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  }
  if(!pausiert&&ac.state==='suspended')ac.resume?.();
  return true;
}

// Eine Aufnahme je Seite. Nach einem Netzfehler beim nächsten Start neu laden.
function laden(){
  if(!aufnahme)aufnahme=fetch(datei).then(r=>{
    if(!r.ok)throw Error(r.status);
    return r.arrayBuffer();
  }).then(bytes=>ac.decodeAudioData(bytes)).then(buffer=>{
    const n=Math.min(Math.floor(buffer.sampleRate*.006),Math.floor(buffer.length/2));
    for(let i=0;i<buffer.numberOfChannels;i++){
      const d=buffer.getChannelData(i);
      for(let j=0;j<n;j++){d[j]*=j/n;d[d.length-1-j]*=j/n;}
    }
    return buffer;
  }).catch(()=>{aufnahme=null;return null;});
  return aufnahme;
}
async function start(){
  if(!an||laeuft||!bereit())return;
  laeuft=true;serie=0;
  const id=++auftrag,t=ac.currentTime;
  filter.frequency.cancelScheduledValues(t);filter.frequency.setValueAtTime(18000,t);
  const buffer=await laden();
  if(id!==auftrag)return;
  if(!buffer){laeuft=false;return;}
  const quelle=ac.createBufferSource(),blende=ac.createGain(),jetzt=ac.currentTime;
  quelle.buffer=buffer;quelle.loop=true;quelle.connect(blende);blende.connect(filter);
  quelle.playbackRate.value=1+.003*serie;
  blende.gain.setValueAtTime(0,jetzt);blende.gain.linearRampToValueAtTime(1,jetzt+.18);
  // Verschiedene Einstiege für wiederholte Touren.
  quelle.start(jetzt,[0,20,40,60][tour++%4]%buffer.duration);
  spur={quelle,blende};
}
function stop(dauer=.16){
  ++auftrag;laeuft=false;
  if(!spur)return;
  const {quelle,blende}=spur,t=ac.currentTime;
  spur=null;
  blende.gain.cancelScheduledValues(t);blende.gain.setValueAtTime(blende.gain.value,t);
  blende.gain.linearRampToValueAtTime(0,t+dauer);
  quelle.stop(t+dauer+.01);
}
function pause(on){
  pausiert=on;
  if(!ac)return;
  if(on)ac.suspend?.();else ac.resume?.();
}
// Nur bei einer Änderung nachregeln, auch bei hoher Bildrate.
function tempo(f){
  const n=Math.max(0,Math.min(10,Math.round((f-1)*20)));
  if(n===serie)return;
  serie=n;
  if(spur)spur.quelle.playbackRate.setTargetAtTime(1+.003*n,ac.currentTime,.6);
}
function fehler(){
  if(!laeuft||!ac)return;
  const t=ac.currentTime,f=filter.frequency;
  f.cancelScheduledValues(t);f.setValueAtTime(f.value,t);
  f.exponentialRampToValueAtTime(1300,t+.09);
  f.setValueAtTime(1300,t+.35);f.exponentialRampToValueAtTime(18000,t+1.05);
}
function ende(sieg){
  stop(sieg?1.8:.52);
  if(!toene()||!bereit())return;
  pfeife(ac.currentTime+.02,sieg?[.18,.18,.6]:[.2,.2,.7]);
  if(sieg)GERAEUSCH.jubel(ac.currentTime+.65);
}
/* ------------------------------------------------------- Geraeusche */
function toene(){try{const p=JSON.parse(localStorage.getItem('vt:feedback:v1'));return !p||p.sound!==false;}catch(e){return true;}}
function piep(t,f1,f2,dauer,typ,laut){
  const o=ac.createOscillator(),g=ac.createGain();o.type=typ;
  o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dauer*0.85);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(laut,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);
  o.connect(g);g.connect(fx);o.start(t);o.stop(t+dauer+0.02);
}
function zisch(t,f1,f2,dauer,laut,q){
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noise;f.type='bandpass';f.Q.value=q||1.2;f.frequency.setValueAtTime(f1,t);f.frequency.exponentialRampToValueAtTime(f2,t+dauer);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(laut,t+dauer*0.3);g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);
  s.connect(f);f.connect(g);g.connect(fx);s.start(t,Math.random()*0.4);s.stop(t+dauer+0.02);
}
/* Schiedsrichterpfeife: ein trillernder hoher Ton je Laenge */
function pfeife(t,laengen){
  let s=t;for(const l of laengen){
    const o=ac.createOscillator(),lfo=ac.createOscillator(),lg=ac.createGain(),g=ac.createGain();
    o.type='sine';o.frequency.setValueAtTime(2900,s);lfo.frequency.setValueAtTime(32,s);lg.gain.setValueAtTime(140,s);
    lfo.connect(lg);lg.connect(o.frequency);o.connect(g);g.connect(fx);
    g.gain.setValueAtTime(0.0001,s);g.gain.exponentialRampToValueAtTime(0.125,s+0.02);g.gain.setValueAtTime(0.125,s+l-0.03);g.gain.exponentialRampToValueAtTime(0.0001,s+l);
    o.start(s);lfo.start(s);o.stop(s+l+0.02);lfo.stop(s+l+0.02);s+=l+0.08;}
}
const GERAEUSCH={
  /* Schuss: dumpfer Tritt gegen das Leder */
  schuss:t=>{piep(t,220,60,0.12,'sine',0.7);zisch(t,1800,500,0.06,0.35,0.9);},
  /* Netz: Rauschen, das nach unten wegsackt */
  netz:t=>{zisch(t,3000,700,0.45,0.4,0.8);},
  /* Jubel: das Publikum schwillt an und klingt aus */
  jubel:t=>{zisch(t,500,900,1.6,0.35,0.5);zisch(t+0.05,1200,2000,1.4,0.2,0.6);piep(t+0.1,880,1320,0.18,'triangle',0.12);piep(t+0.3,1320,1760,0.22,'triangle',0.1);},
  /* Ooh: ein enttaeuschtes Raunen */
  ooh:t=>{zisch(t,900,350,0.9,0.28,1.4);},
  /* Gehalten: Handschuh fasst den Ball, dann Raunen */
  gehalten:t=>{piep(t,160,70,0.14,'sine',0.6);zisch(t,1200,400,0.12,0.3,1);zisch(t+0.1,900,350,0.8,0.22,1.4);},
  /* Mauer: Aufprall am Koerper */
  mauer:t=>{piep(t,180,55,0.18,'sine',0.7);zisch(t,800,200,0.15,0.35,0.8);},
  /* Pfosten: metallisches Klingen */
  pfosten:t=>{[880,1320,2210,3170].forEach((f,i)=>piep(t,f,f*0.995,0.6-i*0.1,'sine',0.18-i*0.03));zisch(t+0.05,900,350,0.8,0.18,1.4);},
  /* Falsch: zwei tiefe Toene */
  falsch:t=>{piep(t,330,300,0.16,'square',0.12);piep(t+0.18,250,220,0.28,'square',0.12);},
  pfiff:t=>pfeife(t,[0.35]),
  klick:t=>{piep(t,1400,1500,0.04,'triangle',0.15);}
};
function sfx(name){
  if(!toene()||!GERAEUSCH[name]||!bereit())return;
  try{GERAEUSCH[name](ac.currentTime+0.01);}catch(e){}
}
function setze(on){
  an=!!on;try{localStorage.setItem(KEY,an?'an':'aus');}catch(e){}
  if(!an)stop();
  if(mix)pressure(mix.d,mix.phase);
}
// Stadium, heartbeat and the sudden-death recording share the game context.
// A late download can never restart a layer after leaving the match.
const clips={},layers={},base=document.currentScript?.src||location.href;
let mix=null;
function pressure(d,phase){
 mix=d?{d,phase}:null;
 if(!mix){
  for(const name in layers){layers[name].source.stop();delete layers[name];}
  if(master)master.gain.setTargetAtTime(.235,ac.currentTime,.08);
  return;
 }
 if(!bereit())return;
 const hush=phase==='hush'||phase==='live'&&d.decisive||phase==='opening'&&d.decisive;
 const level=hush?.015:.235;
 master.gain.setTargetAtTime(d.sudden?0:level,ac.currentTime,.1);
 const volumes={crowd:toene()&&!hush?(phase==='crowd'?.34:.085+.15*d.pressure):0,
  pulse:toene()&&hush&&d.decisive?.86:0,sudden:d.sudden&&an?(hush?.14:.29):0};
 for(const [name,volume] of Object.entries(volumes)){
  if(layers[name])layers[name].gain.gain.setTargetAtTime(volume,ac.currentTime,.11);
  else if(volume&&!clips[name]){
   clips[name]=fetch(new URL('audio/'+name+'.mp3',base)).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b))
    .then(b=>{clips[name]=b;if(mix)pressure(mix.d,mix.phase);}).catch(()=>{delete clips[name];});
  }else if(volume&&clips[name]?.duration){
   const source=ac.createBufferSource(),gain=ac.createGain();
   source.buffer=clips[name];source.loop=true;source.connect(gain);gain.connect(ac.destination);
   gain.gain.value=0;gain.gain.setTargetAtTime(volume,ac.currentTime,.1);source.start();layers[name]={source,gain};
  }
 }
}
window.KickMusik={pressure,start,stop,pause,tempo,fehler,ziel:()=>ende(true),abpfiff:()=>ende(false),setze,sfx,geraeusche:Object.keys(GERAEUSCH),
  get an(){return an;},get laeuft(){return laeuft;},verfuegbar:!!AC};
})();
