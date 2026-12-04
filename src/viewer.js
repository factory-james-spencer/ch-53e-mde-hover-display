import { TelemetryStore } from './telemetry-store.js';
import { displayState } from './hover/hover-display-state.js';

export function createViewer(clock = () => Date.now(), requestReconnect = () => false) {
  const store = new TelemetryStore();
  // Newest source time per channel already observed as STALE. The clock can move
  // backward, so a sample at or before that time must never become CURRENT again.
  const expiredThrough = new Map();
  return {
    receive: msg => store.ingest(msg),
    render: channel => {
      const sample = store.get(channel);
      const expired = sample !== undefined && sample.sampledAt <= (expiredThrough.get(channel) ?? -Infinity);
      const state = displayState(sample, clock(), expired);
      if (state.status === 'STALE') expiredThrough.set(channel, sample.sampledAt);
      return state;
    },
    reconnect: () => requestReconnect(),
  };
}
