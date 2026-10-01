'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { cn } from '@/lib/utils';

/**
 * Aturan ikon SIMPKL:
 *  - Lucide React  → chrome UI (navigasi sidebar, tombol, form, aksi).
 *  - Font Awesome  → aksen domain/status/ilustratif (kehadiran, instansi,
 *                    kalender akademik, wisuda, brand sekolah).
 * Semua ikon dekoratif di samping teks wajib aria-hidden.
 */

const sizeMap = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
  xl: 'h-8 w-8',
} as const;

export type FaIconSize = keyof typeof sizeMap;

export function FaIcon({
  icon,
  size = 'md',
  className,
  decorative = true,
  label,
}: {
  icon: IconDefinition;
  size?: FaIconSize;
  className?: string;
  decorative?: boolean;
  label?: string;
}) {
  return (
    <FontAwesomeIcon
      icon={icon}
      fixedWidth
      className={cn(sizeMap[size], className)}
      aria-hidden={decorative}
      aria-label={decorative ? undefined : label}
      role={decorative ? undefined : 'img'}
    />
  );
}

export type TileTone = 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneMap: Record<TileTone, string> = {
  brand: 'bg-primary/10 text-primary border-primary/20',
  success:
    'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-300',
  warning:
    'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-300',
  danger: 'bg-rose-500/10 text-rose-600 border-rose-500/20 dark:text-rose-300',
  info: 'bg-sky-500/10 text-sky-600 border-sky-500/20 dark:text-sky-300',
  neutral: 'bg-muted text-muted-foreground border-border',
};

/**
 * Kotak ikon bertinta (icon tile) — dipakai di PageHeader, StatCard, empty state.
 */
export function IconTile({
  children,
  tone = 'brand',
  size = 'md',
  className,
}: {
  children: React.ReactNode;
  tone?: TileTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const box =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-xl' : 'h-10 w-10 rounded-xl';
  return (
    <div
      className={cn(
        'flex items-center justify-center border shrink-0',
        box,
        toneMap[tone],
        className,
      )}
    >
      {children}
    </div>
  );
}
