export function displayState(sample, now) {
  if (!sample) return { status: 'NO DATA', value: null, ageMs: null, canReconnect: false };
  return { status: 'CURRENT', value: sample.value, ageMs: 0, canReconnect: false };
}
