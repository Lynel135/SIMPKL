import { LoginForm } from '@/components/auth/login-form';
import { FileText } from 'lucide-react';

export default function LoginPage() {
  return (
    <>
      <div className="text-center space-y-2">
        <div className="flex justify-center mb-4">
          <div className="bg-blue-600 text-white p-3 rounded-lg">
            <FileText className="h-8 w-8" />
          </div>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">SIMPKL</h1>
        <p className="text-gray-600 dark:text-gray-400">Sistem Absensi Magang Siswa</p>
      </div>

      <LoginForm />
    </>
  );
}
