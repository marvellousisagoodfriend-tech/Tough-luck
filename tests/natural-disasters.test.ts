import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getNaturalDisasterState } from '../src/shared/naturalDisasters.ts';

test('natural disaster schedule warns before the shared event begins', () => {
  const interval = 8 * 60 * 1000;
  const warningStart = interval - 30_000 - 45_000;

  assert.equal(getNaturalDisasterState(warningStart - 1), null);
  assert.equal(
    getNaturalDisasterState(warningStart)?.phase,
    'warning'
  );
  assert.equal(
    getNaturalDisasterState(warningStart + 30_000)?.phase,
    'active'
  );
  assert.equal(getNaturalDisasterState(interval), null);
});

test('natural disasters rotate through the configured town events', () => {
  const interval = 8 * 60 * 1000;
  const warningStart = interval - 75_000;
  const disasterKinds = [0, 1, 2].map((cycle) =>
    getNaturalDisasterState(cycle * interval + warningStart)?.kind
  );

  assert.deepEqual(disasterKinds, ['earthquake', 'erosion', 'flash-flood']);
});
