import { TelemetryStore } from './telemetry-store.js';
import { displayState } from './hover/hover-display-state.js';

export function createViewer(clock = () => Date.now(), requestReconnect = () => false) {
  const store = new TelemetryStore();
  return {
    receive: msg => store.ingest(msg),
    render: channel => displayState(store.get(channel), clock()),
    reconnect: () => requestReconnect(),
  };
}
