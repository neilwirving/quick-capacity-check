import { describe, expect, it } from 'vitest';
import { compareBaselineAndIntervention, simulateScenario } from '../desSimulator';
import { getPresetById } from '../presets';
import { diagnoseConstraint } from '../tocDiagnosis';

describe('Discrete-Event Simulator invariants', () => {
  it('is 100% deterministic under a fixed seed', () => {
    const inputs = getPresetById('rfi-submittal-pool').inputs;
    const runA = simulateScenario(inputs, true, 16, 42071);
    const runB = simulateScenario(inputs, true, 16, 42071);
    expect(runA.elapsedDaysP50).toBe(runB.elapsedDaysP50);
    expect(runA.elapsedDaysP90).toBe(runB.elapsedDaysP90);
    expect(runA.unfinishedEndCases).toBe(runB.unfinishedEndCases);
  });

  it('shows AI drafting speedup alone saves authoring hours without clearing review overload', () => {
    const surge = getPresetById('ai-surge-overload').inputs;
    const comp = compareBaselineAndIntervention(surge);
    // Even with 55% faster drafting per item, doubling volume pushes offered load well over 1.0
    expect(comp.intervention.analytical.regime).toBe('overload');
    expect(comp.intervention.unfinishedEndCases).toBeGreaterThan(comp.baseline.unfinishedEndCases);
    const diag = diagnoseConstraint(surge, comp, 'synthetic');
    expect(diag.constraintClass).toBe('ASSURANCE_OVERLOAD');
  });

  it('tracks displaced external backlog explicitly when admission cap is enabled', () => {
    const surge = {
      ...getPresetById('ai-surge-overload').inputs,
      admissionCapPerWeek: 8,
    };
    const comp = compareBaselineAndIntervention(surge);
    expect(comp.intervention.analytical.displacedArrivalsPerWeek).toBeGreaterThan(5);
    expect(comp.intervention.deferredEndCases).toBeGreaterThan(40);
    const diag = diagnoseConstraint(surge, comp, 'synthetic');
    expect(diag.constraintClass).toBe('ADMISSION_DISPLACEMENT');
  });

  it('supports counter-evidence path: pre-screen + triage can relieve queue congestion', () => {
    const rams = getPresetById('rams-safety-review').inputs;
    const overloaded = compareBaselineAndIntervention({
      ...rams,
      aiInducedVolumePct: 30,
      preScreenReworkReductionPct: 0,
      triageReviewReductionPct: 0,
    });
    const relieved = compareBaselineAndIntervention({
      ...rams,
      aiInducedVolumePct: 30,
      preScreenReworkReductionPct: 60,
      triageReviewReductionPct: 35,
    });
    expect(relieved.intervention.analytical.offeredLoadRho).toBeLessThan(
      overloaded.intervention.analytical.offeredLoadRho,
    );
    expect(relieved.intervention.elapsedDaysP90).toBeLessThan(
      overloaded.intervention.elapsedDaysP90,
    );
  });

  it('relieves backlog and p90 tail latency when saved hours are reallocated into checking', () => {
    const base = getPresetById('steady-design-drawings').inputs;
    const draftingOnly = compareBaselineAndIntervention({
      ...base,
      aiDraftingReductionPct: 50,
      aiInducedVolumePct: 25,
      extraReviewHoursPerWeek: 0,
    });
    const reinvested = compareBaselineAndIntervention({
      ...base,
      aiDraftingReductionPct: 50,
      aiInducedVolumePct: 25,
      extraReviewHoursPerWeek: 10,
    });

    expect(reinvested.intervention.analytical.offeredLoadRho).toBeLessThan(
      draftingOnly.intervention.analytical.offeredLoadRho,
    );
    expect(reinvested.intervention.elapsedDaysP90).toBeLessThan(
      draftingOnly.intervention.elapsedDaysP90,
    );
    expect(reinvested.intervention.unfinishedEndCases).toBeLessThan(
      draftingOnly.intervention.unfinishedEndCases,
    );
  });
});
