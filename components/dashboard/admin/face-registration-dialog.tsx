'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { User } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';
import { updateFaceDescriptorAction } from '@/app/actions/auth';
import { loadFaceModel, extractFaceDescriptor, detectFace, enhanceLowLightFrame } from '@/lib/face-detection';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle2, AlertCircle } from 'lucide-react';

interface FaceRegistrationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: User | null;
  onSuccess: () => void;
}

export function FaceRegistrationDialog({ isOpen, onClose, student, onSuccess }: FaceRegistrationDialogProps) {
  const [isModelReady, setIsModelReady] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [previewInfo, setPreviewInfo] = useState<string>('');
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Load model saat dialog dibuka
  useEffect(() => {
    if (!isOpen || isModelReady || isModelLoading) return;
    setIsModelLoading(true);
    loadFaceModel()
      .then(() => setIsModelReady(true))
      .catch(() => toast.error('Gagal memuat model AI. Coba refresh halaman.'))
      .finally(() => setIsModelLoading(false));
  }, [isOpen, isModelReady, isModelLoading]);

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setPreviewInfo('');

    // Auto-deteksi wajah di foto yang diunggah
    if (isModelReady) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = async () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            canvas.getContext('2d')!.drawImage(img, 0, 0);

            const enhanced = enhanceLowLightFrame(canvas);
            const result = await detectFace(enhanced);

            if (result.detected) {
              setPreviewInfo(`✓ Wajah terdeteksi (confidence: ${(result.confidence * 100).toFixed(0)}%)`);
            } else {
              setPreviewInfo('⚠ Wajah tidak terdeteksi. Pilih foto lain yang lebih jelas.');
            }
          } catch {
            setPreviewInfo('');
          }
          resolve();
        };
        img.src = url;
      });
    }
  }, [isModelReady]);

  const handleProcessFace = async () => {
    if (!imgRef.current || !student) return;
    if (!isModelReady) { toast.error('Model AI belum siap, harap tunggu.'); return; }

    setIsProcessing(true);

    try {
      // Render image ke canvas untuk diproses
      const canvas = document.createElement('canvas');
      canvas.width = imgRef.current.naturalWidth;
      canvas.height = imgRef.current.naturalHeight;
      canvas.getContext('2d')!.drawImage(imgRef.current, 0, 0);

      // Enhancement cahaya rendah
      const enhanced = enhanceLowLightFrame(canvas);

      // Deteksi wajah
      const detection = await detectFace(enhanced);
      if (!detection.detected) {
        toast.error('Wajah tidak terdeteksi di foto ini. Pilih foto yang lebih terang dan wajah terlihat jelas.');
        return;
      }

      if (detection.confidence < 0.6) {
        toast.error(`Confidence deteksi terlalu rendah (${(detection.confidence * 100).toFixed(0)}%). Gunakan foto dengan pencahayaan lebih baik.`);
        return;
      }

      // Ekstrak descriptor wajah
      const descriptor = await extractFaceDescriptor(enhanced);
      if (!descriptor) {
        toast.error('Gagal mengekstrak data wajah. Gunakan foto wajah yang jelas dan menghadap ke depan.');
        return;
      }

      // Simpan ke database
      const descriptorArray = Array.from(descriptor);
      const result = await updateFaceDescriptorAction(student.id, descriptorArray);

      if (!result.success) {
        throw new Error(result.error || 'Gagal menyimpan ke database');
      }

      toast.success(`Face ID berhasil diregistrasi untuk ${student.fullName}! (confidence: ${(detection.confidence * 100).toFixed(0)}%)`);
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(`Gagal memproses wajah: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetState = () => {
    setImageUrl(null);
    setPreviewInfo('');
  };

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

        <div className="space-y-4 py-4">
          {/* Status Model */}
          <div className="flex items-center gap-2 text-xs">
            {isModelLoading ? (
              <><Spinner className="h-3 w-3" /><span className="text-gray-500">Memuat model TensorFlow BlazeFace...</span></>
            ) : isModelReady ? (
              <><CheckCircle2 className="h-3 w-3 text-green-500" /><span className="text-green-600">Model AI siap (TensorFlow BlazeFace)</span></>
            ) : (
              <><AlertCircle className="h-3 w-3 text-red-500" /><span className="text-red-500">Model belum dimuat</span></>
            )}
          </div>

          {/* Upload Foto */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Pilih Foto Wajah</label>
            <Input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={isProcessing || !isModelReady}
            />
            <p className="text-xs text-gray-500">
              Tips: Gunakan foto yang terang, wajah menghadap depan, tidak ada kacamata gelap.
            </p>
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
              </div>

              {previewInfo && (
                <Alert className={previewInfo.startsWith('✓')
                  ? 'bg-green-50 border-green-200'
                  : 'bg-yellow-50 border-yellow-200'
                }>
                  <AlertDescription className={previewInfo.startsWith('✓') ? 'text-green-700' : 'text-yellow-700'}>
                    {previewInfo}
                  </AlertDescription>
                </Alert>
              )}

              <Button
                type="button"
                onClick={handleProcessFace}
                disabled={isProcessing || !isModelReady || previewInfo.startsWith('⚠')}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                {isProcessing ? (
                  <><Spinner className="mr-2 h-4 w-4" /> Memproses...</>
                ) : 'Ekstrak & Simpan Face ID'}
              </Button>
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
