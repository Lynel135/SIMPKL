'use client';

import { useState, useRef, useEffect } from 'react';
import * as faceapi from '@vladmandic/face-api';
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

interface FaceRegistrationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: User | null;
  onSuccess: () => void;
}

export function FaceRegistrationDialog({ isOpen, onClose, student, onSuccess }: FaceRegistrationDialogProps) {
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const loadModels = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
          faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
          faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
        ]);
        setIsModelsLoaded(true);
      } catch (error) {
        console.error("Error loading face models:", error);
        toast.error("Gagal memuat model pengenalan wajah. Pastikan model telah terunduh.");
      }
    };

    if (isOpen && !isModelsLoaded) {
      loadModels();
    }
  }, [isOpen, isModelsLoaded]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setImageUrl(url);
    }
  };

  const handleProcessFace = async () => {
    if (!imgRef.current || !student) return;
    setIsProcessing(true);

    try {
      const detection = await faceapi.detectSingleFace(imgRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        toast.error("Wajah tidak terdeteksi di foto ini. Harap pilih foto lain yang jelas.");
        setIsProcessing(false);
        return;
      }

      const descriptorArray = Array.from(detection.descriptor);
      const result = await updateFaceDescriptorAction(student.id, descriptorArray);
      
      if (!result.success) {
        throw new Error(result.error || "Gagal menyimpan ke database");
      }
      
      toast.success("Face ID berhasil diregistrasi!");
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error(error);
      toast.error(`Gagal memproses wajah: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetState = () => {
    setImageUrl(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (isProcessing) return;
      if (!open) {
        resetState();
        onClose();
      }
    }}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Registrasi Face ID</DialogTitle>
          <DialogDescription>
            {student ? `Setup Face ID untuk siswa: ${student.fullName}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {!isModelsLoaded ? (
            <div className="flex flex-col items-center justify-center py-8">
              <Spinner className="mb-2" />
              <p className="text-sm text-gray-500">Memuat model AI...</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">Pilih Foto Wajah</label>
                <Input type="file" accept="image/*" onChange={handleImageUpload} disabled={isProcessing} />
              </div>

              {imageUrl && (
                <div className="flex flex-col items-center gap-4 mt-4">
                  <div className="relative w-48 h-48 rounded-md overflow-hidden bg-gray-100">
                    <img 
                      ref={imgRef}
                      src={imageUrl} 
                      alt="Preview" 
                      className="object-cover w-full h-full"
                    />
                  </div>
                  <Button 
                    type="button"
                    onClick={handleProcessFace} 
                    disabled={isProcessing}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {isProcessing ? (
                      <><Spinner className="mr-2 h-4 w-4" /> Memproses...</>
                    ) : 'Ekstrak & Simpan Face ID'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
