import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Upload,
} from 'lucide-react';
import { TIRTA_PATRIOT_LOGO } from '../data/legacyTirtaPatriotData';
import type {
  ActivityReport,
  AparInspectionRecord,
  CorrectiveAction,
  EmergencyRecord,
  HiradcAssessment,
  IncidentReport,
  InspectionReport,
  InternalAuditRecord,
  MasterDataBundle,
  PpeInfrastructureRecord,
  WorkHourPeriod,
} from '../types/k3';
import {
  buildMonthlyK3ReportData,
  exportFullLegacyWorkbookExcel,
  exportOfficialMonthlyExcel,
  exportOfficialMonthlyPdf,
  exportSingleModuleExcel,
  exportSingleModulePdf,
  parseK3ExcelWorkbook,
} from '../utils/exportUtils';

interface RecapExportModuleProps {
  masterData: MasterDataBundle;
  inspections: InspectionReport[];
  aparInspections: AparInspectionRecord[];
  incidents: IncidentReport[];
  activities: ActivityReport[];
  ppeRecords: PpeInfrastructureRecord[];
  workHours: WorkHourPeriod[];
  correctiveActions: CorrectiveAction[];
  hiradcAssessments: HiradcAssessment[];
  emergencyRecords: EmergencyRecord[];
  internalAudits: InternalAuditRecord[];
  selectedMonth: number;
  selectedYear: number;
  canVerify: boolean;
  onUpsertWorkHour: (
    data: Omit<WorkHourPeriod, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> & {
      existingId?: string;
    }
  ) => Promise<void>;
  onImportExcelWorkbook: (rawRows: Record<string, Record<string, unknown>[]>) => Promise<void>;
}

