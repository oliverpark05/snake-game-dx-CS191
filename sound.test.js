const fs=require('fs');
let html=fs.readFileSync('snake.html','utf8');
let js=html.match(/<script>([\s\S]*)<\/script>/)[1];
js=js.replace("  requestAnimationFrame(frame);\n})();", `  requestAnimationFrame(frame);
  global.__t={subtick,setMode,start,applyPowerup,landFireball,launchFireballs,finishRound,
    get players(){return players},get foods(){return foods},get state(){return state},get pending(){return pending},get fires(){return fires},get fireballs(){return fireballs},
    setPus(v){pus=v},setPuOn(v){puOn=v},setFoods(v){foods=v},setState(s){state=s},cpuSlots,SUB_MS,setMatch(v){matchMs=v},Sound,setSound,get soundOn(){return soundOn}};
})();`);
// ---- mock Web Audio that behaves like a browser (throws on bad ramp values)
let nodes={osc:0,gain:0,src:0,filt:0}, curTime=1, ctxCount=0, masterRef=null;
function param(v){ return { value:v, setValueAtTime(x,t){ if(!isFinite(x)||!isFinite(t)) throw new Error('bad setValueAtTime '+x); }, exponentialRampToValueAtTime(x,t){ if(!(x>0)||!isFinite(t)) throw new RangeError('exponential ramp needs >0, got '+x); } }; }
class FakeAC{ constructor(){ ctxCount++; this.state='suspended'; this.sampleRate=8000; this.destination={}; }
  get currentTime(){ return curTime; }
  resume(){ this.state='running'; }
  createGain(){ nodes.gain++; const g={gain:param(0),connect(){}}; if(!masterRef) masterRef=g; return g; }
  createOscillator(){ nodes.osc++; return {type:'',frequency:param(0),connect(){},start(){},stop(){}}; }
  createBuffer(c,l){ return {getChannelData(){ return new Float32Array(l); }}; }
  createBufferSource(){ nodes.src++; return {connect(){},start(){},stop(){}}; }
  createBiquadFilter(){ nodes.filt++; return {type:'',frequency:param(0),connect(){}}; } }
function stub(){ const t={}; return new Proxy(function(){}, {
  get(_,k){ if(k in t) return t[k]; if(k==='getContext') return ()=>stub(); if(k==='addEventListener') return (ev,fn)=>{(t.__h=t.__h||{})[ev]=fn;}; if(k==='setAttribute')return()=>{}; return stub(); },
  set(_,k,v){ t[k]=v; return true; }, apply(){ return stub(); } }); }
const els={boardbox:{clientWidth:500}}; const handlers={}; let rafCb=null;
global.document={ createElement:()=>stub(), getElementById:id=>els[id]||(els[id]=stub()), addEventListener:(e,f)=>{handlers[e]=f;} };
global.window={addEventListener(){}, AudioContext:FakeAC};
global.requestAnimationFrame=cb=>{rafCb=cb;};
const store={}; global.localStorage={getItem:k=>(k in store?store[k]:null),setItem(k,v){store[k]=v;}};
global.setTimeout=()=>0; global.clearTimeout=()=>{};
new Function(js)();
const T=global.__t, S=T.Sound; let fails=0; function ok(c,m){ if(!c){fails++;console.log('FAIL',m)} else console.log('ok  ',m); }
let clock=0; function runFrames(ms){ const end=clock+ms; while(clock<end){ clock+=16; rafCb(clock);} }
const sn=a=>a.map(([x,y])=>({x,y})); const R={x:1,y:0};
function place(p,cells,dir){ p.snake=sn(cells); p.prev=sn(cells); p.dir=dir; p.queue=[]; }
function setup(n){ T.setState('idle'); T.cpuSlots.fill(false); T.setMode(n); T.setPuOn(false); T.start(); if(T.state==='intro') T.setState('running'); }

// 1. nothing plays before the first click
const before=nodes.osc; S.eat(0); ok(nodes.osc===before && ctxCount===0,'no audio context is created before a user gesture');
S.unlock(); ok(ctxCount===1,'unlock() creates the audio context once'); S.unlock(); ok(ctxCount===1,'calling unlock() again reuses it');

// 2. every sound runs without errors in a browser-like audio engine
const names=Object.keys(S).filter(k=>!['unlock','setEnabled'].includes(k));
let threw=null; try{ names.forEach(n=>{ curTime+=1; S[n](n==='whistle'?0.65:(n==='tick'?3:(n==='eat'?2:(n==='pause'?true:undefined)))); }); }catch(e){ threw=e; }
ok(!threw,'all '+names.length+' sounds play without errors'+(threw?(' ('+threw.message+')'):''));
ok(nodes.osc>40 && nodes.src>=5,'oscillators and noise buffers were created ('+nodes.osc+' osc, '+nodes.src+' noise)');

// 3. throttling and mute
curTime+=1; let n0=nodes.osc; S.eat(0); S.eat(0); ok(nodes.osc-n0===1,'the same sound is not stacked within 45ms');
curTime+=0.06; n0=nodes.osc; S.eat(0); ok(nodes.osc-n0===1,'it can play again afterwards');
S.setEnabled(false); n0=nodes.osc; curTime+=1; S.die(); S.win(); ok(nodes.osc===n0 && masterRef.gain.value===0,'muting silences everything and zeroes the master volume');
S.setEnabled(true); curTime+=1; n0=nodes.osc; S.eat(1); ok(nodes.osc>n0 && Math.abs(masterRef.gain.value-0.22)<1e-9,'unmuting restores sound');

