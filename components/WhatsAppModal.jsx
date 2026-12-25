import { useState, useEffect } from 'react';
import { MessageSquare, X, Loader2, Save } from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { useApp } from '@/context/AppContext';
import { formatLeadCode } from '@/lib/utils';
import SidePanelHeader from './SidePanelHeader';

export default function WhatsAppModal({ enquiry, onClose, onSaved }) {
  const [waNumber, setWaNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const { showToast, companySettings } = useApp();

  useEffect(() => {
    if (enquiry) {
      if (enquiry.whatsapp_number) {
        setWaNumber(enquiry.whatsapp_number);
      } else {
        const defaultVal = enquiry.mobile_number ? enquiry.mobile_number.replace(/\D/g, '') : '';
        setWaNumber(defaultVal.length === 10 ? `91${defaultVal}` : defaultVal);
      }
    }
  }, [enquiry]);

  const handleSave = async () => {
    if (!waNumber) {
      showToast('Please enter a WhatsApp number', 'error');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/enquiries/${enquiry.enquiry_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whatsapp_number: waNumber }),
      });

      if (response.ok) {
        
        try {
          await fetch('/api/whatsapp/contacts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              name: enquiry.name, 
              phone: waNumber,
              enquiry_id: enquiry.enquiry_id
            })
          });
        } catch (e) {
          console.error("Failed to add to WhatsApp contacts automatically", e);
        }

        showToast('WhatsApp number saved!', 'success');
        onSaved();
        onClose();
      } else {
        showToast('Failed to save WhatsApp number', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('An error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!enquiry) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end overflow-hidden">
      <div
        className="fixed inset-0 bg-black/40 transition-opacity animate-in fade-in duration-300"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-500 ease-out z-10">

        <SidePanelHeader
          icon={WhatsAppIcon}
          title="WhatsApp Number"
          subtitle="UPDATE CONTACT INFO"
          onClose={onClose}
        />

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Number starting with Country Code
            </label>
            <input
              type="text"
              value={waNumber}
              onChange={(e) => setWaNumber(e.target.value)}
              placeholder="e.g. 919876543210"
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all font-medium text-slate-700 dark:text-slate-200"
              autoFocus
            />
            <p className="text-[11px] text-slate-500 mt-2 font-medium">
              Important: Do not include +, spaces, or dashes. Must include country code (e.g. 91 for India).
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-8 bg-slate-50 dark:bg-slate-800 border-t border-slate-100 flex gap-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-4 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-bold rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:bg-slate-800 transition-all text-xs uppercase tracking-widest"
          >
            CANCEL
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-[2] py-4 bg-[#1e293b] text-white font-black rounded-2xl shadow-xl hover:bg-blue-600 transition-all flex items-center justify-center gap-3 disabled:opacity-70 text-xs uppercase tracking-widest"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'SAVING...' : 'SAVE NUMBER'}
          </button>
        </div>

      </div>
    </div>
  );
}
