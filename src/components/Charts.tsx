import { buildUtilisationCurvePoints } from '../engine/analytical';
import type { SimulationComparison, WeeklySnapshot } from '../engine/types';
import type { TraceAnalysisResult } from '../trace/schema';

export function StageWaterfallChart({ comparison }: { comparison: SimulationComparison }) {
  const { baseline, intervention } = comparison;
  const maxDays = Math.max(
    1,
    baseline.stageBreakdown.totalElapsedDays,
    intervention.stageBreakdown.totalElapsedDays,
  );

  const rows = [
    { label: 'Baseline', sub: 'Current process', data: baseline.stageBreakdown },
    { label: 'With Intervention', sub: 'AI & flow levers', data: intervention.stageBreakdown },
  ];

  const width = 520;
  const barLeft = 128;
  const barMaxWidth = 315;
  const barHeight = 28;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} 126`}
        className="svg-chart"
        role="img"
        aria-label="Baseline versus intervention elapsed working days breakdown by stage"
      >
        {rows.map((row, idx) => {
          const y = idx * 54 + 14;
          const segments = [
            { val: row.data.productionDays, color: '#334E68', name: 'Drafting / prep' },
            { val: row.data.queueWaitDays, color: '#B42318', name: 'Review queue wait' },
            { val: row.data.activeReviewDays, color: '#0E6B6B', name: 'Active review' },
            { val: row.data.reworkDays, color: '#D97706', name: 'Rework loop' },
          ];
          let cursor = barLeft;

          return (
            <g key={row.label}>
              <text x="0" y={y + 12} fontSize="12" fontWeight="600" fill="#14191F">
                {row.label}
              </text>
              <text x="0" y={y + 26} fontSize="10.5" fill="#68737D">
                {row.sub}
              </text>

              <rect
                x={barLeft}
                y={y}
                width={barMaxWidth}
                height={barHeight}
                rx="3"
                fill="#EFEDE6"
              />

              {segments.map((seg) => {
                const w = Math.max(0, (seg.val / maxDays) * barMaxWidth);
                const x = cursor;
                cursor += w;
                if (w < 0.5) return null;
                return (
                  <rect
                    key={seg.name}
                    x={x}
                    y={y}
                    width={w}
                    height={barHeight}
                    fill={seg.color}
                  >
                    <title>{`${row.label} — ${seg.name}: ${seg.val.toFixed(1)} working days`}</title>
                  </rect>
                );
              })}

              <text
                x={barLeft + barMaxWidth + 10}
                y={y + 18}
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="#14191F"
              >
                {row.data.totalElapsedDays.toFixed(1)}d
              </text>
            </g>
          );
        })}
      </svg>

      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#334E68' }} />
          Drafting ({intervention.stageBreakdown.productionDays.toFixed(1)}d)
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#B42318' }} />
          Queue wait ({intervention.stageBreakdown.queueWaitDays.toFixed(1)}d)
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#0E6B6B' }} />
          Active review ({intervention.stageBreakdown.activeReviewDays.toFixed(1)}d)
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#D97706' }} />
          Rework ({intervention.stageBreakdown.reworkDays.toFixed(1)}d)
        </span>
      </div>
    </div>
  );
}

export function BacklogTrajectoryChart({
  baselineSeries,
  interventionSeries,
}: {
  baselineSeries: WeeklySnapshot[];
  interventionSeries: WeeklySnapshot[];
}) {
  const width = 520;
  const height = 200;
  const pad = { top: 18, right: 18, bottom: 32, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const totals = interventionSeries.map(
    (w) => w.awaitingFirstReview + w.inRework + w.deferredExternalBacklog,
  );
  const baseTotals = baselineSeries.map((w) => w.awaitingFirstReview + w.inRework);
  const maxVal = Math.max(5, ...totals, ...baseTotals);
  const niceMax = Math.ceil(maxVal / 5) * 5;

  const n = Math.max(1, interventionSeries.length);
  const xFor = (idx: number) =>
    n === 1 ? pad.left + plotW / 2 : pad.left + (idx / (n - 1)) * plotW;
  const yFor = (val: number) => pad.top + plotH - (val / niceMax) * plotH;

  const buildAreaPath = (lower: number[], upper: number[]) => {
    const topPts = upper.map((v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`).join(' L ');
    const botPts = lower
      .map((v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`)
      .reverse()
      .join(' L ');
    return `M ${topPts} L ${botPts} Z`;
  };

  const zeroArr = interventionSeries.map(() => 0);
  const l1 = interventionSeries.map((w) => w.awaitingFirstReview);
  const l2 = interventionSeries.map((w) => w.awaitingFirstReview + w.inRework);
  const l3 = interventionSeries.map(
    (w) => w.awaitingFirstReview + w.inRework + w.deferredExternalBacklog,
  );

  const baselineLine = baseTotals
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`)
    .join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(niceMax * f));

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="svg-chart"
        role="img"
        aria-label="Weekly unfinished queue, rework, and displaced external backlog trajectory"
      >
        {yTicks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#ECEAE3" />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#68737D"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Stacked areas: awaiting review -> rework -> displaced external backlog */}
        <path d={buildAreaPath(zeroArr, l1)} fill="rgba(180, 35, 24, 0.28)" />
        <path d={buildAreaPath(l1, l2)} fill="rgba(217, 119, 6, 0.34)" />
        <path d={buildAreaPath(l2, l3)} fill="rgba(51, 78, 104, 0.30)" />

        {/* Top stroke of total unfinished + displaced */}
        <path
          d={l3.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`).join(' ')}
          fill="none"
          stroke="#B42318"
          strokeWidth="2"
        />

        {/* Baseline total unfinished comparison dashed line */}
        <path
          d={baselineLine}
          fill="none"
          stroke="#14191F"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* X axis ticks */}
        {interventionSeries.map((pt, i) => {
          const showLabel =
            i === 0 ||
            i === interventionSeries.length - 1 ||
            (interventionSeries.length <= 12 ? (i + 1) % 2 === 0 : (i + 1) % 4 === 0);
          if (!showLabel) return null;
          return (
            <text
              key={pt.week}
              x={xFor(i)}
              y={height - 10}
              textAnchor="middle"
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
              fill="#68737D"
            >
              W{pt.week}
            </text>
          );
        })}
      </svg>

      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'rgba(180, 35, 24, 0.55)' }} />
          Awaiting review
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'rgba(217, 119, 6, 0.65)' }} />
          Returned / rework
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'rgba(51, 78, 104, 0.55)' }} />
          Displaced external queue
        </span>
        <span className="legend-item">
          <span
            className="legend-swatch"
            style={{ background: 'transparent', borderTop: '2px dashed #14191F', height: 0 }}
          />
          Baseline unfinished
        </span>
      </div>
    </div>
  );
}

export function UtilisationCurveChart({
  baselineRho,
  interventionRho,
}: {
  baselineRho: number;
  interventionRho: number;
}) {
  const pts = buildUtilisationCurvePoints();
  const width = 520;
  const height = 164;
  const pad = { top: 18, right: 64, bottom: 30, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxMult = 20;
  const xFor = (rho: number) => pad.left + Math.min(1.06, Math.max(0.05, rho)) * plotW;
  const yFor = (mult: number) =>
    pad.top + plotH - (Math.min(maxMult, mult) / maxMult) * plotH;

  const curvePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(p.rho).toFixed(1)},${yFor(p.waitMultiplier).toFixed(1)}`)
    .join(' ');

  const markerFor = (rho: number) => {
    if (rho >= 0.96) {
      return { x: xFor(1.03), y: yFor(maxMult), overloaded: rho >= 1.0 };
    }
    return { x: xFor(rho), y: yFor(rho / (1 - rho)), overloaded: false };
  };

  const bMk = markerFor(baselineRho);
  const iMk = markerFor(interventionRho);

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="svg-chart"
        role="img"
        aria-label="Queue utilisation curve showing baseline and intervention review load"
      >
        {/* Caution zone 80%-100% */}
        <rect
          x={xFor(0.8)}
          y={pad.top}
          width={xFor(1.0) - xFor(0.8)}
          height={plotH}
          fill="rgba(154, 77, 6, 0.08)"
        />
        {/* Overload zone >= 100% */}
        <rect
          x={xFor(1.0)}
          y={pad.top}
          width={width - pad.right + 44 - xFor(1.0)}
          height={plotH}
          fill="rgba(180, 35, 24, 0.11)"
        />
        <line
          x1={xFor(1.0)}
          x2={xFor(1.0)}
          y1={pad.top}
          y2={pad.top + plotH}
          stroke="#B42318"
          strokeDasharray="3 3"
        />
        <text
          x={xFor(1.0) + 4}
          y={pad.top + 11}
          fontSize="9"
          fontFamily="IBM Plex Mono, monospace"
          fill="#B42318"
        >
          100%+ Cap
        </text>

        {/* Grid lines */}
        {[0, 5, 10, 15, 20].map((v) => (
          <g key={v}>
            <line x1={pad.left} x2={xFor(1.0)} y1={yFor(v)} y2={yFor(v)} stroke="#ECEAE3" />
            <text
              x={pad.left - 7}
              y={yFor(v) + 3.5}
              textAnchor="end"
              fontSize="9.5"
              fontFamily="IBM Plex Mono, monospace"
              fill="#68737D"
            >
              {v}×
            </text>
          </g>
        ))}

        {/* Hyperbolic utilisation curve */}
        <path d={curvePath} fill="none" stroke="#0E6B6B" strokeWidth="2.2" />

        {/* Baseline marker */}
        <circle cx={bMk.x} cy={bMk.y} r="5.5" fill="#14191F" stroke="#FFFFFF" strokeWidth="1.5" />
        {/* Intervention marker */}
        <circle
          cx={iMk.x}
          cy={iMk.y}
          r="6.5"
          fill={interventionRho >= 1 ? '#B42318' : interventionRho >= 0.8 ? '#D97706' : '#0E6B6B'}
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {/* X axis ticks */}
        {[0.2, 0.5, 0.8, 1.0].map((r) => (
          <text
            key={r}
            x={xFor(r)}
            y={height - 9}
            textAnchor="middle"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#68737D"
          >
            {(r * 100).toFixed(0)}%
          </text>
        ))}
      </svg>

      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#14191F', borderRadius: '50%' }} />
          Baseline load: {(baselineRho * 100).toFixed(0)}%
        </span>
        <span className="legend-item">
          <span
            className="legend-swatch"
            style={{
              background:
                interventionRho >= 1 ? '#B42318' : interventionRho >= 0.8 ? '#D97706' : '#0E6B6B',
              borderRadius: '50%',
            }}
          />
          With intervention: {(interventionRho * 100).toFixed(0)}%
        </span>
        <span className="legend-item" style={{ color: '#68737D' }}>
          Queue wait multiplier rises steeply above 80% reviewer load
        </span>
      </div>
    </div>
  );
}

