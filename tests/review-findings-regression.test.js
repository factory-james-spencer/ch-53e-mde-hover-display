import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHANNELS } from '../src/contract.js';
import { createViewer } from '../src/viewer.js';
import { TelemetryStore } from '../src/telemetry-store.js';

const msg = (channel, seq = 1, sampledAt = 1000, value = 40) => ({ channel, seq, sampledAt, value });
const stale = (value, ageMs) => ({ status: 'STALE', value, ageMs, canReconnect: true });

for (const channel of CHANNELS) {
  test(`${channel}: an expired sample stays non-current after clock rollback`, () => {
    let now = 1000, attempts = 0;
    const viewer = createViewer(() => now, () => { attempts++; return true; });
    assert.equal(viewer.receive(msg(channel)), true);
    now = 2000;
    assert.deepEqual(viewer.render(channel), stale(40, 1000));
    now = 1500;
    assert.deepEqual(viewer.render(channel), stale(40, 500));
    now = 500;
    assert.deepEqual(viewer.render(channel), { status: 'INVALID', value: 40, ageMs: -500, canReconnect: true });
    now = 1999;
    assert.deepEqual(viewer.render(channel), stale(40, 999));
    assert.equal(viewer.reconnect(), true);
    assert.equal(attempts, 1);
    assert.deepEqual(viewer.render(channel), stale(40, 999));
    assert.equal(viewer.receive(msg(channel, 2, 1500, 12)), true);
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 12, ageMs: 499, canReconnect: false });
  });

  test(`${channel}: a higher sequence reusing expired source time cannot become CURRENT after rollback`, () => {
    let now = 2000;
    const viewer = createViewer(() => now);
    assert.equal(viewer.receive(msg(channel)), true);
    assert.equal(viewer.render(channel).status, 'STALE');
    now = 1200;
    assert.equal(viewer.receive(msg(channel, 2, 1000, 30)), true);
    assert.deepEqual(viewer.render(channel), stale(30, 200));
  });

  test(`${channel}: future-dated INVALID still becomes CURRENT, then rollback after expiry stays STALE`, () => {
    let now = 1000;
    const viewer = createViewer(() => now);
    assert.equal(viewer.receive(msg(channel, 1, 2000)), true);
    assert.equal(viewer.render(channel).status, 'INVALID');
    now = 2000;
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 40, ageMs: 0, canReconnect: false });
    now = 3000;
    assert.deepEqual(viewer.render(channel), stale(40, 1000));
    now = 2500;
    assert.deepEqual(viewer.render(channel), stale(40, 500));
  });

  test(`${channel}: expiry on one viewer does not affect another viewer`, () => {
    let now = 2000;
    const expired = createViewer(() => now), fresh = createViewer(() => 1500);
    expired.receive(msg(channel));
    fresh.receive(msg(channel));
    assert.equal(expired.render(channel).status, 'STALE');
    assert.equal(fresh.render(channel).status, 'CURRENT');
  });
}

const inherited = channel => {
  const packet = Object.create({ seq: 10, sampledAt: 2500 });
  packet.channel = channel;
  packet.value = 7;
  return Object.freeze(packet);
};

for (const channel of CHANNELS) {
  test(`${channel}: inherited contract fields are snapshotted for later ordering checks`, () => {
    const store = new TelemetryStore();
    const packet = inherited(channel);
    assert.equal(store.ingest(packet), true);
    assert.deepEqual({ ...store.get(channel) }, { channel, seq: 10, sampledAt: 2500, value: 7 });
    assert.ok(Object.hasOwn(store.get(channel), 'seq'));
    assert.ok(Object.hasOwn(store.get(channel), 'sampledAt'));
    assert.deepEqual(Object.keys(packet).sort(), ['channel', 'value']);
    assert.equal(packet.seq, 10);
    assert.equal(packet.sampledAt, 2500);
  });

  test(`${channel}: lower sequence after an inherited-field packet is rejected`, () => {
    const viewer = createViewer(() => 2600);
    assert.equal(viewer.receive(inherited(channel)), true);
    assert.equal(viewer.receive(msg(channel, 9, 2590, 99)), false);
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 7, ageMs: 100, canReconnect: false });
  });

  test(`${channel}: regressing source time after an inherited-field packet is rejected`, () => {
    const viewer = createViewer(() => 2600);
    assert.equal(viewer.receive(inherited(channel)), true);
    assert.equal(viewer.receive(msg(channel, 11, 2400, 99)), false);
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 7, ageMs: 100, canReconnect: false });
  });
}
