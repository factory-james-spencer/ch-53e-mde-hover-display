import { TelemetryStore } from './telemetry-store.js';
import { displayState } from './hover/hover-display-state.js';

export function createViewer(clock = () => Date.now(), requestReconnect = () => false) {
  const store = new TelemetryStore();
  // Newest source time per channel already observed as STALE. The clock can move
  // backward, so a sample at or before that time must never become CURRENT again.
  const expiredThrough = new Map();
  const expiredSince = channel => expiredThrough.get(channel) ?? -Infinity;
  return {
    receive: msg => store.ingest(msg),
    render: channel => {
      // Read the clock first: an injected clock may deliver packets and render
      // again before it returns, and this frame must describe the state it left.
      const now = clock();
      const sample = store.get(channel);
      const state = displayState(sample, now, sample !== undefined && sample.sampledAt <= expiredSince(channel));
      // Keep the watermark monotonic so no frame can withdraw an earlier expiry.
      if (state.status === 'STALE') expiredThrough.set(channel, Math.max(expiredSince(channel), sample.sampledAt));
      return state;
    },
    reconnect: () => requestReconnect(),
  };
}
