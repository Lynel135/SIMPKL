'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { addLocation, updateLocation } from '@/lib/api';
import { Location } from '@/lib/types';
import { MapPin } from 'lucide-react';

interface LocationFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  location?: Location;
}

export function LocationForm({ isOpen, onClose, onSuccess, location }: LocationFormProps) {
  const [name, setName] = useState(location?.name || '');
  const [latitude, setLatitude] = useState(location?.latitude.toString() || '');
  const [longitude, setLongitude] = useState(location?.longitude.toString() || '');
  const [radius, setRadius] = useState(location?.radius.toString() || '500');
  const [type, setType] = useState<'onsite' | 'remote'>(location?.type || 'onsite');
  const [mapUrl, setMapUrl] = useState(location?.mapUrl || '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGetLocation = () => {
    setIsLoading(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude.toString());
          setLongitude(position.coords.longitude.toString());
          setIsLoading(false);
        },
        (error) => {
          setError('Gagal mendapatkan lokasi: ' + error.message);
          setIsLoading(false);
        }
      );
    } else {
      setError('Geolocation tidak didukung');
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name || (type === 'onsite' && (!latitude || !longitude || !radius))) {
      setError('Field yang dibutuhkan belum diisi');
      return;
    }

    setIsLoading(true);

    try {
      const locationData: Partial<Location> = {
        name,
        latitude: latitude ? parseFloat(latitude.replace(',', '.')) : 0,
        longitude: longitude ? parseFloat(longitude.replace(',', '.')) : 0,
        radius: radius ? parseInt(radius) : 0,
        mapUrl,
        type,
      };

      if (location) {
        await updateLocation(location.id, locationData);
      } else {
        await addLocation(locationData);
      }

      onSuccess();
      onClose();
      // Reset form
      setName('');
      setLatitude('');
      setLongitude('');
      setRadius('500');
      setType('onsite');
      setMapUrl('');
    } catch (err) {
      setError('Gagal menyimpan lokasi: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{location ? 'Edit Lokasi' : 'Tambah Lokasi Baru'}</DialogTitle>
          <DialogDescription>
            {location ? 'Ubah data lokasi PKL' : 'Tambahkan lokasi internship baru'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-medium text-gray-700">
              Nama Lokasi
            </label>
            <Input
              id="name"
              placeholder="e.g. PT. Digital Nusantara"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Tipe Lokasi</label>
            <Select value={type} onValueChange={(value) => setType(value as 'onsite' | 'remote')}>
              <SelectTrigger disabled={isLoading}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="onsite">Onsite (Memerlukan GPS)</SelectItem>
                <SelectItem value="remote">Remote (Tidak Perlu GPS)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type === 'onsite' && (
            <>
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200 flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-0.5 text-blue-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-blue-900">Koordinat Lokasi</p>
                  <p className="text-xs text-blue-700 mt-1">{latitude ? `${latitude}, ${longitude}` : 'Belum diisi'}</p>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleGetLocation}
                variant="outline"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Spinner className="mr-2 h-4 w-4" />
                    Mengambil lokasi...
                  </>
                ) : (
                  <>
                    <MapPin className="mr-2 h-4 w-4" />
                    Ambil Lokasi Saat Ini
                  </>
                )}
              </Button>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label htmlFor="latitude" className="text-sm font-medium text-gray-700">
                    Latitude
                  </label>
                  <Input
                    id="latitude"
                    type="number"
                    step="0.0001"
                    placeholder="-6.2088"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="longitude" className="text-sm font-medium text-gray-700">
                    Longitude
                  </label>
                  <Input
                    id="longitude"
                    type="number"
                    step="0.0001"
                    placeholder="106.8456"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="radius" className="text-sm font-medium text-gray-700">
                  Radius (meter)
                </label>
                <Input
                  id="radius"
                  type="number"
                  placeholder="500"
                  value={radius}
                  onChange={(e) => setRadius(e.target.value)}
                  required
                  disabled={isLoading}
                />
              </div>
            </>
          )}

          <div className="space-y-2">
            <label htmlFor="mapUrl" className="text-sm font-medium text-gray-700">
              URL Google Maps (opsional)
            </label>
            <Input
              id="mapUrl"
              type="url"
              placeholder="https://maps.google.com/..."
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" disabled={isLoading} className="flex-1 bg-blue-600 hover:bg-blue-700">
              {isLoading ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" />
                  Menyimpan...
                </>
              ) : (
                location ? 'Update' : 'Tambah'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
