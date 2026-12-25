'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function TermsOfServicePage() {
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
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Terms of Service</h1>
          <p className="text-xs text-slate-500 mt-1">Effective Date: {new Date().getFullYear()}</p>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            By accessing or using the <strong>{companyName}</strong> CRM platform, you agree to these Terms of Service.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">1. Authorized Use</h2>
          <p>
            This CRM platform is provided for authorized business and customer communication management by your organization. You are responsible for maintaining the confidentiality of your login credentials and connected email/messaging accounts.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">2. Connected Integrations</h2>
          <p>
            When connecting Gmail, WhatsApp, or mobile calling integrations, you confirm that you have the authority to connect those accounts and will comply with applicable anti-spam, privacy, and telecommunications laws.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">3. Availability & Liability</h2>
          <p>
            We strive to keep the service reliable and secure, provided on an &ldquo;as-is&rdquo; basis. We are not liable for third-party API outages (such as Google, Meta, or telecom providers).
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">4. Contact</h2>
          <p>
            For support or questions regarding these terms, contact{' '}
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
          <Link href="/privacy-policy" className="text-purple-600 font-semibold hover:underline">
            Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
}
