import { SHOW_TRACE_ANALYSER } from '../features';
import type { SimulationComparison, SimulatorInputs, TocDiagnosis } from './types';

export function diagnoseConstraint(
  inputs: SimulatorInputs,
  comparison: SimulationComparison,
  dataSource: 'synthetic' | 'trace-seeded',
): TocDiagnosis {
  const { intervention, deltas } = comparison;
  const { analytical, stageBreakdown } = intervention;

  const epistemicBoundary =
    dataSource === 'synthetic'
      ? 'Synthetic conditional model based on user-supplied parameters. Validates flow mechanics under stated assumptions; does not establish construction-wide ROI or observed site performance.'
      : 'Seeded from your local workflow trace rates and modelled forward via discrete-event simulation. Treat as a structured operational hypothesis to verify with a bounded before/after test.';

  const reworkShare =
    stageBreakdown.totalElapsedDays > 0
      ? stageBreakdown.reworkDays / stageBreakdown.totalElapsedDays
      : 0;
  const waitShare =
    stageBreakdown.totalElapsedDays > 0
      ? stageBreakdown.queueWaitDays / stageBreakdown.totalElapsedDays
      : 0;
  const prodShare =
    stageBreakdown.totalElapsedDays > 0
      ? stageBreakdown.productionDays / stageBreakdown.totalElapsedDays
      : 0;

  // 1. Overload regime (ρ >= 1.0)
  if (analytical.regime === 'overload') {
    const returnAmplifies = analytical.effectiveReturnRate >= 0.2;
    return {
      constraintClass: 'ASSURANCE_OVERLOAD',
      headline: 'Review & Assurance Overload — Queue Is Growing Without Bound',
      summary: `Offered review load is ${(analytical.offeredLoadRho * 100).toFixed(0)}% of available checking capacity (${analytical.admittedArrivalsPerWeek.toFixed(1)} admitted/wk vs ${analytical.reviewCapacityCasesPerWeek.toFixed(1)}/wk sustainable clearance). Unfinished work expands by ~${analytical.weeklyBacklogGrowthCases.toFixed(1)} cases/week. Faster AI drafting alone will lengthen waiting times, not accelerate accepted releases.`,
      severity: 'critical',
      dominantCapacity: 'Assurance',
      focusingSteps: [
        {
          step: '1. Identify',
          guidance: `The binding constraint is review/assurance capacity (${inputs.reviewerCount} reviewer${inputs.reviewerCount > 1 ? 's' : ''} × ${inputs.availableReviewHoursPerWeek} hrs/wk),${returnAmplifies ? ` compounded by a ${(analytical.effectiveReturnRate * 100).toFixed(0)}% return/rework rate.` : '.'}`,
        },
        {
          step: '2. Exploit',
          guidance:
            'Protect scarce checker hours immediately: block incomplete submissions via a pre-submission completeness gate and remove administrative formatting/routing work from senior reviewers.',
        },
        {
          step: '3. Subordinate',
          guidance:
            'Do not let AI drafting generate unconstrained submission volume or speculative options. Gate what enters the review queue and explicitly track any deferred requests outside the boundary.',
        },
        {
          step: '4. Elevate',
          guidance:
            'Test bounded pre-screen checks to raise first-pass acceptance, introduce risk-tiered triage (routing routine checks away from scarce signatories), or reallocate checking hours from production savings.',
        },
        {
          step: '5. Reassess',
          guidance:
            'Once offered load drops below 80% and backlog stabilises, trace the next constraint—often client approval authority, design interfaces, or physical site readiness.',
        },
      ],
      counterEvidenceChecks: [
        'Can deterministic rules or bounded AI pre-screening scale checking without missing substantive safety/commercial defects?',
        'If you add an admission cap, does the displaced external queue simply move the delay upstream?',
        'Even if checking clears, does downstream client approval authority or site access still hold up physical use?',
      ],
      epistemicBoundary,
    };
  }

  // 2. Admission Displacement (cap hides demand outside boundary)
  if (analytical.displacedArrivalsPerWeek > 0.25) {
    return {
      constraintClass: 'ADMISSION_DISPLACEMENT',
      headline: 'Admission Gate Stabilises Internal WIP — But Displaces Demand Upstream',
      summary: `Your admission cap of ${inputs.admissionCapPerWeek}/week keeps internal review load at ${(analytical.offeredLoadRho * 100).toFixed(0)}%, but defers ${analytical.displacedArrivalsPerWeek.toFixed(1)} offered items/week (~${intervention.deferredEndCases.toFixed(0)} deferred over ${inputs.horizonWeeks} weeks). Internal cycle time looks cleaner while unmet demand accumulates outside the review boundary.`,
      severity: 'caution',
      dominantCapacity: 'Authority / Gate',
      focusingSteps: [
        {
          step: '1. Identify',
          guidance:
            'The active constraint sits at the intake/admission boundary: offered demand exceeds the admitted WIP cap.',
        },
        {
          step: '2. Exploit',
          guidance:
            'Apply explicit priority rules (critical-path dependency and risk class) rather than first-come-first-served so scarce review slots serve decisions that unblock physical delivery.',
        },
        {
          step: '3. Subordinate',
          guidance:
            'Report deferred/rejected items alongside internal WIP. Never claim faster turnaround by excluding items waiting for admission.',
        },
        {
          step: '4. Elevate',
          guidance:
            'Distinguish genuine delivery requirements from AI-induced option inflation; lift checking throughput via pre-screen quality checks or triage before expanding intake.',
        },
        {
          step: '5. Reassess',
          guidance:
            'Measure full request-to-usable-release elapsed time including pre-admission waiting before declaring a throughput gain.',
        },
      ],
      counterEvidenceChecks: [
        'Are the deferred items genuinely low-value speculative options that should be eliminated rather than queued?',
        'Does batching or prioritisation starve lower-priority packages until they become critical-path blockers?',
      ],
      epistemicBoundary,
    };
  }

  // 3. Rework-Amplified Queue
  if (analytical.effectiveReturnRate >= 0.22 && (reworkShare >= 0.22 || analytical.offeredLoadRho >= 0.7)) {
    return {
      constraintClass: 'REWORK_AMPLIFIED_QUEUE',
      headline: 'Rework Loops Are Consuming Scarce Review & Elapsed Time',
      summary: `A ${(analytical.effectiveReturnRate * 100).toFixed(0)}% return rate forces an average of ${analytical.expectedVisitsPerAdmittedCase.toFixed(2)} review visits per accepted item, driving ${stageBreakdown.reworkDays.toFixed(1)} working days of rework turnaround and inflating reviewer load to ${(analytical.offeredLoadRho * 100).toFixed(0)}%.`,
      severity: 'caution',
      dominantCapacity: 'Judgement / Rework',
      focusingSteps: [
        {
          step: '1. Identify',
          guidance:
            'First-pass quality failures and missing upstream context are recycling work through the same constrained reviewers.',
        },
        {
          step: '2. Exploit',
          guidance:
            'Audit the top 3 recurring return reasons across 20–30 recent cases and turn them into mandatory pre-submission context checks.',
        },
        {
          step: '3. Subordinate',
          guidance:
            'Use AI to surface missing requirements, assumptions and unresolved conflicts *before* submission—not to generate plausible prose that hides gaps ("AI slop").',
        },
        {
          step: '4. Elevate',
          guidance:
            'Feed recurring reviewer comments back into the standard brief and source context so first-pass acceptance rises above 85%.',
        },
        {
          step: '5. Reassess',
          guidance:
            'Track defect escape alongside first-pass acceptance to ensure higher pass rates reflect genuine quality, not rubber-stamping.',
        },
      ],
      counterEvidenceChecks: [
        'Are returns caused by producer quality defects, or by ambiguous/changing client information requirements?',
        'Would earlier informal alignment between preparer and reviewer beat automated pre-screening?',
      ],
      epistemicBoundary,
    };
  }

  // 4. Near-Saturation Assurance Queue (80% <= load < 100%)
  if (analytical.regime === 'near-saturation') {
    return {
      constraintClass: 'ASSURANCE_NEAR_SATURATION',
      headline: 'Near-Saturation Knee — Small Volume Spikes Trigger Steep Wait Times',
      summary: `Offered review load is ${(analytical.offeredLoadRho * 100).toFixed(0)}% (p50 ${intervention.elapsedDaysP50.toFixed(1)}d, p90 ${intervention.elapsedDaysP90.toFixed(1)}d). Above 80% load, queue waiting climbs sharply rather than linearly: even a modest AI-driven submission lift pushes this workflow into overload.`,
      severity: 'caution',
      dominantCapacity: 'Assurance',
      focusingSteps: [
        {
          step: '1. Identify',
          guidance: `Reviewers operate on the steep knee of the utilisation curve (${(analytical.offeredLoadRho * 100).toFixed(0)}% offered load), making queue wait (${stageBreakdown.queueWaitDays.toFixed(1)}d) sensitive to small surges.`,
        },
        {
          step: '2. Exploit',
          guidance:
            'Smooth batch arrivals (smaller, steadier submissions rather than Friday-afternoon dumps) and protect dedicated checking blocks from ad-hoc interruptions.',
        },
        {
          step: '3. Subordinate',
          guidance:
            'Avoid using AI to multiply submitted alternatives until buffer checking capacity exists; keep weekly submission cadence steady.',
        },
        {
          step: '4. Elevate',
          guidance:
            'Test hybrid pre-checking (deterministic completeness rules + targeted human judgement) or redirect a slice of saved production time into structured peer checking.',
        },
        {
          step: '5. Reassess',
          guidance:
            'Verify whether p90 tail latency actually falls without increasing missed defects or eroding junior skill formation.',
        },
      ],
      counterEvidenceChecks: [
        'Are reviewers genuinely dedicated for the stated hours/week, or does cross-project contention push real utilisation even higher?',
        'Could automated routing/triage lower waiting without adding headcount?',
      ],
      epistemicBoundary,
    };
  }

  // 5. High Variability Wait despite moderate utilisation
  if (waitShare >= 0.4 && (inputs.arrivalCv >= 1.15 || inputs.serviceCv >= 1.15)) {
    return {
      constraintClass: 'HIGH_VARIABILITY_WAIT',
      headline: 'Variability-Driven Queues — Bursty Arrivals & Uneven Packages Dominate Wait',
      summary: `Even at ${(analytical.offeredLoadRho * 100).toFixed(0)}% review load, queue waiting accounts for ${(waitShare * 100).toFixed(0)}% of elapsed cycle time because bursty arrivals and uneven package sizes (volatility ${inputs.arrivalCv.toFixed(1)}) create periodic pile-ups.`,
      severity: 'caution',
      dominantCapacity: 'Assurance',
      focusingSteps: [
        {
          step: '1. Identify',
          guidance:
            'Queueing delay is driven as much by batching and package-size variance as by average workload.',
        },
        {
          step: '2. Exploit',
          guidance:
            'Split oversized multi-discipline packages into comparable, independently checkable sub-packages and agree steady submission cadences.',
        },
        {
          step: '3. Subordinate',
          guidance:
            'Standardise intake metadata and risk tiering so routine items do not sit behind complex, ambiguous submissions.',
        },
        {
          step: '4. Elevate',
          guidance:
            'Use AI assistance to normalise submission structure and flag missing cross-references before packages enter review.',
        },
        {
          step: '5. Reassess',
          guidance:
            'Compare p90 tail latency before and after batch-size reduction; watch out for extra handoff/setup costs.',
        },
      ],
      counterEvidenceChecks: [
        'Do smaller batches add coordination or contractual submission overhead that offsets the wait reduction?',
      ],
      epistemicBoundary,
    };
  }

  // 6. Production-Bound (ready work is scarce; AI drafting genuinely helps!)
  if (prodShare >= 0.45 && analytical.offeredLoadRho < 0.72) {
    return {
      constraintClass: 'PRODUCTION_BOUND',
      headline: 'Production-Bound Workflow — Bounded AI Drafting Can Improve Whole-Cycle Time',
      summary: `Review load sits comfortably at ${(analytical.offeredLoadRho * 100).toFixed(0)}% while preparation accounts for ${(prodShare * 100).toFixed(0)}% of elapsed time. Here, bounded AI production genuinely shortens elapsed release (${deltas.elapsedP50ChangePct <= 0 ? `${Math.abs(deltas.elapsedP50ChangePct).toFixed(0)}% faster p50` : 'check intervention sliders'}) provided quality holds.`,
      severity: 'healthy',
      dominantCapacity: 'Production',
      focusingSteps: [
        {
          step: '1. Identify',
          guidance:
            'Authoring/preparation is currently the largest share of elapsed time; review capacity has genuine headroom.',
        },
        {
          step: '2. Exploit',
          guidance:
            'Deploy bounded AI drafting over curated, approved project context (standards, constraints, prior decisions) to compress preparation effort.',
        },
        {
          step: '3. Subordinate',
          guidance:
            'Instrument first-pass acceptance and reviewer minutes during rollout so faster drafting does not quietly drop quality or flood checkers.',
        },
        {
          step: '4. Elevate',
          guidance:
            'Standardise reusable templates and deterministic checks alongside AI generation so gains compound across projects.',
        },
        {
          step: '5. Reassess',
          guidance:
            'Watch where the constraint migrates next—once production shrinks, check whether reviewer load crosses 80% or downstream approvals bind.',
        },
      ],
      counterEvidenceChecks: [
        'Does AI assistance actually speed up experienced staff on your real project context, or add prompting/verification overhead?',
        'How will junior engineers develop judgement if routine drafting is heavily automated?',
      ],
      epistemicBoundary,
    };
  }

  // 7. Balanced Flow
  return {
    constraintClass: 'BALANCED_FLOW',
    headline: 'Balanced Workflow — Monitor Quality, Tail Latency & Next Downstream Dependency',
    summary: `Offered review load is ${(analytical.offeredLoadRho * 100).toFixed(0)}% with manageable p50 (${intervention.elapsedDaysP50.toFixed(1)}d) and p90 (${intervention.elapsedDaysP90.toFixed(1)}d) release times. Local AI effort savings (${deltas.authoringEffortSavedPct.toFixed(0)}%) should be verified against actual accepted-release outcomes.`,
    severity: 'healthy',
    dominantCapacity: 'Balanced',
    focusingSteps: [
      {
        step: '1. Identify',
        guidance: SHOW_TRACE_ANALYSER
          ? 'No single internal stage is severely overloaded under these inputs; trace 20–30 real consecutive cases in Mode B to verify actual waiting vs active work.'
          : 'No single internal stage is severely overloaded under these inputs; audit a sample of recent live cases to verify actual waiting time against active work.',
      },
      {
        step: '2. Exploit',
        guidance:
          'Keep submission standards crisp and prevent ad-hoc volume creep from eroding current headroom.',
      },
      {
        step: '3. Subordinate',
        guidance:
          'Align AI investments with downstream delivery milestones rather than isolated drafting metrics.',
      },
      {
        step: '4. Elevate',
        guidance:
          'Invest saved capacity in higher-value engineering judgement, constructability coordination, or context curation.',
      },
      {
        step: '5. Reassess',
        guidance:
          'Check whether the true bottleneck sits outside this workflow—in client decisions, statutory consents, procurement or physical site access.',
      },
    ],
    counterEvidenceChecks: [
      'Are actual calendar closures, cross-project reviewer duties, or missing external inputs hidden outside this model?',
    ],
    epistemicBoundary,
  };
}
