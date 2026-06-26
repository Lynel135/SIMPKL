'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/lib/supabase/client';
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
  const [latitude, setLatitude] = useState(location?.latitude !== undefined ? String(location.latitude) : '');
  const [longitude, setLongitude] = useState(location?.longitude !== undefined ? String(location.longitude) : '');
  const [radius, setRadius] = useState(location?.radius.toString() || '500');
  const [type, setType] = useState<'onsite' | 'remote'>(location?.type || 'onsite');
  const [mapUrl, setMapUrl] = useState(location?.mapUrl || '');
  const [isLoading, setIsLoading] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [loadingState, setLoadingState] = useState('');
  const [error, setError] = useState('');

  const handlePasteCoordinate = (e: React.ClipboardEvent<HTMLInputElement>, field: 'lat' | 'lng') => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    
    // Normalisasi semua jenis tanda strip/minus (En dash, Em dash, Minus sign, dll) menjadi minus standar keyboard
    const normalizedText = pastedText.replace(/[−–—‒―]/g, '-');
    
    // Deteksi pola "lat, lng" dari Google Maps (mendukung titik atau koma sebagai desimal)
    const match = normalizedText.match(/(-?\d+[.,]\d+)[\s,;]+(-?\d+[.,]\d+)/);
    
    if (match) {
      const cleanLat = match[1].replace(/,/g, '.');
      const cleanLng = match[2].replace(/,/g, '.');
      setLatitude(cleanLat);
      setLongitude(cleanLng);
      return;
    }

    // Pembersihan standar untuk satu nilai
    const cleaned = normalizedText.replace(/,/g, '.').replace(/[^0-9.-]/g, '');
    if (field === 'lat') setLatitude(cleaned);
    else setLongitude(cleaned);
  };

  // Sinkronisasi data ke form saat location berubah (untuk fitur Edit)
  useEffect(() => {
    if (isOpen) {
      if (location) {
        setName(location.name || '');
        setLatitude(location.latitude !== undefined ? String(location.latitude) : '');
        setLongitude(location.longitude !== undefined ? String(location.longitude) : '');
        setRadius(location.radius !== undefined ? String(location.radius) : '500');
        setType(location.type || 'onsite');
        setMapUrl(location.mapUrl || '');
} else {
        // Reset form saat Tambah Baru
        setName('');
        setLatitude('');
        setLongitude('');
        setRadius('500');
        setType('onsite');
        setMapUrl('');
      }
      setError('');
      setLoadingState('');
    }
  }, [isOpen, location]);

  const handleGetLocation = () => {
    setIsGettingLocation(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude.toString());
          setLongitude(position.coords.longitude.toString());
          setIsGettingLocation(false);
        },
        (error) => {
          setError('Gagal mendapatkan lokasi: ' + error.message);
          setIsGettingLocation(false);
        }
      );
    } else {
      setError('Geolocation tidak didukung');
      setIsGettingLocation(false);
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
    setLoadingState('Memvalidasi data...');

    try {
      const parsedLat = parseFloat(latitude);
      const parsedLng = parseFloat(longitude);

      if (type === 'onsite') {
        if (parsedLat === 0 && parsedLng === 0) {
          setError('Koordinat tidak boleh bernilai persis 0. Mohon ambil lokasi yang benar.');
          setIsLoading(false);
          setLoadingState('');
          return;
        }
        if (isNaN(parsedLat) || parsedLat > 90 || parsedLat < -90) {
          setError('Nilai Latitude tidak valid (harus angka antara -90 dan 90). Pastikan Anda tidak terbalik dengan Longitude.');
          setIsLoading(false);
          setLoadingState('');
          return;
        }
        if (isNaN(parsedLng) || parsedLng > 180 || parsedLng < -180) {
          setError('Nilai Longitude tidak valid (harus angka antara -180 dan 180).');
          setIsLoading(false);
          setLoadingState('');
          return;
        }
      }

      const locationData: Partial<Location> = {
        name,
        latitude: parsedLat,
        longitude: parsedLng,
        radius: parseInt(radius),
        mapUrl,
        type,
      };

      setLoadingState('Mengirim data ke database...');
      
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      let response;
      if (location) {
        response = await fetch(`/api/v1/locations?id=${location.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(locationData),
        });
      } else {
        response = await fetch('/api/v1/locations', {
          method: 'POST',
          headers,
          body: JSON.stringify(locationData),
        });
      }

      const json = await response.json();
      if (json.status === 'success' || response.ok) {
        setLoadingState('Berhasil disimpan!');
        onSuccess();
        onClose();
        setName('');
        setLatitude('');
        setLongitude('');
        setRadius('500');
        setType('onsite');
        setMapUrl('');
      } else {
        setError('Gagal menyimpan lokasi: ' + (json.message || 'Unknown error'));
      }
    } catch (err) {
      console.error("DEBUG ERROR:", err);
      alert('Terjadi kesalahan koneksi ke server.');
      setError('Gagal menyimpan lokasi: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
      setLoadingState('');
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

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
                disabled={isLoading || isGettingLocation}
              >
                {isGettingLocation ? (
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
                    type="text"
                    step="any"
                    required
                    placeholder="-6.2088"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    onPaste={(e) => handlePasteCoordinate(e, 'lat')}
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="longitude" className="text-sm font-medium text-gray-700">
                    Longitude
                  </label>
                  <Input
                    id="longitude"
                    type="text"
                    step="any"
                    required
                    placeholder="106.8456"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    onPaste={(e) => handlePasteCoordinate(e, 'lng')}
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
                  min="50"
                  step="10"
                  required
                  placeholder="500"
                  value={radius}
                  onChange={(e) => setRadius(e.target.value)}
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
                  {loadingState || 'Menyimpan...'}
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
