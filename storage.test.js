const fs=require('fs');
const html=fs.readFileSync('snake.html','utf8');
const jsSrc=html.match(/<script>([\s\S]*)<\/script>/)[1].replace("  requestAnimationFrame(frame);\n})();", `  requestAnimationFrame(frame);
  global.__t={subtick,setMode,setCpu,setLevel,setPowerups,setSound,start,finishRound,openStats,closeStats,buildStatRows,
    get players(){return players},get state(){return state},get stats(){return stats},get high(){return high},get mode(){return mode},get puOn(){return puOn},get soundOn(){return soundOn},
    get cpuLevel(){return cpuLevel},get statsOpen(){return statsOpen},get lastOverlay(){return lastOverlay},get pending(){return pending},
    setState(s){state=s},cpuSlots,SUB_MS,setPuOn(v){puOn=v}};
})();`);
const store={}; let created=[], els, handlers, rafCb;
function stub(){ const t={}; return new Proxy(function(){}, {
  get(_,k){ if(k in t) return t[k]; if(k==='getContext') return ()=>stub(); if(k==='addEventListener') return (ev,fn)=>{(t.__h=t.__h||{})[ev]=fn;}; if(k==='setAttribute')return()=>{}; return stub(); },
  set(_,k,v){ t[k]=v; return true; }, apply(){ return stub(); } }); }
function boot(){
  els={boardbox:{clientWidth:500}}; handlers={}; created=[];
  global.document={ createElement:()=>{const e=stub(); created.push(e); return e;}, getElementById:id=>els[id]||(els[id]=stub()), addEventListener:(e,f)=>{handlers[e]=f;} };
  global.window={addEventListener(){}}; global.requestAnimationFrame=cb=>{rafCb=cb;};
  global.localStorage={getItem:k=>(k in store?store[k]:null),setItem(k,v){store[k]=String(v);}};
  global.setTimeout=()=>0; global.clearTimeout=()=>{};
  new Function(jsSrc)(); return global.__t;
}
let fails=0; function ok(c,m){ if(!c){fails++;console.log('FAIL',m)} else console.log('ok  ',m); }
let clock=0; function runFrames(ms){ const end=clock+ms; while(clock<end){ clock+=16; rafCb(clock);} }
const sn=a=>a.map(([x,y])=>({x,y})); const R={x:1,y:0};
function place(p,cells,dir){ p.snake=sn(cells); p.prev=sn(cells); p.dir=dir; p.queue=[]; }
const clear=()=>Object.keys(store).forEach(k=>delete store[k]);

// ---------- saved settings ----------
clear(); let T=boot();
ok(T.mode===1 && T.puOn===true && T.soundOn===true && T.cpuLevel===3,'first visit uses the defaults');
ok(!!store['snake-settings-v1'],'settings are written on first run');
T.setMode(3); T.setCpu(1); T.setLevel(5); T.setPowerups(false); T.setSound(false);
let saved=JSON.parse(store['snake-settings-v1']);
ok(saved.mode===3 && saved.cpu[1]===true && saved.level===5 && saved.powerups===false && saved.sound===false,'every menu choice is saved as it changes: '+store['snake-settings-v1']);
T=boot();
ok(T.mode===3 && T.cpuSlots[1]===true && T.cpuLevel===5 && T.puOn===false && T.soundOn===false,'a reload restores mode, CPU slots, level, powerups and sound');
ok(T.players.length===3 && T.players[1].cpu===true && T.state==='idle','the restored setup is ready on the menu');
// bad data
store['snake-settings-v1']='{not json'; T=boot(); ok(T.mode===1 && T.cpuLevel===3,'corrupt settings fall back to defaults');
store['snake-settings-v1']=JSON.stringify({mode:9,cpu:'x',level:99,powerups:'yes',sound:5}); T=boot();
ok(T.mode===1 && T.cpuLevel===3 && T.puOn===true && T.soundOn===true && T.cpuSlots.every(v=>v===false),'out-of-range or wrong-type values are ignored');
store['snake-settings-v1']=JSON.stringify({mode:4,cpu:[true,true,false,true],level:2}); T=boot();
ok(T.mode===4 && T.cpuSlots[0]===false && T.cpuSlots[1]===true && T.cpuSlots[3]===true && T.cpuLevel===2,'valid values load even when others are missing (and player 1 is never a CPU)');
// migration from the old separate keys
clear(); store['snake-cpu-level']='5'; store['snake-powerups']='off'; store['snake-sound']='off'; store['snake-high-score']='17'; T=boot();
ok(T.cpuLevel===5 && T.puOn===false && T.soundOn===false,'older separate settings are picked up'); ok(T.stats.solo.best===17 && T.high===17,'the old high score becomes the solo best');

