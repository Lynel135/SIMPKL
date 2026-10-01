import { StudentProgressSummary, JournalEntry, JournalField } from './types-monitoring';
import { getJournalEntriesForStudent, getActiveTemplateForStudent } from './api-monitoring';
import { formatDateIndonesian, formatDate } from './helpers';

// Helper to escape CSV cell values
function escapeCSV(val: string | undefined | null): string {
  if (val === undefined || val === null) return '';
  let str = String(val);
  // Escape quotes
  str = str.replace(/"/g, '""');
  // Wrap in quotes if it contains quotes, commas, or newlines
  if (str.includes(',') || str.includes('\n') || str.includes('"') || str.includes(';')) {
    return `"${str}"`;
  }
  return str;
}

/**
 * Ekspor data jurnal siswa ke Excel menggunakan format CSV berkode UTF-8 BOM
 */
export async function exportStudentToExcel(studentSummary: StudentProgressSummary): Promise<void> {
  const [entries, template] = await Promise.all([
    getJournalEntriesForStudent(studentSummary.id),
    getActiveTemplateForStudent(studentSummary.id)
  ]);

  const fields = template?.fields || [];
  
  // Header Kolom
  const headers = ['No', 'Tanggal', 'Status Kehadiran', 'Catatan / Alasan'];
  fields.forEach(field => {
    headers.push(field.label);
  });

  const csvRows: string[] = [];
  csvRows.push(headers.map(h => escapeCSV(h)).join(','));

  // Data baris (diurutkan naik dari tanggal pertama)
  const sortedEntries = [...entries].sort((a, b) => a.entryDate.localeCompare(b.entryDate));

  sortedEntries.forEach((entry, index) => {
    const statusLabel = entry.status === 'present' ? 'Hadir' : entry.status === 'leave' ? 'Izin' : 'Sakit';
    const notesValue = entry.notes || '';
    
    const row = [
      String(index + 1),
      entry.entryDate,
      statusLabel,
      notesValue
    ];

    // Petakan jawaban field dinamis
    fields.forEach(field => {
      const ans = entry.answers?.find(a => a.fieldId === field.id);
      let val = ans?.value || '';

      // Bersihkan checkbox JSON jika ada
      if (field.fieldType === 'Checkbox' && val) {
        try {
          const list = JSON.parse(val);
          if (Array.isArray(list)) val = list.join('; ');
        } catch {
          // Abaikan
        }
      }
      row.push(val);
    });

    csvRows.push(row.map(cell => escapeCSV(cell)).join(','));
  });

  // Gabungkan baris dan buat blob UTF-8 BOM (\uFEFF)
  const csvContent = '\uFEFF' + csvRows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  
  // Trigger unduhan file di browser
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `Jurnal_PKL_${studentSummary.fullName.replace(/\s+/g, '_')}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export interface ExportPDFOptions {
  /** Ganti kop monitoring dengan judul sederhana "Jurnal Harian PKL" (varian siswa) */
  simpleTitle?: boolean;
  /** Sembunyikan blok tanda tangan di bagian bawah laporan */
  includeSignature?: boolean;
  /** Jumlah maksimum entri jurnal yang diambil (default 15) */
  entriesLimit?: number;
}

/**
 * Ekspor data jurnal siswa ke format Cetak PDF menggunakan jendela cetak browser (Window Print)
 */
export async function exportStudentToPDF(studentSummary: StudentProgressSummary, options?: ExportPDFOptions): Promise<void> {
  const [entries, template] = await Promise.all([
    getJournalEntriesForStudent(studentSummary.id, options?.entriesLimit ?? 15),
    getActiveTemplateForStudent(studentSummary.id)
  ]);

  const fields = template?.fields || [];
  const sortedEntries = [...entries].sort((a, b) => a.entryDate.localeCompare(b.entryDate));

  // Buka jendela baru untuk proses cetak
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('Pop-up terblokir oleh browser. Silakan aktifkan pop-up.');
  }

  // Bangun struktur dokumen cetak HTML
  let tableHeadersHtml = `
    <th style="width: 5%;">No</th>
    <th style="width: 15%;">Tanggal</th>
    <th style="width: 15%;">Status</th>
    <th>Detail Jurnal / Catatan</th>
  `;

  let tableRowsHtml = '';
  sortedEntries.forEach((entry, idx) => {
    let statusBadgeColor = 'color: #0d9488;'; // Emerald (Hadir)
    let statusLabel = 'Hadir';

    if (entry.status === 'leave') {
      statusBadgeColor = 'color: #d97706;'; // Amber (Izin)
      statusLabel = 'Izin';
    } else if (entry.status === 'sick') {
      statusBadgeColor = 'color: #0284c7;'; // Sky (Sakit)
      statusLabel = 'Sakit';
    }

    let detailContentHtml = '';

    if (entry.status !== 'present') {
      detailContentHtml = `<div style="font-style: italic; color: #4b5563;">Alasan: ${entry.notes || '---'}</div>`;
    } else {
      // Susun data field dinamis
      const answersList: string[] = [];
      fields.forEach(field => {
        const ans = entry.answers?.find(a => a.fieldId === field.id);
        let val = ans?.value || '';

        if (field.fieldType === 'Checkbox' && val) {
          try {
            const list = JSON.parse(val);
            if (Array.isArray(list)) val = list.join(', ');
          } catch {}
        } else if (field.fieldType === 'File Upload' && val) {
          val = `[Berkas Terlampir: ${val}]`;
        }

        if (val) {
          answersList.push(`<strong>${field.label}:</strong> ${val}`);
        }
      });

      detailContentHtml = answersList.length > 0 
        ? `<div style="display: flex; flex-direction: column; gap: 4px;">${answersList.map(a => `<div>${a}</div>`).join('')}</div>`
        : '<div style="color: #9ca3af;">Tidak ada isi jurnal harian.</div>';
    }

    tableRowsHtml += `
      <tr>
        <td style="text-align: center;">${idx + 1}</td>
        <td>${formatDate(entry.entryDate)}</td>
        <td style="font-weight: bold; ${statusBadgeColor}">${statusLabel}</td>
        <td>${detailContentHtml}</td>
      </tr>
    `;
  });

  const printDocumentHtml = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>Laporan Jurnal PKL - ${studentSummary.fullName}</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #111827;
          margin: 40px;
          line-height: 1.5;
        }
        .header {
          text-align: center;
          margin-bottom: 30px;
          border-bottom: 2px solid #111827;
          padding-bottom: 20px;
        }
        .header h1 {
          margin: 0;
          font-size: 20px;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .header p {
          margin: 5px 0 0 0;
          font-size: 12px;
          color: #4b5563;
        }
        .meta-table {
          width: 100%;
          margin-bottom: 30px;
          border-collapse: collapse;
          font-size: 13px;
        }
        .meta-table td {
          padding: 4px 8px;
        }
        .meta-table td.label {
          font-weight: bold;
          width: 18%;
          color: #374151;
        }
        .meta-table td.value {
          width: 32%;
        }
        .content-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          margin-bottom: 30px;
        }
        .content-table th, .content-table td {
          border: 1px solid #d1d5db;
          padding: 8px 10px;
          text-align: left;
        }
        .content-table th {
          background-color: #f3f4f6;
          color: #1f2937;
          font-weight: bold;
        }
        .content-table tr:nth-child(even) {
          background-color: #f9fafb;
        }
        .footer-sign {
          margin-top: 50px;
          display: flex;
          justify-content: space-between;
          font-size: 13px;
        }
        .sign-box {
          text-align: center;
          width: 200px;
        }
        .sign-space {
          height: 70px;
        }
        @media print {
          body { margin: 20px; }
          .content-table th { background-color: #f3f4f6 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        ${options?.simpleTitle
          ? '<h1>Jurnal Harian PKL</h1>'
          : `
        <h1>Laporan Monitoring Jurnal Harian PKL</h1>
        <p>Sistem Monitoring PKL Sekolah (SIMPKL)</p>
        `}
      </div>

      <table class="meta-table">
        <tr>
          <td class="label">Nama Siswa:</td>
          <td class="value">${studentSummary.fullName}</td>
          <td class="label">Tempat PKL:</td>
          <td class="value">${studentSummary.companyName}</td>
        </tr>
        <tr>
          <td class="label">NIS / Kelas:</td>
          <td class="value">${studentSummary.nis} / ${studentSummary.class}</td>
          <td class="label">Periode PKL:</td>
          <td class="value">${formatDate(studentSummary.startDate)} - ${formatDate(studentSummary.endDate)}</td>
        </tr>
        <tr>
          <td class="label">Rasio Keaktifan:</td>
          <td class="value">${studentSummary.completionRate}% (${studentSummary.completedDays} dari ${studentSummary.totalDays} Hari)</td>
          <td class="label">Guru Pembimbing:</td>
          <td class="value">${studentSummary.teacherName || '---'}</td>
        </tr>
      </table>

      <table class="content-table">
        <thead>
          <tr>
            ${tableHeadersHtml}
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>

      ${options?.includeSignature === false ? '' : `
      <div class="footer-sign">
        <div class="sign-box">
          <p>Siswa Magang</p>
          <div class="sign-space"></div>
          <p style="text-decoration: underline; font-weight: bold;">${studentSummary.fullName}</p>
        </div>
        <div class="sign-box">
          <p>Guru Pembimbing</p>
          <div class="sign-space"></div>
          <p style="text-decoration: underline; font-weight: bold;">${studentSummary.teacherName || '...............................'}</p>
        </div>
      </div>
      `}

      <script>
        window.onload = function() {
          window.print();
          // Tutup jendela setelah print dialog selesai (optional)
          // window.close();
        }
      </script>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(printDocumentHtml);
  printWindow.document.close();
}
