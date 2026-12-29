import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ShootingRange} from '../app/games/aimgott/range.mjs';
import {markAwards,newMarks,recordShot} from '../app/games/aimgott/marks.mjs';

const player = id => ({id, name:id, online:true, side:id==='a'?'ct':'t'});

test('one shot per accepted attempt, with separate weapon samples and no awards for stale packets', () => {
  const range=new ShootingRange([player('a'),player('b')],0,()=>0,'custom',{goal:1,enabled:[]});
  const s=range.state, [a,b]=s.players;
  for(let leg=1;leg<=6;leg++){
    range.advance((s.nextStageAt||s.startAt)+650);
    const t=s.target;
    const packet={roundId:s.roundId,leg,targetId:t.id,x:t.x,y:t.y,aimAt:s.now};
    if(leg===3){
      assert.equal(range.shoot('a',{...packet,targetId:null}),'miss');
      assert.equal(range.shoot('a',packet),undefined);
      range.advance(s.now+100);
    }
    assert.equal(range.shoot('a',packet),'hit');
    assert.equal(range.shoot('b',packet,()=>{}),undefined);
    assert.equal(a.marks,undefined);
  }
  range.advance(s.nextStageAt);
  assert.deepEqual(a.marks.weapons,[{shots:2,hits:2},{shots:3,hits:2},{shots:2,hits:2}]);
  assert.equal(a.marks.longest,4);
  assert.equal(a.marks.totalMs,100);
  assert.equal(a.marks.timedHits,6);
  assert.equal(b.shots,0);
  assert.deepEqual(b.marks,newMarks());
  const awards=markAwards(s);
  assert.deepEqual(awards.map(m=>[m.name,m.result]),[
    ['Rundensieger','6'],['Scharfschütze','85,7 %'],['Unaufhaltsam','4'],
    ['Meisterschütze','100 %'],['Blitzreflex','0 ms']
  ]);
  assert.ok(awards.every(m=>m.id==='a'&&m.honor&&m.points===0));
  assert.deepEqual(s.places,[['a'],['b']]);
});

test('a group sabotage counts once, protected opponents and Mystery backfires do not count',()=>{
  const range=new ShootingRange(['a','b','c'].map(player),0,()=>0,'chaos',undefined,true);
  const s=range.state,[a,b,c]=s.players;
  range.advance(4200);
  const hit=kind=>{
    const t=s.extra={id:kind+String(s.now),x:.7,y:.4,depth:11,kind,shownAt:s.now,until:s.now+1000};
    assert.equal(range.shoot('a',{roundId:s.roundId,targetId:t.id,x:t.x,y:t.y}),'hit');
    range.advance(s.now+220);
  };
  hit('smoke');
  assert.equal(b.debuff.kind,'smoke');
  assert.equal(c.debuff.kind,'smoke');
  hit('flash');
  hit('skull');
  hit('mystery');
  assert.equal(a.debuff.sourceId,'a');
  hit('gold');
  const marks=range.marks.get('a');
  assert.equal(marks.sabotages,1);
  assert.equal(marks.skulls,1);
  assert.equal(marks.longest,2);
  assert.equal(marks.hits,4);
  assert.equal(marks.timedHits,0);
  assert.equal(a.score,1);
  assert.equal(a.misses,0);
  assert.deepEqual(marks.weapons[0],{shots:5,hits:4});
  range.advance(1200000);
  const names=markAwards(s).map(m=>m.name);
  assert.deepEqual(names,['Scharfschütze','Unaufhaltsam','Pechvogel','Saboteur']);
});

test('only unique eligible records earn honors, with unrounded comparisons and no zero-shot titles',()=>{
  const players=['a','b','c'].map(id=>({...player(id),marks:newMarks(),shots:0,bestMs:null}));
  const state={players,winners:[],teams:true};
  assert.deepEqual(markAwards(state),[]);
  for(const p of players){
    p.bestMs=315;
    for(let i=0;i<3;i++)recordShot(p.marks,3,{ms:315});
    p.shots=3;
  }
  assert.deepEqual(markAwards(state),[]);
  const [a,b,c]=players;
  c.dnf=true;
  a.shots=3001;b.shots=3002;
  for(const p of [a,b]){
    p.marks.hits=3000;
    p.marks.weapons[2]={shots:p.shots,hits:3000};
  }
  const awards=markAwards(state);
  assert.deepEqual(awards.map(m=>[m.name,m.id]),[['Scharfschütze','a'],['Meisterschütze','a']]);
  b.dnf=true;
  assert.deepEqual(markAwards(state),[]);
});
