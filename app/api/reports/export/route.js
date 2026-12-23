import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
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

function formatDateTime(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function styleHeaderRow(row, argbFill) {
  row.height = 26;
  row.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argbFill } };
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
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.font = { color: { argb: 'FF1E293B' }, size: 10, name: 'Calibri' };
    cell.alignment = {
      vertical: 'middle',
      horizontal: typeof cell.value === 'number' ? 'center' : 'left',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  });
}

function addBannerRow(sheet, title, colCount, argbFill) {
  sheet.mergeCells(1, 1, 1, colCount);
  const banner = sheet.getCell(1, 1);
  banner.value = title;
  banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argbFill } };
  banner.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 13, name: 'Calibri' };
  banner.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 32;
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
    const rangeLabel = range === 'custom' && from && to ? `${from} to ${to}` : range;

    const enqDate = getDateFilter(range, from, to, 'e.added_date');
    const callDate = getDateFilter(range, from, to, 'c.created_at');
    const emailDate = getDateFilter(range, from, to, 'em.sent_at');
    const actDate = getDateFilter(range, from, to, 'a.created_at');

    let companyName = process.env.NEXT_PUBLIC_SYSTEM_NAME || 'Code Crafter CRM';
    let companyCode = 'CC';
    let leadCodePrefix = 'LD';
    try {
      const [cfg] = await pool.query("SELECT name, value FROM config_setting WHERE name IN ('company_name', 'company_code', 'lead_code')");
      cfg.forEach((r) => {
        if (r.name === 'company_name' && r.value) companyName = r.value;
        if (r.name === 'company_code' && r.value) companyCode = r.value;
        if (r.name === 'lead_code' && r.value) leadCodePrefix = r.value;
      });
    } catch {}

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
        (SELECT COUNT(*) FROM email_logs em WHERE em.user_id = u.user_id AND ${emailDate.clause} AND LOWER(COALESCE(em.direction, 'outbound')) NOT IN ('received', 'inbound', 'in')) AS emails_sent,
        (SELECT COUNT(*) FROM activity_logs a WHERE a.user_id = u.user_id AND ${actDate.clause}) AS followups_count
       FROM user_master u
       WHERE ${agentUserFilter}
       ORDER BY assigned_leads DESC, calls_made DESC`,
      [
        ...enqDate.params,
        ...enqDate.params,
        ...callDate.params,
        ...callDate.params,
        ...emailDate.params,
        ...actDate.params,
        ...agentUserParams,
      ]
    );

    const callUserClause = isAdmin ? '1=1' : 'c.user_id = ?';
    const [callRows] = await pool.query(
      `SELECT c.*, u.user_name, u.mobile AS user_mobile, e.name AS lead_name, e.contact_person AS lead_contact_name, e.added_date AS lead_added_date, ac.title AS contact_name
       FROM call_logs c
       LEFT JOIN user_master u ON c.user_id = u.user_id
       LEFT JOIN enquiries e ON c.source_id = e.enquiry_id AND c.source_type = 'LEAD'
       LEFT JOIN ai_contacts ac ON c.source_id = ac.id AND c.source_type = 'CONTACT'
       WHERE ${callDate.clause} AND ${callUserClause}
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT 1000`,
      [...callDate.params, ...(isAdmin ? [] : [userId])]
    ).catch((err) => { console.error('Reports export callRows error:', err.message); return [[]]; });

    const actUserClause = isAdmin ? '1=1' : 'a.user_id = ?';
    const [followupRows] = await pool.query(
      `SELECT a.action, a.module, a.description, a.created_at, u.user_name, e.name AS lead_name
       FROM activity_logs a
       LEFT JOIN user_master u ON a.user_id = u.user_id
       LEFT JOIN enquiries e ON a.module = 'Enquiry' AND a.record_id = e.enquiry_id
       WHERE ${actDate.clause} AND ${actUserClause}
       ORDER BY a.created_at DESC
       LIMIT 1000`,
      [...actDate.params, ...(isAdmin ? [] : [userId])]
    ).catch(() => [[]]);

    const emailUserClause = isAdmin ? '1=1' : 'em.user_id = ?';
    const [emailRows] = await pool.query(
      `SELECT em.recipient_email, em.subject, em.sent_at, u.user_name, e.name AS lead_name
       FROM email_logs em
       LEFT JOIN user_master u ON em.user_id = u.user_id
       LEFT JOIN enquiries e ON em.enquiry_id = e.enquiry_id
       WHERE ${emailDate.clause} AND ${emailUserClause}
         AND LOWER(COALESCE(em.direction, 'outbound')) NOT IN ('received', 'inbound', 'in')
       ORDER BY em.sent_at DESC
       LIMIT 1000`,
      [...emailDate.params, ...(isAdmin ? [] : [userId])]
    ).catch(() => [[]]);

    const wb = new ExcelJS.Workbook();
    wb.creator = companyName;
    wb.created = new Date();

    // Sheet 1: Team Summary
    const s1 = wb.addWorksheet('Team Summary', { views: [{ state: 'frozen', ySplit: 2 }] });
    s1.columns = [
      { width: 24 }, { width: 13 }, { width: 15 }, { width: 13 },
      { width: 15 }, { width: 13 }, { width: 15 }, { width: 14 }, { width: 15 },
    ];
    addBannerRow(s1, `${companyName} — Team Work Report (${rangeLabel})`, 9, 'FF1E1B4B');
    const h1 = s1.addRow([
      'Agent', 'Role', 'Assigned Leads', 'Won Leads', 'Conversion %',
      'Calls Made', 'Avg Call (sec)', 'Emails Sent', 'Follow-ups',
    ]);
    styleHeaderRow(h1, 'FF4F46E5');

    let totAssigned = 0; let totWon = 0; let totCalls = 0; let totEmails = 0; let totFollowups = 0;
    agentRows.forEach((a, idx) => {
      const assigned = Number(a.assigned_leads || 0);
      const won = Number(a.won_leads || 0);
      const calls = Number(a.calls_made || 0);
      const emails = Number(a.emails_sent || 0);
      const followups = Number(a.followups_count || 0);
      const conv = assigned > 0 ? ((won / assigned) * 100).toFixed(1) : '0.0';
      totAssigned += assigned; totWon += won; totCalls += calls; totEmails += emails; totFollowups += followups;

      const row = s1.addRow([
        a.name || '', a.role || 'sales', assigned, won, `${conv}%`,
        calls, Number(a.avg_call_sec || 0), emails, followups,
      ]);
      styleDataRow(row, idx);
      const roleCell = row.getCell(2);
      const roleLower = String(a.role || '').toLowerCase();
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

    const totConv = totAssigned > 0 ? ((totWon / totAssigned) * 100).toFixed(1) : '0.0';
    const totalRow = s1.addRow(['TOTAL', '-', totAssigned, totWon, `${totConv}%`, totCalls, '-', totEmails, totFollowups]);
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

    // Sheet 2: Detailed Call Logs (matching /calling/logs)
    const s2 = wb.addWorksheet('Call Logs', { views: [{ state: 'frozen', ySplit: 2 }] });
    s2.columns = [
      { width: 22 }, { width: 18 }, { width: 20 }, { width: 18 }, { width: 28 },
      { width: 17 }, { width: 13 }, { width: 14 }, { width: 12 }, { width: 35 },
    ];
    addBannerRow(s2, `Detailed Call Logs (${rangeLabel})`, 10, 'FF064E3B');
    styleHeaderRow(s2.addRow(['Date', 'Lead Code', 'Salesperson', 'Salesperson Number', 'Lead / Contact', 'Number', 'Direction', 'Status', 'Duration', 'Summary / Notes']), 'FF059669');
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
        ? formatLeadCodeSimple(c.source_id, c.lead_added_date || c.created_at, companyCode, leadCodePrefix)
        : '-';
      const leadLabel = [c.lead_name || c.contact_name, c.lead_contact_name ? `(${c.lead_contact_name})` : ''].filter(Boolean).join(' ') || '-';
      const row = s2.addRow([
        formatDateTime(c.created_at),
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

    // Sheet 3: Lead Follow-ups & Activities
    const s3 = wb.addWorksheet('Lead Follow-ups', { views: [{ state: 'frozen', ySplit: 2 }] });
    s3.columns = [{ width: 20 }, { width: 20 }, { width: 26 }, { width: 45 }, { width: 22 }];
    addBannerRow(s3, `Lead Follow-ups & Activities (${rangeLabel})`, 5, 'FF78350F');
    styleHeaderRow(s3.addRow(['Sales Person', 'Action', 'Lead / Module', 'Details', 'Date & Time']), 'FFD97706');
    followupRows.forEach((f, idx) => {
      styleDataRow(s3.addRow([
        f.user_name || 'System',
        f.action || '-',
        f.lead_name || f.module || '-',
        f.description || '-',
        formatDateTime(f.created_at),
      ]), idx);
    });

    // Sheet 4: Email Follow-ups
    const s4 = wb.addWorksheet('Email Follow-ups', { views: [{ state: 'frozen', ySplit: 2 }] });
    s4.columns = [{ width: 20 }, { width: 28 }, { width: 38 }, { width: 24 }, { width: 22 }];
    addBannerRow(s4, `Email Follow-ups (${rangeLabel})`, 5, 'FF0C4A6E');
    styleHeaderRow(s4.addRow(['Sales Person', 'Recipient Email', 'Subject', 'Lead Name', 'Date & Time']), 'FF0284C7');
    emailRows.forEach((e, idx) => {
      styleDataRow(s4.addRow([
        e.user_name || 'System',
        e.recipient_email || '-',
        e.subject || '(No Subject)',
        e.lead_name || '-',
        formatDateTime(e.sent_at),
      ]), idx);
    });

    const buffer = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="crm-detailed-report-${range}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Reports export error:', error);
    return NextResponse.json({ error: error.message || 'Export failed' }, { status: 500 });
  }
}

