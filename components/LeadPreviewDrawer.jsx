'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X, PhoneCall, MessageSquare, Mail, ArrowRight } from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { cn, formatLeadCode, formatDate } from '@/lib/utils';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'LD';
}

const STEPS = ['New / Pending', 'Contacted', 'In Progress', 'Won / Closed'];

function getStepIndex(status = '') {
  const s = status.toLowerCase();
  if (s.includes('won') || s.includes('converted') || s.includes('closed')) return 3;
  if (s.includes('progress')) return 2;
  if (s.includes('contact')) return 1;
  return 0;
}

const STATUS_BADGE = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Converted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function LeadPreviewDrawer({
  enquiry,
  companySettings,
  onClose,
  onCall,
  onWhatsApp,
  onEmail,
  onAssign,
  onUserClick,
}) {
  const [latestActivity, setLatestActivity] = useState(null);
  const [activityCount, setActivityCount] = useState(0);

  useEffect(() => {
    if (!enquiry?.enquiry_id) return;
    let active = true;
    fetch(`/api/enquiries/${enquiry.enquiry_id}/activities`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.activities) ? data.activities : Array.isArray(data) ? data : [];
        setActivityCount(list.length);
        setLatestActivity(list[0] || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [enquiry?.enquiry_id]);

  if (!enquiry) return null;

  const stepIdx = getStepIndex(enquiry.status || 'Pending');
  const pct = (stepIdx + 1) * 25;
  const st = enquiry.status || 'Pending';

  const drawerContent = (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-y-auto"
      >
        <div className="p-5 space-y-5">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-[var(--color-blue-600)]">
                {formatLeadCode(enquiry.enquiry_id, enquiry.added_date, companySettings)}
              </span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                  STATUS_BADGE[st] || STATUS_BADGE.Pending
                )}
              >
                {st}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[var(--color-blue-600)] text-[10px] font-semibold">
                Quick Preview
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Lead Identity */}
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] font-bold text-sm flex items-center justify-center shrink-0">
              {getInitials(enquiry.name)}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {enquiry.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {[enquiry.type, enquiry.lead_type || 'Direct', `${enquiry.client_type || 'New'} Client`]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          {(enquiry.mobile_number || enquiry.email) && (
            <div className="flex items-center gap-2">
              {enquiry.mobile_number && onCall && (
                <button
                  type="button"
                  onClick={() => onCall(enquiry)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[var(--color-blue-600)] hover:bg-blue-50"
                >
                  <PhoneCall className="w-3.5 h-3.5" /> Call
                </button>
              )}
              {enquiry.mobile_number && onWhatsApp && (
                <button
                  type="button"
                  onClick={() => onWhatsApp(enquiry)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-emerald-600 hover:bg-emerald-50"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                </button>
              )}
              {enquiry.email && onEmail && (
                <button
                  type="button"
                  onClick={() => onEmail(enquiry)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  <Mail className="w-3.5 h-3.5" /> Email
                </button>
              )}
            </div>
          )}

          {/* Lead Tracking */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 bg-slate-50/50 dark:bg-slate-800/30">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Lead Tracking
              </span>
              <span className="font-semibold text-[var(--color-blue-600)]">
                Step {stepIdx + 1} of 4 · {pct}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {STEPS.map((s, i) => (
                <div
                  key={s}
                  className={cn(
                    'h-1.5 rounded-full',
                    i <= stepIdx ? 'bg-[var(--color-blue-600)]' : 'bg-slate-200 dark:bg-slate-700'
                  )}
                />
              ))}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Current Stage: <strong className="text-slate-900 dark:text-white">{STEPS[stepIdx]}</strong>
            </div>
          </div>

          {/* Contact & Lead Details */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Contact & Lead Details
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">Phone</div>
                <div className="font-semibold text-slate-800 dark:text-white mt-0.5">
                  {enquiry.mobile_number || '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">Received Date</div>
                <div className="font-semibold text-slate-800 dark:text-white mt-0.5">
                  {enquiry.added_date ? formatDate(enquiry.added_date, false) : '—'}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">Email Address</div>
                <div className="font-semibold text-[var(--color-blue-600)] mt-0.5 truncate">
                  {enquiry.email || 'Not provided'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">Location</div>
                <div className="font-semibold text-slate-800 dark:text-white mt-0.5 truncate">
                  {enquiry.address || enquiry.country || 'Not provided'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">Assigned To</div>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  {enquiry.assigned_to && onUserClick ? (
                    <button
                      type="button"
                      onClick={() => onUserClick(enquiry.assigned_to)}
                      className="font-semibold text-[var(--color-blue-600)] hover:opacity-80 truncate cursor-pointer"
                    >
                      {enquiry.assignee_name || 'Unassigned'}
                    </button>
                  ) : (
                    <span className="font-semibold text-slate-800 dark:text-white truncate">
                      {enquiry.assignee_name || 'Unassigned'}
                    </span>
                  )}
                  {onAssign && (
                    <button
                      type="button"
                      onClick={() => onAssign(enquiry)}
                      className="text-[11px] font-semibold text-[var(--color-blue-600)] hover:underline shrink-0"
                    >
                      Assign
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Latest Activity */}
          <div>
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              <span>Latest Activity ({activityCount})</span>
              {latestActivity?.created_at && (
                <span>{formatDate(latestActivity.created_at, false)}</span>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs">
              {latestActivity ? (
                <div className="space-y-1">
                  <div className="font-bold text-[var(--color-blue-600)]">
                    Summary : {latestActivity.action || latestActivity.type || 'Activity'}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 line-clamp-2">
                    {latestActivity.description || latestActivity.details || '—'}
                  </p>
                  <div className="text-[11px] text-slate-400">
                    Performed By : <strong className="text-slate-600 dark:text-slate-300">{latestActivity.user_name || 'System'}</strong>
                  </div>
                </div>
              ) : (
                <div className="text-slate-400 text-center py-2">No recent activity</div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            Close
          </button>
          <Link
            href={`/admin/crm/lead-management/view/${enquiry.enquiry_id}`}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm"
          >
            More Details
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(drawerContent, document.body);
}

