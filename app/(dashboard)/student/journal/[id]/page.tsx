'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';
import { getJournalEntryById } from '@/lib/api-monitoring';
import { formatDateIndonesian } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { 
  FileText, ArrowLeft, CheckCircle2, Clock, 
  HeartPulse, ExternalLink, Image as ImageIcon, Calendar, Camera
} from 'lucide-react';
import Link from 'next/link';
import { JournalEntry } from '@/lib/types-monitoring';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function JournalDetailPage() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const entryId = params.id as string;

  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);

  useEffect(() => {
    async function loadEntry() {
      if (!entryId) return;
      try {
        const data = await getJournalEntryById(entryId);
        if (data) {
          setEntry(data);
        } else {
          toast.error('Jurnal tidak ditemukan.');
          router.push(user?.role === 'student' ? '/student' : '/admin/students');
        }
      } catch (error) {
        console.error('Error fetching journal details:', error);
        toast.error('Gagal memuat detail jurnal.');
      } finally {
        setIsLoading(false);
      }
    }
    loadEntry();
  }, [entryId, user, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-blue-600 animate-spin" />
        <span className="ml-3 text-gray-500 text-sm">Memuat detail jurnal...</span>
      </div>
    );
  }

  if (!entry) return null;

  // Tentukan tujuan tombol kembali
  const backHref = user?.role === 'student' ? '/student' : '/admin/students';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Back Header */}
      <div className="flex items-center justify-between">
        <Link href={backHref}>
          <Button variant="ghost" className="cursor-pointer">
            <ArrowLeft className="h-4 w-4 mr-2" /> Kembali
          </Button>
        </Link>
        <Badge className={cn(
          "capitalize font-semibold text-xs px-3 py-1 rounded-full",
          entry.status === 'present' && "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border border-green-200 dark:border-green-800",
          entry.status === 'leave' && "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border border-yellow-250 dark:border-yellow-800",
          entry.status === 'sick' && "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
        )}>
          {entry.status === 'present' && 'Hadir'}
          {entry.status === 'leave' && 'Izin'}
          {entry.status === 'sick' && 'Sakit'}
        </Badge>
      </div>

      {/* Main Detail Card */}
      <Card className="border border-gray-200 dark:border-gray-800 shadow-md">
        <CardHeader className="bg-gray-50/50 dark:bg-gray-950/20 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <div className={cn(
              "p-2.5 rounded-xl text-white",
              entry.status === 'present' && "bg-green-600",
              entry.status === 'leave' && "bg-amber-500",
              entry.status === 'sick' && "bg-sky-500"
            )}>
              {entry.status === 'present' && <CheckCircle2 className="h-5 w-5" />}
              {entry.status === 'leave' && <Clock className="h-5 w-5" />}
              {entry.status === 'sick' && <HeartPulse className="h-5 w-5" />}
            </div>
            <div>
              <CardTitle className="text-lg">Detail Jurnal Aktivitas</CardTitle>
              <CardDescription className="text-xs">
                Diajukan oleh <span className="font-semibold text-gray-800 dark:text-gray-200">{entry.studentName}</span>
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {/* Metadata */}
          <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 dark:bg-gray-905 p-3 rounded-lg border border-gray-100 dark:border-gray-850">
            <Calendar className="h-4 w-4 text-gray-400" />
            <span className="font-medium">Tanggal Kegiatan:</span>
            <span className="font-bold text-gray-800 dark:text-gray-200">{formatDateIndonesian(entry.entryDate)}</span>
          </div>

          {/* JIKA IZIN / SAKIT */}
          {entry.status !== 'present' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase text-gray-400">Alasan Keterangan</span>
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-850 text-gray-700 dark:text-gray-300 text-sm whitespace-pre-wrap">
                  {entry.notes || 'Tidak ada catatan.'}
                </div>
              </div>

              {entry.attachmentUrl && (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase text-gray-400">Lampiran Bukti</span>
                  {/* Cek apakah file berupa gambar atau PDF */}
                  <div className="border border-gray-200 dark:border-gray-800 rounded-xl p-4 bg-gray-50/20">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <FileText className="h-4 w-4" />
                        <span>Dokumen Lampiran</span>
                      </div>
                      <a 
                        href={entry.attachmentUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        Buka Lampiran <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                    {/* Render preview jika gambar */}
                    {(entry.attachmentUrl.match(/\.(jpeg|jpg|gif|png|webp)/i) || entry.attachmentUrl.startsWith('blob:')) && (
                      <div className="mt-3">
                        <Button
                          variant="outline"
                          className="w-full h-20 border-dashed text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 cursor-pointer flex flex-col gap-1"
                          onClick={() => setIsPhotoModalOpen(true)}
                        >
                          <Camera className="h-5 w-5" />
                          <span>Klik untuk memuat & melihat foto</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* JIKA HADIR (ENTRI DINAMIS) */}
          {entry.status === 'present' && (
            <div className="space-y-5">
              {entry.answers && entry.answers.length > 0 ? (
                entry.answers.map((ans: any) => {
                  let mappedValue = ans.value || '---';
                  const isFile = ans.fieldType === 'File Upload';
                  const isCheckbox = ans.fieldType === 'Checkbox';

                  if (isCheckbox && ans.value) {
                    try {
                      const list = JSON.parse(ans.value);
                      mappedValue = Array.isArray(list) ? list.join(', ') : ans.value;
                    } catch {
                      mappedValue = ans.value;
                    }
                  }

                  return (
                    <div key={ans.id} className="space-y-1 pb-4 border-b border-gray-100 dark:border-gray-900 last:border-b-0 last:pb-0">
                      <label className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 block">
                        {ans.label}
                      </label>
                      
                      {isFile && ans.value ? (
                        <div className="mt-2 border border-gray-200 dark:border-gray-850 rounded-xl p-3 bg-gray-50/30 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-sm text-gray-650 dark:text-gray-400">
                            {ans.value.match(/\.(jpeg|jpg|gif|png|webp)/i) ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                            <span className="truncate max-w-sm">Berkas Terunggah</span>
                          </div>
                          <a 
                            href={ans.value} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            Unduh / Lihat <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      ) : (
                        <p className="text-sm font-medium text-gray-800 dark:text-gray-200 whitespace-pre-wrap mt-0.5">
                          {mappedValue}
                        </p>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-4 text-gray-500 text-sm">Tidak ada jawaban yang direkam.</div>
              )}
            </div>
          )}

          {/* Footer Info */}
          <div className="pt-4 border-t border-gray-100 dark:border-gray-900 text-[10px] text-gray-400 flex justify-between">
            <span>Dibuat pada: {new Date(entry.createdAt).toLocaleString('id-ID')}</span>
            <span>SIMPKL Monitoring</span>
          </div>
        </CardContent>
      </Card>

      {/* Modal Foto (On-Demand Loading) */}
      <Dialog open={isPhotoModalOpen} onOpenChange={setIsPhotoModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4" /> Lampiran Bukti
            </DialogTitle>
          </DialogHeader>
          <div className="rounded-lg overflow-hidden border border-gray-200 min-h-[200px] flex items-center justify-center bg-black/5">
            {isPhotoModalOpen && entry.attachmentUrl && (
              <img
                src={entry.attachmentUrl}
                alt="Lampiran"
                className="w-full object-contain max-h-[70vh]"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
