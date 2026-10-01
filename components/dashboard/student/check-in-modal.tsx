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
import { Spinner } from '@/components/ui/spinner';
import {
  isWithinCheckInWindow, getCurrentTimeString, getCurrentDateString,
  isWithinRadius, determineAttendanceStatus, getUserTimeWindows,
} from '@/lib/helpers';
import {
  getAttendanceByStudentAndDate, addAttendance, getLocationById, getSetting,
  updateUserFaceDescriptor,
} from '@/lib/api';
import { MapPin, Camera, Info, CheckCircle2, FileText } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { Location } from '@/lib/types';
import { compressPhoto } from '@/lib/image-compress';
import {
  loadFaceModel, detectFace, extractFaceDescriptor,
  compareFaceDescriptors, enhanceLowLightFrame, DESCRIPTOR_LENGTH,
  FACE_MATCH_THRESHOLD,
} from '@/lib/face-detection';

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CheckInModal({ isOpen, onClose, onSuccess }: CheckInModalProps) {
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
  const [isWithinWindow, setIsWithinWindow] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'checking' | 'within' | 'outside'>('checking');
  const [attendanceType, setAttendanceType] = useState<'hadir' | 'izin' | 'sakit'>('hadir');
  const [reason,         setReason]         = useState('');

  // States untuk izin/sakit camera & drop files
  const [isCameraOpen,   setIsCameraOpen]   = useState(false);
  const [isUploading,    setIsUploading]    = useState(false);
  const [attachmentUrl,  setAttachmentUrl]  = useState<string | null>(null);
  const [isDragging,     setIsDragging]     = useState(false);
  const [fileName,       setFileName]       = useState<string | null>(null);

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
      setAttendanceType('hadir'); setReason('');
      setLocationStatus('checking'); setLatitude(null); setLongitude(null);
      setIsCameraOpen(false); setIsUploading(false); setAttachmentUrl(null); setIsDragging(false);
      setFileName(null); setUserLocation(null);
      
      // Ambil setting require_face_id saat modal dibuka
      getSetting('require_face_id').then((val) => {
        setRequireFaceId(val === 'true');
      }).catch(() => setRequireFaceId(false));

      // Load location detail murid
      if (user?.locationId) {
        getLocationById(user.locationId).then(setUserLocation).catch(console.error);
      }
    }
  }, [isOpen, user?.locationId]);

  // ── Geolocation ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || attendanceType !== 'hadir') return;
    navigator.geolocation?.getCurrentPosition(
      (p) => { setLatitude(p.coords.latitude); setLongitude(p.coords.longitude); },
      (e) => setError('Gagal mendapatkan lokasi: ' + e.message)
    );
  }, [isOpen, attendanceType]);

  // ── Timer ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    const tick = () => { 
      setCurrentTime(getCurrentTimeString()); 
      setIsWithinWindow(user?.isFlexible ? true : isWithinCheckInWindow(user, userLocation)); 
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isOpen, user, userLocation]);

  // ── Validasi lokasi ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!userLocation || !latitude || !longitude || attendanceType !== 'hadir') return;
    const loc = userLocation;
    if (loc.type === 'remote') { setLocationStatus('within');  return; }
    // Guard: jika lokasi onsite tapi koordinat null (data tidak konsisten), anggap di luar
    if (loc.latitude == null || loc.longitude == null || loc.radius == null) {
      setLocationStatus('outside');
      return;
    }
    const ok = isWithinRadius(latitude, longitude, loc.latitude, loc.longitude, loc.radius);
    setLocationStatus(ok ? 'within' : 'outside');
  }, [userLocation, latitude, longitude, attendanceType]);

  // ── Kamera ────────────────────────────────────────────────────────────────
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const shouldActiveCamera = isOpen && (attendanceType === 'hadir' || isCameraOpen);

  useEffect(() => {
    if (!shouldActiveCamera) { stopCamera(); return; }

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
  }, [shouldActiveCamera, selectedDeviceId, stopCamera]);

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

  const handleUploadPhoto = async (base64Data: string) => {
    setError('');
    setAttachmentUrl(base64Data);
    setPhoto(base64Data);
    setFileName(`izin-sakit-${user?.id}-${Date.now()}.jpg`);
  };

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setError('');
    try {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = reader.result as string;
        setAttachmentUrl(base64Data);
        if (file.type.startsWith('image/')) {
          setPhoto(base64Data);
        } else {
          setPhoto(null);
        }
        setIsUploading(false);
      };
      reader.onerror = () => {
        setError('Gagal membaca berkas.');
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      console.error(err);
      setError('Gagal membaca berkas: ' + (err.message || String(err)));
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  // ── Submit & Verifikasi Wajah ─────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!user) { setError('Data user tidak ditemukan.'); return; }

    if (attendanceType !== 'hadir') {
      if (!reason.trim()) { setError('Keterangan alasan wajib diisi!'); return; }
    } else {
      if (!latitude || !longitude)       { setError('Lokasi belum tersedia, harap tunggu.'); return; }
      if (!photo)                        { setError('Foto belum diambil.'); return; }
      if (locationStatus === 'outside')  { setError('Lokasi Anda di luar jangkauan lokasi PKL.'); return; }
      if (!isModelReady)                 { setError('Model AI belum siap, harap tunggu.'); return; }
    }

    setIsLoading(true);
    setError('');
    setMessage('');

    try {
      const today = getCurrentDateString();
      const existing = await getAttendanceByStudentAndDate(user.id, today);
      if (existing?.checkInTime) {
        setError('Anda sudah check-in hari ini.');
        setIsLoading(false);
        return;
      }

      let tempUpdate = null;

      // ── Verifikasi Wajah (Dilakukan saat submit konfirmasi) ──────────────────
      if (attendanceType === 'hadir' && photo) {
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
      if (attendanceType === 'hadir' && tempUpdate) {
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

      // ── Simpan Absensi ────────────────────────────────────────────────────
      let finalStatus: string = attendanceType;
      if (attendanceType === 'hadir') {
        finalStatus = determineAttendanceStatus(getCurrentTimeString(), undefined, today, user.isFlexible, user, userLocation);
      } else {
        const requireApproval = await getSetting('require_leave_approval');
        if (requireApproval === 'true') {
          finalStatus = attendanceType === 'izin' ? 'pending_izin' : 'pending_sakit';
        }
      }

      // ── Upload ke ImageKit (Jika Ada Foto/Lampiran) ──────────────────────────
      let finalPhotoUrl = attendanceType === 'hadir' ? photo : attachmentUrl;
      
      if (finalPhotoUrl && finalPhotoUrl.startsWith('data:')) {
        try {
          // Kompres sebelum upload (untuk lampiran izin/sakit yang belum dikompres)
          setMessage('Mengompres foto...');
          finalPhotoUrl = await compressPhoto(finalPhotoUrl, 99);

          setMessage('Mengunggah berkas media...');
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
          formData.append('folder', '/absensi/foto_masuk/');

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

      await addAttendance({
        studentId: user.id,
        date: today,
        checkInTime:  attendanceType === 'hadir' ? getCurrentTimeString() : undefined,
        checkInPhoto: finalPhotoUrl ?? undefined,
        checkInLat:   attendanceType === 'hadir' ? (latitude  ?? undefined) : undefined,
        checkInLng:   attendanceType === 'hadir' ? (longitude ?? undefined) : undefined,
        status: finalStatus as any,
        reason: attendanceType !== 'hadir' ? reason : undefined,
      });

      stopCamera();
      setPhoto(null);
      setTempFaceUpdate(null);
      onSuccess();
      onClose();
    } catch (err) {
      setError('Gagal menyimpan check-in: ' + (err instanceof Error ? err.message : String(err)));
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
          {error   && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {message && !error && (
            <Alert className="bg-green-50 border-green-200">
              <AlertDescription className="text-green-800 font-medium">{message}</AlertDescription>
            </Alert>
          )}

          {/* Status model AI */}
          {attendanceType === 'hadir' && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {isModelLoading
                ? <><Spinner className="h-3 w-3" /><span>Memuat model AI...</span></>
                : isModelReady
                  ? <><CheckCircle2 className="h-3 w-3 text-green-500" /><span className="text-green-600 font-semibold">Model AI siap</span></>
                  : null
              }
            </div>
          )}

          {/* Waktu */}
          <div className="p-3 bg-muted/40 rounded-lg">
            <p className="text-sm text-muted-foreground">Waktu: {currentTime}</p>
            {user?.isFlexible ? (
              <p className="text-sm font-semibold text-green-600">✓ Fleksibel (Bebas Jam Kerja)</p>
            ) : !isWithinWindow ? (
              <p className="text-sm font-semibold text-yellow-600">
                ⚠ Terlambat (Batas masuk: {getUserTimeWindows(user, userLocation).checkInEnd})
              </p>
            ) : null}
          </div>

          {/* Tipe kehadiran */}
          <div className="space-y-2">
            <Label>Tipe Kehadiran</Label>
            <RadioGroup
              value={attendanceType}
              onValueChange={(v: 'hadir' | 'izin' | 'sakit') => {
                setAttendanceType(v); setPhoto(null); setTempFaceUpdate(null); setError(''); setMessage('');
              }}
              className="flex space-x-4"
            >
              {(['hadir', 'izin', 'sakit'] as const).map((v, i) => (
                <div key={v} className="flex items-center space-x-2">
                  <RadioGroupItem value={v} id={`r${i}`} />
                  <Label htmlFor={`r${i}`} className="capitalize">{v}</Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {attendanceType === 'hadir' && (
            <>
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

              {/* Kamera / Foto */}
              <div className={`space-y-3 ${photo ? "hidden" : "block"}`}>
                {devices.length > 1 && (
                  <div className="space-y-1">
                    <Label htmlFor="camera-select" className="text-xs text-muted-foreground">Pilih Kamera</Label>
                    <Select value={selectedDeviceId} onValueChange={setSelectedDeviceId}>
                      <SelectTrigger id="camera-select" className="w-full text-xs h-8 bg-white">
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
            </>
          )}

          {attendanceType !== 'hadir' && (
            <div className="space-y-4">
              <Alert className="bg-primary/5 text-blue-900 border-primary/25">
                <Info className="h-4 w-4 text-primary" />
                <AlertDescription>
                  Segera hubungi guru pembimbing untuk memberikan kabar mengenai ketidakhadiran Anda.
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

              {/* Upload Surat Bukti Section */}
              <div className="space-y-2">
                <Label>Unggah Surat Keterangan / Bukti Foto</Label>
                
                {isUploading && (
                  <div className="flex items-center justify-center p-6 bg-muted/40 rounded-xl border border-border">
                    <Spinner className="h-5 w-5 animate-spin text-primary" />
                    <span className="ml-2 text-sm text-muted-foreground dark:text-muted-foreground">Mengunggah berkas...</span>
                  </div>
                )}

                {!isUploading && !attachmentUrl && !isCameraOpen && (
                  <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={cn(
                      "border-2 border-dashed rounded-xl p-6 text-center space-y-3 bg-muted/40/50 dark:bg-background/10 transition-colors",
                      isDragging ? "border-primary bg-primary/5/10" : "border-border"
                    )}
                  >
                    <div className="mx-auto bg-muted/60 dark:bg-muted w-12 h-12 flex items-center justify-center rounded-full text-muted-foreground">
                      <Camera className="h-6 w-6" />
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p className="font-semibold text-foreground/90">Tarik & Lepas berkas di sini (Drag & Drop)</p>
                      <p>Format berkas: JPG, PNG, PDF (Maks. 5MB)</p>
                    </div>
                    <div className="flex justify-center gap-2 pt-2">
                      <input
                        type="file"
                        id="letter-file-input"
                        className="hidden"
                        accept="image/*,.pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file);
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="cursor-pointer text-xs"
                        onClick={() => document.getElementById('letter-file-input')?.click()}
                      >
                        Pilih Berkas
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="cursor-pointer text-xs"
                        onClick={() => {
                          setIsCameraOpen(true);
                          setPhoto(null);
                        }}
                      >
                        Gunakan Kamera
                      </Button>
                    </div>
                  </div>
                )}

                {/* Live Camera View for Izin/Sakit */}
                {!isUploading && !attachmentUrl && isCameraOpen && (
                  <div className="space-y-3">
                    {devices.length > 1 && (
                      <div className="space-y-1">
                        <Label htmlFor="camera-select-letter" className="text-xs text-muted-foreground">Pilih Kamera</Label>
                        <Select value={selectedDeviceId} onValueChange={setSelectedDeviceId}>
                          <SelectTrigger id="camera-select-letter" className="w-full text-xs h-8 bg-white">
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
                    <div className="flex gap-2">
                      <Button 
                        type="button" 
                        onClick={() => {
                          const video = videoRef.current;
                          const canvas = canvasRef.current;
                          if (!video || !canvas) return;
                          canvas.width = video.videoWidth || 640;
                          canvas.height = video.videoHeight || 480;
                          canvas.getContext('2d')!.drawImage(video, 0, 0);
                          const captured = canvas.toDataURL('image/jpeg', 0.9);
                          handleUploadPhoto(captured);
                          setIsCameraOpen(false);
                        }} 
                        className="flex-1"
                      >
                        <Camera className="h-4 w-4 mr-2" />Ambil Foto
                      </Button>
                      <Button 
                        type="button" 
                        onClick={() => {
                          setIsCameraOpen(false);
                          stopCamera();
                        }} 
                        variant="outline"
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                )}

                {/* Upload Preview */}
                {!isUploading && attachmentUrl && (
                  <div className="border border-border rounded-xl p-3 bg-muted/40/20 flex flex-col space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <div className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="h-4 w-4" /> Berkas Berhasil Diunggah!
                      </div>
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => {
                          setAttachmentUrl(null);
                          setPhoto(null);
                        }} 
                        className="text-rose-600 hover:text-rose-700 h-6 px-2 text-xs"
                      >
                        Hapus Berkas
                      </Button>
                    </div>
                    {photo ? (
                      <img src={photo} alt="Surat Keterangan" className="w-full h-40 object-contain rounded-lg bg-black/5" />
                    ) : (
                      <div className="p-3 bg-primary/5/50 dark:bg-blue-900/10 rounded-lg flex items-center gap-2 border border-blue-100 dark:border-blue-950">
                        <FileText className="h-5 w-5 text-primary" />
                        <span className="text-xs text-blue-800 dark:text-blue-300 font-medium truncate max-w-xs">{fileName || 'Surat Keterangan'}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={
              isLoading || isUploading ||
              (attendanceType === 'hadir' && (!photo || locationStatus === 'outside')) ||
              (attendanceType !== 'hadir' && (!reason.trim() || isCameraOpen))
            }
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold cursor-pointer"
          >
            {isLoading ? <><Spinner className="mr-2 h-4 w-4 animate-spin" />Memproses...</> : 'Konfirmasi Check In'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
