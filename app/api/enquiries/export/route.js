import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.userId;
    const role = (payload.role || '').toString().toLowerCase();

    // Check role_permissions for 'Enquiry Export'
    if (role !== 'admin') {
      const [permRows] = await pool.query(
        `SELECT rp.can_view
         FROM user_master u
         JOIN role_permissions rp ON u.role_id = rp.role_id
         JOIN menus m ON rp.menu_id = m.id
         WHERE u.user_id = ? AND m.name = 'Enquiry Export'
         LIMIT 1`,
        [userId]
      );
      if (permRows.length === 0 || !permRows[0].can_view) {
        return NextResponse.json({ error: 'Forbidden: Enquiry Export permission required' }, { status: 403 });
      }
    }

    const [rows] = await pool.query(
      `SELECT e.*,
              u_assigned.user_name AS assigned_to_name,
              u_added.user_name AS added_by_name
       FROM enquiries e
       LEFT JOIN user_master u_assigned ON e.assigned_to = u_assigned.user_id
       LEFT JOIN user_master u_added ON e.added_by = u_added.user_id
       WHERE DATE(e.added_date) <= CURDATE() OR e.added_date IS NULL
       ORDER BY e.enquiry_id DESC`
    );

    return NextResponse.json({ success: true, enquiries: rows });
  } catch (error) {
    console.error('Enquiries export error:', error);
    return NextResponse.json({ error: 'Failed to export enquiries' }, { status: 500 });
  }
}

