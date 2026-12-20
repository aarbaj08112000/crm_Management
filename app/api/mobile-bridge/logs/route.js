import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';

const recentMobileLogs = global.__recentMobileLogs || (global.__recentMobileLogs = new Map());

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      userId,
      sourceType = 'LEAD',
      sourceId = 0,
      fromNumber = '',
      toNumber = '',
      direction = 'OUTBOUND',
      durationSec = 0,
      recordingUrl = null,
    } = body;

    const uid = parseInt(userId, 10) || 1;
    let resolvedSourceType = ['LEAD', 'CONTACT', 'CUSTOMER'].includes(String(sourceType).toUpperCase())
      ? String(sourceType).toUpperCase()
      : 'LEAD';
    let resolvedSourceId = parseInt(sourceId, 10) || 0;

    // Auto-match enquiry by last 10 digits if not explicitly provided (e.g. inbound call)
    if (!resolvedSourceId && toNumber) {
      const clean = String(toNumber).replace(/\D/g, '').slice(-10);
      if (clean.length === 10) {
        const [rows] = await pool.query(
          'SELECT enquiry_id FROM enquiries WHERE mobile_number LIKE ? ORDER BY enquiry_id DESC LIMIT 1',
          [`%${clean}%`]
        );
        if (rows.length > 0) {
          resolvedSourceType = 'LEAD';
          resolvedSourceId = rows[0].enquiry_id;
        }
      }
    }

    const dur = parseInt(durationSec, 10) || 0;
    const dirUpper = String(direction || 'OUTBOUND').toUpperCase();
    const dedupeKey = `${uid}:${String(toNumber || '').slice(0, 50)}:${dur}`;
    const now = Date.now();
    if (recentMobileLogs.has(dedupeKey) && now - recentMobileLogs.get(dedupeKey) < 20000) {
      return NextResponse.json({ success: true, deduplicated: true });
    }
    recentMobileLogs.set(dedupeKey, now);

    const [dup] = await pool.query(
      `SELECT id FROM call_logs
       WHERE user_id = ? AND to_number = ? AND duration_seconds = ?
         AND created_at >= NOW() - INTERVAL 15 SECOND
       LIMIT 1`,
      [uid, String(toNumber || '').slice(0, 50), dur]
    );
    if (dup.length > 0) {
      return NextResponse.json({ success: true, id: dup[0].id, deduplicated: true });
    }

    const status = dirUpper === 'MISSED' ? 'no-answer' : 'completed';

    try {
      await pool.query('ALTER TABLE call_logs ADD COLUMN call_direction VARCHAR(20) NULL');
    } catch (_colErr) { }

    // Store only the clean phone number from the connected SIM
    const fromMatch = String(fromNumber || '').match(/(\+?\d{10,15})/);
    const cleanFromNumber = fromMatch ? fromMatch[1] : '';

    const [result] = await pool.query(
      `INSERT INTO call_logs
        (user_id, source_type, source_id, from_number, to_number, status, duration_seconds, recording_url, recording_duration, call_direction)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid,
        resolvedSourceType,
        resolvedSourceId,
        cleanFromNumber.slice(0, 50),
        String(toNumber || '').slice(0, 50),
        status,
        dur,
        recordingUrl,
        dur,
        dirUpper,
      ]
    );

    return NextResponse.json({ success: true, id: result.insertId });
  } catch (error) {
    console.error('Error saving mobile bridge call log:', error);
    return NextResponse.json({ success: false, error: 'Failed to save call log' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const body = await request.json();
    const {
      id,
      userId,
      toNumber = '',
      callSummary = '',
      callInstructions = '',
      customerFeedback = '',
    } = body;

    const parts = [];
    if (callSummary.trim()) parts.push(callSummary.trim());
    if (callInstructions.trim()) parts.push(`Instructions: ${callInstructions.trim()}`);
    if (customerFeedback.trim()) parts.push(`Customer Feedback: ${customerFeedback.trim()}`);
    if (parts.length === 0) {
      return NextResponse.json({ success: true, skipped: true });
    }

    const notesText = parts.join('\n');

    try {
      await pool.query('ALTER TABLE call_logs ADD COLUMN call_notes TEXT NULL');
    } catch (_colErr) {
      // Column already exists
    }

    if (id) {
      await pool.query('UPDATE call_logs SET call_notes = ? WHERE id = ?', [notesText, id]);
    } else if (userId) {
      await pool.query(
        'UPDATE call_logs SET call_notes = ? WHERE user_id = ? AND to_number = ? ORDER BY id DESC LIMIT 1',
        [notesText, parseInt(userId, 10) || 1, String(toNumber)]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating call notes:', error);
    return NextResponse.json({ success: false, error: 'Failed to save call notes' }, { status: 500 });
  }
}


