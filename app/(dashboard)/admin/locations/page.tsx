'use client';

import { LocationsTable } from '@/components/dashboard/super-admin/locations-table';

export default function AdminLocationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Kelola Lokasi PKL</h2>
        <p className="text-muted-foreground mt-1">Kelola lokasi internship dan koordinat GPS</p>
      </div>

      <LocationsTable />
    </div>
  );
}
