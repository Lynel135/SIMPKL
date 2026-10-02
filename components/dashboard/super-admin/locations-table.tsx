'use client';

import { useState, useEffect } from 'react';
import { getAllLocations, deleteLocation } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LocationForm } from './location-form';
import { Location } from '@/lib/types';
import { Edit, Trash2, Plus, MapPin } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';

export function LocationsTable() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | undefined>();
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setIsLoading(true);
    getAllLocations()
      .then(data => {
        setLocations(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error("Gagal memuat lokasi:", err);
        alert("Gagal memuat data lokasi: " + err.message);
        setIsLoading(false);
      });
  }, [refreshKey]);

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleEdit = (location: Location) => {
    setEditingLocation(location);
    setFormOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Yakin ingin menghapus lokasi ini?')) {
      await deleteLocation(id);
      handleRefresh();
    }
  };

  const handleFormClose = () => {
    setFormOpen(false);
    setEditingLocation(undefined);
  };

  const handleFormSuccess = () => {
    handleRefresh();
    handleFormClose();
  };

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Kelola Lokasi PKL</h2>
          <Button
            onClick={() => {
              setEditingLocation(undefined);
              setFormOpen(true);
            }}
            className="bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Plus className="h-4 w-4 mr-2" />
            Tambah Lokasi
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center p-8"><CatLoader size="sm" label="Memuat lokasi..." /></div>
        ) : locations.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Belum ada lokasi</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {locations.map((location) => (
              <div
                key={location.id}
                className="p-4 border border-border rounded-lg hover:shadow-md transition-shadow"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-foreground">{location.name}</h3>
                      <p className={`text-xs inline-block mt-1 px-2 py-1 rounded ${
                        location.type === 'onsite'
                          ? 'bg-primary/10 text-blue-800'
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {location.type === 'onsite' ? 'Onsite' : 'Remote'}
                      </p>
                    </div>
                  </div>

                  {location.type === 'onsite' && (
                    <>
                      <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0 text-muted-foreground" />
                        <div>
                          <p>{location.latitude?.toFixed(4) ?? '-'}, {location.longitude?.toFixed(4) ?? '-'}</p>
                          <p>Radius: {location.radius}m</p>
                        </div>
                      </div>
                    </>
                  )}

                  {location.mapUrl && (
                    <a
                      href={location.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline"
                    >
                      Buka di Google Maps
                    </a>
                  )}

                  <div className="flex gap-2 pt-2 border-t border-border">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(location)}
                      className="flex-1"
                    >
                      <Edit className="h-4 w-4 mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(location.id)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <LocationForm
        isOpen={formOpen}
        onClose={handleFormClose}
        onSuccess={handleFormSuccess}
        location={editingLocation}
      />
    </Card>
  );
}
