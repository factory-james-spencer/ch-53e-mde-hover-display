import { isValidMessage } from './contract.js';

export class TelemetryStore {
  latest = new Map();
  ingest(msg) {
    if (!isValidMessage(msg)) return false;
    const previous = this.latest.get(msg.channel);
    if (previous && (msg.seq <= previous.seq || msg.sampledAt < previous.sampledAt)) return false;
    // The contract accepts inherited fields, which a spread would drop.
    this.latest.set(msg.channel, { ...msg, channel: msg.channel, seq: msg.seq, sampledAt: msg.sampledAt, value: msg.value });
    return true;
  }
  get(channel) { return this.latest.get(channel); }
}
