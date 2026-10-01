'use client';

import { Users, CheckCircle, AlertCircle, XCircle, Clock } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface AttendanceSummaryProps {
  totalStudents: number;
  onTime: number;
  late: number;
  absent: number;
  noCheckout: number;
}

export function AttendanceSummary({
  totalStudents,
  onTime,
  late,
  absent,
  noCheckout,
}: AttendanceSummaryProps) {
  const stats = [
    {
      label: 'Total Siswa',
      value: totalStudents,
      icon: Users,
      bgColor: 'bg-primary/10',
      iconColor: 'text-primary',
    },
    {
      label: 'Tepat Waktu',
      value: onTime,
      icon: CheckCircle,
      bgColor: 'bg-green-100',
      iconColor: 'text-green-600',
    },
    {
      label: 'Terlambat',
      value: late,
      icon: AlertCircle,
      bgColor: 'bg-yellow-100',
      iconColor: 'text-yellow-600',
    },
    {
      label: 'Alpa',
      value: absent,
      icon: XCircle,
      bgColor: 'bg-red-100',
      iconColor: 'text-red-600',
    },
    {
      label: 'Belum Checkout',
      value: noCheckout,
      icon: Clock,
      bgColor: 'bg-orange-100',
      iconColor: 'text-orange-600',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.label} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-3xl font-bold text-foreground mt-2">{stat.value}</p>
              </div>
              <div className={`${stat.bgColor} p-3 rounded-lg`}>
                <Icon className={`h-6 w-6 ${stat.iconColor}`} />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
