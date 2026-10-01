'use client';

import { motion } from 'framer-motion';
import { fadeUp } from '@/lib/animations';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  description,
  kicker,
  icon,
  actions,
  className,
}: {
  title: string;
  description?: string;
  kicker?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={fadeUp}
      className={cn(
        'flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2',
        className,
      )}
    >
      <div className="flex items-start gap-3.5">
        {icon && <div className="mt-0.5">{icon}</div>}
        <div className="space-y-1">
          {kicker && (
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {kicker}
            </p>
          )}
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="text-xs md:text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>
      )}
    </motion.div>
  );
}
