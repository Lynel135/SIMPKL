'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
  isWithinCheckOutWindow, isWithinLateCheckOutWindow, isCheckOutAllowed,
  getCurrentTimeString, getCurrentDateString,
  isWithinRadius, determineAttendanceStatus, getUserTimeWindows, timeToMinutes,
} from '@/lib/helpers';
import {
  getAttendanceByStudentAndDate, updateAttendance, getLocationById,
  updateUserFaceDescriptor,
} from '@/lib/api';
import { MapPin, Camera, CheckCircle2 } from 'lucide-react';
import {
  loadFaceModel, detectFace, extractFaceDescriptor,
  compareFaceDescriptors, enhanceLowLightFrame, DESCRIPTOR_LENGTH,
  FACE_MATCH_THRESHOLD,
} from '@/lib/face-detection';

interface CheckOutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  checkInTime?: string;
}

export function CheckOutModal({ isOpen, onClose, onSuccess, checkInTime }: CheckOutModalProps) {
  const { user } = useAuth();
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [devices,          setDevices]          = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isLoading,      setIsLoading]      = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [isModelReady,   setIsModelReady]   = useState(false);
  const [error,          setError]          = useState('');
  const [message,        setMessage]        = useState('');
  const [latitude,       setLatitude]       = useState<number | null>(null);
  const [longitude,      setLongitude]      = useState<number | null>(null);
  const [photo,          setPhoto]          = useState<string | null>(null);
  const [currentTime,    setCurrentTime]    = useState('');
  const [isOnTime,       setIsOnTime]       = useState(false);
  const [isLate,         setIsLate]         = useState(false);
  const [locationStatus, setLocationStatus] = useState<'checking' | 'within' | 'outside'>('checking');

  // Setting: apakah Face ID terdaftar wajib dicocokkan
  const [requireFaceId,  setRequireFaceId]  = useState(false);

  // State pembimbing adaptif sementara (disimpan setelah verifikasi capture berhasil)
  const [tempFaceUpdate, setTempFaceUpdate] = useState<{ currentDesc: Float32Array; matchedIndex: number } | null>(null);

  // ── Load TF model ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || isModelReady || isModelLoading) return;
    setIsModelLoading(true);
    loadFaceModel()
      .then(() => setIsModelReady(true))
      .catch(() => setError('Gagal memuat model AI. Coba refresh halaman.'))
      .finally(() => setIsModelLoading(false));
  }, [isOpen, isModelReady, isModelLoading]);

  // ── Reset saat dibuka ─────────────────────────────────────────────────────
  useEffect(() => {
    if (isOpen) {
      setError(''); setMessage(''); setPhoto(null); setTempFaceUpdate(null);
      setLocationStatus('checking'); setLatitude(null); setLongitude(null);
      // Ambil setting require_face_id saat modal dibuka
      import('@/lib/api').then(({ getSetting }) => {
        getSetting('require_face_id').then((val) => {
          setRequireFaceId(val === 'true');
        }).catch(() => setRequireFaceId(false));
      });
    }
  }, [isOpen]);

  // ── Geolocation ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    navigator.geolocation?.getCurrentPosition(
      (p) => { setLatitude(p.coords.latitude); setLongitude(p.coords.longitude); },
      (e) => setError('Gagal mendapatkan lokasi: ' + e.message)
    );
  }, [isOpen]);

  // ── Timer ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    const tick = () => {
      setCurrentTime(getCurrentTimeString());
      setIsOnTime(isWithinCheckOutWindow(user));
      setIsLate(isWithinLateCheckOutWindow(user));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isOpen, user]);

  // ── Validasi lokasi ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!user?.locationId || !latitude || !longitude) return;
    getLocationById(user.locationId).then((loc) => {
      if (!loc)                  { setLocationStatus('outside'); return; }
      if (loc.type === 'remote') { setLocationStatus('within');  return; }
      // Guard: jika lokasi onsite tapi koordinat null (data tidak konsisten), anggap di luar
      if (loc.latitude == null || loc.longitude == null || loc.radius == null) {
        setLocationStatus('outside');
        return;
      }
      const ok = isWithinRadius(latitude, longitude, loc.latitude, loc.longitude, loc.radius);
      setLocationStatus(ok ? 'within' : 'outside');
    }).catch(() => setLocationStatus('outside'));
  }, [user?.locationId, latitude, longitude]);

  // ── Kamera ────────────────────────────────────────────────────────────────
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!isOpen) { stopCamera(); return; }

    if (typeof window === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Kamera tidak didukung di browser ini atau koneksi tidak aman (HTTPS).');
      return;
    }

    let active = true;

    const constraints: MediaStreamConstraints = {
      video: selectedDeviceId 
        ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
        : { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
    };

    navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
      if (!active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch((e) => console.error("Error playing video:", e));
      }

      // Query available camera devices once permission is granted
      navigator.mediaDevices.enumerateDevices().then((deviceInfos) => {
        if (!active) return;
        const videoDevices = deviceInfos.filter(d => d.kind === 'videoinput');
        setDevices(videoDevices);
        
        // Auto-select the active track's deviceId if not set
        const activeTrack = stream.getVideoTracks()[0];
        const activeSettings = activeTrack?.getSettings();
        if (activeSettings?.deviceId && !selectedDeviceId) {
          setSelectedDeviceId(activeSettings.deviceId);
        }
      }).catch(console.error);

    }).catch((err) => setError('Gagal akses kamera: ' + err.message));

    return () => {
      active = false;
      stopCamera();
    };
  }, [isOpen, selectedDeviceId, stopCamera]);

  // ── Ambil foto (Sekaligus Verifikasi Wajah Instan) ───────────────────────
  const capturePhoto = useCallback(async () => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    setIsLoading(true);
    setError('');
    setMessage('Menganalisis wajah...');
    setPhoto(null);
    setTempFaceUpdate(null);

    try {
      canvas.width  = video.videoWidth  || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0);
      const capturedPhoto = canvas.toDataURL('image/jpeg', 0.9);

      // Verifikasi wajah langsung dari canvas
      const enhanced = enhanceLowLightFrame(canvas);

      // 1. Deteksi wajah (wajib minimal 70% confidence)
      const detection = await detectFace(enhanced);
      if (!detection.detected) {
        throw new Error('Wajah tidak terdeteksi. Pastikan pencahayaan cukup dan wajah terlihat jelas di kamera.');
      }
      if (detection.confidence < 0.7) {
        throw new Error(`Deteksi wajah kurang yakin (${(detection.confidence * 100).toFixed(0)}%). Minimal 70% — foto ulang dengan cahaya lebih baik.`);
      }

      // 2. Jika requireFaceId = true -> Pencocokan Face ID terdaftar
      if (requireFaceId) {
        if (!user?.faceDescriptor) {
          throw new Error('Face ID belum terdaftar. Hubungi Admin untuk registrasi wajah.');
        }

        const saved = user.faceDescriptor;
        const isMultiTemplate = Array.isArray(saved) && saved.length > 0 && Array.isArray(saved[0]);
        if (isMultiTemplate) {
          const templates = saved as number[][];
          if (templates.some(t => t.length !== DESCRIPTOR_LENGTH)) {
            throw new Error('Data Face ID tidak kompatibel. Minta Admin untuk registrasi ulang.');
          }
        } else {
          const flatSaved = saved as number[];
          if (flatSaved.length !== DESCRIPTOR_LENGTH) {
            throw new Error('Data Face ID lama tidak kompatibel. Minta Admin untuk registrasi ulang.');
          }
        }

        const currentDesc = await extractFaceDescriptor(enhanced);
        if (!currentDesc) {
          throw new Error('Gagal mengekstrak data wajah. Silakan coba lagi.');
        }

        const { distance: dist, matchedIndex } = compareFaceDescriptors(currentDesc, user.faceDescriptor);
        if (dist > FACE_MATCH_THRESHOLD) {
          throw new Error(`Verifikasi gagal — wajah tidak cocok (skor: ${dist.toFixed(3)}). Pastikan pencahayaan cukup.`);
        }

        setMessage(`✓ Wajah terverifikasi cocok! (skor: ${dist.toFixed(3)}, conf: ${(detection.confidence * 100).toFixed(0)}%)`);
        setTempFaceUpdate({ currentDesc, matchedIndex });
      } else {
        setMessage(`✓ Wajah terdeteksi (conf: ${(detection.confidence * 100).toFixed(0)}%)`);

        // Adaptive learning jika user punya descriptor
        if (user?.faceDescriptor) {
          const currentDesc = await extractFaceDescriptor(enhanced);
          if (currentDesc) {
            const { distance: dist, matchedIndex } = compareFaceDescriptors(currentDesc, user.faceDescriptor);
            if (dist <= FACE_MATCH_THRESHOLD) {
              setTempFaceUpdate({ currentDesc, matchedIndex });
            }
          }
        }
      }

      setPhoto(capturedPhoto);
    } catch (err: any) {
      setError(err.message || 'Gagal memproses wajah.');
      setPhoto(null);
    } finally {
      setIsLoading(false);
    }
  }, [user, requireFaceId]);

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!user) { setError('Data user tidak ditemukan.'); return; }
    if (!latitude || !longitude) { setError('Lokasi belum tersedia, harap tunggu.'); return; }
    if (!photo) { setError('Foto belum diambil.'); return; }
    if (locationStatus === 'outside') { setError('Lokasi Anda di luar jangkauan lokasi PKL.'); return; }

    // Validasi waktu — blokir jika siswa bukan tipe fleksibel dan waktu check-out sudah berakhir
    if (!user.isFlexible && !isCheckOutAllowed(user)) {
      setError('Waktu check-out sudah berakhir (batas akhir 22:00). Silakan hubungi admin.');
      return;
    }

    if (!isModelReady) { setError('Model AI belum siap, harap tunggu.'); return; }

    setIsLoading(true);
    try {
      const today    = getCurrentDateString();
      const existing = await getAttendanceByStudentAndDate(user.id, today);

      if (!existing) {
        setError('Tidak ada data check-in untuk hari ini.');
        setIsLoading(false);
        return;
      }
      if (existing.checkOutTime) {
        setError('Anda sudah melakukan check-out hari ini.');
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

      // Jalankan adaptive learning yang telah diverifikasi saat capture
      if (tempFaceUpdate) {
        try {
          const { currentDesc, matchedIndex } = tempFaceUpdate;
          let updatedFaceDescriptor = user.faceDescriptor;
          if (Array.isArray(updatedFaceDescriptor)) {
            const isMulti = Array.isArray(updatedFaceDescriptor[0]);
            if (isMulti) {
              const templates = [...updatedFaceDescriptor] as number[][];
              if (matchedIndex >= 0 && matchedIndex < templates.length) {
                const oldTemplate = templates[matchedIndex];
                const blended = oldTemplate.map((val, idx) => val * 0.9 + currentDesc[idx] * 0.1);
                const sumSq = blended.reduce((acc, val) => acc + val * val, 0);
                const norm = Math.sqrt(sumSq) || 1e-8;
                templates[matchedIndex] = blended.map(val => val / norm);
                updatedFaceDescriptor = templates;
              }
            } else {
              const oldTemplate = updatedFaceDescriptor as number[];
              const blended = oldTemplate.map((val, idx) => val * 0.9 + currentDesc[idx] * 0.1);
              const sumSq = blended.reduce((acc, val) => acc + val * val, 0);
              const norm = Math.sqrt(sumSq) || 1e-8;
              updatedFaceDescriptor = blended.map(val => val / norm);
            }
            updateUserFaceDescriptor(user.id, updatedFaceDescriptor).catch(err => {
              console.error('[AdaptiveLearning] Gagal memperbarui face descriptor:', err);
            });
          }
        } catch (adaptErr) {
          console.error('[AdaptiveLearning] Error:', adaptErr);
        }
      }

      // ── Simpan Check-Out ──────────────────────────────────────────────────
      const status = determineAttendanceStatus(existing.checkInTime, getCurrentTimeString(), today, user.isFlexible, user);

      await updateAttendance(existing.id, {
        checkOutTime:  getCurrentTimeString(),
        checkOutPhoto: photo ?? undefined,
        checkOutLat:   latitude,
        checkOutLng:   longitude,
        status,
      });

      stopCamera();
      setPhoto(null);
      setTempFaceUpdate(null);
      onSuccess();
      onClose();
    } catch (err) {
      setError('Gagal menyimpan check-out: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  // ── Hitung label status untuk tampilan minimalis ─────────────────────────
  const windows = getUserTimeWindows(user);
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = timeToMinutes(windows.checkOutStart);
  const endMinutes = timeToMinutes(windows.checkOutEnd);
  const lateEndMinutes = timeToMinutes(windows.checkOutLateEnd);

  const isEarly = currentMinutes < startMinutes;
  const isAfterLate = currentMinutes > lateEndMinutes;

  let checkOutWarning: string | null = null;
  if (!user?.isFlexible) {
    if (isEarly) {
      checkOutWarning = `⚠ Pulang Awal (Jam pulang: ${windows.checkOutStart})`;
    } else if (isLate) {
      checkOutWarning = `⚠ Terlambat Checkout (Batas tepat waktu: ${windows.checkOutEnd})`;
    } else if (isAfterLate || !isCheckOutAllowed(user)) {
      checkOutWarning = `✗ Di luar jam check-out (Batas akhir: ${windows.checkOutLateEnd})`;
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isLoading) { stopCamera(); onClose(); } }}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Check Out</DialogTitle>
          <DialogDescription>Verifikasi wajah dan lokasi untuk check-out</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error   && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {message && !error && (
            <Alert className="bg-green-50 border-green-200">
              <AlertDescription className="text-green-800 font-medium">{message}</AlertDescription>
            </Alert>
          )}

          {/* Status model AI */}
          <div className="flex items-center gap-2 text-xs text-gray-500">
            {isModelLoading
              ? <><Spinner className="h-3 w-3" /><span>Memuat model AI...</span></>
              : isModelReady
                ? <><CheckCircle2 className="h-3 w-3 text-green-500" /><span className="text-green-600 font-semibold">Model AI siap</span></>
                : null
            }
          </div>

          {/* Waktu check-in */}
          {checkInTime && (
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-700">Check-in: {checkInTime.slice(0, 5)}</p>
            </div>
          )}

          {/* Waktu sekarang + status jendela */}
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Waktu: {currentTime}</p>
            {user?.isFlexible && (
              <p className="text-sm font-semibold text-green-600">✓ Jam Kerja Fleksibel</p>
            )}
            {!user?.isFlexible && checkOutWarning && (
              <p className={`text-sm font-semibold ${
                checkOutWarning.startsWith('✗') ? 'text-red-600' : 'text-yellow-600'
              }`}>
                {checkOutWarning}
              </p>
            )}
          </div>

          {/* Lokasi */}
          <div className="p-3 bg-gray-50 rounded-lg flex items-start gap-2">
            <MapPin className={`h-5 w-5 mt-0.5 flex-shrink-0 ${
              locationStatus === 'within' ? 'text-green-600' :
              locationStatus === 'outside' ? 'text-red-600' : 'text-gray-400'
            }`} />
            <div>
              <p className="text-sm text-gray-600">Lokasi</p>
              <p className={`text-sm font-medium ${
                locationStatus === 'within'  ? 'text-green-600' :
                locationStatus === 'outside' ? 'text-red-600'   : 'text-gray-600'
              }`}>
                {locationStatus === 'checking' && 'Memeriksa lokasi...'}
                {locationStatus === 'within'   && '✓ Lokasi Valid'}
                {locationStatus === 'outside'  && '✗ Lokasi Tidak Valid'}
              </p>
            </div>
          </div>

          <div className={`space-y-3 ${photo ? "hidden" : "block"}`}>
            {devices.length > 1 && (
              <div className="space-y-1">
                <Label className="text-xs text-gray-500">Pilih Kamera</Label>
                <Select value={selectedDeviceId} onValueChange={setSelectedDeviceId}>
                  <SelectTrigger className="w-full text-xs h-8 bg-white">
                    <SelectValue placeholder="Pilih kamera..." />
                  </SelectTrigger>
                  <SelectContent>
                    {devices.map((device, idx) => (
                      <SelectItem key={device.deviceId} value={device.deviceId} className="text-xs">
                        {device.label || `Kamera ${idx + 1}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <video
              ref={videoRef} autoPlay playsInline muted
              className="w-full h-64 bg-black rounded-lg object-cover"
            />
            <Button 
              type="button" 
              onClick={capturePhoto} 
              disabled={isLoading || isModelLoading}
              className="w-full font-semibold cursor-pointer" 
              variant="outline"
            >
              {isLoading ? (
                <>
                  <Spinner className="mr-2 h-4 w-4 animate-spin text-blue-600" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4 mr-2" />Ambil Foto
                </>
              )}
            </Button>
          </div>

          {photo && (
            <div className="space-y-3">
              <img src={photo} alt="Captured" className="w-full h-64 rounded-lg object-cover border border-emerald-500" />
              <Button 
                type="button" 
                onClick={() => {
                  setPhoto(null);
                  setTempFaceUpdate(null);
                  setMessage('');
                  setError('');
                }} 
                variant="outline" 
                className="w-full cursor-pointer hover:bg-gray-100"
              >
                Foto Ulang
              </Button>
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" />

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={
              isLoading || isModelLoading ||
              !photo || locationStatus === 'outside' || (!user?.isFlexible && !isCheckOutAllowed(user))
            }
            className="w-full bg-blue-600 hover:bg-blue-700 font-bold cursor-pointer"
          >
            {isLoading ? <><Spinner className="mr-2 h-4 w-4" />Memproses...</> : 'Konfirmasi Check Out'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
