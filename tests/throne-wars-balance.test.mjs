import test from 'node:test';
import assert from 'node:assert/strict';
import balance from '../docs/throne-wars/balance.js';

const {capacity, deployment, armyValue, party, frontage, relief, Landwehr, shipment} = balance;
const base = {army: 100, income: 100, castle: 100};
const behind = {army: 50, income: 60, castle: 100};

test('Schloss und Häuser beachten das Hostlimit', () => {
  assert.deepEqual([1,2,3,4,5].map(level => capacity(level)), [24,40,64,96,120]);
  assert.equal(capacity(5,2),144);
  assert.equal(capacity(5,2,80),80);
});

test('Überdehnung bindet Einheiten ohne Landwehrbonus', () => {
  const camp = {standing:100, posts:[8,8,8,8,8], support:10, marching:20, cap:120, queued:10};
  assert.deepEqual(deployment(camp), {held:40,home:30,vacant:10,available:50});
  assert.equal(deployment({...camp, posts:[]}).home,70);
  assert.throws(() => deployment({...camp, standing:60}), RangeError);
  const roster = {spears:camp.standing+camp.queued};
  const team = {army:armyValue(roster), income:100, castle:450};
  assert.equal(team.army,1100);
  assert.equal(relief({...team, home:30, gold:0}, [{...team, home:70, gold:300}]).discount,0);
});

test('Karren werden genau einmal verwertet', () => {
  assert.deepEqual(shipment(8,false,false), {delivered:8,loot:0});
  assert.deepEqual(shipment(8,true,false), {delivered:0,loot:0});
  assert.deepEqual(shipment(8,true,true), {delivered:0,loot:4});
});

test('Frontbreite sinkt anteilig, die Gesamtwirkung wächst weiter', () => {
  assert.equal(frontage(0).factor,1);
  assert.equal(frontage(16).effective,13);
  assert.equal(frontage(100).effective,55);
  for (let n=1;n<=12*144;n++) {
    const current=frontage(n);
    assert.ok(current.effective > frontage(n-1).effective);
    assert.ok(current.factor <= frontage(n-1).factor);
    assert.ok(Math.abs(current.factor*n-current.effective)<1e-8);
  }
});

test('Vergleich im Duell, Mindestzeit, Schwelle und Deckel', () => {
  assert.deepEqual(relief(behind,[base]), {strength:0.6,discount:0.15});
  assert.equal(relief(behind,[base],'normal',119).discount,0);
  assert.equal(relief({...base, income:60},[base]).discount,0);
  assert.equal(relief(base,[behind]).discount,0);
  assert.equal(relief(base,[]).discount,0);
  assert.equal(relief(base,[{...base,army:0}]).discount,0);
  const low = {army:1,income:1,castle:1};
  assert.deepEqual(['off','light','normal','strong'].map(m=>relief(low,[base],m).discount),[0,0.125,0.25,0.30]);
});

test('Median begrenzt Ausreißer, Teams teilen den Vergleich', () => {
  assert.equal(relief(behind,[base,base,{...base,army:9999}]).discount,0.15);
  assert.equal(relief(behind,[{...base,army:80},{...base,army:120}]).discount,0.15);
  assert.deepEqual(party([base,null]), {army:50,income:50,castle:50});
  assert.equal(relief(party([base,null]),[party([base,base])]).discount,0.20);
});

test('Nur echte Verluste desselben Typs geben einen einmaligen Rabatt', () => {
  const army = new Landwehr();
  army.casualty('ram',125);
  army.casualty('archers',125,'dismissed');
  army.casualty('spears',125);
  for (const type of ['ram','archers']) assert.equal(army.reserve(type,type,130,24,.15).rate,0);
  const order=army.reserve('a','spears',130,24,.15);
  assert.deepEqual(order,{rate:.15,cost:[3.4,1.7,0,3.4],seconds:3.4});
  assert.throws(()=>army.reserve('a','spears',130,24,.15));
  army.start('a');
  assert.throws(()=>army.cancel('a',131));
  assert.equal(army.reserve('b','spears',131,24,.15).rate,0);
});

test('Storno erstattet den bezahlten Preis und verlängert keine Frist', () => {
  const army=new Landwehr();
  army.casualty('spears',120);
  const order=army.reserve(1,'spears',130,24,.25);
  assert.deepEqual(army.cancel(1,140),order.cost);
  assert.equal(army.reserve(2,'spears',209,24,.25).rate,.25);
  army.cancel(2,210);
  assert.equal(army.reserve(3,'spears',210,24,.25).rate,0);
});

test('Gleitende Quote skaliert mit der Bevölkerung und verfällt nach 60 Sekunden', () => {
  for(const [cap,n] of [[24,3],[64,7],[120,12],[144,15]]) {
    const army=new Landwehr();
    for(let i=0;i<n+1;i++) army.casualty('militia',120);
    for(let i=0;i<n;i++) assert.equal(army.reserve(i,'militia',120,cap,.25).rate,.25);
    assert.equal(army.reserve(n,'militia',179,cap,.25).rate,0);
    assert.equal(army.reserve(n+1,'militia',180,cap,.25).rate,.25);
  }
});
