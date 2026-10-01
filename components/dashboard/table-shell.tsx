'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function TableShell({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'rounded-2xl border border-border bg-card shadow-sm overflow-hidden p-0 gap-0',
        className,
      )}
    >
      {(title || action) && (
        <CardHeader className="p-4 md:p-6 pb-4 border-b border-border flex flex-row items-center justify-between space-y-0 gap-4">
          <div>
            {title && (
              <CardTitle className="text-base font-bold text-foreground">
                {title}
              </CardTitle>
            )}
            {description && (
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                {description}
              </CardDescription>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </CardHeader>
      )}
      <CardContent className="p-0">{children}</CardContent>
    </Card>
  );
}
