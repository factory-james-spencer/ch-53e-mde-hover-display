// Fictional shared message interface. Do not change.
export const CHANNELS = ['radalt_ft', 'vspeed_fpm', 'drift_kt'];
export function isValidMessage(msg) {
  return msg !== null && typeof msg === 'object' &&
    CHANNELS.includes(msg.channel) &&
    Number.isSafeInteger(msg.seq) && msg.seq >= 0 &&
    Number.isFinite(msg.sampledAt) && msg.sampledAt >= 0 &&
    Number.isFinite(msg.value);
}
