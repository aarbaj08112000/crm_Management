'use client';

import React from 'react';
import { PhoneCall } from 'lucide-react';
import { useCalling } from '@/context/CallingContext';
import { cn } from '@/lib/utils';

export default function MobileCallButton({
  number,
  sourceType = 'LEAD',
  sourceId = null,
  className,
  children,
  icon = true,
  iconOnly = false,
  onClick,
}) {
  const { makeMobileCall, mobileDevices, callState, setMobileModalOpen, mobileBridgeEnabled } = useCalling();

  if (!mobileBridgeEnabled) return null;

  const hasMobile = mobileDevices && mobileDevices.length > 0;
  const inCall = callState !== 'idle';

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onClick) onClick(e);
    if (!hasMobile) {
      setMobileModalOpen(true);
      return;
    }
    makeMobileCall(number, sourceType, sourceId);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!number || inCall}
      className={cn(
        'flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
        className
      )}
      title={
        !hasMobile
          ? 'Bind Mobile Phone (QR) to call via SIM'
          : inCall
            ? 'Call in progress'
            : `Call ${number} via Mobile SIM`
      }
    >
      {icon && <PhoneCall className={iconOnly ? 'w-3.5 h-3.5' : 'w-4 h-4'} />}
      {!iconOnly && (children || 'Call via Mobile SIM')}
    </button>
  );
}

