import { isValidMessage } from './contract.js';

export class TelemetryStore {
  latest = new Map();
  ingest(msg) {
    if (!isValidMessage(msg)) return false;
    this.latest.set(msg.channel, { ...msg });
    return true;
  }
  get(channel) { return this.latest.get(channel); }
}
