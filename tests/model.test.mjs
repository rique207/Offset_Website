import { gunzipSync } from 'node:zlib';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { buildMark } from '../scripts/model.mjs';
import { bundle } from '../scripts/build.mjs';

const binary = await readFile(new URL('../public/brand/offset.glb', import.meta.url));
const header = binary.readUInt32LE(12);
const doc = JSON.parse(binary.subarray(20,20+header).toString('utf8'));

test('reproducible glTF 2.0 binary with the two parts and no external resources', () => {
  assert.deepEqual(buildMark(), binary);
  assert.equal(binary.toString('ascii',0,4),'glTF');
  assert.equal(binary.readUInt32LE(4),2);
  assert.equal(binary.readUInt32LE(8),binary.length);
  assert.equal(doc.buffers[0].uri, undefined);
  assert.equal(doc.buffers[0].byteLength,binary.length-28-header);
  for (const {pbrMetallicRoughness: material} of doc.materials) {
    assert.equal(material.metallicFactor,0);
    assert.ok(material.roughnessFactor >= .5);
  }
  assert.deepEqual(doc.meshes.map(m=>m.name),['Frame','Chevron']);
  assert.deepEqual(doc.meshes.map(m=>m.extras.outlines.length),[2,1]);
});

test('model has depth and normalized surface normals for both meshes', () => {
  for (const part of doc.meshes) {
    const position=doc.accessors[part.primitives[0].attributes.POSITION];
    const view=doc.bufferViews[position.bufferView];
    assert.equal(position.count%3,0);
    assert.ok(position.max[2]-position.min[2]>100);
    assert.equal(view.byteStride,24);
    for(let v=0;v<position.count;v++) {
      const offset=28+header+view.byteOffset+v*24;
      const values=Array.from({length:6},(_,j)=>binary.readFloatLE(offset+j*4));
      assert.ok(values.every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...values.slice(3))-1)<.001);
    }
  }
});

test('the server ships a binary model and the tree is the default layout', async () => {
  const worker=(await import('data:text/javascript;base64,'+Buffer.from(await bundle()).toString('base64'))).default;
  const response=await worker.fetch(new Request('https://offset.example/brand/offset.glb'));
  assert.equal(response.headers.get('Content-Type'),'model/gltf-binary');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),binary);
  const html=await (await worker.fetch(new Request('https://offset.example/'))).text();
  assert.match(html,/data-view="tree"/);
  assert.match(html,/data-layout="grid"/);
  assert.match(html,/class="leadership"[^]*data-role="Founder"[^]*data-role="Co-Owner"[^]*class="departments"/);
  const [dev,staff]=html.split('class="branch developers"')[1].split('class="branch staff"');
  assert.equal([...dev.matchAll(/data-role="Developer"/g)].length,4);
  assert.equal([...staff.matchAll(/data-role="Staff"/g)].length,2);
  assert.ok(!html.includes('horizon.webp'));
});

test('compressed emblem matches the original and stays under 90 KB', async () => {
  const packed = await readFile(new URL('../public/brand/offset.bin', import.meta.url));
  assert.ok(packed.length < 90000);
  assert.deepEqual(gunzipSync(packed), binary);
});
