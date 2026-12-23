import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import ExcelJS from 'exceljs';
import { pool, query } from '@/lib/db';

export const dynamic = 'force-dynamic';

function formatDuration(seconds) {
  const s = Number(seconds || 0);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s`;
}

function formatLeadCodeSimple(id, addedDate, companyCode = 'CC', leadCode = 'LD') {
  if (!id) return '-';
  const d = addedDate ? new Date(addedDate) : new Date();
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const padded = String(id).padStart(5, '0');
  return `${companyCode}/${leadCode}/${yr}/${mo}/${padded}`;
}

function formatTimeOnly(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function styleHeaderRow(row, argbFill) {
  row.height = 26;
  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: argbFill },
    };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Calibri' };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function styleDataRow(row, index) {
  row.height = 22;
  const bg = index % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bg },
    };
    cell.font = { color: { argb: 'FF1E293B' }, size: 10, name: 'Calibri' };
    cell.alignment = { vertical: 'middle', horizontal: typeof cell.value === 'number' ? 'center' : 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  });
}

function addBannerRow(sheet, title, colCount, argbFill = 'FF1E1B4B') {
  sheet.mergeCells(1, 1, 1, colCount);
  const banner = sheet.getCell(1, 1);
  banner.value = title;
  banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argbFill } };
  banner.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 13, name: 'Calibri' };
  banner.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 32;
}

async function buildColorfulExcel({ reportDate, companyName, summaryRows, callRows, followupRows, emailRows }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = companyName;
  wb.created = new Date();

  // ── Sheet 1: Daily Team Summary ────────────────────────────────────────────
  const s1 = wb.addWorksheet('Daily Team Summary', { views: [{ state: 'frozen', ySplit: 2 }] });
  s1.columns = [
    { key: 'name', width: 24 },
    { key: 'role', width: 13 },
    { key: 'leads_today', width: 14 },
    { key: 'total_assigned', width: 15 },
    { key: 'won_total', width: 13 },
    { key: 'conversion_pct', width: 15 },
    { key: 'calls_today', width: 14 },
    { key: 'avg_call_sec', width: 16 },
    { key: 'emails_today', width: 14 },
    { key: 'followups_today', width: 17 },
  ];
  addBannerRow(s1, `${companyName} — Daily Sales Work Report (${reportDate})`, 10, 'FF1E1B4B');
  const h1 = s1.addRow([
    'Agent',
    'Role',
    'Leads Today',
    'Total Assigned',
    'Won Leads',
    'Conversion %',
    'Calls Today',
    'Avg Call (sec)',
    'Emails Today',
    'Follow-ups Today',
  ]);
  styleHeaderRow(h1, 'FF4F46E5');

  summaryRows.forEach((r, idx) => {
    const row = s1.addRow([
      r.name,
      r.role,
      r.leads_today,
      r.total_assigned,
      r.won_total,
      `${r.conversion_pct}%`,
      r.calls_today,
      r.avg_call_sec,
      r.emails_today,
      r.followups_today,
    ]);
    styleDataRow(row, idx);
    const roleCell = row.getCell(2);
    const roleLower = String(r.role || '').toLowerCase();
    roleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    if (roleLower === 'admin') {
      roleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDE9FE' } };
      roleCell.font = { bold: true, color: { argb: 'FF6D28D9' }, size: 10, name: 'Calibri' };
    } else if (roleLower === 'manager') {
      roleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
      roleCell.font = { bold: true, color: { argb: 'FF1D4ED8' }, size: 10, name: 'Calibri' };
    } else {
      roleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
      roleCell.font = { bold: true, color: { argb: 'FF047857' }, size: 10, name: 'Calibri' };
    }
  });

  const totals = summaryRows.reduce(
    (acc, r) => ({
      leads_today: acc.leads_today + r.leads_today,
      total_assigned: acc.total_assigned + r.total_assigned,
      won_total: acc.won_total + r.won_total,
      calls_today: acc.calls_today + r.calls_today,
      emails_today: acc.emails_today + r.emails_today,
      followups_today: acc.followups_today + r.followups_today,
    }),
    { leads_today: 0, total_assigned: 0, won_total: 0, calls_today: 0, emails_today: 0, followups_today: 0 }
  );
  const totalConv = totals.total_assigned > 0 ? ((totals.won_total / totals.total_assigned) * 100).toFixed(1) : '0.0';
  const totalRow = s1.addRow([
    'TOTAL',
    '-',
    totals.leads_today,
    totals.total_assigned,
    totals.won_total,
    `${totalConv}%`,
    totals.calls_today,
    '-',
    totals.emails_today,
    totals.followups_today,
  ]);
  totalRow.height = 24;
  totalRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
    cell.font = { bold: true, color: { argb: 'FF1E1B4B' }, size: 11, name: 'Calibri' };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF4F46E5' } },
      bottom: { style: 'medium', color: { argb: 'FF4F46E5' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
  totalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };

  // ── Sheet 2: Calls Today (matching /calling/logs) ─────────────────────────
  const s2 = wb.addWorksheet('Calls Today', { views: [{ state: 'frozen', ySplit: 2 }] });
  s2.columns = [
    { width: 14 }, { width: 18 }, { width: 20 }, { width: 18 }, { width: 28 },
    { width: 17 }, { width: 13 }, { width: 14 }, { width: 12 }, { width: 35 },
  ];
  addBannerRow(s2, `Detailed Call Logs — ${reportDate}`, 10, 'FF064E3B');
  const h2 = s2.addRow(['Time', 'Lead Code', 'Salesperson', 'Salesperson Number', 'Lead / Contact', 'Number', 'Direction', 'Status', 'Duration', 'Summary / Notes']);
  styleHeaderRow(h2, 'FF059669');
  const twilioNumber = process.env.TWILIO_PHONE_NUMBER || '';
  callRows.forEach((c, idx) => {
    let dir = 'OUTGOING';
    let displayNumber = c.to_number || c.from_number || '-';
    const storedDir = String(c.call_direction || '').toUpperCase();
    if (storedDir === 'INBOUND' || storedDir === 'MISSED') {
      dir = 'INCOMING';
    } else {
      const cleanTo = c.to_number ? String(c.to_number).replace(/\D/g, '') : '';
      const cleanTwilio = twilioNumber.replace(/\D/g, '');
      if ((cleanTo && cleanTwilio && cleanTo.slice(-10) === cleanTwilio.slice(-10)) || String(c.to_number).startsWith('client:')) {
        dir = 'INCOMING';
        displayNumber = c.from_number || '-';
      }
    }
    const rawFrom = String(c.from_number || '');
    const fromMatch = rawFrom.startsWith('client:') ? null : rawFrom.match(/(\+?\d{10,15})/);
    const salespersonNum = (fromMatch ? fromMatch[1] : null) || c.user_mobile || '-';
    const leadCode = String(c.source_type || '').toUpperCase() === 'LEAD' && c.source_id
      ? formatLeadCodeSimple(c.source_id, c.lead_added_date || c.created_at)
      : '-';
    const leadLabel = [c.lead_name || c.contact_name, c.lead_contact_name ? `(${c.lead_contact_name})` : ''].filter(Boolean).join(' ') || '-';
    const row = s2.addRow([
      formatTimeOnly(c.created_at),
      leadCode,
      c.user_name || 'Unknown',
      salespersonNum,
      leadLabel,
      displayNumber,
      dir,
      c.status || '-',
      formatDuration(c.duration_seconds),
      c.call_notes || '-',
    ]);
    styleDataRow(row, idx);
    const statusCell = row.getCell(8);
    const st = String(c.status || '').toLowerCase();
    statusCell.alignment = { vertical: 'middle', horizontal: 'center' };
    if (st === 'completed' || st === 'answered') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
      statusCell.font = { bold: true, color: { argb: 'FF047857' }, size: 10, name: 'Calibri' };
    } else if (st === 'failed' || st === 'missed' || st === 'no-answer') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4E6' } };
      statusCell.font = { bold: true, color: { argb: 'FFBE123C' }, size: 10, name: 'Calibri' };
    }
  });

  // ── Sheet 3: Lead Follow-ups Today ─────────────────────────────────────────
  const s3 = wb.addWorksheet('Lead Follow-ups Today', { views: [{ state: 'frozen', ySplit: 2 }] });
  s3.columns = [
    { width: 20 },
    { width: 20 },
    { width: 26 },
    { width: 45 },
    { width: 14 },
  ];
  addBannerRow(s3, `Lead Follow-ups & Activities — ${reportDate}`, 5, 'FF78350F');
  const h3 = s3.addRow(['Sales Person', 'Action', 'Lead / Module', 'Details', 'Time']);
  styleHeaderRow(h3, 'FFD97706');
  followupRows.forEach((f, idx) => {
    const row = s3.addRow([
      f.user_name || 'System',
      f.action || '-',
      f.lead_name || f.module || '-',
      f.description || '-',
      formatTimeOnly(f.created_at),
    ]);
    styleDataRow(row, idx);
  });

  // ── Sheet 4: Emails Sent Today ─────────────────────────────────────────────
  const s4 = wb.addWorksheet('Emails Today', { views: [{ state: 'frozen', ySplit: 2 }] });
  s4.columns = [
    { width: 20 },
    { width: 28 },
    { width: 38 },
    { width: 24 },
    { width: 14 },
  ];
  addBannerRow(s4, `Email Follow-ups — ${reportDate}`, 5, 'FF0C4A6E');
  const h4 = s4.addRow(['Sales Person', 'Recipient Email', 'Subject', 'Lead Name', 'Time']);
  styleHeaderRow(h4, 'FF0284C7');
  emailRows.forEach((e, idx) => {
    const row = s4.addRow([
      e.user_name || 'System',
      e.recipient_email || '-',
      e.subject || '(No Subject)',
      e.lead_name || '-',
      formatTimeOnly(e.sent_at),
    ]);
    styleDataRow(row, idx);
  });

  return wb.xlsx.writeBuffer();
}

function buildHtmlEmail({ reportDate, companyName, summaryRows, totals }) {
  const rowsHtml = summaryRows
    .map((r, idx) => {
      const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      return `
        <tr style="background:${bg};">
          <td style="padding:10px 12px;border:1px solid #e2e8f0;font-weight:600;color:#0f172a;">${r.name}</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;color:#475569;text-transform:capitalize;">${r.role}</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;font-weight:600;color:#1e293b;">${r.leads_today}</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;color:#334155;">${r.total_assigned}</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;font-weight:600;color:#059669;">${r.won_total}</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;color:#4f46e5;font-weight:600;">${r.conversion_pct}%</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;font-weight:600;color:#0284c7;">${r.calls_today}</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;color:#475569;">${r.avg_call_sec}s</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;font-weight:600;color:#7c3aed;">${r.emails_today}</td>
          <td style="padding:10px 12px;border:1px solid #e2e8f0;text-align:center;font-weight:600;color:#d97706;">${r.followups_today}</td>
        </tr>`;
    })
    .join('');

  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;padding:24px;">
    <div style="max-width:900px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
      <div style="background:linear-gradient(135deg,#1e1b4b,#4f46e5);padding:24px 28px;color:#ffffff;">
        <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;opacity:0.85;font-weight:700;">${companyName}</div>
        <h1 style="margin:6px 0 4px;font-size:22px;font-weight:700;">Daily Sales Work Report</h1>
        <div style="font-size:13px;opacity:0.9;">Report Date: <strong>${reportDate}</strong></div>
      </div>

      <div style="padding:22px 28px;">
        <table style="width:100%;border-collapse:separate;border-spacing:10px 0;margin:0 -10px 20px;">
          <tr>
            <td style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;padding:12px 14px;width:25%;">
              <div style="font-size:11px;color:#4338ca;font-weight:700;text-transform:uppercase;">Leads Today</div>
              <div style="font-size:22px;font-weight:800;color:#1e1b4b;margin-top:4px;">${totals.leads_today}</div>
            </td>
            <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:12px 14px;width:25%;">
              <div style="font-size:11px;color:#047857;font-weight:700;text-transform:uppercase;">Calls Today</div>
              <div style="font-size:22px;font-weight:800;color:#064e3b;margin-top:4px;">${totals.calls_today}</div>
            </td>
            <td style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:8px;padding:12px 14px;width:25%;">
              <div style="font-size:11px;color:#6d28d9;font-weight:700;text-transform:uppercase;">Emails Today</div>
              <div style="font-size:22px;font-weight:800;color:#4c1d95;margin-top:4px;">${totals.emails_today}</div>
            </td>
            <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px 14px;width:25%;">
              <div style="font-size:11px;color:#b45309;font-weight:700;text-transform:uppercase;">Follow-ups</div>
              <div style="font-size:22px;font-weight:800;color:#78350f;margin-top:4px;">${totals.followups_today}</div>
            </td>
          </tr>
        </table>

        <h2 style="font-size:15px;color:#0f172a;margin:0 0 12px;">Sales Person-wise Performance</h2>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
            <thead>
              <tr style="background:#4f46e5;color:#ffffff;">
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:left;">Agent</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Role</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Leads Today</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Assigned</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Won</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Conv %</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Calls</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Avg Call</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Emails</th>
                <th style="padding:10px 12px;border:1px solid #4338ca;text-align:center;">Follow-ups</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <p style="margin:20px 0 0;font-size:12.5px;color:#475569;">
          📎 Attached: <strong>daily-sales-report-${reportDate}.xlsx</strong> containing detailed sheets for <strong>Daily Team Summary</strong>, <strong>Calls Today</strong>, <strong>Lead Follow-ups Today</strong>, and <strong>Emails Today</strong>.
        </p>
      </div>
    </div>
  </div>`;
}

