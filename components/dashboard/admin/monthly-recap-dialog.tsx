'use client';

import { useState, useMemo, useEffect } from 'react';
import { getAttendanceByDateRange, getStudents } from '@/lib/api';
import { Attendance, User } from '@/lib/types';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { FileText, Download, Printer } from 'lucide-react';
import { getDetailedCheckInStatus } from '@/lib/helpers';

interface MonthlyRecapDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MonthlyRecapDialog({ isOpen, onClose }: MonthlyRecapDialogProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());
  const [isLoading, setIsLoading] = useState(false);
  const [records, setRecords] = useState<Attendance[]>([]);
  const [students, setStudents] = useState<User[]>([]);

  useEffect(() => {
    if (isOpen) {
      getStudents().then(setStudents).catch(console.error);
    }
  }, [isOpen]);

  const handleFetchRecap = async () => {
    if (!selectedMonth || !selectedYear) return;
    setIsLoading(true);
    try {
      const startStr = `${selectedYear}-${selectedMonth}-01`;
      // Calculate last day of month
      const lastDay = new Date(parseInt(selectedYear), parseInt(selectedMonth), 0).getDate();
      const endStr = `${selectedYear}-${selectedMonth}-${lastDay}`;
      
      const data = await getAttendanceByDateRange(startStr, endStr);
      setRecords(data);
    } catch (err) {
      alert("Gagal memuat rekap bulanan");
    } finally {
      setIsLoading(false);
    }
  };

  const recapStats = useMemo(() => {
    // Group by student
    const stats: Record<string, { student: User, present: number, late: number, absent: number, leave: number }> = {};
    
    // Initialize stats for all students
    students.forEach(s => {
      stats[s.id] = { student: s, present: 0, late: 0, absent: 0, leave: 0 };
    });

    records.forEach(r => {
      if (!stats[r.studentId]) return;
      const s = stats[r.studentId];
      
      const isLibur = r.status === 'libur' || (r.status === 'absent' && r.reason?.toLowerCase().includes('libur'));
      const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(r.status) || isLibur;
      if (isLeave) {
        s.leave++;
      } else if (r.status === 'absent') {
        s.absent++;
      } else {
        const ciBase = r.customStatusIn || getDetailedCheckInStatus(r.checkInTime);
        if (ciBase === 'late') {
          s.late++;
        } else {
          s.present++;
        }
      }
    });

    return Object.values(stats).sort((a, b) => a.student.fullName.localeCompare(b.student.fullName));
  }, [records, students]);

  const handleExportCSV = () => {
    if (recapStats.length === 0) return;
    
    const headers = ['Nama Siswa', 'NIS', 'Hadir Tepat Waktu', 'Terlambat', 'Izin/Sakit', 'Alpa'];
    const csvRows = [headers.join(',')];
    
    recapStats.forEach(stat => {
      const row = [
        `"${stat.student.fullName}"`,
        `"${stat.student.nis || ''}"`,
        stat.present,
        stat.late,
        stat.leave,
        stat.absent
      ];
      csvRows.push(row.join(','));
    });
    
    const csvContent = '\uFEFF' + csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `Rekap_Absensi_${selectedYear}_${selectedMonth}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    if (recapStats.length === 0) return;
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Pop-up terblokir oleh browser. Silakan aktifkan pop-up.');
      return;
    }
    
    let tableRowsHtml = '';
    recapStats.forEach((stat, idx) => {
      tableRowsHtml += `
        <tr>
          <td style="text-align: center;">${idx + 1}</td>
          <td>${stat.student.fullName}</td>
          <td>${stat.student.nis || '-'}</td>
          <td style="text-align: center;">${stat.present}</td>
          <td style="text-align: center;">${stat.late}</td>
          <td style="text-align: center;">${stat.leave}</td>
          <td style="text-align: center;">${stat.absent}</td>
        </tr>
      `;
    });

    const monthNames = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const monthName = monthNames[parseInt(selectedMonth)] || '';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Rekap Absensi ${monthName} ${selectedYear}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; color: #333; }
          h2 { text-align: center; margin-bottom: 5px; }
          p { text-align: center; color: #666; margin-top: 0; margin-bottom: 30px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 14px; }
          th, td { border: 1px solid #ddd; padding: 8px 12px; }
          th { background-color: #f4f4f4; text-align: left; }
          th.center, td.center { text-align: center; }
          @media print {
            th { background-color: #f4f4f4 !important; -webkit-print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>
        <h2>Rekapitulasi Absensi Bulanan</h2>
        <p>Bulan: ${monthName} ${selectedYear}</p>
        
        <table>
          <thead>
            <tr>
              <th style="width: 5%;" class="center">No</th>
              <th style="width: 35%;">Nama Siswa</th>
              <th style="width: 15%;">NIS</th>
              <th style="width: 11%;" class="center">Tepat Waktu</th>
              <th style="width: 11%;" class="center">Terlambat</th>
              <th style="width: 11%;" class="center">Izin/Sakit</th>
              <th style="width: 12%;" class="center">Alpa</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>
        
        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `;
    
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Rekapitulasi Absensi Bulanan</DialogTitle>
          <DialogDescription>
            Pilih bulan dan tahun untuk melihat rekap kehadiran semua siswa.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-4 mb-4 items-center flex-wrap">
          <Select value={selectedMonth} onValueChange={setSelectedMonth}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Pilih Bulan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="01">Januari</SelectItem>
              <SelectItem value="02">Februari</SelectItem>
              <SelectItem value="03">Maret</SelectItem>
              <SelectItem value="04">April</SelectItem>
              <SelectItem value="05">Mei</SelectItem>
              <SelectItem value="06">Juni</SelectItem>
              <SelectItem value="07">Juli</SelectItem>
              <SelectItem value="08">Agustus</SelectItem>
              <SelectItem value="09">September</SelectItem>
              <SelectItem value="10">Oktober</SelectItem>
              <SelectItem value="11">November</SelectItem>
              <SelectItem value="12">Desember</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Tahun" />
            </SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026, 2027].map(y => (
                <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button onClick={handleFetchRecap} disabled={!selectedMonth || !selectedYear || isLoading}>
            {isLoading ? <Spinner className="w-4 h-4 mr-2 animate-spin" /> : null}
            Tampilkan Data
          </Button>
          
          {recapStats.length > 0 && !isLoading && (
            <div className="flex gap-2 ml-auto">
              <Button variant="outline" size="sm" onClick={handleExportCSV} className="border-green-200 text-green-700 hover:bg-green-50">
                <Download className="w-4 h-4 mr-2" /> Excel/CSV
              </Button>
              <Button variant="outline" size="sm" onClick={handleExportPDF} className="border-red-200 text-red-700 hover:bg-red-50">
                <Printer className="w-4 h-4 mr-2" /> Cetak PDF
              </Button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto min-h-[300px] border rounded-md">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <Spinner />
            </div>
          ) : recapStats.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              Silakan pilih bulan dan tekan "Tampilkan Data"
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 dark:bg-gray-800/50 sticky top-0 border-b">
                <tr>
                  <th className="px-4 py-3 font-medium">Nama Siswa</th>
                  <th className="px-4 py-3 font-medium text-center">Hadir</th>
                  <th className="px-4 py-3 font-medium text-center">Telat</th>
                  <th className="px-4 py-3 font-medium text-center">Izin/Sakit</th>
                  <th className="px-4 py-3 font-medium text-center">Alpa</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recapStats.map(stat => (
                  <tr key={stat.student.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-3">
                      <div className="font-medium">{stat.student.fullName}</div>
                      <div className="text-xs text-gray-500">{stat.student.nis}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-medium text-green-600">{stat.present}</td>
                    <td className="px-4 py-3 text-center font-medium text-yellow-600">{stat.late}</td>
                    <td className="px-4 py-3 text-center font-medium text-blue-600">{stat.leave}</td>
                    <td className="px-4 py-3 text-center font-medium text-red-600">{stat.absent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DialogFooter className="mt-4">
          <Button onClick={onClose} variant="outline">Tutup</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
