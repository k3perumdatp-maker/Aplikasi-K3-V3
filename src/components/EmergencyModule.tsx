import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Flame,
  MapPin,
  PhoneCall,
  Plus,
  QrCode,
  Search,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import type { AparInspectionRecord, EmergencyRecord, EmergencyRecordType, MasterDataBundle } from '../types/k3';
import { exportSingleModuleExcel, exportSingleModulePdf } from '../utils/exportUtils';
import { buildK3QrPayload, generateQrDataUrl } from '../utils/qrUtils';

interface EmergencyModuleProps {
  records: EmergencyRecord[];
  aparInspections: AparInspectionRecord[];
  masterData: MasterDataBundle;
  canEdit: boolean;
  isAdmin: boolean;
  onCreate: (
    data: Omit<EmergencyRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onAddAparInspectionsToInventory: (inspections: AparInspectionRecord[]) => Promise<void>;
  onUpdate: (
    id: string,
    updates: {
      kondisi: EmergencyRecord['kondisi'];
      tanggal: string;
      tanggalKadaluarsa?: string;
      evaluasi?: string;
      tindakLanjut?: string;
    }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

type EmergencyDisplayRecord = EmergencyRecord & { inspectionOnly?: boolean };

const EMERGENCY_TABS: EmergencyRecordType[] = [
  'Fasilitas Darurat',
  'Titik Kumpul & Evakuasi',
  'Kontak Darurat',
  'Simulasi Darurat',
];

function normalizeAparCode(code: string | null | undefined): string {
  return String(code || '').trim().toUpperCase();
}

export function EmergencyModule({
  records,
  aparInspections,
  masterData,
  canEdit,
  isAdmin,
  onCreate,
  onAddAparInspectionsToInventory,
  onUpdate,
  onDelete,
}: EmergencyModuleProps) {
  const [activeTab, setActiveTab] = useState<EmergencyRecordType>('Fasilitas Darurat');
  const [search, setSearch] = useState('');
  const [filterSubUnit, setFilterSubUnit] = useState('ALL');
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<EmergencyRecord | null>(null);
  const [qrModal, setQrModal] = useState<{ title: string; subtitle: string; url: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncingInspections, setSyncingInspections] = useState(false);
  const latestAparByCode = useMemo(() => {
    const latest = new Map<string, AparInspectionRecord>();
    aparInspections.forEach((inspection) => {
      const code = normalizeAparCode(inspection.kodeApar);
      if (!code) return;
      const current = latest.get(code);
      if (!current || inspection.tanggalInspeksi > current.tanggalInspeksi) {
        latest.set(code, inspection);
      }
    });
    return latest;
  }, [aparInspections]);

  // Form states
  const [tipe, setTipe] = useState<EmergencyRecordType>('Fasilitas Darurat');
  const [kodeAset, setKodeAset] = useState('');
  const [nama, setNama] = useState('');
  const [jenisApar, setJenisApar] = useState('Powder (ABC)');
  const [ukuran, setUkuran] = useState('3 KG');
  const [kodeBagian, setKodeBagian] = useState(masterData.bagian[0]?.kodeBagian || 'BG-02');
  const [kodeArea, setKodeArea] = useState(masterData.area[0]?.kodeArea || 'AR-01');
  const [detailLokasi, setDetailLokasi] = useState('');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [tanggalKadaluarsa, setTanggalKadaluarsa] = useState('');
  const [kondisi, setKondisi] = useState<EmergencyRecord['kondisi']>('Siap Pakai');
  const [kontakNomor, setKontakNomor] = useState('');
  const [evaluasi, setEvaluasi] = useState('');
  const [tindakLanjut, setTindakLanjut] = useState('');

  const unlinkedAparInspections = useMemo(() => {
    const inventoryCodes = new Set(
      records
        .filter((record) => record.tipe === 'Fasilitas Darurat')
        .map((record) => normalizeAparCode(record.kodeAset))
    );
    return [...latestAparByCode.values()]
      .filter((inspection) => !inventoryCodes.has(normalizeAparCode(inspection.kodeApar)))
      .sort((a, b) => b.tanggalInspeksi.localeCompare(a.tanggalInspeksi));
  }, [records, latestAparByCode]);

  const displayRecords = useMemo<EmergencyDisplayRecord[]>(() => {
    const inspectionRows: EmergencyDisplayRecord[] = unlinkedAparInspections.map((inspection) => {
      const location = inspection.unitKerja || inspection.subUnit || inspection.kelompok || 'Lokasi tidak teridentifikasi';
      const area = masterData.area.find((item) => normalizeAparCode(item.namaArea) === normalizeAparCode(location));
      const hasFinding = inspection.status === 'TEMUAN';
      return {
        id: `inspection-only-${inspection.id}`,
        tipe: 'Fasilitas Darurat',
        kodeAset: inspection.kodeApar,
        nama: `APAR ${inspection.jenisApar || 'APAR'} ${inspection.ukuran || ''}`.trim(),
        kelompok: inspection.kelompok,
        subUnit: inspection.subUnit || inspection.kelompok,
        jenisApar: inspection.jenisApar,
        ukuran: inspection.ukuran,
        volume: inspection.volume,
        satuan: inspection.satuan,
        kodeBagian: inspection.kodeBagian || 'BG-02',
        kodeArea: area?.kodeArea || 'AR-00',
        namaArea: area?.namaArea || location,
        detailLokasi: location,
        tanggal: inspection.tanggalInspeksi,
        kondisi: hasFinding ? 'Perlu Perawatan' : 'Siap Pakai',
        evaluasi: inspection.keterangan,
        tindakLanjut: hasFinding ? 'Tindak lanjut hasil inspeksi diperlukan.' : undefined,
        createdBy: inspection.createdBy || 'inspection-derived',
        source: 'local',
        inspectionOnly: true,
      };
    });
    return [...records, ...inspectionRows];
  }, [records, unlinkedAparInspections, masterData.area]);

  const subUnits = useMemo(() => {
    const s = new Set<string>();
    displayRecords
      .filter((r) => r.tipe === 'Fasilitas Darurat' && r.subUnit)
      .forEach((r) => s.add(String(r.subUnit)));
    return [...s];
  }, [displayRecords]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return displayRecords.filter((r) => {
      if (r.tipe !== activeTab) return false;
      if (activeTab === 'Fasilitas Darurat' && filterSubUnit !== 'ALL' && r.subUnit !== filterSubUnit) {
        return false;
      }
      const latestInspection =
        r.tipe === 'Fasilitas Darurat' ? latestAparByCode.get(normalizeAparCode(r.kodeAset)) : undefined;
      if (q) {
        return (
          r.kodeAset.toLowerCase().includes(q) ||
          r.nama.toLowerCase().includes(q) ||
          r.namaArea.toLowerCase().includes(q) ||
          (r.detailLokasi || '').toLowerCase().includes(q) ||
          (r.subUnit || '').toLowerCase().includes(q) ||
          (latestInspection?.status || '').toLowerCase().includes(q) ||
          (latestInspection?.keterangan || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [displayRecords, activeTab, filterSubUnit, search, latestAparByCode]);

  const aparStats = useMemo(() => {
    const allApar = records.filter((r) => r.tipe === 'Fasilitas Darurat');
    const latest = [...latestAparByCode.values()];
    const inventoryCodes = new Set(allApar.map((asset) => normalizeAparCode(asset.kodeAset)));
    const belumDiperiksa = allApar.filter((asset) => !latestAparByCode.has(normalizeAparCode(asset.kodeAset))).length;
    const asetBelumTerdaftar = latest.filter((inspection) => !inventoryCodes.has(normalizeAparCode(inspection.kodeApar))).length;
    return {
      total: allApar.length,
      siap: latest.filter((inspection) => inspection.status === 'OK').length,
      rawat: latest.filter((inspection) => inspection.status === 'TEMUAN').length,
      belumDiperiksa,
      asetBelumTerdaftar,
    };
  }, [records, latestAparByCode]);

  const handleOpenQr = async (rec: EmergencyRecord) => {
    const url = await generateQrDataUrl(
      buildK3QrPayload(rec.tipe === 'Fasilitas Darurat' ? 'APAR' : 'AREA', rec.kodeAset, `${rec.nama} (${rec.namaArea})`)
    );
    setQrModal({
      title: rec.kodeAset,
      subtitle: `${rec.nama} • ${rec.detailLokasi || rec.namaArea}`,
      url,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!kodeAset.trim() || !nama.trim()) return;
    setSaving(true);
    try {
      const area = masterData.area.find((a) => a.kodeArea === kodeArea);
      await onCreate({
        tipe,
        kodeAset: kodeAset.trim(),
        nama: nama.trim(),
        kelompok: tipe === 'Fasilitas Darurat' ? area?.namaArea : undefined,
        subUnit: tipe === 'Fasilitas Darurat' ? area?.namaArea : undefined,
        jenisApar: tipe === 'Fasilitas Darurat' ? jenisApar : undefined,
        ukuran: tipe === 'Fasilitas Darurat' ? ukuran : undefined,
        volume: tipe === 'Fasilitas Darurat' ? 1 : undefined,
        satuan: tipe === 'Fasilitas Darurat' ? 'tabung' : undefined,
        kodeBagian,
        kodeArea,
        namaArea: area?.namaArea || kodeArea,
        detailLokasi: detailLokasi.trim() || undefined,
        tanggal,
        tanggalKadaluarsa: tanggalKadaluarsa || undefined,
        kondisi,
        kontakNomor: kontakNomor.trim() || undefined,
        evaluasi: evaluasi.trim() || undefined,
        tindakLanjut: tindakLanjut.trim() || undefined,
      });
      setShowForm(false);
      setKodeAset('');
      setNama('');
      setDetailLokasi('');
      setKontakNomor('');
      setEvaluasi('');
      setTindakLanjut('');
      setActiveTab(tipe);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (mode: 'xlsx' | 'pdf') => {
    const includeAparInspection = activeTab === 'Fasilitas Darurat';
    const headers = [
      'Kode Aset',
      'Kategori',
      'Nama / Aset',
      'Lokasi',
      'Detail',
      'Tanggal',
      'Kadaluarsa / Kontak',
      'Kondisi',
      ...(includeAparInspection ? ['Hasil Inspeksi APAR Terakhir', 'Tanggal Inspeksi', 'Keterangan Inspeksi'] : []),
    ];
    const rows = filtered.map((r) => {
      const inspection = includeAparInspection
        ? latestAparByCode.get(normalizeAparCode(r.kodeAset))
        : undefined;
      const condition = inspection
        ? inspection.status === 'OK'
          ? 'Siap Pakai'
          : 'Perlu Perawatan'
        : r.kondisi;
      return [
        r.kodeAset,
        r.tipe,
        r.nama,
        r.namaArea,
        r.detailLokasi || '-',
        r.tanggal,
        r.kontakNomor || r.tanggalKadaluarsa || '-',
        condition,
        ...(includeAparInspection
          ? [inspection?.status || 'Belum diperiksa', inspection?.tanggalInspeksi || '-', inspection?.keterangan || '-']
          : []),
      ];
    });
    if (mode === 'xlsx') {
      exportSingleModuleExcel(`Kesiapsiagaan_Darurat_${activeTab.replace(/\W+/g, '_')}.xlsx`, activeTab, headers, rows);
    } else {
      exportSingleModulePdf(
        `Kesiapsiagaan_Darurat_${activeTab.replace(/\W+/g, '_')}.pdf`,
        `Kesiapsiagaan Tanggap Darurat — ${activeTab}`,
        APP_CONFIG.appName,
        headers,
        rows
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">Kesiapsiagaan &amp; Tanggap Darurat K3</h2>
          <p className="text-xs text-slate-500">
            Inventaris {aparStats.total} APAR. Hasil inspeksi terbaru ditautkan berdasarkan kode APAR; unit tanpa data inventaris tetap ditampilkan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && unlinkedAparInspections.length > 0 && (
            <button
              type="button"
              disabled={syncingInspections}
              onClick={async () => {
                setSyncingInspections(true);
                try {
                  await onAddAparInspectionsToInventory(unlinkedAparInspections);
                } finally {
                  setSyncingInspections(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {syncingInspections ? 'Menambahkan...' : `Masukkan ${unlinkedAparInspections.length} ke Inventaris`}
            </button>
          )}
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
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setTipe(activeTab);
                setShowForm((s) => !s);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Tutup Form' : 'Tambah Aset / Simulasi'}
            </button>
          )}
        </div>
      </div>

      {/* Emergency KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#0B3A53]" /> Total Inventaris APAR
          </span>
          <p className="mt-1 text-2xl font-bold text-[#0B3A53] tabular-nums">{aparStats.total} Tabung</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Inspeksi Terakhir OK
          </span>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">{aparStats.siap}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-red-700" /> Temuan Inspeksi Terakhir
          </span>
          <p className="mt-1 text-2xl font-bold text-red-700 tabular-nums">{aparStats.rawat}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" /> Belum Diperiksa
          </span>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{aparStats.belumDiperiksa}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <Siren className="w-3.5 h-3.5 text-[#0B3A53]" /> Inspeksi Belum Terhubung
          </span>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{aparStats.asetBelumTerdaftar}</p>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53] border-b border-slate-100 pb-2">
            Registrasi Fasilitas Darurat, Titik Kumpul, Kontak atau Simulasi
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kategori Darurat</span>
              <select
                value={tipe}
                onChange={(e) => setTipe(e.target.value as EmergencyRecordType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {EMERGENCY_TABS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kode Aset / Simulasi</span>
              <input
                type="text"
                required
                value={kodeAset}
                onChange={(e) => setKodeAset(e.target.value)}
                placeholder="DEM-KP-021 / TK-RL-01 / SIM-02"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Nama Aset / Kegiatan Simulasi</span>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="APAR CO2 Ruang Panel / Titik Kumpul IPA..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Bagian / Unit Kerja</span>
              <select
                value={kodeBagian}
                onChange={(e) => setKodeBagian(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.bagian.map((b) => (
                  <option key={b.kodeBagian} value={b.kodeBagian}>
                    {b.kodeBagian} — {b.namaBagian}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Area Utama</span>
              <select
                value={kodeArea}
                onChange={(e) => setKodeArea(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.area.map((a) => (
                  <option key={a.kodeArea} value={a.kodeArea}>
                    {a.namaArea}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Detail Titik Penempatan</span>
              <input
                type="text"
                value={detailLokasi}
                onChange={(e) => setDetailLokasi(e.target.value)}
                placeholder="Koridor Lt.2 Dekat Tangga Darurat..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            {tipe === 'Fasilitas Darurat' && (
              <>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Media / Jenis APAR</span>
                  <input
                    type="text"
                    value={jenisApar}
                    onChange={(e) => setJenisApar(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Ukuran Kapasitas</span>
                  <input
                    type="text"
                    value={ukuran}
                    onChange={(e) => setUkuran(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Tanggal Kadaluarsa</span>
                  <input
                    type="date"
                    value={tanggalKadaluarsa}
                    onChange={(e) => setTanggalKadaluarsa(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
              </>
            )}
            {tipe === 'Kontak Darurat' && (
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Nomor Telepon Darurat</span>
                <input
                  type="text"
                  value={kontakNomor}
                  onChange={(e) => setKontakNomor(e.target.value)}
                  placeholder="113 / (021) ..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            )}
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Pengisian / Pelaksanaan</span>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kondisi / Status</span>
              <select
                value={kondisi}
                onChange={(e) => setKondisi(e.target.value as EmergencyRecord['kondisi'])}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="Siap Pakai">Siap Pakai</option>
                <option value="Perlu Perawatan">Perlu Perawatan</option>
                <option value="Rusak / Tidak Aktif">Rusak / Tidak Aktif</option>
                <option value="Selesai">Selesai</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Hasil Evaluasi / Catatan Kondisi</span>
              <textarea
                rows={2}
                value={evaluasi}
                onChange={(e) => setEvaluasi(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tindak Lanjut Perbaikan</span>
              <textarea
                rows={2}
                value={tindakLanjut}
                onChange={(e) => setTindakLanjut(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-5 py-2 font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data Darurat'}
            </button>
          </div>
        </form>
      )}

      {/* Tabs & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {EMERGENCY_TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                activeTab === t
                  ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {t} ({displayRecords.filter((r) => r.tipe === t).length})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'Fasilitas Darurat' && (
            <select
              value={filterSubUnit}
              onChange={(e) => setFilterSubUnit(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">Semua Lokasi Unit ({subUnits.length})</option>
              {subUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          )}
          <div className="relative w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode aset, lokasi..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto max-h-[60vh]">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Kode Aset</th>
                <th className="text-left px-3 py-3 font-semibold">Nama &amp; Spesifikasi</th>
                <th className="text-left px-3 py-3 font-semibold">Lokasi Penempatan</th>
                <th className="text-left px-3 py-3 font-semibold">Tanggal / Info</th>
                <th className="text-left px-3 py-3 font-semibold">Kondisi / Hasil Inspeksi</th>
                <th className="text-right px-4 py-3 font-semibold">QR &amp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => {
                const latestInspection =
                  r.tipe === 'Fasilitas Darurat' ? latestAparByCode.get(normalizeAparCode(r.kodeAset)) : undefined;
                const displayedCondition = latestInspection
                  ? latestInspection.status === 'OK'
                    ? 'Siap Pakai'
                    : 'Perlu Perawatan'
                  : r.kondisi;
                return (
                <tr key={r.id} className={r.inspectionOnly ? 'bg-amber-50/50 hover:bg-amber-50' : 'hover:bg-slate-50'}>
                  <td className="px-4 py-3 align-top font-mono font-bold text-[#0B3A53]">{r.kodeAset}</td>
                  <td className="px-3 py-3 align-top max-w-sm">
                    <p className="font-semibold text-slate-900">{r.nama}</p>
                    {r.inspectionOnly && (
                      <p className="text-[11px] text-amber-800 mt-1">Ditampilkan dari hasil inspeksi; belum ada aset master.</p>
                    )}
                    {r.jenisApar && (
                      <p className="text-[11px] text-slate-500">
                        {r.jenisApar} • {r.ukuran} ({r.volume || 1} {r.satuan || 'tabung'})
                      </p>
                    )}
                    {r.evaluasi && !r.inspectionOnly && <p className="text-[11px] text-slate-600 mt-1">{r.evaluasi}</p>}
                    {r.tindakLanjut && <p className="text-[11px] text-emerald-700 mt-0.5">TL: {r.tindakLanjut}</p>}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <p className="text-slate-900 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {r.namaArea}
                    </p>
                    {r.detailLokasi && <p className="text-[11px] text-slate-500 mt-0.5">{r.detailLokasi}</p>}
                  </td>
                  <td className="px-3 py-3 align-top font-mono tabular-nums text-slate-600">
                    <p>{r.tanggal}</p>
                    {r.tanggalKadaluarsa && <p className="text-[11px] text-amber-700">Exp: {r.tanggalKadaluarsa}</p>}
                    {r.kontakNomor && (
                      <p className="text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                        <PhoneCall className="w-3 h-3" /> {r.kontakNomor}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <span
                      className={`font-semibold inline-flex items-center gap-1 ${
                        displayedCondition === 'Siap Pakai' || displayedCondition === 'Selesai'
                          ? 'text-emerald-700'
                          : displayedCondition === 'Perlu Perawatan'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {displayedCondition === 'Siap Pakai' || displayedCondition === 'Selesai' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {displayedCondition}
                    </span>
                    {latestInspection ? (
                      <>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Hasil inspeksi {latestInspection.tanggalInspeksi}: {latestInspection.status}
                        </p>
                        {latestInspection.keterangan && (
                          <p className="text-[11px] text-red-700 mt-0.5">{latestInspection.keterangan}</p>
                        )}
                      </>
                    ) : r.tipe === 'Fasilitas Darurat' ? (
                      <p className="text-[11px] text-slate-500 mt-1">Belum ada hasil inspeksi APAR.</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 align-top text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => handleOpenQr(r)}
                      className="inline-flex items-center gap-1 text-[#0B3A53] hover:underline cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" /> QR
                    </button>
                    {canEdit && !r.inspectionOnly && (
                      <button
                        type="button"
                        onClick={() => setEditItem({ ...r })}
                        className="text-[#0B3A53] font-medium hover:underline cursor-pointer"
                      >
                        Perbarui
                      </button>
                    )}
                    {isAdmin && r.source === 'cloud' && !r.inspectionOnly && (
                      <button
                        type="button"
                        onClick={() => onDelete(r.id)}
                        className="text-red-600 hover:text-red-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Tidak ada data kesiapsiagaan darurat untuk kategori ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold text-[#0B3A53]">Perbarui Status — {editItem.kodeAset}</h3>
              <button type="button" onClick={() => setEditItem(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Kondisi</span>
                <select
                  value={editItem.kondisi}
                  onChange={(e) => setEditItem({ ...editItem, kondisi: e.target.value as EmergencyRecord['kondisi'] })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="Siap Pakai">Siap Pakai</option>
                  <option value="Perlu Perawatan">Perlu Perawatan</option>
                  <option value="Rusak / Tidak Aktif">Rusak / Tidak Aktif</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Tanggal Cek / Refill</span>
                <input
                  type="date"
                  value={editItem.tanggal}
                  onChange={(e) => setEditItem({ ...editItem, tanggal: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Evaluasi Kondisi</span>
              <textarea
                rows={2}
                value={editItem.evaluasi || ''}
                onChange={(e) => setEditItem({ ...editItem, evaluasi: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tindak Lanjut</span>
              <textarea
                rows={2}
                value={editItem.tindakLanjut || ''}
                onChange={(e) => setEditItem({ ...editItem, tindakLanjut: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onClick={() => setEditItem(null)} className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer">
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onUpdate(editItem.id, {
                      kondisi: editItem.kondisi,
                      tanggal: editItem.tanggal,
                      tanggalKadaluarsa: editItem.tanggalKadaluarsa,
                      evaluasi: editItem.evaluasi,
                      tindakLanjut: editItem.tindakLanjut,
                    });
                    setEditItem(null);
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 text-center space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B3A53]">Label QR — {qrModal.title}</h3>
              <button type="button" onClick={() => setQrModal(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={qrModal.url} alt={`QR Code ${qrModal.title}`} className="mx-auto w-56 h-56 border border-slate-200 rounded-lg" />
            <p className="text-xs text-slate-600">{qrModal.subtitle}</p>
            <div className="flex justify-center gap-2 pt-2">
              <a
                href={qrModal.url}
                download={`QR_${qrModal.title}.png`}
                className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 text-xs font-semibold"
              >
                Unduh PNG Label QR
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
