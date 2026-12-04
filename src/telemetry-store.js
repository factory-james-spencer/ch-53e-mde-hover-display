import { isValidMessage } from './contract.js';

export class TelemetryStore {
  latest = new Map();
  ingest(msg) {
    if (msg === null || typeof msg !== 'object') return false;
    // Read each required field exactly once. The contract accepts inherited and
    // accessor-backed fields, so repeated reads could validate, order-check, and
    // store different data.
    const sample = { channel: msg.channel, seq: msg.seq, sampledAt: msg.sampledAt, value: msg.value };
    if (!isValidMessage(sample)) return false;
    const previous = this.latest.get(sample.channel);
    if (previous && (sample.seq <= previous.seq || sample.sampledAt < previous.sampledAt)) return false;
    this.latest.set(sample.channel, sample);
    return true;
  }
  get(channel) { return this.latest.get(channel); }
}
