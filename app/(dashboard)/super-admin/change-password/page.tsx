'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile } from '@/components/icons/brand-icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';
import { getAllUsers } from '@/lib/api';
import { changeUserPasswordByAdmin } from '@/app/actions/auth';
import { toast } from 'sonner';
import { User, Key, Search, Shield, Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function SuperAdminChangePasswordPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Redirection guard for super admin
  useEffect(() => {
    if (!isLoading && (!user || user.role !== 'super_admin')) {
      router.push('/');
    }
  }, [user, isLoading, router]);

  // Load all users
  useEffect(() => {
    if (!user || user.role !== 'super_admin') return;

    setIsLoadingUsers(true);
    getAllUsers()
      .then((data) => {
        // Sort users alphabetically
        const sorted = [...data].sort((a, b) => a.fullName.localeCompare(b.fullName));
        setAllUsers(sorted);
        setFilteredUsers(sorted);
      })
      .catch((err) => {
        console.error('Failed to load users:', err);
        toast.error('Gagal memuat daftar pengguna.');
      })
      .finally(() => {
        setIsLoadingUsers(false);
      });
  }, [user]);

  // Search filter
  useEffect(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) {
      setFilteredUsers(allUsers);
      return;
    }

    const filtered = allUsers.filter((u) => 
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.nis && u.nis.toLowerCase().includes(q))
    );
    setFilteredUsers(filtered);
  }, [searchQuery, allUsers]);

  if (isLoading || !user || user.role !== 'super_admin') {
    return (
      <CatLoader label="Memuat..." fullScreen />
    );
  }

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

    if (!selectedUser) {
      setErrorMsg('Pilih pengguna terlebih dahulu.');
      return;
    }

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
      const res = await changeUserPasswordByAdmin(selectedUser.id, newPassword);

      if (!res.success) {
        throw new Error(res.error || 'Gagal mengubah password.');
      }

      setSuccessMsg(`Password untuk ${selectedUser.fullName} berhasil diperbarui!`);
      toast.success(`Password ${selectedUser.fullName} diperbarui!`);
      setNewPassword('');
      setConfirmPassword('');
      setSelectedUser(null);
      setSearchQuery('');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal memperbarui password user.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader title="Kelola Password Pengguna" description="Ganti password akun Siswa, Guru Pembimbing, atau Admin lainnya" kicker="Keamanan" icon={<IconTile tone="brand"><Key className="h-5 w-5" /></IconTile>} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* User Selection Card */}
        <div className="md:col-span-1 space-y-4">
          <Card className="border border-border shadow-md rounded-2xl min-h-[340px] lg:h-[520px] flex flex-col">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-bold">Pilih Pengguna</CardTitle>
              <CardDescription>Cari akun yang ingin diubah</CardDescription>
              <div className="relative mt-2">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari nama, email, NIS..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-9 text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-0 scrollbar-thin">
              {isLoadingUsers ? (
                <div className="flex justify-center p-8"><CatLoader size="sm" label="Memuat..." /></div>
              ) : filteredUsers.length === 0 ? (
                <p className="text-xs text-muted-foreground dark:text-muted-foreground text-center py-8">Pengguna tidak ditemukan</p>
              ) : (
                <div className="divide-y dark:divide-gray-800">
                  {filteredUsers.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => {
                        setSelectedUser(u);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className={`w-full text-left p-3 hover:bg-muted/60 transition-colors flex flex-col gap-0.5 ${
                        selectedUser?.id === u.id ? 'bg-primary/5 dark:bg-blue-900/10 border-l-4 border-primary' : ''
                      }`}
                    >
                      <span className="font-semibold text-xs text-foreground dark:text-foreground truncate">{u.fullName}</span>
                      <span className="text-[10px] text-muted-foreground truncate">{u.email}</span>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[9px] bg-muted/60 dark:bg-muted text-muted-foreground px-1.5 py-0.5 rounded capitalize">
                          {getRoleLabel(u.role)}
                        </span>
                        {u.role === 'student' && u.class && (
                          <span className="text-[9px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                            {u.class}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Change Password Form */}
        <div className="md:col-span-2">
          <Card className="border border-border shadow-md rounded-2xl min-h-[340px] lg:h-[520px]">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                Form Ubah Password
              </CardTitle>
              <CardDescription>
                {selectedUser 
                  ? `Mengubah password untuk akun ${selectedUser.fullName}`
                  : 'Silakan pilih pengguna di panel sebelah kiri terlebih dahulu'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {errorMsg && <Alert variant="destructive" className="mb-4"><AlertDescription>{errorMsg}</AlertDescription></Alert>}
              {successMsg && (
                <Alert className="mb-4 bg-green-50 border-green-200">
                  <AlertDescription className="text-green-800 font-medium">{successMsg}</AlertDescription>
                </Alert>
              )}

              {selectedUser ? (
                <form onSubmit={handlePasswordChange} className="space-y-4">
                  {/* Selected User Quick Info */}
                  <div className="p-3 bg-muted/40 rounded-lg flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-foreground dark:text-muted-foreground">{selectedUser.fullName}</p>
                      <p className="text-[10px] text-muted-foreground">{selectedUser.email}</p>
                    </div>
                    <span className="text-[10px] font-bold text-primary">
                      {getRoleLabel(selectedUser.role).toUpperCase()}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="new-password">Password Baru</Label>
                    <div className="relative">
                      <Input
                        id="new-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Minimal 6 karakter"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        disabled={isUpdating}
                        required
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-muted-foreground hover:text-muted-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Konfirmasi Password Baru</Label>
                    <Input
                      id="confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Ulangi password baru"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={isUpdating}
                      required
                    />
                  </div>

                  <Button type="submit" disabled={isUpdating} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-white font-bold cursor-pointer pt-2">
                    {isUpdating ? (
                      <>
                        <Spinner className="mr-2 h-4 w-4" />
                        Memproses...
                      </>
                    ) : (
                      'Perbarui Password User'
                    )}
                  </Button>
                </form>
              ) : (
                <div className="h-[250px] flex flex-col items-center justify-center border border-dashed rounded-lg p-6 bg-muted/50 dark:bg-card/10">
                  <Key className="h-10 w-10 text-muted-foreground/70 mb-2 animate-bounce" />
                  <p className="text-sm font-medium text-muted-foreground">Belum ada pengguna terpilih</p>
                  <p className="text-xs text-muted-foreground mt-1">Pilih salah satu user di sebelah kiri untuk memulai penggantian password.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
