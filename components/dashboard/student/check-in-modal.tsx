'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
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
  isWithinRadius,
  determineAttendanceStatus,
} from '@/lib/helpers';
import {
  getAttendanceByStudentAndDate,
  addAttendance,
  getLocationById,
  getSetting,
} from '@/lib/api';
import { MapPin, Camera, Info, CheckCircle2, XCircle } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  loadFaceModel,
  detectFace,
  extractFaceDescriptor,
  compareFaceDescriptors,
  enhanceLowLightFrame,
} from '@/lib/face-detection';

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CheckInModal({ isOpen, onClose, onSuccess }: CheckInModalProps) {
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [isModelReady, setIsModelReady] = useState(false);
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

  // Load TF model
  useEffect(() => {
    if (!isOpen || isModelReady || isModelLoading) return;
    setIsModelLoading(true);
    loadFaceModel()
      .then(() => setIsModelReady(true))
      .catch(() => setError('Gagal memuat model AI deteksi wajah. Coba refresh halaman.'))
      .finally(() => setIsModelLoading(false));
  }, [isOpen, isModelReady, isModelLoading]);

  // Reset state saat dibuka
  useEffect(() => {
    if (isOpen) {
      setError('');
      setMessage('');
      setPhoto(null);
      setAttendanceType('hadir');
      setReason('');
    }
  }, [isOpen]);

  // Geolocation
  useEffect(() => {
    if (!isOpen || attendanceType !== 'hadir') return;
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
      },
      (err) => setError('Gagal mendapatkan lokasi: ' + err.message)
    );
  }, [isOpen, attendanceType]);

  // Timer
  useEffect(() => {
    if (!isOpen) return;
    const updateTime = () => {
      setCurrentTime(getCurrentTimeString());
      setIsWithinWindow(isWithinCheckInWindow());
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Validasi lokasi
  useEffect(() => {
    if (!user?.locationId || !latitude || !longitude || attendanceType !== 'hadir') return;
    getLocationById(user.locationId)
      .then((loc) => {
        if (!loc) { setLocationStatus('outside'); return; }
        if (loc.type === 'remote') { setLocationStatus('within'); return; }
        const ok = isWithinRadius(latitude, longitude, loc.latitude, loc.longitude, loc.radius);
        setLocationStatus(ok ? 'within' : 'outside');
      })
      .catch(() => setLocationStatus('outside'));
  }, [user?.locationId, latitude, longitude, attendanceType]);

  // Kamera
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!isOpen || attendanceType !== 'hadir') {
      stopCamera();
      return;
    }
    const startCamera = async () => {
      try {
        setError('');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
        });
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (err) {
        setError('Gagal mengakses kamera: ' + (err instanceof Error ? err.message : 'Unknown error'));
      }
    };
    startCamera();
    return stopCamera;
  }, [isOpen, attendanceType, stopCamera]);

  // Ambil foto dari video
  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0);
    const imageData = canvas.toDataURL('image/jpeg', 0.9);
    setPhoto(imageData);
  }, []);

  const handleSubmit = async () => {
    if (!user) { setError('Data user tidak lengkap'); return; }

    if (attendanceType !== 'hadir') {
      if (!reason.trim()) { setError('Keterangan alasan wajib diisi!'); return; }
    } else {
      if (!latitude || !longitude) { setError('Lokasi belum tersedia'); return; }
      if (!photo) { setError('Foto belum diambil'); return; }
      if (locationStatus === 'outside') { setError('Lokasi Anda di luar jangkauan lokasi PKL'); return; }
      if (!isModelReady) { setError('Model AI belum siap, harap tunggu...'); return; }
      if (!user.faceDescriptor) {
        setError('Face ID belum terdaftar. Hubungi Admin untuk registrasi wajah.');
        return;
      }
    }

    setIsLoading(true);
    try {
      const today = getCurrentDateString();
      const existing = await getAttendanceByStudentAndDate(user.id, today);
      if (existing?.checkInTime) { setError('Anda sudah check-in hari ini'); setIsLoading(false); return; }

      // Verifikasi wajah dengan TensorFlow BlazeFace
      if (attendanceType === 'hadir' && photo && user.faceDescriptor) {
        setMessage('Memverifikasi wajah...');

        if (!canvasRef.current) { setError('Canvas tidak tersedia'); setIsLoading(false); return; }

        // Enhance cahaya rendah
        const enhancedCanvas = enhanceLowLightFrame(canvasRef.current);

        // Deteksi wajah
        const detection = await detectFace(enhancedCanvas);
        if (!detection.detected) {
          setError('Wajah tidak terdeteksi. Pastikan pencahayaan cukup dan wajah terlihat jelas.');
          setIsLoading(false);
          return;
        }

        if (detection.confidence < 0.7) {
          setError(`Deteksi wajah kurang meyakinkan (${(detection.confidence * 100).toFixed(0)}%). Coba pencahayaan lebih baik.`);
          setIsLoading(false);
          return;
        }

        // Ekstrak descriptor dari wajah yang terdeteksi
        const currentDescriptor = await extractFaceDescriptor(enhancedCanvas);
        if (!currentDescriptor) {
          setError('Gagal mengekstrak data wajah. Coba lagi dengan pencahayaan lebih baik.');
          setIsLoading(false);
          return;
        }

        // Bandingkan dengan descriptor tersimpan
        const savedDescriptor = new Float32Array(user.faceDescriptor as number[]);
        const distance = compareFaceDescriptors(currentDescriptor, savedDescriptor);

        // Threshold: jarak < 0.5 = cocok
        if (distance > 0.5) {
          setError(`Verifikasi wajah gagal. Wajah tidak cocok (jarak: ${distance.toFixed(2)}). Pastikan wajah Anda terlihat jelas.`);
          setIsLoading(false);
          return;
        }

        setMessage(`Verifikasi berhasil! ✓ (confidence: ${(detection.confidence * 100).toFixed(0)}%)`);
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

      await addAttendance({
        studentId: user.id,
        date: today,
        checkInTime: attendanceType === 'hadir' ? getCurrentTimeString() : undefined,
        checkInPhoto: attendanceType === 'hadir' ? (photo ?? undefined) : undefined,
        checkInLat: attendanceType === 'hadir' ? (latitude ?? undefined) : undefined,
        checkInLng: attendanceType === 'hadir' ? (longitude ?? undefined) : undefined,
        status: finalStatus as any,
        reason: attendanceType !== 'hadir' ? reason : undefined,
      });

      stopCamera();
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
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isLoading) { stopCamera(); onClose(); } }}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Check In</DialogTitle>
          <DialogDescription>Isi kehadiran Anda hari ini</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {message && !error && <Alert className="bg-green-50 border-green-200 text-green-800"><AlertDescription>{message}</AlertDescription></Alert>}

          {/* Status Model AI */}
          {attendanceType === 'hadir' && (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              {isModelLoading ? (
                <><Spinner className="h-3 w-3" /><span>Memuat model AI deteksi wajah...</span></>
              ) : isModelReady ? (
                <><CheckCircle2 className="h-3 w-3 text-green-500" /><span className="text-green-600">Model AI siap</span></>
              ) : null}
            </div>
          )}

          {/* Status Waktu */}
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Waktu: {currentTime}</p>
            <p className={`text-sm font-medium ${isWithinWindow ? 'text-green-600' : 'text-yellow-600'}`}>
              {isWithinWindow ? '✓ Tepat waktu (07:00 - 08:00)' : '⚠ Terlambat (di atas jam 08:00)'}
            </p>
          </div>

          {/* Tipe Kehadiran */}
          <div className="space-y-2">
            <Label>Tipe Kehadiran</Label>
            <RadioGroup
              value={attendanceType}
              onValueChange={(val: 'hadir' | 'izin' | 'sakit') => { setAttendanceType(val); setPhoto(null); setError(''); }}
              className="flex space-x-4"
            >
              {(['hadir', 'izin', 'sakit'] as const).map((val, i) => (
                <div key={val} className="flex items-center space-x-2">
                  <RadioGroupItem value={val} id={`r${i}`} />
                  <Label htmlFor={`r${i}`} className="capitalize">{val}</Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {attendanceType === 'hadir' && (
            <>
              {/* Status Lokasi */}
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

              {/* Kamera / Preview */}
              {!photo ? (
                <div className="space-y-3">
                  <div className="relative">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-64 bg-black rounded-lg object-cover"
                    />
                    <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                      TensorFlow BlazeFace
                    </div>
                  </div>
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
              <canvas ref={canvasRef} className="hidden" />
            </>
          )}

          {attendanceType !== 'hadir' && (
            <div className="space-y-4">
              <Alert className="bg-blue-50 text-blue-900 border-blue-200">
                <Info className="h-4 w-4 text-blue-600" />
                <AlertDescription>
                  Harap segera menghubungi guru pembimbing Anda untuk memberikan kabar mengenai ketidakhadiran Anda.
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

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={
              isLoading ||
              isModelLoading ||
              (attendanceType === 'hadir' && (!photo || locationStatus === 'outside')) ||
              (attendanceType !== 'hadir' && !reason.trim())
            }
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <><Spinner className="mr-2 h-4 w-4" /> Memproses...</>
            ) : 'Konfirmasi Check In'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
