'use client';

import { LocationMap } from '@/components/dashboard/admin/location-map';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile } from '@/components/icons/brand-icon';
import { Map } from 'lucide-react';

export default function MapPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Peta Lokasi"
        description="Pantau lokasi siswa di lapangan"
        kicker="Geolokasi"
        icon={
          <IconTile tone="info">
            <Map className="h-5 w-5" />
          </IconTile>
        }
      />

      <LocationMap />
    </div>
  );
}
