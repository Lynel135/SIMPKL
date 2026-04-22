'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import {
  isWithinCheckOutWindow,
  getCurrentTimeString,
  getCurrentDateString,
  isWithinRadius,
  determineAttendanceStatus,
} from '@/lib/helpers';
import {
  getAttendanceByStudentAndDate,
  updateAttendance,
  getLocationById,
} from '@/lib/api';
import { MapPin, Camera } from 'lucide-react';

interface CheckOutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  checkInTime?: string;
}

export function CheckOutModal({
  isOpen,
  onClose,
  onSuccess,
  checkInTime,
}: CheckOutModalProps) {
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState('');
  const [isWithinWindow, setIsWithinWindow] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'checking' | 'within' | 'outside'>('checking');

  // Get geolocation
  useEffect(() => {
    if (!isOpen) return;

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude);
          setLongitude(position.coords.longitude);
          setMessage(`Lokasi ditemukan: ${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`);
        },
        (error) => {
          setError('Gagal mendapatkan lokasi: ' + error.message);
        }
      );
    }
  }, [isOpen]);

  // Get current time and validate window
  useEffect(() => {
    if (!isOpen) return;

    const updateTime = () => {
      const time = getCurrentTimeString();
      setCurrentTime(time);
      setIsWithinWindow(isWithinCheckOutWindow());
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);

    return () => clearInterval(interval);
  }, [isOpen]);

  // Validate location
  useEffect(() => {
    if (!user?.locationId || !latitude || !longitude) return;

    const checkLocation = async () => {
      try {
        const location = await getLocationById(user.locationId!);
        if (!location) {
          setLocationStatus('outside');
          return;
        }

        if (location.type === 'remote') {
          setLocationStatus('within');
          return;
        }

        const isWithin = isWithinRadius(latitude, longitude, location.latitude, location.longitude, location.radius);
        setLocationStatus(isWithin ? 'within' : 'outside');
      } catch (err) {
        setLocationStatus('outside');
      }
    };
    checkLocation();
  }, [user?.locationId, latitude, longitude]);

  // Initialize camera
  useEffect(() => {
    if (!isOpen) return;

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        setError('Gagal mengakses kamera: ' + (err instanceof Error ? err.message : 'Unknown error'));
      }
    };

    startCamera();

    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, [isOpen]);

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        context.drawImage(videoRef.current, 0, 0);
        const imageData = canvasRef.current.toDataURL('image/jpeg');
        setPhoto(imageData);
      }
    }
  };

  const handleSubmit = async () => {
    if (!user || !latitude || !longitude || !photo) {
      setError('Data tidak lengkap');
      return;
    }

    if (!isWithinWindow) {
      setError('Waktu check-out hanya tersedia pukul 16:00 - 16:30');
      return;
    }

    if (locationStatus === 'outside') {
      setError('Lokasi Anda di luar jangkauan lokasi PKL');
      return;
    }

    setIsLoading(true);

    try {
      const today = getCurrentDateString();
      const existing = await getAttendanceByStudentAndDate(user.id, today);

      if (!existing) {
        setError('Tidak ada data check-in untuk hari ini');
        setIsLoading(false);
        return;
      }

      if (existing.checkOutTime) {
        setError('Anda sudah melakukan check-out hari ini');
        setIsLoading(false);
        return;
      }

      // Jangan izinkan check-out jika statusnya izin/sakit/pending
      const leaveStatuses = ['izin', 'sakit', 'pending_izin', 'pending_sakit'];
      if (leaveStatuses.includes(existing.status)) {
        setError('Anda tidak perlu check-out karena status Anda hari ini: ' + existing.status.replace('_', ' ').toUpperCase());
        setIsLoading(false);
        return;
      }

      const status = determineAttendanceStatus(
        existing.checkInTime,
        getCurrentTimeString(),
        today
      );

      await updateAttendance(existing.id, {
        checkOutTime: getCurrentTimeString(),
        checkOutPhoto: photo || undefined,
        checkOutLat: latitude || undefined,
        checkOutLng: longitude || undefined,
        status,
      });

      setPhoto(null);
      onSuccess();
      onClose();
    } catch (err) {
      setError('Gagal menyimpan check-out: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Check Out</DialogTitle>
          <DialogDescription>Ambil foto dan validasi lokasi untuk check-out</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {message && <Alert><AlertDescription>{message}</AlertDescription></Alert>}

          {/* Check-in Time Display */}
          {checkInTime && (
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-700">
                Check-in: {checkInTime.slice(0, 5)}
              </p>
            </div>
          )}

          {/* Time Status */}
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Waktu: {currentTime}</p>
            <p className={`text-sm font-medium ${isWithinWindow ? 'text-green-600' : 'text-red-600'}`}>
              {isWithinWindow ? '✓ Dalam jam check-out (16:00 - 16:30)' : '✗ Di luar jam check-out'}
            </p>
          </div>

          {/* Location Status */}
          <div className="p-3 bg-gray-50 rounded-lg flex items-start gap-2">
            <MapPin className={`h-5 w-5 mt-0.5 flex-shrink-0 ${
              locationStatus === 'checking' ? 'text-gray-400' :
              locationStatus === 'within' ? 'text-green-600' : 'text-red-600'
            }`} />
            <div>
              <p className="text-sm text-gray-600">Lokasi</p>
              <p className={`text-sm font-medium ${
                locationStatus === 'within' ? 'text-green-600' :
                locationStatus === 'outside' ? 'text-red-600' : 'text-gray-600'
              }`}>
                {locationStatus === 'checking' && 'Memeriksa lokasi...'}
                {locationStatus === 'within' && '✓ Lokasi Valid'}
                {locationStatus === 'outside' && '✗ Lokasi Tidak Valid'}
              </p>
            </div>
          </div>

          {/* Camera Preview */}
          {!photo ? (
            <div className="space-y-3">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full h-64 bg-black rounded-lg object-cover"
              />
              <Button onClick={capturePhoto} className="w-full" variant="outline">
                <Camera className="h-4 w-4 mr-2" />
                Ambil Foto
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <img src={photo} alt="Captured" className="w-full h-64 rounded-lg object-cover" />
              <Button onClick={() => setPhoto(null)} variant="outline" className="w-full">
                Foto Ulang
              </Button>
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" width={320} height={240} />

          {/* Submit Button */}
          <Button
            onClick={handleSubmit}
            disabled={isLoading || !photo || !isWithinWindow || locationStatus === 'outside'}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <>
                <Spinner className="mr-2 h-4 w-4" />
                Sedang memproses...
              </>
            ) : (
              'Konfirmasi Check Out'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
