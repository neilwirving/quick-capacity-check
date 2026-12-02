import Papa from 'papaparse';
import { mapHeadersWithProfile } from './cdeProfiles';
import type {
  CaseRegisterColumnMapping,
  DataQualityIssue,
  DateOrderPreference,
  NormalizedTraceCase,
  TraceInputFormat,
} from './schema';

export interface ParsedSheetTable {
  sheetName: string;
  headers: string[];
  rows: Record<string, string>[];
  detectedFormat: TraceInputFormat;
  suggestedMapping: CaseRegisterColumnMapping;
  detectedDateOrder: 'dmy' | 'mdy';
}

export interface ParsedRawTable extends ParsedSheetTable {
  sheetNames: string[];
  allSheets?: Record<string, ParsedSheetTable>;
}

const MS_PER_DAY = 86_400_000;

/**
 * Inspects slash/dash dates across candidate date columns to infer whether
 * a register uses UK/AU DD/MM/YYYY or US MM/DD/YYYY dates.
 * Defaults to UK/AU 'dmy' when all dates are unambiguous ISO or <= 12.
 */
export function detectDateOrderFromRows(
  rows: Record<string, string>[],
  dateHeaders: string[],
): 'dmy' | 'mdy' {
  let dmyEvidence = 0;
  let mdyEvidence = 0;

  for (const row of rows.slice(0, 120)) {
    for (const col of dateHeaders) {
      if (!col) continue;
      const raw = String(row[col] ?? '').trim();
      const m = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s|$|T)/);
      if (!m) continue;
      const first = Number(m[1]);
      const second = Number(m[2]);
      if (first > 12 && second >= 1 && second <= 12) dmyEvidence += 1;
      else if (second > 12 && first >= 1 && first <= 12) mdyEvidence += 1;
    }
  }

  return mdyEvidence > dmyEvidence ? 'mdy' : 'dmy';
}

/**
 * Parses ISO 8601, UK DD/MM/YYYY, US MM/DD/YYYY, YYYY-MM-DD, or numeric Excel serial dates.
 */
