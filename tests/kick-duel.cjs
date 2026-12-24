const {JSDOM,VirtualConsole}=require('jsdom'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'../year6/kick');
function page(){
 const dom=new JSDOM(fs.readFileSync(path.join(dir,'index.html'),'utf8'),{url:'https://test.local/year6/kick/',runScripts:'outside-only',virtualConsole:new VirtualConsole()});
 const w=dom.window,d=w.document;
 w.addEventListener('error',e=>{throw e.error;});
 for(const name of ['../games/data','spieler','duel','game'])w.eval(fs.readFileSync(path.join(dir,name+'.js'),'utf8'));
 return w;
}
const w=page(),D=w.KickDuel,d=w.document,S=w.KickGame,G=S.G;
const pick=n=>Array.from({length:n},(_,i)=>({name:'P'+i,kit:i%6}));
const shot=kind=>({kind,speed:82,knew:kind!=='falsch',quiz:null});
let matches=0;
for(const n of Array.from({length:15},(_,i)=>i+2))for(const groups of [false,true]){
 let c=D.competition('cup',pick(n),groups,false,'u'),played=new Set();
 while(c.champion===null){
  assert(c.index<64);
  const m=c.games[c.index];
  assert.notEqual(m.pair[0],m.pair[1]);
  m.pair.forEach(i=>{assert(c.players[i]);played.add(i);});
  for(let i=0;i<10;i++)D.score(m,shot('tor'));
  assert.equal(m.winner,null);
  D.score(m,shot('gehalten'));assert.equal(m.winner,null);
  D.score(m,shot('tor'));assert.equal(m.winner,m.pair[1]);
  D.advance(c);c=JSON.parse(JSON.stringify(c));matches++;
 }
 assert.equal(played.size,n);if(!groups)assert.equal(c.games.length,n-1);
 assert.equal(c.champion,c.games.at(-1).winner);
}
function defend(zone,error,quiz=true,gloves=false,kind='tor',fx=-2){
 const r={kind,fx,fy:2,T:.7,D:14};D.defend(r,{zone,error,quiz,gloves});return r;
}
assert(defend(0,0).perfect);
for(const i of [1,2,3])assert.equal(defend(i,0).kind,'tor');
assert.equal(defend(0,.55).kind,'tor');
assert.equal(defend(0,0,false,false,'tor',-3).kind,'tor');
assert.equal(defend(0,0,true,false,'tor',-3).kind,'gehalten');
assert.equal(defend(0,0,false,true,'tor',-3).kind,'gehalten');
for(const kind of ['falsch','mauer','daneben','knapp'])assert.equal(defend(0,0,true,true,kind).kind,kind);
const click=id=>d.getElementById('du-'+id).click();
function until(cond){for(let i=0;!cond()&&i<500;i++)S.update(.05);assert(cond(),G.mode);}
function start(mode){
 d.querySelector('[data-duel="'+mode+'"]').click();click('go');
 if(mode==='cup')click('start');
 click('play');
}
function aim(){
 click('aim');until(()=>G.mode==='aim');
}
function attempt(correct){
 const answer=correct?G.right:(G.right+1)%4;
 const q=S.mitte(answer,G.time+1.4);
 G.noKeeper=true;
 const inp={tx:q.x-G.wind,ty:q.y,u:1300,c:0,antwort:answer};
 if(S.plan(inp).blocked)inp.c=-G.wallSide*2.35;
 S.shoot(inp);
 until(()=>d.getElementById('du-next'));
}
start('quick');
for(let i=0;i<12;i++){
 aim();assert.equal(G.duel.pair,Math.floor(i/2));assert.equal(G.duel.sudden,i>=10);
 attempt(i===10);
 if(i===10){
  assert.equal(G.shot.kind,'tor');
  const before=d.querySelector('#duel .scoreline').textContent;
  click('replay');until(()=>d.getElementById('du-next'));
  assert.equal(d.querySelector('#duel .scoreline').textContent,before);
 }
 click('next');
}
assert(d.querySelector('.trophy'));click('home');
start('cup');aim();attempt(true);
const key='vt6:kick:v1:cup2';
assert.equal(JSON.parse(w.localStorage.getItem(key)).games[0].turn,1);
click('exit');d.getElementById('resumeCup').click();click('start');click('play');aim();
assert.equal(G.duel.pair,0);assert(d.querySelector('#tv .hit'));
d.getElementById('quit').click();
start('battle');aim();const prev=G.q;
S.shoot({tx:2,ty:2,u:1300,c:0,antwort:G.right});assert.equal(G.mode,'lock');assert(!G.shot);
click('ready');assert.notEqual(d.querySelector('#duel h1').textContent,prev.de);
click('q0');assert(d.querySelector('.corners'));click('exit');
d.getElementById('schnell').click();assert(!G.duel&&!G.noKeeper);
console.log('Free Kick Duel · '+matches+' matches, 30 tournament draws, shootout, keeper, replay, resume and solo OK');
