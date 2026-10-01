'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';

export function LoginForm() {
  const router = useRouter();
  const { login, user, isLoading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      const userRole = result.role;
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
          <label htmlFor="email" className="text-sm font-semibold text-foreground">
            Email / Username
          </label>
          <Input
            id="email"
            type="email"
            placeholder="nama@sekolah.sch.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
            className="h-10 rounded-xl"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="text-sm font-semibold text-foreground">
            Password
          </label>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
            className="h-10 rounded-xl"
          />
        </div>

        <Button
          type="submit"
          className="w-full h-10 rounded-xl font-bold cursor-pointer"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Spinner className="mr-2 h-4 w-4" />
              Sedang login...
            </>
          ) : (
            'Masuk'
          )}
        </Button>
      </form>
    </div>
  );
}
