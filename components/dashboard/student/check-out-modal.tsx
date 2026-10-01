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
import { Location } from '@/lib/types';
import { compressPhoto } from '@/lib/image-compress';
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

  // Lokasi user loaded dari DB
  const [userLocation,   setUserLocation]   = useState<Location | null>(null);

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

  // ── Reset & Load Location saat dibuka ─────────────────────────────────────
  useEffect(() => {
    if (isOpen) {
      setError(''); setMessage(''); setPhoto(null); setTempFaceUpdate(null);
      setLocationStatus('checking'); setLatitude(null); setLongitude(null); setUserLocation(null);
      
      // Ambil setting require_face_id saat modal dibuka
      import('@/lib/api').then(({ getSetting }) => {
        getSetting('require_face_id').then((val) => {
          setRequireFaceId(val === 'true');
        }).catch(() => setRequireFaceId(false));
      });

      // Load location detail murid
      if (user?.locationId) {
        getLocationById(user.locationId).then(setUserLocation).catch(console.error);
      }
    }
  }, [isOpen, user?.locationId]);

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
      setIsOnTime(isWithinCheckOutWindow(user, userLocation));
      setIsLate(isWithinLateCheckOutWindow(user, userLocation));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isOpen, user, userLocation]);

  // ── Validasi lokasi ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!userLocation || !latitude || !longitude) return;
    const loc = userLocation;
    if (loc.type === 'remote') { setLocationStatus('within');  return; }
    // Guard: jika lokasi onsite tapi koordinat null (data tidak konsisten), anggap di luar
    if (loc.latitude == null || loc.longitude == null || loc.radius == null) {
      setLocationStatus('outside');
      return;
    }
    const ok = isWithinRadius(latitude, longitude, loc.latitude, loc.longitude, loc.radius);
    setLocationStatus(ok ? 'within' : 'outside');
  }, [userLocation, latitude, longitude]);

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

  // ── Ambil foto (Instan Tanpa Lag) ──────────────────────────────────────────
  const capturePhoto = useCallback(async () => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    try {
      canvas.width  = video.videoWidth  || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0);
      const rawPhoto = canvas.toDataURL('image/jpeg', 0.8);
      // Kompres otomatis ke max 99 KB
      const compressed = await compressPhoto(rawPhoto, 99);
      setPhoto(compressed);
      setError('');
      setMessage('');
    } catch (err: any) {
      setError('Gagal menangkap gambar dari kamera.');
    }
  }, []);

  // ── Submit & Verifikasi Wajah ─────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!user) { setError('Data user tidak ditemukan.'); return; }
    if (!latitude || !longitude) { setError('Lokasi belum tersedia, harap tunggu.'); return; }
    if (!photo) { setError('Foto belum diambil.'); return; }
    if (locationStatus === 'outside') { setError('Lokasi Anda di luar jangkauan lokasi PKL.'); return; }

    // Validasi waktu — blokir jika siswa bukan tipe fleksibel dan waktu check-out sudah berakhir
    if (!user.isFlexible && !isCheckOutAllowed(user, userLocation)) {
      setError('Waktu check-out sudah berakhir (batas akhir 22:00). Silakan hubungi admin.');
      return;
    }

    if (!isModelReady) { setError('Model AI belum siap, harap tunggu.'); return; }

    setIsLoading(true);
    setError('');
    setMessage('');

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

      let tempUpdate = null;

      // ── Verifikasi Wajah (Dilakukan saat submit konfirmasi) ──────────────────
      if (photo) {
        setMessage('Memverifikasi wajah...');

        const canvas = canvasRef.current;
        if (!canvas) { setError('Canvas tidak tersedia.'); setIsLoading(false); return; }

        const imgEl = new Image();
        imgEl.src = photo;
        await new Promise<void>((res) => { imgEl.onload = () => res(); });

        const photoCanvas = document.createElement('canvas');
        photoCanvas.width  = imgEl.naturalWidth  || canvas.width;
        photoCanvas.height = imgEl.naturalHeight || canvas.height;
        photoCanvas.getContext('2d')!.drawImage(imgEl, 0, 0);

        const enhanced = enhanceLowLightFrame(photoCanvas);

        // 1. Deteksi Wajah (confidence min 70%)
        const detection = await detectFace(enhanced);
        if (!detection.detected) {
          setError('Wajah tidak terdeteksi. Pastikan pencahayaan cukup dan wajah terlihat jelas di foto.');
          setIsLoading(false);
          return;
        }
        if (detection.confidence < 0.7) {
          setError(`Deteksi wajah kurang yakin (${(detection.confidence * 100).toFixed(0)}%). Minimal 70% — foto ulang dengan cahaya lebih baik.`);
          setIsLoading(false);
          return;
        }

        // 2. Jika requireFaceId = true -> Validasi descriptor wajah
        if (requireFaceId) {
          if (!user.faceDescriptor) {
            setError('Face ID belum terdaftar. Hubungi Admin untuk registrasi wajah.');
            setIsLoading(false);
            return;
          }

          const saved = user.faceDescriptor;
          const isMultiTemplate = Array.isArray(saved) && saved.length > 0 && Array.isArray(saved[0]);
          if (isMultiTemplate) {
            const templates = saved as number[][];
            if (templates.some(t => t.length !== DESCRIPTOR_LENGTH)) {
              setError('Data Face ID tidak kompatibel. Minta Admin untuk registrasi ulang.');
              setIsLoading(false);
              return;
            }
          } else {
            const flatSaved = saved as number[];
            if (flatSaved.length !== DESCRIPTOR_LENGTH) {
              setError('Data Face ID lama tidak kompatibel. Minta Admin untuk registrasi ulang.');
              setIsLoading(false);
              return;
            }
          }

          const currentDesc = await extractFaceDescriptor(enhanced);
          if (!currentDesc) {
            setError('Gagal mengekstrak data wajah. Coba foto ulang.');
            setIsLoading(false);
            return;
          }

          const { distance: dist, matchedIndex } = compareFaceDescriptors(currentDesc, user.faceDescriptor);
          if (dist > FACE_MATCH_THRESHOLD) {
            setError(`Verifikasi gagal — wajah tidak cocok (skor: ${dist.toFixed(3)}). Pastikan pencahayaan cukup.`);
            setIsLoading(false);
            return;
          }

          setMessage(`✓ Wajah cocok! (skor: ${dist.toFixed(3)})`);
          tempUpdate = { currentDesc, matchedIndex };
        } else {
          // Deteksi wajah saja jika require_face_id false
          setMessage(`✓ Wajah terdeteksi (conf: ${(detection.confidence * 100).toFixed(0)}%)`);

          if (user.faceDescriptor) {
            const currentDesc = await extractFaceDescriptor(enhanced);
            if (currentDesc) {
              const { distance: dist, matchedIndex } = compareFaceDescriptors(currentDesc, user.faceDescriptor);
              if (dist <= FACE_MATCH_THRESHOLD) {
                tempUpdate = { currentDesc, matchedIndex };
              }
            }
          }
        }
      }

      // Pembelajaran Adaptif
      if (tempUpdate) {
        try {
          const { currentDesc, matchedIndex } = tempUpdate;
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
      const status = determineAttendanceStatus(existing.checkInTime, getCurrentTimeString(), today, user.isFlexible, user, userLocation);

      // ── Upload ke ImageKit (Jika Ada Foto) ──────────────────────────────────
      let finalPhotoUrl = photo;
      
      if (finalPhotoUrl && finalPhotoUrl.startsWith('data:')) {
        try {
          // Kompres ulang sebelum upload untuk memastikan <= 99 KB
          setMessage('Mengompres foto...');
          finalPhotoUrl = await compressPhoto(finalPhotoUrl, 99);

          setMessage('Mengunggah foto check-out...');
          const authRes = await fetch('/api/imagekit-auth');
          if (!authRes.ok) throw new Error('Gagal memuat kredensial ImageKit');
          const authData = await authRes.json();
          
          const formData = new FormData();
          formData.append('file', finalPhotoUrl);
          formData.append('publicKey', authData.publicKey);
          formData.append('signature', authData.signature);
          formData.append('expire', authData.expire.toString());
          formData.append('token', authData.token);
          formData.append('fileName', `${user.id}_${today}.jpg`);
          formData.append('folder', '/absensi/foto_keluar/');

          const uploadRes = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
            method: 'POST',
            body: formData,
          });
          if (!uploadRes.ok) {
            const errDetail = await uploadRes.text();
            console.error('ImageKit upload error:', errDetail);
            throw new Error('Gagal mengunggah foto ke ImageKit');
          }
          const uploadData = await uploadRes.json();
          finalPhotoUrl = uploadData.url;
        } catch (uploadErr: any) {
          setError(uploadErr.message || 'Terjadi kesalahan saat unggah foto');
          setIsLoading(false);
          return;
        }
      }

      await updateAttendance(existing.id, {
        checkOutTime:  getCurrentTimeString(),
        checkOutPhoto: finalPhotoUrl ?? undefined,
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
  const windows = getUserTimeWindows(user, userLocation);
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
    } else if (isAfterLate || !isCheckOutAllowed(user, userLocation)) {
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
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {isModelLoading
              ? <><Spinner className="h-3 w-3" /><span>Memuat model AI...</span></>
              : isModelReady
                ? <><CheckCircle2 className="h-3 w-3 text-green-500" /><span className="text-green-600 font-semibold">Model AI siap</span></>
                : null
            }
          </div>

          {/* Waktu check-in */}
          {checkInTime && (
            <div className="p-3 bg-primary/5 rounded-lg border border-primary/25">
              <p className="text-sm text-primary">Check-in: {checkInTime.slice(0, 5)}</p>
            </div>
          )}

          {/* Waktu sekarang + status jendela */}
          <div className="p-3 bg-muted/40 rounded-lg">
            <p className="text-sm text-muted-foreground">Waktu: {currentTime}</p>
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
          <div className="p-3 bg-muted/40 rounded-lg flex items-start gap-2">
            <MapPin className={`h-5 w-5 mt-0.5 flex-shrink-0 ${
              locationStatus === 'within' ? 'text-green-600' :
              locationStatus === 'outside' ? 'text-red-600' : 'text-muted-foreground'
            }`} />
            <div>
              <p className="text-sm text-muted-foreground">Lokasi</p>
              <p className={`text-sm font-medium ${
                locationStatus === 'within'  ? 'text-green-600' :
                locationStatus === 'outside' ? 'text-red-600'   : 'text-muted-foreground'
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
                <Label className="text-xs text-muted-foreground">Pilih Kamera</Label>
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
              disabled={isLoading}
              className="w-full font-semibold cursor-pointer" 
              variant="outline"
            >
              <Camera className="h-4 w-4 mr-2" />Ambil Foto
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
                className="w-full cursor-pointer hover:bg-muted/60"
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
              isLoading ||
              !photo || locationStatus === 'outside' || (!user?.isFlexible && !isCheckOutAllowed(user, userLocation))
            }
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold cursor-pointer"
          >
            {isLoading ? <><Spinner className="mr-2 h-4 w-4 animate-spin" />Memproses...</> : 'Konfirmasi Check Out'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
