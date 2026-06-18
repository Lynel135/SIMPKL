'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { supabase } from '@/lib/supabase/client';
import { getAllLocations } from '@/lib/api';
import { getStudentSupervisors } from '@/lib/api-monitoring';
import { Location, User as AppUser } from '@/lib/types';
import { Teacher } from '@/lib/types-monitoring';
import { toast } from 'sonner';
import { User, Mail, Shield, Key, AlertCircle, CheckCircle, GraduationCap, MapPin } from 'lucide-react';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  
  // States for student info
  const [locationName, setLocationName] = useState<string>('Memuat...');
  const [studentSupervisors, setStudentSupervisors] = useState<Teacher[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // States for change password form
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    if (user.role === 'student') {
      setIsLoadingDetails(true);
      Promise.all([
        getAllLocations(),
        getStudentSupervisors(user.id)
      ]).then(([locations, supervisors]) => {
        // Find student location
        const loc = locations.find(l => l.id === user.locationId);
        setLocationName(loc ? loc.name : 'Belum Ditentukan');
        setStudentSupervisors(supervisors);
      }).catch(err => {
        console.error('Error loading profile details:', err);
        setLocationName('Gagal memuat');
      }).finally(() => {
        setIsLoadingDetails(false);
      });
    }
  }, [user]);

  if (!user) return null;

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'super_admin': return 'Super Admin';
      case 'admin': return 'Guru Pembimbing';
      case 'student': return 'Siswa Magang';
      default: return role;
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Validations
    if (!newPassword || !confirmPassword) {
      setErrorMsg('Semua field password wajib diisi.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('Password baru harus minimal 6 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    setIsUpdating(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      setSuccessMsg('Password Anda berhasil diperbarui!');
      toast.success('Password berhasil diperbarui!');
      setNewPassword('');
      setConfirmPassword('');
      
      // Refresh context user data just in case
      await refreshUser();
    } catch (err: any) {
      console.error('Error updating password:', err);
      setErrorMsg(err.message || 'Gagal mengubah password. Silakan coba kembali.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
          <User className="h-6 w-6 text-blue-600" />
          Profil Saya
        </h2>
        <p className="text-sm text-gray-500 mt-1">Kelola detail akun Anda dan perbarui password keamanan Anda</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Profile Card & Info */}
        <div className="md:col-span-2 space-y-6">
          <Card className="border border-gray-200 dark:border-gray-800 shadow-md">
            <CardHeader className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-800 pb-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 font-extrabold text-2xl border-2 border-blue-500">
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <CardTitle className="text-lg font-bold">{user.fullName}</CardTitle>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-250 dark:border-blue-800 capitalize">
                    {getRoleLabel(user.role)}
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              
              {/* General Account Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-gray-400 font-semibold block">Email</span>
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <Mail className="h-4 w-4 text-gray-400" />
                    <span>{user.email}</span>
                  </div>
                </div>
                
                <div className="space-y-1">
                  <span className="text-xs text-gray-400 font-semibold block">Peran Sistem</span>
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <Shield className="h-4 w-4 text-gray-400" />
                    <span>{getRoleLabel(user.role)}</span>
                  </div>
                </div>

                {user.role === 'student' && (
                  <>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 font-semibold block">Nomor Induk Siswa (NIS)</span>
                      <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <GraduationCap className="h-4 w-4 text-gray-400" />
                        <span>{user.nis || '---'}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 font-semibold block">Kelas</span>
                      <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <GraduationCap className="h-4 w-4 text-gray-400" />
                        <span>{user.class || '---'}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Student specific internship and advisors info */}
              {user.role === 'student' && (
                <div className="mt-6 pt-6 border-t border-gray-150 dark:border-gray-800 space-y-4">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100">Informasi Pelaksanaan PKL</h4>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 font-semibold block">Lokasi Magang</span>
                      <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <MapPin className="h-4 w-4 text-gray-400" />
                        <span>{isLoadingDetails ? 'Memuat lokasi...' : locationName}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 font-semibold block">Guru Pembimbing PKL</span>
                      <div className="text-sm text-gray-700 dark:text-gray-300">
                        {isLoadingDetails ? (
                          <span className="text-gray-400">Memuat pembimbing...</span>
                        ) : studentSupervisors.length > 0 ? (
                          <div className="flex flex-col gap-1.5 mt-1">
                            {studentSupervisors.map((teacher) => (
                              <div key={teacher.id} className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded px-2.5 py-1 text-xs flex items-center justify-between">
                                <span className="font-semibold text-gray-850 dark:text-gray-250">{teacher.fullName}</span>
                                <span className="text-gray-400 font-normal">{teacher.email}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-500 italic text-xs">Belum ada pembimbing ditentukan</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </CardContent>
          </Card>
        </div>

        {/* Change Password Form */}
        <div className="md:col-span-1">
          <Card className="border border-gray-200 dark:border-gray-800 shadow-md">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Key className="h-4 w-4 text-blue-600" />
                Ubah Password
              </CardTitle>
              <CardDescription className="text-xs">Ubah password akun login Anda di bawah</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                
                {errorMsg && (
                  <Alert variant="destructive" className="py-2.5">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
                  </Alert>
                )}

                {successMsg && (
                  <Alert className="bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900/50 py-2.5 text-green-700 dark:text-green-400">
                    <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                    <AlertDescription className="text-xs">{successMsg}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="newPassword" className="text-xs font-semibold">Password Baru</Label>
                  <Input 
                    id="newPassword"
                    type="password"
                    placeholder="Min. 6 karakter"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isUpdating}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-xs font-semibold">Konfirmasi Password Baru</Label>
                  <Input 
                    id="confirmPassword"
                    type="password"
                    placeholder="Ketik ulang password baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isUpdating}
                    required
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium cursor-pointer text-xs h-9"
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <>
                      <Spinner className="mr-1.5 h-4 w-4 animate-spin text-white" />
                      Memproses...
                    </>
                  ) : (
                    'Perbarui Password'
                  )}
                </Button>

              </form>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
