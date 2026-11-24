export type TraceInputFormat = 'case-register' | 'ss01-event-log';

export interface CaseRegisterColumnMapping {
  caseId: string;
  requestDate: string;
  firstSubmittedDate: string;
  reviewStartedDate: string;
  approvedReleasedDate: string;
  status: string;
  reworkCycles: string;
  authorMinutes: string;
  reviewerMinutes: string;
  discipline: string;
}

export interface NormalizedTraceCase {
  caseId: string;
  requestMs: number;
  firstSubmittedMs: number | null;
  reviewStartedMs: number | null;
  approvedReleasedMs: number | null;
  cancelledMs: number | null;
  status: 'accepted' | 'open' | 'returned' | 'cancelled';
  reviewVisits: number;
  reworkCycles: number;
  activeAuthorMinutes: number | null;
  activeReviewerMinutes: number | null;
  activeCaseElapsedDays: number | null; // union of active intervals when event log has start/end
  queueWaitDays: number | null;
  reworkWaitDays: number | null;
  productionDays: number | null;
  discipline: string;
}

export interface DataQualityIssue {
  severity: 'info' | 'warning' | 'error';
  code: string;
  message: string;
  affectedCaseIds: string[];
}

export interface MassBalanceReport {
  windowStartIso: string;
  windowEndIso: string;
  windowDays: number;
  openAtStart: number;
  admittedInWindow: number;
  exitsAccepted: number;
  exitsCancelled: number;
  openAtEnd: number;
  conservationBalanced: boolean;
  conservationDelta: number;
}

export interface TraceAnalysisResult {
  sourceLabel: string;
  isSynthetic: boolean;
  detectedFormat: TraceInputFormat;
  totalCases: number;
  acceptedCases: number;
  openCases: number;
  returnedOpenCases: number;
  cancelledCases: number;
  massBalance: MassBalanceReport;
  // Little's finite-window accounting (includes open/censored partial residence!)
  littleAreaItemDays: number;
  littleMeanWip: number;
  littleArrivalRatePerWeek: number;
  littleMeanResidenceDays: number;
  naiveCompletedMeanDays: number;
  censoringGapDays: number;
  // Distribution across accepted cases (calendar days -> working-day equivalent noted)
  elapsedDaysP50: number;
  elapsedDaysP75: number;
  elapsedDaysP90: number;
  elapsedDaysMean: number;
  // Stage breakdown (mean calendar days across cases with stage timestamps)
  meanProductionDays: number;
  meanQueueWaitDays: number;
  meanActiveReviewDays: number;
  meanReworkDays: number;
  // Flow efficiency vs Labour intensity (kept strictly separate per SS-01 §3)
  activeCaseFlowEfficiencyPct: number | null;
  meanAuthorMinutes: number | null;
  meanReviewerMinutes: number | null;
  // Quality & Rework
  firstPassAcceptancePct: number;
  meanVisitsPerAcceptedCase: number;
  reworkCaseSharePct: number;
  acceptedThroughputPerWeek: number;
  // Open-case ageing buckets
  ageingBuckets: Array<{ label: string; count: number; pct: number }>;
  // Discipline breakdown (if present)
  disciplineSummary: Array<{
    discipline: string;
    total: number;
    accepted: number;
    medianDays: number;
    firstPassPct: number;
  }>;
  qualityIssues: DataQualityIssue[];
  cases: NormalizedTraceCase[];
}
