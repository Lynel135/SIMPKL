'use client';

import { useAuth } from '@/hooks/useAuth';
import { formatDateIndonesian } from '@/lib/helpers';

export function Header() {
  const { user } = useAuth();

  const today = new Date();
  const dayName = today.toLocaleDateString('id-ID', { weekday: 'long' });
  const datePart = today.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const fullDate = `${dayName.charAt(0).toUpperCase() + dayName.slice(1)}, ${datePart}`;

  return (
    <div className="bg-white border-b border-gray-200 px-8 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {user?.role === 'student' ? 'Dashboard' : 'Admin Dashboard'}
          </h1>
          <p className="text-sm text-gray-600 mt-1">{fullDate}</p>
        </div>
      </div>
    </div>
  );
}
