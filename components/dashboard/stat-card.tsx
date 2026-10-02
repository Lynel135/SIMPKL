'use client';

import { motion } from 'framer-motion';
import { fadeUp } from '@/lib/animations';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type StatAccent = 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'none';

const accentBorderMap: Record<StatAccent, string> = {
  brand: 'border-t-2 border-t-primary',
  success: 'border-t-2 border-t-emerald-500',
  warning: 'border-t-2 border-t-amber-500',
  danger: 'border-t-2 border-t-rose-500',
  info: 'border-t-2 border-t-sky-500',
  none: '',
};

export function StatCard({
  label,
  value,
  sub,
  icon,
  accent = 'none',
  hero = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  accent?: StatAccent;
  hero?: boolean;
  className?: string;
}) {
  return (
    <motion.div variants={fadeUp} whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
      <Card
        className={cn(
          'rounded-2xl border border-border bg-card overflow-hidden transition-all duration-200',
          hero
            ? 'shadow-md ring-1 ring-black/5 dark:ring-white/10'
            : 'shadow-sm hover:shadow-md ring-1 ring-black/5 dark:ring-white/5',
          accentBorderMap[accent],
          className,
        )}
      >
        <CardContent className={cn('flex items-start justify-between gap-4', hero ? 'p-6' : 'p-4 md:p-5')}>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
              {label}
            </p>
            <p
              className={cn(
                'font-extrabold tracking-tight text-foreground mt-1',
                hero ? 'text-3xl md:text-4xl' : 'text-2xl md:text-3xl',
              )}
            >
              {value}
            </p>
            {sub && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{sub}</p>
            )}
          </div>
          {icon && <div className="shrink-0">{icon}</div>}
        </CardContent>
      </Card>
    </motion.div>
  );
}
