const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=__dirname, out=path.join(root,'dist');
fs.rmSync(out,{recursive:true,force:true});
fs.mkdirSync(out,{recursive:true});
for(const item of ['index.html','manifest.webmanifest','fassung.json','sw.js','year8','year5','year7','year6','year9','year10','oberstufe','bili','all','assets','probe']){
 fs.cpSync(path.join(root,item),path.join(out,item),{recursive:true});
}
for(const dir of ['', 'year8','year5','year7','year6','year9','year10','oberstufe','oberstufe/analysis','bili/history','bili/geography','all','all/analysis','year9/discussion','year6/grammar','year6/grammar/simple-past','year6/grammar/irregular-verbs','year6/grammar/comparison','year6/grammar/possessives','year6/grammar/relative-clauses','year6/grammar/adverbs','year6/climb','year6/sled','year6/schule','year6/shop','year6/stadt','year6/games','year9/games','year9/sled','year9/climb','bili/history/games','bili/history/sled','bili/history/climb','year6/kick','year9/kick','bili/history/kick','year5/games','year5/sled','year5/climb','year5/kick','year5/bw','year6/bw','year7/games','year7/sled','year7/climb','year7/kick','year7/bw','year8/games','year8/sled','year8/climb','year8/kick','year8/bw','year9/bw','year10/games','year10/sled','year10/climb','year10/kick','year10/bw','bili/history/bw','bili/geography/games','bili/geography/sled','bili/geography/climb','bili/geography/kick','bili/geography/bw']){
 const html=fs.readFileSync(path.join(out,dir,'index.html'),'utf8');
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
 for(const match of html.replace(/<script[\s\S]*?<\/script>/g,'').matchAll(/(?:href|src)="([^"#]+)"/g)){
  if(/^(https?:|data:)/.test(match[1]))continue;
  if(!fs.existsSync(path.resolve(out,dir,match[1].split(/[?#]/)[0])))throw new Error('Missing local link: '+match[1]);
 }
}
new vm.Script(fs.readFileSync(path.join(out,'assets/learning.js'),'utf8'));
new vm.Script(fs.readFileSync(path.join(out,'sw.js'),'utf8'));
const start=fs.readFileSync(path.join(out,'index.html'),'utf8');
const sites=JSON.parse(start.match(/const SITES = (\[[\s\S]*?\]);/)[1]);
for(const site of sites)if(!fs.existsSync(path.join(out,site.path,'index.html')))throw new Error('Missing year '+site.path);
console.log('Static build: twenty pages, script syntax and local links checked.');

for(const f of ['data.js','app.js'])new vm.Script(fs.readFileSync(path.join(out,'all/analysis',f),'utf8'));
for(const f of ['data.js','app.js'])new vm.Script(fs.readFileSync(path.join(out,'year9/discussion',f),'utf8'));

for(const f of ['data.js','app.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/grammar/simple-past',f),'utf8'));
for(const f of ['data.js','app.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/grammar/comparison',f),'utf8'));
for(const f of ['year6/grammar/uebung.js','year6/grammar/possessives/data.js','year6/grammar/relative-clauses/data.js','year6/grammar/adverbs/data.js'])new vm.Script(fs.readFileSync(path.join(out,f),'utf8'));
for(const f of ['data.js','musik.js','game.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/climb',f),'utf8'));
new vm.Script(fs.readFileSync(path.join(out,'year6/figuren.js'),'utf8'));
for(const f of ['musik.js','game.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/sled',f),'utf8'));
for(const f of ['spieler.js','musik.js','duel.js','game.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/kick',f),'utf8'));
for(const d of ['year6','year9','bili/history'])new vm.Script(fs.readFileSync(path.join(out,d,'games/data.js'),'utf8'));
for(const f of ['karte.js','logik.js','spiel.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/schule',f),'utf8'));
for(const f of ['render.js','vendor/three.module.min.js'])if(!fs.existsSync(path.join(out,'year6/schule',f)))throw new Error('Missing '+f);
for(const f of ['daten.js','bild.js','logik.js','musik.js','spiel.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/shop',f),'utf8'));
if(!/from '\.\.\/schule\/vendor\/three\.module\.min\.js'/.test(fs.readFileSync(path.join(out,'year6/shop/render.js'),'utf8')))throw new Error('Shopping Trip: three.js-Pfad');
for(const f of ['daten.js','bild.js','logik.js','musik.js','spiel.js'])new vm.Script(fs.readFileSync(path.join(out,'year6/stadt',f),'utf8'));
if(!/from '\.\.\/schule\/vendor\/three\.module\.min\.js'/.test(fs.readFileSync(path.join(out,'year6/stadt/render.js'),'utf8')))throw new Error('Town Race: three.js-Pfad');
