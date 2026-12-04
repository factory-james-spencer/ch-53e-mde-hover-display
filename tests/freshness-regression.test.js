import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHANNELS } from '../src/contract.js';
import { createViewer } from '../src/viewer.js';
import { TelemetryStore } from '../src/telemetry-store.js';
import { LinkSim } from '../src/datalink/link-sim.js';

const msg = (channel, seq = 5, sampledAt = 1000, value = 40) => ({ channel, seq, sampledAt, value });

for (const channel of CHANNELS) {
  test(`${channel}: silent rendering expires at 1000 ms and a fresh sample recovers`, () => {
    let now = 1000, clockCalls = 0;
    const viewer = createViewer(() => { clockCalls++; return now; });
    const link = new LinkSim();
    assert.equal(link.send(viewer, msg(channel)), true);
    link.interrupt();
    assert.equal(link.send(viewer, msg(channel, 6, 1999, 12)), false);
    for (const [time, status] of [[1999, 'CURRENT'], [2000, 'STALE'], [9000, 'STALE']]) {
      now = time;
      assert.deepEqual(viewer.render(channel), {
        status, value: 40, ageMs: time - 1000, canReconnect: status !== 'CURRENT',
      });
    }
    assert.equal(clockCalls, 3);
    assert.equal(viewer.receive(msg(channel, 6, 8990, 12)), true);
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 12, ageMs: 10, canReconnect: false });
  });

  for (const [name, seq, sampledAt] of [
    ['duplicate sequence', 5, 8990],
    ['lower sequence', 4, 8990],
    ['regressing source time', 6, 999],
  ]) {
    test(`${channel}: rejects ${name} without replacing or refreshing accepted data`, () => {
      let now = 1000;
      const viewer = createViewer(() => now);
      assert.equal(viewer.receive(msg(channel)), true);
      now = 9000;
      assert.equal(viewer.receive(msg(channel, seq, sampledAt, 99)), false);
      assert.deepEqual(viewer.render(channel), { status: 'STALE', value: 40, ageMs: 8000, canReconnect: true });
      now = 9500;
      assert.equal(viewer.render(channel).ageMs, 8500);
      assert.equal(viewer.receive(msg(channel, 6, 9490, 12)), true);
      assert.equal(viewer.render(channel).status, 'CURRENT');
    });
  }

  test(`${channel}: delayed higher sequences and equal source timestamps retain source age`, () => {
    let now = 9000;
    const viewer = createViewer(() => now);
    assert.equal(viewer.receive(msg(channel)), true);
    assert.equal(viewer.receive(msg(channel, 6, 1100, 30)), true);
    assert.deepEqual(viewer.render(channel), { status: 'STALE', value: 30, ageMs: 7900, canReconnect: true });
    assert.equal(viewer.receive(msg(channel, 7, 1100, 20)), true);
    now = 9100;
    assert.deepEqual(viewer.render(channel), { status: 'STALE', value: 20, ageMs: 8000, canReconnect: true });
  });

  test(`${channel}: future source time is INVALID until the clock reaches it`, () => {
    let now = 1000, attempts = 0;
    const viewer = createViewer(() => now, () => { attempts++; return true; });
    assert.equal(viewer.receive(msg(channel, 5, 2000)), true);
    const invalid = { status: 'INVALID', value: 40, ageMs: -1000, canReconnect: true };
    assert.deepEqual(viewer.render(channel), invalid);
    assert.equal(viewer.reconnect(), true);
    assert.equal(attempts, 1);
    assert.deepEqual(viewer.render(channel), invalid);
    now = 2000;
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 40, ageMs: 0, canReconnect: false });
    now = 3000;
    assert.equal(viewer.render(channel).status, 'STALE');
  });

  test(`${channel}: failed and successful reconnects do not validate absent or stale data`, () => {
    let now = 1000;
    const link = new LinkSim();
    const viewer = createViewer(() => now, () => link.reconnect());
    const absent = { status: 'NO DATA', value: null, ageMs: null, canReconnect: true };
    assert.deepEqual(viewer.render(channel), absent);
    assert.equal(viewer.reconnect(), true);
    assert.deepEqual(viewer.render(channel), absent);
    assert.equal(link.send(viewer, msg(channel)), true);
    link.interrupt();
    now = 2000;
    assert.equal(viewer.reconnect(), false);
    assert.deepEqual(viewer.render(channel), { status: 'STALE', value: 40, ageMs: 1000, canReconnect: true });
    link.available = true;
    now = 9000;
    assert.equal(viewer.reconnect(), true);
    assert.equal(link.attempts, 3);
    assert.deepEqual(viewer.render(channel), { status: 'STALE', value: 40, ageMs: 8000, canReconnect: true });
    assert.equal(link.send(viewer, msg(channel, 5, 9000, 99)), false);
    assert.equal(viewer.render(channel).status, 'STALE');
    assert.equal(link.send(viewer, msg(channel, 6, 8990, 12)), true);
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 12, ageMs: 10, canReconnect: false });
  });
}

test('all channels keep independent ordering and mixed freshness states', () => {
  const viewer = createViewer(() => 2000);
  assert.equal(viewer.receive(msg('radalt_ft', 9, 1000, 40)), true);
  assert.equal(viewer.receive(msg('vspeed_fpm', 1, 2000, -3)), true);
  assert.equal(viewer.receive(msg('drift_kt', 0, 2001, 0.5)), true);
  assert.deepEqual(CHANNELS.map(channel => viewer.render(channel)), [
    { status: 'STALE', value: 40, ageMs: 1000, canReconnect: true },
    { status: 'CURRENT', value: -3, ageMs: 0, canReconnect: false },
    { status: 'INVALID', value: 0.5, ageMs: -1, canReconnect: true },
  ]);
});

test('acceptance preserves message fields and isolates caller and rendered objects', () => {
  const store = new TelemetryStore();
  const viewer = createViewer(() => 1375);
  for (const channel of CHANNELS) {
    const packet = msg(channel);
    const original = { ...packet };
    assert.equal(store.ingest(Object.freeze(packet)), true);
    assert.deepEqual(store.get(channel), original);
    assert.notEqual(store.get(channel), packet);
    const mutable = { ...original };
    assert.equal(viewer.receive(mutable), true);
    assert.deepEqual(mutable, original);
    mutable.value = 99;
    mutable.sampledAt = 1375;
    mutable.seq = 99;
    const frame = viewer.render(channel);
    frame.value = 88;
    frame.ageMs = 0;
    frame.status = 'INVALID';
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 40, ageMs: 375, canReconnect: false });
  }
});
