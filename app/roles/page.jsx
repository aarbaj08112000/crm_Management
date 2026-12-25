'use client';
 
import { Fragment, useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Save,
  Loader2,
  Search,
  X,
  ShieldCheck,
  CheckSquare,
  Square,
  LayoutDashboard,
  UserPlus,
  ListOrdered,
  Settings,
  ClipboardList,
  BarChart3,
  Users,
  Settings2,
  MessageSquare,
  Mail,
  Bot,
  FileText,
  Clock,
  Mic,
  CalendarDays,
  Shield,
  Phone,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import WhatsAppIcon from '@/components/WhatsAppIcon';

const ICON_MAP = {
  LayoutDashboard,
  UserPlus,
  ListOrdered,
  Settings,
  ClipboardList,
  BarChart3,
  Users,
  Settings2,
  MessageSquare,
  Mail,
  Bot,
  FileText,
  Clock,
  Mic,
  CalendarDays,
  Shield,
  Phone,
};

function getModuleIcon(iconName, path = '') {
  const p = path.toLowerCase();
  if (p.includes('whatsapp')) return <WhatsAppIcon className="w-4 h-4" />;
  if (iconName && ICON_MAP[iconName]) {
    const Icon = ICON_MAP[iconName];
    return <Icon className="w-4 h-4" />;
  }
  if (p === '/') return <LayoutDashboard className="w-4 h-4" />;
  if (p.includes('calendar')) return <CalendarDays className="w-4 h-4" />;
  if (p.includes('report')) return <BarChart3 className="w-4 h-4" />;
  if (p.includes('email')) return <Mail className="w-4 h-4" />;
  if (p.includes('call')) return <Phone className="w-4 h-4" />;
  if (p.includes('user')) return <Users className="w-4 h-4" />;
  if (p.includes('role')) return <Shield className="w-4 h-4" />;
  if (p.includes('setting')) return <Settings className="w-4 h-4" />;
  if (p.includes('add')) return <UserPlus className="w-4 h-4" />;
  if (p.includes('list') || p.includes('lead')) return <ListOrdered className="w-4 h-4" />;
  if (p.includes('contact')) return <ClipboardList className="w-4 h-4" />;
  if (p.includes('scrape')) return <Bot className="w-4 h-4" />;
  return <FileText className="w-4 h-4" />;
}

const ToggleSwitch = ({ checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={!!checked}
    onClick={onChange}
    className={cn(
      'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-blue-600)]',
      checked ? 'bg-[var(--color-blue-600)]' : 'bg-slate-200 dark:bg-slate-700'
    )}
  >
    <span
      className={cn(
        'pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition duration-200',
        checked ? 'translate-x-4.5' : 'translate-x-1'
      )}
    />
  </button>
);

export default function RolesPage() {
  const [roles, setRoles] = useState([]);
  const [menus, setMenus] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useApp();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // New Role Modal
  const [showAddRole, setShowAddRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedRole && menus.length > 0) {
      fetchPermissions(selectedRole.id);
    }
  }, [selectedRole, menus]);

  const fetchInitialData = async () => {
    try {
      const [rolesRes, menusRes] = await Promise.all([
        fetch('/api/roles'),
        fetch('/api/menus'),
      ]);
      const rolesData = await rolesRes.json();
      const menusData = await menusRes.json();

      if (rolesData.roles) setRoles(rolesData.roles);
      if (menusData.menus) setMenus(menusData.menus);

      if (rolesData.roles && rolesData.roles.length > 0) {
        setSelectedRole(rolesData.roles[0]);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPermissions = async (roleId) => {
    try {
      const res = await fetch(`/api/permissions?role_id=${roleId}`);
      const data = await res.json();
      if (data.permissions) {
        const permMap = {};
        data.permissions.forEach((p) => {
          permMap[p.menu_id] = p;
        });

        const fullPermissions = menus.map((menu) => {
          if (permMap[menu.id]) {
            return {
              ...permMap[menu.id],
              menu_path: menu.path,
              menu_group: menu.group_name,
              menu_name: menu.name,
              menu_icon: menu.icon,
            };
          }
          return {
            menu_id: menu.id,
            menu_name: menu.name,
            menu_path: menu.path,
            menu_group: menu.group_name,
            menu_icon: menu.icon,
            can_view: false,
            can_add: false,
            can_update: false,
            can_delete: false,
          };
        });
        setPermissions(fullPermissions);
      }
    } catch (err) {
      console.error('Error fetching permissions:', err);
    }
  };

  const handleToggle = (menuId, field) => {
    setPermissions((prev) =>
      prev.map((p) => (p.menu_id === menuId ? { ...p, [field]: !p[field] } : p))
    );
  };

  const handleToggleRowAll = (menuId) => {
    setPermissions((prev) =>
      prev.map((p) => {
        if (p.menu_id !== menuId) return p;
        const allOn = p.can_view && p.can_add && p.can_update && p.can_delete;
        const next = !allOn;
        return {
          ...p,
          can_view: next,
          can_add: next,
          can_update: next,
          can_delete: next,
        };
      })
    );
  };

  const handleBulkToggle = (enable) => {
    setPermissions((prev) =>
      prev.map((p) => ({
        ...p,
        can_view: enable,
        can_add: enable,
        can_update: enable,
        can_delete: enable,
      }))
    );
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    setSaving(true);
    try {
      const res = await fetch('/api/permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId: selectedRole.id,
          permissions,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast('Permissions saved successfully', 'success');
      } else {
        showToast(data.error || 'Failed to save permissions', 'error');
      }
    } catch (err) {
      console.error('Error saving permissions:', err);
      showToast('Error saving permissions', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRole = async (e) => {
    e.preventDefault();
    if (!newRoleName) return;

    try {
      const res = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newRoleName, description: newRoleDesc }),
      });
      const data = await res.json();
      if (data.id) {
        setShowAddRole(false);
        setNewRoleName('');
        setNewRoleDesc('');
        fetchInitialData();
        showToast('Role created successfully', 'success');
      } else {
        showToast(data.error || 'Failed to create role', 'error');
      }
    } catch (err) {
      showToast('Error creating role', 'error');
    }
  };

  const categories = useMemo(() => {
    const groups = [];
    permissions.forEach((p) => {
      const g = (p.menu_group || 'OTHER').toUpperCase();
      if (!groups.includes(g)) groups.push(g);
    });
    return groups;
  }, [permissions]);

  const groupedPermissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = permissions.filter((p) => {
      const g = (p.menu_group || 'OTHER').toUpperCase();
      if (selectedCategory !== 'ALL' && g !== selectedCategory) return false;
      if (!q) return true;
      return (
        (p.menu_name || '').toLowerCase().includes(q) ||
        (p.menu_path || '').toLowerCase().includes(q) ||
        g.toLowerCase().includes(q)
      );
    });

    const map = {};
    filtered.forEach((p) => {
      const g = (p.menu_group || 'OTHER').toUpperCase();
      if (!map[g]) map[g] = [];
      map[g].push(p);
    });
    return map;
  }, [permissions, searchQuery, selectedCategory]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-[var(--color-blue-600)]" />
      </div>
    );
  }

  return (
    <div className="p-6 w-full space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[var(--color-blue-600)]" />
          Role Access Management
        </h1>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddRole(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 transition"
            title="Create New Role"
          >
            <Plus className="w-4 h-4" />
            New Role
          </button>

          <button
            onClick={handleSavePermissions}
            disabled={saving || !selectedRole}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white text-xs font-semibold shadow-sm disabled:opacity-50 transition"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Permissions
          </button>
        </div>
      </div>

      {/* Filter & Role Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="w-full sm:w-64">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                Select Role
              </label>
              <select
                value={selectedRole?.id || ''}
                onChange={(e) => {
                  const role = roles.find((r) => String(r.id) === e.target.value);
                  if (role) setSelectedRole(role);
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--color-blue-600)]"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 max-w-md">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                Search Module
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by module or category..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--color-blue-600)]"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkToggle(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-[var(--color-blue-600)] hover:bg-blue-100 transition"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Enable All
            </button>
            <button
              type="button"
              onClick={() => handleBulkToggle(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
            >
              <Square className="w-3.5 h-3.5" />
              Clear All
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-semibold transition',
              selectedCategory === 'ALL'
                ? 'bg-[var(--color-blue-600)] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            )}
          >
            All Menus
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold transition',
                selectedCategory === cat
                  ? 'bg-[var(--color-blue-600)] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Permissions Matrix Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3">Module</th>
                <th className="px-4 py-3 text-center">All</th>
                <th className="px-4 py-3 text-center">View</th>
                <th className="px-4 py-3 text-center">Add</th>
                <th className="px-4 py-3 text-center">Update</th>
                <th className="px-4 py-3 text-center">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {Object.entries(groupedPermissions).map(([group, items]) => (
                <Fragment key={`group-${group}`}>
                  <tr className="bg-slate-50 dark:bg-slate-800/40">
                    <td
                      colSpan={6}
                      className="px-5 py-2 text-[11px] font-bold text-[var(--color-blue-600)] uppercase tracking-wider"
                    >
                      {group}
                    </td>
                  </tr>
                  {items.map((p) => {
                    const allOn = p.can_view && p.can_add && p.can_update && p.can_delete;
                    return (
                      <tr
                        key={p.menu_id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                              {getModuleIcon(p.menu_icon, p.menu_path)}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-slate-800 dark:text-white">
                                {p.menu_name}
                              </div>
                              {p.menu_path && (
                                <div className="text-[11px] text-slate-400">{p.menu_path}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <ToggleSwitch
                            checked={allOn}
                            onChange={() => handleToggleRowAll(p.menu_id)}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <ToggleSwitch
                            checked={p.can_view}
                            onChange={() => handleToggle(p.menu_id, 'can_view')}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <ToggleSwitch
                            checked={p.can_add}
                            onChange={() => handleToggle(p.menu_id, 'can_add')}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <ToggleSwitch
                            checked={p.can_update}
                            onChange={() => handleToggle(p.menu_id, 'can_update')}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <ToggleSwitch
                            checked={p.can_delete}
                            onChange={() => handleToggle(p.menu_id, 'can_delete')}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
              {Object.keys(groupedPermissions).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                    No modules match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Role Modal */}
      {showAddRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create New Role</h2>
              <button
                onClick={() => setShowAddRole(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddRole} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Role Name
                </label>
                <input
                  type="text"
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. Sales Manager"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Optional description..."
                  rows={3}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddRole(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--color-blue-600)] hover:opacity-90 text-white"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
