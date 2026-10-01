'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input }  from '@/components/ui/input';
import { User }   from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';
import { toast }   from 'sonner';
import { updateFaceDescriptorAction } from '@/app/actions/auth';
import {
  loadFaceModel, extractFaceDescriptor, detectFace,
  enhanceLowLightFrame, DESCRIPTOR_LENGTH,
} from '@/lib/face-detection';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle2, AlertCircle, Info, Camera, Check, Sparkles, Trash2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';

interface FaceRegistrationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: User | null;
  onSuccess: () => void;
}

type PreviewState = 'idle' | 'checking' | 'ok' | 'fail';

interface StepData {
  title: string;
  desc: string;
  icon: string;
}

const STEPS: StepData[] = [
  { title: 'Wajah Depan', desc: 'Wajah menghadap lurus ke depan', icon: '👤' },
  { title: 'Wajah Miring', desc: 'Miringkan kepala sedikit ke kiri/kanan', icon: '📐' },
  { title: 'Ekspresi / Cahaya', desc: 'Senyum atau cari sudut cahaya berbeda', icon: '💡' },
];

export function FaceRegistrationDialog({
  isOpen, onClose, student, onSuccess,
}: FaceRegistrationDialogProps) {
  const [isModelReady,   setIsModelReady]   = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [isProcessing,   setIsProcessing]   = useState(false);
  
  // State untuk multi-template (3 langkah)
  const [activeStep, setActiveStep] = useState<number>(0);
  const [descriptors, setDescriptors] = useState<(number[] | null)[]>([null, null, null]);
  const [images, setImages] = useState<(string | null)[]>([null, null, null]);
  
  // State untuk preview foto aktif
  const [imageUrl,       setImageUrl]       = useState<string | null>(null);
  const [previewState,   setPreviewState]   = useState<PreviewState>('idle');
  const [previewMsg,     setPreviewMsg]     = useState('');
  const imgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State dan Ref untuk Kamera Live
  const [inputMode, setInputMode] = useState<'file' | 'camera'>('file');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // ── Load model ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || isModelReady || isModelLoading) return;
    setIsModelLoading(true);
    loadFaceModel()
      .then(() => setIsModelReady(true))
      .catch(() => toast.error('Gagal memuat model AI. Refresh halaman dan coba lagi.'))
      .finally(() => setIsModelLoading(false));
  }, [isOpen, isModelReady, isModelLoading]);

  // Fungsi Kontrol Kamera
  const videoRefCallback = useCallback((node: HTMLVideoElement | null) => {
    (videoRef as any).current = node;
    if (node && streamRef.current) {
      if (node.srcObject !== streamRef.current) {
        node.srcObject = streamRef.current;
        node.play().catch((e) => console.error("Error playing video:", e));
      }
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (typeof window === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Kamera tidak didukung di browser ini atau koneksi tidak aman (HTTPS).');
      return;
    }
    try {
      const constraints: MediaStreamConstraints = {
        video: selectedDeviceId 
          ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
          : { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        if (videoRef.current.srcObject !== stream) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(e => console.error("Error playing video:", e));
        }
      }

      // Query video inputs once active
      navigator.mediaDevices.enumerateDevices().then((deviceInfos) => {
        const videoDevices = deviceInfos.filter(d => d.kind === 'videoinput');
        setDevices(videoDevices);
        
        // Auto-select the active track's deviceId if not set
        const activeTrack = stream.getVideoTracks()[0];
        const activeSettings = activeTrack?.getSettings();
        if (activeSettings?.deviceId && !selectedDeviceId) {
          setSelectedDeviceId(activeSettings.deviceId);
        }
      }).catch(console.error);

    } catch (err: any) {
      setCameraError('Gagal akses kamera: ' + err.message);
      toast.error('Gagal mengakses kamera');
    }
  }, [selectedDeviceId]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // ── Reset state saat dialog ditutup/dibuka ─────────────────────────────────
  const resetAll = useCallback(() => {
    setActiveStep(0);
    setDescriptors([null, null, null]);
    setImages([null, null, null]);
    setImageUrl(null);
    setPreviewState('idle');
    setPreviewMsg('');
    setInputMode('file');
    setCameraError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    
    // Stop camera
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      resetAll();
    }
  }, [isOpen, resetAll]);

  // Efek Siklus Hidup Kamera
  useEffect(() => {
    if (isOpen && inputMode === 'camera' && !imageUrl) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, inputMode, imageUrl, startCamera, stopCamera]);

  // ── Proses Unggah & Preview Otomatis ───────────────────────────────────────
  const processImage = useCallback(async (src: string) => {
    setImageUrl(src);
    setPreviewState('idle');
    setPreviewMsg('');

    if (!isModelReady) return;

    setPreviewState('checking');
    try {
      await new Promise<void>((res, rej) => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          canvas.width  = img.naturalWidth;
          canvas.height = img.naturalHeight;
          canvas.getContext('2d')!.drawImage(img, 0, 0);

          const enhanced = enhanceLowLightFrame(canvas);
          const result   = await detectFace(enhanced);

          if (result.detected && result.confidence >= 0.6) {
            setPreviewState('ok');
            setPreviewMsg(`Wajah terdeteksi ✓ (confidence: ${(result.confidence * 100).toFixed(0)}%)`);
          } else if (result.detected) {
            setPreviewState('fail');
            setPreviewMsg(`Wajah terdeteksi tapi terlalu samar (${(result.confidence * 100).toFixed(0)}%). Gunakan foto lebih terang.`);
          } else {
            setPreviewState('fail');
            setPreviewMsg('Wajah tidak terdeteksi. Pilih foto lain yang lebih jelas.');
          }
          res();
        };
        img.onerror = rej;
        img.src = src;
      });
    } catch {
      setPreviewState('fail');
      setPreviewMsg('Gagal memproses gambar.');
    }
  }, [isModelReady]);

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    processImage(url);
  }, [processImage]);

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    processImage(dataUrl);
  }, [processImage]);

  // ── Simpan Foto ke Langkah Aktif ──────────────────────────────────────────
  const handleSaveStep = async () => {
    if (!imgRef.current || !isModelReady) return;
    setIsProcessing(true);

    try {
      const canvas = document.createElement('canvas');
      canvas.width  = imgRef.current.naturalWidth;
      canvas.height = imgRef.current.naturalHeight;
      canvas.getContext('2d')!.drawImage(imgRef.current, 0, 0);

      const enhanced  = enhanceLowLightFrame(canvas);
      const detection = await detectFace(enhanced);

      if (!detection.detected || detection.confidence < 0.6) {
        toast.error('Wajah tidak terdeteksi atau kurang jelas. Ulangi dengan foto lain.');
        return;
      }

      const descriptor = await extractFaceDescriptor(enhanced);
      if (!descriptor) {
        toast.error('Gagal mengekstrak descriptor wajah. Pastikan wajah menghadap depan.');
        return;
      }

      // Simpan ke state sementara
      const updatedDescriptors = [...descriptors];
      updatedDescriptors[activeStep] = Array.from(descriptor);
      setDescriptors(updatedDescriptors);

      const updatedImages = [...images];
      updatedImages[activeStep] = imageUrl;
      setImages(updatedImages);

      toast.success(`Langkah ${activeStep + 1} berhasil dicatat!`);
      
      // Reset preview input untuk langkah berikutnya
      setImageUrl(null);
      setPreviewState('idle');
      setPreviewMsg('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      // Pindah ke langkah berikutnya yang belum terisi
      const nextEmpty = updatedDescriptors.findIndex(d => d === null);
      if (nextEmpty !== -1) {
        setActiveStep(nextEmpty);
      }
    } catch (err: any) {
      toast.error('Gagal menyimpan langkah: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  // ── Hapus data langkah tertentu ───────────────────────────────────────────
  const handleClearStep = (index: number) => {
    const updatedDesc = [...descriptors];
    updatedDesc[index] = null;
    setDescriptors(updatedDesc);

    const updatedImgs = [...images];
    updatedImgs[index] = null;
    setImages(updatedImgs);

    setActiveStep(index);
    setImageUrl(null);
    setPreviewState('idle');
    setPreviewMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Kirim Data Akhir ke Database (Supabase) ───────────────────────────────
  const handleFinalSubmit = async () => {
    if (!student) return;
    
    // Pastikan seluruh 3 langkah terisi
    if (descriptors.some(d => d === null)) {
      toast.error('Harap lengkapi ketiga langkah foto terlebih dahulu.');
      return;
    }

    setIsProcessing(true);
    try {
      // Simpan array 2D [ [1024 floats], [1024 floats], [1024 floats] ] ke database
      const result = await updateFaceDescriptorAction(student.id, descriptors as number[][]);
      if (!result.success) throw new Error(result.error ?? 'Gagal menyimpan ke database');

      toast.success(`Selamat! Face ID Adaptif (3 wajah) berhasil diaktifkan untuk ${student.fullName}!`);
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error('Gagal menyimpan Face ID: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const isAllStepsCompleted = descriptors.every(d => d !== null);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (isProcessing) return;
      if (!open) { resetAll(); onClose(); }
    }}>
      <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <Sparkles className="h-5 w-5 text-primary animate-pulse" />
            Registrasi Face ID Adaptif
          </DialogTitle>
          <DialogDescription>
            {student ? `Mendaftarkan 3 template wajah untuk siswa: ${student.fullName}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Status Model AI */}
          <div className="flex items-center justify-between text-xs px-1">
            <div className="flex items-center gap-2">
              {isModelLoading ? (
                <><Spinner className="h-3 w-3" /><span className="text-muted-foreground font-medium">Memuat model AI...</span></>
              ) : isModelReady ? (
                <><CheckCircle2 className="h-3 w-3 text-green-500" /><span className="text-green-600 font-medium">Model TF BlazeFace Siap</span></>
              ) : (
                <><AlertCircle className="h-3 w-3 text-red-500" /><span className="text-red-500 font-medium">Model Belum Dimuat</span></>
              )}
            </div>
            <span className="text-[10px] text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full font-mono">1024-dim x3</span>
          </div>

          {/* visualisasi 3 Langkah Registrasi */}
          <div className="grid grid-cols-3 gap-2">
            {STEPS.map((step, idx) => {
              const isCompleted = descriptors[idx] !== null;
              const isActive = activeStep === idx;
              const hasImg = images[idx];

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => !isProcessing && setActiveStep(idx)}
                  className={`p-3 rounded-xl border-2 text-left relative transition-all duration-300 flex flex-col justify-between h-28 ${
                    isActive
                      ? 'border-blue-600 bg-primary/5/50 shadow-md ring-2 ring-blue-500/10'
                      : isCompleted
                      ? 'border-green-500 bg-green-50/20 hover:bg-green-50/40'
                      : 'border-border bg-white hover:border-border hover:bg-muted/40'
                  }`}
                >
                  <div className="flex justify-between items-start w-full">
                    <span className="text-xl">{step.icon}</span>
                    {isCompleted ? (
                      <span className="bg-green-500 text-white rounded-full p-0.5 text-[10px]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        isActive ? 'bg-primary text-primary-foreground text-white' : 'bg-muted/60 text-muted-foreground'
                      }`}>
                        {idx + 1}
                      </span>
                    )}
                  </div>
                  
                  {hasImg ? (
                    <div className="w-10 h-10 rounded-md overflow-hidden border border-green-200 mt-1 self-end shadow-sm">
                      <img src={hasImg} alt="Saved thumb" className="object-cover w-full h-full" />
                    </div>
                  ) : (
                    <div className="mt-2">
                      <p className="text-[11px] font-bold text-foreground leading-none">{step.title}</p>
                      <p className="text-[9px] text-muted-foreground mt-1 leading-tight line-clamp-2">{step.desc}</p>
                    </div>
                  )}

                  {isCompleted && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClearStep(idx);
                      }}
                      className="absolute -top-1.5 -right-1.5 bg-red-100 text-red-600 rounded-full p-1 border border-red-200 hover:bg-red-200 shadow-sm transition-colors"
                      title="Hapus foto langkah ini"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </button>
              );
            })}
          </div>

          {/* Petunjuk & Area Input Aktif */}
          {!isAllStepsCompleted ? (
            <div className="bg-muted/40 p-4 rounded-xl border border-border space-y-3">
              <div className="flex gap-2">
                <Info className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground/90">
                    Langkah {activeStep + 1}: {STEPS[activeStep].title}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{STEPS[activeStep].desc}</p>
                </div>
              </div>

              {!imageUrl ? (
                <Tabs value={inputMode} onValueChange={(val: any) => setInputMode(val)} className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="file">Upload File</TabsTrigger>
                    <TabsTrigger value="camera">Kamera</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="file" className="pt-2">
                    <Input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={isProcessing || !isModelReady}
                      className="bg-white"
                    />
                  </TabsContent>
                  
                  <TabsContent value="camera" className="pt-2 space-y-3">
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
                    {cameraError ? (
                      <Alert variant="destructive">
                        <AlertDescription className="text-xs">{cameraError}</AlertDescription>
                      </Alert>
                    ) : (
                      <div className="relative w-full h-48 bg-black rounded-lg overflow-hidden flex items-center justify-center">
                        <video
                          ref={videoRefCallback}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover scale-x-[-1]"
                        />
                      </div>
                    )}
                    <Button
                      type="button"
                      onClick={capturePhoto}
                      disabled={isProcessing || !isModelReady || !!cameraError}
                      className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-white"
                    >
                      <Camera className="h-4 w-4 mr-2" /> Ambil Foto
                    </Button>
                    <canvas ref={canvasRef} className="hidden" />
                  </TabsContent>
                </Tabs>
              ) : (
                /* Area Preview Foto yang diupload/diambil */
                <div className="flex flex-col items-center gap-3 pt-2">
                  <div className="relative w-40 h-40 rounded-xl overflow-hidden bg-muted/60 border-2 border-dashed border-border">
                    <img
                      ref={imgRef}
                      src={imageUrl}
                      alt="Preview"
                      className={`object-cover w-full h-full ${imageUrl.startsWith('data:image') ? 'scale-x-[-1]' : ''}`}
                      crossOrigin="anonymous"
                    />
                    {previewState === 'checking' && (
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <Spinner className="h-6 w-6 text-white" />
                      </div>
                    )}
                  </div>

                  {previewMsg && (
                    <Alert className={`py-2 px-3 ${
                      previewState === 'ok'   ? 'bg-green-50 border-green-200' :
                      previewState === 'fail' ? 'bg-red-50 border-red-200'    :
                      'bg-muted/40 border-border'
                    }`}>
                      <AlertDescription className={`text-xs ${
                        previewState === 'ok'   ? 'text-green-700 font-medium' :
                        previewState === 'fail' ? 'text-red-700' : 'text-muted-foreground'
                      }`}>
                        {previewMsg}
                      </AlertDescription>
                    </Alert>
                  )}

                  <div className="flex w-full gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setImageUrl(null);
                        setPreviewState('idle');
                        setPreviewMsg('');
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="flex-1"
                    >
                      Foto Ulang
                    </Button>
                    <Button
                      type="button"
                      onClick={handleSaveStep}
                      disabled={isProcessing || !isModelReady || previewState === 'fail'}
                      className="flex-[2] bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm text-white"
                    >
                      {isProcessing ? (
                        <><Spinner className="mr-2 h-4 w-4" />Memproses...</>
                      ) : (
                        <>Simpan Langkah {activeStep + 1}</>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-green-50/50 p-4 rounded-xl border border-green-100 flex flex-col items-center text-center space-y-3">
              <div className="bg-green-500 text-white rounded-full p-2">
                <Check className="h-6 w-6 stroke-[3]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-green-900">Ketiga Foto Berhasil Diproses!</p>
                <p className="text-[11px] text-green-700 mt-1">
                  Model adaptif siap mendeteksi dan terus mempelajari perubahan wajah siswa.
                </p>
              </div>
            </div>
          )}

          {/* Tombol Simpan Akhir */}
          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => { resetAll(); onClose(); }}
              disabled={isProcessing}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleFinalSubmit}
              disabled={isProcessing || !isAllStepsCompleted}
              className={`flex-[2] ${
                isAllStepsCompleted 
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-md animate-bounce-subtle' 
                  : 'bg-muted/60 text-muted-foreground'
              }`}
            >
              {isProcessing && isAllStepsCompleted ? (
                <><Spinner className="mr-2 h-4 w-4" /> Menyimpan...</>
              ) : (
                'Aktifkan Face ID Adaptif'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
