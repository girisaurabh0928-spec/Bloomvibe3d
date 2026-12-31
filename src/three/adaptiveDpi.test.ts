import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FpsAdaptiveMonitor,
  computeHardwareTier,
  computeParticleFactor,
  computeTargetDpr,
  isSlowNetwork,
} from './adaptiveDpi';

describe('adaptiveDpi hardware, network & FPS scaling', () => {
  it('classifies <= 4 cores, <= 4GB RAM, slow network, or low battery as budget tier', () => {
    assert.equal(computeHardwareTier({ hardwareConcurrency: 4, deviceMemory: 8 }), 'budget');
    assert.equal(computeHardwareTier({ hardwareConcurrency: 8, deviceMemory: 4 }), 'budget');
    assert.equal(computeHardwareTier({ hardwareConcurrency: 2, deviceMemory: 2 }), 'budget');
    assert.equal(computeHardwareTier({ hardwareConcurrency: 8, deviceMemory: 8, slowNetwork: true }), 'budget');
    assert.equal(computeHardwareTier({ hardwareConcurrency: 8, deviceMemory: 8, lowBattery: true }), 'budget');
    assert.equal(computeHardwareTier({ hardwareConcurrency: 6, deviceMemory: 6 }), 'high');
    assert.equal(computeHardwareTier({ hardwareConcurrency: 8, deviceMemory: 8 }), 'high');
    assert.equal(computeHardwareTier({ hardwareConcurrency: 6, deviceMemory: undefined }), 'high');
  });

  it('detects 2g, slow-2g, 3g, and saveData as slow connections', () => {
    assert.equal(isSlowNetwork({ effectiveType: 'slow-2g' }), true);
    assert.equal(isSlowNetwork({ effectiveType: '2g' }), true);
    assert.equal(isSlowNetwork({ effectiveType: '3g' }), true);
    assert.equal(isSlowNetwork({ effectiveType: '3G' }), true);
    assert.equal(isSlowNetwork({ effectiveType: '4g', saveData: true }), true);
    assert.equal(isSlowNetwork({ effectiveType: '4g', saveData: false }), false);
    assert.equal(isSlowNetwork(null), false);
    assert.equal(isSlowNetwork(undefined), false);
  });

  it('returns crisp 1.5 (1.35 in motion) DPR on high-end devices and caps at 1.0–1.15 DPR on budget devices', () => {
    assert.equal(computeTargetDpr(2, 'high', false), 1.5);
    assert.equal(computeTargetDpr(1.5, 'high', false), 1.5);
    assert.equal(computeTargetDpr(3, 'high', true), 1.35);
    assert.equal(computeTargetDpr(3, 'budget', false), 1.15);
    assert.equal(computeTargetDpr(2, 'budget', true), 1.0);
    assert.equal(computeTargetDpr(1, 'budget', false), 1);
  });

  it('reduces active particles by 45% (0.55) on budget tier and keeps 100% on high tier', () => {
    assert.equal(computeParticleFactor('high'), 1.0);
    assert.equal(computeParticleFactor('budget'), 0.55);
  });

  it('downgrades tier when sustained FPS drops below 48 FPS and recovers only after cooldown at >= 57 FPS', () => {
    const monitor = new FpsAdaptiveMonitor();

    // 23 slow frames (~30 FPS) should not trigger early
    for (let i = 0; i < 23; i += 1) {
      assert.equal(monitor.recordDelta(0.033, i * 33), false);
    }
    assert.equal(monitor.isDowngraded(), false);

    // 24th slow frame triggers downgrade
    assert.equal(monitor.recordDelta(0.033, 24 * 33), true);
    assert.equal(monitor.isDowngraded(), true);

    // Even fast 60 FPS frames within cooldown do not flap back immediately
    for (let i = 0; i < 50; i += 1) {
      assert.equal(monitor.recordDelta(0.016, 1000 + i * 16), false);
    }
    assert.equal(monitor.isDowngraded(), true);

    // After 12s cooldown and sustained >= 57 FPS over 45 frames, recovers cleanly
    let recovered = false;
    for (let i = 0; i < 45; i += 1) {
      if (monitor.recordDelta(0.016, 14000 + i * 16)) {
        recovered = true;
      }
    }
    assert.equal(recovered, true);
    assert.equal(monitor.isDowngraded(), false);
  });
});
