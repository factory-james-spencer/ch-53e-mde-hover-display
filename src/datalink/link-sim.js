// Transport simulation only. A silent interruption sends no disconnect event.
export class LinkSim {
  connected = true;
  attempts = 0;
  available = true;
  send(viewer, message) {
    return this.connected ? viewer.receive(message) : false;
  }
  interrupt() { this.connected = false; this.available = false; }
  reconnect() {
    this.attempts++;
    this.connected = this.available;
    return this.connected;
  }
}
