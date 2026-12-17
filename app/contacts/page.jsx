'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  UserPlus,
  Loader2,
  MapPin,
  Globe,
  Mail,
  Phone,
  CalendarDays,
  Search,
  RefreshCcw,
  Bot,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export default function ContactsPage() {
  const { showToast } = useApp();
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalContacts, setTotalContacts] = useState(0);
  const [filterStatus, setFilterStatus] = useState('pending');
  const [tags, setTags] = useState([]);
  const [filterTag, setFilterTag] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchContacts(page, filterStatus, filterTag);
  }, [page, filterStatus, filterTag]);

  useEffect(() => {
    fetchTags();
  }, []);

  const fetchTags = async () => {
    try {
      const response = await fetch('/api/contacts/tags');
      const data = await response.json();
      if (response.ok && data.success) {
        setTags(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch tags:', err);
    }
  };

  const fetchContacts = async (currentPage, status, tag) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(
        `/api/contacts?page=${currentPage}&limit=50&status=${status}&tag=${encodeURIComponent(tag)}`
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch contacts');
      }
      setContacts(data.data || []);
      setTotalPages(data.totalPages || 1);
      setTotalContacts(data.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConvertToLead = async (id) => {
    setActionLoading(id);
    try {
      const response = await fetch('/api/contacts/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: id }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to convert contact');
      }
      setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, is_lead: 1 } : c)));
      showToast('Successfully converted to lead!', 'success');
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const markAsFake = async (id, isFake) => {
    try {
      const response = await fetch('/api/contacts/fake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: id, is_fake: isFake }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to update status');
      }
      setContacts((prev) =>
        prev.map((c) => (c.id === id ? { ...c, is_fake: isFake ? 1 : 0 } : c))
      );
      showToast(isFake ? 'Marked as fake contact' : 'Restored contact', 'success');
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    }
  };

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        (c.company_name || c.name || c.title || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.website || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q)
    );
  }, [contacts, search]);

  return (
    <div className="p-6 w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-blue-600)] mb-0.5">
            COMMUNICATION / CONTACTS
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Campaign Contacts</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage AI-scraped leads and convert them into your main CRM pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/40 text-right">
            <div className="text-xs font-bold text-[var(--color-blue-600)]">
              {totalContacts} Total Contacts
            </div>
            <div className="text-[10px] text-slate-500">
              Page {page} of {totalPages}
            </div>
          </div>

          <Link
            href="/scrape"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm transition"
          >
            <Bot className="w-4 h-4" />
            Run AI Scraper
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, website, or city..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--color-blue-600)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterTag}
              onChange={(e) => {
                setFilterTag(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Tags</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="pending">Pending</option>
              <option value="all">All</option>
              <option value="converted">Converted</option>
              <option value="fake">Fake</option>
            </select>

            <button
              type="button"
              onClick={() => fetchContacts(page, filterStatus, filterTag)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-[var(--color-blue-600)]"
              title="Refresh"
            >
              <RefreshCcw className={cn('w-4 h-4', loading && 'animate-spin')} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--color-blue-600)]" />
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-400">
          No contacts found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredContacts.map((c) => {
            const isConverted = c.is_lead === 1;
            const isFake = c.is_fake === 1;
            const statusLabel = isConverted ? 'CONVERTED' : isFake ? 'FAKE' : 'PENDING';
            const statusStyle = isConverted
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : isFake
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-amber-50 text-amber-700 border-amber-200';

            return (
              <div
                key={c.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span
                      title={c.tag || 'SCRAPED'}
                      className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/20 text-[var(--color-blue-600)] text-[10px] font-bold uppercase truncate max-w-[180px]"
                    >
                      {c.tag || 'SCRAPED'}
                    </span>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border shrink-0',
                        statusStyle
                      )}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug mb-3">
                    {c.company_name || c.name || c.title || 'Unnamed Contact'}
                  </h3>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-[var(--color-blue-600)] shrink-0" />
                      <span className="truncate">{c.phone || '—'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span title={c.email || ''} className="truncate">{c.email || '—'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {c.website ? (
                        <a
                          href={c.website.startsWith('http') ? c.website : `https://${c.website}`}
                          target="_blank"
                          rel="noreferrer"
                          title={c.website}
                          className="text-[var(--color-blue-600)] hover:underline truncate"
                        >
                          {c.website}
                        </a>
                      ) : (
                        <span>—</span>
                      )}
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span
                        title={c.address || c.city || ''}
                        className="line-clamp-2 text-slate-500"
                      >
                        {c.address || c.city || '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>
                      Added:{' '}
                      {(c.added_date || c.created_at)
                        ? new Date(c.added_date || c.created_at).toLocaleDateString('en-GB')
                        : '—'}
                    </span>
                  </div>

                  <div className={cn('grid gap-2', isFake ? 'grid-cols-1' : 'grid-cols-2')}>
                    <button
                      type="button"
                      onClick={() => markAsFake(c.id, !isFake)}
                      className="py-2 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition cursor-pointer"
                    >
                      {isFake ? 'Restore' : 'Fake Contact'}
                    </button>
                    {!isFake && (
                      <button
                        type="button"
                        disabled={isConverted || actionLoading === c.id}
                        onClick={() => handleConvertToLead(c.id)}
                        className="py-2 px-3 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition cursor-pointer"
                      >
                        {actionLoading === c.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                        {isConverted ? 'Converted' : 'To Lead'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-5 py-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            Page <strong className="text-slate-800 dark:text-white">{page}</strong> of{' '}
            {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
