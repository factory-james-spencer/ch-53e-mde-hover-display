// Engineer-owned assertions, written before any fix run. Only remove TODO options.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createViewer } from '../src/viewer.js';
const msg = (seq = 1, sampledAt = 1000, value = 40, channel = 'radalt_ft') => ({ channel, seq, sampledAt, value });
function setup() {
  let now = 1000, attempts = 0;
  const viewer = createViewer(() => now, () => { attempts++; return false; });
  return { viewer, at: t => { now = t; }, attempts: () => attempts };
}
test('114: expires at the exact boundary without another packet, then recovers', { todo: 'pending implementation' }, () => {
  const { viewer: v, at } = setup();
  v.receive(msg()); at(1999); assert.equal(v.render('radalt_ft').status, 'CURRENT');
  at(2000); assert.equal(v.render('radalt_ft').status, 'STALE');
  assert.equal(v.render('radalt_ft').value, 40);
  at(9000); v.receive(msg(2, 8990, 12));
  assert.equal(v.render('radalt_ft').status, 'CURRENT');
  assert.equal(v.render('radalt_ft').value, 12);
});
test('114: duplicates, old packets, and reordered timestamps cannot refresh accepted data', { todo: 'pending implementation' }, () => {
  const { viewer: v, at } = setup();
  v.receive(msg(5)); at(9000);
  for (const packet of [msg(5, 8990), msg(4, 8990), msg(6, 999)]) {
    assert.equal(v.receive(packet), false);
    assert.equal(v.render('radalt_ft').status, 'STALE');
    assert.equal(v.render('radalt_ft').value, 40);
  }
  v.receive(msg(6, 1100, 30));
  assert.equal(v.render('radalt_ft').status, 'STALE');
});
test('114: future samples are invalid; fresh channels remain independent', { todo: 'pending implementation' }, () => {
  const { viewer: v, at } = setup();
  v.receive(msg(1, 2000)); assert.equal(v.render('radalt_ft').status, 'INVALID');
  v.receive(msg(1, 1000, 2, 'drift_kt'));
  assert.equal(v.render('drift_kt').status, 'CURRENT');
  at(2000); assert.equal(v.render('radalt_ft').status, 'CURRENT');
});
test('115: age follows source time and continues advancing', { todo: 'pending implementation' }, () => {
  const { viewer: v, at } = setup();
  assert.equal(v.render('radalt_ft').ageMs, null);
  v.receive(msg()); at(1375); assert.equal(v.render('radalt_ft').ageMs, 375);
  at(9000); assert.equal(v.render('radalt_ft').ageMs, 8000);
  v.receive(msg(1, 8999)); assert.equal(v.render('radalt_ft').ageMs, 8000);
});
test('116: reconnect is available when needed and never clears stale state', { todo: 'pending implementation' }, () => {
  const { viewer: v, at, attempts } = setup();
  assert.equal(v.render('radalt_ft').canReconnect, true);
  v.receive(msg()); assert.equal(v.render('radalt_ft').canReconnect, false);
  at(2000); assert.equal(v.render('radalt_ft').canReconnect, true);
  assert.equal(v.reconnect(), false); assert.equal(attempts(), 1);
  assert.equal(v.render('radalt_ft').status, 'STALE');
  assert.equal(v.render('radalt_ft').ageMs, 1000);
  v.receive(msg(2, 2000)); assert.equal(v.render('radalt_ft').status, 'CURRENT');
});
