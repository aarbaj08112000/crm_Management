'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  FileText, Plus, Trash2, Edit, Search, RefreshCcw, Loader2, MessageSquare, X, Eye
} from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { useApp } from '@/context/AppContext';
import { Card, CardContent } from '@/components/Card';
import ConfirmModal from '@/components/ConfirmModal';

export default function WhatsAppTemplatesApiPage() {
  const { showToast } = useApp();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Create / Edit / View modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    type: 'text',
    content: '',
    mediaUrl: '',
    filename: '',
    mimetype: '',
    file: null,
  });

  // Delete confirm modal
  const [templateToDelete, setTemplateToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/whatsapp-gateway/templates', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setTemplates(json.data || []);
      } else {
        showToast?.(json?.error?.message || 'Failed to fetch gateway templates', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast?.('Failed to fetch gateway templates', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const openCreateModal = () => {
    setEditingTemplate(null);
    setIsViewMode(false);
    setForm({ name: '', type: 'text', content: '', mediaUrl: '', filename: '', mimetype: '', file: null });
    setIsModalOpen(true);
  };

  const openViewModal = (tpl) => {
    setEditingTemplate(tpl);
    setIsViewMode(true);
    setForm({
      name: tpl.name || '',
      type: tpl.type || 'text',
      content: tpl.content || '',
      mediaUrl: tpl.media?.url || '',
      filename: tpl.media?.filename || '',
      mimetype: tpl.media?.mimetype || '',
      file: null,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (tpl) => {
    setEditingTemplate(tpl);
    setIsViewMode(false);
    setForm({
      name: tpl.name || '',
      type: tpl.type || 'text',
      content: tpl.content || '',
      mediaUrl: tpl.media?.url || '',
      filename: tpl.media?.filename || '',
      mimetype: tpl.media?.mimetype || '',
      file: null,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.type !== 'text' && !form.file && !form.mediaUrl.trim()) {
      showToast?.('Please upload a file or provide a Media URL', 'error');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('type', form.type);
      fd.append('content', form.content);

      if (form.type !== 'text') {
        if (form.file) {
          fd.append('attachment', form.file);
        } else {
          fd.append('mediaUrl', form.mediaUrl.trim());
          fd.append('filename', form.filename.trim() || 'attachment');
          fd.append(
            'mimetype',
            form.mimetype.trim() ||
              (form.type === 'image'
                ? 'image/png'
                : form.type === 'video'
                ? 'video/mp4'
                : 'application/pdf')
          );
        }
      }

      const url = editingTemplate
        ? `/api/whatsapp-gateway/templates/${editingTemplate.id}`
        : '/api/whatsapp-gateway/templates';
      const method = editingTemplate ? 'PUT' : 'POST';

      const res = await fetch(url, { method, body: fd });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        showToast?.(json?.error?.message || 'Failed to save template', 'error');
        return;
      }

      showToast?.(editingTemplate ? 'Template updated' : 'Template created', 'success');
      setIsModalOpen(false);
      await fetchTemplates();
    } catch (err) {
      console.error(err);
      showToast?.('Failed to save template', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!templateToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/whatsapp-gateway/templates/${templateToDelete.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json.success !== false) {
        showToast?.('Template deleted', 'success');
        setTemplateToDelete(null);
        await fetchTemplates();
      } else {
        showToast?.(json?.error?.message || 'Failed to delete template', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast?.('Failed to delete template', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = templates.filter(
    (t) =>
      !search ||
      t.name?.toLowerCase().includes(search.toLowerCase()) ||
      t.content?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-blue-600)] mb-0.5">
            TEMPLATES / WHATSAPP API TEMPLATES
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">WhatsApp API Templates</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage reusable WhatsApp Gateway templates for your CRM campaigns.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm transition shrink-0"
        >
          <Plus className="w-4 h-4" /> Create Template
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--color-blue-600)]"
            />
          </div>
          <button
            onClick={fetchTemplates}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-[var(--color-blue-600)]"
            title="Refresh"
          >
            <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <Card className="rounded-2xl border-slate-200 overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading templates...
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-slate-500 space-y-2">
              <FileText className="w-10 h-10 mx-auto text-slate-300" />
              <div className="font-semibold text-slate-700">No templates found</div>
              <p className="text-xs">Create your first WhatsApp Gateway template to use in /whatsapp-web-api.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Template Name</th>
                    <th className="px-6 py-3.5">Category</th>
                    <th className="px-6 py-3.5">Features</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((tpl) => (
                    <tr key={tpl.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                            <WhatsAppIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-800">{tpl.name}</div>
                            <div className="text-[11px] text-slate-400 uppercase tracking-wide">
                              {String(tpl.name || '').replace(/\s+/g, '_').toUpperCase()}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase bg-slate-100 text-slate-600">
                          GATEWAY
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase bg-purple-50 text-purple-700">
                          {tpl.type || 'TEXT'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openViewModal(tpl)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                            title="View"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(tpl)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setTemplateToDelete(tpl)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex justify-end z-50 animate-in fade-in duration-200">
          <div className="bg-white shadow-2xl w-full max-w-4xl h-full flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">
                    {isViewMode ? 'View Template' : editingTemplate ? 'Edit Template' : 'New Template'}
                  </h3>
                  <p className="text-xs text-slate-400">Manage WhatsApp Gateway template content and media</p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-y-auto">
                {/* Left Form */}
                <div className="md:col-span-7 p-6 space-y-5 border-r border-slate-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Template Name *</label>
                    <input
                      type="text"
                      required
                      disabled={isViewMode}
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Welcome Message"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Header / Message Type</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'text', label: 'Text' },
                        { id: 'image', label: 'Image' },
                        { id: 'video', label: 'Video' },
                        { id: 'document', label: 'Document' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          disabled={isViewMode}
                          onClick={() => setForm({ ...form, type: t.id })}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            form.type === t.id
                              ? 'bg-purple-50 border-purple-400 text-purple-700'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700">Body *</label>
                      <span className="text-[11px] text-slate-400">Use {`{{name}}`}, {`{{demo_url}}`} for variables</span>
                    </div>
                    <textarea
                      required
                      disabled={isViewMode}
                      rows={6}
                      value={form.content}
                      onChange={(e) => setForm({ ...form, content: e.target.value })}
                      placeholder="Enter message body here..."
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 disabled:bg-slate-50"
                    />
                  </div>

                  {form.type !== 'text' && (
                    <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                      {!isViewMode && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Upload File (saved to CRM UPLOAD_STORAGE_PATH)
                          </label>
                          <input
                            type="file"
                            accept={
                              form.type === 'image'
                                ? 'image/*'
                                : form.type === 'video'
                                ? 'video/*'
                                : '.pdf,.doc,.docx,.xls,.xlsx,.txt,*/*'
                            }
                            onChange={(e) => {
                              const f = e.target.files?.[0] || null;
                              setForm((prev) => ({
                                ...prev,
                                file: f,
                                filename: f ? f.name : prev.filename,
                                mimetype: f ? f.type || prev.mimetype : prev.mimetype,
                              }));
                            }}
                            className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-purple-100 file:text-purple-700 file:font-semibold hover:file:bg-purple-200"
                          />
                          {form.file && (
                            <p className="text-[11px] text-purple-700 mt-1">
                              Selected: {form.file.name} ({Math.round(form.file.size / 1024)} KB)
                            </p>
                          )}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Media URL (auto-filled on upload)
                        </label>
                        <input
                          type="url"
                          disabled={isViewMode}
                          value={form.mediaUrl}
                          onChange={(e) => setForm({ ...form, mediaUrl: e.target.value })}
                          placeholder="https://example.com/brochure.pdf"
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Live WhatsApp Preview */}
                <div
                  className="md:col-span-5 p-6 flex flex-col justify-start"
                  style={{
                    backgroundImage: "url('https://web.whatsapp.com/img/bg-chat-tile-light_686b98c9fdffef3f63127759e2057750.png')",
                    backgroundRepeat: 'repeat',
                    backgroundSize: '366px 666px',
                    backgroundColor: '#efeae2',
                  }}
                >
                  <div className="bg-white rounded-xl rounded-tl-none p-3 shadow-sm max-w-[300px] text-sm relative">
                    {form.type === 'image' && (form.file || form.mediaUrl) && (
                      <img
                        src={form.file ? URL.createObjectURL(form.file) : form.mediaUrl}
                        alt="preview"
                        className="w-full max-h-44 object-cover rounded-lg mb-2 bg-slate-100"
                      />
                    )}
                    {form.type === 'document' && (form.file || form.mediaUrl) && (
                      <div className="flex items-center gap-2 bg-slate-100 p-2 rounded-lg mb-2 text-xs">
                        <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white font-bold text-[10px]">DOC</span>
                        <span className="truncate font-medium text-slate-700">
                          {form.file?.name || form.filename || 'Document'}
                        </span>
                      </div>
                    )}
                    <div className="whitespace-pre-wrap text-slate-800 text-[13.5px] leading-relaxed">
                      {form.content
                        ? form.content.split(/(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`)/g).map((part, i) => {
                            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                              return <strong key={i} className="font-semibold text-slate-900">{part.slice(1, -1)}</strong>;
                            }
                            if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
                              return <em key={i} className="italic">{part.slice(1, -1)}</em>;
                            }
                            if (part.startsWith('~') && part.endsWith('~') && part.length > 2) {
                              return <span key={i} className="line-through">{part.slice(1, -1)}</span>;
                            }
                            if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
                              return <code key={i} className="px-1 py-0.5 bg-slate-100 rounded text-[12px] font-mono">{part.slice(1, -1)}</code>;
                            }
                            return part;
                          })
                        : 'Template body will appear here...'}
                    </div>
                    <div className="text-right text-[10px] text-slate-400 mt-1">
                      {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200 bg-white flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  {isViewMode ? 'Close' : 'Cancel'}
                </button>
                {!isViewMode && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 disabled:opacity-50 shadow-sm"
                  >
                    {saving ? 'Saving...' : 'Save Template'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {templateToDelete && (
        <ConfirmModal
          title="Delete Template"
          message={`Delete "${templateToDelete.name}"?`}
          loading={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setTemplateToDelete(null)}
        />
      )}
    </div>
  );
}

