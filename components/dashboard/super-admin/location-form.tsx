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
  const [latitude, setLatitude] = useState(
    location?.latitude != null ? String(location.latitude) : ''
  );
  const [longitude, setLongitude] = useState(
    location?.longitude != null ? String(location.longitude) : ''
  );
  const [radius, setRadius] = useState(
    location?.radius != null ? String(location.radius) : '500'
  );
  const [type, setType] = useState<'onsite' | 'remote'>(location?.type || 'onsite');
  const [mapUrl, setMapUrl] = useState(location?.mapUrl || '');
  const [customCheckInTime, setCustomCheckInTime] = useState(location?.customCheckInTime || '');
  const [customCheckOutTime, setCustomCheckOutTime] = useState(location?.customCheckOutTime || '');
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
        setLatitude(location.latitude != null ? String(location.latitude) : '');
        setLongitude(location.longitude != null ? String(location.longitude) : '');
        setRadius(location.radius != null ? String(location.radius) : '500');
        setType(location.type || 'onsite');
        setMapUrl(location.mapUrl || '');
        setCustomCheckInTime(location.customCheckInTime || '');
        setCustomCheckOutTime(location.customCheckOutTime || '');
      } else {
        // Reset form saat Tambah Baru
        setName('');
        setLatitude('');
        setLongitude('');
        setRadius('500');
        setType('onsite');
        setMapUrl('');
        setCustomCheckInTime('');
        setCustomCheckOutTime('');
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

    // Validasi field wajib
    if (!name.trim()) {
      setError('Nama lokasi wajib diisi.');
      return;
    }

    // Untuk onsite: lat, lng, radius wajib dan harus valid
    if (type === 'onsite') {
      if (!latitude || !longitude || !radius) {
        setError('Latitude, Longitude, dan Radius wajib diisi untuk lokasi Onsite.');
        return;
      }

      const parsedLat = parseFloat(latitude);
      const parsedLng = parseFloat(longitude);
      const parsedRadius = parseInt(radius);

      if (isNaN(parsedLat) || parsedLat > 90 || parsedLat < -90) {
        setError('Nilai Latitude tidak valid (harus angka antara -90 dan 90).');
        return;
      }
      if (isNaN(parsedLng) || parsedLng > 180 || parsedLng < -180) {
        setError('Nilai Longitude tidak valid (harus angka antara -180 dan 180).');
        return;
      }
      if (parsedLat === 0 && parsedLng === 0) {
        setError('Koordinat tidak boleh bernilai persis 0,0. Pastikan koordinat benar.');
        return;
      }
      if (isNaN(parsedRadius) || parsedRadius < 10) {
        setError('Radius minimal 10 meter.');
        return;
      }
    }

    setIsLoading(true);
    setLoadingState('Memvalidasi data...');

    try {
      // Bangun payload berdasarkan tipe lokasi
      // Untuk remote: lat/lng/radius dikirim 0 (sentinel) karena DB has NOT NULL constraint
      const locationData: Partial<Location> =
        type === 'onsite'
          ? {
              name: name.trim(),
              latitude: parseFloat(latitude),
              longitude: parseFloat(longitude),
              radius: parseInt(radius),
              mapUrl: mapUrl.trim() || undefined,
              type,
              customCheckInTime: customCheckInTime.trim() || null,
              customCheckOutTime: customCheckOutTime.trim() || null,
            }
          : {
              name: name.trim(),
              latitude: 0,   // sentinel — DB NOT NULL, tidak digunakan untuk remote
              longitude: 0,  // sentinel — DB NOT NULL, tidak digunakan untuk remote
              radius: 0,     // sentinel — DB NOT NULL, tidak digunakan untuk remote
              mapUrl: mapUrl.trim() || undefined,
              type,
              customCheckInTime: customCheckInTime.trim() || null,
              customCheckOutTime: customCheckOutTime.trim() || null,
            };

      setLoadingState('Mengirim data ke database...');

      if (location) {
        await updateLocation(location.id, locationData);
      } else {
        await addLocation(locationData);
      }

      setLoadingState('Berhasil disimpan!');
      onSuccess();
      onClose();

    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[LocationForm] Error:', msg);
      setError('Gagal menyimpan lokasi: ' + msg);
    } finally {
      setIsLoading(false);
      setLoadingState('');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{location ? 'Edit Lokasi' : 'Tambah Lokasi Baru'}</DialogTitle>
          <DialogDescription>
            {location ? 'Ubah data lokasi PKL' : 'Tambahkan lokasi internship baru'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-medium text-foreground/90">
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
            <label className="text-sm font-medium text-foreground/90">Tipe Lokasi</label>
            <Select
              value={type}
              onValueChange={(value) => {
                setType(value as 'onsite' | 'remote');
                // Reset koordinat saat pindah ke remote
                if (value === 'remote') {
                  setLatitude('');
                  setLongitude('');
                  setRadius('500');
                }
                setError('');
              }}
            >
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
              <div className="p-3 bg-primary/5 rounded-lg border border-primary/25 flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-blue-900">Koordinat Lokasi</p>
                  <p className="text-xs text-primary mt-1">{latitude ? `${latitude}, ${longitude}` : 'Belum diisi'}</p>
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
                  <label htmlFor="latitude" className="text-sm font-medium text-foreground/90">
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
                  <label htmlFor="longitude" className="text-sm font-medium text-foreground/90">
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
                <label htmlFor="radius" className="text-sm font-medium text-foreground/90">
                  Radius (meter)
                </label>
                <Input
                  id="radius"
                  type="number"
                  min="10"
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

          {type === 'remote' && (
            <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
              <p className="text-sm font-medium text-emerald-900">Lokasi Remote</p>
              <p className="text-xs text-emerald-700 mt-1">
                Tidak memerlukan validasi koordinat GPS. Siswa dapat check-in dari mana saja.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="mapUrl" className="text-sm font-medium text-foreground/90">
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

          <div className="grid grid-cols-2 gap-3 border border-border dark:border-border rounded-lg p-3 bg-muted/40/50 dark:bg-card/25">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Jam Masuk Kustom Lokasi</label>
              <Input
                type="time"
                value={customCheckInTime}
                onChange={(e) => setCustomCheckInTime(e.target.value)}
                disabled={isLoading}
                className="h-8 text-xs bg-white dark:bg-background"
              />
              <p className="text-[10px] text-muted-foreground">Default: 08:00</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Jam Pulang Kustom Lokasi</label>
              <Input
                type="time"
                value={customCheckOutTime}
                onChange={(e) => setCustomCheckOutTime(e.target.value)}
                disabled={isLoading}
                className="h-8 text-xs bg-white dark:bg-background"
              />
              <p className="text-[10px] text-muted-foreground">Default: 14:15</p>
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" disabled={isLoading} className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground">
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
