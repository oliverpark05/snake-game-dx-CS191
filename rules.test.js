const fs=require('fs');
let html=fs.readFileSync('snake.html','utf8');
let js=html.match(/<script>([\s\S]*)<\/script>/)[1];
js=js.replace("  requestAnimationFrame(frame);\n})();", `  requestAnimationFrame(frame);
  var __lastZoom=1; var __origZoom=setZoom; setZoom=function(z,ox,oy){ __lastZoom=z; __origZoom(z,ox,oy); };
  global.__t={subtick,setMode,start,toMenu,applyPowerup,spawnPowerups,launchFireballs,validFireCell,pickFireCell,landFireball,powerPool,
    get players(){return players},get robots(){return robots},get foods(){return foods},get state(){return state},get fires(){return fires},get fireballs(){return fireballs},
    get pending(){return pending},get finale(){return finale},get pus(){return pus},setPus(v){pus=v},setPuOn(v){puOn=v},setFoods(v){foods=v},
    setState(s){state=s}, cpuSlots, setLevel(v){cpuLevel=v}, SUB_MS, get particles(){return particles}, get tags(){return introTags},
    get help(){return helpEl.textContent}, setMatch(v){matchMs=v}, get matchMs(){return matchMs}, get glowUntil(){return glowUntil}, get overlayCls(){return overlay.className}, get zoom(){return __lastZoom}};
})();`);
function stub(){ const t={}; return new Proxy(function(){}, {
  get(_,k){ if(k in t) return t[k]; if(k==='getContext') return ()=>stub(); if(k==='addEventListener') return (ev,fn)=>{(t.__h=t.__h||{})[ev]=fn;}; if(k==='setAttribute')return()=>{}; return stub(); },
  set(_,k,v){ t[k]=v; return true; }, apply(){ return stub(); } }); }
const els={boardbox:{clientWidth:500}}; const handlers={}; let rafCb=null;
global.document={ createElement:()=>stub(), getElementById:id=>els[id]||(els[id]=stub()), addEventListener:(e,f)=>{handlers[e]=f;} };
global.window={addEventListener(){}};
global.requestAnimationFrame=cb=>{rafCb=cb;};
global.localStorage={getItem:()=>null,setItem(){}};
global.setTimeout=()=>0; global.clearTimeout=()=>{};
new Function(js)();
const T=global.__t; let fails=0; function ok(c,m){ if(!c){fails++;console.log('FAIL',m)} else console.log('ok  ',m); }
const sn=a=>a.map(([x,y])=>({x,y})); const R={x:1,y:0};
function place(p,cells,dir){ p.snake=sn(cells); p.prev=sn(cells); p.dir=dir; p.queue=[]; }
function setup(n,cpus){ T.setState('idle'); T.cpuSlots.fill(false); (cpus||[]).forEach(i=>T.cpuSlots[i]=true); T.setMode(n); T.setPuOn(false); T.start(); if(T.state==='intro') T.setState('running'); }
let clock=0; function runFrames(ms){ const end=clock+ms; while(clock<end){ clock+=16; rafCb(clock);} }
const real=Math.random;

// intro 1.3s
T.setState('idle'); T.setMode(3); T.start(); runFrames(1000); ok(T.state==='intro','intro still showing at 1.0s'); runFrames(500); ok(T.state==='running','intro over by 1.5s (was 2.8s)');

// treat: +3 points, +3 segments over the next 3 steps
setup(2); let [a,b]=T.players; place(a,[[5,5],[4,5],[3,5]],R); place(b,[[20,20],[19,20],[18,20]],R); b.cd=1e9;
T.setFoods([{x:0,y:0,i:0},{x:1,y:0,i:0}]); T.setPuOn(true); T.setPus([{type:'treat',x:6,y:5,ms:9999,i:0,color:'#ffd54f'}]); a.cd=1; T.subtick(); const l0=a.snake.length;
T.setPuOn(false); for(let m=0;m<4;m++){ a.cd=1; T.subtick(); }
ok(a.score===3,'treat = +3 points'); ok(l0===4 && a.snake.length===6+0 || a.snake.length===3+3,'treat adds 3 segments in total (len '+a.snake.length+')');

// wing replaces shoe
setup(3); T.setPuOn(true); ok(T.powerPool().includes('wing') && !T.powerPool().includes('shoe') && T.powerPool().includes('fire'),'item pool has wing and fire, no shoe');
[a,b]=T.players; T.applyPowerup(a,{type:'wing'}); ok(a.boostMs===6000 && a.period===2,'wing gives the 1.5x boost for 6s');
T.setState('idle'); T.setPuOn(true); T.setMode(3); ok(/Wing/.test(T.help) && /Fireballs/.test(T.help) && !/Sneaker/.test(T.help),'help text mentions wing and fireballs');

