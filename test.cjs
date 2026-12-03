const test = require('node:test');
const assert = require('node:assert/strict');
const {prepare, decode, projectBox} = require('./core');
const options = {side: 100, labels: ['cup','book'], confidence: .5, iouThreshold: .45};
test('normalizes RGB and makes contiguous color planes', () => {
  const data = prepare(Uint8Array.of(255,0,0, 0,255,0, 0,0,255, 255,255,255), 2);
  assert.deepEqual([...data], [1,0,0,1,0,1,0,1,0,0,1,1]);
  assert.throws(() => prepare([], 2), /RGB/);
});
test('class-wise suppression keeps overlapping objects of different classes', () => {
  const out = {dims:[1,6,4], type:'float32', data:Float32Array.from([
    50,50,50,50, 50,50,50,50, 20,20,20,20, 40,40,40,40,
    .95,.8,0,.2, 0,0,.9,0])};
  const boxes = decode(out, options);
  assert.deepEqual(boxes.map(b=>b.label), ['cup','book']);
  assert.equal(boxes[0].x,.4);
  assert.throws(() => decode({...out,dims:[1,4,6]},options), /Expected float32/);
});
test('handles empty and clipped detections', () => {
  assert.deepEqual(decode({dims:[1,6,0],data:[],type:'float32'},options),[]);
  const [box] = decode({dims:[1,6,1],data:[0,0,20,20,1,0],type:'float32'},options);
  assert.deepEqual([box.x,box.y,box.width,box.height],[0,0,.1,.1]);
});
test('undoes square crop, rotates and mirrors for a cover preview', () => {
  const frame={width:400,height:200};
  const box={x:0,y:0,width:.5,height:.25};
  assert.deepEqual(projectBox(box,frame,frame),{x:100,y:0,width:100,height:50});
  assert.deepEqual(projectBox(box,frame,{width:200,height:400},90,true),
    {x:0,y:100,width:50,height:100});
  assert.deepEqual(projectBox(box,frame,{width:200,height:200}),{x:0,y:0,width:100,height:50});
});
test('pixel encoding handles empty input', () => {
  const {encodePixels} = require('./transport');
  assert.equal(encodePixels(new Uint8Array(0)), '');
});
test('pixel encoding applies base64 padding for one- and two-byte tails', () => {
  const {encodePixels} = require('./transport');
  for (const bytes of [Uint8Array.of(0), Uint8Array.of(0, 1), Uint8Array.of(0, 1, 2)]) {
    assert.equal(encodePixels(bytes), Buffer.from(bytes).toString('base64'));
  }
  assert.equal(encodePixels(Uint8Array.of(0)), 'AA==');
  assert.equal(encodePixels(Uint8Array.of(0, 1)), 'AAE=');
});
test('pixel encoding remains valid across bounded chunk boundaries', () => {
  const {encodePixels} = require('./transport');
  for (const n of [6143, 6144, 6145, 25001]) {
    const bytes = Uint8Array.from({length: n}, (_, i) => i % 256);
    assert.equal(encodePixels(bytes), Buffer.from(bytes).toString('base64'));
  }
});
