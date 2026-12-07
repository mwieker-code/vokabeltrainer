/* Black & White: Vorschaubild und Stand fuer die Spieleseite (year6/games/).
   window.BWBild(canvas) malt die vier Welten (Eis, Meer, Bambuswald, Savanne)
   mit Pinguin, Orca, Panda und Zebra. Braucht figuren.js, pandafigur.js,
   zebrafigur.js und morph.js (Orca-Form); fehlt eine Figur, bleibt nur die Welt.
   Den Stand (Stempel, Reise fortsetzen) schreibt es in [data-stand="bw"]. */
(function(){
'use strict';
const KEY=((window.GAME_DATA&&window.GAME_DATA.schluessel)||'vt6')+':bw:v1';
function welten(g,W,H){
 /* vier schraege Streifen von links nach rechts */
 const streifen=[['#DCEFFA','#F7FBFF'],['#1E6FA8','#5FB3E0'],['#9CCB7A','#E5F2D2'],['#E9B26A','#FBD9A0']];
 const b=W/4,s=H*0.22;
 streifen.forEach(([a,c],i)=>{const v=g.createLinearGradient(0,0,0,H);v.addColorStop(0,c);v.addColorStop(1,a);g.fillStyle=v;
  g.beginPath();g.moveTo(i*b-s+(i?0:-s),0);g.lineTo((i+1)*b+s,0);g.lineTo((i+1)*b-s+(i===3?s*2:0),H);g.lineTo(i*b-s*3+(i?0:-s),H);g.closePath();g.fill();});
 /* Eisschollen, Wellen, Bambus, Sonne */
 g.fillStyle='#FFFFFF';g.beginPath();g.ellipse(b*0.5,H*0.86,b*0.55,H*0.07,0,0,7);g.fill();
 g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=3;for(let i=0;i<3;i++){g.beginPath();for(let x=b*0.95;x<b*2.05;x+=8)g.lineTo(x,H*(0.32+i*0.2)+Math.sin(x*0.08+i)*4);g.stroke();}
 for(let i=0;i<6;i++){const x=b*2+12+i*22;g.fillStyle=i%2?'#5F9440':'#7DB35A';g.fillRect(x,0,7,H);g.fillStyle='rgba(30,60,20,.35)';for(let y=20;y<H;y+=40)g.fillRect(x-1,y,9,3);}
 g.fillStyle='#FFF1C9';g.beginPath();g.arc(b*3.55,H*0.24,26,0,7);g.fill();
 g.fillStyle='#C98F6B';g.beginPath();g.moveTo(b*3-10,H*0.62);g.quadraticCurveTo(b*3.4,H*0.38,b*3.7,H*0.42);g.lineTo(W,H*0.6);g.lineTo(W,H*0.7);g.lineTo(b*3-10,H*0.7);g.fill();
 g.fillStyle='#D9B26A';g.fillRect(b*3-30,H*0.68,b+40,H*0.32);
}
function BWBild(cv){
 const g=cv.getContext&&cv.getContext('2d');if(!g)return;const W=cv.width,H=cv.height;
 welten(g,W,H);
 const b=W/4;
 try{if(window.Figuren)window.Figuren.pinguin(g,b*0.5,H*0.86,1.35,{wave:0.4,scarf:true,blush:true});}catch(e){}
 try{if(window.BWMorph&&window.BWMorph.orcaForm)window.BWMorph.orcaForm(g,b*1.5,H*0.5,1.25,{rot:-0.25,bogen:1,welle:0});}catch(e){}
 try{if(window.PandaFigur)window.PandaFigur.panda(g,b*2.5,H*0.9,1.25,{mood:'froh'});}catch(e){}
 try{if(window.ZebraFigur)window.ZebraFigur.seite(g,b*3.3,H*0.92,0.88,{lauf:0.6,laeuft:1});}catch(e){}
}
/* Stand: Stempel im Reisepass und ggf. "Reise fortsetzen" */
function stand(el){
 if(!el)return;let s=null;try{s=JSON.parse(localStorage.getItem(KEY));}catch(e){}
 const st=s&&Array.isArray(s.stempel)?s.stempel.length:0,best=s&&s.best?Object.values(s.best).reduce((a,b)=>Math.max(a,Number(b)||0),0):0,r=s&&s.reise;
 const teile=[];
 if(st)teile.push(Math.min(4,st)+'/4 Stempel');
 if(best)teile.push('Bestwert '+best+' P');
 if(r&&Number.isInteger(r.kap))teile.push('Weiter bei Kapitel '+(r.kap+1));
 el.textContent=teile.length?teile.join(' · '):'Noch nicht gespielt';
}
window.BWBild=BWBild;window.BWStand=stand;
if(typeof document!=='undefined'){const el=document.querySelector('[data-stand="bw"]');if(el)stand(el);}
})();
