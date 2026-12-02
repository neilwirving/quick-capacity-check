import { describe, expect, it } from 'vitest';
import {
  computeAnalyticalRegime,
  computeArticleOverloadSnapshot,
  computeFiniteWindowOccupancy,
  WORKING_DAYS_PER_WEEK,
} from '../analytical';
import { getPresetById } from '../presets';

describe('Analytical queueing equations and conservation invariants', () => {
  it('reproduces finite-window occupancy area A=6, L=1.5, λ=0.75, W=2.0 on [0,4]', () => {
    const intervals = [
      { start: 0, end: 2 },
      { start: 1, end: 3 },
      { start: 2, end: 4 },
    ];
    const res = computeFiniteWindowOccupancy(intervals, 0, 4);
    expect(res.areaItemTime).toBe(6);
    expect(res.meanWip).toBeCloseTo(1.5, 10);
    expect(res.arrivalRate).toBeCloseTo(0.75, 10);
    expect(res.meanResidenceTime).toBeCloseTo(2.0, 10);
    expect(res.meanWip).toBeCloseTo(res.arrivalRate * res.meanResidenceTime, 10);
  });

  it('retains partial residence area A=5 when window is clipped at [0,3]', () => {
    const intervals = [
      { start: 0, end: 2 },
      { start: 1, end: 3 },
      { start: 2, end: 4 },
    ];
    const res = computeFiniteWindowOccupancy(intervals, 0, 3);
    expect(res.areaItemTime).toBe(5);
    expect(res.censoredCount).toBe(1);
    expect(res.meanResidenceTime).toBeCloseTo(5 / 3, 10);
  });

  it('matches exact M/M/1 Kingman VUT special-case waits at ρ ∈ {0.5, 0.8, 0.9, 0.95}', () => {
    const base = getPresetById('steady-design-drawings').inputs;
    const cases: Array<{ rho: number; expectedWaitWeeks: number }> = [
      { rho: 0.5, expectedWaitWeeks: 0.1 },
      { rho: 0.8, expectedWaitWeeks: 0.4 },
      { rho: 0.9, expectedWaitWeeks: 0.9 },
      { rho: 0.95, expectedWaitWeeks: 1.9 },
    ];

    for (const c of cases) {
      // Set μ = 10 cases/week (1 reviewer × 20 hrs/wk, 2 hrs/item, 100% first-pass, c_a=c_s=1)
      const regime = computeAnalyticalRegime(
        {
          ...base,
          arrivalRatePerWeek: c.rho * 10,
          reviewHoursPerItem: 2.0,
          reviewerCount: 1,
          availableReviewHoursPerWeek: 20,
          firstPassAcceptanceRate: 1.0,
          arrivalCv: 1.0,
          serviceCv: 1.0,
        },
        false,
      );
      expect(regime.offeredLoadRho).toBeCloseTo(c.rho, 10);
      expect(regime.kingmanMeanQueueWaitDays).not.toBeNull();
      expect((regime.kingmanMeanQueueWaitDays as number) / WORKING_DAYS_PER_WEEK).toBeCloseTo(
        c.expectedWaitWeeks,
        8,
      );
    }
  });

  it('refuses to evaluate VUT under overload (ρ >= 1) and computes conservation backlog growth', () => {
    const base = getPresetById('ai-surge-overload').inputs;
    const overload = computeAnalyticalRegime(
      {
        ...base,
        arrivalRatePerWeek: 12,
        reviewHoursPerItem: 2.0,
        reviewerCount: 1,
        availableReviewHoursPerWeek: 20, // μ = 10/wk
        firstPassAcceptanceRate: 1.0,
        horizonWeeks: 4,
      },
      false,
    );
    expect(overload.regime).toBe('overload');
    expect(overload.offeredLoadRho).toBeCloseTo(1.2, 8);
    expect(overload.actualBusyFraction).toBe(1);
    expect(overload.kingmanMeanQueueWaitDays).toBeNull();
    expect(overload.horizonProjectedBacklogCases).toBeCloseTo(8, 8);
  });

  it('reproduces exact 3-week growing-backlog conservation (36 unfinished = 30 awaiting + 6 returned)', () => {
    const snap = computeArticleOverloadSnapshot(20, 10, 0.8, 3);
    expect(snap.awaitingFirstReview).toBe(30);
    expect(snap.returnedForRework).toBe(6);
    expect(snap.totalUnfinished).toBe(36);
    expect(snap.acceptedCumulative).toBe(24);
    expect(snap.weeklyNetGrowth).toBe(12);
  });

  it('expands sustainable review capacity when reallocated review hours are added under intervention', () => {
    const base = getPresetById('steady-design-drawings').inputs;
    const withReallocation = {
      ...base,
      extraReviewHoursPerWeek: 10,
    };
    const baselineRegime = computeAnalyticalRegime(withReallocation, false);
    const interventionRegime = computeAnalyticalRegime(withReallocation, true);

    expect(baselineRegime.totalAvailableReviewHoursPerWeek).toBe(20);
    expect(interventionRegime.totalAvailableReviewHoursPerWeek).toBe(30);
    expect(interventionRegime.offeredLoadRho).toBeCloseTo(
      baselineRegime.offeredLoadRho * (20 / 30),
      8,
    );
  });
});
