import type { AnalyticalRegime, OccupancyResult, SimulatorInputs } from './types';

export const WORKING_DAYS_PER_WEEK = 5;
export const WORKING_HOURS_PER_DAY = 8;

/**
 * Exact finite-window occupancy area accounting (Little/Sigman boundary rule).
 * Includes partial residence intervals from cases already open at windowStart
 * or unfinished (right-censored) at windowEnd.
 */
export function computeFiniteWindowOccupancy(
  intervals: ReadonlyArray<{ start: number; end: number | null }>,
  windowStart: number,
  windowEnd: number,
): OccupancyResult {
  const windowDuration = Math.max(0, windowEnd - windowStart);
  if (windowDuration === 0) {
    return {
      areaItemTime: 0,
      windowDuration: 0,
      meanWip: 0,
      arrivalRate: 0,
      meanResidenceTime: 0,
      itemCount: 0,
      censoredCount: 0,
    };
  }

  let areaItemTime = 0;
  let overlappingCount = 0;
  let censoredCount = 0;

  for (const item of intervals) {
    const effectiveEnd = item.end === null ? windowEnd : item.end;
    const clippedStart = Math.max(item.start, windowStart);
    const clippedEnd = Math.min(effectiveEnd, windowEnd);
    const residence = Math.max(0, clippedEnd - clippedStart);

    if (residence > 0) {
      areaItemTime += residence;
      overlappingCount += 1;
      if (item.end === null || item.end > windowEnd || item.start < windowStart) {
        censoredCount += 1;
      }
    }
  }

  const meanWip = areaItemTime / windowDuration;
  const arrivalRate = overlappingCount / windowDuration;
  const meanResidenceTime = overlappingCount > 0 ? areaItemTime / overlappingCount : 0;

  return {
    areaItemTime,
    windowDuration,
    meanWip,
    arrivalRate,
    meanResidenceTime,
    itemCount: overlappingCount,
    censoredCount,
  };
}

/**
 * Deterministic conservation snapshot matching the worked growing-backlog
 * example in "When the Queue Moves: The Theory of Constraints":
 * e.g. 20 arriving/wk, 10 reviewed/wk, 80% first-pass acceptance over 3 weeks
 * => 36 unfinished = 30 awaiting first review + 6 returned for rework.
 */
export function computeArticleOverloadSnapshot(
  arrivalsPerWeek: number,
  reviewedPerWeek: number,
  firstPassAcceptanceRate: number,
  weeks: number,
): {
  awaitingFirstReview: number;
  returnedForRework: number;
  totalUnfinished: number;
  acceptedCumulative: number;
  weeklyNetGrowth: number;
} {
  const firstReviewsPerWeek = Math.min(arrivalsPerWeek, reviewedPerWeek);
  const acceptedPerWeek = firstReviewsPerWeek * firstPassAcceptanceRate;
  const returnedPerWeek = firstReviewsPerWeek - acceptedPerWeek;
  const awaitingGrowthPerWeek = Math.max(0, arrivalsPerWeek - firstReviewsPerWeek);
  const weeklyNetGrowth = arrivalsPerWeek - acceptedPerWeek;

  const awaitingFirstReview = awaitingGrowthPerWeek * weeks;
  const returnedForRework = returnedPerWeek * weeks;

  return {
    awaitingFirstReview,
    returnedForRework,
    totalUnfinished: awaitingFirstReview + returnedForRework,
    acceptedCumulative: acceptedPerWeek * weeks,
    weeklyNetGrowth,
  };
}

/**
 * Computes effective review workload, offered load ρ, scoped Kingman VUT
 * approximation (ONLY when ρ < 1), and conservation backlog growth (when ρ >= 1).
 */
