import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import {
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActivityReport,
  AparInspectionRecord,
  CorrectiveAction,
  DigitalDocumentAttachment,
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
import type { MonthlyReportSection, OfficialMonthlyK3Report } from '../utils/exportUtils';
import { compressImageToDataUrl } from '../utils/imageUtils';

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

const ACCIDENT_SERIES = [
  { key: 'ringan', label: 'Ringan', color: '#0f766e' },
  { key: 'serius', label: 'Serius', color: '#d97706' },
  { key: 'fatal', label: 'Fatal', color: '#dc2626' },
] as const;

type WorkHourInputDraft = {
  hariKerja: string;
  jamPerHari: string;
  deltaPekerja: string;
};

function getWorkHourInputError(draft: WorkHourInputDraft): string | null {
  const hariKerja = Number(draft.hariKerja);
  const jamPerHari = Number(draft.jamPerHari);
  const deltaPekerja = Number(draft.deltaPekerja);
  if ([draft.hariKerja, draft.jamPerHari, draft.deltaPekerja].some((value) => !value.trim())) {
    return 'Semua nilai jam kerja wajib diisi.';
  }
  if (!Number.isInteger(hariKerja) || hariKerja < 0 || hariKerja > 366) {
    return 'Hari kerja harus berupa bilangan bulat antara 0 dan 366.';
  }
  if (!Number.isInteger(jamPerHari) || jamPerHari < 0 || jamPerHari > 24) {
    return 'Jam per hari harus berupa bilangan bulat antara 0 dan 24.';
  }
  if (!Number.isInteger(deltaPekerja) || deltaPekerja < -5000 || deltaPekerja > 10000) {
    return 'Delta pekerja harus berupa bilangan bulat antara -5000 dan 10000.';
  }
  return null;
}

function workHourInputValues(draft: WorkHourInputDraft) {
  return {
    hariKerja: Number(draft.hariKerja),
    jamPerHari: Number(draft.jamPerHari),
    deltaPekerja: Number(draft.deltaPekerja),
  };
}

function ReportSectionTable({ section }: { section: MonthlyReportSection }) {
  return (
    <section className="official-report-section border border-slate-200 rounded-lg overflow-hidden">
      <div className="official-report-section-title bg-slate-50 px-3.5 py-2 border-b border-slate-200 font-bold text-xs text-[#0B3A53]">
        {section.title}
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            {section.headers.map((header, index) => (
              <th key={header} className={`py-2 px-3 font-semibold ${index === 0 ? 'text-left' : 'text-right'}`}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {section.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className={String(row[0]).startsWith('Total') ? 'bg-slate-50 font-bold' : ''}>
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={`py-1.5 px-3 ${
                    cellIndex === 0 ? 'text-left text-slate-800' : 'text-right font-mono tabular-nums text-slate-900'
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function AccidentTrendChart({ report }: { report: OfficialMonthlyK3Report }) {
  return (
    <section className="official-report-chart border border-slate-200 rounded-lg p-4" aria-label="Grafik rekap kecelakaan kerja">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h4 className="text-xs font-bold text-[#0B3A53]">E. Grafik Kecelakaan Kerja</h4>
          <p className="text-[11px] text-slate-500">Rekap sampai {MONTH_OPTIONS[report.month - 1]} {report.year}</p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
          {ACCIDENT_SERIES.map((series) => (
            <span key={series.key} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: series.color }} />
              {series.label}
            </span>
          ))}
        </div>
      </div>
      <svg
        viewBox="0 0 720 190"
        role="img"
        aria-label={`Grafik jumlah kecelakaan kerja berdasarkan kategori per bulan sampai ${MONTH_OPTIONS[report.month - 1]} ${report.year}`}
        className="w-full h-auto"
      >
        {[0, 1, 2, 3].map((line) => {
          const y = 145 - line * 36;
          return <line key={line} x1="38" y1={y} x2="710" y2={y} stroke="#e2e8f0" strokeWidth="1" />;
        })}
        {(() => {
          const maxValue = Math.max(
            1,
            ...report.monthlyAccidents.flatMap((month) => ACCIDENT_SERIES.map((series) => month[series.key]))
          );
          const groupWidth = 672 / Math.max(report.monthlyAccidents.length, 1);
          const barWidth = Math.min(8, groupWidth * 0.18);
          return report.monthlyAccidents.map((month, monthIndex) => {
            const center = 38 + (monthIndex + 0.5) * groupWidth;
            return (
              <g key={month.bulan}>
                {ACCIDENT_SERIES.map((series, seriesIndex) => {
                  const value = month[series.key];
                  const barHeight = (value / maxValue) * 108;
                  const x = center + (seriesIndex - 1) * (barWidth + 2) - barWidth / 2;
                  const y = 145 - barHeight;
                  return (
                    <g key={series.key}>
                      <title>{`${month.bulan} — ${series.label}: ${value} kasus`}</title>
                      <rect x={x} y={y} width={barWidth} height={barHeight} rx="1" fill={series.color} />
                    </g>
                  );
                })}
                <text x={center} y="165" textAnchor="middle" fill="#64748b" fontSize="11">
                  {month.bulan.slice(0, 3)}
                </text>
              </g>
            );
          });
        })()}
      </svg>
    </section>
  );
}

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
  const [tab, setTab] = useState<'resmi' | 'ekspor' | 'dokumen' | 'jam' | 'import'>('resmi');
  const [reportMonth, setReportMonth] = useState(() => (selectedMonth > 0 ? selectedMonth : 12));
  const [reportYear, setReportYear] = useState(selectedYear || 2026);
  const [workHourDrafts, setWorkHourDrafts] = useState<Record<string, WorkHourInputDraft>>({});
  const [showNewWorkHourForm, setShowNewWorkHourForm] = useState(false);
  const [newWorkHourYear, setNewWorkHourYear] = useState(String(selectedYear || 2026));
  const [newWorkHourMonth, setNewWorkHourMonth] = useState(1);
  const [newWorkHourDraft, setNewWorkHourDraft] = useState<WorkHourInputDraft>({
    hariKerja: '20',
    jamPerHari: '8',
    deltaPekerja: '0',
  });
  const [workHourError, setWorkHourError] = useState('');
  const [excelPreview, setExcelPreview] = useState<{
    fileName: string;
    summary: Record<string, number>;
    rawRows: Record<string, Record<string, unknown>[]>;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const excelRef = useRef<HTMLInputElement>(null);
  const reportFileRef = useRef<HTMLInputElement>(null);
  const [reportDocs, setReportDocs] = useState<DigitalDocumentAttachment[]>([]);
  const [reportPreview, setReportPreview] = useState<DigitalDocumentAttachment | null>(null);
  const [reportUploadError, setReportUploadError] = useState('');

  const reportStorageKey = `k3_report_documents_${reportYear}_${String(reportMonth).padStart(2, '0')}`;

  useEffect(() => {
    try {
      const stored = localStorage.getItem(reportStorageKey);
      setReportDocs(stored ? (JSON.parse(stored) as DigitalDocumentAttachment[]) : []);
    } catch {
      setReportDocs([]);
    }
  }, [reportStorageKey]);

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

  const printLeftSections = officialReport.sections.filter(
    (section) => !section.title.startsWith('A.2') && !section.title.startsWith('E.')
  );
  const printRightSections = officialReport.sections.filter((section) => section.title.startsWith('A.2'));

  const handlePrintOfficialReport = () => {
    const cleanup = () => document.body.classList.remove('printing-official-report');
    document.body.classList.add('printing-official-report');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  };

  const yearWorkHours = useMemo(
    () =>
      workHours
        .filter((w) => Number(w.tahun) === reportYear)
        .sort((a, b) => a.bulanKe - b.bulanKe),
    [workHours, reportYear]
  );
  const workHourYears = useMemo(
    () => Array.from(new Set([2026, 2027, reportYear, ...workHours.map((workHour) => Number(workHour.tahun))])).sort(),
    [workHours, reportYear]
  );
  const availableWorkMonths = useMemo(() => {
    const savedMonths = new Set(
      workHours
        .filter((workHour) => Number(workHour.tahun) === Number(newWorkHourYear))
        .map((workHour) => workHour.bulanKe)
    );
    return MONTH_OPTIONS.map((namaBulan, index) => ({
      bulanKe: index + 1,
      namaBulan: namaBulan.toUpperCase(),
    })).filter((month) => !savedMonths.has(month.bulanKe));
  }, [workHours, newWorkHourYear]);
  const selectedNewWorkHourMonth = availableWorkMonths.some((month) => month.bulanKe === newWorkHourMonth)
    ? newWorkHourMonth
    : availableWorkMonths[0]?.bulanKe || 0;

  const updateWorkHourDraft = (
    workHour: WorkHourPeriod,
    field: keyof WorkHourInputDraft,
    value: string
  ) => {
    setWorkHourDrafts((previous) => ({
      ...previous,
      [workHour.id]: {
        ...(previous[workHour.id] || {
          hariKerja: String(workHour.hariKerja),
          jamPerHari: String(workHour.jamPerHari),
          deltaPekerja: String(workHour.deltaPekerja),
        }),
        [field]: value,
      },
    }));
    setWorkHourError('');
  };

  const saveWorkHourDraft = async (workHour: WorkHourPeriod) => {
    const draft = workHourDrafts[workHour.id];
    if (!draft) return;
    const inputError = getWorkHourInputError(draft);
    if (inputError) {
      setWorkHourError(inputError);
      return;
    }

    setBusy(true);
    setWorkHourError('');
    try {
      await onUpsertWorkHour({
        existingId: workHour.id,
        idPeriode: workHour.idPeriode,
        tahun: workHour.tahun,
        bulanKe: workHour.bulanKe,
        namaBulan: workHour.namaBulan,
        tglMulai: workHour.tglMulai,
        tglSelesai: workHour.tglSelesai,
        ...workHourInputValues(draft),
      });
      setWorkHourDrafts((previous) => {
        const next = { ...previous };
        delete next[workHour.id];
        return next;
      });
      setStatusMsg(`Jam kerja ${workHour.namaBulan} ${workHour.tahun} berhasil disimpan.`);
    } finally {
      setBusy(false);
    }
  };

  const createWorkHourPeriod = async () => {
    const year = Number(newWorkHourYear);
    if (!Number.isInteger(year) || year < 2020 || year > 2100) {
      setWorkHourError('Tahun periode harus berupa bilangan bulat antara 2020 dan 2100.');
      return;
    }
    if (!selectedNewWorkHourMonth) {
      setWorkHourError(`Semua periode tahun ${year} sudah tersedia.`);
      return;
    }
    if (workHours.some((workHour) => Number(workHour.tahun) === year && workHour.bulanKe === selectedNewWorkHourMonth)) {
      setWorkHourError('Periode bulan tersebut sudah tersedia.');
      return;
    }
    const inputError = getWorkHourInputError(newWorkHourDraft);
    if (inputError) {
      setWorkHourError(inputError);
      return;
    }

    const month = selectedNewWorkHourMonth;
    const monthString = String(month).padStart(2, '0');
    const startDate = month === 1 ? `${year}-01-01` : `${year}-${String(month - 1).padStart(2, '0')}-20`;
    setBusy(true);
    setWorkHourError('');
    try {
      await onUpsertWorkHour({
        idPeriode: `JK-${year}-${monthString}`,
        tahun: year,
        bulanKe: month,
        namaBulan: MONTH_OPTIONS[month - 1].toUpperCase(),
        tglMulai: startDate,
        tglSelesai: `${year}-${monthString}-19`,
        ...workHourInputValues(newWorkHourDraft),
      });
      setReportYear(year);
      setShowNewWorkHourForm(false);
      setNewWorkHourDraft({ hariKerja: '20', jamPerHari: '8', deltaPekerja: '0' });
      setStatusMsg(`Periode jam kerja ${MONTH_OPTIONS[month - 1]} ${year} berhasil ditambahkan.`);
    } finally {
      setBusy(false);
    }
  };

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
      title = 'Register IBPR';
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
    else exportSingleModulePdf(`Laporan_K3_${slug}.pdf`, title, APP_CONFIG.appName, headers, rows);
  };

  const saveReportDocs = (docs: DigitalDocumentAttachment[]) => {
    setReportDocs(docs);
    try {
      localStorage.setItem(reportStorageKey, JSON.stringify(docs));
    } catch {
      setReportUploadError('Lampiran terlalu besar untuk penyimpanan browser.');
    }
  };

  const handleReportUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReportUploadError('');
    try {
      if (reportDocs.length >= 4) throw new Error('Maksimal 4 dokumen per periode laporan.');
      if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('Gunakan file PDF, JPG, PNG, atau WEBP.');
      }
      let dataUrl: string;
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImageToDataUrl(file, 900, 185000);
      } else {
        if (file.size > 100 * 1024) throw new Error('Ukuran PDF maksimal 100 KB.');
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Gagal membaca berkas laporan.'));
          reader.readAsDataURL(file);
        });
      }
      saveReportDocs([
        ...reportDocs,
        {
          id: `report_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          namaFile: file.name,
          mimeType: file.type,
          ukuranBytes: file.size,
          dataUrl,
          uploadedAt: new Date().toISOString().slice(0, 10),
        },
      ]);
    } catch (err) {
      setReportUploadError(err instanceof Error ? err.message : 'Gagal mengunggah laporan.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExcelPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    try {
      const parsed = await parseK3ExcelWorkbook(file);
      setExcelPreview({ fileName: file.name, ...parsed });
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal membaca file data.');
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
              ['dokumen', 'Dokumen & Lampiran Laporan'],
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
                onClick={handlePrintOfficialReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 font-medium cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Cetak
              </button>
            </div>
          </div>

          {/* Printable Formal Sheet */}
          <div className="official-report-print bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="report-screen-layout space-y-6">
              <div className="flex items-center gap-4 border-b-2 border-[#0B3A53] pb-4">
                <img src={APP_CONFIG.defaultLogoUrl} alt={`Logo ${APP_CONFIG.appName}`} className="w-12 h-14 object-contain" />
                <div>
                  <p className="text-xs font-bold tracking-wider text-[#0B3A53]">{APP_CONFIG.defaultCompanyName.toUpperCase()}</p>
                  <h3 className="text-lg font-bold text-slate-900">{officialReport.title}</h3>
                  <p className="text-xs text-slate-500">{officialReport.periodLabel}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {officialReport.sections.map((section) => (
                  <ReportSectionTable key={section.title} section={section} />
                ))}
              </div>

              <AccidentTrendChart report={officialReport} />

              <div className="pt-4 border-t border-slate-200 flex justify-between text-xs text-slate-700">
                <div>
                  <p>Disusun &amp; Diverifikasi oleh:</p>
                  <p className="font-bold text-[#0B3A53] mt-8">Ahmad Rizki, S.K3</p>
                  <p className="text-slate-500">Ketua Tim K3 / Ahli K3 Umum</p>
                </div>
                <div className="text-right">
                  <p>Kota Contoh, {new Date().toLocaleDateString('id-ID')}</p>
                  <p className="text-slate-500 mt-1">Sistem Manajemen K3 — PP 50/2012 &amp; ISO 45001:2018</p>
                </div>
              </div>
            </div>

            <div className="report-print-layout hidden">
              <header className="report-print-header">
                <img src={APP_CONFIG.defaultLogoUrl} alt="" />
                <div className="report-print-heading">
                  <p>{APP_CONFIG.defaultCompanyName.toUpperCase()}</p>
                  <h2>{officialReport.title}</h2>
                </div>
                <div className="report-print-meta">
                  <p><strong>Nama Perusahaan</strong><span>{APP_CONFIG.defaultCompanyName.toUpperCase()}</span></p>
                  <p><strong>Periode</strong><span>{MONTH_OPTIONS[reportMonth - 1]} {reportYear}</span></p>
                  <p><strong>Cut-off</strong><span>{officialReport.periodLabel.replace('Periode ', '')}</span></p>
                </div>
              </header>

              <div className="report-print-columns">
                <div className="report-print-column">
                  {printLeftSections.map((section) => (
                    <ReportSectionTable key={section.title} section={section} />
                  ))}
                </div>
                <div className="report-print-column">
                  {printRightSections.map((section) => (
                    <ReportSectionTable key={section.title} section={section} />
                  ))}
                  <AccidentTrendChart report={officialReport} />
                  <section className="report-print-approval">
                    <h3>F. PENGESAHAN</h3>
                    <p>Disetujui Oleh,</p>
                    <div className="report-print-signature">
                      <strong>Ahmad Rizki</strong>
                      <span>Ketua Tim K3</span>
                    </div>
                  </section>
                </div>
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
                Mengekspor seluruh 10 sheet database K3 (Inspeksi, APAR, Kejadian, Kegiatan, Jam Kerja, CAPA, APD, Darurat, IBPR, Audit).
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
                ['hiradc', '5. Register IBPR', `${hiradcAssessments.length} kajian`],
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

      {tab === 'dokumen' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Dokumen Laporan — {MONTH_OPTIONS[reportMonth - 1]} {reportYear}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Unggah PDF, JPG, PNG, atau WEBP sebagai bukti lampiran laporan periode ini.
              </p>
            </div>
            {canVerify && (
              <>
                <input
                  ref={reportFileRef}
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleReportUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => reportFileRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0B3A53] text-white px-4 py-2 text-xs font-semibold"
                >
                  <Upload className="h-4 w-4" /> Unggah Dokumen
                </button>
              </>
            )}
          </div>

          {reportUploadError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {reportUploadError}
            </div>
          )}

          {reportDocs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500">
              Belum ada dokumen lampiran untuk periode ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {reportDocs.map((doc) => (
                <div key={doc.id} className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0B3A53] truncate">{doc.namaFile}</p>
                    <p className="text-[11px] text-slate-500">
                      {Math.max(1, Math.round(doc.ukuranBytes / 1024))} KB • {doc.uploadedAt}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button type="button" onClick={() => setReportPreview(doc)} className="rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100" title="Pratinjau">
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <a href={doc.dataUrl} download={doc.namaFile} className="rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100" title="Unduh">
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    {canVerify && (
                      <button type="button" onClick={() => saveReportDocs(reportDocs.filter((item) => item.id !== doc.id))} className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50" title="Hapus">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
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
              {workHourYears.map((year) => (
                <option key={year} value={year}>Tahun {year}</option>
              ))}
            </select>
            {canVerify && (
              <button
                type="button"
                onClick={() => {
                  setShowNewWorkHourForm((visible) => {
                    if (!visible) setNewWorkHourYear(String(reportYear));
                    return !visible;
                  });
                  setWorkHourError('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#092e42]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Periode
              </button>
            )}
          </div>
          {workHourError && (
            <p className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{workHourError}</p>
          )}
          {showNewWorkHourForm && canVerify && (
            <div className="border-b border-slate-200 bg-slate-50 p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-[#0B3A53]">Tambah Periode Jam Kerja</h4>
                <p className="mt-1 text-[11px] text-slate-500">
                  Cut-off otomatis: 1–19 Januari atau tanggal 20 sampai 19 untuk bulan lainnya.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
                <label className="space-y-1">
                  <span className="block font-semibold text-slate-700">Tahun</span>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    step={1}
                    value={newWorkHourYear}
                    disabled={busy}
                    onChange={(event) => {
                      setNewWorkHourYear(event.target.value);
                      setWorkHourError('');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  />
                </label>
                {availableWorkMonths.length === 0 ? (
                  <p className="self-end rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 md:col-span-5">
                    Semua bulan tahun {newWorkHourYear} sudah memiliki data periode.
                  </p>
                ) : (
                  <>
                  <label className="space-y-1">
                    <span className="block font-semibold text-slate-700">Bulan</span>
                    <select
                      value={selectedNewWorkHourMonth}
                      disabled={busy}
                      onChange={(event) => setNewWorkHourMonth(Number(event.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                    >
                      {availableWorkMonths.map((month) => (
                        <option key={month.bulanKe} value={month.bulanKe}>{month.namaBulan}</option>
                      ))}
                    </select>
                  </label>
                  {([
                    ['hariKerja', 'Hari Kerja', 0, 366],
                    ['jamPerHari', 'Jam / Hari', 0, 24],
                    ['deltaPekerja', 'Delta Pekerja', -5000, 10000],
                  ] as const).map(([field, label, min, max]) => (
                    <label key={field} className="space-y-1">
                      <span className="block font-semibold text-slate-700">{label}</span>
                      <input
                        type="number"
                        min={min}
                        max={max}
                        step={1}
                        value={newWorkHourDraft[field]}
                        disabled={busy}
                        onChange={(event) => {
                          setNewWorkHourDraft((previous) => ({ ...previous, [field]: event.target.value }));
                          setWorkHourError('');
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                      />
                    </label>
                  ))}
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={createWorkHourPeriod}
                      className="w-full rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {busy ? 'Menyimpan...' : 'Simpan Periode'}
                    </button>
                  </div>
                  </>
                )}
              </div>
            </div>
          )}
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
                {yearWorkHours.map((w) => {
                  const draft = workHourDrafts[w.id] || {
                    hariKerja: String(w.hariKerja),
                    jamPerHari: String(w.jamPerHari),
                    deltaPekerja: String(w.deltaPekerja),
                  };
                  const isDirty =
                    draft.hariKerja !== String(w.hariKerja) ||
                    draft.jamPerHari !== String(w.jamPerHari) ||
                    draft.deltaPekerja !== String(w.deltaPekerja);

                  return (
                    <tr key={w.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#0B3A53]">{w.idPeriode}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">{w.namaBulan}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums text-slate-500">
                        {w.tglMulai} s.d. {w.tglSelesai}
                      </td>
                      {([
                        ['hariKerja', 0, 366],
                        ['jamPerHari', 0, 24],
                        ['deltaPekerja', -5000, 10000],
                      ] as const).map(([field, min, max]) => (
                        <td key={field} className="px-2 py-1.5 text-right">
                          {canVerify ? (
                            <input
                              type="number"
                              min={min}
                              max={max}
                              step={1}
                              aria-label={`${field === 'hariKerja' ? 'Hari Kerja' : field === 'jamPerHari' ? 'Jam per Hari' : 'Delta Pekerja'} ${w.namaBulan}`}
                              value={draft[field]}
                              disabled={busy}
                              onChange={(event) => updateWorkHourDraft(w, field, event.target.value)}
                              className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono tabular-nums focus:border-[#0B3A53] focus:outline-none focus:ring-1 focus:ring-[#0B3A53]"
                            />
                          ) : (
                            <span className="font-mono tabular-nums">
                              {field === 'deltaPekerja' && w.deltaPekerja >= 0 ? `+${w[field]}` : w[field]}
                            </span>
                          )}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        {canVerify && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!isDirty || busy}
                              onClick={() => saveWorkHourDraft(w)}
                              className="font-semibold text-emerald-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
                            >
                              Simpan
                            </button>
                            {isDirty && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setWorkHourDrafts((previous) => {
                                    const next = { ...previous };
                                    delete next[w.id];
                                    return next;
                                  });
                                  setWorkHourError('');
                                }}
                                className="text-slate-500 hover:underline disabled:opacity-50"
                              >
                                Batal
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {yearWorkHours.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Belum ada periode jam kerja tahun {reportYear}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'import' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53]">
            Impor Data K3 (.xlsx / .xlsm / .csv) — Sheet DB_INSPEKSI, DB_INSPEKSI_APAR, DB_KEJADIAN, MASTER_APAR, dll.
          </h3>
          <p className="text-slate-600">
            Unggah workbook Excel atau CSV database K3 untuk pratinjau dan sinkronisasi data ke aplikasi.
          </p>
          <input
            ref={excelRef}
            type="file"
            accept=".xlsx,.xlsm,.xls,.csv"
            onChange={handleExcelPick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => excelRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Pilih File (.xlsx / .xlsm / .csv)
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

      {reportPreview && (
        <div className="fixed inset-0 z-[60] bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-5xl w-full h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0B3A53] truncate">{reportPreview.namaFile}</p>
                <p className="text-[11px] text-slate-500">{reportPreview.mimeType}</p>
              </div>
              <div className="flex items-center gap-2">
                <a href={reportPreview.dataUrl} download={reportPreview.namaFile} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> Unduh
                </a>
                <button type="button" onClick={() => setReportPreview(null)} className="text-slate-500">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-3">
              {reportPreview.mimeType === 'application/pdf' ? (
                <iframe title={reportPreview.namaFile} src={reportPreview.dataUrl} className="h-full w-full rounded border-0" />
              ) : (
                <div className="h-full overflow-auto flex items-center justify-center">
                  <img src={reportPreview.dataUrl} alt={reportPreview.namaFile} className="max-h-full max-w-full object-contain" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
