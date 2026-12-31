import assert from 'node:assert/strict';
import test from 'node:test';
import { TEMPLATES } from '../data/templates';
import {
  MAGICAL_ORIGINS,
  MAGICAL_ORIGIN_DURATION,
  computeOriginStageState,
  getMagicalOriginConfig,
  getTemplateOriginIndex,
} from './magicalOrigins';

test('preserves all 131 templates with 8 distinct magical origins', () => {
  assert.equal(TEMPLATES.length, 131);
  assert.equal(MAGICAL_ORIGINS.length, 8);
  const slugs = new Set(MAGICAL_ORIGINS.map((o) => o.slug));
  assert.equal(slugs.size, 8);
});

test('assigns origins cyclically so no consecutive templates repeat the same origin', () => {
  const seen = new Set<number>();
  for (let i = 0; i < TEMPLATES.length; i += 1) {
    const idx = getTemplateOriginIndex(TEMPLATES[i].id);
    assert.ok(idx >= 0 && idx <= 7, `origin index out of range for ${TEMPLATES[i].id}`);
    seen.add(idx);
    if (i > 0) {
      const prevIdx = getTemplateOriginIndex(TEMPLATES[i - 1].id);
      assert.notEqual(
        idx,
        prevIdx,
        `consecutive templates ${TEMPLATES[i - 1].id} and ${TEMPLATES[i].id} repeated origin ${idx}`,
      );
    }
  }
  assert.equal(seen.size, 8);
});

test('handles malformed or numeric template IDs safely', () => {
  assert.equal(getTemplateOriginIndex('001'), 0);
  assert.equal(getTemplateOriginIndex('008'), 7);
  assert.equal(getTemplateOriginIndex('009'), 0);
  assert.equal(getTemplateOriginIndex(10), 1);
  assert.equal(getTemplateOriginIndex(''), 0);
  assert.equal(getTemplateOriginIndex('invalid'), 0);
  assert.equal(getMagicalOriginConfig('003').slug, 'constellation');
  assert.equal(getMagicalOriginConfig(5).slug, 'silk-ribbon');
});

test('computes monotonic 5.5s creation timeline scalars for every origin', () => {
  const sampleTimes = [0, 0.8, 1.8, 2.8, 4.0, MAGICAL_ORIGIN_DURATION, 8.0];
  for (let id = 0; id < 8; id += 1) {
    let prevTotal = -1;
    let prevStem = -1;
    let prevPetal = -1;
    for (const t of sampleTimes) {
      const state = computeOriginStageState(id as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7, t);
      assert.ok(state.totalProgress >= 0 && state.totalProgress <= 1);
      assert.ok(state.originIntro >= 0 && state.originIntro <= 1);
      assert.ok(state.stemProgress >= 0 && state.stemProgress <= 1);
      assert.ok(state.headProgress >= 0 && state.headProgress <= 1);
      assert.ok(state.petalProgress >= 0 && state.petalProgress <= 1);
      assert.ok(state.originOutro >= 0 && state.originOutro <= 1);

      assert.ok(state.totalProgress >= prevTotal);
      assert.ok(state.stemProgress >= prevStem);
      assert.ok(state.petalProgress >= prevPetal);
      prevTotal = state.totalProgress;
      prevStem = state.stemProgress;
      prevPetal = state.petalProgress;

      if (t < MAGICAL_ORIGIN_DURATION) {
        assert.equal(state.settled, false);
      } else {
        assert.equal(state.settled, true);
        assert.equal(state.totalProgress, 1);
      }
    }
  }
});
