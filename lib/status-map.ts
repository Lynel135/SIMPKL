/**
 * Satu sumber kebenaran untuk status kehadiran/jurnal.
 * Dipakai: heatmap, timeline, badge, tabel, card statistik.
 * Dan: icon-map (FA vs Lucide) terpadu.
 */
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faCircleCheck,
  faCalendarXmark,
  faTriangleExclamation,
  faStethoscope,
} from '@fortawesome/free-solid-svg-icons';

export type AttendanceStatus = 'present' | 'leave' | 'sick' | 'absent';

export interface StatusMeta {
  label: string;
  shortLabel: string;
  // Lucide icon key (untuk chrome: Sidebar, Button)
  lucide: 'CheckCircle2' | 'Clock' | 'HeartPulse' | 'XCircle';
  // Font Awesome solid (untuk anchor/domain/ilustratif)
  fa: IconDefinition;
  // Tailwind class sets (light + dark-aware via token)
  dot: string; // heatmap cell
  badge: string; // Badge
  cardTint: string; // IconTile/icon chip background + border
  text: string; // value text
  ring: string; // timeline dot ring color
}

export const statusMap: Record<AttendanceStatus, StatusMeta> = {
  present: {
    label: 'Hadir',
    shortLabel: 'H',
    lucide: 'CheckCircle2',
    fa: faCircleCheck,
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900',
    cardTint: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300',
    text: 'text-emerald-600 dark:text-emerald-300',
    ring: 'ring-emerald-500/20',
  },
  leave: {
    label: 'Izin',
    shortLabel: 'I',
    lucide: 'Clock',
    fa: faCalendarXmark,
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900',
    cardTint: 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300',
    text: 'text-amber-600 dark:text-amber-300',
    ring: 'ring-amber-500/20',
  },
  sick: {
    label: 'Sakit',
    shortLabel: 'S',
    lucide: 'HeartPulse',
    fa: faStethoscope,
    dot: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-900',
    cardTint: 'bg-sky-500/10 text-sky-600 border-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300',
    text: 'text-sky-600 dark:text-sky-300',
    ring: 'ring-sky-500/20',
  },
  absent: {
    label: 'Alpa',
    shortLabel: 'A',
    lucide: 'XCircle',
    fa: faTriangleExclamation,
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900',
    cardTint: 'bg-rose-500/10 text-rose-600 border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300',
    text: 'text-rose-600 dark:text-rose-300',
    ring: 'ring-rose-500/20',
  },
};

export function getStatus(entryStatus?: string): StatusMeta {
  if (entryStatus === 'present') return statusMap.present;
  if (entryStatus === 'leave') return statusMap.leave;
  if (entryStatus === 'sick') return statusMap.sick;
  return statusMap.absent;
}
