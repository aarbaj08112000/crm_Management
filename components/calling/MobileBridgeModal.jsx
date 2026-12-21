'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { X, Smartphone, QrCode, RefreshCw, CheckCircle2, Unlink, PhoneForwarded } from 'lucide-react';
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
    poolDevices,
    setDeviceDivertConfig,
    selectedMobileSim,
    setSelectedMobileSim,
  } = useCalling();

  const canvasRef = useRef(null);
  const [pairToken, setPairToken] = useState('');
  const [loadingQr, setLoadingQr] = useState(false);
  const [qrError, setQrError] = useState('');
  const [unbinding, setUnbinding] = useState(false);
  const [customDivertNum, setCustomDivertNum] = useState('');
  const [selectedTargetDeviceId, setSelectedTargetDeviceId] = useState('');

  const hasBoundPhone = mobileDevices && mobileDevices.length > 0;
  const boundDevice = hasBoundPhone ? mobileDevices[0] : null;
  const divertMode = boundDevice?.divertConfig?.mode || 'SMART_BUSY';
  const otherPoolDevices = (poolDevices || []).filter((d) => d.deviceId !== boundDevice?.deviceId && d.phoneNumber);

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

              {boundDevice && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <PhoneForwarded className="w-3.5 h-3.5 text-indigo-500" />
                      Smart Call Diversion
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {otherPoolDevices.length} other phone{otherPoolDevices.length === 1 ? '' : 's'} online
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'SMART_BUSY', label: 'Auto (Busy)' },
                      { id: 'DIRECT', label: 'Direct All' },
                      { id: 'OFF', label: 'Off' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setDeviceDivertConfig(boundDevice.deviceId, {
                            mode: opt.id,
                            directTargetDeviceId: selectedTargetDeviceId || boundDevice.divertConfig?.directTargetDeviceId || '',
                            directTargetNumber: customDivertNum || boundDevice.divertConfig?.directTargetNumber || '',
                          });
                        }}
                        className={`px-2 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                          divertMode === opt.id
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {divertMode === 'DIRECT' && (
                    <div className="space-y-2 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                      <select
                        value={selectedTargetDeviceId || boundDevice.divertConfig?.directTargetDeviceId || ''}
                        onChange={(e) => {
                          const tid = e.target.value;
                          setSelectedTargetDeviceId(tid);
                          setDeviceDivertConfig(boundDevice.deviceId, {
                            mode: 'DIRECT',
                            directTargetDeviceId: tid,
                            directTargetNumber: customDivertNum,
                          });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <option value="">-- Select Connected Phone or Enter Number --</option>
                        {otherPoolDevices.map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.deviceName} ({d.phoneNumber}) [{d.callState}]
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={customDivertNum}
                          onChange={(e) => setCustomDivertNum(e.target.value)}
                          placeholder="Or 10-digit number..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDeviceDivertConfig(boundDevice.deviceId, {
                              mode: 'DIRECT',
                              directTargetDeviceId: selectedTargetDeviceId,
                              directTargetNumber: customDivertNum,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer hover:bg-indigo-700"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  )}

                  {boundDevice.activeForward ? (
                    <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300">
                      Active: <strong>{boundDevice.activeForward.forwardType}</strong> →{' '}
                      {boundDevice.activeForward.targetLabel} ({boundDevice.activeForward.targetNumber})
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500">
                      {divertMode === 'SMART_BUSY'
                        ? 'Waiting for another idle bridged phone to auto-divert when busy.'
                        : 'Call diversion is off.'}
                    </div>
                  )}

                  {boundDevice.forwardStatus && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Carrier: {boundDevice.forwardStatus}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
