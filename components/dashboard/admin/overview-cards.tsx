'use client';

import { Users, CheckCircle, AlertCircle, XCircle, FileText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { getStudentCount, getAttendanceCountsByDate } from '@/lib/api';
import { getCurrentDateString } from '@/lib/helpers';
import { useEffect, useState } from 'react';
import { IconTile } from '@/components/icons/brand-icon';

export function OverviewCards() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    onTime: 0,
    late: 0,
    absent: 0,
    izinSakit: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const today = getCurrentDateString();
      const [totalStudents, counts] = await Promise.all([
        getStudentCount(),
        getAttendanceCountsByDate(today),
      ]);

      setStats({
        totalStudents,
        ...counts,
      });
      setIsLoading(false);
    };
    fetchData();
  }, []);

  const cardData = [
    {
      label: 'Total Siswa',
      value: stats.totalStudents,
      icon: Users,
      tone: 'brand' as const,
    },
    {
      label: 'Tepat Waktu',
      value: stats.onTime,
      icon: CheckCircle,
      tone: 'success' as const,
    },
    {
      label: 'Terlambat',
      value: stats.late,
      icon: AlertCircle,
      tone: 'warning' as const,
    },
    {
      label: 'Izin / Sakit',
      value: stats.izinSakit,
      icon: FileText,
      tone: 'info' as const,
    },
    {
      label: 'Alpa',
      value: stats.absent,
      icon: XCircle,
      tone: 'danger' as const,
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
      {cardData.map((card) => {
        const Icon = card.icon;
        return (
          <Card
            key={card.label}
            className="p-4 md:p-5 rounded-2xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  {card.label}
                </p>
                {isLoading ? (
                  <div className="mt-2 text-muted-foreground text-sm">...</div>
                ) : (
                  <p className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground mt-1">
                    {card.value}
                  </p>
                )}
              </div>
              <IconTile tone={card.tone} size="md">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </IconTile>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
