import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET() {
  try {
    const keysToFetch = [
      'sync_cloudtelephony_member',
      'cloudtelephony_api_username',
      'cloudtelephony_api_password',
      'calling_asterisk_server',
      'calling_ws_port',
      'calling_sip_username',
      'calling_sip_password',
      'mobile_bridge_enabled',
      'mobile_bridge_url',
      'virtual_calling_enabled',
      'daily_report_enabled',
      'daily_report_time'
    ];

    const [rows] = await pool.query(
      'SELECT name, value FROM config_setting WHERE name IN (?)',
      [keysToFetch]
    );

    const config = {};
    rows.forEach(row => {
      config[row.name] = row.value;
    });

    const finalConfig = {
      sync_cloudtelephony_member: config.sync_cloudtelephony_member || 'No',
      cloudtelephony_api_username: config.cloudtelephony_api_username || '',
      cloudtelephony_api_password: config.cloudtelephony_api_password || '',
      calling_asterisk_server: config.calling_asterisk_server || 'kenyavoice.rpdigitalphone.com',
      calling_ws_port: config.calling_ws_port || '5000',
      calling_sip_username: config.calling_sip_username || '08485835691',
      calling_sip_password: config.calling_sip_password || 'dpQLCZxL',
      mobile_bridge_enabled: config.mobile_bridge_enabled || 'No',
      mobile_bridge_url: config.mobile_bridge_url || '',
      virtual_calling_enabled: config.virtual_calling_enabled || 'No',
      daily_report_enabled: config.daily_report_enabled || 'Yes',
      daily_report_time: config.daily_report_time || '20:00'
    };

    return NextResponse.json(finalConfig);
  } catch (error) {
    console.error('Error fetching calling config:', error);
    return NextResponse.json({ error: 'Failed to fetch calling config' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const updates = {
      mobile_bridge_enabled: body.mobile_bridge_enabled === 'No' ? 'No' : 'Yes',
      mobile_bridge_url: (body.mobile_bridge_url || '').trim().replace(/\/+$/, ''),
      virtual_calling_enabled: body.virtual_calling_enabled === 'No' ? 'No' : 'Yes',
      daily_report_enabled: body.daily_report_enabled === 'No' ? 'No' : 'Yes',
      daily_report_time: /^\d{2}:\d{2}$/.test(body.daily_report_time || '') ? body.daily_report_time : '20:00'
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
    console.error('Error updating calling config:', error);
    return NextResponse.json({ error: 'Failed to update calling config' }, { status: 500 });
  }
}
