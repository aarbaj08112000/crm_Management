'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Settings2,
  Save,
  Loader2,
  Search,
  ShieldAlert,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export default function ModuleAccessPage() {
  const { user, showToast } = useApp();
  const isSuperAdmin = String(user?.role || '').toLowerCase().replace(/\s+/g, '_') === 'super_admin';

  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!user) return;
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    fetch('/api/module-access')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          throw new Error(d.error || 'Failed to load modules');
        }
        return d;
      })
      .then((d) => {
        if (Array.isArray(d.menus)) {
          setMenus(
            d.menus.map((m) => ({
              ...m,
              show_in_role_access: m.show_in_role_access === 1 || m.show_in_role_access === true,
            }))
          );
        }
      })
      .catch((err) => showToast(err.message || 'Failed to load modules', 'error'))
      .finally(() => setLoading(false));
  }, [user, isSuperAdmin, showToast]);

  const groupedMenus = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = menus.filter(
      (m) =>
        !q ||
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.group_name || '').toLowerCase().includes(q) ||
        String(m.path || '').toLowerCase().includes(q)
    );
    const groups = {};
    filtered.forEach((m) => {
      const g = m.group_name || 'OTHER';
      if (!groups[g]) groups[g] = [];
      groups[g].push(m);
    });
    return groups;
  }, [menus, search]);

  const toggleModule = (id) => {
    setMenus((prev) =>
      prev.map((m) => (m.id === id ? { ...m, show_in_role_access: !m.show_in_role_access } : m))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/module-access', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modules: menus.map((m) => ({ id: m.id, show_in_role_access: m.show_in_role_access })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save');
      showToast('Customer module visibility saved!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!loading && user && !isSuperAdmin) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Super Admin Only</h2>
          <p className="text-xs text-slate-500 mt-1">
            Only a Super Admin can configure which CRM modules are visible in Role Access.
          </p>
        </div>
      </div>
    );
  }

  const enabledCount = menus.filter((m) => m.show_in_role_access).length;

  return (
    <div className="p-6 w-full space-y-5 mb-20 md:mb-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-violet-600 mb-0.5">
            SYSTEM / MODULE ACCESS
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            Customer Module Access
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Control which modules are visible to Admin &amp; Role Access for this customer CRM
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Module Access'}
        </button>
      </div>

      {/* Summary & Search */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search module name, group, or path..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-violet-500"
          />
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {enabledCount} Shown in Role Access
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            <EyeOff className="w-3.5 h-3.5" />
            {menus.length - enabledCount} Hidden
          </span>
        </div>
      </div>

      {/* Modules Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-violet-600" />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {Object.entries(groupedMenus).map(([group, items]) => (
              <div key={group}>
                <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                  <Settings2 className="w-3.5 h-3.5 text-violet-600" />
                  {group}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((m) => (
                    <div
                      key={m.id}
                      className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{m.name}</p>
                        <p className="text-[11px] text-slate-400 font-mono">{m.path}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={cn(
                            'text-[11px] font-semibold px-2.5 py-0.5 rounded-full',
                            m.show_in_role_access
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          )}
                        >
                          {m.show_in_role_access ? 'Visible in Role Access' : 'Hidden from Role Access'}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={!!m.show_in_role_access}
                          onClick={() => toggleModule(m.id)}
                          className={cn(
                            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200',
                            m.show_in_role_access ? 'bg-violet-600' : 'bg-slate-300 dark:bg-slate-700'
                          )}
                        >
                          <span
                            className={cn(
                              'pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200',
                              m.show_in_role_access ? 'translate-x-6' : 'translate-x-1'
                            )}
                          />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

