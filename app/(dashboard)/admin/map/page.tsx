'use client';

import { LocationMap } from '@/components/dashboard/admin/location-map';

export default function MapPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Peta Lokasi</h2>
        <p className="text-muted-foreground mt-1">Pantau lokasi siswa di lapangan</p>
      </div>

      <LocationMap />
    </div>
  );
}
