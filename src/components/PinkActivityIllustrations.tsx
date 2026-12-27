import React from 'react';
import luxuryGiftVaultImg from '../assets/images/luxury_gift_vault_1798301819109.jpg';
import luxuryCheckinCalendarImg from '../assets/images/luxury_checkin_calendar_1798301818188.jpg';

export const PinkGiftIllustration: React.FC<{ className?: string }> = ({
  className = 'w-full h-full'
}) => {
  return (
    <img
      src={luxuryGiftVaultImg}
      alt="Gifts & Exclusive Rewards"
      referrerPolicy="no-referrer"
      className={`${className} object-cover object-center block select-none`}
      draggable={false}
    />
  );
};

export const PinkAttendanceIllustration: React.FC<{ className?: string }> = ({
  className = 'w-full h-full'
}) => {
  return (
    <img
      src={luxuryCheckinCalendarImg}
      alt="Daily Check-In Rewards"
      referrerPolicy="no-referrer"
      className={`${className} object-cover object-center block select-none`}
      draggable={false}
    />
  );
};
