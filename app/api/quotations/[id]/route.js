import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    const { id } = await params;
    const [[quotation]] = await pool.query(`SELECT * FROM quotations WHERE id = ?`, [id]);
    if (!quotation) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 });
    }
    const [items] = await pool.query(`SELECT * FROM quotation_items WHERE quotation_id = ?`, [id]);
    return NextResponse.json({ quotation, items });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    const { id } = await params;
    const body = await req.json();

    if (body.status && Object.keys(body).length === 1) {
      await pool.query(`UPDATE quotations SET status = ? WHERE id = ?`, [body.status, id]);
      return NextResponse.json({ success: true });
    }

    const {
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

    const subtotal = items.reduce(
      (sum, it) => sum + Number(it.quantity || 0) * Number(it.unit_price || 0),
      0
    );
    const taxAmount = Number(((subtotal * Number(tax_percent || 0)) / 100).toFixed(2));
    const totalAmount = Math.max(
      0,
      Number((subtotal + taxAmount - Number(discount_amount || 0)).toFixed(2))
    );

    await pool.query(
      `UPDATE quotations SET
        client_name = ?, client_email = ?, client_phone = ?, client_address = ?,
        doc_type = ?, status = ?, currency = ?,
        subtotal = ?, tax_percent = ?, tax_amount = ?, discount_amount = ?, total_amount = ?,
        valid_until = ?, notes = ?, terms = ?
       WHERE id = ?`,
      [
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
        id,
      ]
    );

    await pool.query(`DELETE FROM quotation_items WHERE quotation_id = ?`, [id]);
    for (const it of items) {
      if (!it.title) continue;
      const qty = Number(it.quantity || 1);
      const price = Number(it.unit_price || 0);
      await pool.query(
        `INSERT INTO quotation_items (quotation_id, title, description, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, it.title, it.description || '', qty, price, qty * price]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    const { id } = await params;
    await pool.query(`DELETE FROM quotations WHERE id = ?`, [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

