'use client';

import { useEffect, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { getAllAttendance, getStudents, getAllLocations, getAdmins } from '@/lib/api';
import { getStudentSupervisorsMapping, StudentSupervisorMap } from '@/lib/api-monitoring';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MapPin, Users, Calendar, Shield } from 'lucide-react';
import { Attendance, User, Location } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';
import type { MapMarkerData } from './leaflet-map';
import { formatTime } from '@/lib/helpers';

// Memuat komponen LeafletMap secara dinamis (sisi klien saja)
// untuk menghindari error kompilasi Server-Side Rendering (SSR) Next.js
const LeafletMap = dynamic(() => import('./leaflet-map'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-96 md:h-[480px] bg-muted/60 rounded-2xl border border-border flex items-center justify-center">
      <div className="text-center">
        <Spinner className="h-8 w-8 mx-auto mb-2 text-primary animate-spin" />
        <p className="text-muted-foreground text-sm font-medium">Memuat Peta Interaktif...</p>
      </div>
    </div>
  ),
});

export function LocationMap() {
  const [attendanceRecords, setAttendanceRecords] = useState<Attendance[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  const [supervisorsMap, setSupervisorsMap] = useState<StudentSupervisorMap[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<string>('today');
  const [supervisorFilter, setSupervisorFilter] = useState<string>('all');

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [records, allStudents, allLocations, allAdmins, fetchedMap] = await Promise.all([
          getAllAttendance(),
          getStudents(),
          getAllLocations(),
          getAdmins(),
          getStudentSupervisorsMapping(),
        ]);
        setAttendanceRecords(records);
        setStudents(allStudents);
        setLocations(allLocations);
        setSupervisors(allAdmins);
        setSupervisorsMap(fetchedMap);
      } catch (err) {
        console.error('Gagal mengambil data untuk peta:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  // Helper untuk menentukan batasan tanggal filter
  const getDatesForFilters = () => {
    const today = new Date();
    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    
    const todayStr = formatDate(today);
    
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 7);
    const sevenDaysAgoStr = formatDate(sevenDaysAgo);
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(today.getDate() - 30);
    const thirtyDaysAgoStr = formatDate(thirtyDaysAgo);
    
    return { todayStr, sevenDaysAgoStr, thirtyDaysAgoStr };
  };

  // 1. Saring murid berdasarkan Guru Pembimbing
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (supervisorFilter === 'all') return true;
      const studentMap = supervisorsMap.find(m => m.studentUserId === s.id);
      const studentSupervisorIds = studentMap ? studentMap.supervisorUserIds : [];
      return studentSupervisorIds.includes(supervisorFilter);
    });
  }, [students, supervisorFilter, supervisorsMap]);

  const filteredStudentIds = useMemo(() => {
    return new Set(filteredStudents.map((s) => s.id));
  }, [filteredStudents]);

  // 2. Saring lokasi onsite yang memiliki murid dari pembimbing terpilih
  const filteredLocations = useMemo(() => {
    const onsiteLocs = locations.filter((l) => l.type === 'onsite');
    if (supervisorFilter === 'all') {
      return onsiteLocs;
    }
    return onsiteLocs.filter((l) =>
      filteredStudents.some((s) => s.locationId === l.id)
    );
  }, [locations, filteredStudents, supervisorFilter]);

  // 3. Saring riwayat absen berdasarkan waktu dan guru pembimbing
  const filteredAttendance = useMemo(() => {
    const { todayStr, sevenDaysAgoStr, thirtyDaysAgoStr } = getDatesForFilters();
    
    return attendanceRecords.filter((record) => {
      // Hanya tampilkan jika murid berada di bawah naungan pembimbing terpilih
      if (!filteredStudentIds.has(record.studentId)) return false;

      // Filter waktu
      if (timeFilter === 'today') {
        return record.date === todayStr;
      } else if (timeFilter === 'week') {
        return record.date >= sevenDaysAgoStr && record.date <= todayStr;
      } else if (timeFilter === 'month') {
        return record.date >= thirtyDaysAgoStr && record.date <= todayStr;
      }
      return true;
    });
  }, [attendanceRecords, filteredStudentIds, timeFilter]);

