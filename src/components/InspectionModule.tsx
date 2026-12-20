import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileSpreadsheet,
  FileText,
  Flame,
  Image as ImageIcon,
  Plus,
  QrCode,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { resolvePeriodeBulan } from '../data/masterDataSeed';
import {
  exportSingleModuleExcel,
  exportSingleModulePdf,
  exportToCsv,
} from '../utils/exportUtils';
import { compressImageToDataUrl } from '../utils/imageUtils';
import { buildK3QrPayload, generateQrDataUrl } from '../utils/qrUtils';
import { RiskLabel, StatusLabel } from './StatusText';
import type {
  AparInspectionRecord,
  AparPartDocumentation,
  ChecklistResultEntry,
  CorrectiveAction,
  EmergencyRecord,
  InspectionReport,
  MasterDataBundle,
  StatusTL,
} from '../types/k3';

interface InspectionModuleProps {
  inspections: InspectionReport[];
  aparInspections: AparInspectionRecord[];
  emergencyAssets: EmergencyRecord[];
  masterData: MasterDataBundle;
  selectedMonth: number;
  isAdmin: boolean;
  canEdit: boolean;
  onCreateInspection: (
    data: Omit<InspectionReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onCreateAparBatch: (
    items: Omit<AparInspectionRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>[],
    parentInspection: Omit<InspectionReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdateInspection: (
    id: string,
    updates: {
      statusTL: StatusTL;
      tindakLanjut: string;
      catatan: string;
      rekomendasi?: string;
      tingkatRisiko: string;
      fotoDataUrl?: string;
      dokumentasiTambahan?: string[];
      hasilChecklist?: ChecklistResultEntry[];
    }
  ) => Promise<void>;
  onUpdateAparInspection: (
    id: string,
    updates: {
      manoMeter: string;
      fisikTabung: string;
      pinPengaman: string;
      selangNozzle: string;
      status: 'OK' | 'TEMUAN';
      keterangan?: string;
      fotoDataUrl?: string;
      dokumentasiBagian?: AparPartDocumentation;
    }
  ) => Promise<void>;
  onDeleteInspection: (id: string) => Promise<void>;
  onDeleteAparInspection: (id: string) => Promise<void>;
  onEscalateToCapa: (
    draft: Omit<CorrectiveAction, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
}

type AparPartKey = keyof AparPartDocumentation;

interface AparBatchEntryState {
  manoMeter: string;
  fisikTabung: string;
  pinPengaman: string;
  selangNozzle: string;
  status: 'OK' | 'TEMUAN';
  ket: string;
  fotoDataUrl?: string;
  dokumentasiBagian?: AparPartDocumentation;
}

const APAR_PART_META: { key: AparPartKey; label: string; shortLabel: string }[] = [
  { key: 'manometer', label: 'Manometer / Tekanan', shortLabel: 'Manometer' },
  { key: 'fisikTabung', label: 'Fisik Tabung', shortLabel: 'Tabung' },
  { key: 'pinPengaman', label: 'Pin Pengaman & Segel', shortLabel: 'Pin' },
  { key: 'selangNozzle', label: 'Selang & Nozzle', shortLabel: 'Selang' },
];

function countInspectionPhotos(r: InspectionReport): number {
  let count = r.fotoDataUrl ? 1 : 0;
  if (r.dokumentasiTambahan?.length) count += r.dokumentasiTambahan.length;
  if (r.hasilChecklist?.length) {
    count += r.hasilChecklist.filter((c) => Boolean(c.fotoDataUrl)).length;
  }
  return count;
}

function countAparPhotos(r: AparInspectionRecord): number {
  let count = r.fotoDataUrl ? 1 : 0;
  if (r.dokumentasiBagian) {
    for (const part of APAR_PART_META) {
      if (r.dokumentasiBagian[part.key]) count++;
    }
  }
  return count;
}

export function InspectionModule({
  inspections,
  aparInspections,
  emergencyAssets,
  masterData,
  selectedMonth,
  isAdmin,
  canEdit,
  onCreateInspection,
  onCreateAparBatch,
  onUpdateInspection,
  onUpdateAparInspection,
  onDeleteInspection,
  onDeleteAparInspection,
  onEscalateToCapa,
}: InspectionModuleProps) {
  const [subTab, setSubTab] = useState<'checklist' | 'apar'>('checklist');
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [filterForm, setFilterForm] = useState('ALL');
  const [detailItem, setDetailItem] = useState<InspectionReport | null>(null);
  const [detailAparItem, setDetailAparItem] = useState<AparInspectionRecord | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<{ src: string; caption: string } | null>(null);
  const [qrModal, setQrModal] = useState<{ title: string; subtitle: string; url: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Checklist Form States
  const defaultJenis = masterData.formInspeksi[0]?.jenisInspeksi || 'Inspeksi APAR';
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [jenisInspeksi, setJenisInspeksi] = useState(defaultJenis);
  const [kodeBagian, setKodeBagian] = useState(masterData.bagian[0]?.kodeBagian || 'BG-07');
  const [kodeArea, setKodeArea] = useState(masterData.area[0]?.kodeArea || 'AR-02');
  const [idInspektor, setIdInspektor] = useState(
    masterData.pekerja.find((p) => p.statusInspektor === 'Ya')?.idPekerja ||
      masterData.pekerja[0]?.idPekerja ||
      'PK-001'
  );
  const [tingkatRisiko, setTingkatRisiko] = useState(
    masterData.referensi.tingkatRisiko[0] || 'Low (Rendah)'
  );
  const [catatan, setCatatan] = useState('');
  const [rekomendasi, setRekomendasi] = useState('');
  const [tindakLanjut, setTindakLanjut] = useState('');
  const [fotoDataUrl, setFotoDataUrl] = useState('');
  const [dokumentasiTambahan, setDokumentasiTambahan] = useState<string[]>([]);

  // APAR Batch Form States
  const aparUnits = useMemo(() => {
    const groups = new Set<string>();
    emergencyAssets
      .filter((a) => a.tipe === 'Fasilitas Darurat' && a.subUnit)
      .forEach((a) => groups.add(String(a.subUnit)));
    return [...groups];
  }, [emergencyAssets]);
  const [selectedAparSubUnit, setSelectedAparSubUnit] = useState(() => aparUnits[0] || 'KANTOR PUSAT');
  const [aparBatchFotoUrl, setAparBatchFotoUrl] = useState('');
  const [aparEntries, setAparEntries] = useState<Record<string, AparBatchEntryState>>({});

  const templateItems = useMemo(
    () =>
      masterData.checklistItems
        .filter((c) => c.jenisInspeksi === jenisInspeksi)
        .sort((a, b) => a.noItem - b.noItem),
    [masterData.checklistItems, jenisInspeksi]
  );

  const [checklistState, setChecklistState] = useState<
    Record<number, { kondisi: 'Sesuai' | 'Tidak Sesuai' | 'N/A'; ket: string; fotoDataUrl?: string }>
  >({});

  const handleJenisChange = (val: string) => {
    setJenisInspeksi(val);
    setChecklistState({});
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const compressed = await compressImageToDataUrl(file, 800, 185000);
      setFotoDataUrl(compressed);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handleAddExtraPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const remaining = Math.max(0, 4 - dokumentasiTambahan.length);
      const selected = files.slice(0, remaining);
      const compressedList = await Promise.all(
        selected.map((f) => compressImageToDataUrl(f, 640, 85000))
      );
      setDokumentasiTambahan((prev) => [...prev, ...compressedList].slice(0, 4));
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto dokumentasi.');
    }
  };

  const handleChecklistItemPhotoUpload = async (
    noItem: number,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 520, 48000);
      setChecklistState((prev) => {
        const cur = prev[noItem] || { kondisi: 'Sesuai' as const, ket: '' };
        return { ...prev, [noItem]: { ...cur, fotoDataUrl: compressed } };
      });
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto butir checklist.');
    }
  };

  const handleAparBatchFotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 800, 185000);
      setAparBatchFotoUrl(compressed);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto dokumentasi APAR.');
    }
  };

  const handleAparRowPhotoUpload = async (
    assetId: string,
    partKey: AparPartKey | 'unit',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed =
        partKey === 'unit'
          ? await compressImageToDataUrl(file, 640, 85000)
          : await compressImageToDataUrl(file, 520, 48000);

      setAparEntries((prev) => {
        const cur: AparBatchEntryState = prev[assetId] || {
          manoMeter: 'Hijau',
          fisikTabung: 'B',
          pinPengaman: 'T',
          selangNozzle: 'B',
          status: 'OK',
          ket: '',
        };
        if (partKey === 'unit') {
          return { ...prev, [assetId]: { ...cur, fotoDataUrl: compressed } };
        }
        return {
          ...prev,
          [assetId]: {
            ...cur,
            dokumentasiBagian: { ...(cur.dokumentasiBagian || {}), [partKey]: compressed },
          },
        };
      });
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto bagian APAR.');
    }
  };

  const handleOpenQr = async (code: string, label: string, type: 'AREA' | 'APAR' = 'AREA') => {
    const url = await generateQrDataUrl(buildK3QrPayload(type, code, label));
    setQrModal({ title: `${type} ${code}`, subtitle: label, url });
  };

  const handleSubmitChecklist = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const formMeta = masterData.formInspeksi.find((f) => f.jenisInspeksi === jenisInspeksi);
      const bagMeta = masterData.bagian.find((b) => b.kodeBagian === kodeBagian);
      const areaMeta = masterData.area.find((a) => a.kodeArea === kodeArea);
      const workerMeta = masterData.pekerja.find((p) => p.idPekerja === idInspektor);

      const hasilChecklist: ChecklistResultEntry[] = templateItems.map((item) => {
        const entry = checklistState[item.noItem];
        return {
          noItem: item.noItem,
          itemPemeriksaan: item.itemPemeriksaan,
          standarKriteria: item.standarKriteria,
          kondisi: entry?.kondisi || 'Sesuai',
          keterangan: entry?.ket || '',
          ...(entry?.fotoDataUrl ? { fotoDataUrl: entry.fotoDataUrl } : {}),
        };
      });

      const totalItem = hasilChecklist.length;
      const itemSesuai = hasilChecklist.filter((h) => h.kondisi === 'Sesuai').length;
      const itemTidakSesuai = hasilChecklist.filter((h) => h.kondisi === 'Tidak Sesuai').length;
      const applicable = hasilChecklist.filter((h) => h.kondisi !== 'N/A').length;
      const skorKepatuhan = applicable > 0 ? Number(((itemSesuai / applicable) * 100).toFixed(1)) : 100;

      const noLaporan = `DEM/K3/INSP/${tanggal.replace(/-/g, '')}/${String(inspections.length + 1).padStart(3, '0')}`;
      const statusTL: StatusTL = itemTidakSesuai > 0 ? 'Open' : 'Closed';

      const firstItemPhoto = hasilChecklist.find((h) => h.fotoDataUrl)?.fotoDataUrl;
      const primaryFoto = fotoDataUrl || firstItemPhoto || '';

      await onCreateInspection({
        nomorLaporan: noLaporan,
        tanggal,
        periodeBulan: resolvePeriodeBulan(tanggal),
        kodeForm: formMeta?.kodeForm || 'FORM-DEM-K3',
        jenisInspeksi,
        kodeBagian,
        namaBagian: bagMeta?.namaBagian || kodeBagian,
        kodeArea,
        namaArea: areaMeta?.namaArea || kodeArea,
        zona: areaMeta?.zona || '-',
        idInspektor,
        namaInspektor: workerMeta?.namaPekerja || idInspektor,
        tingkatRisiko,
        statusTL,
        totalItem,
        itemSesuai,
        itemTidakSesuai,
        skorKepatuhan,
        catatan,
        rekomendasi,
        tindakLanjut,
        fotoDataUrl: primaryFoto || undefined,
        dokumentasiTambahan: dokumentasiTambahan.length > 0 ? dokumentasiTambahan : undefined,
        hasilChecklist,
      });

      if (itemTidakSesuai > 0) {
        const temuanList = hasilChecklist
          .filter((h) => h.kondisi === 'Tidak Sesuai')
          .map((h) => `${h.itemPemeriksaan} (${h.keterangan || 'Tidak Sesuai'})`)
          .join('; ');
        const firstTemuanFoto = hasilChecklist.find((h) => h.kondisi === 'Tidak Sesuai' && h.fotoDataUrl)?.fotoDataUrl;
        await onEscalateToCapa({
          nomorCapa: `CAPA-${tanggal.replace(/-/g, '')}-${String(inspections.length + 1).padStart(2, '0')}`,
          sumberModul: 'Inspeksi',
          referensiNomor: noLaporan,
          tanggalIdentifikasi: tanggal,
          kodeBagian,
          namaBagian: bagMeta?.namaBagian || kodeBagian,
          kodeArea,
          namaArea: areaMeta?.namaArea || kodeArea,
          deskripsiTemuan: `${jenisInspeksi}: ${temuanList}`.slice(0, 950),
          tingkatRisiko,
          tahap: 'Identifikasi',
          picNama: workerMeta?.namaPekerja || 'Tim K3',
          targetSelesai: new Date(new Date(tanggal).getTime() + 14 * 86400000).toISOString().slice(0, 10),
          rencanaPerbaikan: rekomendasi || tindakLanjut || 'Segera lakukan perbaikan sesuai standar K3.',
          fotoSebelumDataUrl: firstTemuanFoto || primaryFoto || undefined,
          riwayat: [
            {
              tanggal,
              tahap: 'Identifikasi',
              aktor: workerMeta?.namaPekerja || 'Tim K3',
              catatan: `Temuan otomatis dari ${noLaporan}.`,
            },
          ],
        });
      }

      setShowForm(false);
      setCatatan('');
      setRekomendasi('');
      setTindakLanjut('');
      setFotoDataUrl('');
      setDokumentasiTambahan([]);
      setChecklistState({});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan inspeksi.');
    } finally {
      setSubmitting(false);
    }
  };

  const aparListForUnit = useMemo(
    () =>
      emergencyAssets.filter(
        (a) => a.tipe === 'Fasilitas Darurat' && (a.subUnit || a.namaArea) === selectedAparSubUnit
      ),
    [emergencyAssets, selectedAparSubUnit]
  );

  const handleSubmitAparBatch = async (e: FormEvent) => {
    e.preventDefault();
    if (aparListForUnit.length === 0) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const workerMeta = masterData.pekerja.find((p) => p.idPekerja === idInspektor);
      const inspName = workerMeta?.namaPekerja || idInspektor;
      const stamp = `${tanggal.replace(/-/g, '')}-${String(aparInspections.length + 1).padStart(3, '0')}`;
      const idInspeksi = `INSP-APAR-${stamp}`;
      const noLaporan = `DEM/K3/APAR/${tanggal.slice(0, 7).replace('-', '/')}/${String(inspections.length + 1).padStart(3, '0')}`;

      const batchItems: Omit<AparInspectionRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>[] = [];
      let temuanCount = 0;

      aparListForUnit.forEach((asset, idx) => {
        const entry = aparEntries[asset.id];
        const status: 'OK' | 'TEMUAN' = entry?.status || 'OK';
        if (status === 'TEMUAN') temuanCount++;
        batchItems.push({
          idInspeksiApar: `APR-${stamp}-${idx + 1}`,
          idInspeksi,
          noLaporan,
          tanggalInspeksi: tanggal,
          periodeBulan: resolvePeriodeBulan(tanggal),
          kelompok: asset.kelompok || selectedAparSubUnit,
          subUnit: asset.subUnit || selectedAparSubUnit,
          unitKerja: asset.namaArea,
          kodeBagian: asset.kodeBagian || 'BG-02',
          jenisApar: asset.jenisApar || 'Powder (ABC)',
          ukuran: asset.ukuran || '3 KG',
          volume: asset.volume || 1,
          satuan: asset.satuan || 'tabung',
          kodeApar: asset.kodeAset,
          tglPengisian: asset.tanggal,
          labelApar: 'Ada',
          manoMeter: entry?.manoMeter || 'Hijau',
          fisikTabung: entry?.fisikTabung || 'B',
          pinPengaman: entry?.pinPengaman || 'T',
          selangNozzle: entry?.selangNozzle || 'B',
          status,
          keterangan: entry?.ket || '',
          fotoDataUrl: entry?.fotoDataUrl || undefined,
          dokumentasiBagian: entry?.dokumentasiBagian,
          inspektor: inspName,
        });
      });

      const firstAsset = aparListForUnit[0];
      const firstRowPhoto = batchItems.find((b) => b.fotoDataUrl)?.fotoDataUrl;
      await onCreateAparBatch(batchItems, {
        nomorLaporan: noLaporan,
        tanggal,
        periodeBulan: resolvePeriodeBulan(tanggal),
        kodeForm: 'FORM-DEM-K3-007.1',
        jenisInspeksi: 'Inspeksi APAR',
        kodeBagian: firstAsset.kodeBagian || 'BG-02',
        namaBagian:
          masterData.bagian.find((b) => b.kodeBagian === firstAsset.kodeBagian)?.namaBagian ||
          'Tim K3 / Umum',
        kodeArea: firstAsset.kodeArea || 'AR-01',
        namaArea: selectedAparSubUnit,
        zona: 'Darurat',
        idInspektor,
        namaInspektor: inspName,
        tingkatRisiko: temuanCount > 0 ? 'High (Tinggi)' : 'Low (Rendah)',
        statusTL: temuanCount > 0 ? 'Open' : 'Closed',
        totalItem: batchItems.length,
        itemSesuai: batchItems.length - temuanCount,
        itemTidakSesuai: temuanCount,
        skorKepatuhan: Number((((batchItems.length - temuanCount) / batchItems.length) * 100).toFixed(1)),
        catatan: `Pemeriksaan rutin ${batchItems.length} unit APAR lokasi ${selectedAparSubUnit}.`,
        tindakLanjut:
          temuanCount > 0
            ? `${temuanCount} unit APAR memerlukan tindakan perawatan/pengisian ulang.`
            : 'Seluruh unit siap pakai.',
        fotoDataUrl: aparBatchFotoUrl || firstRowPhoto || undefined,
        hasilChecklist: [],
      });

      setShowForm(false);
      setAparBatchFotoUrl('');
      setAparEntries({});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan inspeksi APAR.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredInspections = useMemo(() => {
    const q = search.toLowerCase();
    return inspections
      .filter((r) => {
        if (selectedMonth > 0 && r.periodeBulan !== selectedMonth) return false;
        if (filterForm !== 'ALL' && r.jenisInspeksi !== filterForm) return false;
        if (q) {
          return (
            r.nomorLaporan.toLowerCase().includes(q) ||
            r.jenisInspeksi.toLowerCase().includes(q) ||
            r.namaArea.toLowerCase().includes(q) ||
            r.namaInspektor.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [inspections, selectedMonth, filterForm, search]);

  const filteredApar = useMemo(() => {
    const q = search.toLowerCase();
    return aparInspections
      .filter((r) => {
        if (selectedMonth > 0 && r.periodeBulan !== selectedMonth) return false;
        if (q) {
          return (
            r.kodeApar.toLowerCase().includes(q) ||
            r.unitKerja.toLowerCase().includes(q) ||
            r.subUnit.toLowerCase().includes(q) ||
            r.status.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggalInspeksi.localeCompare(a.tanggalInspeksi));
  }, [aparInspections, selectedMonth, search]);

  const handleExport = (type: 'csv' | 'xlsx' | 'pdf') => {
    if (subTab === 'apar') {
      const headers = [
        'Tanggal',
        'Kode APAR',
        'Lokasi',
        'Sub Unit',
        'Manometer',
        'Tabung',
        'Pin',
        'Selang',
        'Status',
        'Foto Terlampir',
        'Keterangan',
        'Inspektor',
      ];
      const rows = filteredApar.map((r) => [
        r.tanggalInspeksi,
        r.kodeApar,
        r.unitKerja,
        r.subUnit,
        r.manoMeter,
        r.fisikTabung,
        r.pinPengaman,
        r.selangNozzle,
        r.status,
        `${countAparPhotos(r)} foto`,
        r.keterangan || '-',
        r.inspektor,
      ]);
      if (type === 'csv') exportToCsv('Inspeksi_APAR_Per_Unit.csv', headers, rows);
      else if (type === 'xlsx') exportSingleModuleExcel('Inspeksi_APAR_Per_Unit.xlsx', 'Inspeksi APAR', headers, rows);
      else
        exportSingleModulePdf(
          'Inspeksi_APAR_Per_Unit.pdf',
          'Laporan Pemeriksaan APAR Per Unit',
          APP_CONFIG.appName,
          headers,
          rows
        );
      return;
    }

    const headers = [
      'Tanggal',
      'No Laporan',
      'Jenis Inspeksi',
      'Unit/Bagian',
      'Lokasi/Area',
      'Inspektor',
      'Item',
      'Temuan',
      'Kepatuhan (%)',
      'Dokumentasi',
      'Risiko',
      'Status',
    ];
    const rows = filteredInspections.map((r) => [
      r.tanggal,
      r.nomorLaporan,
      r.jenisInspeksi,
      r.namaBagian,
      r.namaArea,
      r.namaInspektor,
      r.totalItem,
      r.itemTidakSesuai,
      r.skorKepatuhan,
      `${countInspectionPhotos(r)} foto`,
      r.tingkatRisiko,
      r.statusTL,
    ]);
    if (type === 'csv') exportToCsv('Rekap_Inspeksi_K3.csv', headers, rows);
    else if (type === 'xlsx') exportSingleModuleExcel('Rekap_Inspeksi_K3.xlsx', 'Inspeksi K3', headers, rows);
    else
      exportSingleModulePdf(
        'Rekap_Inspeksi_K3.pdf',
        'Laporan Inspeksi K3 Terpadu',
        APP_CONFIG.appName,
        headers,
        rows
      );
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">Modul Inspeksi K3 Lapangan & APAR</h2>
          <p className="text-xs text-slate-500">
            Mencakup seluruh 14 jenis inspeksi K3 beserta unggah dokumentasi foto per butir pemeriksaan maupun tiap bagian APAR.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => {
                setSubTab('checklist');
                setShowForm(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                subTab === 'checklist' ? 'bg-[#0B3A53] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inspeksi Umum ({filteredInspections.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('apar');
                setShowForm(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
                subTab === 'apar' ? 'bg-[#0B3A53] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Flame className="w-3.5 h-3.5" /> APAR Per Unit ({filteredApar.length})
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Tutup Formulir' : subTab === 'apar' ? 'Inspeksi APAR Unit' : 'Buat Inspeksi Baru'}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{errorMsg}</div>
      )}

      {/* Forms */}
      {showForm && subTab === 'checklist' && (
        <form onSubmit={handleSubmitChecklist} className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0B3A53] flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-700" />
              Formulir Inspeksi Checklist K3
            </h3>
            <button
              type="button"
              onClick={() => {
                const area = masterData.area.find((a) => a.kodeArea === kodeArea);
                if (area) void handleOpenQr(area.kodeArea, area.namaArea, 'AREA');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B3A53] hover:underline cursor-pointer"
            >
              <QrCode className="w-4 h-4" /> QR Lokasi Area
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Inspeksi</span>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Jenis Inspeksi / Form</span>
              <select
                value={jenisInspeksi}
                onChange={(e) => handleJenisChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              >
                {masterData.formInspeksi.map((f) => (
                  <option key={f.kodeForm} value={f.jenisInspeksi}>
                    {f.jenisInspeksi}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Petugas Inspektor</span>
              <select
                value={idInspektor}
                onChange={(e) => setIdInspektor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              >
                {masterData.pekerja.map((p) => (
                  <option key={p.idPekerja} value={p.idPekerja}>
                    {p.namaPekerja} — {p.jabatan}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Unit Kerja / Bagian</span>
              <select
                value={kodeBagian}
                onChange={(e) => setKodeBagian(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              >
                {masterData.bagian.map((b) => (
                  <option key={b.kodeBagian} value={b.kodeBagian}>
                    {b.kodeBagian} — {b.namaBagian}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Area / Lokasi Kerja</span>
              <select
                value={kodeArea}
                onChange={(e) => setKodeArea(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              >
                {masterData.area.map((a) => (
                  <option key={a.kodeArea} value={a.kodeArea}>
                    {a.namaArea} ({a.zona})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tingkat Risiko Keseluruhan</span>
              <select
                value={tingkatRisiko}
                onChange={(e) => setTingkatRisiko(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              >
                {masterData.referensi.tingkatRisiko.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Checklist Items with Per-Item Photo Upload */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Daftar Periksa ({templateItems.length} Butir) — Mendukung Upload Foto Bukti Per Butir
            </h4>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {templateItems.map((item) => {
                const st = checklistState[item.noItem] || { kondisi: 'Sesuai', ket: '' };
                return (
                  <div
                    key={item.noItem}
                    className="p-3 bg-white flex flex-col lg:flex-row lg:items-center gap-3 text-xs"
                  >
                    <div className="flex-1">
                      <p className="font-semibold text-slate-900">
                        {item.noItem}. {item.itemPemeriksaan}
                      </p>
                      <p className="text-slate-500 mt-0.5">Standar: {item.standarKriteria}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(['Sesuai', 'Tidak Sesuai', 'N/A'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setChecklistState((prev) => ({
                              ...prev,
                              [item.noItem]: { ...st, kondisi: opt },
                            }))
                          }
                          className={`px-2.5 py-1.5 rounded-md font-medium border cursor-pointer ${
                            st.kondisi === opt
                              ? opt === 'Tidak Sesuai'
                                ? 'bg-red-700 text-white border-red-700'
                                : opt === 'Sesuai'
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-slate-700 text-white border-slate-700'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                      <input
                        type="text"
                        placeholder="Catatan temuan..."
                        value={st.ket}
                        onChange={(e) =>
                          setChecklistState((prev) => ({
                            ...prev,
                            [item.noItem]: { ...st, ket: e.target.value },
                          }))
                        }
                        className="rounded-md border border-slate-300 px-2.5 py-1.5 w-44 text-slate-800"
                      />
                      <div className="flex items-center gap-1.5">
                        <label
                          title={`Unggah foto bukti butir ${item.noItem}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 cursor-pointer text-slate-700"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#0B3A53]" />
                          <span>{st.fotoDataUrl ? 'Ganti' : 'Foto'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => void handleChecklistItemPhotoUpload(item.noItem, e)}
                            className="hidden"
                          />
                        </label>
                        {st.fotoDataUrl && (
                          <div className="relative inline-block">
                            <img
                              src={st.fotoDataUrl}
                              alt={`Foto butir ${item.noItem}`}
                              onClick={() =>
                                setLightboxUrl({
                                  src: st.fotoDataUrl!,
                                  caption: `${item.noItem}. ${item.itemPemeriksaan}`,
                                })
                              }
                              className="w-8 h-8 rounded object-cover border border-slate-300 cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setChecklistState((prev) => ({
                                  ...prev,
                                  [item.noItem]: { ...st, fotoDataUrl: undefined },
                                }))
                              }
                              title="Hapus foto butir"
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] leading-none cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Keterangan Umum Lapangan</span>
              <textarea
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Ringkasan kondisi area..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Rekomendasi Tindakan K3</span>
              <textarea
                rows={2}
                value={rekomendasi}
                onChange={(e) => setRekomendasi(e.target.value)}
                placeholder="Rekomendasi perbaikan & pencegahan..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              />
            </label>
          </div>

          {/* Multi-photo Documentation Area */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-800 block">
                  Dokumentasi Foto Inspeksi (Foto Utama + Maks. 4 Foto Tambahan)
                </span>
                <span className="text-[11px] text-slate-500">
                  Otomatis dikompresi agar cepat disimpan ke Cloud Firestore.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 py-1.5 cursor-pointer text-slate-700 font-medium">
                  <Camera className="w-4 h-4 text-[#0B3A53]" />
                  <span>{fotoDataUrl ? 'Ganti Foto Utama' : 'Upload Foto Utama'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {dokumentasiTambahan.length < 4 && (
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-700 hover:bg-emerald-600 px-3 py-1.5 cursor-pointer text-white font-medium">
                    <ImageIcon className="w-4 h-4" />
                    <span>Tambah Galeri Foto ({dokumentasiTambahan.length}/4)</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAddExtraPhoto}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            {(fotoDataUrl || dokumentasiTambahan.length > 0) && (
              <div className="flex flex-wrap gap-3 pt-1">
                {fotoDataUrl && (
                  <div className="relative">
                    <img
                      src={fotoDataUrl}
                      alt="Foto utama inspeksi"
                      onClick={() => setLightboxUrl({ src: fotoDataUrl, caption: 'Foto Utama Inspeksi' })}
                      className="h-20 w-24 rounded-md border border-slate-300 object-cover cursor-pointer"
                    />
                    <span className="block text-[10px] text-center text-slate-600 mt-0.5 font-medium">
                      Utama
                    </span>
                    <button
                      type="button"
                      onClick={() => setFotoDataUrl('')}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                )}
                {dokumentasiTambahan.map((url, idx) => (
                  <div key={idx} className="relative">
                    <img
                      src={url}
                      alt={`Dokumentasi tambahan ${idx + 1}`}
                      onClick={() =>
                        setLightboxUrl({ src: url, caption: `Dokumentasi Tambahan #${idx + 1}` })
                      }
                      className="h-20 w-24 rounded-md border border-slate-300 object-cover cursor-pointer"
                    />
                    <span className="block text-[10px] text-center text-slate-600 mt-0.5">
                      Foto #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDokumentasiTambahan((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Hasil Inspeksi'}
            </button>
          </div>
        </form>
      )}

      {showForm && subTab === 'apar' && (
        <form onSubmit={handleSubmitAparBatch} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Inspeksi APAR Per Unit & Dokumentasi Tiap Bagian yang Dicek
              </h3>
              <p className="text-[11px] text-slate-500">
                Unggah foto bukti langsung pada tiap bagian APAR (Manometer, Tabung, Pin, Selang) dan foto unit keseluruhan.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 cursor-pointer text-slate-700 font-medium">
                <Camera className="w-3.5 h-3.5 text-[#0B3A53]" />
                <span>{aparBatchFotoUrl ? 'Ganti Foto Lokasi APAR' : 'Foto Lokasi Keseluruhan'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAparBatchFotoUpload}
                  className="hidden"
                />
              </label>
              {aparBatchFotoUrl && (
                <div className="relative">
                  <img
                    src={aparBatchFotoUrl}
                    alt="Dokumentasi Lokasi APAR"
                    onClick={() =>
                      setLightboxUrl({ src: aparBatchFotoUrl, caption: `Lokasi APAR ${selectedAparSubUnit}` })
                    }
                    className="w-9 h-9 rounded object-cover border border-slate-300 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => setAparBatchFotoUrl('')}
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Pemeriksaan</span>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Sub-Unit / Lokasi APAR</span>
              <select
                value={selectedAparSubUnit}
                onChange={(e) => setSelectedAparSubUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {aparUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Inspektor</span>
              <select
                value={idInspektor}
                onChange={(e) => setIdInspektor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.pekerja.map((p) => (
                  <option key={p.idPekerja} value={p.idPekerja}>
                    {p.namaPekerja}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="text-left px-3 py-2">Kode APAR & Titik Lokasi</th>
                  <th className="text-left px-2 py-2">Manometer + Foto</th>
                  <th className="text-left px-2 py-2">Tabung + Foto</th>
                  <th className="text-left px-2 py-2">Pin + Foto</th>
                  <th className="text-left px-2 py-2">Selang + Foto</th>
                  <th className="text-left px-2 py-2">Foto Unit</th>
                  <th className="text-left px-2 py-2">Status & Ket.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {aparListForUnit.map((asset) => {
                  const cur: AparBatchEntryState = aparEntries[asset.id] || {
                    manoMeter: 'Hijau',
                    fisikTabung: 'B',
                    pinPengaman: 'T',
                    selangNozzle: 'B',
                    status: 'OK',
                    ket: '',
                  };
                  const updateField = (patch: Partial<AparBatchEntryState>) =>
                    setAparEntries((p) => ({ ...p, [asset.id]: { ...cur, ...patch } }));
                  const clearPartPhoto = (partKey: AparPartKey) => {
                    const nextBagian = { ...(cur.dokumentasiBagian || {}) };
                    delete nextBagian[partKey];
                    updateField({ dokumentasiBagian: nextBagian });
                  };

                  const renderPartPhotoControl = (partKey: AparPartKey, label: string) => {
                    const thumb = cur.dokumentasiBagian?.[partKey];
                    return (
                      <div className="mt-1 flex items-center gap-1">
                        <label
                          title={`Unggah foto ${label} untuk ${asset.kodeAset}`}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 cursor-pointer"
                        >
                          <Camera className="w-3 h-3 text-[#0B3A53]" />
                          <span>{thumb ? 'Ganti' : 'Foto'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => void handleAparRowPhotoUpload(asset.id, partKey, e)}
                            className="hidden"
                          />
                        </label>
                        {thumb && (
                          <div className="relative inline-block">
                            <img
                              src={thumb}
                              alt={`Foto ${label}`}
                              onClick={() =>
                                setLightboxUrl({
                                  src: thumb,
                                  caption: `${asset.kodeAset} — ${label}`,
                                })
                              }
                              className="w-6 h-6 rounded object-cover border border-slate-300 cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() => clearPartPhoto(partKey)}
                              className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-600 text-white text-[9px] flex items-center justify-center leading-none cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  };

                  return (
                    <tr key={asset.id} className="align-top">
                      <td className="px-3 py-2.5 min-w-[170px]">
                        <p className="font-mono font-semibold text-[#0B3A53]">{asset.kodeAset}</p>
                        <p className="text-slate-600">
                          {asset.namaArea} ({asset.jenisApar} {asset.ukuran})
                        </p>
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          value={cur.manoMeter}
                          onChange={(e) => updateField({ manoMeter: e.target.value })}
                          className="rounded border border-slate-300 px-1.5 py-1 w-24"
                        >
                          <option value="Hijau">Hijau</option>
                          <option value="Merah">Merah</option>
                          <option value="Kuning">Kuning</option>
                        </select>
                        {renderPartPhotoControl('manometer', 'Manometer')}
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          value={cur.fisikTabung}
                          onChange={(e) => updateField({ fisikTabung: e.target.value })}
                          className="rounded border border-slate-300 px-1.5 py-1 w-24"
                        >
                          <option value="B">B (Baik)</option>
                          <option value="R">R (Rusak)</option>
                        </select>
                        {renderPartPhotoControl('fisikTabung', 'Fisik Tabung')}
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          value={cur.pinPengaman}
                          onChange={(e) => updateField({ pinPengaman: e.target.value })}
                          className="rounded border border-slate-300 px-1.5 py-1 w-24"
                        >
                          <option value="T">T (Terpasang)</option>
                          <option value="TT">TT (Tidak)</option>
                        </select>
                        {renderPartPhotoControl('pinPengaman', 'Pin Pengaman')}
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          value={cur.selangNozzle}
                          onChange={(e) => updateField({ selangNozzle: e.target.value })}
                          className="rounded border border-slate-300 px-1.5 py-1 w-24"
                        >
                          <option value="B">B (Baik)</option>
                          <option value="R">R (Rusak)</option>
                        </select>
                        {renderPartPhotoControl('selangNozzle', 'Selang & Nozzle')}
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex flex-col items-start gap-1">
                          <label className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2 py-1 text-[11px] text-slate-700 cursor-pointer">
                            <Camera className="w-3.5 h-3.5 text-[#0B3A53]" />
                            <span>{cur.fotoDataUrl ? 'Ganti' : 'Foto Unit'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) => void handleAparRowPhotoUpload(asset.id, 'unit', e)}
                              className="hidden"
                            />
                          </label>
                          {cur.fotoDataUrl && (
                            <div className="relative inline-block">
                              <img
                                src={cur.fotoDataUrl}
                                alt={`Unit ${asset.kodeAset}`}
                                onClick={() =>
                                  setLightboxUrl({
                                    src: cur.fotoDataUrl!,
                                    caption: `Unit APAR ${asset.kodeAset}`,
                                  })
                                }
                                className="w-10 h-10 rounded object-cover border border-slate-300 cursor-pointer"
                              />
                              <button
                                type="button"
                                onClick={() => updateField({ fotoDataUrl: undefined })}
                                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 space-y-1">
                        <select
                          value={cur.status}
                          onChange={(e) => updateField({ status: e.target.value as 'OK' | 'TEMUAN' })}
                          className="rounded border border-slate-300 px-1.5 py-1 font-semibold w-full"
                        >
                          <option value="OK">OK</option>
                          <option value="TEMUAN">TEMUAN</option>
                        </select>
                        <input
                          type="text"
                          value={cur.ket}
                          onChange={(e) => updateField({ ket: e.target.value })}
                          placeholder="Catatan..."
                          className="rounded border border-slate-300 px-2 py-1 w-32"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0B3A53] text-white px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : `Simpan ${aparListForUnit.length} Pemeriksaan APAR`}
            </button>
          </div>
        </form>
      )}

      {/* Search & Export Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subTab === 'apar' ? 'Cari kode APAR, lokasi...' : 'Cari nomor, jenis, area...'}
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
          {subTab === 'checklist' && (
            <select
              value={filterForm}
              onChange={(e) => setFilterForm(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">Semua Jenis Inspeksi</option>
              {masterData.formInspeksi.map((f) => (
                <option key={f.kodeForm} value={f.jenisInspeksi}>
                  {f.jenisInspeksi}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-red-700" /> PDF
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
          >
            CSV
          </button>
        </div>
      </div>

      {/* Table Views */}
      {subTab === 'checklist' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto max-h-[60vh]">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Tanggal & No. Laporan</th>
                  <th className="text-left px-3 py-3 font-semibold">Jenis Inspeksi</th>
                  <th className="text-left px-3 py-3 font-semibold">Unit & Lokasi</th>
                  <th className="text-left px-3 py-3 font-semibold">Inspektor</th>
                  <th className="text-right px-3 py-3 font-semibold">Skor / Temuan</th>
                  <th className="text-left px-3 py-3 font-semibold">Risiko & Dokumentasi</th>
                  <th className="text-right px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInspections.map((r) => {
                  const photoCount = countInspectionPhotos(r);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-mono text-slate-500 tabular-nums">{r.tanggal}</p>
                        <p className="font-semibold text-[#0B3A53]">{r.nomorLaporan}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-900">{r.jenisInspeksi}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-slate-900">{r.namaArea}</p>
                        <p className="text-[11px] text-slate-500">{r.namaBagian}</p>
                      </td>
                      <td className="px-3 py-3 text-slate-700">{r.namaInspektor}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <p className="font-semibold text-slate-900">{r.skorKepatuhan}%</p>
                        <p
                          className={`text-[11px] ${
                            r.itemTidakSesuai > 0 ? 'text-red-700 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {r.itemTidakSesuai} / {r.totalItem} temuan
                        </p>
                      </td>
                      <td className="px-3 py-3 space-y-1">
                        <StatusLabel status={r.statusTL} />
                        <div>
                          <RiskLabel risk={r.tingkatRisiko} />
                        </div>
                        <button
                          type="button"
                          onClick={() => setDetailItem(r)}
                          className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${
                            photoCount > 0 ? 'text-emerald-700' : 'text-slate-400 hover:text-[#0B3A53]'
                          }`}
                        >
                          <Camera className="w-3 h-3" />
                          {photoCount > 0 ? `${photoCount} Foto Bukti` : 'Upload Foto'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenQr(r.kodeArea, r.namaArea, 'AREA')}
                          title="Lihat QR Lokasi"
                          className="inline-flex items-center text-slate-500 hover:text-[#0B3A53] cursor-pointer"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailItem(r)}
                          className="text-xs font-medium text-[#0B3A53] hover:underline cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 inline mr-1" />Edit
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onDeleteInspection(r.id)}
                            title="Hapus"
                            className="inline-flex items-center text-red-600 hover:text-red-800 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredInspections.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      Tidak ada data inspeksi untuk filter yang dipilih.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto max-h-[60vh]">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Tanggal & Kode APAR</th>
                  <th className="text-left px-3 py-3 font-semibold">Lokasi Penempatan</th>
                  <th className="text-left px-3 py-3 font-semibold">Spesifikasi</th>
                  <th className="text-left px-3 py-3 font-semibold">Kondisi Bagian (Mano / Tbg / Pin / Slg)</th>
                  <th className="text-left px-3 py-3 font-semibold">Status & Dokumentasi</th>
                  <th className="text-right px-4 py-3 font-semibold">QR & Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredApar.map((r) => {
                  const photoCount = countAparPhotos(r);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <p className="font-mono text-slate-500 tabular-nums">{r.tanggalInspeksi}</p>
                        <p className="font-mono font-semibold text-[#0B3A53]">{r.kodeApar}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-900">{r.unitKerja}</p>
                        <p className="text-[11px] text-slate-500">{r.subUnit}</p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {r.jenisApar} • {r.ukuran} ({r.volume} {r.satuan})
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                        <div>
                          {r.manoMeter} / {r.fisikTabung} / {r.pinPengaman} / {r.selangNozzle}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1 font-sans">
                          {APAR_PART_META.map((part) => {
                            const hasPic = Boolean(r.dokumentasiBagian?.[part.key]);
                            return (
                              <span
                                key={part.key}
                                className={`text-[10px] px-1 rounded ${
                                  hasPic ? 'bg-emerald-100 text-emerald-800 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {part.shortLabel}
                                {hasPic ? ' ✓' : ''}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`font-semibold inline-flex items-center gap-1 ${
                            r.status === 'TEMUAN' ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> {r.status}
                        </span>
                        {r.keterangan && <p className="text-[11px] text-slate-500 mt-0.5">{r.keterangan}</p>}
                        <button
                          type="button"
                          onClick={() => setDetailAparItem(r)}
                          className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${
                            photoCount > 0 ? 'text-emerald-700' : 'text-[#0B3A53] hover:underline'
                          }`}
                        >
                          <Camera className="w-3 h-3" />
                          {photoCount > 0 ? `${photoCount} Foto Bagian/Unit` : 'Upload Foto Bagian'}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setDetailAparItem(r)}
                          className="text-xs font-medium text-[#0B3A53] hover:underline cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 inline mr-1" />Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenQr(r.kodeApar, `${r.subUnit} - ${r.unitKerja}`, 'APAR')}
                          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-[#0B3A53] cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" /> QR
                        </button>
                        {r.status === 'TEMUAN' && canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              onEscalateToCapa({
                                nomorCapa: `CAPA-${r.idInspeksiApar}`,
                                sumberModul: 'Inspeksi',
                                referensiNomor: r.noLaporan,
                                tanggalIdentifikasi: r.tanggalInspeksi,
                                kodeBagian: r.kodeBagian,
                                namaBagian: r.subUnit,
                                kodeArea: 'AR-02',
                                namaArea: r.unitKerja,
                                deskripsiTemuan: `Temuan APAR ${r.kodeApar}: ${
                                  r.keterangan || 'Manometer/Pin/Tabung perlu tindakan'
                                }`,
                                tingkatRisiko: 'High (Tinggi)',
                                tahap: 'Identifikasi',
                                picNama: r.inspektor,
                                targetSelesai: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                                fotoSebelumDataUrl:
                                  r.fotoDataUrl ||
                                  r.dokumentasiBagian?.manometer ||
                                  r.dokumentasiBagian?.fisikTabung ||
                                  r.dokumentasiBagian?.pinPengaman ||
                                  r.dokumentasiBagian?.selangNozzle ||
                                  undefined,
                                riwayat: [
                                  {
                                    tanggal: r.tanggalInspeksi,
                                    tahap: 'Identifikasi',
                                    aktor: r.inspektor,
                                    catatan: 'Dieskalasi dari Inspeksi APAR Per Unit.',
                                  },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Kirim CAPA
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onDeleteAparInspection(r.id)}
                            title="Hapus inspeksi APAR"
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Checklist Detail, Documentation Upload & Edit Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0B3A53]">{detailItem.nomorLaporan}</h3>
                <p className="text-xs text-slate-500">
                  {detailItem.jenisInspeksi} • {detailItem.namaArea} • {detailItem.tanggal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3 rounded-lg">
              <div>
                <span className="text-slate-500 block">Bagian</span>
                <strong className="text-slate-900">{detailItem.namaBagian}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Inspektor</span>
                <strong className="text-slate-900">{detailItem.namaInspektor}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Kepatuhan</span>
                <strong className="text-emerald-700">
                  {detailItem.skorKepatuhan}% ({detailItem.itemSesuai}/{detailItem.totalItem})
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Status TL</span>
                <StatusLabel status={detailItem.statusTL} />
              </div>
            </div>

            {/* Documentation Upload & Gallery inside Detail Modal */}
            <div className="rounded-lg border border-slate-200 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-[#0B3A53]">Dokumentasi Foto Inspeksi</p>
                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 cursor-pointer text-slate-700 font-medium">
                      <Camera className="w-3.5 h-3.5 text-[#0B3A53]" />
                      <span>{detailItem.fotoDataUrl ? 'Ganti Foto Utama' : 'Upload Foto Utama'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const compressed = await compressImageToDataUrl(file, 800, 185000);
                            setDetailItem({ ...detailItem, fotoDataUrl: compressed });
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                    {(detailItem.dokumentasiTambahan?.length || 0) < 4 && (
                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-700 hover:bg-emerald-600 px-3 py-1.5 cursor-pointer text-white font-medium">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Tambah Foto ({detailItem.dokumentasiTambahan?.length || 0}/4)</span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            e.target.value = '';
                            if (files.length === 0) return;
                            try {
                              const cur = detailItem.dokumentasiTambahan || [];
                              const selected = files.slice(0, Math.max(0, 4 - cur.length));
                              const compressed = await Promise.all(
                                selected.map((f) => compressImageToDataUrl(f, 640, 85000))
                              );
                              setDetailItem({
                                ...detailItem,
                                dokumentasiTambahan: [...cur, ...compressed].slice(0, 4),
                              });
                            } catch (err) {
                              setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>

              {detailItem.fotoDataUrl || (detailItem.dokumentasiTambahan?.length || 0) > 0 ? (
                <div className="flex flex-wrap gap-3">
                  {detailItem.fotoDataUrl && (
                    <div className="relative">
                      <img
                        src={detailItem.fotoDataUrl}
                        alt="Dokumentasi Utama Inspeksi"
                        onClick={() =>
                          setLightboxUrl({
                            src: detailItem.fotoDataUrl!,
                            caption: `${detailItem.nomorLaporan} — Foto Utama`,
                          })
                        }
                        className="h-24 w-32 object-cover rounded-lg border border-slate-200 cursor-pointer"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setDetailItem({ ...detailItem, fotoDataUrl: '' })}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  )}
                  {(detailItem.dokumentasiTambahan || []).map((url, idx) => (
                    <div key={idx} className="relative">
                      <img
                        src={url}
                        alt={`Foto tambahan ${idx + 1}`}
                        onClick={() =>
                          setLightboxUrl({
                            src: url,
                            caption: `${detailItem.nomorLaporan} — Foto #${idx + 1}`,
                          })
                        }
                        className="h-24 w-32 object-cover rounded-lg border border-slate-200 cursor-pointer"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            setDetailItem({
                              ...detailItem,
                              dokumentasiTambahan: (detailItem.dokumentasiTambahan || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic">Belum ada foto dokumentasi umum pada laporan ini.</p>
              )}
            </div>

            {detailItem.hasilChecklist.length > 0 && (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                {detailItem.hasilChecklist.map((c, idx) => (
                  <div key={c.noItem} className="p-2.5 flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900">
                        {c.noItem}. {c.itemPemeriksaan}
                      </p>
                      {c.keterangan && <p className="text-slate-500">{c.keterangan}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {c.fotoDataUrl && (
                        <div className="relative">
                          <img
                            src={c.fotoDataUrl}
                            alt={`Foto butir ${c.noItem}`}
                            onClick={() =>
                              setLightboxUrl({
                                src: c.fotoDataUrl!,
                                caption: `${c.noItem}. ${c.itemPemeriksaan}`,
                              })
                            }
                            className="w-10 h-10 rounded object-cover border border-slate-300 cursor-pointer"
                          />
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextList = detailItem.hasilChecklist.map((it, i) =>
                                  i === idx ? { ...it, fotoDataUrl: undefined } : it
                                );
                                setDetailItem({ ...detailItem, hasilChecklist: nextList });
                              }}
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center cursor-pointer"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      )}
                      {canEdit && (
                        <label className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2 py-1 text-[11px] cursor-pointer text-slate-700">
                          <Camera className="w-3 h-3 text-[#0B3A53]" />
                          <span>{c.fotoDataUrl ? 'Ganti' : 'Foto'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              try {
                                const compressed = await compressImageToDataUrl(file, 520, 48000);
                                const nextList = detailItem.hasilChecklist.map((it, i) =>
                                  i === idx ? { ...it, fotoDataUrl: compressed } : it
                                );
                                setDetailItem({ ...detailItem, hasilChecklist: nextList });
                              } catch (err) {
                                setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      )}
                      <span
                        className={`font-semibold ${
                          c.kondisi === 'Tidak Sesuai' ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {c.kondisi}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Status Tindak Lanjut</span>
                <select
                  disabled={!canEdit}
                  value={detailItem.statusTL}
                  onChange={(e) => setDetailItem({ ...detailItem, statusTL: e.target.value as StatusTL })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {masterData.referensi.statusTL.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Rekomendasi & Tindak Lanjut</span>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={detailItem.tindakLanjut}
                  onChange={(e) => setDetailItem({ ...detailItem, tindakLanjut: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Tutup
              </button>
              {canEdit && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onUpdateInspection(detailItem.id, {
                        statusTL: detailItem.statusTL,
                        tindakLanjut: detailItem.tindakLanjut,
                        catatan: detailItem.catatan,
                        rekomendasi: detailItem.rekomendasi,
                        tingkatRisiko: detailItem.tingkatRisiko,
                        fotoDataUrl: detailItem.fotoDataUrl,
                        dokumentasiTambahan: detailItem.dokumentasiTambahan,
                        hasilChecklist: detailItem.hasilChecklist,
                      });
                      setDetailItem(null);
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan & Dokumentasi'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* APAR Detail & Per-Part Documentation Modal */}
      {detailAparItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0B3A53]">
                  Dokumentasi APAR — {detailAparItem.kodeApar}
                </h3>
                <p className="text-xs text-slate-500">
                  {detailAparItem.subUnit} • {detailAparItem.unitKerja} • {detailAparItem.tanggalInspeksi}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailAparItem(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Overall Unit Photo */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-bold text-[#0B3A53]">Foto Keseluruhan Unit APAR</p>
                <p className="text-[11px] text-slate-500">
                  {detailAparItem.jenisApar} {detailAparItem.ukuran} • Penempatan: {detailAparItem.unitKerja}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {detailAparItem.fotoDataUrl && (
                  <div className="relative">
                    <img
                      src={detailAparItem.fotoDataUrl}
                      alt={`Unit ${detailAparItem.kodeApar}`}
                      onClick={() =>
                        setLightboxUrl({
                          src: detailAparItem.fotoDataUrl!,
                          caption: `Unit APAR ${detailAparItem.kodeApar}`,
                        })
                      }
                      className="w-16 h-16 rounded-lg object-cover border border-slate-300 cursor-pointer"
                    />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setDetailAparItem({ ...detailAparItem, fotoDataUrl: '' })}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                )}
                {canEdit && (
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 py-1.5 cursor-pointer text-slate-700 font-medium">
                    <Camera className="w-3.5 h-3.5 text-[#0B3A53]" />
                    <span>{detailAparItem.fotoDataUrl ? 'Ganti Foto Unit' : 'Upload Foto Unit'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const compressed = await compressImageToDataUrl(file, 640, 85000);
                          setDetailAparItem({ ...detailAparItem, fotoDataUrl: compressed });
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* 4 Checked Parts Cards */}
            <div>
              <p className="font-bold text-[#0B3A53] mb-2">
                Dokumentasi Tiap Bagian yang Dicek (4 Komponen APAR)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {APAR_PART_META.map((part) => {
                  const photoUrl = detailAparItem.dokumentasiBagian?.[part.key];
                  return (
                    <div
                      key={part.key}
                      className="rounded-lg border border-slate-200 p-3 space-y-2.5 bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{part.label}</span>
                        {part.key === 'manometer' && (
                          <select
                            disabled={!canEdit}
                            value={detailAparItem.manoMeter}
                            onChange={(e) =>
                              setDetailAparItem({ ...detailAparItem, manoMeter: e.target.value })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            <option value="Hijau">Hijau</option>
                            <option value="Merah">Merah</option>
                            <option value="Kuning">Kuning</option>
                          </select>
                        )}
                        {part.key === 'fisikTabung' && (
                          <select
                            disabled={!canEdit}
                            value={detailAparItem.fisikTabung}
                            onChange={(e) =>
                              setDetailAparItem({ ...detailAparItem, fisikTabung: e.target.value })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            <option value="B">B (Baik)</option>
                            <option value="R">R (Rusak)</option>
                          </select>
                        )}
                        {part.key === 'pinPengaman' && (
                          <select
                            disabled={!canEdit}
                            value={detailAparItem.pinPengaman}
                            onChange={(e) =>
                              setDetailAparItem({ ...detailAparItem, pinPengaman: e.target.value })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            <option value="T">T (Terpasang)</option>
                            <option value="TT">TT (Tidak)</option>
                          </select>
                        )}
                        {part.key === 'selangNozzle' && (
                          <select
                            disabled={!canEdit}
                            value={detailAparItem.selangNozzle}
                            onChange={(e) =>
                              setDetailAparItem({ ...detailAparItem, selangNozzle: e.target.value })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            <option value="B">B (Baik)</option>
                            <option value="R">R (Rusak)</option>
                          </select>
                        )}
                      </div>

                      {photoUrl ? (
                        <div className="relative">
                          <img
                            src={photoUrl}
                            alt={`Dokumentasi ${part.label}`}
                            onClick={() =>
                              setLightboxUrl({
                                src: photoUrl,
                                caption: `${detailAparItem.kodeApar} — ${part.label}`,
                              })
                            }
                            className="w-full h-32 object-cover rounded-md border border-slate-200 cursor-pointer"
                          />
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = { ...(detailAparItem.dokumentasiBagian || {}) };
                                delete next[part.key];
                                setDetailAparItem({ ...detailAparItem, dokumentasiBagian: next });
                              }}
                              className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center cursor-pointer shadow"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="h-24 rounded-md border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400">
                          Belum ada foto {part.shortLabel}
                        </div>
                      )}

                      {canEdit && (
                        <label className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 cursor-pointer text-slate-700 font-medium">
                          <Camera className="w-3.5 h-3.5 text-[#0B3A53]" />
                          <span>{photoUrl ? `Ganti Foto ${part.shortLabel}` : `Unggah Foto ${part.shortLabel}`}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              try {
                                const compressed = await compressImageToDataUrl(file, 520, 48000);
                                setDetailAparItem({
                                  ...detailAparItem,
                                  dokumentasiBagian: {
                                    ...(detailAparItem.dokumentasiBagian || {}),
                                    [part.key]: compressed,
                                  },
                                });
                              } catch (err) {
                                setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Status Unit APAR</span>
                <select
                  disabled={!canEdit}
                  value={detailAparItem.status}
                  onChange={(e) =>
                    setDetailAparItem({ ...detailAparItem, status: e.target.value as 'OK' | 'TEMUAN' })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="OK">OK</option>
                  <option value="TEMUAN">TEMUAN</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Keterangan Pemeriksaan</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={detailAparItem.keterangan || ''}
                  onChange={(e) => setDetailAparItem({ ...detailAparItem, keterangan: e.target.value })}
                  placeholder="Catatan temuan atau kondisi APAR..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDetailAparItem(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Tutup
              </button>
              {canEdit && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onUpdateAparInspection(detailAparItem.id, {
                        manoMeter: detailAparItem.manoMeter,
                        fisikTabung: detailAparItem.fisikTabung,
                        pinPengaman: detailAparItem.pinPengaman,
                        selangNozzle: detailAparItem.selangNozzle,
                        status: detailAparItem.status,
                        keterangan: detailAparItem.keterangan,
                        fotoDataUrl: detailAparItem.fotoDataUrl,
                        dokumentasiBagian: detailAparItem.dokumentasiBagian,
                      });
                      setDetailAparItem(null);
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Dokumentasi APAR'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Photo Preview Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="bg-white rounded-xl max-w-2xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <p className="text-xs font-bold text-[#0B3A53]">{lightboxUrl.caption}</p>
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxUrl.src}
              alt={lightboxUrl.caption}
              className="w-full max-h-[70vh] object-contain rounded-lg bg-slate-50"
            />
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 text-center space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B3A53]">Label QR Code K3</h3>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={qrModal.url}
              alt={qrModal.title}
              className="w-48 h-48 mx-auto border border-slate-200 rounded-lg p-2"
            />
            <div>
              <p className="font-mono text-sm font-bold text-[#0B3A53]">{qrModal.title}</p>
              <p className="text-xs text-slate-500">{qrModal.subtitle}</p>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <a
                href={qrModal.url}
                download={`QR_${qrModal.title.replace(/\s+/g, '_')}.png`}
                className="rounded-lg bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
              >
                Unduh PNG
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cetak Label
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