function getLocalDateStr(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export async function POST(req) {
  try {
    const { searchParams } = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const reportDate = body?.date || searchParams.get('date') || getLocalDateStr();

    // 0. Check Company Settings (daily_report_enabled)
    let reportEnabled = 'Yes';
    try {
      const [cfgRows] = await pool.query(
        "SELECT value FROM config_setting WHERE name = 'daily_report_enabled' LIMIT 1"
      );
      if (cfgRows?.[0]?.value) reportEnabled = cfgRows[0].value;
    } catch {}

    if (reportEnabled === 'No') {
      return NextResponse.json({ message: 'Daily Report Email is disabled in Company Settings.' });
    }

    // 1. Find recipients with daily_report_enabled = 1
    const [recipients] = await pool.query(
      "SELECT user_id, user_name, email FROM user_master WHERE daily_report_enabled = 1 AND status = 1 AND email IS NOT NULL AND TRIM(email) != ''"
    );

    if (!recipients || recipients.length === 0) {
      return NextResponse.json({ message: 'No active users have Daily Report Email enabled.' });
    }

    // 2. System / Project Name (matches email routes & login branding)
    let companyName = process.env.NEXT_PUBLIC_SYSTEM_NAME || 'Enquiry System';
    try {
      const [cfg] = await pool.query("SELECT value FROM config_setting WHERE name = 'company_name' LIMIT 1");
      if (cfg?.[0]?.value) companyName = cfg[0].value;
    } catch {}

    // 3. Salesperson summary
    const [agentRows] = await pool.query(
      `SELECT
        u.user_id,
        u.user_name AS name,
        u.role,
        (SELECT COUNT(*) FROM enquiries e WHERE e.assigned_to = u.user_id AND DATE(e.added_date) = ?) AS leads_today,
        (SELECT COUNT(*) FROM enquiries e WHERE e.assigned_to = u.user_id) AS total_assigned,
        (SELECT COUNT(*) FROM enquiries e WHERE e.assigned_to = u.user_id AND LOWER(COALESCE(e.status, '')) IN ('won', 'converted', 'closed', 'success')) AS won_total,
        (SELECT COUNT(*) FROM call_logs c WHERE c.user_id = u.user_id AND DATE(c.created_at) = ?) AS calls_today,
        (SELECT COALESCE(ROUND(AVG(c.duration_seconds)), 0) FROM call_logs c WHERE c.user_id = u.user_id AND DATE(c.created_at) = ?) AS avg_call_sec,
        (SELECT COUNT(*) FROM email_logs em WHERE em.user_id = u.user_id AND DATE(em.sent_at) = ? AND LOWER(COALESCE(em.direction, 'outbound')) NOT IN ('received', 'inbound', 'in')) AS emails_today,
        (SELECT COUNT(*) FROM activity_logs a WHERE a.user_id = u.user_id AND DATE(a.created_at) = ?) AS followups_today
       FROM user_master u
       WHERE u.status = 1
       ORDER BY calls_today DESC, followups_today DESC, leads_today DESC`,
      [reportDate, reportDate, reportDate, reportDate, reportDate]
    );

    const summaryRows = (agentRows || []).map((r) => {
      const totalAssigned = Number(r.total_assigned || 0);
      const wonTotal = Number(r.won_total || 0);
      const conv = totalAssigned > 0 ? ((wonTotal / totalAssigned) * 100).toFixed(1) : '0.0';
      return {
        name: r.name,
        role: r.role || 'sales',
        leads_today: Number(r.leads_today || 0),
        total_assigned: totalAssigned,
        won_total: wonTotal,
        conversion_pct: conv,
        calls_today: Number(r.calls_today || 0),
        avg_call_sec: Number(r.avg_call_sec || 0),
        emails_today: Number(r.emails_today || 0),
        followups_today: Number(r.followups_today || 0),
      };
    });

    const totals = summaryRows.reduce(
      (acc, r) => ({
        leads_today: acc.leads_today + r.leads_today,
        calls_today: acc.calls_today + r.calls_today,
        emails_today: acc.emails_today + r.emails_today,
        followups_today: acc.followups_today + r.followups_today,
      }),
      { leads_today: 0, calls_today: 0, emails_today: 0, followups_today: 0 }
    );

    // 4. Detailed rows for Excel sheets
    const [callRows] = await pool.query(
      `SELECT c.*, u.user_name, u.mobile AS user_mobile, e.name AS lead_name, e.contact_person AS lead_contact_name, e.added_date AS lead_added_date, ac.title AS contact_name
       FROM call_logs c
       LEFT JOIN user_master u ON c.user_id = u.user_id
       LEFT JOIN enquiries e ON c.source_id = e.enquiry_id AND c.source_type = 'LEAD'
       LEFT JOIN ai_contacts ac ON c.source_id = ac.id AND c.source_type = 'CONTACT'
       WHERE DATE(c.created_at) = ?
       ORDER BY c.created_at DESC, c.id DESC`,
      [reportDate]
    ).catch((err) => { console.error('Daily report callRows error:', err.message); return [[]]; });

    const [followupRows] = await pool.query(
      `SELECT a.action, a.module, a.description, a.created_at, u.user_name, e.name AS lead_name
       FROM activity_logs a
       LEFT JOIN user_master u ON a.user_id = u.user_id
       LEFT JOIN enquiries e ON a.module = 'Enquiry' AND a.record_id = e.enquiry_id
       WHERE DATE(a.created_at) = ?
       ORDER BY a.created_at DESC`,
      [reportDate]
    ).catch((err) => { console.error('Daily report followupRows error:', err.message); return [[]]; });

    const [emailRows] = await pool.query(
      `SELECT el.recipient_email, el.subject, el.sent_at, u.user_name, e.name AS lead_name
       FROM email_logs el
       LEFT JOIN user_master u ON el.user_id = u.user_id
       LEFT JOIN enquiries e ON el.enquiry_id = e.enquiry_id
       WHERE DATE(el.sent_at) = ?
         AND LOWER(COALESCE(el.direction, 'outbound')) NOT IN ('received', 'inbound', 'in')
       ORDER BY el.sent_at DESC`,
      [reportDate]
    ).catch((err) => { console.error('Daily report emailRows error:', err.message); return [[]]; });

    // 5. Generate colorful Excel buffer
    const excelBuffer = await buildColorfulExcel({
      reportDate,
      companyName,
      summaryRows,
      callRows,
      followupRows,
      emailRows,
    });

    // 6. Configure transporter (default email_account or SMTP fallback)
    const defaultAccounts = await query('SELECT * FROM email_accounts WHERE is_default = 1 LIMIT 1');
    const defaultAccount = defaultAccounts.length > 0 ? defaultAccounts[0] : null;
    const smtpPort = parseInt(process.env.SMTP_PORT || '465', 10);
    const transporterOptions = defaultAccount
      ? {
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: {
            type: 'OAuth2',
            user: defaultAccount.email,
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            refreshToken: defaultAccount.refresh_token,
            accessToken: defaultAccount.access_token,
          },
          connectionTimeout: 15000,
          greetingTimeout: 15000,
          socketTimeout: 30000,
        }
      : {
          host: process.env.SMTP_HOST || 'smtp.gmail.com',
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
          connectionTimeout: 15000,
          greetingTimeout: 15000,
          socketTimeout: 30000,
        };

    const transporter = nodemailer.createTransport(transporterOptions);
    const fromAddress = defaultAccount
      ? `"${companyName}" <${defaultAccount.email}>`
      : process.env.EMAIL_FROM || `"${companyName}" <codecrafter.help@gmail.com>`;

    const html = buildHtmlEmail({ reportDate, companyName, summaryRows, totals });
    const toEmails = recipients.map((r) => r.email).join(', ');

    await transporter.sendMail({
      from: fromAddress,
      to: toEmails,
      subject: `${companyName} — Daily Sales Work Report (${reportDate})`,
      html,
      attachments: [
        {
          filename: `daily-sales-report-${reportDate}.xlsx`,
          content: Buffer.from(excelBuffer),
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      ],
    });

    return NextResponse.json({
      success: true,
      reportDate,
      sentTo: recipients.map((r) => r.email),
      totals,
    });
  } catch (error) {
    console.error('Send daily report error:', error);
    return NextResponse.json({ error: error.message || 'Failed to send daily report' }, { status: 500 });
  }
}

export async function GET(req) {
  return POST(req);
}
