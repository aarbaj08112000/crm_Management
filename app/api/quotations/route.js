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

    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim();
    const status = searchParams.get('status') || '';
    const enquiryId = searchParams.get('enquiry_id') || '';

    let sql = `
      SELECT q.*, u.user_name AS created_by_name
      FROM quotations q
      LEFT JOIN user_master u ON q.created_by = u.user_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      sql += ` AND (q.quote_number LIKE ? OR q.client_name LIKE ? OR q.client_email LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) {
      sql += ` AND q.status = ?`;
      params.push(status);
    }
    if (enquiryId) {
      sql += ` AND q.enquiry_id = ?`;
      params.push(enquiryId);
    }

    sql += ` ORDER BY q.created_at DESC LIMIT 100`;

    const [rows] = await pool.query(sql, params);
    return NextResponse.json({ quotations: rows });
  } catch (error) {
    console.error('Quotations GET error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const { payload } = await jwtVerify(token, JWT_SECRET);

    const body = await req.json();
    const {
      enquiry_id = null,
      client_name,
      client_email = '',
      client_phone = '',
      client_address = '',
      doc_type = 'Quotation',
      status = 'Draft',
      currency = 'INR',
      tax_percent = 18,
      discount_amount = 0,
      valid_until = null,
      notes = '',
      terms = '',
      items = [],
    } = body;

    if (!client_name) {
      return NextResponse.json({ error: 'Client name is required' }, { status: 400 });
    }

    const subtotal = items.reduce(
      (sum, it) => sum + Number(it.quantity || 0) * Number(it.unit_price || 0),
      0
    );
    const taxAmount = Number(((subtotal * Number(tax_percent || 0)) / 100).toFixed(2));
    const totalAmount = Math.max(
      0,
      Number((subtotal + taxAmount - Number(discount_amount || 0)).toFixed(2))
    );

    const prefix = doc_type === 'Invoice' ? 'INV' : doc_type === 'Proposal' ? 'PRP' : 'QT';
    const quoteNumber = `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;

    const [result] = await pool.query(
      `INSERT INTO quotations
       (quote_number, enquiry_id, client_name, client_email, client_phone, client_address,
        doc_type, status, currency, subtotal, tax_percent, tax_amount, discount_amount, total_amount,
        valid_until, notes, terms, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        quoteNumber,
        enquiry_id || null,
        client_name,
        client_email,
        client_phone,
        client_address,
        doc_type,
        status,
        currency,
        subtotal,
        tax_percent,
        taxAmount,
        discount_amount,
        totalAmount,
        valid_until || null,
        notes,
        terms,
        payload.userId || null,
      ]
    );

    const quotationId = result.insertId;
    for (const it of items) {
      if (!it.title) continue;
      const qty = Number(it.quantity || 1);
      const price = Number(it.unit_price || 0);
      await pool.query(
        `INSERT INTO quotation_items (quotation_id, title, description, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [quotationId, it.title, it.description || '', qty, price, qty * price]
      );
    }

    return NextResponse.json({ success: true, id: quotationId, quote_number: quoteNumber });
  } catch (error) {
    console.error('Quotations POST error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

