import React, { useState } from 'react';

export const BCAS_LOGO_URL =
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSTx5pBInPwwYWeTzTI5nAad2fBMH-vWUWYYgmji6k4gAC9yKM76_8bvyFkgM7ljc2K&s=10&ec=122345794';

interface BcasLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BcasLogo: React.FC<BcasLogoProps> = ({ size = 'md', className = '' }) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-8 w-8'
      : size === 'lg'
      ? 'h-14 w-14'
      : 'h-10 w-10';

  if (failed) {
    return (
      <div
        className={`${dims} ${className} flex shrink-0 items-center justify-center rounded-lg bg-[#0F2D52] text-white font-display font-bold tracking-tight border border-amber-500/40`}
        aria-label="BCAS City Campus Logo"
      >
        <span className={size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-base' : 'text-sm'}>
          BCAS
        </span>
      </div>
    );
  }

  return (
    <img
      src={BCAS_LOGO_URL}
      alt="BCAS City Campus Logo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} ${className} shrink-0 rounded-lg object-contain bg-white border border-slate-200 p-0.5`}
    />
  );
};
