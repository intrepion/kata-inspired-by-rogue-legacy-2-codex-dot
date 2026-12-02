import A from 'node:assert/strict';import {test,after} from 'node:test';import {createRequire} from 'node:module';import fs from 'node:fs';
const req=createRequire(import.meta.url),C=req('istanbul-lib-coverage');
let instance=0;const scopes=[];
async function boot(hollow,choices=()=>.1){
 const events=new Map(),draw=[],rows=new Map();
 const ctx={};for(const n of ['fillRect','clearRect','strokeRect','beginPath','arc','fill','fillText'])ctx[n]=(...a)=>draw.push([n,ctx.fillStyle,...a]);
 ctx.createLinearGradient=()=>({addColorStop(){}});
 const el=()=>({children:[],append(x){this.children.push(x)},hidden:false});
 const overlay=el(),status=el(),reset=el();let raf,time=100,answer=false;
 Object.defineProperty(overlay,'innerHTML',{set(v){this.html=v;rows.clear()},get(){return this.html}});overlay.querySelector=s=>{if(!rows.has(s))rows.set(s,el());return rows.get(s)};
 Object.assign(globalThis,{localStorage:{hollow},document:{querySelector:s=>({'#overlay':overlay,'#status':status,'#reset':reset,'#game':{getContext:()=>ctx}}[s]),createElement:el},
   addEventListener:(n,f)=>events.set(n,f),requestAnimationFrame(f){raf=f;},confirm:()=>answer});
 const old=Math.random;Math.random=choices;let loaded;try{loaded=await import('./baseline/game/main.js?scene='+(++instance));}finally{Math.random=old;}
 function press(code,kind='keydown'){let prevented=false;events.get(kind)({code,preventDefault(){prevented=true}});return prevented;}
 function frames(n=1){for(let i=0;i<n;i++){draw.length=0;raf(time+=1000/60);}}
 const click=(selector,i)=>{const random=Math.random;Math.random=choices;try{rows.get(selector).children[i].onclick();}finally{Math.random=random;}};
 return {overlay,status,reset,press,frames,click,blur:()=>events.get('blur')(),confirm(v){answer=v},save:()=>JSON.parse(localStorage.hollow),saveOrNull:()=>{try{return JSON.parse(localStorage.hollow)}catch{return null}},fixture:loaded.fixture,
  row:s=>rows.get(s),draw,body:()=>draw.find(([n,,x,y,w,h])=>n==='fillRect'&&w===30&&h===48).slice(2,4),
  words:()=>draw.filter(d=>d[0]==='fillText').map(d=>d[2])};
}
test('saved manor buys vigor, retains same heirs, and asks before erasing',async()=>{
 const a=await boot(JSON.stringify({gold:85,generation:3,heirlooms:['wings']}));
 A.match(a.status.textContent,/GENERATION 3/);A.match(a.overlay.html,/Wings inherited/);
 const names=a.row('#heirs').children.map(x=>x.innerHTML);
 a.click('#upgrades',0);A.equal(a.save().gold,35);A.equal(a.save().vigor,1);A.deepEqual(a.row('#heirs').children.map(x=>x.innerHTML),names);
 a.click('#upgrades',1);A.equal(a.save().gold,35);A.equal(a.save().might,0);
 a.reset.onclick();A.equal(a.save().vigor,1);a.confirm(true);a.reset.onclick();A.equal(a.save().vigor,0);A.equal(a.save().gold,0);
});
test('real heir selection, move and blur, jump/dash, shield and spell draw',async()=>{
 const a=await boot('{broken');A.match(a.overlay.html,/Choose an heir/);a.click('#heirs',0);A.equal(a.overlay.hidden,true);
 a.frames(15);const [x,y]=a.body();A.ok(a.words().some(t=>/Knight/.test(t)));
 A.equal(a.press('ArrowRight'),true);a.frames(10);A.ok(a.body()[0]>x);a.blur();a.frames(3);const stopped=a.body()[0];a.frames(5);A.equal(a.body()[0],stopped);
 a.press('Space');a.press('Space','keyup');a.frames(5);A.ok(a.body()[1]<y);
 a.press('KeyK');a.press('KeyK','keyup');a.press('ArrowRight');a.frames(5);A.ok(a.body()[0]-stopped>25);a.press('ArrowRight','keyup');
 a.press('KeyF');a.frames();A.ok(a.draw.some(d=>d[0]==='strokeRect'&&d.at(-1)===60));
 a.press('KeyL');a.frames();A.ok(a.draw.some(d=>d[0]==='fillRect'&&d[1]==='#8bdbef'));
 a.press('KeyE');a.frames();A.ok(a.words().some(t=>/APPROACH A DOOR/.test(t)));
});
test('Ranger crosses a real door, shoots, and raises the healing canopy',async()=>{
 let draws=0;const a=await boot('{}',()=>draws===9?(draws++,.5):[.1,.4,.1][draws++%3]);a.click('#heirs',0);a.frames(6);A.ok(a.words().some(t=>/Ranger/.test(t)));
 a.press('KeyD');a.frames(210);a.press('KeyD','keyup');A.ok(a.body()[0]>840);
 a.press('KeyE');a.press('KeyE','keyup');a.frames(2);A.ok(a.body()[0]<100);A.ok(a.words().includes('CASTLE CHAMBER'));A.ok(a.draw.some(d=>d[0]==='fillRect'&&d[1]==='#cb8d69'));
 a.press('KeyJ');a.frames();a.press('KeyJ','keyup');A.ok(a.draw.some(d=>d[0]==='fillRect'&&d[1]==='#f5e4b3'));
 a.press('KeyF');a.frames();A.ok(a.draw.some(d=>d[0]==='fillRect'&&d[1]==='#82bf9c'));
 a.press('KeyA');a.frames(5);a.press('KeyA','keyup');a.press('KeyE');a.frames();A.ok(a.body()[0]>840);
});
test('shrine requires enemies cleared; claimed wings enable a second jump and survive defeat',async()=>{
 const a=await boot('{}');a.click('#heirs',0);
 const room=a.fixture('heirloom',{x:735,y:390,hp:70});
 a.press('KeyE');a.press('KeyE','keyup');a.frames();A.ok(a.words().includes('DEFEAT THE TRIAL ENEMIES FIRST'));A.equal(a.saveOrNull()?.heirlooms?.includes('wings')??false,false);
 room.enemies.forEach(e=>e.hp=0);a.press('KeyE');a.press('KeyE','keyup');a.frames();A.equal(a.save().heirlooms.includes('wings'),true);
 a.press('Space');a.press('Space','keyup');a.frames(2);a.press('Space');a.press('Space','keyup');A.equal(a.fixture.player().jumps,2);
 a.fixture('combat',{x:330,y:410,hp:1,vy:0,inv:0,dash:0,gold:24});a.frames();
 A.match(a.overlay.html,/fell, leaving 24 gold/);A.equal(a.save().gold,24);A.equal(a.save().generation,2);A.equal(a.save().heirlooms.includes('wings'),true);
});
test('relic offer can be declined; accepted relic costs resolve and is not inherited',async()=>{
 const a=await boot('{}');a.click('#heirs',0);const r=a.fixture('relic',{x:700,y:390});
 const open=()=>{a.press('KeyE');a.press('KeyE','keyup');A.equal(a.overlay.hidden,false)};open();A.equal(a.row('#relics').children.length,3);
 a.row('#leave').onclick();A.equal(a.overlay.hidden,true);A.equal(r.claimed,false);open();a.click('#relics',0);a.frames();
 A.ok(a.fixture.player().resolve<100);A.equal(r.claimed,true);A.ok(a.words().some(t=>/1 RELICS/.test(t)));a.fixture('entrance',{x:70,y:390,gold:24});a.press('KeyE');
 A.match(a.overlay.html,/returned with 24 gold/);A.equal(a.save().relics,undefined);
});
test('treasure pays once, restores health, and banks gold at the manor',async()=>{
 const a=await boot('{}');a.click('#heirs',0);const chest=a.fixture('treasure',{x:700,y:390,hp:30});
 a.press('KeyE');a.press('KeyE','keyup');A.equal(chest.claimed,true);const {gold,hp}=a.fixture.player();A.ok(gold>=90);A.equal(hp,50);
 a.press('KeyE');a.press('KeyE','keyup');A.equal(a.fixture.player().gold,gold);
 a.fixture('entrance',{x:50,y:390});a.press('KeyE');A.equal(a.save().gold,gold);A.equal(a.save().generation,2);
});
test('boss door blocks heirs without wings and admits a prepared winged Barbarian; Warden victory persists',async()=>{
 const random=()=>{let n=0;return ()=>n===9?(n++,.5):[.1,.8,.1][n++%3]};
 const locked=await boot('{}',random());locked.click('#heirs',0);locked.fixture(5,{x:465,y:390});
 locked.press('KeyE');locked.frames();A.ok(locked.words().some(t=>t.includes('SEAL REQUIRES THE WINGS')));
 const a=await boot('{"heirlooms":["wings"]}',random());a.click('#heirs',0);a.fixture(5,{x:465,y:390});
 a.press('KeyE');a.press('KeyE','keyup');a.frames();A.ok(a.words().includes('THE HOLLOW WARDEN'));
 const room=a.fixture('boss',{x:595,y:400,hp:100});const warden=room.enemies[0];warden.fire=0;a.frames(8);
 A.ok(a.draw.some(d=>d[0]==='fillRect'&&d[1]==='#e78b9a'));
 a.press('KeyF');a.press('KeyF','keyup');a.frames();A.ok(a.words().includes('WAR CRY'));A.ok(warden.hp<280);A.equal(a.save().bossDefeated,undefined);
 warden.hp=15;warden.inv=0;
 a.press('KeyJ');a.fixture.player().x=656;a.frames();a.press('KeyJ','keyup');
 A.equal(a.save().bossDefeated,true);A.equal(a.save().bosses,1);A.ok(a.fixture.player().gold>=180);
});
after(()=>{
 const coverage=globalThis.__coverage__,check=(scope)=>{const n=scope.slice(0,-3);for(const k of ['statementMap','branchMap','fnMap'])A.deepEqual(JSON.parse(JSON.stringify(coverage[scope][k])),req('./baseline/'+n+'.json')[k]);};
 Object.keys(coverage).forEach(check);
 const m=C.createCoverageMap(req('./baseline/model-raw.json'));m.merge(JSON.parse(JSON.stringify(coverage)));
 const rep={scope:m.files(),total:m.getCoverageSummary().toJSON(),files:Object.fromEntries(m.files().map(n=>[n,m.fileCoverageFor(n).toSummary().toJSON()]))};
 fs.writeFileSync('baseline/ui-report.json',JSON.stringify(rep,null,2)+'\n');console.log(rep.total.lines,rep.total.statements,rep.total.branches);
});
