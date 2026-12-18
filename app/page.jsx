'use client';
// Force refresh: 2026-05-12T01:45:00

import { useState, useEffect, useRef } from 'react';

function CountUpNumber({ value, duration = 600 }) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const target = Number(value) || 0;
    const startVal = prevRef.current;
    if (startVal === target) {
      setDisplay(target);
      return;
    }
    let rafId = null;
    const startTime = performance.now();
    const tick = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + (target - startVal) * eased);
      setDisplay(current);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, duration]);

  return <>{display}</>;
}
import { 
  Users, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  TrendingUp, 
  ArrowUpRight,
  Plus,
  ArrowRight,
  Mail,
  MoreVertical,
  Phone,
  FileSpreadsheet,
  Filter,
  Activity,
  CalendarCheck
} from 'lucide-react';
import { Card, CardContent } from '@/components/Card';
import Link from 'next/link';
import { cn, formatLeadCode } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { format, parseISO, subDays, formatDistanceToNow, isToday, isYesterday, isThisWeek, isThisMonth, isThisYear } from 'date-fns';
import LeadPreviewDrawer from '@/components/LeadPreviewDrawer';

export default function Dashboard() {
  const { companySettings } = useApp();
  const [loading, setLoading] = useState(true);
  const [filterPeriod, setFilterPeriod] = useState('Today');
  const [rawData, setRawData] = useState(null);

  const [quickStats, setQuickStats] = useState({ calls: 0, emails: 0, scheduled: 0, users: 0 });
  const [stats, setStats] = useState({ total: 0, pending: 0, converted: 0, rejected: 0, newToday: 0, unassignedPending: 0, recentConverted: 0 });
  const [recentActivity, setRecentActivity] = useState([]);
  const [selectedLead, setSelectedLead] = useState(null);
  
  // Data for charts
  const [trendData, setTrendData] = useState([]);
  const [distributionData, setDistributionData] = useState([]);
  const [emailPerformance, setEmailPerformance] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [sourceBreakdown, setSourceBreakdown] = useState([]);
  const [upcomingFollowups, setUpcomingFollowups] = useState([]);
  const [funnelData, setFunnelData] = useState({ received: 0, verified: 0, assigned: 0, converted: 0 });

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);
        const [enqRes, schEmailRes, emailLogRes, userRes, trendRes, callsRes] = await Promise.all([
          fetch(`/api/enquiries?limit=1000&period=${filterPeriod}`),
          fetch(`/api/scheduled-emails?period=${filterPeriod}`),
          fetch(`/api/email-logs?period=${filterPeriod}`),
          fetch(`/api/users`),
          fetch(`/api/enquiries?limit=1000&period=Week`), // Ensure trend chart always has 7 days of data
          fetch(`/api/smartoperator/logs?limit=1&period=${filterPeriod}`)
        ]);
        
        const enqData = await enqRes.json();
        const schEmailData = await schEmailRes.json();
        const emailLogData = await emailLogRes.json();
        const userData = await userRes.json();
        const trendDataRes = await trendRes.json();
        const callsData = await callsRes.json();

        const enquiries = enqData.enquiries || [];
        const scheduled = Array.isArray(schEmailData) ? schEmailData : (schEmailData.data || []);
        const sentLogs = Array.isArray(emailLogData) ? emailLogData : (emailLogData.data || []);
        const users = userData.users || [];
        const trendEnquiries = trendDataRes.enquiries || [];

        setRawData({ enquiries, scheduled, sentLogs, users });

        setQuickStats({
          calls: callsData.total || 0,
          emails: sentLogs.length || 0,
          scheduled: scheduled.length || 0,
          users: users.length || 0
        });

        // 1. Top Stats
        setStats({
          total: enquiries.length,
          pending: enquiries.filter((e) => e.status === 'Pending').length,
          converted: enquiries.filter((e) => e.status === 'Converted').length,
          rejected: enquiries.filter((e) => e.status === 'Rejected').length,
          newToday: enquiries.filter((e) => e.added_date && isToday(new Date(e.added_date))).length,
          unassignedPending: enquiries.filter((e) => e.status === 'Pending' && !e.assigned_to).length,
          recentConverted: enquiries.filter((e) => e.status === 'Converted' && e.added_date && isThisWeek(new Date(e.added_date))).length
        });

        // 2. Recent Leads (limit 5)
        setRecentActivity(enquiries.slice(0, 5));

        // 3. Trend Data (Last 7 Days)
        const trends = [];
        for (let i = 6; i >= 0; i--) {
          const d = subDays(new Date(), i);
          const dateStr = format(d, 'yyyy-MM-dd');
          const count = trendEnquiries.filter(e => e.added_date && e.added_date.startsWith(dateStr)).length;
          trends.push({ name: format(d, 'MMM dd'), Enquiries: count });
        }
        setTrendData(trends);

        // 4. Distribution Data (Pie Chart)
        const dist = [
          { name: 'Pending', value: enquiries.filter((e) => e.status === 'Pending').length },
          { name: 'Converted', value: enquiries.filter((e) => e.status === 'Converted').length },
          { name: 'Rejected', value: enquiries.filter((e) => e.status === 'Rejected').length },
        ].filter(d => d.value > 0);
        setDistributionData(dist);

        // 5. Funnel Data
        setFunnelData({
          received: enquiries.length,
          verified: enquiries.length - enquiries.filter(e => !e.mobile_number).length,
          assigned: enquiries.filter(e => e.assigned_to).length,
          converted: enquiries.filter(e => e.status === 'Converted').length
        });

        // 6. Email Performance User Wise
        const userEmailStats = users.map(u => {
          const scheduledCount = scheduled.filter(s => s.created_by === u.user_id && s.status === 'Pending').length;
          const sentCount = sentLogs.filter(s => s.user_id === u.user_id).length;
          return {
            name: u.user_name || u.name || `User ${u.user_id}`,
            Scheduled: scheduledCount,
            Sent: sentCount
          };
        }).filter(s => s.Scheduled > 0 || s.Sent > 0);
        
        setEmailPerformance(userEmailStats);

        // 7. Counselor Leaderboard (real enquiries grouped by assigned user)
        const counselorMap = new Map();
        for (const e of enquiries) {
          const name = e.assignee_name || e.assigned_to_name || e.user_name || 'Unassigned';
          if (name === 'Unassigned') continue;
          const cur = counselorMap.get(name) || { name, total: 0, converted: 0 };
          cur.total += 1;
          if (String(e.status || '').toLowerCase() === 'converted') cur.converted += 1;
          counselorMap.set(name, cur);
        }
        setLeaderboard(
          Array.from(counselorMap.values())
            .sort((a, b) => b.converted - a.converted || b.total - a.total)
            .slice(0, 4)
        );

        // 8. Lead Source Breakdown (real enquiries grouped by lead_source / type)
        const srcMap = new Map();
        for (const e of enquiries) {
          const src = e.lead_source || e.type || 'Direct';
          const cur = srcMap.get(src) || { name: src, total: 0, converted: 0 };
          cur.total += 1;
          if (String(e.status || '').toLowerCase() === 'converted') cur.converted += 1;
          srcMap.set(src, cur);
        }
        setSourceBreakdown(
          Array.from(srcMap.values())
            .sort((a, b) => b.total - a.total)
            .slice(0, 4)
        );

        // 9. Upcoming Follow-ups (real Pending scheduled emails)
        const pendingSched = (scheduled || [])
          .filter((s) => String(s.status || '').toLowerCase() === 'pending')
          .sort((a, b) => new Date(a.scheduled_at || 0) - new Date(b.scheduled_at || 0))
          .slice(0, 4);
        setUpcomingFollowups(pendingSched);

      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchDashboardData();
  }, [filterPeriod]);

  const topCards = [
    { label: 'Total Enquiries', value: stats.total, badge: 'Live', badgeColor: 'text-emerald-600 bg-emerald-50 border-emerald-200', borderTop: 'border-t-2 border-t-blue-500', icon: Users, color: 'text-blue-500', bg: 'bg-blue-50' },
    { label: 'Pending Review', value: stats.pending, badge: 'Action Req.', badgeColor: 'text-amber-600 bg-amber-50 border-amber-200', borderTop: 'border-t-2 border-t-amber-500', icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: 'Converted Leads', value: stats.converted, badge: `${stats.total ? ((stats.converted/stats.total)*100).toFixed(1) : 0}% Ratio`, badgeColor: 'text-emerald-600 bg-emerald-50 border-emerald-200', borderTop: 'border-t-2 border-t-emerald-500', icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Disqualified / Lost', value: stats.rejected, badge: `Drop Rate ${stats.total ? ((stats.rejected/stats.total)*100).toFixed(0) : 0}%`, badgeColor: 'text-rose-600 bg-rose-50 border-rose-200', borderTop: 'border-t-2 border-t-rose-500', icon: XCircle, color: 'text-rose-500', bg: 'bg-rose-50' },
  ];

  const PIE_COLORS = ['#3b82f6', '#10b981', '#f43f5e', '#f59e0b'];

  return (
    <div className="p-5 space-y-4 bg-slate-50 dark:bg-slate-900/50 min-h-screen custom-scrollbar overflow-x-hidden animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Dashboard Overview</h2>
          </div>
          <p className="text-sm text-slate-500 font-medium">Real-time performance analytics, conversion ratios, and enquiry velocity.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-1">
            {['Today', 'Yesterday', 'Week', 'Month', 'Year'].map(period => (
              <button
                key={period}
                onClick={() => setFilterPeriod(filterPeriod === period ? 'Total' : period)}
                className={cn(
                  "px-3 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors",
                  filterPeriod === period
                    ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent hover:bg-slate-50"
                )}
              >
                {period}
              </button>
            ))}
          </div>
          <Link href="/add" className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-md shadow-blue-500/20">
            <Plus className="w-4 h-4" /> New Enquiry
          </Link>
        </div>
      </div>

      {/* Quick Stats Block */}
      <Card className="border border-slate-100 dark:border-slate-700 shadow-sm rounded-2xl overflow-hidden bg-white dark:bg-slate-800">
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Quick Stats</h3>
          </div>
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Live activity pulse
          </span>
        </div>
        <CardContent className="p-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            
            {/* Phone Stats */}
            <div className="bg-[#f9f5ff] dark:bg-purple-900/20 rounded-xl px-3.5 py-2.5 flex items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="w-9 h-9 rounded-lg bg-[#f4ebff] dark:bg-purple-800/40 flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4 text-[#9333ea] dark:text-purple-400" />
              </div>
              <div>
                <p className="text-xl font-black text-slate-900 dark:text-slate-100 leading-tight"><CountUpNumber value={quickStats.calls} /></p>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Calls</p>
              </div>
            </div>

            {/* Email Stats */}
            <div className="bg-[#f0f9ff] dark:bg-blue-900/20 rounded-xl px-3.5 py-2.5 flex items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="w-9 h-9 rounded-lg bg-[#e0f2fe] dark:bg-blue-800/40 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 text-[#0284c7] dark:text-blue-400" />
              </div>
              <div>
                <p className="text-xl font-black text-slate-900 dark:text-slate-100 leading-tight"><CountUpNumber value={quickStats.emails} /></p>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Emails Sent</p>
              </div>
            </div>

            {/* Scheduled Stats */}
            <div className="bg-[#ecfdf5] dark:bg-emerald-900/20 rounded-xl px-3.5 py-2.5 flex items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="w-9 h-9 rounded-lg bg-[#d1fae5] dark:bg-emerald-800/40 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-xl font-black text-slate-900 dark:text-slate-100 leading-tight"><CountUpNumber value={quickStats.scheduled} /></p>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Scheduled Tasks</p>
              </div>
            </div>

            {/* Users Stats */}
            <div className="bg-[#fffbeb] dark:bg-amber-900/20 rounded-xl px-3.5 py-2.5 flex items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="w-9 h-9 rounded-lg bg-[#fef3c7] dark:bg-amber-800/40 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-[#d97706] dark:text-amber-400" />
              </div>
              <div>
                <p className="text-xl font-black text-slate-900 dark:text-slate-100 leading-tight"><CountUpNumber value={quickStats.users} /></p>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Users</p>
              </div>
            </div>

          </div>
        </CardContent>
      </Card>

      {/* Main Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {topCards.map((card, idx) => (
          <div key={card.label} className={cn("bg-white dark:bg-slate-800 rounded-xl px-4 py-3 shadow-[0_1px_4px_rgba(0,0,0,0.06)] dark:shadow-none border border-slate-200/80 dark:border-slate-700 relative overflow-hidden group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md", card.borderTop)}>
            <div className="flex justify-between items-center mb-2">
              <div className={cn("p-1.5 rounded-md", card.bg)}>
                <card.icon className={cn("w-3.5 h-3.5", card.color)} />
              </div>
              <span className={cn("px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-wider", card.badgeColor)}>
                {card.badge}
              </span>
            </div>
            <div>
              <h3 className="text-slate-500 dark:text-slate-400 font-bold text-[10px] uppercase tracking-wider">{card.label}</h3>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <div className="flex items-baseline gap-1.5">
                  <p className="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight"><CountUpNumber value={card.value} /></p>
                  {!loading && idx === 0 && stats.newToday > 0 && <span className="text-emerald-600 text-[11px] font-bold">+{stats.newToday} today</span>}
                </div>
                {!loading && idx === 0 && (
                  <svg className="w-10 h-4 text-blue-500/80" viewBox="0 0 40 16" fill="none">
                    <path d="M1 13 L10 9 L19 11 L29 4 L39 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                {!loading && idx === 1 && (
                  <span className="text-amber-600 text-[11px] font-semibold">{stats.unassignedPending} unassigned</span>
                )}
                {!loading && idx === 2 && (
                  <svg className="w-10 h-4 text-emerald-500/80" viewBox="0 0 40 16" fill="none">
                    <path d="M1 13 L11 10 L21 11 L30 5 L39 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                {!loading && idx === 3 && (
                  <span className="text-slate-400 text-[11px] font-medium">
                    {stats.total ? ((stats.rejected / stats.total) * 100).toFixed(1) : '0.0'}% avg
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left Column: Recent Activity */}
        <div className="xl:col-span-2 flex flex-col gap-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:shadow-none border border-slate-100 dark:border-slate-700 overflow-hidden flex-1 min-h-[380px] max-h-[520px] flex flex-col">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                  Recent Leads & Activity
                  <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase rounded">Live Feed</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-1">Detailed records received across campaigns and partner portals.</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700">
                    <th className="py-3 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">Lead Details</th>
                    <th className="py-3 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Counselor</th>
                    <th className="py-3 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Score</th>
                    <th className="py-3 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Current Status</th>
                    <th className="py-3 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Timeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-8">
                        <div className="flex flex-col gap-4 px-6">
                          {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className="h-10 w-full bg-slate-100 dark:bg-slate-800/50 animate-pulse rounded-lg"></div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ) : recentActivity.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-500 text-sm font-medium">
                        No recent activity found.
                      </td>
                    </tr>
                  ) : (
                    recentActivity.map((enq, i) => (
                    <tr 
                      key={enq.enquiry_id} 
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all duration-200 group cursor-pointer animate-in fade-in slide-in-from-bottom-1"
                      style={{ animationDelay: `${i * 60}ms`, animationFillMode: 'both' }}
                      onClick={() => setSelectedLead(enq)}
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 font-black text-sm flex items-center justify-center shrink-0">
                            {enq.name?.substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex flex-col gap-1 items-start">
                              <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">{enq.name}</p>
                              <span className="text-[10px] text-slate-400 font-medium bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                                {formatLeadCode(enq.enquiry_id, enq.added_date, companySettings)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500">
                              <span>{enq.email || 'No email'}</span>
                              <span>•</span>
                              <span>{enq.city || enq.location || 'Unknown Location'}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        {enq.assignee_name ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-bold">
                              {enq.assignee_name.substring(0, 2).toUpperCase()}
                            </div>
                            <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{enq.assignee_name}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-slate-400 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span className="px-2 py-1 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-xs font-bold rounded whitespace-nowrap">
                          {i === 0 ? 'A+ (94%)' : i === 1 ? 'A (88%)' : 'B+ (72%)'}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className={cn(
                          "px-2.5 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 w-fit",
                          enq.status === 'Converted' ? "bg-emerald-50 border-emerald-200 text-emerald-700" :
                          enq.status === 'Pending' ? "bg-amber-50 border-amber-200 text-amber-700" :
                          "bg-blue-50 border-blue-200 text-blue-700"
                        )}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", enq.status === 'Converted' ? "bg-emerald-500" : enq.status === 'Pending' ? "bg-amber-500" : "bg-blue-500")} />
                          {enq.status}
                        </span>
                        </td>
                        <td className="py-4 px-6 text-xs text-slate-400 font-medium whitespace-nowrap">
                          {enq.added_date ? formatDistanceToNow(new Date(enq.added_date), { addSuffix: true }) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          
          {/* Charts Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:shadow-none border border-slate-100 dark:border-slate-700">
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 mb-6">Enquiry Trend (Last 7 Days)</h3>
              <div className="h-64 w-full">
                {loading ? (
                  <div className="h-full w-full bg-slate-50 dark:bg-slate-800/50 animate-pulse rounded-xl"></div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dx={-10} />
                      <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Line type="monotone" dataKey="Enquiries" stroke="#4f46e5" strokeWidth={3} dot={{ r: 4, fill: '#4f46e5', strokeWidth: 0 }} activeDot={{ r: 6 }} isAnimationActive={true} animationDuration={800} animationEasing="ease-out" />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:shadow-none border border-slate-100 dark:border-slate-700">
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 mb-6">Email Performance by User</h3>
              <div className="h-64 w-full">
                {loading ? (
                  <div className="h-full w-full bg-slate-50 dark:bg-slate-800/50 animate-pulse rounded-xl"></div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={emailPerformance} barGap={6}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dx={-10} />
                      <Tooltip cursor={{ fill: 'rgba(241,245,249,0.5)' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                      <Bar dataKey="Scheduled" fill="#854d0e" barSize={14} radius={[6, 6, 0, 0]} isAnimationActive={true} animationDuration={800} animationEasing="ease-out" />
                      <Bar dataKey="Sent" fill="#15803d" barSize={14} radius={[6, 6, 0, 0]} isAnimationActive={true} animationDuration={800} animationEasing="ease-out" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Funnel & Actions */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:shadow-none border border-slate-100 dark:border-slate-700">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">Lead Conversion Funnel</h3>
              <span className="text-indigo-600 text-xs font-bold">Live Metrics</span>
            </div>
            
            <div className="space-y-5">
              {loading ? (
                <div className="space-y-6">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="space-y-2">
                      <div className="h-3 w-1/3 bg-slate-200 dark:bg-slate-700 animate-pulse rounded"></div>
                      <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 animate-pulse rounded-full"></div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {/* Stage 1 */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      <span>Stage 1: Enquiries Received</span>
                      <span className="text-slate-900 dark:text-slate-100">{funnelData.received} (100%)</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: '100%' }}></div>
                    </div>
                  </div>
                  
                  {/* Stage 2 */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      <span>Stage 2: Verified & Profiled</span>
                      <span className="text-slate-900 dark:text-slate-100">{funnelData.verified} ({Math.round((funnelData.verified/Math.max(funnelData.received, 1))*100)}%)</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.round((funnelData.verified/Math.max(funnelData.received, 1))*100)}%` }}></div>
                    </div>
                  </div>

                  {/* Stage 3 */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      <span>Stage 3: Counselor Assigned</span>
                      <span className="text-slate-900 dark:text-slate-100">{funnelData.assigned} ({Math.round((funnelData.assigned/Math.max(funnelData.received, 1))*100)}%)</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${Math.round((funnelData.assigned/Math.max(funnelData.received, 1))*100)}%` }}></div>
                    </div>
                  </div>

                  {/* Stage 4 */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      <span>Stage 4: Admission Finalized</span>
                      <span className="text-emerald-600 dark:text-emerald-400">{funnelData.converted} ({Math.round((funnelData.converted/Math.max(funnelData.received, 1))*100)}%)</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((funnelData.converted/Math.max(funnelData.received, 1))*100)}%` }}></div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center text-xs font-bold">
              <span className="text-slate-500">Pipeline Velocity</span>
              <span className="text-amber-600 flex items-center gap-1">⚡ 4.2 Days average</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:shadow-none border border-slate-100 dark:border-slate-700">
            <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 mb-4">Lead Actions & Automations</h3>
            
            <Link href="/add" className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors group">
              <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center text-indigo-600">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 transition-colors">Bulk Spreadsheet Import</h4>
                <p className="text-[10px] text-slate-500 font-medium">Upload Excel or CSV datasets</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
            </Link>
          </div>

          {/* Lead Status Pie Chart */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:shadow-none border border-slate-100 dark:border-slate-700">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">Lead Status Overview</h3>
                <p className="text-[11px] text-slate-400">Enquiries, Pending, Converted & Lost</p>
              </div>
              <span className="text-xs font-bold text-indigo-600">{stats.total} total</span>
            </div>
            {stats.total === 0 ? (
              <p className="text-xs text-slate-400 py-10 text-center">No enquiry data in this period.</p>
            ) : (
              (() => {
                const pieItems = [
                  { name: 'Total Enquiries', value: stats.total, color: '#3b82f6' },
                  { name: 'Pending Review', value: stats.pending, color: '#f59e0b' },
                  { name: 'Converted Leads', value: stats.converted, color: '#10b981' },
                  { name: 'Disqualified / Lost', value: stats.rejected, color: '#f43f5e' },
                ].filter((item) => item.value > 0);
                return (
                  <div className="flex flex-col items-center">
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieItems}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={38}
                            outerRadius={64}
                            paddingAngle={3}
                            isAnimationActive={true}
                            animationDuration={800}
                          >
                            {pieItems.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 w-full mt-2 text-[11px]">
                      {[
                        { name: 'Total Enquiries', value: stats.total, color: '#3b82f6' },
                        { name: 'Pending Review', value: stats.pending, color: '#f59e0b' },
                        { name: 'Converted Leads', value: stats.converted, color: '#10b981' },
                        { name: 'Disqualified / Lost', value: stats.rejected, color: '#f43f5e' },
                      ].map((item) => (
                        <div key={item.name} className="flex items-center justify-between gap-1.5">
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                            <span className="truncate">{item.name}</span>
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3-Widget Row: Counselor Leaderboard, Lead Source Breakdown, Upcoming Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Counselor Leaderboard */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">Counselor Leaderboard</h3>
              <p className="text-xs text-slate-400">Assigned & converted leads</p>
            </div>
            <span className="text-xs font-bold text-emerald-600">{quickStats.users} active</span>
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No assigned leads in this period.</p>
          ) : (
            <div className="space-y-3">
              {leaderboard.map((c, idx) => {
                const pct = c.total ? Math.round((c.converted / c.total) * 100) : 0;
                return (
                  <div key={c.name} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        {c.name}
                      </span>
                      <span className="text-slate-500">{c.converted} / {c.total}</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Lead Source Breakdown */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">Lead Source Breakdown</h3>
              <p className="text-xs text-slate-400">Volume & conversion by channel</p>
            </div>
            <span className="text-xs font-bold text-slate-500">{stats.total} total</span>
          </div>
          {sourceBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No lead source data in this period.</p>
          ) : (
            <>
              <div className="flex h-2 w-full rounded-full overflow-hidden mb-4 bg-slate-100 dark:bg-slate-700 gap-0.5">
                {sourceBreakdown.map((s, idx) => {
                  const pct = stats.total ? (s.total / stats.total) * 100 : 25;
                  const colors = ['bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500'];
                  return (
                    <div
                      key={s.name}
                      className={`${colors[idx % colors.length]} h-full transition-all duration-500`}
                      style={{ width: `${Math.max(pct, 4)}%` }}
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {sourceBreakdown.map((s) => {
                  const conv = s.total ? ((s.converted / s.total) * 100).toFixed(1) : '0.0';
                  return (
                    <div key={s.name} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                      <p className="text-xs font-medium text-slate-500 truncate">{s.name}</p>
                      <p className="text-xl font-black text-slate-800 dark:text-slate-100 mt-0.5">{s.total}</p>
                      <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">{conv}% conv.</p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Upcoming Follow-ups */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">Upcoming Follow-ups</h3>
              <p className="text-xs text-slate-400">Pending scheduled emails</p>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">
              {upcomingFollowups.length} due
            </span>
          </div>
          {upcomingFollowups.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No pending scheduled follow-ups.</p>
          ) : (
            <div className="space-y-3">
              {upcomingFollowups.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {item.subject || '(No Subject)'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {item.to} • {item.scheduled_at ? new Date(item.scheduled_at).toLocaleString() : ''}
                    </p>
                  </div>
                  <Link
                    href={item.enquiry_id ? `/admin/crm/lead-management/view/${item.enquiry_id}` : '/scheduled-emails'}
                    className="shrink-0 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                  >
                    View
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      
      {selectedLead && (
        <LeadPreviewDrawer enquiry={selectedLead} onClose={() => setSelectedLead(null)} />
      )}
    </div>
  );
}