// 4. wiring: record which sounds the game triggers
const log=[]; names.forEach(n=>{ const orig=S[n]; S[n]=function(){ log.push(n); return orig.apply(S,arguments); }; });
const take=()=>{ const l=log.slice(); log.length=0; return l; };
setup(1); ok(take().includes('go'),'starting single player plays the go sound');
T.setState('idle'); T.setMode(3); take(); T.start(); ok(take().includes('ready'),'multiplayer start plays the ready sound'); runFrames(1500); ok(take().includes('go'),'the go sound plays when the intro ends');
// eating
setup(2); let [a,b]=T.players; place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[20,20],[19,20],[18,20]],R); b.cd=1e9; T.setFoods([{x:6,y:5,i:0},{x:0,y:0,i:0}]); take(); T.subtick();
ok(take().includes('eat'),'eating plays a sound');
// kill + credit
setup(3); [a,b]=T.players; let c=T.players[2]; place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[6,2],[6,3],[6,4],[6,5],[6,6]],{x:0,y:-1}); b.cd=1e9; place(c,[[20,20],[19,20],[18,20]],R); c.cd=1e9; take(); T.subtick();
let l=take(); ok(l.includes('die') && l.includes('points'),'a kill plays the death sound and the points ding');
// powerups
const pu={snow:'snow',wing:'wing',robot:'robot',fire:'fireCall',portal:'portal',treat:'treat'};
Object.keys(pu).forEach(type=>{ setup(3); const p=T.players[0]; take(); T.applyPowerup(p,{type}); const got=take(); ok(got.includes(pu[type]),type+' pickup plays '+pu[type]); });
// fireballs: a whistle per fireball and a thud per landing
setup(3); take(); T.launchFireballs(T.players[0]); const nBalls=T.fireballs.length; for(let i=0;i<Math.round(2500/T.SUB_MS);i++) T.subtick(); l=take();
ok(l.filter(x=>x==='whistle').length===nBalls && l.filter(x=>x==='thud').length===T.fires.length,'each fireball whistles as it falls and thuds as it lands ('+nBalls+' / '+T.fires.length+')');
// ticks in the last 10 seconds, once per second
setup(3); T.setMatch(11000); take(); for(let i=0;i<Math.round(12000/T.SUB_MS) && T.state==='running';i++) T.subtick(); l=take();
ok(l.filter(x=>x==='tick').length===10,'the clock ticks once a second for the last 10 seconds ('+l.filter(x=>x==='tick').length+')'); ok(l.includes('buzzer'),'a buzzer sounds when time runs out');
// final kill: finale sweep, then result fanfare
setup(2); [a,b]=T.players; place(a,[[5,5],[4,5],[3,5]],R); a.cd=1; place(b,[[6,2],[6,3],[6,4],[6,5],[6,6]],{x:0,y:-1}); b.cd=1e9; take(); T.subtick(); ok(take().includes('finale'),'the final kill plays the slow-motion sweep');
runFrames(2000); ok(take().includes('win'),'the winner screen plays the fanfare');
setup(1); [a]=T.players; place(a,[[5,5],[4,5],[3,5],[2,5]],R); a.snake=sn([[5,5],[4,5],[4,6],[5,6],[6,6]]); a.prev=sn([[5,5],[4,5],[4,6],[5,6],[6,6]]); a.dir={x:0,y:1}; a.cd=1; take(); T.subtick(); runFrames(2000); l=take(); ok(l.includes('finale') && (l.includes('lose')||l.includes('win')),'single-player game over plays the finale and a result jingle');
// pause
setup(1); take(); handlers.keydown({key:' ',preventDefault(){}}); handlers.keydown({key:' ',preventDefault(){}}); l=take(); ok(l.filter(x=>x==='pause').length===2,'pausing and resuming each play a sound');
// buttons: click blip + unlock, mute button + saved setting
els.startBtn.__h.click(); ok(take().includes('click'),'clicking a button plays the click blip (and calls unlock first)');
const soundBtnEl=els.soundBtn; take(); soundBtnEl.__h.click(); ok(T.soundOn===false && JSON.parse(store['snake-settings-v1']).sound===false && soundBtnEl.textContent==='Sound: Off','sound button mutes and saves the choice');
soundBtnEl.__h.click(); ok(T.soundOn===true && JSON.parse(store['snake-settings-v1']).sound===true && soundBtnEl.textContent==='Sound: On','pressing it again unmutes');

// 5. regression: a few random games still run with sound on
const keys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','i','j','k','l','t','f','g','h'];
for(let round=0;round<40;round++){ const n=1+round%4; T.setState('idle'); T.cpuSlots.fill(false); for(let i=1;i<n;i++) if(Math.random()<0.5) T.cpuSlots[i]=true; T.setMode(n); T.setPuOn(true); T.start(); if(T.state==='intro') T.setState('running'); for(let i=0;i<5000&&T.state==='running';i++){ curTime+=0.04; if(Math.random()<0.2) handlers.keydown({key:keys[Math.floor(Math.random()*16)],preventDefault(){}}); T.subtick(); } runFrames(300); }
ok(true,'40 random games ran with sound enabled');
console.log(fails?('FAILS: '+fails):'ALL OK');
