'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Plus,
  Search,
  RefreshCcw,
  Printer,
  Pencil,
  Trash2,
  X,
  Loader2,
  Mail,
  Phone,
  MessageSquare,
} from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import EmailModal from '@/components/EmailModal';

const STATUS_COLORS = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Sent: 'bg-blue-50 text-blue-700 border-blue-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paid: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const EMPTY_ITEM = { title: '', description: '', quantity: 1, unit_price: 0 };

function formatDDMMYYYY(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export default function QuotationsPage() {
  const { showToast, companySettings } = useApp();
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Form Modal
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    enquiry_id: '',
    client_name: '',
    client_email: '',
    client_phone: '',
    client_address: '',
    doc_type: 'Quotation',
    status: 'Draft',
    currency: 'INR',
    tax_percent: 18,
    discount_amount: 0,
    valid_until: '',
    notes: '',
    terms: '1. 50% advance payment to start.\n2. Valid for 15 days from issue date.',
    items: [{ ...EMPTY_ITEM }],
  });

  // PDF Preview Modal
  const [previewDoc, setPreviewDoc] = useState(null);
  const [defaultEmail, setDefaultEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [emailModalData, setEmailModalData] = useState(null);

  useEffect(() => {
    fetch('/api/email/accounts')
      .then((r) => r.json())
      .then((d) => {
        const list = d?.accounts || d?.data || [];
        const def = list.find((a) => a.is_default === 1 || a.is_default === true) || list[0];
        if (def?.email) setDefaultEmail(def.email);
      })
      .catch(() => {});
  }, []);

  const fetchQuotations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/quotations?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setQuotations(data.quotations || []);
    } catch (err) {
      showToast('Failed to load quotations', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      enquiry_id: '',
      client_name: '',
      client_email: '',
      client_phone: '',
      client_address: '',
      doc_type: 'Quotation',
      status: 'Draft',
      currency: 'INR',
      tax_percent: 18,
      discount_amount: 0,
      valid_until: '',
      notes: '',
      terms: '1. 50% advance payment to start.\n2. Valid for 15 days from issue date.',
      items: [{ ...EMPTY_ITEM }],
    });
    setShowForm(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await fetch(`/api/quotations/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      const q = data.quotation;
      setEditingId(id);
      setForm({
        enquiry_id: q.enquiry_id || '',
        client_name: q.client_name || '',
        client_email: q.client_email || '',
        client_phone: q.client_phone || '',
        client_address: q.client_address || '',
        doc_type: q.doc_type || 'Quotation',
        status: q.status || 'Draft',
        currency: q.currency || 'INR',
        tax_percent: Number(q.tax_percent ?? 18),
        discount_amount: Number(q.discount_amount ?? 0),
        valid_until: q.valid_until ? String(q.valid_until).slice(0, 10) : '',
        notes: q.notes || '',
        terms: q.terms || '',
        items: data.items?.length ? data.items : [{ ...EMPTY_ITEM }],
      });
      setShowForm(true);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openPreview = async (id) => {
    try {
      const res = await fetch(`/api/quotations/${id}`);
      const data = await res.json();
      if (res.ok) setPreviewDoc(data);
    } catch {
      showToast('Failed to load preview', 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/quotations/${editingId}` : '/api/quotations';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      showToast(editingId ? 'Quotation updated' : 'Quotation created', 'success');
      setShowForm(false);
      fetchQuotations();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      const res = await fetch(`/api/quotations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setQuotations((prev) =>
          prev.map((q) => (q.id === id ? { ...q, status: newStatus } : q))
        );
        showToast('Status updated', 'success');
      }
    } catch {
      showToast('Failed to update status', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this quotation?')) return;
    try {
      const res = await fetch(`/api/quotations/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setQuotations((prev) => prev.filter((q) => q.id !== id));
        showToast('Deleted', 'success');
      }
    } catch {
      showToast('Failed to delete', 'error');
    }
  };

  const buildPdfBlob = async (docData) => {
    const el = document.getElementById('quotation-pdf-content');
    if (!el) return null;
    const { toPng } = await import('html-to-image');
    const { default: jsPDF } = await import('jspdf');

    const imgData = await toPng(el, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
    });
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const imgHeight = (el.offsetHeight * pageWidth) / el.offsetWidth;
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, imgHeight);
    return { pdf, blob: pdf.output('blob') };
  };

  const handleDownloadPdf = async (docData) => {
    const built = await buildPdfBlob(docData);
    if (!built) return;
    built.pdf.save(`${docData?.quotation?.quote_number || 'quotation'}.pdf`);
  };

  const handleSendEmail = async (docData) => {
    const q = docData?.quotation;
    if (!q?.client_email) {
      showToast('Client email is missing', 'error');
      return;
    }
    setSendingEmail(true);
    try {
      const built = await buildPdfBlob(docData);
      if (!built) throw new Error('Failed to generate PDF');
      const pdfFile = new File([built.blob], `${q.quote_number}.pdf`, {
        type: 'application/pdf',
      });
      setPreviewDoc(null);
      setEmailModalData({
        enquiry: {
          enquiry_id: q.enquiry_id || q.id,
          name: q.client_name,
          email: q.client_email,
          type: q.doc_type,
        },
        initialSubject: `${q.doc_type} ${q.quote_number} from ${companySettings?.company_name || 'Code Crafter Infotech'}`,
        initialBody: `<p>Dear ${q.client_name},</p><p><br></p><p>Please find attached your ${q.doc_type} (<strong>${q.quote_number}</strong>) for <strong>${q.currency} ${Number(q.total_amount).toLocaleString()}</strong>.</p><p><br></p><p>Best regards,<br>${companySettings?.company_name || 'Code Crafter Infotech'}</p>`,
        initialAttachments: [pdfFile],
        quotationId: q.id,
        currentStatus: q.status,
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendWhatsApp = async (docData) => {
    const q = docData?.quotation;
    if (!q?.client_phone) {
      showToast('Client phone number is missing', 'error');
      return;
    }
    setSendingWa(true);
    try {
      const built = await buildPdfBlob(docData);
      if (!built) throw new Error('Failed to generate PDF');
      const phone = q.client_phone.replace(/[^0-9]/g, '');
      const fd = new FormData();
      fd.append('to', phone);
      fd.append(
        'message',
        `Hello ${q.client_name}, please find attached your ${q.doc_type} *${q.quote_number}* for *${q.currency} ${Number(q.total_amount).toLocaleString()}*.`
      );
      fd.append('file', built.blob, `${q.quote_number}.pdf`);

      const res = await fetch('/api/whatsapp-gateway/send', { method: 'POST', body: fd });
      if (!res.ok) {
        window.location.href = `/whatsapp-web-api?phone=${phone}`;
      } else {
        if (q.status === 'Draft') await handleStatusChange(q.id, 'Sent');
        showToast(`Sent ${q.quote_number} on WhatsApp`, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingWa(false);
    }
  };

  const subtotal = form.items.reduce(
    (s, it) => s + Number(it.quantity || 0) * Number(it.unit_price || 0),
    0
  );
  const taxAmt = (subtotal * Number(form.tax_percent || 0)) / 100;
  const grandTotal = Math.max(0, subtotal + taxAmt - Number(form.discount_amount || 0));

  return (
    <div className="p-6 w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-blue-600)] mb-0.5">
            MANAGEMENT / QUOTATIONS
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Quotations, Proposals & Invoices
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create dynamic client quotes, export PDFs, and track payment status.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm transition shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Quotation
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quote #, client name, or email..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
        >
          <option value="">All Statuses</option>
          {['Draft', 'Sent', 'Accepted', 'Paid', 'Rejected'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={fetchQuotations}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-[var(--color-blue-600)]"
        >
          <RefreshCcw className={cn('w-4 h-4', loading && 'animate-spin')} />
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="px-5 py-3">Quote #</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Valid Until</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {quotations.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-bold text-[var(--color-blue-600)]">
                    {q.quote_number}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{q.client_name}</div>
                    <div className="text-[11px] text-slate-400">{q.client_email || q.client_phone || '—'}</div>
                  </td>
                  <td className="px-4 py-3">{q.doc_type}</td>
                  <td className="px-4 py-3">
                    <select
                      value={q.status}
                      onChange={(e) => handleStatusChange(q.id, e.target.value)}
                      className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border cursor-pointer',
                        STATUS_COLORS[q.status] || STATUS_COLORS.Draft
                      )}
                    >
                      {['Draft', 'Sent', 'Accepted', 'Paid', 'Rejected'].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right font-bold">
                    {q.currency} {Number(q.total_amount || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {formatDDMMYYYY(q.valid_until)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {q.status !== 'Draft' && q.client_email && (
                        <button
                          type="button"
                          onClick={() => openPreview(q.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[var(--color-blue-600)] hover:bg-blue-50"
                          title="Send Email"
                        >
                          <Mail className="w-4 h-4" />
                        </button>
                      )}
                      {q.status !== 'Draft' && q.client_phone && (
                        <button
                          type="button"
                          onClick={() => openPreview(q.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                          title="Send WhatsApp"
                        >
                          <WhatsAppIcon className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openPreview(q.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[var(--color-blue-600)] hover:bg-blue-50"
                        title="Preview / Download PDF"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(q.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(q.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && quotations.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    No quotations yet. Click &quot;New Quotation&quot; to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Right-Side Drawer */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setShowForm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 w-full max-w-2xl h-full overflow-y-auto p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-[var(--color-blue-600)]" />
                {editingId ? 'Edit Quotation' : 'Create Dynamic Quotation'}
              </h2>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Client Name *</label>
                  <input
                    required
                    value={form.client_name}
                    onChange={(e) => setForm({ ...form, client_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Client Email</label>
                  <input
                    type="email"
                    value={form.client_email}
                    onChange={(e) => setForm({ ...form, client_email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Client Phone</label>
                  <input
                    value={form.client_phone}
                    onChange={(e) => setForm({ ...form, client_phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Document Type</label>
                  <select
                    value={form.doc_type}
                    onChange={(e) => setForm({ ...form, doc_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="Quotation">Quotation</option>
                    <option value="Proposal">Proposal</option>
                    <option value="Invoice">Invoice</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Currency</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Tax (%)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.tax_percent}
                    onChange={(e) =>
                      setForm({ ...form, tax_percent: e.target.value.replace(/[^0-9.]/g, '') })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Valid Until</label>
                  <input
                    type="date"
                    value={form.valid_until}
                    onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Dynamic Line Items */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-200 uppercase">Line Items</span>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, items: [...form.items, { ...EMPTY_ITEM }] })}
                    className="text-[var(--color-blue-600)] font-semibold hover:underline"
                  >
                    + Add Item
                  </button>
                </div>
                {form.items.map((it, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <input
                        placeholder="Item / Service title"
                        value={it.title}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].title = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                        className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].quantity = e.target.value.replace(/[^0-9.]/g, '');
                          setForm({ ...form, items: next });
                        }}
                        className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="Unit Price"
                        value={it.unit_price}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].unit_price = e.target.value.replace(/[^0-9.]/g, '');
                          setForm({ ...form, items: next });
                        }}
                        className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <div className="col-span-2 flex items-center justify-between">
                        <span className="font-semibold">
                          {(Number(it.quantity || 0) * Number(it.unit_price || 0)).toLocaleString()}
                        </span>
                        {form.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                items: form.items.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-rose-500 hover:text-rose-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      placeholder="Item description (optional)"
                      value={it.description || ''}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].description = e.target.value;
                        setForm({ ...form, items: next });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-[11px]"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-6 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>Subtotal: <strong>{form.currency} {subtotal.toLocaleString()}</strong></div>
                <div>Tax: <strong>{form.currency} {taxAmt.toLocaleString()}</strong></div>
                <div className="text-sm font-bold text-[var(--color-blue-600)]">
                  Total: {form.currency} {grandTotal.toLocaleString()}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Terms & Conditions</label>
                  <textarea
                    rows={3}
                    value={form.terms}
                    onChange={(e) => setForm({ ...form, terms: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Notes</label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[var(--color-blue-600)] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingId ? 'Update Quotation' : 'Save Quotation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Professional Print / PDF Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-slate-900 w-full max-w-3xl h-full overflow-y-auto shadow-2xl flex flex-col justify-between"
          >
            <div id="quotation-pdf-content" className="bg-white">
              <div className="h-1.5 w-full bg-[var(--color-blue-600)]" />
              <div className="p-8 space-y-6">
                {/* Branded Header */}
                <div className="flex items-start justify-between border-b border-slate-200 -mx-8 px-8 pb-5">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.png"
                  alt="Logo"
                  className="w-12 h-12 object-contain rounded-lg border border-slate-100 p-1"
                />
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {companySettings?.company_name || 'Code Crafter Infotech'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {[companySettings?.address, defaultEmail || companySettings?.email]
                      .filter(Boolean)
                      .join(' · ') || 'Nagpur, Maharashtra'}
                  </p>
                  {companySettings?.gst_number && (
                    <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                      GSTIN: {companySettings.gst_number}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-right space-y-1 shrink-0 whitespace-nowrap">
                <span className="inline-block px-3 py-1 rounded-md bg-blue-50 text-[var(--color-blue-600)] text-xs font-bold uppercase tracking-wider">
                  {previewDoc.quotation.doc_type}
                </span>
                <div className="font-bold text-sm text-slate-900">
                  {previewDoc.quotation.quote_number}
                </div>
                <div className="text-[11px] text-slate-500">
                  Date: {formatDDMMYYYY(previewDoc.quotation.created_at)}
                </div>
                {previewDoc.quotation.valid_until && (
                  <div className="text-[11px] text-slate-500">
                    Valid Until: {formatDDMMYYYY(previewDoc.quotation.valid_until)}
                  </div>
                )}
              </div>
            </div>

            {/* Bill To & Status */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-100 text-xs">
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Bill To
                </div>
                <div className="font-bold text-sm text-slate-900">
                  {previewDoc.quotation.client_name}
                </div>
                    <div className="flex flex-wrap items-center gap-3 text-slate-600 pt-0.5">
                      {previewDoc.quotation.status !== 'Draft' && previewDoc.quotation.client_email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-[var(--color-blue-600)]" />
                          {previewDoc.quotation.client_email}
                        </span>
                      )}
                      {previewDoc.quotation.status !== 'Draft' && previewDoc.quotation.client_phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-[var(--color-blue-600)]" />
                          {previewDoc.quotation.client_phone}
                        </span>
                      )}
                    </div>
                {previewDoc.quotation.client_address && (
                  <div className="text-slate-500">{previewDoc.quotation.client_address}</div>
                )}
              </div>
              <div className="text-right space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Document Status
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold uppercase text-[10px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                    {previewDoc.quotation.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Currency: {previewDoc.quotation.currency}{' '}
                  ({previewDoc.quotation.currency === 'USD' ? '$' : previewDoc.quotation.currency === 'EUR' ? '€' : '₹'})
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3 rounded-tl-lg">#</th>
                  <th className="py-2.5 px-3">Item / Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right rounded-tr-lg">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 border-b border-slate-200">
                {previewDoc.items.map((it, idx) => (
                  <tr key={it.id}>
                    <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{it.title}</div>
                      {it.description && (
                        <div className="text-[11px] text-slate-500">{it.description}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">{it.quantity}</td>
                    <td className="py-2.5 px-3 text-right">
                      {previewDoc.quotation.currency} {Number(it.unit_price).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold">
                      {previewDoc.quotation.currency} {Number(it.line_total).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals Card */}
            <div className="flex justify-end">
              <div className="w-72 rounded-xl border border-slate-200 overflow-hidden text-xs">
                <div className="p-3.5 space-y-1.5 bg-white">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900">
                      {previewDoc.quotation.currency}{' '}
                      {Number(previewDoc.quotation.subtotal).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({previewDoc.quotation.tax_percent}%)</span>
                    <span className="font-semibold text-slate-900">
                      {previewDoc.quotation.currency}{' '}
                      {Number(previewDoc.quotation.tax_amount).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  {Number(previewDoc.quotation.discount_amount) > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount</span>
                      <span>
                        - {previewDoc.quotation.currency}{' '}
                        {Number(previewDoc.quotation.discount_amount).toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  )}
                </div>
                <div className="px-3.5 py-2.5 bg-blue-50 border-t border-slate-200 flex justify-between items-center font-bold text-[var(--color-blue-600)]">
                  <span>Grand Total</span>
                  <span className="text-sm">
                    {previewDoc.quotation.currency}{' '}
                    {Number(previewDoc.quotation.total_amount).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Terms & Notes */}
            {(previewDoc.quotation.terms || previewDoc.quotation.notes) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 -mx-8 px-8 text-xs">
                {previewDoc.quotation.terms && (
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Terms & Conditions
                    </div>
                    <p className="text-slate-600 whitespace-pre-line">
                      {previewDoc.quotation.terms}
                    </p>
                  </div>
                )}
                {previewDoc.quotation.notes && (
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Notes
                    </div>
                    <p className="text-slate-600 whitespace-pre-line">
                      {previewDoc.quotation.notes}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Signatory Footer */}
            <div className="flex items-end justify-between -mx-8 -mb-8 px-8 py-5 bg-slate-50 border-t border-slate-200 text-xs">
              <div>
                <div className="font-bold text-slate-900">Thank you for your business!</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  For billing inquiries, reach out to{' '}
                  {defaultEmail || companySettings?.email || 'contact@codecrafter.co.in'}
                </div>
              </div>
              <div className="text-right">
                <div className="w-36 border-t border-slate-300 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 text-center">
                  Authorized Signatory
                </div>
              </div>
            </div>
            </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-8 py-4 border-t print:hidden">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
              >
                Close
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {previewDoc.quotation.status !== 'Draft' && previewDoc.quotation.client_email && (
                  <button
                    type="button"
                    disabled={sendingEmail}
                    onClick={() => handleSendEmail(previewDoc)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {sendingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5 text-[var(--color-blue-600)]" />}
                    Send Email
                  </button>
                )}
                {previewDoc.quotation.status !== 'Draft' && previewDoc.quotation.client_phone && (
                  <button
                    type="button"
                    disabled={sendingWa}
                    onClick={() => handleSendWhatsApp(previewDoc)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {sendingWa ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <WhatsAppIcon className="w-3.5 h-3.5" />}
                    Send WhatsApp
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(previewDoc)}
                  className="px-4 py-2 rounded-lg bg-[var(--color-blue-600)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {emailModalData && (
        <EmailModal
          enquiry={emailModalData.enquiry}
          initialSubject={emailModalData.initialSubject}
          initialBody={emailModalData.initialBody}
          initialAttachments={emailModalData.initialAttachments}
          onClose={() => {
            if (emailModalData.currentStatus === 'Draft') {
              handleStatusChange(emailModalData.quotationId, 'Sent');
            }
            setEmailModalData(null);
          }}
        />
      )}
    </div>
  );
}

