import {
  computeAnalyticalRegime,
  WORKING_DAYS_PER_WEEK,
  WORKING_HOURS_PER_DAY,
} from './analytical';
import type {
  SimulationComparison,
  SimulationRunSummary,
  SimulatorInputs,
  WeeklySnapshot,
} from './types';

/**
 * Mulberry32 deterministic PRNG so slider adjustments remain smooth,
 * reproducible, and allow Common Random Numbers between baseline & intervention.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Marsaglia-Tsang Gamma sampler matched to mean and coefficient of variation (cv).
 */
function samplePositiveWithCv(mean: number, cv: number, rng: () => number): number {
  if (mean <= 0) return 0;
  if (cv <= 0.05) return mean;
  if (Math.abs(cv - 1.0) < 0.02) {
    return -mean * Math.log(Math.max(1e-12, rng()));
  }

  const shape = 1 / (cv * cv);
  const scale = mean / shape;

  if (shape < 1) {
    const sample = sampleGammaShapeGe1(shape + 1, rng);
    const u = Math.max(1e-12, rng());
    return sample * Math.pow(u, 1 / shape) * scale;
  }

  return sampleGammaShapeGe1(shape, rng) * scale;
}

function sampleGammaShapeGe1(shape: number, rng: () => number): number {
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number;
    let v: number;
    do {
      x = sampleStandardNormal(rng);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rng();
    if (u < 1 - 0.0331 * x * x * x * x) {
      return d * v;
    }
    if (Math.log(Math.max(1e-12, u)) < 0.5 * x * x + d * (1 - v + Math.log(v))) {
      return d * v;
    }
  }
}