const MONTH_OPTIONS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function RecapExportModule({
  masterData,
  inspections,
  aparInspections,
  incidents,
  activities,
  ppeRecords,
  workHours,
  correctiveActions,
  hiradcAssessments,
  emergencyRecords,
  internalAudits,
  selectedMonth,
  selectedYear,
  canVerify,
  onUpsertWorkHour,
  onImportExcelWorkbook,
}: RecapExportModuleProps) {
  const [tab, setTab] = useState<'resmi' | 'ekspor' | 'jam' | 'import'>('resmi');
  const [reportMonth, setReportMonth] = useState(() => (selectedMonth > 0 ? selectedMonth : 12));
  const [reportYear, setReportYear] = useState(selectedYear || 2026);
  const [editingJam, setEditingJam] = useState<WorkHourPeriod | null>(null);
  const [excelPreview, setExcelPreview] = useState<{
    fileName: string;
    summary: Record<string, number>;
    rawRows: Record<string, Record<string, unknown>[]>;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const excelRef = useRef<HTMLInputElement>(null);

  const officialReport = useMemo(
    () =>
      buildMonthlyK3ReportData({
        month: reportMonth,
        year: reportYear,
        workHours,
        incidents,
        inspections,
        activities,
        ppeRecords,
        jenisKegiatanRef: masterData.referensi.jenisKegiatanK3,
        itemApdRef: masterData.referensi.itemApdInfrastruktur,
      }),
    [reportMonth, reportYear, workHours, incidents, inspections, activities, ppeRecords, masterData]
  );

  const yearWorkHours = useMemo(
    () =>
      workHours
        .filter((w) => Number(w.tahun) === reportYear)
        .sort((a, b) => a.bulanKe - b.bulanKe),
    [workHours, reportYear]
  );

  // Build 8 specialized exports required by Module K
  const exportModuleReport = (
    key:
      | 'inspeksi'
      | 'temuan'
      | 'kecelakaan'
      | 'nearmiss'
      | 'hiradc'
      | 'capa'
      | 'audit'
      | 'kinerja',
    fmt: 'xlsx' | 'pdf'
  ) => {
    if (key === 'kinerja') {
      if (fmt === 'xlsx') exportOfficialMonthlyExcel(officialReport);
      else exportOfficialMonthlyPdf(officialReport);
      return;
    }

    let title = '';
    let headers: string[] = [];
    let rows: (string | number)[][] = [];

    if (key === 'inspeksi') {
      title = 'Laporan Inspeksi K3';
      headers = ['Tanggal', 'No Laporan', 'Jenis Inspeksi', 'Bagian', 'Area', 'Inspektor', 'Skor %', 'Temuan', 'Status'];
      rows = inspections.map((r) => [r.tanggal, r.nomorLaporan, r.jenisInspeksi, r.namaBagian, r.namaArea, r.namaInspektor, r.skorKepatuhan, r.itemTidakSesuai, r.statusTL]);
    } else if (key === 'temuan') {
      title = 'Laporan Temuan K3 (Inspeksi & Kejadian Open)';
      headers = ['Nomor', 'Tanggal', 'Sumber', 'Bagian', 'Area', 'Uraian Temuan', 'Risiko', 'Status'];
      rows = [
        ...inspections.filter((r) => r.itemTidakSesuai > 0).map((r) => [r.nomorLaporan, r.tanggal, r.jenisInspeksi, r.namaBagian, r.namaArea, r.catatan, r.tingkatRisiko, r.statusTL]),
        ...incidents.filter((r) => r.statusTL !== 'Closed').map((r) => [r.nomorLaporan, r.tanggal, r.jenisKejadian, r.namaBagian, r.namaArea, r.deskripsi, r.tingkatRisiko, r.statusTL]),
      ];
    } else if (key === 'kecelakaan') {
      title = 'Laporan Kecelakaan Kerja';
      headers = ['Tanggal', 'No Laporan', 'Kategori', 'Hari Hilang', 'Bagian', 'Area', 'Kronologi', 'Tindak Lanjut', 'Status'];
      rows = incidents
        .filter((r) => r.jenisKejadian === 'Kecelakaan Kerja')
        .map((r) => [r.tanggal, r.nomorLaporan, r.kategoriKecelakaan || '-', r.hariKerjaHilang || 0, r.namaBagian, r.namaArea, r.deskripsi, r.tindakanPerbaikan, r.statusTL]);
    } else if (key === 'nearmiss') {
      title = 'Laporan Near Miss, Unsafe Condition & Unsafe Action';
      headers = ['Tanggal', 'No Laporan', 'Jenis', 'Bagian', 'Area', 'Kronologi', 'Risiko', 'PIC', 'Status'];
      rows = incidents
        .filter((r) => r.jenisKejadian !== 'Kecelakaan Kerja')
        .map((r) => [r.tanggal, r.nomorLaporan, r.jenisKejadian, r.namaBagian, r.namaArea, r.deskripsi, r.tingkatRisiko, r.penanggungJawab, r.statusTL]);
    } else if (key === 'hiradc') {
      title = 'Register HIRADC / IBPR';
      headers = ['No Dokumen', 'Bagian', 'Area', 'Aktivitas', 'Bahaya', 'Skor Awal', 'Pengendalian', 'Residual', 'PIC', 'Status'];
      rows = hiradcAssessments.map((h) => [h.nomorDokumen, h.namaBagian, h.namaArea, h.aktivitasPekerjaan, h.sumberBahaya, `${h.skorRisiko} (${h.tingkatRisiko})`, h.rencanaPengendalian, `${h.residualSkor} (${h.residualTingkat})`, h.picPengendalian, h.status]);
    } else if (key === 'capa') {
      title = 'Laporan Tindak Lanjut Perbaikan (CAPA)';
      headers = ['No CAPA', 'Sumber', 'Tanggal', 'Bagian', 'Area', 'Temuan', 'Tahap', 'PIC', 'Target'];
      rows = correctiveActions.map((c) => [c.nomorCapa, c.sumberModul, c.tanggalIdentifikasi, c.namaBagian, c.namaArea, c.deskripsiTemuan, c.tahap, c.picNama, c.targetSelesai]);
    } else if (key === 'audit') {
      title = 'Laporan Audit Internal SMK3';
      headers = ['No Audit', 'Standar', 'Tanggal', 'Bagian', 'Auditor', 'Skor %', 'Sesuai', 'Minor', 'Major', 'Status'];
      rows = internalAudits.map((a) => [a.nomorAudit, a.standar, a.tanggal, a.namaBagian, a.auditor, a.skorKepatuhan, a.jumlahSesuai, a.jumlahMinor, a.jumlahMajor, a.statusAudit]);
    }

    const slug = key.toUpperCase();
    if (fmt === 'xlsx') exportSingleModuleExcel(`Laporan_K3_${slug}.xlsx`, title, headers, rows);
    else exportSingleModulePdf(`Laporan_K3_${slug}.pdf`, title, 'Perumda Air Minum Tirta Patriot', headers, rows);
  };

  const handleExcelPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    try {
      const parsed = await parseK3ExcelWorkbook(file);
      setExcelPreview({ fileName: file.name, ...parsed });
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal membaca workbook Excel.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">Laporan Resmi Bulanan K3, Ekspor Excel/PDF &amp; Jam Kerja</h2>
          <p className="text-xs text-slate-500">
            Format resmi Bagian A–E lengkap (FR, SR, Man-Hours), ekspor 8 laporan modul, editor jam kerja aman, dan impor workbook Excel (.xlsx/.xlsm).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          {(
            [
              ['resmi', 'Laporan Bulanan Resmi'],
              ['ekspor', 'Pusat Ekspor 8 Laporan'],
              ['jam', 'Jam Kerja Aman (FR/SR)'],
              ['import', 'Impor Workbook Excel'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                tab === k ? 'bg-[#0B3A53] text-white' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {statusMsg}
        </div>
      )}

      {tab === 'resmi' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 no-print text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">Pilih Periode Laporan:</span>
              <select
                value={reportMonth}
                onChange={(e) => setReportMonth(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              >
                {MONTH_OPTIONS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {i + 1}. {m}
                  </option>
                ))}
              </select>
              <select
                value={reportYear}
                onChange={(e) => setReportYear(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              >
                <option value={2026}>2026</option>
                <option value={2027}>2027</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => exportOfficialMonthlyExcel(officialReport)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-3.5 py-2 font-semibold cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" /> Unduh Excel Resmi
              </button>
              <button
                type="button"
                onClick={() => exportOfficialMonthlyPdf(officialReport)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-3.5 py-2 font-semibold cursor-pointer"
              >
                <FileText className="w-4 h-4" /> Unduh PDF Resmi
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 font-medium cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Cetak
              </button>
            </div>
          </div>

          {/* Printable Formal Sheet */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-4 border-b-2 border-[#0B3A53] pb-4">
              <img src={TIRTA_PATRIOT_LOGO} alt="Logo Perumda Tirta Patriot" className="w-12 h-14 object-contain" />
              <div>
                <p className="text-xs font-bold tracking-wider text-[#0B3A53]">PERUMDA AIR MINUM TIRTA PATRIOT KOTA BEKASI</p>
                <h3 className="text-lg font-bold text-slate-900">{officialReport.title}</h3>
                <p className="text-xs text-slate-500">{officialReport.periodLabel}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {officialReport.sections.map((sec) => (
                <div key={sec.title} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 font-bold text-xs text-[#0B3A53]">
                    {sec.title}
                  </div>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        {sec.headers.map((h, i) => (
                          <th key={h} className={`py-2 px-3 font-semibold ${i === 0 ? 'text-left' : 'text-right'}`}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sec.rows.map((row, idx) => (
                        <tr key={idx} className={String(row[0]).startsWith('Total') ? 'bg-slate-50 font-bold' : ''}>
                          {row.map((cell, ci) => (
                            <td
                              key={ci}
                              className={`py-1.5 px-3 ${ci === 0 ? 'text-left text-slate-800' : 'text-right font-mono tabular-nums text-slate-900'}`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-between text-xs text-slate-700">
              <div>
                <p>Disusun &amp; Diverifikasi oleh:</p>
                <p className="font-bold text-[#0B3A53] mt-8">Raditya Dwi Saputra, S.P</p>
                <p className="text-slate-500">Ketua Tim K3 / Ahli K3 Umum</p>
              </div>
              <div className="text-right">
                <p>Bekasi, {new Date().toLocaleDateString('id-ID')}</p>
                <p className="text-slate-500 mt-1">Sistem Manajemen K3 — PP 50/2012 &amp; ISO 45001:2018</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'ekspor' && (
        <div className="space-y-4">
          <div className="bg-[#0B3A53] text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold">Ekspor Workbook Database Lengkap Multi-Sheet (.xlsx)</h3>
              <p className="text-xs text-slate-200 mt-0.5">
                Mengekspor seluruh 10 sheet database K3 (Inspeksi, APAR, Kejadian, Kegiatan, Jam Kerja, CAPA, APD, Darurat, HIRADC, Audit).
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                exportFullLegacyWorkbookExcel({
                  inspections,
                  aparInspections,
                  incidents,
                  activities,
                  workHours,
                  correctiveActions,
                  ppeRecords,
                  emergencyRecords,
                  hiradcAssessments,
                  internalAudits,
                })
              }
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" /> Unduh Full Workbook Excel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(
              [
                ['inspeksi', '1. Laporan Inspeksi K3', `${inspections.length} rekaman`],
                ['temuan', '2. Laporan Temuan K3', `${inspections.filter((i) => i.itemTidakSesuai > 0).length + incidents.filter((i) => i.statusTL !== 'Closed').length} item`],
                ['kecelakaan', '3. Laporan Kecelakaan Kerja', `${incidents.filter((i) => i.jenisKejadian === 'Kecelakaan Kerja').length} kasus`],
                ['nearmiss', '4. Laporan Near Miss & Kondisi', `${incidents.filter((i) => i.jenisKejadian !== 'Kecelakaan Kerja').length} laporan`],
                ['hiradc', '5. Register HIRADC / IBPR', `${hiradcAssessments.length} kajian`],
                ['capa', '6. Laporan Tindak Lanjut (CAPA)', `${correctiveActions.length} tiket`],
                ['audit', '7. Laporan Audit Internal SMK3', `${internalAudits.length} audit`],
                ['kinerja', '8. Kinerja Bulanan Resmi', `${MONTH_OPTIONS[reportMonth - 1]} ${reportYear}`],
              ] as const
            ).map(([key, label, countText]) => (
              <div key={key} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-[#0B3A53]">{label}</h4>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">{countText}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => exportModuleReport(key, 'xlsx')}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => exportModuleReport(key, 'pdf')}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-red-700" /> PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'jam' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0B3A53]" />
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Basis Data Jam Kerja Aman (Tahun {reportYear})
              </h3>
            </div>
            <select
              value={reportYear}
              onChange={(e) => setReportYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              <option value={2026}>Tahun 2026</option>
              <option value={2027}>Tahun 2027</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">ID Periode</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Bulan</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Cut-Off</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Hari Kerja</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Jam / Hari</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Delta Pekerja</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {yearWorkHours.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#0B3A53]">{w.idPeriode}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{w.namaBulan}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-500">
                      {w.tglMulai} s.d. {w.tglSelesai}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{w.hariKerja}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{w.jamPerHari}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                      {w.deltaPekerja >= 0 ? `+${w.deltaPekerja}` : w.deltaPekerja}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {canVerify && (
                        <button
                          type="button"
                          onClick={() => setEditingJam({ ...w })}
                          className="text-[#0B3A53] font-medium hover:underline cursor-pointer"
                        >
                          Sesuaikan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'import' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53]">
            Impor Workbook Excel K3 (.xlsx / .xlsm) — Sheet DB_INSPEKSI, DB_INSPEKSI_APAR, DB_KEJADIAN, MASTER_APAR, dll.
          </h3>
          <p className="text-slate-600">
            Unggah file Excel Master Laporan K3 Tirta Patriot untuk pratinjau isi sheet dan sinkronisasi data ke aplikasi.
          </p>
          <input
            ref={excelRef}
            type="file"
            accept=".xlsx,.xlsm,.xls"
            onChange={handleExcelPick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => excelRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Pilih File Excel (.xlsx / .xlsm)
          </button>

          {excelPreview && (
            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-3">
              <p className="font-bold text-slate-900">Pratinjau File: {excelPreview.fileName}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(excelPreview.summary).map(([sheet, count]) => (
                  <div key={sheet} className="bg-white border border-slate-200 rounded p-2">
                    <span className="font-mono font-bold text-[#0B3A53] block">{sheet}</span>
                    <span className="text-slate-600 tabular-nums">{count} baris</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onImportExcelWorkbook(excelPreview.rawRows);
                    setStatusMsg(`Workbook "${excelPreview.fileName}" berhasil diproses & disinkronkan.`);
                    setExcelPreview(null);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2 font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Memproses...' : 'Terapkan Data Workbook ke Sistem'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* WorkHour Edit Modal */}
      {editingJam && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#0B3A53]">
              Sesuaikan Jam Kerja — {editingJam.namaBulan} {editingJam.tahun}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Hari Kerja</span>
                <input
                  type="number"
                  min={0}
                  max={31}
                  value={editingJam.hariKerja}
                  onChange={(e) => setEditingJam({ ...editingJam, hariKerja: Number(e.target.value) })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Jam / Hari</span>
                <input
                  type="number"
                  min={0}
                  max={24}
                  value={editingJam.jamPerHari}
                  onChange={(e) => setEditingJam({ ...editingJam, jamPerHari: Number(e.target.value) })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Delta Pekerja</span>
                <input
                  type="number"
                  value={editingJam.deltaPekerja}
                  onChange={(e) => setEditingJam({ ...editingJam, deltaPekerja: Number(e.target.value) })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingJam(null)} className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer">
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onUpsertWorkHour({
                      existingId: editingJam.id,
                      idPeriode: editingJam.idPeriode,
                      tahun: editingJam.tahun,
                      bulanKe: editingJam.bulanKe,
                      namaBulan: editingJam.namaBulan,
                      tglMulai: editingJam.tglMulai,
                      tglSelesai: editingJam.tglSelesai,
                      hariKerja: editingJam.hariKerja,
                      jamPerHari: editingJam.jamPerHari,
                      deltaPekerja: editingJam.deltaPekerja,
                    });
                    setEditingJam(null);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer"
              >
                Simpan Jam Kerja
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
