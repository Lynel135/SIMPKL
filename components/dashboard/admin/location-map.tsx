'use client';

import { getAttendanceByDate, getStudents, getAllLocations } from '@/lib/api';
import { getCurrentDateString, formatTime } from '@/lib/helpers';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Attendance, User, Location } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';

export function LocationMap() {
  const [studentsOnSite, setStudentsOnSite] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const today = getCurrentDateString();
      const todayAttendance = await getAttendanceByDate(today);
      const students = await getStudents();
      const locations = await getAllLocations();

      const mapped = todayAttendance
        .filter(att => att.checkInTime)
        .map(att => {
          const student = students.find(s => s.id === att.studentId);
          const location = student?.locationId ? locations.find(l => l.id === student.locationId) : null;
          return {
            ...att,
            student,
            location,
          };
        });

      setStudentsOnSite(mapped);
      setIsLoading(false);
    };

    fetchData();
  }, []);

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Peta Lokasi</h2>
          <p className="text-sm text-gray-600">Pemantauan lokasi check-in siswa</p>
        </div>

        {/* Map Placeholder */}
        <div className="w-full h-96 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center">
          <div className="text-center">
            <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-2" />
            <p className="text-gray-500">Google Maps Integration</p>
            <p className="text-xs text-gray-400 mt-1">Gunakan Maps API Key untuk peta interaktif</p>
          </div>
        </div>

        {/* Student Locations List */}
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-4">Siswa di Lokasi Hari Ini</h3>
          {isLoading ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : studentsOnSite.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-8">Belum ada siswa yang check-in</p>
          ) : (
            <div className="space-y-3">
              {studentsOnSite.map((record) => (
                <div
                  key={record.id}
                  className="p-4 bg-gray-50 rounded-lg border border-gray-200 flex items-center justify-between"
                >
                  <div>
                    <p className="font-medium text-gray-900">{record.student?.fullName}</p>
                    <p className="text-sm text-gray-600">
                      Koordinat: {record.checkInLat?.toFixed(4)}, {record.checkInLng?.toFixed(4)}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Check-in: {formatTime(record.checkInTime)}
                    </p>
                  </div>
                  <Badge className={
                    record.status === 'on_time'
                      ? 'bg-green-100 text-green-800'
                      : record.status === 'late'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-orange-100 text-orange-800'
                  }>
                    {record.status === 'on_time' ? 'Tepat' : record.status === 'late' ? 'Telat' : 'Belum Checkout'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
