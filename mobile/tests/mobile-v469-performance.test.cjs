const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { createLatestReadQueue } = require('../src/lib/optional-read-queue.ts');
const tick = () => new Promise(resolve => setImmediate(resolve));
function harness(queue) {
  const started = [], accepted = [];
  const read = (id, signal) => new Promise((resolve, reject) => started.push({ id, signal, resolve, reject }));
  const submit = items => queue.submit(items, read, (id, value) => accepted.push([id, value]));
  return { started, accepted, submit };
}
test('optional reads have two active slots, drain errors, and deliver individual results', async () => {
  const queue = createLatestReadQueue(2);
  const h = harness(queue);
  try {
    h.submit([1,2,3,4]);
    await tick();
    assert.deepEqual(h.started.map(j => j.id), [1,2]);
    h.started[1].resolve(20);
    await tick();
    assert.deepEqual(h.started.map(j => j.id), [1,2,3]);
    assert.deepEqual(h.accepted, [[2,20]]);
    h.started[0].reject(new Error('optional read failed'));
    await tick();
    assert.deepEqual(h.started.map(j => j.id), [1,2,3,4]);
    h.started[2].resolve(30); h.started[3].resolve(40);
    await tick();
    assert.deepEqual(h.accepted, [[2,20],[3,30],[4,40]]);
  } finally { queue.cancel(); }
});
test('refresh aborts old work and rejects late results without exceeding active transport slots', async () => {
  const queue = createLatestReadQueue(2);
  const h = harness(queue);
  try {
    h.submit([1,2,3]); await tick();
    h.submit([4,5]); await tick();
    assert(h.started.every(j => j.signal.aborted));
    assert.deepEqual(h.started.map(j => j.id), [1,2]);
    h.started[0].resolve(10); await tick();
    assert.deepEqual(h.started.map(j => j.id), [1,2,4]);
    h.started[1].reject(new Error('aborted')); await tick();
    assert.deepEqual(h.started.map(j => j.id), [1,2,4,5]);
    h.started[2].resolve(40); h.started[3].resolve(50); await tick();
    assert.deepEqual(h.accepted, [[4,40],[5,50]]);
  } finally { queue.cancel(); }
});
test('deadline aborts the read, holds the transport slot until settlement, and discards late data', async () => {
  const queue = createLatestReadQueue(1, 20);
  const h = harness(queue);
  try {
    h.submit([1,2]); await tick();
    const first = h.started[0];
    await new Promise(resolve => first.signal.aborted ? resolve() : first.signal.addEventListener('abort',resolve,{once:true}));
    assert.equal(h.started.length,1);
    first.resolve(100); await tick();
    assert.equal(h.started[1].id,2);
    h.started[1].resolve(200); await tick();
    assert.deepEqual(h.accepted, [[2,200]]);
  } finally { queue.cancel(); }
});
test('blur or background cancels every queued and active optional read', async () => {
  const queue = createLatestReadQueue(2);
  const h = harness(queue);
  h.submit([1,2,3]); await tick(); queue.cancel();
  assert(h.started.every(j => j.signal.aborted));
  h.started[0].resolve(1); h.started[1].resolve(2); await tick();
  assert.deepEqual(h.started.map(j => j.id),[1,2]);
  assert.deepEqual(h.accepted,[]);
});
const source = file => fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
test('light/image styles preserve references; dark transforms retain input and press-state behavior', () => {
  const file = source('lib/themed-native.tsx');
  const code = file.slice(file.indexOf('const darkSurface'),file.indexOf('export function View'));
  let flattenCalls = 0;
  const themedStyle = new Function('StyleSheet',ts.transpile(code)+'\nreturn themedStyle;')({flatten: value => {flattenCalls++; return value;}});
  const original = Object.freeze({backgroundColor:'#fff',color:'#111',borderColor:'#e8ebef',padding:12});
  const array = [original,{margin:2}];
  const pressed = state => state.pressed ? original : array;
  assert.equal(themedStyle(array,'light'),array);
  assert.equal(themedStyle(pressed,'light'),pressed);
  assert.equal(themedStyle(array,'dark','image'),array);
  assert.equal(flattenCalls,0);
  assert.deepEqual(themedStyle(original,'dark'),{backgroundColor:'#151D26',color:'#EDF2F6',borderColor:'#34414E',padding:12});
  assert.equal(original.backgroundColor,'#fff');
  assert.deepEqual(themedStyle(pressed,'dark')({pressed:true}),themedStyle(original,'dark'));
});
test('mobile screens gate optional work and use bounded virtualized render windows', () => {
  const markets = source('components/MarketplaceScreens.tsx');
  const video = source('components/VideoFeedScreen.tsx');
  const api = source('lib/marketplace.ts');
  assert.match(markets,/createLatestReadQueue/);
  assert.match(markets,/initialNumToRender=\{6\} windowSize=\{5\} maxToRenderPerBatch=\{6\}/);
  assert.match(markets,/initialNumToRender=\{10\}/);
  assert.match(video,/cachePolicy="memory" recyclingKey=\{url\} allowDownscaling/);
  assert.match(video,/initialNumToRender=\{4\} windowSize=\{5\} maxToRenderPerBatch=\{4\}/);
  assert.match(video,/visible=\{commentsOpen&&focused\}/);
  assert.match(api,/abortSignal\(signal\)/);
});
