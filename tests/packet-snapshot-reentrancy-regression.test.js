import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHANNELS } from '../src/contract.js';
import { createViewer } from '../src/viewer.js';
import { TelemetryStore } from '../src/telemetry-store.js';

const msg = (channel, seq = 1, sampledAt = 1000, value = 40) => ({ channel, seq, sampledAt, value });
const FIELDS = ['channel', 'seq', 'sampledAt', 'value'];

// A contract-valid packet whose required fields are enumerable accessors returning
// the listed value for each successive read, then the last listed value forever.
function accessorPacket(reads) {
  const counts = { channel: 0, seq: 0, sampledAt: 0, value: 0 };
  const packet = {};
  for (const field of FIELDS) {
    const values = reads[field];
    Object.defineProperty(packet, field, {
      enumerable: true,
      get: () => values[Math.min(counts[field]++, values.length - 1)],
    });
  }
  return { packet, counts };
}

const inheritedPacket = (channel, seq, sampledAt, value) =>
  Object.freeze(Object.create({ channel, seq, sampledAt, value }));

for (const channel of CHANNELS) {
  test(`${channel}: fully inherited contract fields are stored and anchor later ordering`, () => {
    const store = new TelemetryStore();
    const packet = inheritedPacket(channel, 10, 2500, 7);
    assert.equal(store.ingest(packet), true);
    assert.deepEqual({ ...store.get(channel) }, { channel, seq: 10, sampledAt: 2500, value: 7 });
    assert.deepEqual(Object.keys(packet), []);

    const viewer = createViewer(() => 2600);
    assert.equal(viewer.receive(inheritedPacket(channel, 10, 2500, 7)), true);
    assert.equal(viewer.receive(msg(channel, 9, 2600, 99)), false);
    assert.equal(viewer.receive(msg(channel, 11, 2400, 99)), false);
    assert.deepEqual(viewer.render(channel), { status: 'CURRENT', value: 7, ageMs: 100, canReconnect: false });
  });

  test(`${channel}: a later sequence read cannot store a sequence below the accepted one`, () => {
    const store = new TelemetryStore();
    assert.equal(store.ingest(msg(channel, 10, 2500, 40)), true);
    const { packet, counts } = accessorPacket({
      channel: [channel], seq: [11, 11, 11, 11, 9], sampledAt: [3000], value: [12],
    });
    assert.equal(store.ingest(packet), true);
    assert.equal(counts.seq, 1);
    assert.ok(store.get(channel).seq > 10, `stored seq ${store.get(channel).seq} must stay above 10`);
    assert.equal(store.ingest(msg(channel, 10, 3100, 99)), false);
    assert.equal(store.get(channel).value, 12);
  });

  test(`${channel}: a later source-time read cannot store a regressing timestamp`, () => {
    const store = new TelemetryStore();
    assert.equal(store.ingest(msg(channel, 10, 2500, 40)), true);
    const { packet, counts } = accessorPacket({
      channel: [channel], seq: [11], sampledAt: [3000, 3000, 3000, 3000, 1000], value: [12],
    });
    assert.equal(store.ingest(packet), true);
    assert.equal(counts.sampledAt, 1);
    assert.ok(store.get(channel).sampledAt >= 3000, `stored sampledAt ${store.get(channel).sampledAt} must stay at 3000 or later`);
    assert.equal(store.ingest(msg(channel, 12, 1500, 99)), false);
  });

  test(`${channel}: the stored value is the validated value, not a later read`, () => {
    const store = new TelemetryStore();
    const { packet, counts } = accessorPacket({
      channel: [channel], seq: [1], sampledAt: [1000], value: [12, 12, 99],
    });
    assert.equal(store.ingest(packet), true);
    assert.equal(counts.value, 1);
    assert.equal(store.get(channel).value, 12);
  });
}

test('an accessor channel cannot divert a packet into another channel', () => {
  const store = new TelemetryStore();
  assert.equal(store.ingest(msg('drift_kt', 10, 3000, 40)), true);
  const { packet, counts } = accessorPacket({
    channel: ['radalt_ft', 'drift_kt'], seq: [11], sampledAt: [3100], value: [12],
  });
  assert.equal(store.ingest(packet), true);
  assert.equal(counts.channel, 1);
  assert.deepEqual({ ...store.get('radalt_ft') }, { channel: 'radalt_ft', seq: 11, sampledAt: 3100, value: 12 });
  assert.deepEqual({ ...store.get('drift_kt') }, { channel: 'drift_kt', seq: 10, sampledAt: 3000, value: 40 });
});

for (const channel of CHANNELS) {
  test(`${channel}: a nested render cannot revive an expired sample`, () => {
    let now = 1000, clockCalls = 0, reentered = false, armed = false;
    const viewer = createViewer(() => {
      clockCalls++;
      if (armed && !reentered) {
        reentered = true;
        assert.equal(viewer.receive(msg(channel, 2, 1500, 12)), true);
        now = 2500;
        assert.equal(viewer.render(channel).status, 'STALE');
        now = 2600;
      }
      return now;
    });
    assert.equal(viewer.receive(msg(channel, 1, 1000, 40)), true);
    assert.equal(viewer.render(channel).status, 'CURRENT');

    armed = true;
    const outer = viewer.render(channel);
    armed = false;
    assert.equal(reentered, true);
    assert.equal(outer.status, 'STALE');
    assert.equal(outer.value, 12, 'the frame must describe the sample present when its clock was read');

    now = 2000;
    assert.deepEqual(viewer.render(channel), { status: 'STALE', value: 12, ageMs: 500, canReconnect: true });
    assert.equal(clockCalls, 4, 'one clock call per render, including the nested render');
  });
}
