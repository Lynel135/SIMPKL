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
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

interface FaceRegistrationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: User | null;
  onSuccess: () => void;
}

type PreviewState = 'idle' | 'checking' | 'ok' | 'fail';

export function FaceRegistrationDialog({
  isOpen, onClose, student, onSuccess,
}: FaceRegistrationDialogProps) {
  const [isModelReady,   setIsModelReady]   = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [isProcessing,   setIsProcessing]   = useState(false);
  const [imageUrl,       setImageUrl]       = useState<string | null>(null);
  const [previewState,   setPreviewState]   = useState<PreviewState>('idle');
  const [previewMsg,     setPreviewMsg]     = useState('');
  const imgRef = useRef<HTMLImageElement>(null);

  // ── Load model ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || isModelReady || isModelLoading) return;
    setIsModelLoading(true);
    loadFaceModel()
      .then(() => setIsModelReady(true))
      .catch(() => toast.error('Gagal memuat model AI. Refresh halaman dan coba lagi.'))
      .finally(() => setIsModelLoading(false));
  }, [isOpen, isModelReady, isModelLoading]);

  // ── Upload & auto-preview ────────────────────────────────────────────────
  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setImageUrl(url);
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
            setPreviewMsg(`Wajah terdeteksi ✓  (confidence: ${(result.confidence * 100).toFixed(0)}%)`);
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
        img.src = url;
      });
    } catch {
      setPreviewState('fail');
      setPreviewMsg('Gagal memproses gambar.');
    }
  }, [isModelReady]);

  // ── Proses & simpan ───────────────────────────────────────────────────────
  const handleProcessFace = async () => {
    if (!imgRef.current || !student || !isModelReady) return;
    setIsProcessing(true);

    try {
      const canvas = document.createElement('canvas');
      canvas.width  = imgRef.current.naturalWidth;
      canvas.height = imgRef.current.naturalHeight;
      canvas.getContext('2d')!.drawImage(imgRef.current, 0, 0);

      const enhanced  = enhanceLowLightFrame(canvas);
      const detection = await detectFace(enhanced);

      if (!detection.detected) {
        toast.error('Wajah tidak terdeteksi. Pilih foto yang lebih jelas.');
        return;
      }
      if (detection.confidence < 0.6) {
        toast.error(`Confidence terlalu rendah (${(detection.confidence * 100).toFixed(0)}%). Gunakan foto lebih terang.`);
        return;
      }

      const descriptor = await extractFaceDescriptor(enhanced);
      if (!descriptor) {
        toast.error('Gagal mengekstrak data wajah. Gunakan foto wajah menghadap depan.');
        return;
      }

      // Simpan sebagai number[] ke Supabase
      const result = await updateFaceDescriptorAction(student.id, Array.from(descriptor));
      if (!result.success) throw new Error(result.error ?? 'Gagal menyimpan ke database');

      toast.success(
        `Face ID berhasil disimpan untuk ${student.fullName}! ` +
        `(${DESCRIPTOR_LENGTH} dimensi, conf: ${(detection.confidence * 100).toFixed(0)}%)`
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error('Gagal: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetState = () => { setImageUrl(null); setPreviewState('idle'); setPreviewMsg(''); };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (isProcessing) return;
      if (!open) { resetState(); onClose(); }
    }}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Registrasi Face ID</DialogTitle>
          <DialogDescription>
            {student ? `Setup Face ID untuk: ${student.fullName}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Status model */}
          <div className="flex items-center gap-2 text-xs">
            {isModelLoading
              ? <><Spinner className="h-3 w-3" /><span className="text-gray-500">Memuat model AI...</span></>
              : isModelReady
                ? <><CheckCircle2 className="h-3 w-3 text-green-500" /><span className="text-green-600">Model TF BlazeFace siap</span></>
                : <><AlertCircle className="h-3 w-3 text-red-500" /><span className="text-red-500">Model belum dimuat</span></>
            }
          </div>

          {/* Tips */}
          <Alert className="bg-blue-50 border-blue-200">
            <Info className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800 text-xs">
              Gunakan foto dengan pencahayaan cukup, wajah menghadap depan, tidak pakai kacamata hitam.
            </AlertDescription>
          </Alert>

          {/* Upload */}
          <div className="space-y-1">
            <label className="text-sm font-medium">Pilih Foto Wajah</label>
            <Input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={isProcessing || !isModelReady}
            />
          </div>

          {/* Preview */}
          {imageUrl && (
            <div className="flex flex-col items-center gap-3">
              <div className="relative w-48 h-48 rounded-md overflow-hidden bg-gray-100 border">
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt="Preview"
                  className="object-cover w-full h-full"
                  crossOrigin="anonymous"
                />
                {previewState === 'checking' && (
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <Spinner className="h-6 w-6 text-white" />
                  </div>
                )}
              </div>

              {previewMsg && (
                <Alert className={
                  previewState === 'ok'   ? 'bg-green-50 border-green-200' :
                  previewState === 'fail' ? 'bg-red-50 border-red-200'    :
                  'bg-gray-50 border-gray-200'
                }>
                  <AlertDescription className={
                    previewState === 'ok'   ? 'text-green-700 text-sm' :
                    previewState === 'fail' ? 'text-red-700 text-sm'   : 'text-sm'
                  }>
                    {previewMsg}
                  </AlertDescription>
                </Alert>
              )}

              <Button
                type="button"
                onClick={handleProcessFace}
                disabled={isProcessing || !isModelReady || previewState === 'fail'}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                {isProcessing
                  ? <><Spinner className="mr-2 h-4 w-4" />Memproses...</>
                  : 'Ekstrak & Simpan Face ID'
                }
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
