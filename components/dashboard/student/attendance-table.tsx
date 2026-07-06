'use client';

import { useAuth } from '@/hooks/useAuth';
import { getAttendanceByStudentAndDate } from '@/lib/api';
import { getCurrentDateString, formatTime, getDetailedCheckInStatus, getDetailedCheckOutStatus } from '@/lib/helpers';
import { STATUS_COLORS, CHECK_IN_STATUS_LABEL, CHECK_OUT_STATUS_LABEL } from '@/lib/constants';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Attendance } from '@/lib/types';
import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/spinner';

export function AttendanceTable() {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      getAttendanceByStudentAndDate(user.id, getCurrentDateString())
        .then(data => setAttendance(data))
        .finally(() => setIsLoading(false));
    }
  }, [user]);

  if (!user) return null;



  return (
    <Card>
      <div className="p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Absensi Hari Ini</h2>
        {isLoading ? (
          <div className="flex justify-center p-4"><Spinner /></div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Nama</p>
                <p className="text-base font-medium text-gray-900">{user.fullName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Kelas</p>
                <p className="text-base font-medium text-gray-900">{user.class || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Check-in</p>
                <p className="text-base font-medium text-gray-900">{formatTime(attendance?.checkInTime) || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Check-out</p>
                <p className="text-base font-medium text-gray-900">{formatTime(attendance?.checkOutTime) || '-'}</p>
              </div>
              <div className="col-span-2 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Status Check-in</p>
                  {(() => {
                    if (!attendance) return <p className="text-sm text-gray-500 mt-2">Belum check-in</p>;
                    const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit', 'libur'].includes(attendance.status);
                    if (isLeave) {
                      return (
                        <Badge className={`mt-2 ${STATUS_COLORS[attendance.status as keyof typeof STATUS_COLORS] || ''}`}>
                          {(CHECK_IN_STATUS_LABEL as any)[attendance.status] || attendance.status}
                        </Badge>
                      );
                    }
                    if (attendance.checkInTime) {
                      return (
                        <Badge className={`mt-2 ${STATUS_COLORS[getDetailedCheckInStatus(attendance.checkInTime)]}`}>
                          {CHECK_IN_STATUS_LABEL[getDetailedCheckInStatus(attendance.checkInTime)]}
                        </Badge>
                      );
                    }
                    return <p className="text-sm text-gray-500 mt-2">Belum check-in</p>;
                  })()}
                </div>
                <div>
                  <p className="text-sm text-gray-600">Status Check-out</p>
                  {(() => {
                    if (!attendance) return <p className="text-sm text-gray-500 mt-2">Belum check-out</p>;
                    const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit', 'libur'].includes(attendance.status);
                    if (isLeave) {
                      return (
                        <Badge className={`mt-2 ${STATUS_COLORS[attendance.status as keyof typeof STATUS_COLORS] || ''}`}>
                          {(CHECK_OUT_STATUS_LABEL as any)[attendance.status] || attendance.status}
                        </Badge>
                      );
                    }
                    if (attendance.checkOutTime) {
                      return (
                        <Badge className={`mt-2 ${STATUS_COLORS[getDetailedCheckOutStatus(attendance.checkOutTime)]}`}>
                          {CHECK_OUT_STATUS_LABEL[getDetailedCheckOutStatus(attendance.checkOutTime)]}
                        </Badge>
                      );
                    }
                    return <p className="text-sm text-gray-500 mt-2">Belum check-out</p>;
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
