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
import * as XLSX from 'xlsx';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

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
  const [trendMode, setTrendMode] = useState('curve');
  const [sendingReport, setSendingReport] = useState(false);
  const [reportNotice, setReportNotice] = useState('');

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

  const exportExcel = () => {
    if (!data?.agentPerformance?.length) return;
    const rows = data.agentPerformance.map((a) => {
      const assigned = Number(a.assigned_leads || 0);
      const won = Number(a.won_leads || 0);
      const conv = assigned > 0 ? Number(((won / assigned) * 100).toFixed(1)) : 0;
      return {
        Agent: a.name || '',
        Role: a.role || '',
        'Assigned Leads': assigned,
        'Won Leads': won,
        'Conversion %': conv,
        'Calls Made': Number(a.calls_made || 0),
        'Avg Call (sec)': Number(a.avg_call_sec || 0),
        'Emails Sent': Number(a.emails_sent || 0),
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 24 },
      { wch: 14 },
      { wch: 16 },
      { wch: 14 },
      { wch: 15 },
      { wch: 13 },
      { wch: 16 },
      { wch: 14 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Team Report');
    XLSX.writeFile(wb, `crm-team-report-${range}.xlsx`);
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
            onClick={async () => {
              setSendingReport(true);
              setReportNotice('');
              try {
                const res = await fetch('/api/cron/send-daily-report', { method: 'POST' });
                const json = await res.json();
                if (!res.ok) throw new Error(json.error || 'Failed to send daily report');
                setReportNotice(
                  json.sentTo?.length
                    ? `Daily report sent to: ${json.sentTo.join(', ')}`
                    : json.message || 'Done'
                );
              } catch (err) {
                setReportNotice(`Error: ${err.message}`);
              } finally {
                setSendingReport(false);
              }
            }}
            disabled={sendingReport}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 shadow-sm cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            {sendingReport ? 'Sending...' : 'Send Daily Report'}
          </button>

          <button
            onClick={exportExcel}
            disabled={!agentList.length}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      {reportNotice && (
        <div className={`p-3.5 rounded-xl border text-xs font-medium ${reportNotice.startsWith('Error:') ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
          {reportNotice}
        </div>
      )}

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

      {/* Daily Lead Trend (Curve / Bars Chart) */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Daily Lead Trend</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  LIVE
                </span>
              </div>
              <p className="text-xs text-slate-400">New enquiries &amp; outreach captured across the selected period</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => toggleSeries('leads')}
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition cursor-pointer',
                visibleSeries.leads
                  ? 'bg-blue-50/70 border-blue-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
                  : 'border-slate-200 text-slate-400 line-through opacity-60'
              )}
            >
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              New Leads <span className="font-semibold text-blue-600">({totalLeads})</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSeries('emails')}
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition cursor-pointer',
                visibleSeries.emails
                  ? 'bg-emerald-50/70 border-emerald-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
                  : 'border-slate-200 text-slate-400 line-through opacity-60'
              )}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              Emails <span className="font-semibold text-emerald-600">({kpis.totalEmails ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSeries('calls')}
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition cursor-pointer',
                visibleSeries.calls
                  ? 'bg-violet-50/70 border-violet-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
                  : 'border-slate-200 text-slate-400 line-through opacity-60'
              )}
            >
              <span className="w-2 h-2 rounded-full bg-violet-600" />
              Calls <span className="font-semibold text-violet-600">({kpis.totalCalls ?? 0})</span>
            </button>

            <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 ml-1">
              <button
                type="button"
                onClick={() => setTrendMode('curve')}
                className={cn(
                  'px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer',
                  trendMode === 'curve'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-300'
                )}
              >
                Curve
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('bars')}
                className={cn(
                  'px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer',
                  trendMode === 'bars'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-300'
                )}
              >
                Bars
              </button>
            </div>
          </div>
        </div>

        {/* 3 Summary Strips */}
        {trendPoints.length > 0 && (() => {
          const peakPt = trendPoints.reduce((best, p) => (Number(p.leads || 0) > Number(best.leads || 0) ? p : best), trendPoints[0]);
          const peakDateStr = peakPt?.day ? new Date(peakPt.day).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }) : '-';
          const outreachRatio = totalLeads > 0 ? (((kpis.totalEmails ?? 0) / totalLeads) * 100).toFixed(1) : '0.0';
          const firstDay = trendPoints[0]?.day?.slice(5) || '';
          const lastDay = trendPoints[trendPoints.length - 1]?.day?.slice(5) || '';
          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Peak Intake</span>
                <span className="text-xs font-semibold text-blue-600">{peakDateStr} · {peakPt?.leads || 0} leads</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Outreach Ratio</span>
                <span className="text-xs font-semibold text-emerald-600">{outreachRatio}% emailed</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Period Window</span>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{firstDay} to {lastDay}</span>
              </div>
            </div>
          );
        })()}

        {trendPoints.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No daily trend data for this period.</p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {trendMode === 'curve' ? (
                <AreaChart
                  data={trendPoints.map((p) => ({
                    ...p,
                    label: p.day ? new Date(p.day).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }) : p.day,
                    leads: Number(p.leads || 0),
                    emails: Number(p.emails || 0),
                    calls: Number(p.calls || 0),
                  }))}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="rptLeadsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="rptEmailsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#15803d" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#15803d" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="rptCallsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '12px' }} />
                  {visibleSeries.leads && (
                    <Area type="monotone" dataKey="leads" name="New Leads" stroke="#2563eb" strokeWidth={2.5} fill="url(#rptLeadsFill)" dot={{ r: 3.5, fill: '#fff', stroke: '#2563eb', strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={true} animationDuration={800} />
                  )}
                  {visibleSeries.emails && (
                    <Area type="monotone" dataKey="emails" name="Emails" stroke="#15803d" strokeWidth={2} fill="url(#rptEmailsFill)" dot={{ r: 3, fill: '#fff', stroke: '#15803d', strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={true} animationDuration={800} />
                  )}
                  {visibleSeries.calls && (
                    <Area type="monotone" dataKey="calls" name="Calls" stroke="#7c3aed" strokeWidth={2} fill="url(#rptCallsFill)" dot={{ r: 3, fill: '#fff', stroke: '#7c3aed', strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={true} animationDuration={800} />
                  )}
                </AreaChart>
              ) : (
                <BarChart
                  data={trendPoints.map((p) => ({
                    ...p,
                    label: p.day ? new Date(p.day).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }) : p.day,
                    leads: Number(p.leads || 0),
                    emails: Number(p.emails || 0),
                    calls: Number(p.calls || 0),
                  }))}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '12px' }} />
                  {visibleSeries.leads && <Bar dataKey="leads" name="New Leads" fill="#2563eb" radius={[4, 4, 0, 0]} barSize={14} isAnimationActive={true} />}
                  {visibleSeries.emails && <Bar dataKey="emails" name="Emails" fill="#15803d" radius={[4, 4, 0, 0]} barSize={14} isAnimationActive={true} />}
                  {visibleSeries.calls && <Bar dataKey="calls" name="Calls" fill="#7c3aed" radius={[4, 4, 0, 0]} barSize={14} isAnimationActive={true} />}
                </BarChart>
              )}
            </ResponsiveContainer>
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
