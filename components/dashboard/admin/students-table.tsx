'use client';

import { useState, useMemo, useEffect } from 'react';
import { getStudents, getAllLocations, getAdmins } from '@/lib/api';
import { getStudentSupervisorsMapping, StudentSupervisorMap } from '@/lib/api-monitoring';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, Plus, ScanFace, Pencil, Calendar } from 'lucide-react';
import { User, Location } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';
import { Button } from '@/components/ui/button';
import { StudentForm } from './student-form';
import { FaceRegistrationDialog } from './face-registration-dialog';
import { ManualAttendanceDialog } from './manual-attendance-dialog';
import { useAuth } from '@/hooks/useAuth';

export function StudentsTable() {
  const [students, setStudents] = useState<User[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  const [supervisorsMap, setSupervisorsMap] = useState<StudentSupervisorMap[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState<string>('all');
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<User | null>(null);
  
  const { user: currentUser } = useAuth();
  const [isFaceDialogOpen, setIsFaceDialogOpen] = useState(false);
  const [isManualAttendanceOpen, setIsManualAttendanceOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setIsLoading(true);
    const fetchData = async () => {
      const fetchedStudents = await getStudents();
      const fetchedLocations = await getAllLocations();
      const fetchedAdmins = await getAdmins();
      const fetchedMap = await getStudentSupervisorsMapping();
      setStudents(fetchedStudents);
      setLocations(fetchedLocations);
      setSupervisors(fetchedAdmins);
      setSupervisorsMap(fetchedMap);
      setIsLoading(false);
    };
    fetchData();
  }, [refreshKey]);

  const filteredStudents = useMemo(() => {
    return students.filter(student => {
      const matchSearch =
        student.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (student.nis || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchClass = filterClass === 'all' || !filterClass || student.class === filterClass;
      return matchSearch && matchClass;
    });
  }, [students, searchQuery, filterClass]);

  const classes = Array.from(new Set(students.map(s => s.class).filter(Boolean)));

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Daftar Siswa</h2>
            <Button 
              onClick={() => {
                setEditStudent(null);
                setIsFormOpen(true);
              }} 
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-white font-medium"
            >
              <Plus className="h-4 w-4 mr-2" /> Tambah Siswa
            </Button>
          </div>

          {/* Search and Filter */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama atau NIS..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterClass} onValueChange={setFilterClass}>
              <SelectTrigger>
                <SelectValue placeholder="Filter Kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelas</SelectItem>
                {classes.map((cls) => (
                  <SelectItem key={cls as string} value={cls as string}>
                    {cls as string}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex justify-center p-8"><CatLoader size="sm" label="Memuat siswa..." /></div>
        ) : filteredStudents.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Tidak ada siswa ditemukan</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40">
                <tr>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Nama</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">NIS</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Kelas</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Lokasi PKL</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Guru Pembimbing</th>
                  <th className="text-right py-3 px-4 font-medium text-foreground/90">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => {
                  const location = locations.find(l => l.id === student.locationId);
                  
                  const studentMap = supervisorsMap.find(m => m.studentUserId === student.id);
                  const studentSupervisorIds = studentMap ? studentMap.supervisorUserIds : [];
                  const studentSupervisors = supervisors.filter(s => studentSupervisorIds.includes(s.id));
                  const supervisorNames = studentSupervisors.length > 0
                    ? studentSupervisors.map(s => s.fullName).join(', ')
                    : '-';
                  
                  const isMyStudent = currentUser?.id ? studentSupervisorIds.includes(currentUser.id) : false;
                  
                  return (
                    <tr key={student.id} className="border-b border-border hover:bg-muted/40">
                      <td className="py-3 px-4 font-medium text-foreground">{student.fullName}</td>
                      <td className="py-3 px-4 text-muted-foreground">{student.nis}</td>
                      <td className="py-3 px-4 text-muted-foreground">{student.class}</td>
                      <td className="py-3 px-4 text-muted-foreground">{location?.name || '-'}</td>
                      <td className="py-3 px-4 text-muted-foreground font-medium text-primary">{supervisorNames}</td>
                      <td className="py-3 px-4 text-right flex justify-end gap-2">
                        {currentUser?.role === 'admin' && isMyStudent && (
                          <Button 
                            variant="outline"
                            size="sm"
                            className="text-amber-600 border-amber-600 hover:bg-amber-50"
                            onClick={() => {
                              setSelectedStudent(student);
                              setIsManualAttendanceOpen(true);
                            }}
                          >
                            <Calendar className="h-4 w-4 mr-1.5" />
                            Absen Manual
                          </Button>
                        )}

                        <Button 
                          variant="outline"
                          size="sm"
                          className="text-primary border-blue-600 hover:bg-primary/5"
                          onClick={() => {
                            setEditStudent(student);
                            setIsFormOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4 mr-1.5" />
                          Edit
                        </Button>
                        
                        <Button 
                          variant={student.faceDescriptor ? "outline" : "default"}
                          size="sm"
                          className={student.faceDescriptor ? "text-green-600 border-green-600 hover:bg-green-50" : "bg-primary hover:bg-primary/90 text-primary-foreground text-white"}
                          onClick={() => {
                            setSelectedStudent(student);
                            setIsFaceDialogOpen(true);
                          }}
                        >
                          <ScanFace className="h-4 w-4 mr-2" />
                          {student.faceDescriptor ? 'Update Face ID' : 'Set Face ID'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <StudentForm 
        isOpen={isFormOpen} 
        onClose={() => {
          setIsFormOpen(false);
          setEditStudent(null);
        }} 
        student={editStudent}
        onSuccess={() => setRefreshKey(prev => prev + 1)} 
      />

      <FaceRegistrationDialog
        isOpen={isFaceDialogOpen}
        onClose={() => {
          setIsFaceDialogOpen(false);
          setSelectedStudent(null);
        }}
        student={selectedStudent}
        onSuccess={() => setRefreshKey(prev => prev + 1)}
      />

      <ManualAttendanceDialog
        isOpen={isManualAttendanceOpen}
        onClose={() => {
          setIsManualAttendanceOpen(false);
          setSelectedStudent(null);
        }}
        student={selectedStudent}
        onSuccess={() => setRefreshKey(prev => prev + 1)}
      />
    </Card>
  );
}
