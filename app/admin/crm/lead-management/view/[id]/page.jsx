'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { cn, formatLeadCode, formatDate } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import LeadSidebar from '@/components/lead-details/LeadSidebar';
import ActivitiesTab from '@/components/lead-details/ActivitiesTab';
import EmailsTab from '@/components/lead-details/EmailsTab';
import ScheduledEmailsTab from '@/components/lead-details/ScheduledEmailsTab';
import EditModal from '@/components/EditModal';
import EmailModal from '@/components/EmailModal';
import WhatsAppModal from '@/components/WhatsAppModal';
import UserDetailsDrawer from '@/components/UserDetailsDrawer';
import { useCalling } from '@/context/CallingContext';
import { ArrowLeft, Pencil, Phone, MapPin, User, MessageSquare, Mail } from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'LD';
}

const TRACKING_STEPS = [
  { key: 'pending', label: 'New / Pending', sub: 'Initial enquiry' },
  { key: 'contacted', label: 'Contacted', sub: 'First outreach' },
  { key: 'in progress', label: 'In Progress', sub: 'Demo & proposal' },
  { key: 'converted', label: 'Won / Closed', sub: 'Deal finalized' },
];

function getStepIndex(status = '') {
  const s = status.toLowerCase();
  if (s.includes('won') || s.includes('converted') || s.includes('closed')) return 3;
  if (s.includes('progress')) return 2;
  if (s.includes('contact')) return 1;
  return 0;
}

