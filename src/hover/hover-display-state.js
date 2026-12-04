export function displayState(sample, now, expired = false) {
  if (!sample) return { status: 'NO DATA', value: null, ageMs: null, canReconnect: true };
  const ageMs = now - sample.sampledAt;
  const status = ageMs < 0 ? 'INVALID' : expired || ageMs >= 1000 ? 'STALE' : 'CURRENT';
  return { status, value: sample.value, ageMs, canReconnect: status !== 'CURRENT' };
}
