import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

function getDateFilter(range, from, to, column) {
  if (range === 'custom' && from && to) {
    return {
      clause: `${column} >= ? AND ${column} < DATE_ADD(?, INTERVAL 1 DAY)`,
      params: [from, to],
    };
  }
  const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
  const days = daysMap[range];
  if (days) {
    return {
      clause: `${column} >= DATE_SUB(CURDATE(), INTERVAL ? DAY)`,
      params: [days],
    };
  }
  return { clause: '1=1', params: [] };
}

export async function GET(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.userId;
    const isAdmin = (payload.role || '').toString().toLowerCase() === 'admin';

    const { searchParams } = new URL(req.url);
    const range = searchParams.get('range') || '30d';
    const from = searchParams.get('from') || '';
    const to = searchParams.get('to') || '';

    const enqDate = getDateFilter(range, from, to, 'e.added_date');
    const callDate = getDateFilter(range, from, to, 'c.created_at');
    const emailDate = getDateFilter(range, from, to, 'em.sent_at');

    const enqUserClause = isAdmin ? '1=1' : 'e.assigned_to = ?';
    const enqUserParams = isAdmin ? [] : [userId];

    const callUserClause = isAdmin ? '1=1' : 'c.user_id = ?';
    const callUserParams = isAdmin ? [] : [userId];

    const emailUserClause = isAdmin ? '1=1' : 'em.user_id = ?';
    const emailUserParams = isAdmin ? [] : [userId];

    // 1. Lead KPIs
    const [[leadKpi]] = await pool.query(
      `SELECT
        COUNT(*) AS total_leads,
        SUM(CASE WHEN LOWER(COALESCE(e.status, '')) IN ('won', 'converted', 'closed', 'success') THEN 1 ELSE 0 END) AS won_leads
       FROM enquiries e
       WHERE ${enqDate.clause} AND ${enqUserClause}`,
      [...enqDate.params, ...enqUserParams]
    );

    // 2. Call KPIs (graceful fallback if call_logs is empty or missing)
    let callKpi = { total_calls: 0, avg_duration: 0 };
    try {
      const [[row]] = await pool.query(
        `SELECT
          COUNT(*) AS total_calls,
          ROUND(AVG(COALESCE(c.duration_seconds, 0))) AS avg_duration
         FROM call_logs c
         WHERE ${callDate.clause} AND ${callUserClause}`,
        [...callDate.params, ...callUserParams]
      );
      if (row) callKpi = row;
    } catch {
      // ignore if table not present
    }

    // 3. Email KPIs
    let emailKpi = { total_emails: 0 };
    try {
      const [[row]] = await pool.query(
        `SELECT COUNT(*) AS total_emails
         FROM email_logs em
         WHERE ${emailDate.clause} AND ${emailUserClause}`,
        [...emailDate.params, ...emailUserParams]
      );
      if (row) emailKpi = row;
    } catch {
      // ignore if table not present
    }

    // 4. Status / Funnel Breakdown
    const [statusRows] = await pool.query(
      `SELECT
        COALESCE(NULLIF(TRIM(e.status), ''), 'New') AS status,
        COUNT(*) AS count
       FROM enquiries e
       WHERE ${enqDate.clause} AND ${enqUserClause}
       GROUP BY COALESCE(NULLIF(TRIM(e.status), ''), 'New')
       ORDER BY count DESC`,
      [...enqDate.params, ...enqUserParams]
    );

    // 5. Lead Source / Type Breakdown
    const [sourceRows] = await pool.query(
      `SELECT
        COALESCE(NULLIF(TRIM(e.type), ''), 'Direct / Unknown') AS source,
        COUNT(*) AS total,
        SUM(CASE WHEN LOWER(COALESCE(e.status, '')) IN ('won', 'converted', 'closed', 'success') THEN 1 ELSE 0 END) AS won
       FROM enquiries e
       WHERE ${enqDate.clause} AND ${enqUserClause}
       GROUP BY COALESCE(NULLIF(TRIM(e.type), ''), 'Direct / Unknown')
       ORDER BY total DESC
       LIMIT 10`,
      [...enqDate.params, ...enqUserParams]
    );

    // 6. Team / Agent Performance
    const agentUserFilter = isAdmin ? '1=1' : 'u.user_id = ?';
    const agentUserParams = isAdmin ? [] : [userId];
    const [agentRows] = await pool.query(
      `SELECT
        u.user_id,
        u.user_name AS name,
        u.role,
        (SELECT COUNT(*) FROM enquiries e WHERE e.assigned_to = u.user_id AND ${enqDate.clause}) AS assigned_leads,
        (SELECT COUNT(*) FROM enquiries e WHERE e.assigned_to = u.user_id AND LOWER(COALESCE(e.status, '')) IN ('won', 'converted', 'closed', 'success') AND ${enqDate.clause}) AS won_leads,
        (SELECT COUNT(*) FROM call_logs c WHERE c.user_id = u.user_id AND ${callDate.clause}) AS calls_made,
        (SELECT COALESCE(ROUND(AVG(c.duration_seconds)), 0) FROM call_logs c WHERE c.user_id = u.user_id AND ${callDate.clause}) AS avg_call_sec,
        (SELECT COUNT(*) FROM email_logs em WHERE em.user_id = u.user_id AND ${emailDate.clause}) AS emails_sent
       FROM user_master u
       WHERE ${agentUserFilter}
       ORDER BY assigned_leads DESC, won_leads DESC`,
      [
        ...enqDate.params,
        ...enqDate.params,
        ...callDate.params,
        ...callDate.params,
        ...emailDate.params,
        ...agentUserParams,
      ]
    );

    // 7. Daily Trend (New Leads, Emails, Calls) merged by day
    const [leadTrendRows] = await pool.query(
      `SELECT DATE_FORMAT(e.added_date, '%Y-%m-%d') AS day, COUNT(*) AS cnt
       FROM enquiries e
       WHERE ${enqDate.clause} AND ${enqUserClause} AND e.added_date IS NOT NULL
       GROUP BY DATE_FORMAT(e.added_date, '%Y-%m-%d')`,
      [...enqDate.params, ...enqUserParams]
    );

    let emailTrendRows = [];
    try {
      const [rows] = await pool.query(
        `SELECT DATE_FORMAT(em.sent_at, '%Y-%m-%d') AS day, COUNT(*) AS cnt
         FROM email_logs em
         WHERE ${emailDate.clause} AND ${emailUserClause} AND em.sent_at IS NOT NULL
         GROUP BY DATE_FORMAT(em.sent_at, '%Y-%m-%d')`,
        [...emailDate.params, ...emailUserParams]
      );
      emailTrendRows = rows;
    } catch {
      // ignore if table missing
    }

    let callTrendRows = [];
    try {
      const [rows] = await pool.query(
        `SELECT DATE_FORMAT(c.created_at, '%Y-%m-%d') AS day, COUNT(*) AS cnt
         FROM call_logs c
         WHERE ${callDate.clause} AND ${callUserClause} AND c.created_at IS NOT NULL
         GROUP BY DATE_FORMAT(c.created_at, '%Y-%m-%d')`,
        [...callDate.params, ...callUserParams]
      );
      callTrendRows = rows;
    } catch {
      // ignore if table missing
    }

    const dayMap = {};
    leadTrendRows.forEach((r) => {
      if (!dayMap[r.day]) dayMap[r.day] = { day: r.day, leads: 0, emails: 0, calls: 0 };
      dayMap[r.day].leads = Number(r.cnt || 0);
    });
    emailTrendRows.forEach((r) => {
      if (!dayMap[r.day]) dayMap[r.day] = { day: r.day, leads: 0, emails: 0, calls: 0 };
      dayMap[r.day].emails = Number(r.cnt || 0);
    });
    callTrendRows.forEach((r) => {
      if (!dayMap[r.day]) dayMap[r.day] = { day: r.day, leads: 0, emails: 0, calls: 0 };
      dayMap[r.day].calls = Number(r.cnt || 0);
    });

    const trendRows = Object.values(dayMap)
      .sort((a, b) => a.day.localeCompare(b.day))
      .slice(-30);

    const totalLeads = Number(leadKpi?.total_leads || 0);
    const wonLeads = Number(leadKpi?.won_leads || 0);
    const conversionRate = totalLeads > 0 ? Number(((wonLeads / totalLeads) * 100).toFixed(1)) : 0;

    return NextResponse.json({
      isAdmin,
      kpis: {
        totalLeads,
        wonLeads,
        conversionRate,
        totalCalls: Number(callKpi?.total_calls || 0),
        avgCallDuration: Number(callKpi?.avg_duration || 0),
        totalEmails: Number(emailKpi?.total_emails || 0),
      },
      statusBreakdown: statusRows,
      sourceBreakdown: sourceRows,
      agentPerformance: agentRows,
      dailyTrend: trendRows,
    });
  } catch (error) {
    console.error('Reports API Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