/**
 * Mode B vector SVG chart: observed stage breakdown bar showing where calendar days sit.
 */
export function TraceStageBreakdownChart({ trace }: { trace: TraceAnalysisResult }) {
  const segments = [
    { name: 'Drafting / prep', days: trace.meanProductionDays, color: '#334E68' },
    { name: 'Review queue wait', days: trace.meanQueueWaitDays, color: '#B42318' },
    { name: 'Active review', days: trace.meanActiveReviewDays, color: '#0E6B6B' },
    { name: 'Rework & clarification', days: trace.meanReworkDays, color: '#D97706' },
  ];
  const totalDays = Math.max(
    0.1,
    segments.reduce((acc, s) => acc + Math.max(0, s.days), 0),
  );

  const width = 520;
  const barLeft = 6;
  const barWidth = 508;
  const barY = 18;
  const barHeight = 32;

  let cursor = barLeft;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} 74`}
        className="svg-chart"
        role="img"
        aria-label="Observed calendar days breakdown across drafting, review queue wait, active checking, and rework"
      >
        <rect x={barLeft} y={barY} width={barWidth} height={barHeight} rx="4" fill="#EFEDE6" />
        {segments.map((seg) => {
          const share = Math.max(0, seg.days) / totalDays;
          const w = share * barWidth;
          const x = cursor;
          cursor += w;
          if (w < 1) return null;
          return (
            <g key={seg.name}>
              <rect x={x} y={barY} width={w} height={barHeight} fill={seg.color}>
                <title>{`${seg.name}: ${seg.days.toFixed(1)} calendar days (${Math.round(share * 100)}%)`}</title>
              </rect>
              {w >= 46 && (
                <text
                  x={x + w / 2}
                  y={barY + 20}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  fill="#FFFFFF"
                >
                  {Math.round(share * 100)}%
                </text>
              )}
            </g>
          );
        })}
        <text
          x={barLeft}
          y={67}
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
          fill="#68737D"
        >
          Sum of tracked stage averages: {totalDays.toFixed(1)} calendar days
        </text>
      </svg>

      <div className="chart-legend">
        {segments.map((seg) => {
          const pct = Math.round((Math.max(0, seg.days) / totalDays) * 100);
          return (
            <span key={seg.name} className="legend-item">
              <span className="legend-swatch" style={{ background: seg.color }} />
              {seg.name}: {seg.days.toFixed(1)}d ({pct}%)
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Mode B vector SVG chart: cycle-time quantiles (p50, p75, p90) vs finite-window residence mean.
 */
export function TraceCycleDistributionChart({ trace }: { trace: TraceAnalysisResult }) {
  const bars = [
    { label: 'Median (p50)', val: trace.elapsedDaysP50, color: '#0E6B6B', note: 'Half accepted faster' },
    { label: '75th pct (p75)', val: trace.elapsedDaysP75, color: '#334E68', note: 'Upper quartile' },
    { label: 'Tail (p90)', val: trace.elapsedDaysP90, color: '#B42318', note: 'Slowest 10% of releases' },
    {
      label: 'Window avg (incl. open)',
      val: trace.littleMeanResidenceDays,
      color: '#D97706',
      note: 'Finite-window occupancy',
    },
  ];

  const maxVal = Math.max(1, ...bars.map((b) => b.val));
  const width = 520;
  const barLeft = 152;
  const barMaxWidth = 296;
  const rowGap = 32;

  return (
    <svg
      viewBox={`0 0 ${width} ${bars.length * rowGap + 14}`}
      className="svg-chart"
      role="img"
      aria-label="Accepted cycle time percentiles compared with finite-window residence average"
    >
      {bars.map((b, idx) => {
        const y = idx * rowGap + 10;
        const w = Math.max(2, (b.val / maxVal) * barMaxWidth);
        return (
          <g key={b.label}>
            <text x="0" y={y + 14} fontSize="11.5" fontWeight="500" fill="#14191F">
              {b.label}
            </text>
            <rect x={barLeft} y={y + 2} width={barMaxWidth} height={18} rx="3" fill="#EFEDE6" />
            <rect x={barLeft} y={y + 2} width={w} height={18} rx="3" fill={b.color}>
              <title>{`${b.label}: ${b.val.toFixed(1)} calendar days (${b.note})`}</title>
            </rect>
            <text
              x={barLeft + barMaxWidth + 10}
              y={y + 15}
              fontSize="11.5"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
              fill="#14191F"
            >
              {b.val.toFixed(1)}d
            </text>
          </g>
        );
      })}
    </svg>
  );
}
