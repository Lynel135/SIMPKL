'use client';

import { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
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
  isWithinCheckInWindow,
  getCurrentTimeString,
  getCurrentDateString,
  calculateDistance,
  isWithinRadius,
  determineAttendanceStatus,
  generateId,
} from '@/lib/helpers';
import {
  getAttendanceByStudentAndDate,
  addAttendance,
  getLocationById,
  getSetting,
} from '@/lib/api';
import { MapPin, Camera, Info } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CheckInModal({ isOpen, onClose, onSuccess }: CheckInModalProps) {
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
  
  const [attendanceType, setAttendanceType] = useState<'hadir' | 'izin' | 'sakit'>('hadir');
  const [reason, setReason] = useState('');
  
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setMessage('');
      setPhoto(null);
      setAttendanceType('hadir');
      setReason('');
      
      // Load face-api models if not loaded yet
      if (!isModelsLoaded) {
        Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
          faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
          faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
        ]).then(() => {
          setIsModelsLoaded(true);
        }).catch(err => {
          console.error("Error loading face models:", err);
          setError("Gagal memuat model pengenalan wajah. Pastikan model telah terunduh.");
        });
      }
    }
  }, [isOpen, isModelsLoaded]);

  // Get geolocation
  useEffect(() => {
    if (!isOpen || attendanceType !== 'hadir') return;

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
  }, [isOpen, attendanceType]);

  // Get current time and validate window
  useEffect(() => {
    if (!isOpen) return;

    const updateTime = () => {
      const time = getCurrentTimeString();
      setCurrentTime(time);
      setIsWithinWindow(isWithinCheckInWindow());
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);

    return () => clearInterval(interval);
  }, [isOpen]);

  // Validate location
  useEffect(() => {
    if (!user?.locationId || !latitude || !longitude || attendanceType !== 'hadir') return;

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
  }, [user?.locationId, latitude, longitude, attendanceType]);

  // Initialize camera
  useEffect(() => {
    if (!isOpen || attendanceType !== 'hadir') return;

    const startCamera = async () => {
      try {
        setError('');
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
  }, [isOpen, attendanceType]);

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
    if (!user) {
      setError('Data user tidak lengkap');
      return;
    }

    if (attendanceType === 'hadir') {
      if (!latitude || !longitude || !photo) {
        setError('Data lokasi atau foto tidak lengkap');
        return;
      }
      if (locationStatus === 'outside') {
        setError('Lokasi Anda di luar jangkauan lokasi PKL');
        return;
      }
      
      if (!isModelsLoaded) {
        setError('Sistem pengenalan wajah belum siap. Harap tunggu.');
        return;
      }
      
      if (!user.faceDescriptor) {
        setError('Data Face ID Anda belum terdaftar di sistem. Silakan hubungi Admin untuk meregistrasikan wajah Anda.');
        return;
      }
    } else {
      if (!reason.trim()) {
        setError('Keterangan alasan wajib diisi!');
        return;
      }
    }

    setIsLoading(true);

    try {
      // Check if already checked in today
      const today = getCurrentDateString();
      const existing = await getAttendanceByStudentAndDate(user.id, today);
      if (existing?.checkInTime) {
        setError('Anda sudah melakukan check-in hari ini');
        setIsLoading(false);
        return;
      }

      // Face ID Verification
      if (attendanceType === 'hadir' && photo && user.faceDescriptor) {
        setMessage('Memverifikasi wajah...');
        
        // Create an image element from the base64 photo
        const img = new Image();
        img.src = photo as string;
        await new Promise((resolve) => { img.onload = resolve; });
        
        const detection = await faceapi.detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptor();
          
        if (!detection) {
          setError('Wajah tidak terdeteksi di foto. Pastikan pencahayaan cukup dan wajah terlihat jelas.');
          setIsLoading(false);
          return;
        }
        
        const savedDescriptor = new Float32Array(user.faceDescriptor as number[]);
        const distance = faceapi.euclideanDistance(detection.descriptor, savedDescriptor);
        
        if (distance > 0.6) {
          setError('Verifikasi Gagal: Wajah tidak cocok dengan data terdaftar (Jarak: ' + distance.toFixed(2) + ').');
          setIsLoading(false);
          return;
        }
        
        setMessage('Verifikasi wajah berhasil!');
      }

      let finalStatus: string = attendanceType;
      
      if (attendanceType === 'hadir') {
        finalStatus = determineAttendanceStatus(getCurrentTimeString(), undefined, today);
      } else {
        const requireApproval = await getSetting('require_leave_approval');
        if (requireApproval === 'true') {
          finalStatus = attendanceType === 'izin' ? 'pending_izin' : 'pending_sakit';
        }
      }

      const attendance = {
        studentId: user.id,
        date: today,
        checkInTime: attendanceType === 'hadir' ? getCurrentTimeString() : undefined,
        checkInPhoto: attendanceType === 'hadir' ? (photo || undefined) : undefined,
        checkInLat: attendanceType === 'hadir' ? (latitude || undefined) : undefined,
        checkInLng: attendanceType === 'hadir' ? (longitude || undefined) : undefined,
        status: finalStatus as any,
        reason: attendanceType === 'hadir' ? undefined : reason,
      };

      await addAttendance(attendance);
      setPhoto(null);
      onSuccess();
      onClose();
    } catch (err) {
      setError('Gagal menyimpan check-in: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Check In</DialogTitle>
          <DialogDescription>Isi kehadiran Anda hari ini</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {message && attendanceType === 'hadir' && <Alert><AlertDescription>{message}</AlertDescription></Alert>}

          {/* Time Status */}
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Waktu: {currentTime}</p>
            <p className={`text-sm font-medium ${isWithinWindow ? 'text-green-600' : 'text-yellow-600'}`}>
              {isWithinWindow ? '✓ Tepat waktu (07:00 - 08:00)' : '⚠ Terlambat (di atas jam 08:00)'}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Tipe Kehadiran</Label>
            <RadioGroup
              value={attendanceType}
              onValueChange={(val: 'hadir' | 'izin' | 'sakit') => setAttendanceType(val)}
              className="flex space-x-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="hadir" id="r1" />
                <Label htmlFor="r1">Hadir</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="izin" id="r2" />
                <Label htmlFor="r2">Izin</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="sakit" id="r3" />
                <Label htmlFor="r3">Sakit</Label>
              </div>
            </RadioGroup>
          </div>

          {attendanceType === 'hadir' && (
            <>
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
                  <Button type="button" onClick={capturePhoto} className="w-full" variant="outline">
                    <Camera className="h-4 w-4 mr-2" />
                    Ambil Foto
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <img src={photo} alt="Captured" className="w-full h-64 rounded-lg object-cover" />
                  <Button type="button" onClick={() => setPhoto(null)} variant="outline" className="w-full">
                    Foto Ulang
                  </Button>
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" width={320} height={240} />
            </>
          )}

          {attendanceType !== 'hadir' && (
            <div className="space-y-4">
              <Alert className="bg-blue-50 text-blue-900 border-blue-200">
                <Info className="h-4 w-4 text-blue-600" />
                <AlertDescription>
                  Harap segera menghubungi guru pembimbing Anda untuk memberikan kabar secara langsung mengenai ketidakhadiran Anda.
                </AlertDescription>
              </Alert>
              <div className="space-y-2">
                <Label htmlFor="reason">Keterangan Alasan <span className="text-red-500">*</span></Label>
                <Textarea
                  id="reason"
                  placeholder="Jelaskan alasan izin / sakit Anda..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="min-h-[100px]"
                />
              </div>
            </div>
          )}

          {/* Submit Button */}
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={
              isLoading ||
              (attendanceType === 'hadir' && (!photo || locationStatus === 'outside')) ||
              (attendanceType !== 'hadir' && !reason.trim())
            }
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <>
                <Spinner className="mr-2 h-4 w-4" />
                Sedang memproses...
              </>
            ) : (
              'Konfirmasi Check In'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
