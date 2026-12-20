'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { X, Smartphone, QrCode, RefreshCw, CheckCircle2, Unlink } from 'lucide-react';
import { useCalling } from '@/context/CallingContext';
import { useApp } from '@/context/AppContext';

export default function MobileBridgeModal() {
  const { user, showToast } = useApp();
  const {
    mobileModalOpen,
    setMobileModalOpen,
    mobileBridgeUrl,
    mobileWsStatus,
    mobileDevices,
    selectedMobileSim,
    setSelectedMobileSim,
  } = useCalling();

  const canvasRef = useRef(null);
  const [pairToken, setPairToken] = useState('');
  const [loadingQr, setLoadingQr] = useState(false);
  const [qrError, setQrError] = useState('');
  const [unbinding, setUnbinding] = useState(false);

  const hasBoundPhone = mobileDevices && mobileDevices.length > 0;

  const generateQr = async (targetUrl = mobileBridgeUrl) => {
    const uid = user?.userId || user?.user_id || user?.id;
    if (!uid || !targetUrl || hasBoundPhone) return;
    setLoadingQr(true);
    setQrError('');
    try {
      const res = await fetch(`${targetUrl}/api/pairing/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: String(uid),
          displayName: user?.name || String(uid),
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || 'Failed to create pairing token');
      setPairToken(data.pairToken);

      const qrPayload = JSON.stringify({
        serverUrl: targetUrl,
        userId: String(uid),
        pairToken: data.pairToken,
      });

      if (canvasRef.current) {
        await QRCode.toCanvas(canvasRef.current, qrPayload, { width: 210, margin: 1 });
      }
    } catch (err) {
      setQrError(err.message || 'Cannot reach Mobile Bridge server');
    } finally {
      setLoadingQr(false);
    }
  };

  const handleUnbind = async (deviceId) => {
    const uid = user?.userId || user?.user_id || user?.id;
    setUnbinding(true);
    try {
      const res = await fetch(`${mobileBridgeUrl}/api/devices/unbind`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: String(uid), deviceId }),
      });
      const data = await res.json();
      if (data.ok) {
        showToast('Phone unbound successfully', 'success');
      }
    } catch (err) {
      showToast('Failed to unbind phone', 'error');
    } finally {
      setUnbinding(false);
    }
  };

  useEffect(() => {
    if (mobileModalOpen && !hasBoundPhone) {
      generateQr(mobileBridgeUrl);
    }
  }, [mobileModalOpen, mobileBridgeUrl, hasBoundPhone]);

  if (!mobileModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-blue-600" />
            <h3 className="font-bold text-slate-800 dark:text-slate-100">
              {hasBoundPhone ? 'Bound Mobile Phone' : 'Bind Mobile SIM via QR'}
            </h3>
          </div>
          <button
            onClick={() => setMobileModalOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Logged in as: <strong className="text-slate-800 dark:text-slate-200">{user?.name || user?.userId}</strong>
            </span>
            <span className={`px-2 py-0.5 rounded-full font-semibold ${mobileWsStatus === 'connected' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
              Bridge: {mobileWsStatus}
            </span>
          </div>

          {!hasBoundPhone ? (
            <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="bg-white p-2.5 rounded-xl shadow-xs">
                <canvas ref={canvasRef} />
              </div>
              {pairToken && (
                <p className="mt-2 text-sm font-bold tracking-widest text-blue-600">
                  Code: {pairToken}
                </p>
              )}
              {qrError && (
                <p className="mt-2 text-xs text-rose-600 text-center">{qrError}</p>
              )}
              <button
                onClick={() => generateQr(mobileBridgeUrl)}
                disabled={loadingQr}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingQr ? 'animate-spin' : ''}`} />
                Regenerate QR
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Your Bound Phone &amp; SIM (1 phone per user)
              </p>
              <div className="space-y-1.5">
                {mobileDevices.slice(0, 1).map((dev) =>
                  (dev.sims?.length ? dev.sims : [{ simId: 'default', label: 'Default SIM' }]).map((sim) => {
                    const isSelected = selectedMobileSim?.deviceId === dev.deviceId && selectedMobileSim?.simId === sim.simId;
                    return (
                      <button
                        key={`${dev.deviceId}-${sim.simId}`}
                        onClick={() => setSelectedMobileSim({ deviceId: dev.deviceId, simId: sim.simId, simLabel: sim.label })}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-left text-xs cursor-pointer ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <Smartphone className="w-4 h-4" />
                          {dev.deviceName} — {sim.label}
                        </span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                      </button>
                    );
                  })
                )}
              </div>
              <button
                onClick={() => handleUnbind(mobileDevices[0].deviceId)}
                disabled={unbinding}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
                {unbinding ? 'Unbinding...' : 'Unbind Phone'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
