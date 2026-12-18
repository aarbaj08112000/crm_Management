import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';
import { logActivity } from '@/lib/activity';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const type = searchParams.get('type') || '';
    const status = searchParams.get('status') || '';
    const assignedTo = searchParams.get('assignedTo') || '';
    const period = searchParams.get('period') || 'Total';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    // Get user info from token
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.userId;
    const role = (payload.role || '').toString().toLowerCase();

    console.log(`[API] User: ${userId}, Role: ${role}, assignedTo: ${assignedTo}`);

    let sql = `
      SELECT e.*, u.user_name as assignee_name 
      FROM enquiries e
      LEFT JOIN user_master u ON e.assigned_to = u.user_id
      WHERE (e.name LIKE ? OR e.mobile_number LIKE ?)
    `;
    const params = [`%${search}%`, `%${search}%`];

    // Role-based visibility logic: 
    // - Admin: Can see everything and use filters.
    // - Sales & others: Strictly restricted to their own assigned enquiries.
    if (role === 'admin') {
      if (assignedTo === 'only_assigned') {
        sql += ' AND e.assigned_to IS NOT NULL';
      } else if (assignedTo === 'unassigned') {
        sql += ' AND (e.assigned_to IS NULL OR e.assigned_to = 0)';
      } else if (assignedTo) {
        sql += ' AND e.assigned_to = ?';
        params.push(assignedTo);
      }
    } else {
      // For Sales role and any other non-admin roles, force filter by their userId
      sql += " AND e.assigned_to = ?";
      params.push(userId);
    }

    if (type) {
      sql += ' AND e.type LIKE ?';
      params.push(`%${type}%`);
    }

    if (status) {
      sql += ' AND e.status = ?';
      params.push(status);
    }

    if (period === 'Today') {
      sql += ' AND DATE(e.added_date) = CURDATE()';
    } else if (period === 'Yesterday') {
      sql += ' AND DATE(e.added_date) = CURDATE() - INTERVAL 1 DAY';
    } else if (period === 'Week') {
      sql += ' AND YEARWEEK(e.added_date, 1) = YEARWEEK(CURDATE(), 1)';
    } else if (period === 'Month') {
      sql += ' AND MONTH(e.added_date) = MONTH(CURDATE()) AND YEAR(e.added_date) = YEAR(CURDATE())';
    } else if (period === 'Year') {
      sql += ' AND YEAR(e.added_date) = YEAR(CURDATE())';
    }

    sql += ` ORDER BY e.added_date DESC LIMIT ${limit} OFFSET ${offset}`;

    const [enquiries] = await pool.query(sql, params);
    
    let countSql = 'SELECT COUNT(*) as total FROM enquiries e WHERE (e.name LIKE ? OR e.mobile_number LIKE ?)';
    const countParams = [`%${search}%`, `%${search}%`];

    if (role === 'admin') {
      if (assignedTo === 'only_assigned') {
        countSql += ' AND e.assigned_to IS NOT NULL';
      } else if (assignedTo) {
        countSql += ' AND e.assigned_to = ?';
        countParams.push(assignedTo);
      }
    } else {
      countSql += " AND e.assigned_to = ?";
      countParams.push(userId);
    }

    if (type) {
      countSql += ' AND type = ?';
      countParams.push(type);
    }
    if (status) {
      countSql += ' AND status = ?';
      countParams.push(status);
    }
    
    if (period === 'Today') {
      countSql += ' AND DATE(e.added_date) = CURDATE()';
    } else if (period === 'Yesterday') {
      countSql += ' AND DATE(e.added_date) = CURDATE() - INTERVAL 1 DAY';
    } else if (period === 'Week') {
      countSql += ' AND YEARWEEK(e.added_date, 1) = YEARWEEK(CURDATE(), 1)';
    } else if (period === 'Month') {
      countSql += ' AND MONTH(e.added_date) = MONTH(CURDATE()) AND YEAR(e.added_date) = YEAR(CURDATE())';
    } else if (period === 'Year') {
      countSql += ' AND YEAR(e.added_date) = YEAR(CURDATE())';
    }
    
    const [countResult] = await pool.query(countSql, countParams);
    const total = countResult[0].total;

    return NextResponse.json({ 
      enquiries: enquiries || [], 
      total: total || 0, 
      page, 
      limit,
      VERIFICATION: "FORCE_DYNAMIC_V3",
      debug: { userId, role, assignedTo, sql, params } 
    });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ enquiries: [], total: 0, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const data = await req.json();
    const { name, contact_person, mobile, email, address, comment, type, lead_source, msg_sent, status } = data;

    // Get user info from token
    const token = req.cookies.get('token')?.value;
    let userId = null;
    if (token) {
      try {
        const { payload } = await jwtVerify(token, JWT_SECRET);
        userId = payload.userId;
      } catch (e) {
        console.error('Token verification failed in POST:', e);
      }
    }

    const sql = `
      INSERT INTO enquiries (name, contact_person, mobile_number, email, address, comment, type, lead_source, msg_sent, status, added_by, assigned_to)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(sql, [
      name || '',
      contact_person || '',
      mobile || '',
      email || '',
      address || '',
      comment || '',
      type || 'Other',
      lead_source || 'Direct',
      msg_sent || 'No',
      status || 'Pending',
      userId,
      userId
    ]);

    await logActivity({
      req,
      action: 'Create Enquiry',
      module: 'Enquiry',
      recordId: result.insertId,
      description: `Created new enquiry for ${name || 'Unknown'}`
    });

    return NextResponse.json({ id: result.insertId, message: 'Enquiry created successfully' });
  } catch (error) {
    console.error('POST Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
