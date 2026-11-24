import Papa from 'papaparse';
import type {
  CaseRegisterColumnMapping,
  DataQualityIssue,
  NormalizedTraceCase,
  TraceInputFormat,
} from './schema';

export interface ParsedRawTable {
  headers: string[];
  rows: Record<string, string>[];
  detectedFormat: TraceInputFormat;
  suggestedMapping: CaseRegisterColumnMapping;
}

const MS_PER_DAY = 86_400_000;

/**
 * Parses ISO 8601, UK DD/MM/YYYY, YYYY-MM-DD, or numeric Excel serial dates.
 */
export function parseFlexibleDateMs(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  // Excel serial date number (e.g. 46200)
  if (/^\d{5}(\.\d+)?$/.test(trimmed)) {
    const serial = Number(trimmed);
    if (serial > 25000 && serial < 70000) {
      return Math.round((serial - 25569) * MS_PER_DAY);
    }
  }

  // UK DD/MM/YYYY or DD-MM-YYYY (with optional HH:MM)
  const ukMatch = trimmed.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[\sT](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (ukMatch) {
    const day = Number(ukMatch[1]);
    const month = Number(ukMatch[2]);
    const year = Number(ukMatch[3]);
    const hh = ukMatch[4] ? Number(ukMatch[4]) : 0;
    const mm = ukMatch[5] ? Number(ukMatch[5]) : 0;
    const ss = ukMatch[6] ? Number(ukMatch[6]) : 0;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return Date.UTC(year, month - 1, day, hh, mm, ss);
    }
  }

  // ISO / standard Date.parse fallback
  const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00Z` : trimmed;
  const parsed = Date.parse(isoCandidate);
  return Number.isNaN(parsed) ? null : parsed;
}

function parseOptionalNumber(raw: string | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).replace(/,/g, '').trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function detectFormat(headers: string[]): TraceInputFormat {
  const lower = new Set(headers.map((h) => h.trim().toLowerCase()));
  if (lower.has('event_type') && lower.has('event_time') && lower.has('case_id')) {
    return 'ss01-event-log';
  }
  return 'case-register';
}

function matchHeader(headers: string[], candidates: string[]): string {
  const normalized = headers.map((h) => ({
    raw: h,
    clean: h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'),
  }));
  for (const cand of candidates) {
    const exact = normalized.find((h) => h.clean === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = normalized.find((h) => h.clean.includes(cand));
    if (partial) return partial.raw;
  }
  return '';
}

export function suggestColumnMapping(headers: string[]): CaseRegisterColumnMapping {
  return {
    caseId: matchHeader(headers, ['case_id', 'ref', 'rfi_no', 'submittal_no', 'document_id', 'doc_no', 'id', 'number']),
    requestDate: matchHeader(headers, ['request_date', 'date_raised', 'created_date', 'raised_date', 'requested', 'open_date', 'date_created']),
    firstSubmittedDate: matchHeader(headers, ['first_submitted_date', 'submitted_date', 'date_submitted', 'submission_date', 'submitted']),
    reviewStartedDate: matchHeader(headers, ['review_started_date', 'review_start', 'check_start', 'date_review_started']),
    approvedReleasedDate: matchHeader(headers, ['approved_released_date', 'approved_date', 'closed_date', 'date_closed', 'release_date', 'issued_date', 'completed_date']),
    status: matchHeader(headers, ['status', 'state', 'outcome', 'workflow_status']),
    reworkCycles: matchHeader(headers, ['rework_cycles', 'revisions', 'returns', 'cycles', 'revision_count', 'resubmissions']),
    authorMinutes: matchHeader(headers, ['author_minutes', 'drafting_minutes', 'prep_minutes', 'production_minutes']),
    reviewerMinutes: matchHeader(headers, ['reviewer_minutes', 'review_minutes', 'checking_minutes']),
    discipline: matchHeader(headers, ['discipline', 'package', 'trade', 'category', 'team']),
  };
}

export function parseCsvText(text: string): ParsedRawTable {
  const parsed = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: true,
  });
  const headers = (parsed.meta.fields ?? []).filter((h) => h.trim().length > 0);
  const rows = parsed.data.filter((row) =>
    Object.values(row).some((v) => String(v ?? '').trim().length > 0),
  );
  const detectedFormat = detectFormat(headers);
  return {
    headers,
    rows,
    detectedFormat,
    suggestedMapping: suggestColumnMapping(headers),
  };
}

export async function parseUploadedFile(file: File): Promise<ParsedRawTable> {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'xlsx' || ext === 'xls') {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array', raw: false });
    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    const csvText = XLSX.utils.sheet_to_csv(sheet);
    return parseCsvText(csvText);
  }
  const text = await file.text();
  return parseCsvText(text);
}

function classifyStatus(
  rawStatus: string,
  approvedMs: number | null,
  reworkCycles: number,
): NormalizedTraceCase['status'] {
  const s = rawStatus.trim().toLowerCase();
  if (s.includes('cancel') || s.includes('withdraw') || s.includes('void') || s.includes('supersed')) {
    return 'cancelled';
  }
  if (
    approvedMs !== null ||
    s.includes('accept') ||
    s.includes('approv') ||
    s.includes('issued') ||
    s.includes('closed') ||
    s.includes('complete')
  ) {
    return 'accepted';
  }
  if (s.includes('return') || s.includes('reject') || s.includes('rework') || s.includes('revise')) {
    return 'returned';
  }
  if (reworkCycles > 0 && approvedMs === null) {
    return 'returned';
  }
  return 'open';
}

/**
 * Computes union length (in days) of overlapping [startMs, endMs] active intervals.
 * Preserves SS-01 §3 distinction between elapsed active case time and summed labour minutes.
 */
export function computeUnionIntervalsDays(intervals: Array<{ start: number; end: number }>): number {
  const valid = intervals
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start - b.start);
  if (valid.length === 0) return 0;

  let mergedStart = valid[0].start;
  let mergedEnd = valid[0].end;
  let totalMs = 0;

  for (let i = 1; i < valid.length; i++) {
    const cur = valid[i];
    if (cur.start <= mergedEnd) {
      mergedEnd = Math.max(mergedEnd, cur.end);
    } else {
      totalMs += mergedEnd - mergedStart;
      mergedStart = cur.start;
      mergedEnd = cur.end;
    }
  }
  totalMs += mergedEnd - mergedStart;
  return totalMs / MS_PER_DAY;
}

export function normalizeCaseRegisterRows(
  rows: Record<string, string>[],
  mapping: CaseRegisterColumnMapping,
): { cases: NormalizedTraceCase[]; issues: DataQualityIssue[] } {
  const issues: DataQualityIssue[] = [];
  const cases: NormalizedTraceCase[] = [];
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  const missingRequestIds: string[] = [];
  const invertedOrderIds: string[] = [];

  rows.forEach((row, idx) => {
    const rawId = mapping.caseId ? String(row[mapping.caseId] ?? '').trim() : '';
    const caseId = rawId || `ROW-${idx + 1}`;

    if (seenIds.has(caseId)) {
      duplicateIds.push(caseId);
    }
    seenIds.add(caseId);

    const requestMs = parseFlexibleDateMs(mapping.requestDate ? row[mapping.requestDate] : '');
    const firstSubmittedMs = parseFlexibleDateMs(
      mapping.firstSubmittedDate ? row[mapping.firstSubmittedDate] : '',
    );
    const reviewStartedMs = parseFlexibleDateMs(
      mapping.reviewStartedDate ? row[mapping.reviewStartedDate] : '',
    );
    const approvedRawMs = parseFlexibleDateMs(
      mapping.approvedReleasedDate ? row[mapping.approvedReleasedDate] : '',
    );

    const effectiveRequestMs = requestMs ?? firstSubmittedMs;
    if (effectiveRequestMs === null) {
      missingRequestIds.push(caseId);
      return;
    }

    const rawStatus = mapping.status ? String(row[mapping.status] ?? '') : '';
    const reworkCycles = Math.max(
      0,
      Math.round(parseOptionalNumber(mapping.reworkCycles ? row[mapping.reworkCycles] : '') ?? 0),
    );
    const status = classifyStatus(rawStatus, approvedRawMs, reworkCycles);

    const approvedReleasedMs = status === 'accepted' ? approvedRawMs : null;
    const cancelledMs = status === 'cancelled' ? approvedRawMs ?? firstSubmittedMs ?? effectiveRequestMs : null;

    // Validate chronological order
    const subMs = firstSubmittedMs ?? effectiveRequestMs;
    if (
      (firstSubmittedMs !== null && firstSubmittedMs < effectiveRequestMs) ||
      (reviewStartedMs !== null && reviewStartedMs < subMs) ||
      (approvedReleasedMs !== null && approvedReleasedMs < subMs)
    ) {
      invertedOrderIds.push(caseId);
    }

    const authorMinutes = parseOptionalNumber(
      mapping.authorMinutes ? row[mapping.authorMinutes] : '',
    );
    const reviewerMinutes = parseOptionalNumber(
      mapping.reviewerMinutes ? row[mapping.reviewerMinutes] : '',
    );

    const productionDays =
      firstSubmittedMs !== null && firstSubmittedMs >= effectiveRequestMs
        ? (firstSubmittedMs - effectiveRequestMs) / MS_PER_DAY
        : null;

    const queueWaitDays =
      reviewStartedMs !== null && reviewStartedMs >= subMs
        ? (reviewStartedMs - subMs) / MS_PER_DAY
        : null;

    // Estimate active review vs rework wait from timestamps & minutes where available
    let activeCaseElapsedDays: number | null = null;
    if (authorMinutes !== null || reviewerMinutes !== null) {
      const totalActiveMins = (authorMinutes ?? 0) + (reviewerMinutes ?? 0);
      if (totalActiveMins > 0) {
        activeCaseElapsedDays = totalActiveMins / (8 * 60); // 8-hour working day equivalence
      }
    }

    let reworkWaitDays: number | null = null;
    if (approvedReleasedMs !== null && reviewStartedMs !== null && approvedReleasedMs >= reviewStartedMs) {
      const postReviewStartDays = (approvedReleasedMs - reviewStartedMs) / MS_PER_DAY;
      const activeRevDays = reviewerMinutes !== null ? reviewerMinutes / (8 * 60) : Math.min(1, postReviewStartDays);
      if (reworkCycles > 0) {
        reworkWaitDays = Math.max(0, postReviewStartDays - activeRevDays);
      } else {
        reworkWaitDays = 0;
      }
    }

    const discipline = mapping.discipline
      ? String(row[mapping.discipline] ?? '').trim() || 'Unspecified'
      : 'Unspecified';

    const reviewVisits =
      status === 'accepted'
        ? 1 + reworkCycles
        : reviewStartedMs !== null
          ? Math.max(1, reworkCycles)
          : 0;

    cases.push({
      caseId,
      requestMs: effectiveRequestMs,
      firstSubmittedMs,
      reviewStartedMs,
      approvedReleasedMs,
      cancelledMs,
      status,
      reviewVisits,
      reworkCycles,
      activeAuthorMinutes: authorMinutes,
      activeReviewerMinutes: reviewerMinutes,
      activeCaseElapsedDays,
      queueWaitDays,
      reworkWaitDays,
      productionDays,
      discipline,
    });
  });

  if (duplicateIds.length > 0) {
    issues.push({
      severity: 'warning',
      code: 'DUPLICATE_CASE_IDS',
      message: `${duplicateIds.length} duplicate case ID(s) detected; verify whether rows represent separate review visits rather than separate requests.`,
      affectedCaseIds: duplicateIds,
    });
  }
  if (missingRequestIds.length > 0) {
    issues.push({
      severity: 'error',
      code: 'MISSING_REQUEST_DATE',
      message: `${missingRequestIds.length} row(s) lacked a parseable request or submission timestamp and could not be traced.`,
      affectedCaseIds: missingRequestIds,
    });
  }
  if (invertedOrderIds.length > 0) {
    issues.push({
      severity: 'warning',
      code: 'INVERTED_TIMESTAMPS',
      message: `${invertedOrderIds.length} case(s) have stage timestamps out of chronological sequence (e.g. approval before submission).`,
      affectedCaseIds: invertedOrderIds,
    });
  }

  return { cases, issues };
}

/**
 * Normalises SS-01 Event-Log CSV rows (events-template.csv + additive SS-01 fields).
 * Keeps resubmissions linked to the same case_id as distinct review visits.
 */
export function normalizeSs01EventLogRows(
  rows: Record<string, string>[],
): { cases: NormalizedTraceCase[]; issues: DataQualityIssue[] } {
  const issues: DataQualityIssue[] = [];
  const grouped = new Map<string, Record<string, string>[]>();

  for (const row of rows) {
    const cid = String(row.case_id ?? '').trim();
    if (!cid) continue;
    const bucket = grouped.get(cid) ?? [];
    bucket.push(row);
    grouped.set(cid, bucket);
  }

  const cases: NormalizedTraceCase[] = [];
  const missingTimeIds: string[] = [];

  for (const [caseId, evRows] of grouped.entries()) {
    const parsedEvents = evRows
      .map((r) => ({
        row: r,
        type: String(r.event_type ?? '').trim().toUpperCase(),
        ms: parseFlexibleDateMs(r.event_time),
        visitId: String(r.visit_id ?? '').trim(),
      }))
      .filter((e): e is typeof e & { ms: number } => e.ms !== null)
      .sort((a, b) => a.ms - b.ms);

    if (parsedEvents.length === 0) {
      missingTimeIds.push(caseId);
      continue;
    }

    const reqEv = parsedEvents.find((e) => e.type === 'REQUEST_RECEIVED') ?? parsedEvents[0];
    const subEv = parsedEvents.find((e) => e.type === 'SUBMITTED');
    const revStartEv = parsedEvents.find((e) => e.type === 'REVIEW_STARTED');
    const issuedEv =
      parsedEvents.find((e) => e.type === 'ISSUED_FOR_USE') ??
      parsedEvents.find((e) => e.type === 'APPROVAL_GRANTED');
    const cancelEv = parsedEvents.find((e) => e.type === 'CANCELLED');
    const rejectCount = parsedEvents.filter(
      (e) =>
        e.type === 'APPROVAL_REJECTED' ||
        e.type === 'REWORK_STARTED' ||
        e.type === 'RESUBMITTED',
    ).length;

    const visitSet = new Set(
      parsedEvents.map((e) => e.visitId).filter((v) => v.length > 0),
    );
    const reviewStartCount = parsedEvents.filter((e) => e.type === 'REVIEW_STARTED').length;
    const resubCount = parsedEvents.filter((e) => e.type === 'RESUBMITTED').length;

    const reworkCycles = Math.max(
      resubCount,
      visitSet.size > 1 ? visitSet.size - 1 : 0,
      reviewStartCount > 1 ? reviewStartCount - 1 : 0,
    );

    // Pair active intervals for union-of-intervals calculation (SS-01 §3)
    const activeIntervals: Array<{ start: number; end: number }> = [];
    let prodStart: number | null = null;
    let revStart: number | null = null;

    for (const ev of parsedEvents) {
      if (ev.type === 'PRODUCTION_STARTED' || ev.type === 'REWORK_STARTED') {
        prodStart = ev.ms;
      } else if (
        (ev.type === 'PRODUCTION_FINISHED' || ev.type === 'SUBMITTED' || ev.type === 'RESUBMITTED') &&
        prodStart !== null
      ) {
        activeIntervals.push({ start: prodStart, end: ev.ms });
        prodStart = null;
      }

      if (ev.type === 'REVIEW_STARTED') {
        revStart = ev.ms;
      } else if (
        (ev.type === 'REVIEW_PAUSED' || ev.type === 'REVIEW_COMPLETED') &&
        revStart !== null
      ) {
        activeIntervals.push({ start: revStart, end: ev.ms });
        revStart = null;
      }
    }

    let sumReviewerMins = 0;
    let hasReviewerMins = false;
    for (const ev of parsedEvents) {
      const rm = parseOptionalNumber(ev.row.reviewer_minutes);
      if (rm !== null && rm > 0) {
        sumReviewerMins += rm;
        hasReviewerMins = true;
      }
    }

    let status: NormalizedTraceCase['status'] = 'open';
    if (cancelEv) status = 'cancelled';
    else if (issuedEv) status = 'accepted';
    else if (rejectCount > 0) status = 'returned';

    const productionDays =
      subEv && subEv.ms >= reqEv.ms ? (subEv.ms - reqEv.ms) / MS_PER_DAY : null;
    const queueWaitDays =
      revStartEv && subEv && revStartEv.ms >= subEv.ms
        ? (revStartEv.ms - subEv.ms) / MS_PER_DAY
        : null;

    const unionActiveDays =
      activeIntervals.length > 0
        ? computeUnionIntervalsDays(activeIntervals)
        : hasReviewerMins
          ? sumReviewerMins / (8 * 60)
          : null;

    let reworkWaitDays: number | null = null;
    if (issuedEv && revStartEv && issuedEv.ms >= revStartEv.ms) {
      const postStart = (issuedEv.ms - revStartEv.ms) / MS_PER_DAY;
      const revDur = hasReviewerMins ? sumReviewerMins / (8 * 60) : 0;
      reworkWaitDays = reworkCycles > 0 ? Math.max(0, postStart - revDur) : 0;
    }

    const discipline =
      String(parsedEvents[0].row.reviewer_pool ?? parsedEvents[0].row.stage ?? '').trim() ||
      'General';

    cases.push({
      caseId,
      requestMs: reqEv.ms,
      firstSubmittedMs: subEv?.ms ?? null,
      reviewStartedMs: revStartEv?.ms ?? null,
      approvedReleasedMs: issuedEv?.ms ?? null,
      cancelledMs: cancelEv?.ms ?? null,
      status,
      reviewVisits: Math.max(reviewStartCount, status === 'accepted' ? 1 + reworkCycles : 0),
      reworkCycles,
      activeAuthorMinutes: null,
      activeReviewerMinutes: hasReviewerMins ? sumReviewerMins : null,
      activeCaseElapsedDays: unionActiveDays,
      queueWaitDays,
      reworkWaitDays,
      productionDays,
      discipline,
    });
  }

  if (missingTimeIds.length > 0) {
    issues.push({
      severity: 'error',
      code: 'EVENT_MISSING_TIMESTAMP',
      message: `${missingTimeIds.length} case(s) had no valid ISO event timestamps.`,
      affectedCaseIds: missingTimeIds,
    });
  }

  return { cases, issues };
}