export function percentile(sortedValues: ReadonlyArray<number>, p: number): number {
  if (sortedValues.length === 0) return 0;
  const idx = (p / 100) * (sortedValues.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sortedValues[lower];
  return sortedValues[lower] + (sortedValues[upper] - sortedValues[lower]) * (idx - lower);
}

interface SimCase {
  id: number;
  requestTimeDays: number;
  productionDurationDays: number;
  firstSubmitDays: number;
  admitted: boolean;
  visits: number;
  queueWaitDays: number;
  activeReviewDays: number;
  reworkDays: number;
  acceptedTimeDays: number | null;
  state: 'production' | 'awaiting_first_review' | 'in_review' | 'in_rework' | 'accepted' | 'deferred';
  nextEventTimeDays: number;
}

interface SingleRepResult {
  completedCases: SimCase[];
  weeklySeries: WeeklySnapshot[];
  unfinishedEnd: number;
  deferredEnd: number;
  totalReviewerBusyHours: number;
  totalOfferedCount: number;
  totalReworkReturns: number;
  totalAcceptedCount: number;
}

function runSingleReplication(
  inputs: SimulatorInputs,
  applyInterventions: boolean,
  seed: number,
): SingleRepResult {
  const rng = createSeededRng(seed);
  const horizonWeeks = Math.max(4, Math.min(26, Math.round(inputs.horizonWeeks)));
  const horizonDays = horizonWeeks * WORKING_DAYS_PER_WEEK;

  const volumeMult = applyInterventions ? 1 + inputs.aiInducedVolumePct / 100 : 1;
  const offeredRatePerDay = Math.max(0.01, (inputs.arrivalRatePerWeek * volumeMult) / WORKING_DAYS_PER_WEEK);
  const meanInterarrivalDays = 1 / offeredRatePerDay;

  const prodMult = applyInterventions ? 1 - inputs.aiDraftingReductionPct / 100 : 1;
  const effectiveProdHours = Math.max(0.1, inputs.productionHoursPerItem * prodMult);
  const effectiveProdDays = effectiveProdHours / WORKING_HOURS_PER_DAY;

  const reviewMult = applyInterventions ? 1 - inputs.triageReviewReductionPct / 100 : 1;
  const effectiveReviewHours = Math.max(0.05, inputs.reviewHoursPerItem * reviewMult);

  const reviewers = Math.max(1, Math.round(inputs.reviewerCount));
  const extraReviewHours = applyInterventions ? Math.max(0, inputs.extraReviewHoursPerWeek || 0) : 0;
  const effectiveHoursPerReviewerPerWeek =
    inputs.availableReviewHoursPerWeek + extraReviewHours / reviewers;
  const reviewHoursPerDayPerReviewer = Math.max(
    0.25,
    effectiveHoursPerReviewerPerWeek / WORKING_DAYS_PER_WEEK,
  );
  const meanReviewDays = effectiveReviewHours / reviewHoursPerDayPerReviewer;

  const baseReturnRate = Math.min(0.85, Math.max(0, 1 - inputs.firstPassAcceptanceRate));
  const effectiveReturnRate = applyInterventions
    ? baseReturnRate * (1 - inputs.preScreenReworkReductionPct / 100)
    : baseReturnRate;

  const admissionCapPerWeek =
    applyInterventions && inputs.admissionCapPerWeek !== null && inputs.admissionCapPerWeek > 0
      ? inputs.admissionCapPerWeek
      : null;

  // Generate all offered arrivals over the horizon
  const cases: SimCase[] = [];
  let t = 0;
  let idCounter = 1;
  while (t < horizonDays) {
    const gap = samplePositiveWithCv(meanInterarrivalDays, inputs.arrivalCv, rng);
    t += gap;
    if (t >= horizonDays) break;

    const prodDur = samplePositiveWithCv(effectiveProdDays, 0.35, rng);
    const submitTime = t + prodDur;

    cases.push({
      id: idCounter++,
      requestTimeDays: t,
      productionDurationDays: prodDur,
      firstSubmitDays: submitTime,
      admitted: false,
      visits: 0,
      queueWaitDays: 0,
      activeReviewDays: 0,
      reworkDays: 0,
      acceptedTimeDays: null,
      state: 'production',
      nextEventTimeDays: submitTime,
    });
  }

  // Event-driven processing over [0, horizonDays]
  // Track reviewer server availability times (in working days)
  const reviewerFreeAt = new Array<number>(reviewers).fill(0);
  let totalReviewerBusyHours = 0;
  let totalReworkReturns = 0;
  const admittedCountByWeek = new Map<number, number>();

  interface ReviewArrivalEvent {
    timeDays: number;
    caseRef: SimCase;
    isResubmission: boolean;
  }

  // Initial queue of submission arrivals
  const eventQueue: ReviewArrivalEvent[] = cases
    .filter((c) => c.firstSubmitDays <= horizonDays)
    .map((c) => ({
      timeDays: c.firstSubmitDays,
      caseRef: c,
      isResubmission: false,
    }));

  // Track snapshots of state transitions for weekly series
  interface QueueInterval {
    start: number;
    end: number;
    kind: 'awaiting_first_review' | 'in_rework' | 'deferred';
  }
  const trackedIntervals: QueueInterval[] = [];

  eventQueue.sort((a, b) => a.timeDays - b.timeDays);

  while (eventQueue.length > 0) {
    const ev = eventQueue.shift()!;
    if (ev.timeDays > horizonDays) break;

    const c = ev.caseRef;

    // Admission gate applies on first submission only (rework re-enters review)
    if (!ev.isResubmission) {
      const weekIdx = Math.min(horizonWeeks - 1, Math.floor(ev.timeDays / WORKING_DAYS_PER_WEEK));
      const alreadyAdmitted = admittedCountByWeek.get(weekIdx) ?? 0;

      if (admissionCapPerWeek !== null && alreadyAdmitted >= admissionCapPerWeek) {
        c.state = 'deferred';
        c.admitted = false;
        trackedIntervals.push({ start: ev.timeDays, end: horizonDays, kind: 'deferred' });
        continue;
      }

      admittedCountByWeek.set(weekIdx, alreadyAdmitted + 1);
      c.admitted = true;
    }

    // Find earliest available reviewer
    let bestReviewerIdx = 0;
    for (let r = 1; r < reviewers; r++) {
      if (reviewerFreeAt[r] < reviewerFreeAt[bestReviewerIdx]) {
        bestReviewerIdx = r;
      }
    }

    const serviceStart = Math.max(ev.timeDays, reviewerFreeAt[bestReviewerIdx]);
    const waitDays = Math.max(0, serviceStart - ev.timeDays);

    if (serviceStart > horizonDays) {
      // Still waiting in queue at end of observation window
      if (!ev.isResubmission) {
        c.state = 'awaiting_first_review';
        trackedIntervals.push({
          start: ev.timeDays,
          end: horizonDays,
          kind: 'awaiting_first_review',
        });
      } else {
        c.state = 'in_rework';
        trackedIntervals.push({
          start: ev.timeDays,
          end: horizonDays,
          kind: 'in_rework',
        });
      }
      continue;
    }

    if (waitDays > 0) {
      trackedIntervals.push({
        start: ev.timeDays,
        end: Math.min(serviceStart, horizonDays),
        kind: ev.isResubmission ? 'in_rework' : 'awaiting_first_review',
      });
    }

    const visitFactor = ev.isResubmission ? inputs.reworkReviewFactor : 1.0;
    const serviceDurDays = samplePositiveWithCv(meanReviewDays * visitFactor, inputs.serviceCv, rng);
    const serviceEnd = serviceStart + serviceDurDays;

    // Record reviewer busy hours clipped to horizon
    const clippedServiceDays = Math.max(0, Math.min(serviceEnd, horizonDays) - serviceStart);
    totalReviewerBusyHours += clippedServiceDays * reviewHoursPerDayPerReviewer;
    reviewerFreeAt[bestReviewerIdx] = serviceEnd;

    c.visits += 1;
    c.queueWaitDays += waitDays;
    c.activeReviewDays += serviceDurDays;

    if (serviceEnd > horizonDays) {
      c.state = 'in_review';
      continue;
    }

    // Decide pass vs return for rework (cap at 4 repeat loops to avoid pathological tail blowup)
    const failsCheck = c.visits <= 4 && rng() < effectiveReturnRate;
    if (failsCheck) {
      totalReworkReturns += 1;
      const reworkDurDays = samplePositiveWithCv(
        Math.max(0.25, inputs.reworkTurnaroundDays),
        0.35,
        rng,
      );
      const resubmitTime = serviceEnd + reworkDurDays;
      c.reworkDays += reworkDurDays;
      c.state = 'in_rework';

      trackedIntervals.push({
        start: serviceEnd,
        end: Math.min(resubmitTime, horizonDays),
        kind: 'in_rework',
      });

      if (resubmitTime <= horizonDays) {
        // Insert into sorted eventQueue
        const nextEv: ReviewArrivalEvent = {
          timeDays: resubmitTime,
          caseRef: c,
          isResubmission: true,
        };
        let insertIdx = eventQueue.length;
        for (let k = 0; k < eventQueue.length; k++) {
          if (eventQueue[k].timeDays > resubmitTime) {
            insertIdx = k;
            break;
          }
        }
        eventQueue.splice(insertIdx, 0, nextEv);
      }
    } else {
      c.state = 'accepted';
      c.acceptedTimeDays = serviceEnd;
    }
  }

  // Build weekly series snapshots
  const weeklySeries: WeeklySnapshot[] = [];
  let prevAcceptedCum = 0;

  for (let w = 1; w <= horizonWeeks; w++) {
    const tWeek = w * WORKING_DAYS_PER_WEEK;
    let awaitingFirstReview = 0;
    let inRework = 0;
    let deferredExternalBacklog = 0;

    for (const seg of trackedIntervals) {
      if (seg.start < tWeek && seg.end >= tWeek) {
        if (seg.kind === 'awaiting_first_review') awaitingFirstReview += 1;
        else if (seg.kind === 'in_rework') inRework += 1;
        else if (seg.kind === 'deferred') deferredExternalBacklog += 1;
      }
    }

    let acceptedCum = 0;
    let offeredCum = 0;
    for (const c of cases) {
      if (c.requestTimeDays <= tWeek) offeredCum += 1;
      if (c.acceptedTimeDays !== null && c.acceptedTimeDays <= tWeek) acceptedCum += 1;
    }

    weeklySeries.push({
      week: w,
      awaitingFirstReview,
      inRework,
      deferredExternalBacklog,
      acceptedThisWeek: acceptedCum - prevAcceptedCum,
      acceptedCumulative: acceptedCum,
      offeredCumulative: offeredCum,
    });
    prevAcceptedCum = acceptedCum;
  }

  const completedCases = cases.filter((c) => c.state === 'accepted' && c.acceptedTimeDays !== null);
  const deferredEnd = cases.filter((c) => c.state === 'deferred').length;
  const unfinishedEnd = cases.filter(
    (c) =>
      c.state === 'awaiting_first_review' ||
      c.state === 'in_rework' ||
      c.state === 'in_review',
  ).length;

  return {
    completedCases,
    weeklySeries,
    unfinishedEnd,
    deferredEnd,
    totalReviewerBusyHours,
    totalOfferedCount: cases.length,
    totalReworkReturns,
    totalAcceptedCount: completedCases.length,
  };
}

export function simulateScenario(
  inputs: SimulatorInputs,
  applyInterventions: boolean,
  replications = 28,
  baseSeed = 42071,
): SimulationRunSummary {
  const analytical = computeAnalyticalRegime(inputs, applyInterventions);
  const horizonWeeks = Math.max(4, Math.min(26, Math.round(inputs.horizonWeeks)));

  const allElapsedDays: number[] = [];
  let sumProdDays = 0;
  let sumQueueDays = 0;
  let sumReviewDays = 0;
  let sumReworkDays = 0;
  let sumVisits = 0;
  let firstPassAcceptedCount = 0;
  let totalCompleted = 0;
  let sumUnfinished = 0;
  let sumDeferred = 0;
  let sumReviewerBusyHours = 0;
  let sumReworkReturns = 0;

  const weeklyAcc: WeeklySnapshot[] = Array.from({ length: horizonWeeks }, (_, idx) => ({
    week: idx + 1,
    awaitingFirstReview: 0,
    inRework: 0,
    deferredExternalBacklog: 0,
    acceptedThisWeek: 0,
    acceptedCumulative: 0,
    offeredCumulative: 0,
  }));

  for (let rep = 0; rep < replications; rep++) {
    const res = runSingleReplication(inputs, applyInterventions, baseSeed + rep * 997);
    sumUnfinished += res.unfinishedEnd;
    sumDeferred += res.deferredEnd;
    sumReviewerBusyHours += res.totalReviewerBusyHours;
    sumReworkReturns += res.totalReworkReturns;

    for (const c of res.completedCases) {
      const elapsed = (c.acceptedTimeDays ?? c.requestTimeDays) - c.requestTimeDays;
      allElapsedDays.push(elapsed);
      sumProdDays += c.productionDurationDays;
      sumQueueDays += c.queueWaitDays;
      sumReviewDays += c.activeReviewDays;
      sumReworkDays += c.reworkDays;
      sumVisits += c.visits;
      if (c.visits === 1) firstPassAcceptedCount += 1;
      totalCompleted += 1;
    }

    for (let w = 0; w < horizonWeeks; w++) {
      weeklyAcc[w].awaitingFirstReview += res.weeklySeries[w].awaitingFirstReview;
      weeklyAcc[w].inRework += res.weeklySeries[w].inRework;
      weeklyAcc[w].deferredExternalBacklog += res.weeklySeries[w].deferredExternalBacklog;
      weeklyAcc[w].acceptedThisWeek += res.weeklySeries[w].acceptedThisWeek;
      weeklyAcc[w].acceptedCumulative += res.weeklySeries[w].acceptedCumulative;
      weeklyAcc[w].offeredCumulative += res.weeklySeries[w].offeredCumulative;
    }
  }

  const weeklySeries: WeeklySnapshot[] = weeklyAcc.map((row) => ({
    week: row.week,
    awaitingFirstReview: Number((row.awaitingFirstReview / replications).toFixed(1)),
    inRework: Number((row.inRework / replications).toFixed(1)),
    deferredExternalBacklog: Number((row.deferredExternalBacklog / replications).toFixed(1)),
    acceptedThisWeek: Number((row.acceptedThisWeek / replications).toFixed(1)),
    acceptedCumulative: Number((row.acceptedCumulative / replications).toFixed(1)),
    offeredCumulative: Number((row.offeredCumulative / replications).toFixed(1)),
  }));

  allElapsedDays.sort((a, b) => a - b);
  const count = Math.max(1, totalCompleted);
  const meanProd = sumProdDays / count;
  const meanQueue = sumQueueDays / count;
  const meanReview = sumReviewDays / count;
  const meanRework = sumReworkDays / count;
  const meanElapsed =
    allElapsedDays.length > 0
      ? allElapsedDays.reduce((acc, v) => acc + v, 0) / allElapsedDays.length
      : meanProd + meanReview;

  const activeTimeDays = meanProd + meanReview;
  const flowEfficiencyPct = meanElapsed > 0 ? Math.min(100, (activeTimeDays / meanElapsed) * 100) : 0;

  const prodMult = applyInterventions ? 1 - inputs.aiDraftingReductionPct / 100 : 1;
  const effectiveProdHours = Math.max(0.1, inputs.productionHoursPerItem * prodMult);
  const authoringHoursPerWeek = analytical.offeredArrivalsPerWeek * effectiveProdHours;
  const reviewHoursConsumedPerWeek = sumReviewerBusyHours / (replications * horizonWeeks);
  const reworkLabourHoursPerWeek =
    (sumReworkReturns / (replications * horizonWeeks)) * inputs.reworkCorrectionHours;

  const totalAvailableHours = analytical.totalAvailableReviewHoursPerWeek;
  const reviewerBusyPct = Math.min(100, (reviewHoursConsumedPerWeek / totalAvailableHours) * 100);
  const totalAcceptedThroughputPerWeek = totalCompleted / (replications * horizonWeeks);

  let effortCostPerAcceptedOutput: number | null = null;
  if (
    inputs.producerHourlyRate !== null &&
    inputs.reviewerHourlyRate !== null &&
    inputs.producerHourlyRate > 0 &&
    inputs.reviewerHourlyRate > 0 &&
    totalAcceptedThroughputPerWeek > 0.01
  ) {
    const weeklyDirectLabourCost =
      (authoringHoursPerWeek + reworkLabourHoursPerWeek) * inputs.producerHourlyRate +
      reviewHoursConsumedPerWeek * inputs.reviewerHourlyRate;
    effortCostPerAcceptedOutput = weeklyDirectLabourCost / totalAcceptedThroughputPerWeek;
  }

  return {
    analytical,
    authoringHoursPerWeek,
    reviewHoursConsumedPerWeek,
    reworkLabourHoursPerWeek,
    totalAcceptedThroughputPerWeek,
    elapsedDaysP50: percentile(allElapsedDays, 50),
    elapsedDaysP75: percentile(allElapsedDays, 75),
    elapsedDaysP90: percentile(allElapsedDays, 90),
    elapsedDaysMean: meanElapsed,
    stageBreakdown: {
      productionDays: meanProd,
      queueWaitDays: meanQueue,
      activeReviewDays: meanReview,
      reworkDays: meanRework,
      totalElapsedDays: meanElapsed,
    },
    flowEfficiencyPct,
    observedFirstPassPct: totalCompleted > 0 ? (firstPassAcceptedCount / totalCompleted) * 100 : 0,
    meanVisitsPerAcceptedCase: totalCompleted > 0 ? sumVisits / totalCompleted : 1,
    reviewerBusyPct,
    unfinishedEndCases: sumUnfinished / replications,
    deferredEndCases: sumDeferred / replications,
    weeklySeries,
    effortCostPerAcceptedOutput,
  };
}

export function compareBaselineAndIntervention(inputs: SimulatorInputs): SimulationComparison {
  const baseline = simulateScenario(inputs, false);
  const intervention = simulateScenario(inputs, true);

  const pctDelta = (after: number, before: number): number => {
    if (Math.abs(before) < 1e-6) return 0;
    return ((after - before) / before) * 100;
  };

  // Authoring effort saved is positive when intervention uses fewer authoring hours
  const authoringEffortSavedPct = -pctDelta(
    intervention.authoringHoursPerWeek,
    baseline.authoringHoursPerWeek,
  );

  const effortCostPerAcceptedDeltaPct =
    baseline.effortCostPerAcceptedOutput !== null &&
    intervention.effortCostPerAcceptedOutput !== null
      ? pctDelta(intervention.effortCostPerAcceptedOutput, baseline.effortCostPerAcceptedOutput)
      : null;

  return {
    baseline,
    intervention,
    deltas: {
      authoringEffortSavedPct,
      elapsedP50ChangePct: pctDelta(intervention.elapsedDaysP50, baseline.elapsedDaysP50),
      elapsedP90ChangePct: pctDelta(intervention.elapsedDaysP90, baseline.elapsedDaysP90),
      acceptedThroughputChangePct: pctDelta(
        intervention.totalAcceptedThroughputPerWeek,
        baseline.totalAcceptedThroughputPerWeek,
      ),
      unfinishedBacklogDelta: intervention.unfinishedEndCases - baseline.unfinishedEndCases,
      deferredBacklogDelta: intervention.deferredEndCases - baseline.deferredEndCases,
      effortCostPerAcceptedDeltaPct,
    },
  };
}
