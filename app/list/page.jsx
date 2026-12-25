'use client';
// Force refresh: 2026-05-12T00:30:00

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import {
  Search,
  Mail,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCcw,
  Pencil,
  Trash2,
  AlertTriangle,
  X,
  MoreVertical,
  UserPlus,
  Check,
  CheckCircle2,
  Plus,
  PhoneCall,
  LayoutGrid,
  List,
  Phone,
  ArrowRight,
  Download,
  Users,
  Clock,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useCalling } from '@/context/CallingContext';
import { Card, CardContent } from '@/components/Card';
import { cn, formatLeadCode } from '@/lib/utils';
import EmailModal from '@/components/EmailModal';
import EditModal from '@/components/EditModal';
import AssignModal from '@/components/AssignModal';
import StatusModal from '@/components/StatusModal';
import WhatsAppModal from '@/components/WhatsAppModal';
import WhatsAppRPModal from '@/components/WhatsAppRPModal';
import EmailThreadModal from '@/components/EmailThreadModal';
import CallButton from '@/components/calling/CallButton';
import MobileCallButton from '@/components/calling/MobileCallButton';
import LeadPreviewDrawer from '@/components/LeadPreviewDrawer';
import UserDetailsDrawer from '@/components/UserDetailsDrawer';

const statusColors = {
  'Pending': 'text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50 dark:bg-amber-900/20',
  'In Progress': 'text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50 dark:bg-blue-900/20',
  'Converted': 'text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50 dark:bg-emerald-900/20',
  'Rejected': 'text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50 dark:bg-rose-900/20',
};

const msgSentColors = {
  'No': 'text-slate-400 dark:text-slate-500 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900',
  'Email': 'text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 bg-white dark:bg-blue-900/10',
  'WhatsApp': 'text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30 bg-white dark:bg-emerald-900/10',
  'Both': 'text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 bg-white dark:bg-blue-900/10',
  'Sent': 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/30 bg-white dark:bg-emerald-900/10',
  '1': 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/30 bg-white dark:bg-emerald-900/10',
  'Scheduled Email': 'text-purple-600 dark:text-purple-400 border-purple-100 dark:border-purple-900/30 bg-white dark:bg-purple-900/10',
};

const msgSentLabels = {
  'No': 'Not Sent',
  'Email': 'Email',
  'WhatsApp': 'WhatsApp',
  'Both': 'Both',
  'Sent': 'Sent',
  '1': 'Sent',
  'Scheduled Email': 'Scheduled',
};

