'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Plus,
  MoreVertical,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  KeyRound,
  UserPen,
  RefreshCw,
  Mail,
  Phone,
  LayoutGrid,
  List,
  ArrowRight,
  Shield,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import UserFormDrawer from '@/components/UserFormDrawer';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import UserDetailsDrawer from '@/components/UserDetailsDrawer';

function isUserActive(status) {
  return status === 1 || status === true || String(status || '').toLowerCase() === 'active';
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'U';
}

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('cards');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);

  const [isDetailsDrawerOpen, setIsDetailsDrawerOpen] = useState(false);
  const [viewingUserId, setViewingUserId] = useState(null);

  const { showLoader, showToast, user: currentUser, permissions } = useApp();
  const normalizedRole = String(currentUser?.role || '').toLowerCase().replace(/\s+/g, '_');
  const isAdmin = normalizedRole === 'admin' || normalizedRole === 'super_admin';
  const userPerm = permissions?.find((p) => p.menu_path === '/users' || p.menu_name === 'Users');
  const canAddUsers = isAdmin || (permissions?.length > 0 ? Boolean(userPerm?.can_add) : false);
  const canUpdateUsers = isAdmin || (permissions?.length > 0 ? Boolean(userPerm?.can_update) : false);

  useEffect(() => {
    const handleClickOutside = () => setActiveDropdown(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    showLoader(true);
    try {
      const response = await fetch('/api/users');
      const data = await response.json();
      if (response.ok) {
        setUsers(data.users || []);
      }
    } catch (err) {
      console.error(err);
      showToast('Error loading users', 'error');
    } finally {
      setLoading(false);
      showLoader(false);
    }
  };

  const handleSyncUser = async (userId) => {
    showLoader(true);
    try {
      const res = await fetch(`/api/users/${userId}/sync`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        showToast('User synced successfully', 'success');
        fetchUsers();
      } else {
        showToast(data.error || 'Failed to sync user', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error syncing user', 'error');
    } finally {
      showLoader(false);
    }
  };

  const rolesList = useMemo(() => {
    const set = new Set();
    users.forEach((u) => {
      if (u.role) set.add(u.role);
    });
    return Array.from(set);
  }, [users]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => isUserActive(u.status)).length;
    const inactive = total - active;
    const privileged = users.filter((u) =>
      ['admin', 'manager', 'hr admin'].includes(String(u.role || '').toLowerCase())
    ).length;
    const activePct = total > 0 ? ((active / total) * 100).toFixed(1) : '0.0';
    return { total, active, inactive, privileged, activePct };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const active = isUserActive(u.status);
      if (statusFilter === 'ACTIVE' && !active) return false;
      if (statusFilter === 'INACTIVE' && active) return false;
      if (roleFilter !== 'ALL' && (u.role || '') !== roleFilter) return false;
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.mobile || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter, roleFilter]);

  const openManage = (user) => {
    setViewingUserId(user.user_id);
    setIsDetailsDrawerOpen(true);
  };

  return (
    <div className="p-6 w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">System Users</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage team accounts, role assignments, and CRM access status
          </p>
        </div>

        {canAddUsers && (
          <button
            onClick={() => {
              setEditingUser(null);
              setIsDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add User
          </button>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Accounts</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats.total}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Across {rolesList.length} CRM roles</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase">Active Users</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{stats.active}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{stats.activePct}% active access</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase">Inactive Accounts</div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{stats.inactive}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Access disabled</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
            <UserX className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase">Privileged Roles</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats.privileged}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Admin & Manager</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-900/30 text-sky-600 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, role, or phone..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--color-blue-600)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>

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
          </div>
        </div>

        {/* Role Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRoleFilter('ALL')}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold transition',
                roleFilter === 'ALL'
                  ? 'bg-[var(--color-blue-600)] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              )}
            >
              All Roles
            </button>
            {rolesList.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-semibold capitalize transition',
                  roleFilter === r
                    ? 'bg-[var(--color-blue-600)] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <span className="text-xs font-medium text-slate-500">
            Showing {filteredUsers.length} Users
          </span>
        </div>
      </div>

      {/* Cards View */}
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUsers.map((u) => {
            const isActive = isUserActive(u.status);
            return (
              <div
                key={u.user_id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition relative flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="relative">
                      <div className="w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)] font-bold text-sm flex items-center justify-center shrink-0">
                        {getInitials(u.name)}
                      </div>
                      <span
                        className={cn(
                          'absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900',
                          isActive ? 'bg-emerald-500' : 'bg-slate-400'
                        )}
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                        )}
                      >
                        {isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>

                      {canUpdateUsers && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDropdown(activeDropdown === u.user_id ? null : u.user_id);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {activeDropdown === u.user_id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 mt-1 w-44 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-1 z-20 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUser(u);
                                  setIsPasswordModalOpen(false);
                                  setIsDrawerOpen(true);
                                  setActiveDropdown(null);
                                }}
                                className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                              >
                                <UserPen className="w-3.5 h-3.5" /> Edit User
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUser(u);
                                  setIsDrawerOpen(false);
                                  setIsPasswordModalOpen(true);
                                  setActiveDropdown(null);
                                }}
                                className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                              >
                                <KeyRound className="w-3.5 h-3.5" /> Change Password
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleSyncUser(u.user_id);
                                  setActiveDropdown(null);
                                }}
                                className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                              >
                                <RefreshCw className="w-3.5 h-3.5" /> Sync Telephony
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                        {u.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5 capitalize">
                        {u.role || 'CRM User'}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      EMP-{String(u.user_id).padStart(3, '0')}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{u.email || '—'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{u.mobile || '—'}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-900/20 text-[var(--color-blue-600)] text-[11px] font-bold uppercase">
                    <Shield className="w-3 h-3" />
                    {u.role || 'User'}
                  </span>

                  <button
                    type="button"
                    onClick={() => openManage(u)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-blue-600)] hover:underline cursor-pointer"
                  >
                    Manage
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  {canUpdateUsers && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const isActive = isUserActive(u.status);
                  return (
                    <tr key={u.user_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                        {u.name}
                      </td>
                      <td className="px-4 py-3 capitalize">{u.role}</td>
                      <td className="px-4 py-3 text-slate-500">{u.email}</td>
                      <td className="px-4 py-3 text-slate-500">{u.mobile || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                            isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          )}
                        >
                          {isActive ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      {canUpdateUsers && (
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUser(u);
                                setIsPasswordModalOpen(false);
                                setIsDrawerOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[var(--color-blue-600)] hover:bg-blue-50 dark:hover:bg-slate-800 transition"
                              title="Edit User"
                            >
                              <UserPen className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUser(u);
                                setIsDrawerOpen(false);
                                setIsPasswordModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 transition"
                              title="Change Password"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSyncUser(u.user_id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition"
                              title="Sync Telephony"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && filteredUsers.length === 0 && (
        <div className="text-center py-12 text-sm text-slate-400">
          No users match your filters.
        </div>
      )}

      {/* Drawers & Modals */}
      <UserFormDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setEditingUser(null);
        }}
        user={editingUser}
        onSaved={fetchUsers}
        onSuccess={fetchUsers}
      />

      {isPasswordModalOpen && editingUser && (
        <ChangePasswordModal
          onClose={() => {
            setIsPasswordModalOpen(false);
            setEditingUser(null);
          }}
          user={editingUser}
        />
      )}

      <UserDetailsDrawer
        isOpen={isDetailsDrawerOpen}
        onClose={() => {
          setIsDetailsDrawerOpen(false);
          setViewingUserId(null);
        }}
        userId={viewingUserId}
      />
    </div>
  );
}