// fireballs: counts, placement, lifetime
function launchCount(n){ setup(n); const p=T.players[0]; T.launchFireballs(p); return T.fireballs.length; }
ok(launchCount(2)===4 && launchCount(3)===5 && launchCount(4)===6,'players + 2 fireballs (2P=4, 3P=5, 4P=6)');
let badAhead=0,badOcc=0;
for(let t=0;t<200;t++){ setup(4); T.players.forEach((p,i)=>{ /* random positions */ });
  T.launchFireballs(T.players[0]);
  T.fireballs.forEach(f=>{ T.players.forEach(p=>{ const h=p.snake[0]; for(let k=1;k<=3;k++){ const GRID=33; if(((h.x+p.dir.x*k)%GRID+GRID)%GRID===f.tx && ((h.y+p.dir.y*k)%GRID+GRID)%GRID===f.ty) badAhead++; } p.snake.forEach(c=>{ if(c.x===f.tx&&c.y===f.ty) badOcc++; }); }); });
}
ok(badAhead===0 && badOcc===0,'fire never targets the 3 squares in front of a snake or a snake body');
// let them land
setup(3); T.launchFireballs(T.players[0]); for(let i=0;i<Math.round(2500/T.SUB_MS);i++){ T.subtick(); if(T.state!=='running') break; }
ok(T.fires.length===5 && T.fireballs.length===0,'all 5 fireballs landed and became fires');
ok(T.fires.every(f=>f.total>=8000 && f.total<=11000),'fire durations are within 8-11s');
ok(new Set(T.fires.map(f=>Math.round(f.total))).size>1,'fire durations differ from fire to fire');
for(let i=0;i<Math.round(12000/T.SUB_MS);i++){ T.subtick(); if(T.state!=='running') break; }
ok(T.fires.length===0,'fires burn out after at most 11s');
// a fireball whose square gets a snake in front re-targets
setup(2); [a,b]=T.players; place(a,[[5,5],[4,5],[3,5]],R); place(b,[[20,20],[19,20],[18,20]],R);
T.fireballs.push({tx:7,ty:5,owner:1,delay:0,t:10000}); T.subtick();
ok(T.fires.length===1 && !(T.fires[0].x===7&&T.fires[0].y===5) && !(T.fires[0].x===8&&T.fires[0].y===5),'fire that would land right in front of a snake lands elsewhere');

// fire kills non-owner, credits owner; owner immune
setup(3); [a,b]=T.players; let c=T.players[2]; place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[20,20],[19,20],[18,20]],R); b.cd=1e9; place(c,[[3,28],[2,28],[1,28]],R); c.cd=1e9;
T.fires.push({x:6,y:5,owner:1,ms:9000,total:9000}); const b0=b.score; T.subtick();
ok(!a.alive,'snake running into someone else\'s fire dies'); ok(b.score===b0+10,'fire\'s owner is credited 10 points');
setup(3); [a,b,c]=T.players; place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[20,20],[19,20],[18,20]],R); b.cd=1e9; place(c,[[3,28],[2,28],[1,28]],R); c.cd=1e9;
T.fires.push({x:6,y:5,owner:0,ms:9000,total:9000}); T.subtick(); ok(a.alive,'owner can run through its own fire');

// kill credit: only the snake bumped into
setup(3); [a,b,c]=T.players; place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[6,2],[6,3],[6,4],[6,5],[6,6]],{x:0,y:-1}); b.cd=1e9; place(c,[[20,20],[19,20],[18,20]],R); c.cd=1e9;
T.subtick(); ok(!a.alive && b.score===10 && c.score===0 && T.state==='running','only the snake that was bumped into gets +10 (b '+b.score+', c '+c.score+')');
// self collision: no credit
setup(3); [a,b,c]=T.players; place(a,[[5,5],[5,6],[4,6],[4,5],[4,4],[5,4]],{x:-1,y:0}); a.cd=1; a.dir={x:0,y:1}; place(b,[[20,20],[19,20],[18,20]],R); b.cd=1e9; place(c,[[3,28],[2,28],[1,28]],R); c.cd=1e9;
a.snake=sn([[5,5],[4,5],[4,6],[5,6],[6,6]]); a.prev=sn([[5,5],[4,5],[4,6],[5,6],[6,6]]); a.dir={x:0,y:1}; T.subtick(); ok(!a.alive && b.score===0 && c.score===0,'self-collision awards nobody');

