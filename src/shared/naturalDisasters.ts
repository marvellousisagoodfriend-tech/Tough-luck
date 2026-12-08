export type NaturalDisasterKind = 'earthquake' | 'erosion' | 'flash-flood';

export type NaturalDisasterState = {
  id: number;
  kind: NaturalDisasterKind;
  phase: 'warning' | 'active';
  warningEndsAt: number;
  endsAt: number;
};

const DISASTER_INTERVAL_MS = 8 * 60 * 1000;
const WARNING_DURATION_MS = 30 * 1000;
const ACTIVE_DURATION_MS = 45 * 1000;
const DISASTER_KINDS: NaturalDisasterKind[] = [
  'earthquake',
  'erosion',
  'flash-flood',
];

export function getNaturalDisasterState(
  now: number
): NaturalDisasterState | null {
  if (!Number.isFinite(now) || now < 0) {
    throw new RangeError('Disaster time must be a non-negative number.');
  }

  const id = Math.floor(now / DISASTER_INTERVAL_MS);
  const intervalStart = id * DISASTER_INTERVAL_MS;
  const warningStartsAt =
    intervalStart + DISASTER_INTERVAL_MS - WARNING_DURATION_MS - ACTIVE_DURATION_MS;
  const warningEndsAt = warningStartsAt + WARNING_DURATION_MS;
  const endsAt = warningEndsAt + ACTIVE_DURATION_MS;
  if (now < warningStartsAt || now >= endsAt) return null;

  const kind = DISASTER_KINDS[id % DISASTER_KINDS.length];
  if (!kind) throw new Error('No natural disaster is configured for this cycle.');

  return {
    id,
    kind,
    phase: now < warningEndsAt ? 'warning' : 'active',
    warningEndsAt,
    endsAt,
  };
}
