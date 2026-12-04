import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createViewer } from '../src/viewer.js';
import { LinkSim } from '../src/datalink/link-sim.js';
const m = (channel = 'radalt_ft') => ({ channel, seq: 1, sampledAt: 1000, value: 40 });
test('101,108: no data then a fresh sample', () => {
  const v = createViewer(() => 1000);
  assert.equal(v.render('radalt_ft').status, 'NO DATA');
  assert.equal(v.render('radalt_ft').value, null);
  v.receive(m());
  assert.equal(v.render('radalt_ft').status, 'CURRENT');
  assert.equal(v.render('radalt_ft').value, 40);
});
test('102–107: contract, isolation, immutability, injected clock', () => {
  const v = createViewer(() => 1000), packet = Object.freeze(m());
  assert.equal(v.receive(packet), true);
  for (const p of [null, {}, { ...m(), value: NaN }, { ...m(), channel: 'unknown' }]) assert.equal(v.receive(p), false);
  v.receive({ ...m('drift_kt'), value: 3 });
  assert.equal(v.render('radalt_ft').value, 40);
  assert.equal(v.render('drift_kt').value, 3);
  assert.equal(packet.value, 40);
});
test('109: interruption sends no new messages', () => {
  const v = createViewer(() => 1000), link = new LinkSim();
  link.send(v, m());
  link.interrupt();
  assert.equal(link.send(v, { ...m(), value: 12 }), false);
  assert.equal(v.render('radalt_ft').value, 40);
});