// last standing wins regardless of score
setup(3); [a,b,c]=T.players; a.score=40; b.score=30; c.score=0;
place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[6,2],[6,3],[6,4],[6,5],[6,6]],{x:0,y:-1}); b.cd=1e9; place(c,[[20,20],[19,20],[18,20]],R); c.cd=1e9;
T.subtick(); ok(T.state==='running','3P keeps going after the first death');
place(b,[[7,2],[7,3],[7,4],[7,5],[7,6]],{x:0,y:-1}); b.snake=sn([[10,10],[9,10],[8,10]]); b.dir=R; place(c,[[11,10],[11,11],[11,12]],{x:0,y:-1}); b.cd=1; c.cd=1e9;
T.subtick(); ok(T.state==='over' && /Player 3 wins/.test(T.pending.title),'last snake standing wins even with fewer points ('+(T.pending&&T.pending.title)+')');
ok(T.finale && T.finale.ox>0,'final kill starts the slow-motion zoom');

// timer
setup(3); [a,b,c]=T.players; a.score=5; b.score=9; c.score=2; T.setMatch(40); for(let i=0;i<5 && T.state==='running';i++) T.subtick();
ok(T.state==='over' && /Player 2 wins/.test(T.pending.title) && /Time's up/.test(T.pending.text),'timer: most points wins ('+T.pending.title+')');
ok(T.pending.glow!==null,'winner gets a glow color');
setup(2); T.setMatch(40); [a,b]=T.players; a.score=4;b.score=4; for(let i=0;i<5 && T.state==='running';i++) T.subtick(); ok(/tie/.test(T.pending.title),'time-up tie on equal points');
setup(1); ok(T.matchMs===300000,'match timer is 5:00'); for(let i=0;i<50;i++) T.subtick(); ok(T.matchMs===300000,'single player has no timer');

// finale visuals run: zoom then overlay
setup(2); [a,b]=T.players; place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[6,2],[6,3],[6,4],[6,5],[6,6]],{x:0,y:-1}); b.cd=1e9; T.subtick();
ok(T.state==='over','2P round ended on the first death');
runFrames(900); const z1=T.zoom; ok(z1>2,'zoom is well in during the finale ('+z1.toFixed(2)+'x)'); runFrames(1200);
ok(/win/.test(T.overlayCls),'winner screen uses the radiant style'); ok(T.glowUntil>0,'sparkles scheduled around the winner');
runFrames(1200); ok(T.finale===null && T.zoom===1,'zoom resets afterwards');

// CPU: dumber but not suicidal
console.log('CPU vs stationary human (14 trials each): survival to 1500 steps / avg score');
const res={};
for(let lvl=1;lvl<=5;lvl++){ let died=0,sc=0,n=14;
  for(let t=0;t<n;t++){ setup(2,[1]); T.setLevel(lvl); const [x,y]=T.players; x.cd=1e9; let i=0; for(;i<1500 && y.alive;i++){ T.subtick(); if(T.state!=='running') break; } if(!y.alive) died++; sc+=y.score; }
  res[lvl]=[died/n,sc/n]; console.log(' level',lvl,'died',(died/n*100).toFixed(0)+'%','score',(sc/n).toFixed(1)); }
ok(res[3][0]<=0.35 && res[4][0]<=0.25 && res[5][0]<=0.2,'upper-level CPUs rarely die on their own');
ok(res[5][1]>res[3][1] && res[3][1]>res[1][1],'CPU score still rises with level');

// smoke
const keys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','i','j','k','l','t','f','g','h']; const seen=new Set(); let sawFire=0;
for(let round=0;round<80;round++){
  const n=1+round%4; T.setState('idle'); T.cpuSlots.fill(false); for(let i=1;i<n;i++) if(Math.random()<0.5) T.cpuSlots[i]=true;
  T.setLevel(1+Math.floor(Math.random()*5)); T.setMode(n); T.setPuOn(true); T.start(); if(T.state==='intro') T.setState('running');
  for(let i=0;i<6000 && T.state==='running';i++){ if(Math.random()<0.2) handlers.keydown({key:keys[Math.floor(Math.random()*16)],preventDefault(){}}); T.subtick(); if(T.fires.length) sawFire++; }
  if(T.pending) seen.add(T.pending.title);
  runFrames(500);
}
ok(sawFire>0,'fires showed up in random play'); console.log('results seen:',[...seen].join(' | '));
console.log(fails?('FAILS: '+fails):'ALL OK');