// Helper validasi koordinat geografis
function isValidCoordinate(lat: any, lng: any): boolean {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  if (typeof lat === 'string' && lat.trim() === '') return false;
  if (typeof lng === 'string' && lng.trim() === '') return false;
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (isNaN(numLat) || isNaN(numLng) || !isFinite(numLat) || !isFinite(numLng)) return false;
  if (numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) return false;
  if (numLat === 0 && numLng === 0) return false;
  return true;
}

  // 4. Petakan data onsite dan remote ke dalam format marker peta
  const mapMarkers = useMemo((): MapMarkerData[] => {
    // A. Marker Lokasi Onsite PKL (Sesuai database, 1 marker per lokasi)
    const onsiteMarkers: MapMarkerData[] = [];
    filteredLocations.forEach((loc) => {
      if (isValidCoordinate(loc.latitude, loc.longitude)) {
        onsiteMarkers.push({
          id: `onsite_${loc.id}`,
          type: 'onsite',
          latitude: Number(loc.latitude),
          longitude: Number(loc.longitude),
          name: loc.name,
        });
      }
    });

    // B. Marker Absen Remote (Sesuai titik koordinat check-in & check-out murid)
    const remoteMarkers: MapMarkerData[] = [];
    
    filteredAttendance.forEach((record) => {
      const student = students.find((s) => s.id === record.studentId);
      if (!student) return;

      const studentLoc = student.locationId ? locations.find((l) => l.id === student.locationId) : null;
      const isRemote = !studentLoc || studentLoc.type === 'remote';

      // Hanya proses jika siswa bertipe remote
      if (!isRemote) return;

      // Marker Check-in (Masuk)
      if (isValidCoordinate(record.checkInLat, record.checkInLng)) {
        remoteMarkers.push({
          id: `remote_in_${record.id}`,
          type: 'remote_check_in',
          latitude: Number(record.checkInLat),
          longitude: Number(record.checkInLng),
          name: student.fullName,
          details: {
            studentName: student.fullName,
            time: record.checkInTime,
            date: record.date,
            status: record.status,
          },
        });
      }

      // Marker Check-out (Pulang)
      if (isValidCoordinate(record.checkOutLat, record.checkOutLng)) {
        remoteMarkers.push({
          id: `remote_out_${record.id}`,
          type: 'remote_check_out',
          latitude: Number(record.checkOutLat),
          longitude: Number(record.checkOutLng),
          name: student.fullName,
          details: {
            studentName: student.fullName,
            time: record.checkOutTime,
            date: record.date,
            status: record.status,
          },
        });
      }
    });

    return [...onsiteMarkers, ...remoteMarkers];
  }, [filteredLocations, filteredAttendance, students, locations]);

  // Statistik untuk monitoring
  const stats = useMemo(() => {
    const onsiteCount = filteredLocations.length;
    
    // Hitung absensi remote unik
    const remoteRecordIds = new Set();
    filteredAttendance.forEach((record) => {
      const student = students.find((s) => s.id === record.studentId);
      if (!student) return;
      const studentLoc = student.locationId ? locations.find((l) => l.id === student.locationId) : null;
      if (!studentLoc || studentLoc.type === 'remote') {
        remoteRecordIds.add(record.id);
      }
    });

    const activeStudents = filteredStudents.length;

    return {
      onsiteCount,
      remoteCount: remoteRecordIds.size,
      activeStudents,
    };
  }, [filteredLocations, filteredAttendance, filteredStudents, students, locations]);

  // Daftar absensi remote terpantau untuk tabel ringkasan
  const remoteAttendanceList = useMemo(() => {
    return filteredAttendance
      .filter((record) => {
        const student = students.find((s) => s.id === record.studentId);
        if (!student) return false;
        const studentLoc = student.locationId ? locations.find((l) => l.id === student.locationId) : null;
        return !studentLoc || studentLoc.type === 'remote';
      })
      .map((record) => {
        const student = students.find((s) => s.id === record.studentId);
        return {
          record,
          student,
        };
      });
  }, [filteredAttendance, students, locations]);

  return (
    <Card className="p-6">
      <div className="space-y-6">
        {/* Header dan Filter Control */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border pb-4">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Monitoring Absensi Peta</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Pantau absensi onsite dan remote siswa secara real-time</p>
          </div>

          <div className="flex flex-wrap gap-3">
            {/* Filter Waktu */}
            <div className="w-40">
              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="bg-white">
                  <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Pilih Waktu" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Hari Ini</SelectItem>
                  <SelectItem value="week">Minggu Ini</SelectItem>
                  <SelectItem value="month">Bulan Ini</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Filter Guru Pembimbing */}
            <div className="w-56">
              <Select value={supervisorFilter} onValueChange={setSupervisorFilter}>
                <SelectTrigger className="bg-white">
                  <Shield className="h-4 w-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Pilih Pembimbing" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Guru Pembimbing</SelectItem>
                  {supervisors.map((sup) => (
                    <SelectItem key={sup.id} value={sup.id}>
                      {sup.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Ringkasan Statistik */}
        {isLoading ? (
          <div className="flex justify-center py-4"><Spinner /></div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            <Card className="p-4 bg-primary/5/40 border-blue-100/50 flex items-center gap-3">
              <div className="p-2.5 bg-primary text-primary-foreground text-white rounded-xl">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-primary/80 tracking-wider">Lokasi Onsite PKL</p>
                <p className="text-xl font-bold text-blue-900">{stats.onsiteCount}</p>
              </div>
            </Card>

            <Card className="p-4 bg-emerald-50/40 border-emerald-100/50 flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500 text-white rounded-xl">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-emerald-700/80 tracking-wider">Siswa Remote Absen</p>
                <p className="text-xl font-bold text-emerald-900">{stats.remoteCount}</p>
              </div>
            </Card>

            <Card className="p-4 bg-muted/40 border-border flex items-center gap-3">
              <div className="p-2.5 bg-muted-foreground text-white rounded-xl">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-foreground/90 tracking-wider">Total Siswa Aktif</p>
                <p className="text-xl font-bold text-foreground">{stats.activeStudents}</p>
              </div>
            </Card>
          </div>
        )}

        {/* Leaflet Map */}
        {!isLoading && (
          <LeafletMap markers={mapMarkers} />
        )}

        {/* Ringkasan Absensi Remote */}
        <div className="pt-4 border-t border-border">
          <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
            Detail Absensi Remote Terpantau
          </h4>

          {isLoading ? (
            <div className="flex justify-center py-6"><Spinner /></div>
          ) : remoteAttendanceList.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6 bg-muted/40 rounded-xl border border-dashed border-border">
              Tidak ada data absensi remote terpantau untuk periode/pembimbing terpilih
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/40 text-muted-foreground border-b border-border">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                    <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                    <th className="py-2.5 px-3 font-semibold">Waktu Masuk</th>
                    <th className="py-2.5 px-3 font-semibold">Waktu Pulang</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {remoteAttendanceList.map(({ record, student }) => (
                    <tr key={record.id} className="hover:bg-muted/40/50">
                      <td className="py-2.5 px-3 font-medium text-foreground">{student?.fullName}</td>
                      <td className="py-2.5 px-3 text-muted-foreground font-mono">{record.date}</td>
                      <td className="py-2.5 px-3 text-muted-foreground font-mono">{formatTime(record.checkInTime)}</td>
                      <td className="py-2.5 px-3 text-muted-foreground font-mono">{formatTime(record.checkOutTime)}</td>
                      <td className="py-2.5 px-3">
                        <Badge className={
                          record.status === 'on_time'
                            ? 'bg-green-50 text-green-700 hover:bg-green-50 border-green-100 shadow-none'
                            : record.status === 'late'
                            ? 'bg-yellow-50 text-yellow-700 hover:bg-yellow-50 border-yellow-100 shadow-none'
                            : 'bg-orange-50 text-orange-700 hover:bg-orange-50 border-orange-100 shadow-none'
                        }>
                          {record.status === 'on_time' ? 'Tepat Waktu' : record.status === 'late' ? 'Terlambat' : 'Belum Checkout'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
