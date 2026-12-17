'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Phone,
  Mail,
  TrendingUp,
  Download,
  RefreshCw,
  Award,
  Target,
} from 'lucide-react';
import { cn } from '@/lib/utils';

function formatDuration(seconds) {
  const s = Number(seconds || 0);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

const STAGE_COLORS = [
  'bg-[var(--color-blue-600)]',
  'bg-emerald-500',
  'bg-rose-500',
  'bg-amber-500',
  'bg-sky-500',
];

export default function ReportsPage() {
  const [range, setRange] = useState('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [visibleSeries, setVisibleSeries] = useState({
    leads: true,
    emails: true,
    calls: true,
  });

  const toggleSeries = (key) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const fetchReports = useCallback(async () => {
    if (range === 'custom' && (!fromDate || !toDate)) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom') {
        params.set('from', fromDate);
        params.set('to', toDate);
      }
      const res = await fetch(`/api/reports?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load reports');
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, fromDate, toDate]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const exportCsv = () => {
    if (!data?.agentPerformance?.length) return;
    const headers = [
      'Agent',
      'Role',
      'Assigned Leads',
      'Won Leads',
      'Conversion %',
      'Calls Made',
      'Avg Call (sec)',
      'Emails Sent',
    ];
    const rows = data.agentPerformance.map((a) => {
      const assigned = Number(a.assigned_leads || 0);
      const won = Number(a.won_leads || 0);
      const conv = assigned > 0 ? ((won / assigned) * 100).toFixed(1) : '0.0';
      return [
        `"${(a.name || '').replace(/"/g, '""')}"`,
        `"${(a.role || '').replace(/"/g, '""')}"`,
        assigned,
        won,
        conv,
        Number(a.calls_made || 0),
        Number(a.avg_call_sec || 0),
        Number(a.emails_sent || 0),
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crm-team-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpis = data?.kpis || {};
  const statusList = data?.statusBreakdown || [];
  const sourceList = data?.sourceBreakdown || [];
  const agentList = data?.agentPerformance || [];
  const trendList = data?.dailyTrend || [];

  const totalLeads = Number(kpis.totalLeads || 0);
  const maxSource = Math.max(1, ...sourceList.map((s) => Number(s.total || 0)));
  const maxTrend = Math.max(
    1,
    ...trendList.flatMap((t) => [
      visibleSeries.leads ? Number(t.leads || 0) : 0,
      visibleSeries.emails ? Number(t.emails || 0) : 0,
      visibleSeries.calls ? Number(t.calls || 0) : 0,
    ])
  );

  // Build SVG area/line points for Daily Lead Trend (Leads, Emails, Calls)
  const svgW = 800;
  const svgH = 160;
  const padX = 16;
  const padY = 16;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const trendPoints = trendList.map((t, idx) => {
    const x = trendList.length > 1 ? padX + (idx / (trendList.length - 1)) * plotW : svgW / 2;
    const yLeads = padY + plotH - (Number(t.leads || 0) / maxTrend) * plotH;
    const yEmails = padY + plotH - (Number(t.emails || 0) / maxTrend) * plotH;
    const yCalls = padY + plotH - (Number(t.calls || 0) / maxTrend) * plotH;
    return { x, yLeads, yEmails, yCalls, ...t };
  });

  const buildPath = (key) =>
    trendPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p[key].toFixed(1)}`)
      .join(' ');

  const leadsPath = buildPath('yLeads');
  const emailsPath = buildPath('yEmails');
  const callsPath = buildPath('yCalls');
  const areaPath =
    trendPoints.length > 0
      ? `${leadsPath} L ${trendPoints[trendPoints.length - 1].x.toFixed(1)} ${(svgH - padY).toFixed(1)} L ${trendPoints[0].x.toFixed(1)} ${(svgH - padY).toFixed(1)} Z`
      : '';

  return (
    <div className="p-6 w-full space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-blue-600)] mb-0.5">
            REPORTS / TEAM ANALYTICS
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Reports & Team Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track lead conversion, team activity, calls, and lead sources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5">
            {[
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
              { id: 'all', label: 'All Time' },
              { id: 'custom', label: 'Custom' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setRange(opt.id)}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-semibold transition',
                  range === opt.id
                    ? 'bg-[var(--color-blue-600)] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {range === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          )}

          <button
            onClick={fetchReports}
            disabled={loading}
            className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={exportCsv}
            disabled={!agentList.length}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Total Leads</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {loading ? '—' : totalLeads}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Across {sourceList.length} sources
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Deals Won</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">
            {loading ? '—' : kpis.wonLeads ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Converted enquiries</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Conversion Rate</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {loading ? '—' : `${kpis.conversionRate ?? 0}%`}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Won / total leads</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Total Calls</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-900/30 text-sky-600 flex items-center justify-center">
              <Phone className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {loading ? '—' : kpis.totalCalls ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Avg: {formatDuration(kpis.avgCallDuration)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Emails Sent</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {loading ? '—' : kpis.totalEmails ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Outbound campaigns</div>
        </div>
      </div>

      {/* Funnel & Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Lead Funnel & Stage Breakdown
              </h2>
              <p className="text-xs text-slate-400">Current pipeline distribution across stages</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] text-[10px] font-bold uppercase">
              {totalLeads} LEADS
            </span>
          </div>

          {statusList.length === 0 ? (
            <p className="text-xs text-slate-400">No lead data for this period.</p>
          ) : (
            <div className="space-y-3.5">
              {statusList.map((s, idx) => {
                const count = Number(s.count || 0);
                const pct = totalLeads > 0 ? ((count / totalLeads) * 100).toFixed(1) : '0.0';
                const barColor = STAGE_COLORS[idx % STAGE_COLORS.length];
                return (
                  <div key={s.status}>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{s.status}</span>
                      <span className="text-slate-600 dark:text-slate-400">
                        <strong className="text-slate-900 dark:text-white">{count}</strong> ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full', barColor)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Lead Source Breakdown
              </h2>
              <p className="text-xs text-slate-400">Volume and win rate by acquisition channel</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold uppercase">
              {sourceList.length} SOURCES
            </span>
          </div>

          {sourceList.length === 0 ? (
            <p className="text-xs text-slate-400">No source data for this period.</p>
          ) : (
            <div className="space-y-3">
              {sourceList.map((src) => {
                const total = Number(src.total || 0);
                const won = Number(src.won || 0);
                const conv = total > 0 ? ((won / total) * 100).toFixed(0) : 0;
                const pct = Math.round((total / maxSource) * 100);
                return (
                  <div key={src.source}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{src.source}</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-900 dark:text-white">{total}</strong> ({won} won · {conv}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Daily Lead Trend (SVG Area Chart) */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Daily Lead Trend</h2>
              <p className="text-xs text-slate-400">New enquiries captured across the selected period</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => toggleSeries('leads')}
              className={cn(
                'inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition cursor-pointer',
                visibleSeries.leads
                  ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  : 'text-slate-400 line-through opacity-60 hover:opacity-80'
              )}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-blue-600)]" />
              New Leads ({totalLeads})
            </button>
            <button
              type="button"
              onClick={() => toggleSeries('emails')}
              className={cn(
                'inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition cursor-pointer',
                visibleSeries.emails
                  ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  : 'text-slate-400 line-through opacity-60 hover:opacity-80'
              )}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Emails ({kpis.totalEmails ?? 0})
            </button>
            <button
              type="button"
              onClick={() => toggleSeries('calls')}
              className={cn(
                'inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition cursor-pointer',
                visibleSeries.calls
                  ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  : 'text-slate-400 line-through opacity-60 hover:opacity-80'
              )}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
              Calls ({kpis.totalCalls ?? 0})
            </button>
          </div>
        </div>

        {trendPoints.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No daily trend data for this period.</p>
        ) : (
          <div className="w-full">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 overflow-visible">
              <defs>
                <linearGradient id="leadTrendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-blue-600)" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="var(--color-blue-600)" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((ratio) => (
                <line
                  key={ratio}
                  x1={padX}
                  x2={svgW - padX}
                  y1={padY + plotH * ratio}
                  y2={padY + plotH * ratio}
                  stroke="currentColor"
                  className="text-slate-100 dark:text-slate-800"
                  strokeDasharray="4 4"
                />
              ))}
              {visibleSeries.leads && areaPath && <path d={areaPath} fill="url(#leadTrendGrad)" />}
              {visibleSeries.leads && leadsPath && (
                <path
                  d={leadsPath}
                  fill="none"
                  stroke="var(--color-blue-600)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {visibleSeries.emails && emailsPath && (
                <path
                  d={emailsPath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {visibleSeries.calls && callsPath && (
                <path
                  d={callsPath}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {trendPoints.map((p) => (
                <g key={p.day}>
                  {visibleSeries.leads && (
                    <circle cx={p.x} cy={p.yLeads} r="3" fill="#fff" stroke="var(--color-blue-600)" strokeWidth="2">
                      <title>{`${p.day} — Leads: ${p.leads}, Emails: ${p.emails}, Calls: ${p.calls}`}</title>
                    </circle>
                  )}
                  {visibleSeries.emails && (
                    <circle cx={p.x} cy={p.yEmails} r="2.5" fill="#fff" stroke="#10b981" strokeWidth="1.8" />
                  )}
                  {visibleSeries.calls && (
                    <circle cx={p.x} cy={p.yCalls} r="2.5" fill="#fff" stroke="#0ea5e9" strokeWidth="1.8" />
                  )}
                </g>
              ))}
            </svg>
            <div className="flex justify-between text-[10px] text-slate-400 px-3 mt-1">
              {trendPoints
                .filter((_, i) => i === 0 || i === trendPoints.length - 1 || i % Math.max(1, Math.floor(trendPoints.length / 6)) === 0)
                .map((p) => (
                  <span key={p.day}>{p.day.slice(5)}</span>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Team / Agent Performance Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Team / Agent Performance
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] text-[10px] font-bold uppercase">
            {agentList.length} MEMBERS
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="px-5 py-3">Agent</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Assigned</th>
                <th className="px-4 py-3 text-right">Won</th>
                <th className="px-4 py-3 text-right">Conversion</th>
                <th className="px-4 py-3 text-right">Calls</th>
                <th className="px-4 py-3 text-right">Avg Call</th>
                <th className="px-5 py-3 text-right">Emails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {agentList.map((a) => {
                const assigned = Number(a.assigned_leads || 0);
                const won = Number(a.won_leads || 0);
                const conv = assigned > 0 ? ((won / assigned) * 100).toFixed(1) : '0.0';
                return (
                  <tr key={a.user_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{a.name}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold capitalize">
                        {a.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">{assigned}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600">{won}</td>
                    <td className="px-4 py-3 text-right">{conv}%</td>
                    <td className="px-4 py-3 text-right">{Number(a.calls_made || 0)}</td>
                    <td className="px-4 py-3 text-right text-slate-500">{formatDuration(a.avg_call_sec)}</td>
                    <td className="px-5 py-3 text-right">{Number(a.emails_sent || 0)}</td>
                  </tr>
                );
              })}
              {agentList.length === 0 && !loading && (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                    No team data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
