'use client';
// Force refresh: 2026-05-12T01:45:00

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useState } from 'react';
import { Loader2, User, Phone, Mail, MapPin, MessageSquare, Briefcase, Plus, Send, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { Controller } from 'react-hook-form';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

const schema = z.object({
  name: z
    .string({ required_error: 'Company / Lead Name is required' })
    .trim()
    .min(1, 'Company / Lead Name is required')
    .min(2, 'Company / Lead Name must be at least 2 characters'),
  contact_person: z.string().optional(),
  mobile: z
    .string({ required_error: 'Mobile number is required' })
    .refine(
      (val) => String(val || '').replace(/\D/g, '').length >= 10,
      'Please enter a valid mobile number (at least 10 digits)'
    ),
  email: z.string().email('Please enter a valid email address').or(z.literal('')).optional(),
  address: z.string().optional(),
  comment: z.string().optional(),
  type: z.string().default('Other'),
  lead_source: z.string().default('Direct'),
  msg_sent: z.string().default('No'),
  status: z.string().default('Pending'),
});

export default function AddEnquiryForm() {
  const [loading, setLoading] = useState(false);
  const { showLoader, showToast } = useApp();

  const { register, control, handleSubmit, reset, formState: { errors }, watch } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      type: 'Other',
      status: 'Pending',
      msg_sent: 'No',
      email: '',
    }
  });

  const msgSentValue = watch('msg_sent');

  const onSubmit = async (data) => {
    setLoading(true);
    showLoader(true);
    try {
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to create enquiry');
      }

      showToast('Enquiry added successfully!', 'success');
      setLoading(false);
      showLoader(false);
      reset();

      setTimeout(() => {
        window.location.reload();
      }, 1500);

    } catch (err) {
      setLoading(false);
      showLoader(false);
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5">
          {/* Name */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Company / Lead Name <span className="text-rose-500">*</span></label>
            <div className="relative group">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-600 transition-colors" />
              <input
                {...register('name')}
                className={cn(
                  "w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm",
                  errors.name && "border-rose-200 bg-rose-50"
                )}
                placeholder="Enter company or person name"
              />
            </div>
            {errors.name && <p className="text-xs text-rose-500 font-bold ml-1">{errors.name.message}</p>}
          </div>

          {/* Contact Person */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Contact Person</label>
            <div className="relative group">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-600 transition-colors" />
              <input
                {...register('contact_person')}
                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm"
                placeholder="Name of contact"
              />
            </div>
          </div>

          {/* Mobile */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Mobile Number <span className="text-rose-500">*</span></label>
            <div className="react-tel-input-wrapper relative group">
              <Controller
                name="mobile"
                control={control}
                render={({ field }) => (
                  <PhoneInput
                    country={'in'}
                    value={field.value}
                    onChange={field.onChange}
                    inputProps={{
                      required: true,
                      className: cn(
                        "w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm",
                        errors.mobile && "border-rose-200 bg-rose-50"
                      )
                    }}
                    containerClass="!w-full"
                    buttonClass="!border-slate-50 dark:!border-[#27272A] !bg-slate-50 dark:bg-[#121212] !rounded-l-2xl hover:!bg-slate-100 dark:hover:!bg-[#1A1A1A]"
                    dropdownClass="!w-64"
                  />
                )}
              />
            </div>
            {errors.mobile && <p className="text-xs text-rose-500 font-bold ml-1">{errors.mobile.message}</p>}
          </div>

          {/* Email */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Email Address</label>
            <div className="relative group">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-500 transition-colors" />
              <input
                {...register('email')}
                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm"
                placeholder="example@email.com"
              />
            </div>
          </div>

          {/* Type */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Enquiry Type</label>
            <div className="relative group">
              <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-amber-500 transition-colors" />
              <input
                {...register('type')}
                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm"
                placeholder="e.g. School, Office"
              />
            </div>
          </div>

          {/* Lead Source */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Lead Source</label>
            <div className="relative group">
              <select
                {...register('lead_source')}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm cursor-pointer"
              >
                <option value="Direct">Direct</option>
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Social Media">Social Media</option>
                <option value="Cold Call">Cold Call</option>
              </select>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Initial Status</label>
            <div className="relative group">
              <CheckCircle2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-600 transition-colors pointer-events-none" />
              <select
                {...register('status')}
                className="w-full pl-11 pr-10 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm appearance-none cursor-pointer"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Converted">Converted</option>
                <option value="Rejected">Rejected</option>
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-300">
                <Plus className="w-4 h-4 rotate-45" />
              </div>
            </div>
          </div>
        </div>

        {/* Message Sent - Tabs Style */}
        <div className="space-y-4 pt-2">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1 block">Follow-up Communication Status</label>
          <div className="flex flex-wrap  gap-3">
            {[
              { value: 'No', label: 'Not Sent' },
              { value: 'Email', label: 'Email Sent' },
              { value: 'WhatsApp', label: 'WhatsApp Sent' },
              { value: 'Both', label: 'Both Sent' },
            ].map(option => (
              <label key={option.value} className="cursor-pointer">
                <input
                  type="radio"
                  {...register('msg_sent')}
                  value={option.value}
                  className="peer sr-only"
                />
                <div className={cn(
                  "px-6 py-2 rounded-xl border border-slate-200 dark:border-[#27272A] font-bold text-xs uppercase tracking-wider transition-all duration-300",
                  "bg-white dark:bg-[#1A1A1A] text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#27272A] peer-checked:bg-slate-900 peer-checked:hover:bg-slate-800 dark:peer-checked:bg-[#27272A] dark:peer-checked:hover:bg-[#333338] peer-checked:text-white dark:peer-checked:text-slate-100 peer-checked:border-slate-900 dark:peer-checked:border-blue-500 peer-checked:shadow-lg dark:peer-checked:shadow-none"
                )}>
                  {option.label}
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
          {/* Address */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Address Details</label>
            <textarea
              {...register('address')}
              rows={4}
              className="w-full px-5 py-4 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 resize-none shadow-sm"
              placeholder="Enter full address..."
            />
          </div>

          {/* Comment */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Internal Notes</label>
            <textarea
              {...register('comment')}
              rows={4}
              className="w-full px-5 py-4 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 resize-none shadow-sm"
              placeholder="Private comments..."
            />
          </div>
        </div>

        <div className="pt-4 text-center">
          <button
            type="submit"
            disabled={loading}
            className="w-full md:w-auto md:min-w-[300px] py-4 px-10 bg-blue-600 dark:bg-blue-600 text-white font-black rounded-2xl shadow-xl shadow-blue-600/20 dark:shadow-none hover:bg-blue-500 dark:hover:bg-blue-500 hover:-translate-y-1 active:translate-y-0 transition-all flex items-center justify-center gap-3 group disabled:opacity-70 disabled:hover:translate-y-0 mx-auto"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
            )}
            <span className="text-sm uppercase tracking-widest">{loading ? 'Creating...' : 'Add New Enquiry'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
