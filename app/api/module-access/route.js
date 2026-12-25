import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

function isSuperAdminRole(role) {
  const r = String(role || '').toLowerCase().replace(/\s+/g, '_');
  return r === 'super_admin';
}

async function getCallerRole(payload) {
  const userId = payload?.userId || payload?.id;
  if (userId) {
    const [rows] = await pool.query('SELECT role FROM user_master WHERE user_id = ? LIMIT 1', [userId]);
    if (rows.length > 0 && rows[0].role) {
      return rows[0].role;
    }
  }
  return payload?.role;
}

export async function GET(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const callerRole = await getCallerRole(payload);
    if (!isSuperAdminRole(callerRole)) {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }

    let menus;
    try {
      [menus] = await pool.query(
        "SELECT id, group_name, name, path, icon, sequence, status, COALESCE(show_in_role_access, 1) AS show_in_role_access FROM menus ORDER BY FIELD(group_name, 'MAIN', 'MANAGEMENT', 'COMMUNICATION', 'REPORTS', 'TEMPLATES', 'SYSTEM', 'SETTINGS'), sequence ASC"
      );
    } catch (queryErr) {
      if (queryErr?.code === 'ER_BAD_FIELD_ERROR') {
        [menus] = await pool.query(
          "SELECT id, group_name, name, path, icon, sequence, status, 1 AS show_in_role_access FROM menus ORDER BY FIELD(group_name, 'MAIN', 'MANAGEMENT', 'COMMUNICATION', 'REPORTS', 'TEMPLATES', 'SYSTEM', 'SETTINGS'), sequence ASC"
        );
      } else {
        throw queryErr;
      }
    }

    return NextResponse.json({ menus });
  } catch (error) {
    console.error('Module Access GET error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const callerRole = await getCallerRole(payload);
    if (!isSuperAdminRole(callerRole)) {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }

    const { modules } = await req.json();
    if (!Array.isArray(modules)) {
      return NextResponse.json({ error: 'modules array is required' }, { status: 400 });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      for (const m of modules) {
        if (!m?.id) continue;
        await connection.execute(
          'UPDATE menus SET show_in_role_access = ? WHERE id = ?',
          [m.show_in_role_access ? 1 : 0, m.id]
        );
      }
      await connection.commit();
      return NextResponse.json({ success: true, message: 'Module visibility updated successfully' });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Module Access PUT error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

