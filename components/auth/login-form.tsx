'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { DEMO_CREDENTIALS } from '@/lib/constants';

export function LoginForm() {
  const router = useRouter();
  const { login, user, isLoading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<'student' | 'admin' | 'super_admin'>('student');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Jika user sudah login (dari localStorage cache), redirect langsung ke dashboard
  // tanpa perlu menunggu Supabase — ini mencegah user terjebak di halaman login.
  useEffect(() => {
    // Tambahkan pengecekan !isLoading agar tidak bentrok dengan router.push di handleSubmit
    if (user && !authLoading && !isLoading) {
      console.log("[LoginForm] User detected in state, auto-redirecting to dashboard:", user.role);
      const destination = user.role === 'student' ? '/student' : user.role === 'admin' ? '/admin' : '/super-admin';
      router.replace(destination);
    }
  }, [user, authLoading, router, isLoading]);

  const handleSelectRole = (role: string) => {
    setSelectedRole(role as 'student' | 'admin' | 'super_admin');
    const cred = DEMO_CREDENTIALS[role as keyof typeof DEMO_CREDENTIALS];
    if (cred) {
      setEmail(cred.email);
      setPassword(cred.password);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[LoginForm] Attempting login for email:", email);
    setIsLoading(true);
    setError('');

    const result = await login(email, password);
    console.log("[LoginForm] Login result:", result);
    
    if (result.success) {
      // Redirect berdasarkan role dari database.
      // Gunakan router.push (bukan window.location) agar tidak terjadi hard reload
      // — profil sudah tersimpan di localStorage oleh AuthProvider.
      const userRole = result.role || selectedRole;
      console.log("[LoginForm] Login successful, redirecting for role:", userRole);
      const destination = userRole === 'student' ? '/student' : userRole === 'admin' ? '/admin' : '/super-admin';
      router.push(destination);
      // Jangan set isLoading(false) supaya tombol tetap "loading" saat pindah halaman.
    } else {
      console.log("[LoginForm] Login failed with error:", result.error);
      setError(result.error || 'Login gagal');
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm">
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Peran</label>
          <Select value={selectedRole} onValueChange={handleSelectRole}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="student">Siswa</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="super_admin">Super Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Email / Username
          </label>
          <Input
            id="email"
            type="email"
            placeholder="Masukkan email atau username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
          </label>
          <Input
            id="password"
            type="password"
            placeholder="Masukkan password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>

        <Button
          type="submit"
          className="w-full bg-blue-600 hover:bg-blue-700"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Spinner className="mr-2 h-4 w-4" />
              Sedang login...
            </>
          ) : (
            <>
              <span className="mr-2">→</span>
              Masuk
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
