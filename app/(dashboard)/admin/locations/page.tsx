'use client';

import { LocationsTable } from '@/components/dashboard/super-admin/locations-table';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile } from '@/components/icons/brand-icon';
import { MapPin } from 'lucide-react';

export default function AdminLocationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelola Lokasi PKL"
        description="Kelola lokasi internship dan koordinat GPS"
        kicker="Instansi"
        icon={
          <IconTile tone="brand">
            <MapPin className="h-5 w-5" />
          </IconTile>
        }
      />

      <LocationsTable />
    </div>
  );
}
