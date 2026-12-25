'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function PrivacyPolicyPage() {
  const [companyName, setCompanyName] = useState('CRM System');

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d?.company_name) setCompanyName(d.company_name);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8 sm:p-10 space-y-6">
        <div className="border-b border-slate-200 pb-5">
          <p className="text-xs font-bold uppercase tracking-wider text-purple-600">{companyName}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Privacy Policy</h1>
          <p className="text-xs text-slate-500 mt-1">Effective Date: {new Date().getFullYear()}</p>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            <strong>{companyName}</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) respects your privacy and is committed to protecting the data you store and connect inside our Customer Relationship Management (CRM) platform.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">1. Information We Collect</h2>
          <p>
            We collect account information (name, email address, phone number, role) and business enquiry records entered by authorized users of your organization. When you optionally connect a Google/Gmail account via OAuth, we access your email address and email messages solely to send and sync client communications within the CRM.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">2. Google API Services User Data Policy</h2>
          <p>
            Our use and transfer to any other app of information received from Google APIs adheres to the{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-purple-600 underline"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements. We do not sell Google user data, use it for advertising, or share it with third parties except as necessary to operate the CRM email integration you explicitly enabled.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">3. Data Security & Retention</h2>
          <p>
            OAuth tokens and CRM records are stored securely on our servers and protected by role-based access control and HTTPS encryption. You may disconnect your Google account at any time from <strong>Email Accounts</strong> in the CRM or via your Google Account security permissions.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">4. Contact</h2>
          <p>
            For privacy questions or data deletion requests, please contact your CRM administrator or email{' '}
            <a href="mailto:mullaaarbaj10@gmail.com" className="text-purple-600 underline">
              mullaaarbaj10@gmail.com
            </a>
            .
          </p>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <Link href="/login" className="text-purple-600 font-semibold hover:underline">
            ← Back to Sign In
          </Link>
          <Link href="/terms" className="text-purple-600 font-semibold hover:underline">
            Terms of Service →
          </Link>
        </div>
      </div>
    </div>
  );
}
