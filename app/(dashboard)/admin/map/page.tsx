'use client';

import { LocationMap } from '@/components/dashboard/admin/location-map';

export default function MapPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Peta Lokasi</h2>
        <p className="text-gray-600 mt-1">Pantau lokasi siswa di lapangan</p>
      </div>

      <LocationMap />
    </div>
  );
}
