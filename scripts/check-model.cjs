const fs = require('node:fs');
const ort = require('onnxruntime-web');
const jpeg = require('jpeg-js');
const {prepare,decode} = require('../core');
async function main() {
  const image=jpeg.decode(fs.readFileSync(process.argv[3]));
  const side=640, crop=Math.min(image.width,image.height), rgb=new Uint8Array(side*side*3);
  for(let y=0;y<side;y++) for(let x=0;x<side;x++) {
    const sx=Math.floor((image.width-crop)/2+x*crop/side);
    const sy=Math.floor((image.height-crop)/2+y*crop/side);
    const i=(sy*image.width+sx)*4;
    rgb.set(image.data.subarray(i,i+3),(y*side+x)*3);
  }
  const session=await ort.InferenceSession.create(process.argv[2]);
  const output=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',prepare(rgb,side),[1,3,side,side])});
  const boxes=decode(output[session.outputNames[0]],{side,labels:Array.from({length:80},(_,i)=>String(i)),confidence:.5,iouThreshold:.45});
  const ids=boxes.map(b=>b.classId);
  console.log({shape:output[session.outputNames[0]].dims,ids});
  if(!ids.includes(5)||!ids.includes(0)) throw Error('Expected bus and person');
  await session.release();
}
main().catch(e=>{console.error(e);process.exitCode=1});
