'use client';

import { useState } from 'react';
import { UserPlus, FileSpreadsheet, Download } from 'lucide-react';
import AddEnquiryForm from '@/components/AddEnquiryForm';
import ExcelUpload from '@/components/ExcelUpload';
import { cn } from '@/lib/utils';
import * as XLSX from 'xlsx';
import { useApp } from '@/context/AppContext';

export default function AddPage() {
  const [tab, setTab] = useState('manual');
  const { showToast } = useApp();

  const downloadSample = () => {
    try {
      const data = [
        {
          Name: 'Example Name',
          'Contact Person': 'John Doe',
          'Mobile Number': '9876543210',
          Email: 'example@email.com',
          Address: '123 Main St, City',
          Comment: 'Looking for info',
          Type: 'School',
          Source: 'Website',
        },
      ];

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sample');
      XLSX.writeFile(wb, 'Enquiry_Sample.xlsx');
      showToast('Sample Excel downloaded!', 'success');
    } catch (err) {
      showToast('Download failed', 'error');
    }
  };

  return (
    <div className="p-6 w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-blue-600)] mb-0.5">
            MANAGEMENT / ADD ENQUIRY
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Add New Enquiry</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create a single lead record manually or bulk import enquiries from an Excel spreadsheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setTab('manual')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer',
                tab === 'manual'
                  ? 'bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              )}
            >
              <UserPlus className="w-3.5 h-3.5" />
              MANUAL ENTRY
            </button>
            <button
              type="button"
              onClick={() => setTab('excel')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer',
                tab === 'excel'
                  ? 'bg-blue-50 dark:bg-blue-900/30 text-[var(--color-blue-600)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              )}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              EXCEL UPLOAD
            </button>
          </div>

          <button
            type="button"
            onClick={downloadSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[var(--color-blue-600)]" />
            SAMPLE EXCEL
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {tab === 'manual' ? 'Lead Information' : 'Bulk Import Engine'}
            </h2>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mt-0.5">
              {tab === 'manual'
                ? 'Fill out the details carefully'
                : 'Standardize your data via Excel file'}
            </p>
          </div>
          {tab === 'manual' && (
            <span className="text-xs text-slate-500">
              Fields marked <span className="text-rose-500 font-bold">*</span> are required
            </span>
          )}
        </div>

        <div className="p-6">
          {tab === 'manual' ? <AddEnquiryForm /> : <ExcelUpload />}
        </div>
      </div>
    </div>
  );
}
