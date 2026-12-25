import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';
import fs from 'fs';
import path from 'path';
import { getBaseUploadDir } from '@/lib/upload';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

const KEYS = ['mobile_app_url', 'mobile_app_version', 'mobile_app_notes'];

async function verifyAdmin(req) {
  const token = req.cookies.get('token')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (String(payload.role || '').toLowerCase() !== 'admin') return null;
    return payload;
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const [rows] = await pool.query('SELECT name, value FROM config_setting WHERE name IN (?)', [KEYS]);
    const cfg = {};
    rows.forEach((r) => {
      cfg[r.name] = r.value;
    });

    let localApkExists = false;
    try {
      const dlDir = path.join(getBaseUploadDir(), 'uploads', 'mobile-app');
      if (fs.existsSync(dlDir)) {
        const files = fs.readdirSync(dlDir).filter((f) => f.toLowerCase().endsWith('.apk'));
        localApkExists = files.length > 0;
        if (!cfg.mobile_app_url && localApkExists) {
          cfg.mobile_app_url = `/uploads/mobile-app/${files[0]}`;
        }
      }
    } catch { }

    return NextResponse.json({
      mobile_app_url: cfg.mobile_app_url || '',
      mobile_app_version: cfg.mobile_app_version || 'v1.0.0',
      mobile_app_notes: cfg.mobile_app_notes || 'Android CRM companion app with lead management, call tracking, and instant alerts.',
      localApkExists,
    });
  } catch (error) {
    console.error('Mobile app GET error:', error);
    return NextResponse.json({ error: 'Failed to load mobile app settings' }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const updates = {
      mobile_app_url: String(body.mobile_app_url || '').trim(),
      mobile_app_version: String(body.mobile_app_version || 'v1.0.0').trim(),
      mobile_app_notes: String(body.mobile_app_notes || '').trim(),
    };

    for (const [name, value] of Object.entries(updates)) {
      const [existing] = await pool.query('SELECT id FROM config_setting WHERE name = ? LIMIT 1', [name]);
      if (existing.length > 0) {
        await pool.query('UPDATE config_setting SET value = ? WHERE id = ?', [value, existing[0].id]);
      } else {
        await pool.query('INSERT INTO config_setting (name, title, value) VALUES (?, ?, ?)', [name, name, value]);
      }
    }

    return NextResponse.json({ success: true, config: updates });
  } catch (error) {
    console.error('Mobile app PUT error:', error);
    return NextResponse.json({ error: 'Failed to save mobile app settings' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('apk');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'Please select an APK file' }, { status: 400 });
    }

    const fileName = String(file.name || 'crm-app.apk').replace(/[^a-zA-Z0-9._-]/g, '_');
    if (!fileName.toLowerCase().endsWith('.apk')) {
      return NextResponse.json({ error: 'Only .apk files are supported' }, { status: 400 });
    }

    const dlDir = path.join(getBaseUploadDir(), 'uploads', 'mobile-app');
    fs.mkdirSync(dlDir, { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(path.join(dlDir, fileName), buffer);

    const downloadPath = `/uploads/mobile-app/${fileName}`;
    const [existing] = await pool.query('SELECT id FROM config_setting WHERE name = ? LIMIT 1', ['mobile_app_url']);
    if (existing.length > 0) {
      await pool.query('UPDATE config_setting SET value = ? WHERE id = ?', [downloadPath, existing[0].id]);
    } else {
      await pool.query('INSERT INTO config_setting (name, title, value) VALUES (?, ?, ?)', ['mobile_app_url', 'mobile_app_url', downloadPath]);
    }

    return NextResponse.json({ success: true, mobile_app_url: downloadPath, fileName });
  } catch (error) {
    console.error('Mobile app APK upload error:', error);
    return NextResponse.json({ error: 'Failed to upload APK' }, { status: 500 });
  }
}

