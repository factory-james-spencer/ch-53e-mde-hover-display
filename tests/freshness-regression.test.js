import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createViewer } from '../src/viewer.js';
import { LinkSim } from '../src/datalink/link-sim.js';

const packet = (seq = 1, sampledAt = 1000, value = 40, channel = 'radalt_ft') =>
  ({ channel, seq, sampledAt, value });

test('114–115 regression: source age expires at 1000 ms and a fresh sample recovers', () => {
  let now = 1375;
  const viewer = createViewer(() => now);
  viewer.receive(packet());
  assert.equal(viewer.render('radalt_ft').ageMs, 375);
  now = 1999;
  assert.deepEqual(viewer.render('radalt_ft'),
    { status: 'CURRENT', value: 40, ageMs: 999, canReconnect: false });
  now = 2000;
  assert.deepEqual(viewer.render('radalt_ft'),
    { status: 'STALE', value: 40, ageMs: 1000, canReconnect: true });
  assert.equal(viewer.receive(packet(2, 1990, 12)), true);
  assert.deepEqual(viewer.render('radalt_ft'),
    { status: 'CURRENT', value: 12, ageMs: 10, canReconnect: false });
});

test('114 regression: silent interruption expires over continuous renders without packets', () => {
  let now = 1000;
  const viewer = createViewer(() => now), link = new LinkSim();
  assert.equal(link.send(viewer, packet()), true);
  link.interrupt();
  for (let frame = 0; frame <= 600; frame++) {
    now = 1000 + frame * 20;
    assert.deepEqual(viewer.render('radalt_ft'), {
      status: frame < 50 ? 'CURRENT' : 'STALE', value: 40,
      ageMs: frame * 20, canReconnect: frame >= 50,
    });
  }
  assert.equal(link.attempts, 0);
});

test('114–115 regression: rejected ordering cannot replace values or refresh source age', () => {
  let now = 1000;
  const viewer = createViewer(() => now);
  viewer.receive(packet(5));
  now = 9000;
  for (const msg of [packet(5, 8999, 1), packet(4, 8999, 2), packet(6, 999, 3)]) {
    assert.equal(viewer.receive(Object.freeze(msg)), false);
    assert.deepEqual(viewer.render('radalt_ft'),
      { status: 'STALE', value: 40, ageMs: 8000, canReconnect: true });
  }
  // An increasing sequence may share source time, but must not reset its age.
  assert.equal(viewer.receive(packet(6, 1000, 30)), true);
  assert.deepEqual(viewer.render('radalt_ft'),
    { status: 'STALE', value: 30, ageMs: 8000, canReconnect: true });
});

test('114 regression: future samples are invalid and channel freshness is independent', () => {
  let now = 1000;
  const viewer = createViewer(() => now);
  viewer.receive(packet(1, 2000));
  viewer.receive(packet(1, 1000, 2, 'drift_kt'));
  assert.deepEqual(viewer.render('radalt_ft'),
    { status: 'INVALID', value: 40, ageMs: -1000, canReconnect: true });
  assert.equal(viewer.render('drift_kt').status, 'CURRENT');
  now = 2000;
  assert.equal(viewer.render('radalt_ft').status, 'CURRENT');
  assert.equal(viewer.render('drift_kt').status, 'STALE');
  viewer.receive(packet(2, 2000, 3, 'drift_kt'));
  now = 3000;
  assert.equal(viewer.render('radalt_ft').status, 'STALE');
  assert.equal(viewer.render('drift_kt').status, 'STALE');
  assert.deepEqual(viewer.render('vspeed_fpm'),
    { status: 'NO DATA', value: null, ageMs: null, canReconnect: true });
});

test('116 regression: failed and successful reconnect leave stale age until fresh input', () => {
  let now = 1000;
  const link = new LinkSim();
  const viewer = createViewer(() => now, () => link.reconnect());
  assert.equal(viewer.render('radalt_ft').canReconnect, true);
  link.send(viewer, packet());
  link.interrupt();
  now = 3000;
  assert.equal(viewer.render('radalt_ft').canReconnect, true);
  assert.equal(viewer.reconnect(), false);
  assert.equal(link.attempts, 1);
  assert.deepEqual(viewer.render('radalt_ft'),
    { status: 'STALE', value: 40, ageMs: 2000, canReconnect: true });
  now = 3500;
  link.available = true;
  assert.equal(viewer.reconnect(), true);
  assert.equal(link.attempts, 2);
  assert.deepEqual(viewer.render('radalt_ft'),
    { status: 'STALE', value: 40, ageMs: 2500, canReconnect: true });
  assert.equal(link.send(viewer, packet(1, 3500)), false);
  assert.equal(viewer.render('radalt_ft').ageMs, 2500);
  assert.equal(link.send(viewer, packet(2, 3490, 12)), true);
  assert.equal(viewer.render('radalt_ft').status, 'CURRENT');
  assert.equal(viewer.render('radalt_ft').ageMs, 10);
});
