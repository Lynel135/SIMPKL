'use client';

import { motion } from 'framer-motion';
import { fadeUp } from '@/lib/animations';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  sub,
  icon,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={fadeUp}>
      <Card
        className={cn(
          'rounded-2xl border border-border bg-card shadow-sm overflow-hidden',
          className,
        )}
      >
        <CardContent className="p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {label}
            </p>
            <p className="text-2xl font-extrabold tracking-tight text-foreground mt-1">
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
