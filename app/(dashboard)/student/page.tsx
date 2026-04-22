'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AttendanceSummary } from '@/components/dashboard/student/attendance-summary';
import { AttendanceTable } from '@/components/dashboard/student/attendance-table';
import { AttendanceHistory } from '@/components/dashboard/student/attendance-history';
import { CheckInModal } from '@/components/dashboard/student/check-in-modal';
import { CheckOutModal } from '@/components/dashboard/student/check-out-modal';
import { getAttendanceByDate, getStudents, getAttendanceByStudentAndDate } from '@/lib/api';
import { getCurrentDateString, calculateAttendanceStats } from '@/lib/helpers';
import { LogIn, LogOut } from 'lucide-react';
import { Attendance } from '@/lib/types';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null);
  const [stats, setStats] = useState({
    totalStudents: 0,
    onTime: 0,
    late: 0,
    absent: 0,
    noCheckout: 0,
  });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const fetchStats = async () => {
      const today = getCurrentDateString();
      const todayAtt = await getAttendanceByDate(today);
      const students = await getStudents();

      const attendanceMap = new Map(todayAtt.map((a: any) => [a.studentId, a]));

      const allStudentsAttendance = students.map((student: any) => {
        const att: any = attendanceMap.get(student.id);
        if (att) return att;
        return {
          id: `missing-${student.id}`,
          studentId: student.id,
          date: today,
          status: 'absent' as const,
          createdAt: new Date().toISOString(),
        };
      });

      setStats(calculateAttendanceStats(allStudentsAttendance));
    };

    fetchStats();
  }, [refreshKey]);

  useEffect(() => {
    if (user) {
      const fetchToday = async () => {
        const att = await getAttendanceByStudentAndDate(user.id, getCurrentDateString());
        setTodayAttendance(att);
      }
      fetchToday();
    }
  }, [user, refreshKey]);

  if (!user) return null;

  const handleCheckInSuccess = () => {
    window.location.reload();
  };

  const handleCheckOutSuccess = () => {
    window.location.reload();
  };

  return (
    <div className="space-y-8">
      {/* Header with Actions */}
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Selamat datang, {user.fullName}</h2>
          <p className="text-gray-600">{user.class}</p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <Button
            onClick={() => setCheckInOpen(true)}
            disabled={!!todayAttendance?.checkInTime}
            className="bg-green-600 hover:bg-green-700"
          >
            <LogIn className="h-4 w-4 mr-2" />
            Check In
          </Button>
          <Button
            onClick={() => setCheckOutOpen(true)}
            disabled={!todayAttendance?.checkInTime || !!todayAttendance?.checkOutTime}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Check Out
          </Button>
        </div>
      </div>

      {/* Attendance Stats */}
      <AttendanceSummary
        totalStudents={stats.totalStudents}
        onTime={stats.onTime}
        late={stats.late}
        absent={stats.absent}
        noCheckout={stats.noCheckout}
      />

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Absensi Hari Ini</TabsTrigger>
          <TabsTrigger value="history">Riwayat</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <AttendanceTable key={`overview-${refreshKey}`} />
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <AttendanceHistory key={`history-${refreshKey}`} />
        </TabsContent>
      </Tabs>

      {/* Modals */}
      <CheckInModal
        isOpen={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        onSuccess={handleCheckInSuccess}
      />

      <CheckOutModal
        isOpen={checkOutOpen}
        onClose={() => setCheckOutOpen(false)}
        onSuccess={handleCheckOutSuccess}
        checkInTime={todayAttendance?.checkInTime}
      />
    </div>
  );
}