export function parseFlexibleDateMs(
  raw: string | undefined | null,
  dateOrder: DateOrderPreference = 'dmy',
): number | null {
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

  // Slash or hyphen numeric date: DD/MM/YYYY or MM/DD/YYYY (supports 2-digit or 4-digit year + optional HH:MM)
  const numericMatch = trimmed.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:[\sT](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (numericMatch) {
    const part1 = Number(numericMatch[1]);
    const part2 = Number(numericMatch[2]);
    let year = Number(numericMatch[3]);
    if (year < 100) {
      year += year >= 70 ? 1900 : 2000;
    }
    const hh = numericMatch[4] ? Number(numericMatch[4]) : 0;
    const mm = numericMatch[5] ? Number(numericMatch[5]) : 0;
    const ss = numericMatch[6] ? Number(numericMatch[6]) : 0;

    let day: number;
    let month: number;

    if (part1 > 12 && part2 <= 12) {
      // Unambiguously DMY
      day = part1;
      month = part2;
    } else if (part2 > 12 && part1 <= 12) {
      // Unambiguously MDY
      month = part1;
      day = part2;
    } else if (dateOrder === 'mdy') {
      month = part1;
      day = part2;
    } else {
      day = part1;
      month = part2;
    }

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

/**
 * Parses revision codes like "0", "2", "Rev 2", "R1", "B" into a non-negative rework cycle count.
 */
function parseReworkCycles(raw: string | undefined | null): number {
  if (raw === undefined || raw === null) return 0;
  const trimmed = String(raw).trim();
  if (!trimmed) return 0;
  const direct = parseOptionalNumber(trimmed);
  if (direct !== null) return Math.max(0, Math.round(direct));

  // Patterns like "Rev 2", "R02", "P02", "V3"
  const revDigits = trimmed.match(/^(?:rev|r|v|p|c)\s*[-_.]?\s*0*(\d+)$/i);
  if (revDigits) {
    const num = Number(revDigits[1]);
    // Revision 0 or 1 ("P01" / "V1") usually denotes first issue unless explicitly 0-indexed
    if (/^[vp]/i.test(trimmed)) return Math.max(0, num - 1);
    return Math.max(0, num);
  }

  // Single-letter revisions A=0, B=1, C=2...
  if (/^[A-Z]$/i.test(trimmed)) {
    return Math.max(0, trimmed.toUpperCase().charCodeAt(0) - 65);
  }
  return 0;
}

export function detectFormat(headers: string[]): TraceInputFormat {
  const lower = new Set(headers.map((h) => h.trim().toLowerCase()));
  if (lower.has('event_type') && lower.has('event_time') && lower.has('case_id')) {
    return 'timestamped-event-log';
  }
  return 'case-register';
}

export function suggestColumnMapping(headers: string[]): CaseRegisterColumnMapping {
  return mapHeadersWithProfile(headers, 'auto');
}

function buildParsedSheet(sheetName: string, csvText: string): ParsedSheetTable {
  const parsed = Papa.parse<Record<string, string>>(csvText.trim(), {
    header: true,
    skipEmptyLines: true,
  });
  const headers = (parsed.meta.fields ?? []).filter((h) => h.trim().length > 0);
  const rows = parsed.data.filter((row) =>
    Object.values(row).some((v) => String(v ?? '').trim().length > 0),
  );
  const detectedFormat = detectFormat(headers);
  const suggestedMapping = suggestColumnMapping(headers);
  const dateCols = [
    suggestedMapping.requestDate,
    suggestedMapping.firstSubmittedDate,
    suggestedMapping.reviewStartedDate,
    suggestedMapping.approvedReleasedDate,
  ].filter(Boolean);
  const detectedDateOrder = detectDateOrderFromRows(rows, dateCols.length > 0 ? dateCols : headers);

  return {
    sheetName,
    headers,
    rows,
    detectedFormat,
    suggestedMapping,
    detectedDateOrder,
  };
}

export function parseCsvText(text: string, sheetName = 'Sheet1'): ParsedRawTable {
  const sheet = buildParsedSheet(sheetName, text);
  return {
    ...sheet,
    sheetNames: [sheetName],
  };
}

export async function parseUploadedFile(file: File): Promise<ParsedRawTable> {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'xlsx' || ext === 'xls') {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array', raw: false });
    const sheetNames = workbook.SheetNames;
    const allSheets: Record<string, ParsedSheetTable> = {};

    for (const name of sheetNames) {
      const sheet = workbook.Sheets[name];
      const csvText = XLSX.utils.sheet_to_csv(sheet);
      allSheets[name] = buildParsedSheet(name, csvText);
    }

    // Prefer the first sheet that actually contains data rows
    const firstNonEmpty =
      sheetNames.find((name) => allSheets[name].rows.length > 0) ?? sheetNames[0];
    const primary = allSheets[firstNonEmpty];

    return {
      ...primary,
      sheetNames,
      allSheets,
    };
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
    s.includes('complete') ||
    s === 'a' ||
    s === 'status a'
  ) {
    return 'accepted';
  }
  if (
    s.includes('return') ||
    s.includes('reject') ||
    s.includes('rework') ||
    s.includes('revise') ||
    s.includes('resubmit') ||
    s === 'c' ||
    s === 'status c'
  ) {
    return 'returned';
  }
  if (reworkCycles > 0 && approvedMs === null) {
    return 'returned';
  }
  return 'open';
}

/**
 * Computes union length (in days) of overlapping [startMs, endMs] active intervals.
 * Preserves the distinction between elapsed active case time and summed labour minutes.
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
  dateOrderPreference: DateOrderPreference = 'auto',
): { cases: NormalizedTraceCase[]; issues: DataQualityIssue[] } {
  const issues: DataQualityIssue[] = [];
  const cases: NormalizedTraceCase[] = [];
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  const missingRequestIds: string[] = [];
  const invertedOrderIds: string[] = [];

  const dateCols = [
    mapping.requestDate,
    mapping.firstSubmittedDate,
    mapping.reviewStartedDate,
    mapping.approvedReleasedDate,
  ].filter(Boolean);

  const effectiveDateOrder: 'dmy' | 'mdy' =
    dateOrderPreference === 'auto'
      ? detectDateOrderFromRows(rows, dateCols)
      : dateOrderPreference;

  rows.forEach((row, idx) => {
    const rawId = mapping.caseId ? String(row[mapping.caseId] ?? '').trim() : '';
    const caseId = rawId || `ROW-${idx + 1}`;

    if (seenIds.has(caseId)) {
      duplicateIds.push(caseId);
    }
    seenIds.add(caseId);

    const requestMs = parseFlexibleDateMs(
      mapping.requestDate ? row[mapping.requestDate] : '',
      effectiveDateOrder,
    );
    const firstSubmittedMs = parseFlexibleDateMs(
      mapping.firstSubmittedDate ? row[mapping.firstSubmittedDate] : '',
      effectiveDateOrder,
    );
    const reviewStartedMs = parseFlexibleDateMs(
      mapping.reviewStartedDate ? row[mapping.reviewStartedDate] : '',
      effectiveDateOrder,
    );
    const approvedRawMs = parseFlexibleDateMs(
      mapping.approvedReleasedDate ? row[mapping.approvedReleasedDate] : '',
      effectiveDateOrder,
    );

    const effectiveRequestMs = requestMs ?? firstSubmittedMs;
    if (effectiveRequestMs === null) {
      missingRequestIds.push(caseId);
      return;
    }

    const rawStatus = mapping.status ? String(row[mapping.status] ?? '') : '';
    const reworkCycles = parseReworkCycles(mapping.reworkCycles ? row[mapping.reworkCycles] : '');
    const status = classifyStatus(rawStatus, approvedRawMs, reworkCycles);

    const approvedReleasedMs = status === 'accepted' ? approvedRawMs : null;
    const cancelledMs =
      status === 'cancelled' ? approvedRawMs ?? firstSubmittedMs ?? effectiveRequestMs : null;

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
    if (
      approvedReleasedMs !== null &&
      reviewStartedMs !== null &&
      approvedReleasedMs >= reviewStartedMs
    ) {
      const postReviewStartDays = (approvedReleasedMs - reviewStartedMs) / MS_PER_DAY;
      const activeRevDays =
        reviewerMinutes !== null ? reviewerMinutes / (8 * 60) : Math.min(1, postReviewStartDays);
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
 * Normalises timestamped event-log CSV rows.
 * Keeps resubmissions linked to the same case_id as distinct review visits.
 */
export function normalizeEventLogRows(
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
        ms: parseFlexibleDateMs(r.event_time, 'dmy'),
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

    // Pair active intervals for union-of-intervals calculation
    const activeIntervals: Array<{ start: number; end: number }> = [];
    let prodStart: number | null = null;
    let revStart: number | null = null;

    for (const ev of parsedEvents) {
      if (ev.type === 'PRODUCTION_STARTED' || ev.type === 'REWORK_STARTED') {
        prodStart = ev.ms;
      } else if (
        (ev.type === 'PRODUCTION_FINISHED' ||
          ev.type === 'SUBMITTED' ||
          ev.type === 'RESUBMITTED') &&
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
      message: `${missingTimeIds.length} case(s) had no valid event timestamps.`,
      affectedCaseIds: missingTimeIds,
    });
  }

  return { cases, issues };
}