export default function ListPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [assignedTo, setAssignedTo] = useState('');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showWaModal, setShowWaModal] = useState(false);
  const [showEmailThreadModal, setShowEmailThreadModal] = useState(false);
  const [showWaRPModal, setShowWaRPModal] = useState(false);
  const { showToast, showLoader, companySettings } = useApp();
  const { virtualCallingEnabled } = useCalling();
  const [openActionId, setOpenActionId] = useState(null);
  const [openStatusId, setOpenStatusId] = useState(null);
  const [viewMode, setViewMode] = useState('cards');
  const [previewEnquiry, setPreviewEnquiry] = useState(null);
  const [viewingUserId, setViewingUserId] = useState(null);
  const { makeCall, setDialerVisible, setDialerMinimized, setCallState, setCurrentNumber } = useCalling();

  const handleVonageCall = async (number, type, id) => {
    if (!currentUser) {
      showToast('You must be logged in to make a call.', 'error');
      return;
    }
    setOpenActionId(null);
    makeCall(number, type, id);
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = () => {
      setOpenActionId(null);
      setOpenStatusId(null);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const hasWaRPAccess = currentUser?.permissions && currentUser.permissions.length > 0 
    ? currentUser.permissions.some(p => p.menu_name === 'WhatsApp RP' && p.can_view)
    : (currentUser?.role === 'admin' || currentUser?.role === 'Admin');

  const mobileBridgePerm = currentUser?.permissions?.find(p =>
    ['Mobile Calling', 'Mobile Bridge', 'SIM Calling'].includes(p.menu_name)
  );
  const hasMobileBridgeAccess = mobileBridgePerm ? Boolean(mobileBridgePerm.can_view) : true;

  const exportPerm = currentUser?.permissions?.find(p => p.menu_name === 'Enquiry Export');
  const hasEnquiryExportAccess = exportPerm
    ? Boolean(exportPerm.can_view)
    : (currentUser?.role === 'admin' || currentUser?.role === 'Admin');

  const [exportingEnquiries, setExportingEnquiries] = useState(false);

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    showLoader(true);
    try {
      const query = new URLSearchParams({
        search,
        type,
        status,
        assignedTo,
        page: page.toString(),
        limit: '10',
        _t: Date.now().toString()
      });
      const response = await fetch(`/api/enquiries?${query}`);
      const data = await response.json();

      setEnquiries(data.enquiries || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Fetch Error:', err);
      setEnquiries([]);
    } finally {
      setLoading(false);
      showLoader(false);
    }
  }, [search, type, status, assignedTo, page, showLoader]);

  useEffect(() => {
    fetchEnquiries();

    // Check for URL parameter to open email thread
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const openEmailThreadId = params.get('openEmailThread');
      if (openEmailThreadId) {
        // clear the URL so it doesn't re-open on manual refresh
        window.history.replaceState({}, document.title, window.location.pathname);

        // fetch the specific enquiry to populate the modal
        fetch(`/api/enquiries/${openEmailThreadId}`)
          .then(r => r.json())
          .then(data => {
            if (data && !data.error) {
              setSelectedEnquiry(data);
              setShowEmailThreadModal(true);
            }
          })
          .catch(err => console.error(err));
      }
    }

    // Fetch current user
    async function fetchMe() {
      try {
        const response = await fetch('/api/auth/me');
        const data = await response.json();
        if (response.ok) {
          setCurrentUser({ ...data.user, permissions: data.permissions || [] });
        }
      } catch (err) {
        console.error('ListPage: Me Fetch Error:', err);
      }
    }
    fetchMe();
  }, []);

  // Separate effect for fetching users (admin only)
  useEffect(() => {
    async function fetchUsers() {
      try {
        const response = await fetch('/api/users');
        const data = await response.json();
        if (response.ok) {
          const userList = Array.isArray(data) ? data : (data.users || []);
          setUsers(userList);
        }
      } catch (err) {
        console.error('ListPage: Users Fetch Error:', err);
      }
    }
    fetchUsers();
  }, []);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      const response = await fetch(`/api/enquiries/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (response.ok) {
        showToast('Status updated!', 'success');
        fetchEnquiries();
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to update status', 'error');
    }
  };

  const handleDelete = async () => {
    if (!selectedEnquiry) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/enquiries/${selectedEnquiry.enquiry_id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Delete failed');
      showToast('Enquiry deleted', 'success');
      setShowDeleteModal(false);
      setSelectedEnquiry(null);
      fetchEnquiries();
    } catch (err) {
      console.error(err);
      showToast('Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateMsgSent = async (id) => {
    try {
      const response = await fetch(`/api/enquiries/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          msg_sent: 'Sent',
          msg_sent_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
        }),
      });
      if (response.ok) {
        showToast('Message status updated successfully!', 'success');
        fetchEnquiries();
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to update message status', 'error');
    }
  };

  const handleAddWhatsappNumber = (enquiry) => {
    setSelectedEnquiry(enquiry);
    setShowWaModal(true);
  };

  const redirectToWhatsAppModule = (enquiry) => {
    const phone = enquiry.whatsapp_number || enquiry.mobile_number || '';
    window.location.href = `/whatsapp-web-api?phone=${encodeURIComponent(phone)}`;
  };

  const handleExportEnquiries = async () => {
    try {
      setExportingEnquiries(true);
      const res = await fetch('/api/enquiries/export');
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Failed to export enquiries', 'error');
        return;
      }

      const rows = (data.enquiries || []).map((e) => ({
        'Lead Code': formatLeadCode(e.enquiry_id, e.added_date, companySettings),
        'Enquiry ID': e.enquiry_id,
        Name: e.name || '',
        'Contact Person': e.contact_person || '',
        'Mobile Number': e.mobile_number || '',
        'WhatsApp Number': e.whatsapp_number || '',
        Email: e.email || '',
        Address: e.address || '',
        Type: e.type || '',
        Status: e.status || '',
        'Lead Source': e.lead_source || '',
        'Msg Sent': e.msg_sent || '',
        'Msg Sent At': e.msg_sent_at ? new Date(e.msg_sent_at).toLocaleString() : '',
        'Assigned To': e.assigned_to_name || (e.assigned_to ? `User #${e.assigned_to}` : 'Unassigned'),
        'Added By': e.added_by_name || (e.added_by ? `User #${e.added_by}` : ''),
        'Added Date': e.added_date ? new Date(e.added_date).toLocaleString() : '',
        Comment: e.comment || '',
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const headers = rows.length > 0
        ? Object.keys(rows[0])
        : ['Lead Code', 'Enquiry ID', 'Name', 'Contact Person', 'Mobile Number', 'WhatsApp Number', 'Email', 'Address', 'Type', 'Status', 'Lead Source', 'Msg Sent', 'Msg Sent At', 'Assigned To', 'Added By', 'Added Date', 'Comment'];
      ws['!cols'] = headers.map((key) => {
        const maxLen = rows.reduce((max, r) => Math.max(max, String(r[key] ?? '').length), key.length);
        return { wch: Math.min(Math.max(maxLen + 3, 14), 60) };
      });

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Enquiries Backup');
      const today = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `enquiries_backup_${today}.xlsx`);
      showToast(`Exported ${rows.length} enquiries`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to export enquiries', 'error');
    } finally {
      setExportingEnquiries(false);
    }
  };

  return (
    <div className="p-6 w-full space-y-5 mb-20 md:mb-0 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-blue-600)] mb-0.5">
            MANAGEMENT / ENQUIRY LIST
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Enquiry Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Browse, filter, and follow up on incoming leads with quick call, email, and WhatsApp actions
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasEnquiryExportAccess && (
            <button
              type="button"
              onClick={handleExportEnquiries}
              disabled={exportingEnquiries}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              {exportingEnquiries ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {exportingEnquiries ? 'Exporting...' : 'Export Backup'}
            </button>
          )}
          <Link
            href="/add"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Enquiry
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards (matching System Users) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Enquiries</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{total}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Showing {enquiries.length} on page</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-900/30 text-violet-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Review</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">
              {enquiries.filter((e) => String(e.status || '').toLowerCase() === 'pending').length}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Awaiting follow-up</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Converted / Won</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {enquiries.filter((e) => ['converted', 'won'].includes(String(e.status || '').toLowerCase())).length}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Closed successfully</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned Leads</p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {enquiries.filter((e) => Boolean(e.assigned_to)).length}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Active counselor ownership</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center">
            <UserPlus className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, lead code, or mobile..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-[var(--color-blue-600)] outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="All Types"
              value={type}
              onChange={(e) => { setType(e.target.value); setPage(1); }}
              className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[var(--color-blue-600)] outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 w-36"
            />
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[var(--color-blue-600)] outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="">All Status</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Converted">Converted</option>
              <option value="Rejected">Rejected</option>
            </select>
            {currentUser?.role === 'admin' && (
              <select
                value={assignedTo}
                onChange={(e) => { setAssignedTo(e.target.value); setPage(1); }}
                className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[var(--color-blue-600)] outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
              >
                <option value="">All Assignees</option>
                <option value="unassigned">Unassigned</option>
                <option value="only_assigned">All Assigned</option>
                {Array.isArray(users) && users.map(user => (
                  <option key={user.user_id} value={user.user_id}>
                    {user.user_name || user.name || 'Unknown'}
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition',
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition',
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                )}
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
            </div>
            <button
              onClick={fetchEnquiries}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-[var(--color-blue-600)] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              title="Refresh"
            >
              <RefreshCcw className={cn("w-4 h-4", loading && "animate-spin")} />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'cards' ? (
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-7 h-7 animate-spin text-[var(--color-blue-600)]" />
            </div>
          ) : enquiries.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-400">
              No enquiries found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {enquiries.map((item) => {
                const st = item.status || 'Pending';
                const msgKey = item.msg_sent || 'No';
                return (
                  <div
                    key={item.enquiry_id}
                    className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <button
                          type="button"
                          onClick={() => setPreviewEnquiry(item)}
                          className="text-[11px] font-semibold text-[var(--color-blue-600)] cursor-pointer"
                        >
                          {formatLeadCode(item.enquiry_id, companySettings?.company_name)}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                              statusColors[st] || statusColors['Pending']
                            )}
                          >
                            {st}
                          </span>
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenActionId(openActionId === item.enquiry_id ? null : item.enquiry_id);
                              }}
                              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {openActionId === item.enquiry_id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 mt-1 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-1.5 z-20 text-xs"
                              >
                                <Link
                                  href={`/admin/crm/lead-management/view/${item.enquiry_id}`}
                                  onClick={() => setOpenActionId(null)}
                                  className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" /> View Details
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEnquiry(item);
                                    setShowStatusModal(true);
                                    setOpenActionId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                >
                                  <Check className="w-3.5 h-3.5 text-slate-500" /> Update Msg Sent
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEnquiry(item);
                                    setShowAssignModal(true);
                                    setOpenActionId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                >
                                  <UserPlus className="w-3.5 h-3.5 text-slate-500" /> Assign Lead
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEnquiry(item);
                                    setShowEditModal(true);
                                    setOpenActionId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-slate-500" /> Edit Details
                                </button>
                                {item.email && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedEnquiry(item);
                                        setShowEmailModal(true);
                                        setOpenActionId(null);
                                      }}
                                      className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                    >
                                      <Mail className="w-3.5 h-3.5 text-slate-500" /> Send Email
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedEnquiry(item);
                                        setShowEmailThreadModal(true);
                                        setOpenActionId(null);
                                      }}
                                      className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                    >
                                      <Mail className="w-3.5 h-3.5 text-slate-500" /> View Email Thread
                                    </button>
                                  </>
                                )}
                                {!item.whatsapp_number ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedEnquiry(item);
                                      setShowWaModal(true);
                                      setOpenActionId(null);
                                    }}
                                    className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                  >
                                    <Plus className="w-3.5 h-3.5 text-slate-500" /> Add WA Number
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionId(null);
                                      redirectToWhatsAppModule(item);
                                    }}
                                    className="w-full px-3 py-2 text-left flex items-center gap-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700"
                                  >
                                    <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp Message
                                  </button>
                                )}
                                {item.mobile_number && (
                                  <>
                                    {virtualCallingEnabled && (
                                      <button
                                        type="button"
                                        onClick={() => handleVonageCall(item.mobile_number, 'LEAD', item.enquiry_id)}
                                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-blue-600)] hover:bg-blue-50 dark:hover:bg-slate-700"
                                      >
                                        <PhoneCall className="w-3.5 h-3.5" /> Call Lead
                                      </button>
                                    )}
                                    {hasMobileBridgeAccess && (
                                      <MobileCallButton
                                        onClick={() => setOpenActionId(null)}
                                        number={item.mobile_number}
                                        sourceType="LEAD"
                                        sourceId={item.enquiry_id}
                                        className="w-full px-3 py-2 text-left text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-700"
                                      >
                                        Call via Mobile SIM
                                      </MobileCallButton>
                                    )}
                                    {hasWaRPAccess && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedEnquiry(item);
                                          setShowWaRPModal(true);
                                          setOpenActionId(null);
                                        }}
                                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700"
                                      >
                                        <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp RP
                                      </button>
                                    )}
                                  </>
                                )}
                                <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEnquiry(item);
                                    setShowDeleteModal(true);
                                    setOpenActionId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {item.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {item.type && (
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/20 text-[var(--color-blue-600)] text-[10px] font-semibold">
                            {item.type}
                          </span>
                        )}
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border',
                            msgSentColors[msgKey] || msgSentColors['No']
                          )}
                        >
                          {msgSentLabels[msgKey] || msgKey}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {item.mobile_number || '—'}
                          </span>
                          {item.assignee_name && (
                            <button
                              type="button"
                              onClick={() => item.assigned_to && setViewingUserId(item.assigned_to)}
                              className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300 text-[10px] font-semibold shrink-0 hover:bg-sky-100 cursor-pointer"
                            >
                              {item.assignee_name}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400 truncate">
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{item.email || 'Not provided'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {item.mobile_number && (
                          <>
                            {virtualCallingEnabled && (
                              <button
                                type="button"
                                onClick={() => handleVonageCall(item.mobile_number, 'LEAD', item.enquiry_id)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[var(--color-blue-600)] hover:bg-blue-50 dark:hover:bg-slate-800 transition"
                                title="Call (Virtual)"
                              >
                                <PhoneCall className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {hasMobileBridgeAccess && (
                              <MobileCallButton
                                number={item.mobile_number}
                                sourceType="LEAD"
                                sourceId={item.enquiry_id}
                                iconOnly
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEnquiry(item);
                                setShowWaModal(true);
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition"
                              title="WhatsApp"
                            >
                              <WhatsAppIcon className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {item.email && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEnquiry(item);
                              setShowEmailModal(true);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                            title="Email"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setPreviewEnquiry(item)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-blue-600)] cursor-pointer"
                      >
                        View Details
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Cards Pagination */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-5 py-3 flex items-center justify-between text-xs text-slate-500">
            <span>
              Total: <strong className="text-slate-800 dark:text-white">{total}</strong> enquiries (showing {enquiries.length} on page {page})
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
              <span className="font-semibold text-slate-700 dark:text-slate-200">Page {page}</span>
              <button
                type="button"
                disabled={page * 10 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Table */
        <Card className="overflow-hidden">
        <div className="overflow-auto h-[calc(100vh-280px)] min-h-[400px]">
          <table className="w-full text-left border-collapse relative text-sm">
            <thead className="bg-slate-50 dark:bg-[#1A1A1A] border-b border-slate-200 dark:border-[#27272A] sticky top-0 z-10">
              <tr>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200">Lead Code</th>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200">Enquiry Info</th>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200">Email</th>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200">Type</th>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200">Assigned</th>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200">Msg Sent</th>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200">Status</th>
                <th className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-200 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {loading && enquiries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    Loading enquiries...
                  </td>
                </tr>
              ) : enquiries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500">
                    No enquiries found.
                  </td>
                </tr>
              ) : (
                enquiries.map((enquiry, index) => (
                  <tr key={enquiry.enquiry_id} className="hover:bg-blue-50/30 dark:hover:bg-[#1C1C1C] transition-colors group">
                    <td className="px-4 py-3 text-blue-600 dark:text-blue-400 text-[13px] font-black tracking-wider font-mono">
                      <button
                        type="button"
                        onClick={() => setPreviewEnquiry(enquiry)}
                        className="hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        {formatLeadCode(enquiry.enquiry_id, enquiry.added_date, companySettings)}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{enquiry.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                        <span className="font-medium text-slate-600 dark:text-slate-300">{enquiry.mobile_number}</span>
                        {enquiry.contact_person && <span>| {enquiry.contact_person}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-slate-600 dark:text-slate-300">{enquiry.email || '--'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md text-xs font-medium capitalize">
                        {enquiry.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "text-xs font-bold px-2 py-1 rounded-md",
                        enquiry.assignee_name ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30" : "text-slate-400 dark:text-slate-500 italic"
                      )}>
                        {enquiry.assignee_name || 'Not Assigned'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-white dark:bg-slate-900",
                        msgSentColors[enquiry.msg_sent] || msgSentColors['No']
                      )}>
                        {msgSentLabels[enquiry.msg_sent] || 'Not Sent'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenStatusId(openStatusId === enquiry.enquiry_id ? null : enquiry.enquiry_id);
                          }}
                          className={cn(
                            "w-full px-4 py-1.5 rounded-xl text-xs font-bold border-2 transition-all hover:shadow-sm flex items-center justify-center gap-2 bg-white dark:bg-slate-900",
                            statusColors[enquiry.status] || 'border-slate-200 dark:border-slate-700'
                          )}
                        >
                          {enquiry.status}
                        </button>

                        {openStatusId === enquiry.enquiry_id && (
                          <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-100 rounded-xl shadow-xl z-[60] overflow-hidden animate-in zoom-in-95 duration-200">
                            {['Pending', 'In Progress', 'Converted', 'Rejected'].map((s) => (
                              <button
                                key={s}
                                onClick={() => {
                                  handleStatusChange(enquiry.enquiry_id, s);
                                  setOpenStatusId(null);
                                }}
                                className={cn(
                                  "w-full px-4 py-2.5 text-xs font-bold text-center transition-all hover:bg-slate-50 dark:bg-slate-800",
                                  enquiry.status === s ? "text-blue-600 bg-blue-50/50" : "text-slate-600 dark:text-slate-300"
                                )}
                              >
                                {s}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="relative inline-block text-left">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenActionId(openActionId === enquiry.enquiry_id ? null : enquiry.enquiry_id);
                          }}
                          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-blue-500"
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>

                        {openActionId === enquiry.enquiry_id && (
                          <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-100 z-[100] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                            <div className="py-1 text-left">
                              <button
                                type="button"
                                onClick={() => { setOpenActionId(null); setPreviewEnquiry(enquiry); }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:bg-slate-800 transition-colors"
                              >
                                <CheckCircle2 className="w-4 h-4" /> View Details
                              </button>
                              <button
                                onClick={() => { setOpenActionId(null); setSelectedEnquiry(enquiry); setShowStatusModal(true); }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:bg-slate-800 transition-colors"
                              >
                                <Check className="w-4 h-4" /> Update Msg Sent
                              </button>
                              {currentUser?.role === 'admin' && (
                                <button
                                  onClick={() => { setOpenActionId(null); setSelectedEnquiry(enquiry); setShowAssignModal(true); }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                >
                                  <UserPlus className="w-4 h-4" /> Assign Lead
                                </button>
                              )}
                              <button
                                onClick={() => { setOpenActionId(null); setSelectedEnquiry(enquiry); setShowEditModal(true); }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-900/30 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
                              >
                                <Pencil className="w-4 h-4" /> Edit Details
                              </button>
                              {enquiry.email && (
                                <>
                                  <button
                                    onClick={() => { setOpenActionId(null); setSelectedEnquiry(enquiry); setShowEmailModal(true); }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                  >
                                    <Mail className="w-4 h-4" /> Send Email
                                  </button>
                                  <button
                                    onClick={() => { setOpenActionId(null); setSelectedEnquiry(enquiry); setShowEmailThreadModal(true); }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                  >
                                    <Mail className="w-4 h-4" /> View Email Thread
                                  </button>
                                </>
                              )}
                              {!enquiry.whatsapp_number ? (
                                <button
                                  onClick={() => { setOpenActionId(null); handleAddWhatsappNumber(enquiry); }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                                >
                                  <Plus className="w-4 h-4" /> Add WA Number
                                </button>
                              ) : (
                                <button
                                  onClick={() => { setOpenActionId(null); redirectToWhatsAppModule(enquiry); }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                                >
                                  <WhatsAppIcon className="w-4 h-4" /> WhatsApp Message
                                </button>
                              )}
                              {currentUser?.calling_enabled && enquiry.mobile_number && (
                                <CallButton
                                  onClick={() => setOpenActionId(null)}
                                  number={enquiry.mobile_number}
                                  sourceType="LEAD"
                                  sourceId={enquiry.enquiry_id}
                                  className="w-full px-4 py-2.5 text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                                >
                                  Call Lead (Virtual)
                                </CallButton>
                              )}
                              {hasMobileBridgeAccess && enquiry.mobile_number && (
                                <MobileCallButton
                                  onClick={() => setOpenActionId(null)}
                                  number={enquiry.mobile_number}
                                  sourceType="LEAD"
                                  sourceId={enquiry.enquiry_id}
                                  className="w-full px-4 py-2.5 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30"
                                >
                                  Call via Mobile SIM
                                </MobileCallButton>
                              )}
                              {/* WhatsApp RP button — dynamic permission check */}
                              {hasWaRPAccess && enquiry.mobile_number && (
                                <button
                                  onClick={() => { setOpenActionId(null); setSelectedEnquiry(enquiry); setShowWaRPModal(true); }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/30 hover:text-teal-700 dark:hover:text-teal-300 transition-colors font-medium"
                                >
                                  <WhatsAppIcon className="w-4 h-4" /> WhatsApp Message RP
                                </button>
                              )}
                              <div className="border-t border-slate-50 dark:border-slate-800 my-1"></div>
                              {currentUser?.role === 'admin' && (
                                <button
                                  onClick={() => { setOpenActionId(null); setSelectedEnquiry(enquiry); setShowDeleteModal(true); }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" /> Delete
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50 dark:bg-[#1A1A1A]">
          <p className="text-sm text-slate-500">
            Total: <span className="font-bold text-slate-800 dark:text-slate-100">{total}</span> enquiries
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-white dark:bg-slate-900 disabled:opacity-40 transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium px-2">Page {page}</span>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={page * 10 >= total}
              className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-white dark:bg-slate-900 disabled:opacity-40 transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </Card>
      )}

      {/* Side Detail Drawer */}
      <LeadPreviewDrawer
        enquiry={previewEnquiry}
        companySettings={companySettings}
        onClose={() => setPreviewEnquiry(null)}
        onCall={(item) => handleVonageCall(item.mobile_number, 'LEAD', item.enquiry_id)}
        onWhatsApp={(item) => {
          setSelectedEnquiry(item);
          setShowWaModal(true);
        }}
        onEmail={(item) => {
          setSelectedEnquiry(item);
          setShowEmailModal(true);
        }}
        onAssign={(item) => {
          setSelectedEnquiry(item);
          setShowAssignModal(true);
          setPreviewEnquiry(null);
        }}
        onUserClick={(uid) => {
          setPreviewEnquiry(null);
          setViewingUserId(uid);
        }}
      />

      <UserDetailsDrawer
        isOpen={!!viewingUserId}
        userId={viewingUserId}
        onClose={() => setViewingUserId(null)}
      />

      {/* Edit Modal */}
      {showEditModal && selectedEnquiry && (
        <EditModal
          enquiry={selectedEnquiry}
          onClose={() => { setShowEditModal(false); setSelectedEnquiry(null); }}
          onSaved={fetchEnquiries}
        />
      )}

      {/* Email Modal */}
      {showEmailModal && selectedEnquiry && (
        <EmailModal
          enquiry={selectedEnquiry}
          onClose={() => { setShowEmailModal(false); setSelectedEnquiry(null); fetchEnquiries(); }}
        />
      )}

      {/* Status Update Modal */}
      {showStatusModal && selectedEnquiry && (
        <StatusModal
          enquiry={selectedEnquiry}
          onClose={() => { setShowStatusModal(false); setSelectedEnquiry(null); }}
          onUpdated={fetchEnquiries}
        />
      )}

      {/* Assign Modal */}
      {showAssignModal && selectedEnquiry && (
        <AssignModal
          enquiry={selectedEnquiry}
          onClose={() => { setShowAssignModal(false); setSelectedEnquiry(null); }}
          onAssigned={fetchEnquiries}
        />
      )}

      {/* WhatsApp Modal */}
      {showWaModal && selectedEnquiry && (
        <WhatsAppModal
          enquiry={selectedEnquiry}
          onClose={() => { setShowWaModal(false); setSelectedEnquiry(null); }}
          onSaved={fetchEnquiries}
        />
      )}

      {/* Email Thread Modal */}
      {showEmailThreadModal && selectedEnquiry && (
        <EmailThreadModal
          enquiryId={selectedEnquiry.enquiry_id}
          enquiryName={selectedEnquiry.name}
          enquiryEmail={selectedEnquiry.email}
          onClose={() => { setShowEmailThreadModal(false); setSelectedEnquiry(null); }}
        />
      )}

      {/* WhatsApp RP Modal */}
      {showWaRPModal && selectedEnquiry && (
        <WhatsAppRPModal
          enquiry={selectedEnquiry}
          currentUser={currentUser}
          onClose={() => { setShowWaRPModal(false); setSelectedEnquiry(null); }}
          onSent={fetchEnquiries}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedEnquiry && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-2">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">Delete Enquiry?</h3>
              <p className="text-sm text-slate-500">
                Are you sure you want to delete <span className="font-bold text-slate-700 dark:text-slate-200">{selectedEnquiry.name}</span>? This action cannot be undone.
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 border-t border-slate-100 flex gap-3">
              <button
                onClick={() => { setShowDeleteModal(false); setSelectedEnquiry(null); }}
                className="flex-1 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-50 dark:bg-slate-800 transition-all text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 bg-rose-600 text-white font-bold rounded-xl shadow-lg shadow-rose-500/20 hover:bg-rose-700 transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-70"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
