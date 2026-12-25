'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AboutAppPage() {
  const [companyName, setCompanyName] = useState('Dnyandeep Academy');

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d?.company_name) setCompanyName(d.company_name);
      })
      .catch(() => {});
  }, []);

  const appTitle = `${companyName} CRM`;

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-purple-600">
              Customer Relationship Management
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{appTitle}</h1>
            <p className="text-sm text-slate-600 mt-1">
              Centralized enquiry, opportunity, email, WhatsApp, and calling workspace.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold shadow-sm transition shrink-0"
          >
            Sign In to CRM →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Lead &amp; Opportunity Tracking</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Manage student/client enquiries, follow-ups, course pipelines, and fee schedules in one place.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Gmail &amp; Email Integration</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Connect your authorized email account via Google OAuth or SMTP to send and sync client emails directly from lead records.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Call &amp; WhatsApp Workflows</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Track call logs, scheduled outreach, and WhatsApp template messaging with role-based access control.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} {appTitle}</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy-policy" className="text-purple-600 font-semibold hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-purple-600 font-semibold hover:underline">
              Terms of Service
            </Link>
            <Link href="/login" className="text-purple-600 font-semibold hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
