'use client';

import { useState, useEffect } from 'react';

export default function GatewaySetup({
  status,
  qrDataUrl,
  errorMsg,
  gatewayConfig,
  onSaveConfig,
  onConnect,
  onReset,
}) {
  const [showConfigForm, setShowConfigForm] = useState(false);
  const [gatewayUrl, setGatewayUrl] = useState(gatewayConfig?.gateway_url || '');
  const [apiKey, setApiKey] = useState('');
  const [userId, setUserId] = useState(gatewayConfig?.user_id || '');
  const [accountId, setAccountId] = useState(gatewayConfig?.account_id || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (gatewayConfig) {
      setGatewayUrl(gatewayConfig.gateway_url || '');
      setUserId(gatewayConfig.user_id || '');
      setAccountId(gatewayConfig.account_id || '');
      if (!gatewayConfig.gateway_url) {
        setShowConfigForm(true);
      }
    }
  }, [gatewayConfig]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await onSaveConfig({
        gateway_url: gatewayUrl,
        api_key: apiKey,
        user_id: userId,
        account_id: accountId,
      });
      if (ok) {
        setApiKey('');
        setShowConfigForm(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-8 rounded-xl shadow-lg max-w-md w-full" style={{ background: '#fff' }}>
      {showConfigForm ? (
        <form onSubmit={handleSave} className="w-full text-left space-y-3">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-lg font-semibold text-slate-800">Gateway Setup</h2>
            {gatewayConfig?.gateway_url && (
              <button
                type="button"
                onClick={() => setShowConfigForm(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Back
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Save this client&apos;s WhatsApp Gateway credentials in the CRM database. Once connected, User ID, Account ID &amp; Phone are synced automatically.
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Gateway URL</label>
            <input
              type="url"
              required
              value={gatewayUrl}
              onChange={(e) => setGatewayUrl(e.target.value)}
              placeholder="https://your-whatsapp-gateway.com"
              className="w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              API Key (optional — auto-generated if blank) {gatewayConfig?.has_api_key ? `(${gatewayConfig.api_key_masked})` : ''}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={gatewayConfig?.has_api_key ? 'Leave blank to keep existing key' : 'Leave blank to auto-create from Gateway'}
              className="w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">User ID (optional)</label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="Auto-synced"
                className="w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Account ID (optional)</label>
              <input
                type="text"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                placeholder="Auto-created"
                className="w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-lg text-white font-semibold text-sm transition hover:opacity-90 disabled:opacity-50"
            style={{ background: '#25d366' }}
          >
            {saving ? 'Saving & Connecting...' : 'Save & Generate QR'}
          </button>
        </form>
      ) : (
        <>
          {status === 'Initializing' && (
            <>
              <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 animate-pulse" style={{ background: '#d9fdd3' }}>
                <svg viewBox="0 0 24 24" width="40" height="40" fill="#25d366">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
                </svg>
              </div>
              <h2 className="text-xl font-semibold mb-2" style={{ color: '#111b21' }}>Connecting Gateway...</h2>
              <p className="text-sm text-center mb-6" style={{ color: '#8696a0' }}>
                Registering and checking your WhatsApp Gateway session.<br />
                <strong>Please wait a few seconds.</strong>
              </p>
              <div className="w-full rounded-full overflow-hidden" style={{ background: '#f0f2f5', height: 4 }}>
                <div className="h-full rounded-full animate-pulse" style={{ background: '#25d366', width: '60%' }} />
              </div>
            </>
          )}

          {status === 'Not Connected' && (
            <>
              <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6" style={{ background: '#fff3cd' }}>
                <svg viewBox="0 0 24 24" width="40" height="40" fill="#f59e0b">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                </svg>
              </div>
              <h2 className="text-xl font-semibold mb-2" style={{ color: '#111b21' }}>WhatsApp Disconnected</h2>
              <p className="text-sm text-center mb-4" style={{ color: '#8696a0' }}>
                {errorMsg || 'Click Connect WhatsApp below to register your account and generate a QR code.'}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  onClick={onConnect}
                  className="px-5 py-2 rounded-full text-white font-medium transition hover:opacity-90"
                  style={{ background: '#25d366' }}
                >
                  Connect WhatsApp
                </button>
                <button
                  onClick={onReset}
                  className="px-4 py-2 rounded-full text-slate-600 bg-slate-100 font-medium transition hover:bg-slate-200"
                >
                  Reset
                </button>
              </div>
            </>
          )}

          {status === 'QR Code Required' && qrDataUrl && (
            <>
              <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: '#d9fdd3' }}>
                <svg viewBox="0 0 24 24" width="32" height="32" fill="#25d366">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
                </svg>
              </div>
              <h2 className="text-xl font-semibold mb-1" style={{ color: '#111b21' }}>Scan QR Code</h2>
              <p className="text-sm text-center mb-4" style={{ color: '#8696a0' }}>
                Open WhatsApp → Linked Devices → Link a Device → Scan this code
              </p>
              <div className="p-3 rounded-lg border-2" style={{ borderColor: '#25d366', background: '#fff' }}>
                <img src={qrDataUrl} alt="WhatsApp Gateway QR Code" className="w-56 h-56" />
              </div>
              <p className="text-xs text-center mt-3" style={{ color: '#8696a0' }}>
                QR code auto-refreshes. Scan to connect this CRM&apos;s WhatsApp account.
              </p>
              <button
                onClick={onReset}
                className="mt-4 text-xs px-4 py-1.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
              >
                Generate Fresh QR
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowConfigForm(true)}
            className="mt-5 text-xs text-emerald-700 hover:underline font-medium"
          >
            Configure Gateway URL &amp; API Key
          </button>
        </>
      )}
    </div>
  );
}
