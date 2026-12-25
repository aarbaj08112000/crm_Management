import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    await jwtVerify(token, JWT_SECRET);

    const [roles] = await pool.query(
      "SELECT * FROM roles WHERE LOWER(REPLACE(name, ' ', '_')) != 'super_admin' ORDER BY id ASC"
    );
    return NextResponse.json({ roles });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ roles: [], error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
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
    const callerRole = String(rawRole || '').toLowerCase().replace(/\s+/g, '_');
    if (callerRole !== 'admin' && callerRole !== 'super_admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { name, description } = await req.json();

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const [result] = await pool.query(
      'INSERT INTO roles (name, description) VALUES (?, ?)',
      [name, description || '']
    );

    return NextResponse.json({ id: result.insertId, message: 'Role created successfully' });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