export default function LeadDetailsPage() {
  const { companySettings } = useApp();
  const { makeCall } = useCalling();
  const params = useParams();
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('activities');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showWaModal, setShowWaModal] = useState(false);
  const [viewingUserId, setViewingUserId] = useState(null);

  const TABS = [
    { id: 'activities', label: 'Activities' },
    { id: 'emails', label: 'Emails' },
    { id: 'scheduled-emails', label: 'Scheduled Emails' },
  ];

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#tab=', '');
      if (hash && TABS.some((t) => t.id === hash)) {
        setActiveTab(hash);
      }
    };
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    window.location.hash = `tab=${tabId}`;
  };

  async function fetchLead() {
    try {
      const response = await fetch(`/api/enquiries/${params.id}`);
      const data = await response.json();
      if (!data.error) {
        setLead(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (params.id) {
      fetchLead();
    }
  }, [params.id]);

  const displayLead = useMemo(() => {
    return lead
      ? {
          ...lead,
          id: lead.enquiry_id,
          formatted_id: formatLeadCode(lead.enquiry_id, lead.added_date, companySettings),
          issues: lead.issues,
          status: lead.status,
          score: lead.score,
          age: lead.age,
          contact_person: lead.contact_person,
          company: lead.name,
          industry: lead.industry,
          owner: lead.assignee_name,
          requirement_type: lead.type,
          channel: lead.channel,
          source: lead.source,
          partner: lead.partner,
          partner_user: lead.partner_user,
          lead_type: lead.lead_type || 'Direct',
          project_type: lead.project_type,
          client_type: lead.client_type || 'New',
          country: lead.country,
          received_date: formatDate(lead.added_date, false),
          rating: lead.rating,
          added_date: formatDate(lead.added_date, true),
        }
      : null;
  }, [lead, companySettings]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-64px)] text-sm text-slate-500">
        Loading enquiry details...
      </div>
    );
  }

  const currentStepIdx = getStepIndex(displayLead?.status || 'Pending');
  const progressPct = (currentStepIdx + 1) * 25;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-50 dark:bg-[#0A0A0A] p-6 space-y-5">
      {/* Top Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/list"
            className="inline-flex items-center gap-1 font-semibold text-[var(--color-blue-600)] hover:opacity-80"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Enquiry List
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-500">
            {displayLead?.formatted_id || params.id}
          </span>
        </div>
        {displayLead?.added_date && (
          <span className="text-slate-400">Added {displayLead.added_date}</span>
        )}
      </div>

      {/* Hero Lead Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] font-bold text-sm flex items-center justify-center shrink-0">
              {getInitials(displayLead?.company)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-slate-500">
                  {displayLead?.formatted_id}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase">
                  {displayLead?.status || 'Pending'}
                </span>
                {displayLead?.requirement_type && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[var(--color-blue-600)] text-[10px] font-semibold">
                    {displayLead.requirement_type}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-semibold">
                  {displayLead?.lead_type} · {displayLead?.client_type} Client
                </span>
              </div>

              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {displayLead?.company || 'Enquiry Details'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {displayLead?.mobile_number && (
              <>
                <button
                  type="button"
                  onClick={() => makeCall(displayLead.mobile_number, 'LEAD', displayLead.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[var(--color-blue-600)] text-xs font-semibold hover:bg-blue-50 transition cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </button>
                <button
                  type="button"
                  onClick={() => setShowWaModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-600 text-xs font-semibold hover:bg-emerald-50 transition cursor-pointer"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
              </>
            )}
            {displayLead?.email && (
              <button
                type="button"
                onClick={() => setShowEmailModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                Email
              </button>
            )}
            <button
              onClick={() => setShowEditModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Lead
            </button>
          </div>
        </div>

        {/* Full-Width Contact Summary Strip */}
        <div className="flex flex-wrap items-center gap-6 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-300">
          {displayLead?.mobile_number && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[var(--color-blue-600)]" />
              {displayLead.mobile_number}
            </span>
          )}
          {displayLead?.email && (
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[var(--color-blue-600)]" />
              {displayLead.email}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            {displayLead?.address || displayLead?.country || 'Not provided'}
          </span>
          {displayLead?.assigned_to ? (
            <button
              type="button"
              onClick={() => setViewingUserId(displayLead.assigned_to)}
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-blue-600)] hover:opacity-80 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              {displayLead?.owner || 'Unassigned'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              {displayLead?.owner || 'Unassigned'}
            </span>
          )}
        </div>

        {/* Lead Tracking Progress */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-2">
                LEAD TRACKING
              </span>
              Step {currentStepIdx + 1} of 4 · {TRACKING_STEPS[currentStepIdx].label}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[var(--color-blue-600)] text-[11px] font-bold">
              {progressPct}% Progress
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {TRACKING_STEPS.map((step, idx) => {
              const isDoneOrCurrent = idx <= currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              return (
                <div key={step.key} className="space-y-2">
                  <div
                    className={cn(
                      'h-1 w-full rounded-full',
                      isDoneOrCurrent ? 'bg-[var(--color-blue-600)]' : 'bg-slate-200 dark:bg-slate-800'
                    )}
                  />
                  <div
                    className={cn(
                      'rounded-xl border p-3 flex items-center gap-3 transition',
                      isCurrent
                        ? 'border-[var(--color-blue-600)] bg-blue-50/40 dark:bg-blue-900/10'
                        : isDoneOrCurrent
                        ? 'border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    )}
                  >
                    <div
                      className={cn(
                        'w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0',
                        isCurrent
                          ? 'bg-[var(--color-blue-600)] text-white'
                          : isDoneOrCurrent
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      )}
                    >
                      {idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div
                        className={cn(
                          'text-xs font-bold truncate',
                          isCurrent ? 'text-[var(--color-blue-600)]' : 'text-slate-800 dark:text-white'
                        )}
                      >
                        {step.label}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{step.sub}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Left Sidebar */}
        <LeadSidebar lead={displayLead} onUserClick={(uid) => setViewingUserId(uid)} />

        {/* Right Tabs & Content */}
        <div className="flex-1 w-full min-w-0 bg-white dark:bg-[#121212] rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
          <div className="flex items-center gap-1 border-b border-slate-200 dark:border-[#27272A] px-3 pt-2 bg-slate-50 dark:bg-[#121212] overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={cn(
                  'px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-all border-b-2',
                  activeTab === tab.id
                    ? 'text-[var(--color-blue-600)] border-[var(--color-blue-600)] bg-white dark:bg-[#1A1A1A] rounded-t-lg'
                    : 'text-slate-500 border-transparent hover:text-slate-700 dark:text-slate-300'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="h-[560px] overflow-hidden flex flex-col">
            <div className={cn('flex-1 min-h-0 flex-col', activeTab === 'activities' ? 'flex' : 'hidden')}>
              {displayLead && <ActivitiesTab lead={displayLead} />}
            </div>
            <div className={cn('flex-1 min-h-0 flex-col overflow-y-auto', activeTab === 'emails' ? 'flex' : 'hidden')}>
              {displayLead && <EmailsTab lead={displayLead} />}
            </div>
            <div className={cn('flex-1 min-h-0 flex-col overflow-y-auto', activeTab === 'scheduled-emails' ? 'flex' : 'hidden')}>
              {displayLead && <ScheduledEmailsTab lead={displayLead} />}
            </div>
          </div>
        </div>
      </div>

      {showEditModal && lead && (
        <EditModal
          enquiry={lead}
          onClose={() => setShowEditModal(false)}
          onSaved={() => {
            setShowEditModal(false);
            fetchLead();
          }}
        />
      )}

      {showEmailModal && lead && (
        <EmailModal
          enquiry={lead}
          onClose={() => {
            setShowEmailModal(false);
            fetchLead();
          }}
        />
      )}

      {showWaModal && lead && (
        <WhatsAppModal
          enquiry={lead}
          onClose={() => {
            setShowWaModal(false);
            fetchLead();
          }}
        />
      )}

      <UserDetailsDrawer
        isOpen={!!viewingUserId}
        userId={viewingUserId}
        onClose={() => setViewingUserId(null)}
      />
    </div>
  );
}
