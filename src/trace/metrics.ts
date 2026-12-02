import { computeFiniteWindowOccupancy, WORKING_DAYS_PER_WEEK } from '../engine/analytical';
import { percentile } from '../engine/desSimulator';
import type { SimulatorInputs } from '../engine/types';
import type {
  DataQualityIssue,
  NormalizedTraceCase,
  TraceAnalysisResult,
  TraceDiagnosis,
  TraceInputFormat,
} from './schema';

const MS_PER_DAY = 86_400_000;

function meanOf(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function deriveTraceDiagnosis(params: {
  totalCases: number;
  openCases: number;
  returnedOpenCases: number;
  firstPassAcceptancePct: number;
  meanProductionDays: number;
  meanQueueWaitDays: number;
  meanActiveReviewDays: number;
  meanReworkDays: number;
  elapsedDaysP50: number;
  elapsedDaysP90: number;
}): TraceDiagnosis {
  const {
    totalCases,
    openCases,
    returnedOpenCases,
    firstPassAcceptancePct,
    meanProductionDays,
    meanQueueWaitDays,
    meanActiveReviewDays,
    meanReworkDays,
    elapsedDaysP50,
    elapsedDaysP90,
  } = params;

  const openShare = totalCases > 0 ? openCases / totalCases : 0;
  const stageTotal = Math.max(
    0.1,
    meanProductionDays + meanQueueWaitDays + meanActiveReviewDays + meanReworkDays,
  );
  const queueShare = meanQueueWaitDays / stageTotal;
  const reworkShare = meanReworkDays / stageTotal;
  const prodShare = meanProductionDays / stageTotal;

  if (openShare >= 0.3) {
    return {
      constraintClass: 'TRACE_OPEN_BACKLOG_RISK',
      headline: 'Large Unfinished Backlog Sitting Inside the Window',
      summary: `${openCases} of ${totalCases} traced items (${Math.round(openShare * 100)}%) remain open or returned at window close${returnedOpenCases > 0 ? `, including ${returnedOpenCases} stuck in rework` : ''}. Speeding up drafting will enlarge this unfinished backlog unless checking clearance increases.`,
      severity: 'critical',
      dominantStage: 'Open Backlog',
    };
  }

  if (queueShare >= 0.42 && meanQueueWaitDays >= 2.0) {
    return {
      constraintClass: 'TRACE_REVIEW_QUEUE_DOMINANT',
      headline: 'Review Inbox Wait Is the Largest Share of Elapsed Time',
      summary: `Submitted items sit waiting an average of ${meanQueueWaitDays.toFixed(1)} calendar days before checking even starts (${Math.round(queueShare * 100)}% of tracked stage time), compared with ${meanProductionDays.toFixed(1)} days in preparation. Target review triage, batch smoothing, or checking capacity before buying drafting tools.`,
      severity: 'caution',
      dominantStage: 'Review Queue',
    };
  }

  if (firstPassAcceptancePct < 75 || reworkShare >= 0.3) {
    return {
      constraintClass: 'TRACE_REWORK_DOMINANT',
      headline: 'Rework Loops & Low First-Pass Acceptance Are Driving Tail Delays',
      summary: `Only ${firstPassAcceptancePct.toFixed(0)}% of accepted items cleared on the first review, stretching p90 turnaround to ${elapsedDaysP90.toFixed(1)} calendar days (vs ${elapsedDaysP50.toFixed(1)}d median). Pre-submission quality checks will relieve reviewers faster than quicker drafting.`,
      severity: 'caution',
      dominantStage: 'Rework Loop',
    };
  }

  if (prodShare >= 0.48) {
    return {
      constraintClass: 'TRACE_PRODUCTION_DOMINANT',
      headline: 'Drafting & Preparation Dominates Observed Cycle Time',
      summary: `Preparation accounts for ${Math.round(prodShare * 100)}% (${meanProductionDays.toFixed(1)} days) of observed stage time while first-pass acceptance is ${firstPassAcceptancePct.toFixed(0)}%. Bounded AI drafting can shorten turnaround here—provided review capacity absorbs any extra volume.`,
      severity: 'healthy',
      dominantStage: 'Drafting / Prep',
    };
  }

  return {
    constraintClass: 'TRACE_BALANCED',
    headline: 'Mixed Cycle Time — Stress-Test Interventions in Mode A',
    summary: `Accepted items clear in ${elapsedDaysP50.toFixed(1)} days median (${elapsedDaysP90.toFixed(1)}d p90) with ${firstPassAcceptancePct.toFixed(0)}% first-pass acceptance and ${openCases} item(s) still open. Seed Mode A below with your team's reviewer hours to test where AI helps most.`,
    severity: 'healthy',
    dominantStage: 'Balanced',
  };
}

export function analyzeTraceCases(
  cases: NormalizedTraceCase[],
  initialIssues: DataQualityIssue[],
  meta: {
    sourceLabel: string;
    isSynthetic: boolean;
    detectedFormat: TraceInputFormat;
  },
): TraceAnalysisResult {
  const qualityIssues: DataQualityIssue[] = [...initialIssues];

  if (cases.length === 0) {
    const nowIso = new Date().toISOString().slice(0, 10);
    return {
      sourceLabel: meta.sourceLabel,
      isSynthetic: meta.isSynthetic,
      detectedFormat: meta.detectedFormat,
      totalCases: 0,
      acceptedCases: 0,
      openCases: 0,
      returnedOpenCases: 0,
      cancelledCases: 0,
      massBalance: {
        windowStartIso: nowIso,
        windowEndIso: nowIso,
        windowDays: 0,
        openAtStart: 0,
        admittedInWindow: 0,
        exitsAccepted: 0,
        exitsCancelled: 0,
        openAtEnd: 0,
        conservationBalanced: true,
        conservationDelta: 0,
      },
      littleAreaItemDays: 0,
      littleMeanWip: 0,
      littleArrivalRatePerWeek: 0,
      littleMeanResidenceDays: 0,
      naiveCompletedMeanDays: 0,
      censoringGapDays: 0,
      elapsedDaysP50: 0,
      elapsedDaysP75: 0,
      elapsedDaysP90: 0,
      elapsedDaysMean: 0,
      meanProductionDays: 0,
      meanQueueWaitDays: 0,
      meanActiveReviewDays: 0,
      meanReworkDays: 0,
      activeCaseFlowEfficiencyPct: null,
      meanAuthorMinutes: null,
      meanReviewerMinutes: null,
      firstPassAcceptancePct: 0,
      meanVisitsPerAcceptedCase: 0,
      reworkCaseSharePct: 0,
      acceptedThroughputPerWeek: 0,
      diagnosis: {
        constraintClass: 'TRACE_BALANCED',
        headline: 'No Traceable Cases Found',
        summary: 'Check that your file has at least one parseable date column mapped.',
        severity: 'caution',
        dominantStage: 'Balanced',
      },
      ageingBuckets: [],
      disciplineSummary: [],
      qualityIssues,
      cases: [],
    };
  }

  // Determine observation window [windowStartMs, windowEndMs]
  let minMs = Infinity;
  let maxMs = -Infinity;
  for (const c of cases) {
    const timestamps = [
      c.requestMs,
      c.firstSubmittedMs,
      c.reviewStartedMs,
      c.approvedReleasedMs,
      c.cancelledMs,
    ].filter((v): v is number => v !== null);
    for (const ts of timestamps) {
      if (ts < minMs) minMs = ts;
      if (ts > maxMs) maxMs = ts;
    }
  }

  // Extend window end by 1 day if all timestamps sit on same day
  const windowStartMs = minMs;
  const windowEndMs = maxMs > minMs ? maxMs : minMs + MS_PER_DAY;
  const windowDays = (windowEndMs - windowStartMs) / MS_PER_DAY;
  const windowWeeks = Math.max(1 / 7, windowDays / 7);

  const accepted = cases.filter((c) => c.status === 'accepted');
  const cancelled = cases.filter((c) => c.status === 'cancelled');
  const openAll = cases.filter((c) => c.status === 'open' || c.status === 'returned');
  const returnedOpen = cases.filter((c) => c.status === 'returned');

  // Conservation mass balance: open_end = open_start + admitted - exits
  const openAtStart = 0;
  const admittedInWindow = cases.length;
  const exitsAccepted = accepted.length;
  const exitsCancelled = cancelled.length;
  const openAtEnd = openAll.length;
  const expectedOpenAtEnd = openAtStart + admittedInWindow - exitsAccepted - exitsCancelled;
  const conservationDelta = openAtEnd - expectedOpenAtEnd;

  // Finite-window Little occupancy accounting (includes open/censored partial intervals!)
  const intervalsDays = cases.map((c) => {
    const startDay = (c.requestMs - windowStartMs) / MS_PER_DAY;
    const endMs =
      c.status === 'accepted'
        ? c.approvedReleasedMs
        : c.status === 'cancelled'
          ? c.cancelledMs
          : null;
    const endDay = endMs !== null ? (endMs - windowStartMs) / MS_PER_DAY : null;
    return { start: startDay, end: endDay };
  });

  const occupancy = computeFiniteWindowOccupancy(intervalsDays, 0, windowDays);

  // Accepted-case elapsed cycle times (calendar days)
  const acceptedElapsedDays = accepted
    .filter((c) => c.approvedReleasedMs !== null && c.approvedReleasedMs >= c.requestMs)
    .map((c) => ((c.approvedReleasedMs as number) - c.requestMs) / MS_PER_DAY)
    .sort((a, b) => a - b);

  const naiveCompletedMeanDays = meanOf(acceptedElapsedDays);
  const censoringGapDays = occupancy.meanResidenceTime - naiveCompletedMeanDays;

  if (openAll.length > 0) {
    qualityIssues.push({
      severity: 'info',
      code: 'RIGHT_CENSORED_CASES',
      message: `${openAll.length} case(s) remain open/unfinished at window end (${new Date(windowEndMs).toISOString().slice(0, 10)}). They are retained in finite-window occupancy accounting rather than dropped.`,
      affectedCaseIds: openAll.map((c) => c.caseId),
    });
  }

  if (cases.length < 20) {
    qualityIssues.push({
      severity: 'info',
      code: 'SMALL_DIAGNOSTIC_SAMPLE',
      message: `Trace contains ${cases.length} case(s). Aim for 20–30 consecutive comparable cases as a practical baseline diagnostic (descriptive snapshot, not a statistical trial).`,
      affectedCaseIds: [],
    });
  }

  // Stage averages
  const prodVals = cases.map((c) => c.productionDays).filter((v): v is number => v !== null && v >= 0);
  const waitVals = cases.map((c) => c.queueWaitDays).filter((v): v is number => v !== null && v >= 0);
  const reworkVals = accepted
    .map((c) => c.reworkWaitDays)
    .filter((v): v is number => v !== null && v >= 0);

  const authorMins = cases
    .map((c) => c.activeAuthorMinutes)
    .filter((v): v is number => v !== null && v > 0);
  const reviewerMins = cases
    .map((c) => c.activeReviewerMinutes)
    .filter((v): v is number => v !== null && v > 0);

  const meanProductionDays = meanOf(prodVals);
  const meanQueueWaitDays = meanOf(waitVals);
  const meanReviewerDays = reviewerMins.length > 0 ? meanOf(reviewerMins) / (8 * 60) : 0.25;
  const meanReworkDays = meanOf(reworkVals);

  // Flow efficiency across accepted cases that have active elapsed duration
  const efficiencySamples: number[] = [];
  for (const c of accepted) {
    if (c.approvedReleasedMs !== null && c.activeCaseElapsedDays !== null && c.activeCaseElapsedDays > 0) {
      const elapsed = Math.max(0.1, (c.approvedReleasedMs - c.requestMs) / MS_PER_DAY);
      efficiencySamples.push(Math.min(100, (c.activeCaseElapsedDays / elapsed) * 100));
    }
  }
  const activeCaseFlowEfficiencyPct =
    efficiencySamples.length > 0 ? meanOf(efficiencySamples) : null;

  // Quality & Rework metrics
  const firstPassAccepted = accepted.filter((c) => c.reworkCycles === 0).length;
  const firstPassAcceptancePct =
    accepted.length > 0 ? (firstPassAccepted / accepted.length) * 100 : 0;
  const meanVisitsPerAcceptedCase =
    accepted.length > 0 ? meanOf(accepted.map((c) => Math.max(1, c.reviewVisits))) : 1;
  const casesWithRework = cases.filter((c) => c.reworkCycles > 0).length;
  const reworkCaseSharePct = (casesWithRework / cases.length) * 100;

  // Open-case ageing buckets
  const buckets = [
    { label: '0–7 days', min: 0, max: 7, count: 0 },
    { label: '8–14 days', min: 7, max: 14, count: 0 },
    { label: '15–28 days', min: 14, max: 28, count: 0 },
    { label: '29+ days', min: 28, max: Infinity, count: 0 },
  ];

  for (const c of openAll) {
    const ageDays = Math.max(0, (windowEndMs - c.requestMs) / MS_PER_DAY);
    const b = buckets.find((bk) => ageDays >= bk.min && ageDays <= bk.max) ?? buckets[buckets.length - 1];
    b.count += 1;
  }

  const ageingBuckets = buckets.map((b) => ({
    label: b.label,
    count: b.count,
    pct: openAll.length > 0 ? (b.count / openAll.length) * 100 : 0,
  }));

  // Discipline summary
  const byDiscipline = new Map<string, NormalizedTraceCase[]>();
  for (const c of cases) {
    const list = byDiscipline.get(c.discipline) ?? [];
    list.push(c);
    byDiscipline.set(c.discipline, list);
  }

  const disciplineSummary = Array.from(byDiscipline.entries())
    .map(([discipline, list]) => {
      const acc = list.filter((c) => c.status === 'accepted' && c.approvedReleasedMs !== null);
      const durations = acc
        .map((c) => ((c.approvedReleasedMs as number) - c.requestMs) / MS_PER_DAY)
        .sort((a, b) => a - b);
      const fp = acc.filter((c) => c.reworkCycles === 0).length;
      return {
        discipline,
        total: list.length,
        accepted: acc.length,
        medianDays: percentile(durations, 50),
        firstPassPct: acc.length > 0 ? (fp / acc.length) * 100 : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  const elapsedDaysP50 = percentile(acceptedElapsedDays, 50);
  const elapsedDaysP75 = percentile(acceptedElapsedDays, 75);
  const elapsedDaysP90 = percentile(acceptedElapsedDays, 90);

  const diagnosis = deriveTraceDiagnosis({
    totalCases: cases.length,
    openCases: openAll.length,
    returnedOpenCases: returnedOpen.length,
    firstPassAcceptancePct,
    meanProductionDays,
    meanQueueWaitDays,
    meanActiveReviewDays: meanReviewerDays,
    meanReworkDays,
    elapsedDaysP50,
    elapsedDaysP90,
  });

  return {
    sourceLabel: meta.sourceLabel,
    isSynthetic: meta.isSynthetic,
    detectedFormat: meta.detectedFormat,
    totalCases: cases.length,
    acceptedCases: accepted.length,
    openCases: openAll.length,
    returnedOpenCases: returnedOpen.length,
    cancelledCases: cancelled.length,
    massBalance: {
      windowStartIso: new Date(windowStartMs).toISOString().slice(0, 10),
      windowEndIso: new Date(windowEndMs).toISOString().slice(0, 10),
      windowDays,
      openAtStart,
      admittedInWindow,
      exitsAccepted,
      exitsCancelled,
      openAtEnd,
      conservationBalanced: conservationDelta === 0,
      conservationDelta,
    },
    littleAreaItemDays: occupancy.areaItemTime,
    littleMeanWip: occupancy.meanWip,
    littleArrivalRatePerWeek: occupancy.arrivalRate * 7,
    littleMeanResidenceDays: occupancy.meanResidenceTime,
    naiveCompletedMeanDays,
    censoringGapDays,
    elapsedDaysP50,
    elapsedDaysP75,
    elapsedDaysP90,
    elapsedDaysMean: naiveCompletedMeanDays,
    meanProductionDays,
    meanQueueWaitDays,
    meanActiveReviewDays: meanReviewerDays,
    meanReworkDays,
    activeCaseFlowEfficiencyPct,
    meanAuthorMinutes: authorMins.length > 0 ? meanOf(authorMins) : null,
    meanReviewerMinutes: reviewerMins.length > 0 ? meanOf(reviewerMins) : null,
    firstPassAcceptancePct,
    meanVisitsPerAcceptedCase,
    reworkCaseSharePct,
    acceptedThroughputPerWeek: accepted.length / windowWeeks,
    diagnosis,
    ageingBuckets,
    disciplineSummary,
    qualityIssues,
    cases,
  };
}

export interface TraceReviewerCalibration {
  reviewerCount: number;
  availableReviewHoursPerWeek: number;
  reviewHoursPerItem: number;
}

/**
 * Provides transparent starting reviewer capacity defaults derived from a trace,
 * which the user can inspect and confirm before seeding Mode A.
 */
export function estimateTraceReviewerCalibration(
  trace: TraceAnalysisResult,
): TraceReviewerCalibration {
  const arrivalRatePerWeek = Math.max(1, Number(trace.littleArrivalRatePerWeek.toFixed(1)));
  const reviewHoursPerItem =
    trace.meanReviewerMinutes !== null
      ? Math.max(0.25, Number((trace.meanReviewerMinutes / 60).toFixed(2)))
      : 1.5;
  const firstPass = Math.min(
    0.98,
    Math.max(0.25, Number((trace.firstPassAcceptancePct / 100).toFixed(2))),
  );
  const visits = 1 + (1 - firstPass) / Math.max(0.15, firstPass);
  const demandedHoursPerWeek = arrivalRatePerWeek * reviewHoursPerItem * (1 + (visits - 1) * 0.65);
  const impliedUtilTarget = trace.openCases / Math.max(1, trace.totalCases) > 0.15 ? 0.92 : 0.78;
  const totalAvailHours = Math.max(6, Math.round(demandedHoursPerWeek / impliedUtilTarget));
  const reviewerCount = Math.min(8, Math.max(1, totalAvailHours > 24 ? 2 : 1));
  const availableReviewHoursPerWeek = Math.min(
    36,
    Math.max(4, Math.round(totalAvailHours / reviewerCount)),
  );

  return {
    reviewerCount,
    availableReviewHoursPerWeek,
    reviewHoursPerItem,
  };
}

/**
 * Converts a local Mode B trace analysis into Mode A SimulatorInputs so the user
 * can immediately stress-test AI drafting vs pre-screen vs triage on their own rates.
 */
export function traceToSimulatorInputs(
  trace: TraceAnalysisResult,
  calibration?: Partial<TraceReviewerCalibration>,
): SimulatorInputs {
  const arrivalRatePerWeek = Math.max(1, Number(trace.littleArrivalRatePerWeek.toFixed(1)));
  const prodHours =
    trace.meanAuthorMinutes !== null
      ? Math.max(0.5, Number((trace.meanAuthorMinutes / 60).toFixed(1)))
      : Math.max(1, Number((trace.meanProductionDays * 2.5).toFixed(1)));

  const defaults = estimateTraceReviewerCalibration(trace);
  const reviewHours = calibration?.reviewHoursPerItem ?? defaults.reviewHoursPerItem;
  const reviewerCount = Math.min(8, Math.max(1, Math.round(calibration?.reviewerCount ?? defaults.reviewerCount)));
  const availableReviewHoursPerWeek = Math.min(
    36,
    Math.max(4, Math.round(calibration?.availableReviewHoursPerWeek ?? defaults.availableReviewHoursPerWeek)),
  );

  const firstPass = Math.min(
    0.98,
    Math.max(0.25, Number((trace.firstPassAcceptancePct / 100).toFixed(2))),
  );

  return {
    workflowName: `${trace.sourceLabel} (Seeded from Trace)`,
    presetId: 'custom-trace',
    arrivalRatePerWeek,
    productionHoursPerItem: prodHours,
    reviewHoursPerItem: reviewHours,
    reviewerCount,
    availableReviewHoursPerWeek,
    firstPassAcceptanceRate: firstPass,
    reworkReviewFactor: 0.65,
    reworkCorrectionHours: Math.max(0.5, Number((prodHours * 0.45).toFixed(1))),
    reworkTurnaroundDays: Math.max(
      1,
      Number(((trace.meanReworkDays || 3) * (WORKING_DAYS_PER_WEEK / 7)).toFixed(1)),
    ),
    arrivalCv: 1.0,
    serviceCv: 1.1,
    aiDraftingReductionPct: 50,
    aiInducedVolumePct: 20,
    preScreenReworkReductionPct: 0,
    triageReviewReductionPct: 0,
    extraReviewHoursPerWeek: 0,
    admissionCapPerWeek: null,
    horizonWeeks: 12,
    currency: 'GBP',
    producerHourlyRate: null,
    reviewerHourlyRate: null,
  };
}
