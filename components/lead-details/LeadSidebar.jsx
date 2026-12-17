'use client';

import { useState } from 'react';
import { Info, UserPlus, User, Contact, Copy, Check } from 'lucide-react';

export default function LeadSidebar({ lead, onUserClick }) {
  const [copied, setCopied] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  if (!lead) return null;

  const copyPhone = () => {
    if (!lead.mobile_number) return;
    navigator.clipboard?.writeText(lead.mobile_number);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const copyEmail = () => {
    if (!lead.email) return;
    navigator.clipboard?.writeText(lead.email);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1500);
  };

  return (
    <div className="w-full lg:w-[320px] shrink-0 space-y-4">
      {/* Card 1: Lead Specifications */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Lead Specifications
          </h3>
          <Info className="w-4 h-4 text-slate-400" />
        </div>

        <div className="grid grid-cols-2 gap-y-4 gap-x-3 text-xs">
          <div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-0.5">
              Phone Number
            </div>
            <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span>{lead.mobile_number || '—'}</span>
              {lead.mobile_number && (
                <button
                  type="button"
                  onClick={copyPhone}
                  className="text-slate-400 hover:text-[var(--color-blue-600)]"
                  title="Copy phone"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-0.5">
              Received Date
            </div>
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              {lead.received_date || '—'}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-0.5">
              Lead Type
            </div>
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              {lead.lead_type || 'Direct'}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-0.5">
              Client Type
            </div>
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              {lead.client_type || 'New'}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-0.5">
              Msg Sent
            </div>
            <span className="inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase">
              {lead.msg_sent || 'Not Sent'}
            </span>
          </div>

          <div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-0.5">
              Location
            </div>
            <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
              {lead.address || lead.country || '—'}
            </div>
          </div>

          <div className="col-span-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-0.5">
              Email Address
            </div>
            <div className="font-semibold text-[var(--color-blue-600)] flex items-center justify-between gap-2">
              <span className="truncate">{lead.email || 'Not provided'}</span>
              {lead.email && (
                <button
                  type="button"
                  onClick={copyEmail}
                  className="text-slate-400 hover:text-[var(--color-blue-600)] shrink-0"
                  title="Copy email"
                >
                  {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Ownership & Contact */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Ownership & Contact
          </h3>
          <UserPlus className="w-4 h-4 text-slate-400" />
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                <User className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  Assigned To
                </div>
                {lead.assigned_to && onUserClick ? (
                  <button
                    type="button"
                    onClick={() => onUserClick(lead.assigned_to)}
                    className="font-semibold text-[var(--color-blue-600)] hover:opacity-80 cursor-pointer"
                  >
                    {lead.owner || 'Unassigned'}
                  </button>
                ) : (
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {lead.owner || 'Unassigned'}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                <Contact className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  Contact Person
                </div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {lead.contact_person || 'No Contact Person'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Follow-Up */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Follow-Up</h3>
          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
            (lead.status || '').toLowerCase().includes('convert') || (lead.status || '').toLowerCase().includes('won')
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : (lead.status || '').toLowerCase().includes('progress')
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : (lead.status || '').toLowerCase().includes('reject')
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}>
            {lead.status || 'Pending'}
          </span>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400 uppercase text-[10px] font-semibold">Requirement</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {lead.requirement_type || '—'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400 uppercase text-[10px] font-semibold">Email</span>
            <span className="font-semibold text-[var(--color-blue-600)] truncate max-w-[180px]">
              {lead.email || 'Not provided'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