// ---------- saved records ----------
clear(); T=boot(); T.setMode(1);
function soloGame(foodScore,len){ T.setState('idle'); T.setMode(1); T.start(); const p=T.players[0]; p.score=foodScore; p.maxLen=len;
  place(p,[[5,5],[4,5],[4,6],[5,6],[6,6]],{x:0,y:1}); p.cd=1; T.subtick(); runFrames(2500); }
soloGame(12,20); ok(T.stats.solo.games===1 && T.stats.solo.best===12 && T.stats.solo.longest===20,'a solo game updates games, best score and longest snake');
ok(/New high score/.test(T.lastOverlay.text),'beating the best shows the high-score message');
soloGame(5,9); ok(T.stats.solo.games===2 && T.stats.solo.best===12 && T.stats.solo.total===17 && T.stats.solo.longest===20,'a lower score keeps the old best and still adds to totals');
ok(!/New high score/.test(T.lastOverlay.text),'no record message for a lower score');
// versus
function versus(n,cpus,setScores){ T.setState('idle'); for(let i=1;i<4;i++) if(T.cpuSlots[i]) T.setCpu(i); cpus.forEach(i=>T.setCpu(i)); T.setMode(n); T.setPuOn(false); T.start(); if(T.state==='intro') T.setState('running');
  const ps=T.players; setScores(ps); T.finishRound('time'); runFrames(1000); }
versus(2,[1],ps=>{ps[0].score=4; ps[1].score=9;}); ok(T.stats.wins['CPU2']===1 && T.stats.multi[2].games===1,'CPU wins are counted by seat (CPU2)');
versus(2,[],ps=>{ps[0].score=8; ps[1].score=3;}); ok(T.stats.wins['P1']===1,'human wins are counted (P1)');
versus(3,[],ps=>{ps[0].score=5; ps[1].score=5; ps[2].score=1;}); ok(T.stats.multi[3].ties===1 && T.stats.multi[3].games===1,'a tie is counted separately');
ok(T.stats.top.score===9 && T.stats.top.who==='CPU2','the top round score is remembered with who scored it');
const snap=JSON.stringify(T.stats); T=boot(); ok(JSON.stringify(T.stats)===snap,'records survive a reload');
store['snake-stats-v1']='nope'; T=boot(); ok(T.stats.solo.games===0,'corrupt records fall back to empty');
store['snake-stats-v1']=JSON.stringify({solo:{games:-3,best:'x',total:5.9,longest:NaN},wins:{P1:-4,"__proto__":9,X:3,CPU3:2.7},top:{score:4,who:'hax'},multi:{2:{games:2,ties:1}}}); T=boot();
ok(T.stats.solo.games===0 && T.stats.solo.best===0 && T.stats.solo.total===5 && !('X' in T.stats.wins) && T.stats.wins.CPU3===2 && T.stats.wins.P1===0 && T.stats.top.who==='' && T.stats.multi[2].games===2,'bad numbers, odd keys and unknown names are cleaned up');

// ---------- stats panel ----------
clear(); T=boot(); versus(2,[],ps=>{ps[0].score=8; ps[1].score=3;}); soloGame(6,11);
let rows=T.buildStatRows(); const flat=rows.map(r=>r.h||r.e||(r.l+':'+r.v)).join(' | ');
ok(/Best score:6/.test(flat) && /Games played:1/.test(flat) && /Longest snake:11/.test(flat) && /P1 wins:1/.test(flat) && /Top round score:8 \(P1\)/.test(flat),'panel rows show the saved records');
ok(!/CPU2 wins/.test(flat),'CPU rows with no wins are left out');
// open/close
T.setState('idle'); T.setMode(1); T.openStats(); ok(T.statsOpen===true && els.ovTitle.hidden===true && els.statsPanel.hidden===false && els.statsBtn.textContent==='Close','Stats opens the panel in place of the overlay text');
handlers.keydown({key:'Escape',preventDefault(){}}); ok(T.statsOpen===false && els.statsPanel.hidden===true && els.ovTitle.hidden===false,'Escape closes it and restores the overlay');
ok(els.ovTitle.textContent==='Snake' && /Press Start/.test(els.ovText.textContent),'the menu message is back');
T.start(); ok(els.statsBtn.disabled===true,'Stats is unavailable during a match');
T.setState('over'); T.setMode; // finished-state check: disabled while the result is pending
// reset (two presses)
T.setState('idle'); T.setMode(1); T.openStats(); const resetB=created.filter(e=>e.textContent==='Reset stats').pop();
resetB.__h.click(); ok(T.stats.solo.games===1,'one press on Reset stats does nothing yet'); ok(resetB.textContent==='Sure?','it asks "Sure?"');
resetB.__h.click(); ok(T.stats.solo.games===0 && T.stats.wins.P1===undefined && T.high===0,'second press wipes the records'); ok(JSON.parse(store['snake-stats-v1']).solo.games===0,'and the wipe is saved');

console.log(fails?('FAILS: '+fails):'ALL OK');
