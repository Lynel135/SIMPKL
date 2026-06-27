'use client';

import { Users, CheckCircle, AlertCircle, XCircle, FileText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { getStudents, getAttendanceByDate } from '@/lib/api';
import { getCurrentDateString } from '@/lib/helpers';
import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/spinner';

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
      const students = await getStudents();
      const todayAttendance = await getAttendanceByDate(today);

      const leaveStatuses = ['izin', 'sakit', 'pending_izin', 'pending_sakit'];
      const izinSakitCount = todayAttendance.filter(a => leaveStatuses.includes(a.status)).length;
      const presentRecords = todayAttendance.filter(a => !leaveStatuses.includes(a.status));

      setStats({
        totalStudents: students.length,
        onTime: presentRecords.filter(a => a.status === 'on_time').length,
        late: presentRecords.filter(a => a.status === 'late').length,
        // Hitung record yang statusnya 'absent' — bukan lagi students.length - todayAttendance.length
        // yang tidak akurat karena auto-alpha sudah insert record sebelum kita hitung
        absent: todayAttendance.filter(a => a.status === 'absent').length,
        izinSakit: izinSakitCount,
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
      bgColor: 'bg-blue-100',
      iconColor: 'text-blue-600',
    },
    {
      label: 'Tepat Waktu',
      value: stats.onTime,
      icon: CheckCircle,
      bgColor: 'bg-green-100',
      iconColor: 'text-green-600',
    },
    {
      label: 'Terlambat',
      value: stats.late,
      icon: AlertCircle,
      bgColor: 'bg-yellow-100',
      iconColor: 'text-yellow-600',
    },
    {
      label: 'Izin / Sakit',
      value: stats.izinSakit,
      icon: FileText,
      bgColor: 'bg-indigo-100',
      iconColor: 'text-indigo-600',
    },
    {
      label: 'Alpa',
      value: stats.absent,
      icon: XCircle,
      bgColor: 'bg-red-100',
      iconColor: 'text-red-600',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
      {cardData.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{card.label}</p>
                {isLoading ? (
                  <div className="mt-2 text-gray-400">...</div>
                ) : (
                  <p className="text-3xl font-bold text-gray-900 mt-2">{card.value}</p>
                )}
              </div>
              <div className={`${card.bgColor} p-3 rounded-lg`}>
                <Icon className={`h-6 w-6 ${card.iconColor}`} />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
