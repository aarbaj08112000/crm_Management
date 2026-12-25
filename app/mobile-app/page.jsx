'use client';

import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Smartphone,
  Download,
  Copy,
  Check,
  QrCode,
  ShieldCheck,
  PhoneCall,
  Bell,
  MessageSquare,
  Upload,
  Save,
  Loader2,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function MobileAppPage() {
  const { user, permissions, companySettings, showToast } = useApp();
  const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
  const mobilePerm = permissions?.find((p) => p.menu_path === '/mobile-app' || p.menu_name === 'Mobile App');
  const canManageApp = mobilePerm
    ? Boolean(mobilePerm.can_add || mobilePerm.can_update)
    : isAdmin;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const [appUrl, setAppUrl] = useState('');
  const [appVersion, setAppVersion] = useState('v1.0.0');
  const [appNotes, setAppNotes] = useState('');

  const resolvedDownloadUrl = (() => {
    const raw = (appUrl || '').trim();
    if (!raw) {
      if (typeof window !== 'undefined') return `${window.location.origin}/downloads/crm-mobile.apk`;
      return '/downloads/crm-mobile.apk';
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${raw.startsWith('/') ? '' : '/'}${raw}`;
    }
    return raw;
  })();

  useEffect(() => {
    fetch('/api/mobile-app')
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) {
          setAppUrl(d.mobile_app_url || '');
          setAppVersion(d.mobile_app_version || 'v1.0.0');
          setAppNotes(d.mobile_app_notes || '');
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!resolvedDownloadUrl) return;
    let cancelled = false;
    QRCode.toDataURL(resolvedDownloadUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((baseQrUrl) => {
        if (cancelled) return;
        const canvas = document.createElement('canvas');
        const size = 320;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const qrImg = new Image();
        qrImg.onload = () => {
          if (cancelled) return;
          ctx.drawImage(qrImg, 0, 0, size, size);
          const logoImg = new Image();
          logoImg.onload = () => {
            if (cancelled) return;
            const logoSize = Math.round(size * 0.22);
            const pad = 6;
            const boxSize = logoSize + pad * 2;
            const boxX = (size - boxSize) / 2;
            const boxY = (size - boxSize) / 2;
            const r = 10;

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(boxX + r, boxY);
            ctx.arcTo(boxX + boxSize, boxY, boxX + boxSize, boxY + boxSize, r);
            ctx.arcTo(boxX + boxSize, boxY + boxSize, boxX, boxY + boxSize, r);
            ctx.arcTo(boxX, boxY + boxSize, boxX, boxY, r);
            ctx.arcTo(boxX, boxY, boxX + boxSize, boxY, r);
            ctx.closePath();
            ctx.fill();

            const lx = (size - logoSize) / 2;
            const ly = (size - logoSize) / 2;
            const lr = 7;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(lx + lr, ly);
            ctx.arcTo(lx + logoSize, ly, lx + logoSize, ly + logoSize, lr);
            ctx.arcTo(lx + logoSize, ly + logoSize, lx, ly + logoSize, lr);
            ctx.arcTo(lx, ly + logoSize, lx, ly, lr);
            ctx.arcTo(lx, ly, lx + logoSize, ly, lr);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
            ctx.restore();

            setQrDataUrl(canvas.toDataURL('image/png'));
          };
          logoImg.onerror = () => {
            if (!cancelled) setQrDataUrl(baseQrUrl);
          };
          logoImg.src = '/mobile-app-logo.png';
        };
        qrImg.src = baseQrUrl;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [resolvedDownloadUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resolvedDownloadUrl);
      setCopied(true);
      showToast('Download link copied!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Failed to copy link', 'error');
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/mobile-app', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile_app_url: appUrl,
          mobile_app_version: appVersion,
          mobile_app_notes: appNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save');
      showToast('Mobile app configuration saved!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApkUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('apk', file);
      const res = await fetch('/api/mobile-app', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      setAppUrl(json.mobile_app_url);
      showToast(`Uploaded ${json.fileName} successfully!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const companyName = companySettings?.company_name || 'Code Crafter CRM';

  return (
    <div className="p-6 w-full space-y-6 mb-20 md:mb-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-violet-600 mb-0.5">
            SYSTEM / MOBILE APPLICATION
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            Mobile App
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Scan the QR code with your Android phone to download and install the CRM mobile application
          </p>
        </div>

        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Android APK · {appVersion}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: QR Code Download Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 text-[11px] font-bold uppercase tracking-wider mb-4">
            <QrCode className="w-3.5 h-3.5" />
            Scan to Download
          </div>

          <div className="relative p-4 bg-white rounded-2xl border-2 border-slate-200 shadow-sm mb-5">
            {loading || !qrDataUrl ? (
              <div className="w-56 h-56 flex items-center justify-center bg-slate-50 rounded-xl">
                <Loader2 className="w-8 h-8 animate-spin text-violet-600" />
              </div>
            ) : (
              <img src={qrDataUrl} alt="Mobile App Download QR" className="w-56 h-56 object-contain" />
            )}
          </div>

          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Install on Android Device
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs leading-relaxed">
            {appNotes || 'Point your phone camera or any QR scanner at this code to download the APK directly.'}
          </p>

          <div className="w-full flex flex-col sm:flex-row items-center gap-2.5 mt-5">
            <a
              href={resolvedDownloadUrl}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm transition"
            >
              <Download className="w-4 h-4" />
              Download APK
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>

          <div className="w-full mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-left">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Direct Download URL</p>
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate">
              <span className="truncate">{resolvedDownloadUrl}</span>
              <a href={resolvedDownloadUrl} target="_blank" rel="noopener noreferrer" className="text-violet-600 shrink-0">
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Right: Installation Guide + Features + Admin Config */}
        <div className="lg:col-span-7 space-y-6">
          {/* App Highlights */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-violet-600" />
              Mobile App Capabilities
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                {
                  icon: PhoneCall,
                  title: 'Call Logging & Sync',
                  desc: 'Track outbound/inbound calls and sync logs straight to CRM leads.',
                  bg: 'bg-blue-50 text-blue-600',
                },
                {
                  icon: MessageSquare,
                  title: 'Quick Lead Follow-ups',
                  desc: 'View assigned enquiries, update statuses, and add follow-up notes.',
                  bg: 'bg-emerald-50 text-emerald-600',
                },
                {
                  icon: Bell,
                  title: 'Real-time Alerts',
                  desc: 'Receive instant notifications for new enquiries and scheduled tasks.',
                  bg: 'bg-amber-50 text-amber-600',
                },
                {
                  icon: ShieldCheck,
                  title: 'Role-Based Security',
                  desc: 'Sign in with your existing CRM credentials and role permissions.',
                  bg: 'bg-violet-50 text-violet-600',
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-start gap-3"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${feat.bg}`}>
                    <feat.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">{feat.title}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{feat.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Installation Steps */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              How to Install on Android
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { step: '01', text: 'Scan the QR code on the left or tap Download APK.' },
                { step: '02', text: 'Open the downloaded .apk file from your browser notifications.' },
                { step: '03', text: 'If prompted, allow "Install from this source" in Android settings.' },
                { step: '04', text: 'Launch the app and sign in with your CRM email & password.' },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="px-2 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-bold shrink-0">
                    {item.step}
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* App Distribution Settings (shown only when user has Add/Update permission) */}
          {canManageApp && (
            <form
              onSubmit={handleSaveConfig}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    App Distribution Settings (Admin)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Upload an APK file or set a custom download URL for the QR code
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploading ? 'Uploading...' : 'Upload APK'}
                  <input type="file" accept=".apk" onChange={handleApkUpload} disabled={uploading} className="hidden" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Download URL / Path
                  </label>
                  <input
                    type="text"
                    value={appUrl}
                    onChange={(e) => setAppUrl(e.target.value)}
                    placeholder="/downloads/crm-mobile.apk or https://..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    App Version
                  </label>
                  <input
                    type="text"
                    value={appVersion}
                    onChange={(e) => setAppVersion(e.target.value)}
                    placeholder="v1.0.0"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Release Notes
                </label>
                <input
                  type="text"
                  value={appNotes}
                  onChange={(e) => setAppNotes(e.target.value)}
                  placeholder="Short description shown below the QR code..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-violet-500"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {saving ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

