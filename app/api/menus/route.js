import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    const { payload } = await jwtVerify(token, JWT_SECRET);
    let rawRole = payload.role;
    const userId = payload?.userId || payload?.id;
    if (userId) {
      const [userRows] = await pool.query('SELECT role FROM user_master WHERE user_id = ? LIMIT 1', [userId]);
      if (userRows.length > 0 && userRows[0].role) rawRole = userRows[0].role;
    }
    const isSuperAdmin = String(rawRole || '').toLowerCase().replace(/\s+/g, '_') === 'super_admin';

    const whereClause = isSuperAdmin ? '' : 'WHERE COALESCE(show_in_role_access, 1) = 1';
    const [menus] = await pool.query(
      `SELECT * FROM menus ${whereClause} ORDER BY FIELD(group_name, 'MAIN', 'MANAGEMENT', 'COMMUNICATION', 'REPORTS', 'TEMPLATES', 'SYSTEM', 'SETTINGS'), sequence ASC`
    );
    return NextResponse.json({ menus });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ menus: [], error: error.message }, { status: 500 });
  }
}