export function computeAnalyticalRegime(
  inputs: SimulatorInputs,
  applyInterventions: boolean,
): AnalyticalRegime {
  const volumeMultiplier = applyInterventions ? 1 + inputs.aiInducedVolumePct / 100 : 1;
  const offeredArrivalsPerWeek = Math.max(0.01, inputs.arrivalRatePerWeek * volumeMultiplier);

  const admissionCap =
    applyInterventions && inputs.admissionCapPerWeek !== null && inputs.admissionCapPerWeek > 0
      ? inputs.admissionCapPerWeek
      : null;

  const admittedArrivalsPerWeek =
    admissionCap !== null ? Math.min(offeredArrivalsPerWeek, admissionCap) : offeredArrivalsPerWeek;
  const displacedArrivalsPerWeek = Math.max(0, offeredArrivalsPerWeek - admittedArrivalsPerWeek);

  const baseReturnRate = Math.min(0.85, Math.max(0, 1 - inputs.firstPassAcceptanceRate));
  const effectiveReturnRate = applyInterventions
    ? baseReturnRate * (1 - inputs.preScreenReworkReductionPct / 100)
    : baseReturnRate;

  // Geometric rework re-entry: first visit + expected repeat visits r / (1 - r)
  const expectedRepeatVisits =
    effectiveReturnRate > 0 ? effectiveReturnRate / Math.max(0.05, 1 - effectiveReturnRate) : 0;
  const expectedVisitsPerAdmittedCase = 1 + expectedRepeatVisits;

  const reviewTimeMultiplier = applyInterventions
    ? 1 - inputs.triageReviewReductionPct / 100
    : 1;
  const firstVisitReviewHours = Math.max(0.05, inputs.reviewHoursPerItem * reviewTimeMultiplier);
  const effectiveReviewHoursPerCase =
    firstVisitReviewHours * (1 + expectedRepeatVisits * inputs.reworkReviewFactor);

  const reviewers = Math.max(1, Math.round(inputs.reviewerCount));
  const extraReviewHours = applyInterventions ? Math.max(0, inputs.extraReviewHoursPerWeek || 0) : 0;
  const totalAvailableReviewHoursPerWeek = Math.max(
    0.5,
    reviewers * inputs.availableReviewHoursPerWeek + extraReviewHours,
  );
  const effectiveHoursPerReviewerPerWeek = totalAvailableReviewHoursPerWeek / reviewers;

  // Sustainable accepted cases per week that the review pool can clear
  const reviewCapacityCasesPerWeek =
    totalAvailableReviewHoursPerWeek / effectiveReviewHoursPerCase;

  const offeredLoadRho = admittedArrivalsPerWeek / reviewCapacityCasesPerWeek;
  const actualBusyFraction = Math.min(1, offeredLoadRho);

  let regime: AnalyticalRegime['regime'] = 'stable';
  if (offeredLoadRho >= 1) {
    regime = 'overload';
  } else if (offeredLoadRho >= 0.8) {
    regime = 'near-saturation';
  }

  // Convert service time to working days on the reviewer calendar
  const reviewHoursPerWorkingDay = Math.max(
    0.5,
    effectiveHoursPerReviewerPerWeek / WORKING_DAYS_PER_WEEK,
  );
  const meanServiceDaysSingleVisit = firstVisitReviewHours / reviewHoursPerWorkingDay;

  let kingmanMeanQueueWaitDays: number | null = null;
  let kingmanMeanSystemReviewDays: number | null = null;
  let kingmanScopeNote: string;

  if (offeredLoadRho < 1) {
    const cvFactor = (inputs.arrivalCv ** 2 + inputs.serviceCv ** 2) / 2;
    const rho = offeredLoadRho;

    if (reviewers === 1) {
      // Exact Kingman VUT single-server approximation
      const meanWaitSingleVisit = (rho / (1 - rho)) * cvFactor * meanServiceDaysSingleVisit;
      kingmanMeanQueueWaitDays = meanWaitSingleVisit * expectedVisitsPerAdmittedCase;
      kingmanMeanSystemReviewDays =
        kingmanMeanQueueWaitDays +
        (effectiveReviewHoursPerCase / reviewHoursPerWorkingDay);
      kingmanScopeNote =
        'Single-reviewer steady-state queue estimate (valid below 100% review load). Use the simulated p90 release days above to assess worst-case tail delays.';
    } else {
      // Sakasegawa multi-server VUT scaling
      const exponent = Math.sqrt(2 * (reviewers + 1)) - 1;
      const multiServerUtilFactor = Math.pow(rho, exponent) / (reviewers * (1 - rho));
      const meanWaitSingleVisit = multiServerUtilFactor * cvFactor * meanServiceDaysSingleVisit;
      kingmanMeanQueueWaitDays = meanWaitSingleVisit * expectedVisitsPerAdmittedCase;
      kingmanMeanSystemReviewDays =
        kingmanMeanQueueWaitDays +
        (effectiveReviewHoursPerCase / reviewHoursPerWorkingDay);
      kingmanScopeNote = `Multi-reviewer steady-state queue estimate (${reviewers} reviewers, below 100% review load). Rework loops and p90 tail delays are modelled by the discrete-event simulation.`;
    }
  } else {
    kingmanScopeNote =
      'Offered review load is at or above 100% capacity (overload). Steady-state queue averages no longer apply — weekly backlog growth is tracked directly instead.';
  }

  const weeklyBacklogGrowthCases = Math.max(
    0,
    admittedArrivalsPerWeek - reviewCapacityCasesPerWeek,
  );
  const horizonProjectedBacklogCases = weeklyBacklogGrowthCases * inputs.horizonWeeks;

  return {
    regime,
    offeredArrivalsPerWeek,
    admittedArrivalsPerWeek,
    displacedArrivalsPerWeek,
    effectiveReturnRate,
    expectedVisitsPerAdmittedCase,
    effectiveReviewHoursPerCase,
    totalAvailableReviewHoursPerWeek,
    reviewCapacityCasesPerWeek,
    offeredLoadRho,
    actualBusyFraction,
    kingmanMeanQueueWaitDays,
    kingmanMeanSystemReviewDays,
    kingmanScopeNote,
    weeklyBacklogGrowthCases,
    horizonProjectedBacklogCases,
  };
}

/**
 * Generates points along the single-server utilisation multiplier curve ρ / (1 - ρ)
 * to illustrate the rational/hyperbolic knee near saturation (strictly not exponential).
 */
export function buildUtilisationCurvePoints(): Array<{ rho: number; waitMultiplier: number }> {
  const points: Array<{ rho: number; waitMultiplier: number }> = [];
  for (let i = 10; i <= 95; i += 5) {
    const rho = i / 100;
    points.push({ rho, waitMultiplier: rho / (1 - rho) });
  }
  return points;
}
