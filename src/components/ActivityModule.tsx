import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { resolvePeriodeBulan } from '../data/masterDataSeed';
import type { ActivityReport, MasterDataBundle, StatusTL } from '../types/k3';
import {
  exportSingleModuleExcel,
  exportSingleModulePdf,
  exportToCsv,
} from '../utils/exportUtils';
import { compressImageToDataUrl } from '../utils/imageUtils';
import { StatusLabel } from './StatusText';

interface ActivityModuleProps {
  masterData: MasterDataBundle;
  activities: ActivityReport[];
  selectedMonth: number;
  canEdit: boolean;
  isAdmin: boolean;
  onCreate: (
    data: Omit<ActivityReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdate: (
    id: string,
    updates: {
      statusTL: StatusTL;
      uraian: string;
      jumlahPeserta: number;
      daftarHadir?: string;
      evaluasi?: string;
      skorEvaluasi?: number;
      fotoDataUrl?: string;
    }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const PARTICIPANT_TYPES = ['Pegawai Internal', 'Tamu / Pengunjung', 'Kontraktor / Rekanan', 'Gabungan Unit'];

export function ActivityModule({
  masterData,
  activities,
  selectedMonth,
  canEdit,
  isAdmin,
  onCreate,
  onUpdate,
  onDelete,
}: ActivityModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<ActivityReport | null>(null);
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState('ALL');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form states
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [jenisKegiatan, setJenisKegiatan] = useState(
    () => masterData.referensi.jenisKegiatanK3[0] || 'Safety Induction'
  );
  const [kategoriPeserta, setKategoriPeserta] = useState(PARTICIPANT_TYPES[0]);
  const [kodeBagian, setKodeBagian] = useState(() => masterData.bagian[0]?.kodeBagian || 'BG-07');
  const [kodeArea, setKodeArea] = useState(() => masterData.area[0]?.kodeArea || 'AR-02');
  const [idPelaksana, setIdPelaksana] = useState(() => masterData.pekerja[0]?.idPekerja || 'PK-001');
  const [jumlahPeserta, setJumlahPeserta] = useState(12);
  const [materi, setMateri] = useState('');
  const [daftarHadir, setDaftarHadir] = useState('');
  const [evaluasi, setEvaluasi] = useState('');
  const [skorEvaluasi, setSkorEvaluasi] = useState(90);
  const [uraian, setUraian] = useState('');
  const [fotoDataUrl, setFotoDataUrl] = useState('');
  const [statusTL, setStatusTL] = useState<StatusTL>('Closed');

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setFotoDataUrl(compressed);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto dokumentasi.');
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return activities
      .filter((a) => {
        if (selectedMonth > 0 && a.periodeBulan !== selectedMonth) return false;
        if (filterJenis !== 'ALL' && a.jenisKegiatan !== filterJenis) return false;
        if (q) {
          return (
            a.nomorLaporan.toLowerCase().includes(q) ||
            a.jenisKegiatan.toLowerCase().includes(q) ||
            a.namaArea.toLowerCase().includes(q) ||
            a.uraian.toLowerCase().includes(q) ||
            a.namaPelaksana.toLowerCase().includes(q) ||
            (a.materi || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [activities, selectedMonth, filterJenis, search]);

  const totalParticipants = useMemo(
    () => filtered.reduce((sum, a) => sum + (Number(a.jumlahPeserta) || 0), 0),
    [filtered]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (uraian.trim().length < 3) {
      setErrorMsg('Uraian kegiatan minimal 3 karakter.');
      return;
    }
    const bagian = masterData.bagian.find((b) => b.kodeBagian === kodeBagian);
    const area = masterData.area.find((a) => a.kodeArea === kodeArea);
    const pelaksana = masterData.pekerja.find((p) => p.idPekerja === idPelaksana);
    if (!bagian || !area) return;

    setSaving(true);
    setErrorMsg('');
    try {
      const periodeBulan = resolvePeriodeBulan(tanggal);
      const yyyymm = tanggal.slice(0, 7).replace('-', '');
      const seq = String(activities.length + 1).padStart(3, '0');
      await onCreate({
        nomorLaporan: `KEG-DEM-${yyyymm}-${seq}`,
        tanggal,
        periodeBulan,
        jenisKegiatan,
        kategoriPeserta,
        kodeBagian: bagian.kodeBagian,
        namaBagian: bagian.namaBagian,
        kodeArea: area.kodeArea,
        namaArea: area.namaArea,
        idPelaksana: pelaksana?.idPekerja || 'PK-001',
        namaPelaksana: pelaksana?.namaPekerja || 'Tim K3',
        jumlahPeserta: Math.max(0, Number(jumlahPeserta) || 0),
        materi: materi.trim() || undefined,
        daftarHadir: daftarHadir.trim() || undefined,
        evaluasi: evaluasi.trim() || undefined,
        skorEvaluasi: Math.min(100, Math.max(0, Number(skorEvaluasi) || 0)),
        uraian: uraian.trim(),
        fotoDataUrl: fotoDataUrl || undefined,
        statusTL,
      });
      setUraian('');
      setMateri('');
      setDaftarHadir('');
      setEvaluasi('');
      setFotoDataUrl('');
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan catatan kegiatan.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (mode: 'csv' | 'xlsx' | 'pdf') => {
    const headers = [
      'Tanggal',
      'No Laporan',
      'Jenis Kegiatan',
      'Peserta Kategori',
      'Bagian',
      'Area',
      'Pelaksana',
      'Jumlah Peserta',
      'Materi',
      'Evaluasi / Skor',
      'Uraian',
      'Status',
    ];
    const rows = filtered.map((a) => [
      a.tanggal,
      a.nomorLaporan,
      a.jenisKegiatan,
      a.kategoriPeserta || '-',
      a.namaBagian,
      a.namaArea,
      a.namaPelaksana,
      a.jumlahPeserta,
      a.materi || '-',
      `${a.evaluasi || '-'} (${a.skorEvaluasi ?? '-'})`,
      a.uraian,
      a.statusTL,
    ]);
    if (mode === 'csv') exportToCsv('Induksi_Pelatihan_Kegiatan_K3.csv', headers, rows);
    else if (mode === 'xlsx') {
      exportSingleModuleExcel('Induksi_Pelatihan_Kegiatan_K3.xlsx', 'Kegiatan & Induksi', headers, rows);
    } else {
      exportSingleModulePdf(
        'Induksi_Pelatihan_Kegiatan_K3.pdf',
        'Laporan Safety Induction, Pelatihan & Kegiatan K3',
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
          <h2 className="text-lg font-bold text-[#0B3A53]">Safety Induction, Pelatihan &amp; Kegiatan K3</h2>
          <p className="text-xs text-slate-500">
            Induksi Pegawai/Tamu/Kontraktor, Tool Box Meeting, Safety Talk, Daftar Hadir, Materi, Evaluasi &amp; Administrasi K3.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Tutup Formulir' : 'Catat Induksi / Pelatihan'}
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500">Total Sesi Kegiatan</span>
          <p className="mt-1 text-2xl font-bold text-[#0B3A53] tabular-nums">{filtered.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-emerald-700" /> Akumulasi Peserta
          </span>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
            {totalParticipants.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500">Induksi Keselamatan</span>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {filtered.filter((a) => a.jenisKegiatan.toLowerCase().includes('induksi') || a.jenisKegiatan.toLowerCase().includes('induction')).length}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500">TBM &amp; Safety Talk</span>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {filtered.filter((a) => a.jenisKegiatan.toLowerCase().includes('tool box') || a.jenisKegiatan.toLowerCase().includes('safety talk')).length}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{errorMsg}</div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53] border-b border-slate-100 pb-2 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-emerald-700" /> Formulir Induksi, Pelatihan &amp; Kegiatan K3
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Pelaksanaan</span>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Jenis Kegiatan / Induksi</span>
              <select
                value={jenisKegiatan}
                onChange={(e) => setJenisKegiatan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.referensi.jenisKegiatanK3.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kategori Peserta</span>
              <select
                value={kategoriPeserta}
                onChange={(e) => setKategoriPeserta(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {PARTICIPANT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Unit Kerja / Bagian</span>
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
              <span className="font-semibold text-slate-700">Area / Lokasi</span>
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
              <span className="font-semibold text-slate-700">Pemateri / Pelaksana</span>
              <select
                value={idPelaksana}
                onChange={(e) => setIdPelaksana(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.pekerja.map((p) => (
                  <option key={p.idPekerja} value={p.idPekerja}>
                    {p.namaPekerja}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Jumlah Peserta</span>
              <input
                type="number"
                min={0}
                max={5000}
                value={jumlahPeserta}
                onChange={(e) => setJumlahPeserta(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Skor Pemahaman / Evaluasi (0–100)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={skorEvaluasi}
                onChange={(e) => setSkorEvaluasi(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Status</span>
              <select
                value={statusTL}
                onChange={(e) => setStatusTL(e.target.value as StatusTL)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.referensi.statusTL.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Materi Pelatihan / Topik Induksi</span>
              <input
                type="text"
                value={materi}
                onChange={(e) => setMateri(e.target.value)}
                placeholder="Prosedur APD, Bahaya Klorin & LOTO, Tanggap Darurat..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Catatan Evaluasi Peserta</span>
              <input
                type="text"
                value={evaluasi}
                onChange={(e) => setEvaluasi(e.target.value)}
                placeholder="Peserta memahami aturan keselamatan & rute evakuasi..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Daftar Hadir (Nama Peserta / Kontraktor)</span>
              <textarea
                rows={2}
                value={daftarHadir}
                onChange={(e) => setDaftarHadir(e.target.value)}
                placeholder="1. Budi Santoso (Produksi), 2. Ahmad (Kontraktor Pipa)..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Uraian Pelaksanaan &amp; Dokumentasi</span>
              <textarea
                rows={2}
                required
                value={uraian}
                onChange={(e) => setUraian(e.target.value)}
                placeholder="Ringkasan jalannya kegiatan / nomor SIKK / hasil pengawasan..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 cursor-pointer text-slate-700">
                <Camera className="w-4 h-4 text-[#0B3A53]" />
                <span>{fotoDataUrl ? 'Ganti Foto Dokumentasi' : 'Unggah Foto Kegiatan / Absensi'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {fotoDataUrl && (
                <div className="relative">
                  <img src={fotoDataUrl} alt="Dokumentasi kegiatan" className="h-12 rounded border border-slate-200" />
                  <button type="button" onClick={() => setFotoDataUrl('')} className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1 text-white" title="Hapus foto">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-5 py-2 font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kegiatan K3'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor, materi, area, atau pemateri..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
          />
        </div>
        <select
          value={filterJenis}
          onChange={(e) => setFilterJenis(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        >
          <option value="ALL">Semua Jenis Kegiatan</option>
          {masterData.referensi.jenisKegiatanK3.map((j) => (
            <option key={j} value={j}>
              {j}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto max-h-[60vh]">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Nomor &amp; Tanggal</th>
                <th className="text-left px-3 py-3 font-semibold">Jenis &amp; Peserta</th>
                <th className="text-left px-3 py-3 font-semibold">Unit &amp; Lokasi</th>
                <th className="text-left px-3 py-3 font-semibold">Materi &amp; Uraian</th>
                <th className="text-right px-3 py-3 font-semibold">Jml / Skor</th>
                <th className="text-left px-3 py-3 font-semibold">Status</th>
                <th className="text-right px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 align-top">
                    <p className="font-mono font-semibold text-[#0B3A53]">{a.nomorLaporan}</p>
                    <p className="font-mono text-slate-500 tabular-nums mt-0.5">{a.tanggal}</p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <p className="font-semibold text-slate-900">{a.jenisKegiatan}</p>
                    {a.kategoriPeserta && (
                      <p className="text-[11px] text-slate-500">{a.kategoriPeserta}</p>
                    )}
                    <p className="text-[11px] text-slate-500 mt-0.5">PIC: {a.namaPelaksana}</p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <p className="text-slate-900">{a.namaArea}</p>
                    <p className="text-[11px] text-slate-500">{a.namaBagian}</p>
                  </td>
                  <td className="px-3 py-3 align-top max-w-sm">
                    {a.materi && <p className="font-semibold text-[#0B3A53]">{a.materi}</p>}
                    <p className="text-slate-700 line-clamp-2">{a.uraian}</p>
                    {a.evaluasi && <p className="text-[11px] text-emerald-700 mt-0.5">{a.evaluasi}</p>}
                  </td>
                  <td className="px-3 py-3 align-top text-right tabular-nums">
                    <p className="font-bold text-slate-900">{a.jumlahPeserta} org</p>
                    {a.skorEvaluasi !== undefined && (
                      <p className="text-[11px] text-emerald-700">Skor: {a.skorEvaluasi}</p>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <StatusLabel status={a.statusTL} />
                  </td>
                  <td className="px-4 py-3 align-top text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => setEditItem({ ...a })}
                      className="text-[#0B3A53] font-medium hover:underline cursor-pointer"
                    >
                      Detail
                    </button>
                    {isAdmin && a.source === 'cloud' && (
                      <button
                        type="button"
                        onClick={() => onDelete(a.id)}
                        className="text-red-600 hover:text-red-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Belum ada kegiatan / induksi yang tercatat untuk filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail & Edit Modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 pb-2">
              <div>
                <h3 className="text-sm font-bold text-[#0B3A53]">
                  {editItem.nomorLaporan} — {editItem.jenisKegiatan}
                </h3>
                <p className="text-slate-500">
                  {editItem.tanggal} • {editItem.namaArea}
                </p>
              </div>
              <button type="button" onClick={() => setEditItem(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {editItem.fotoDataUrl && (
              <div className="relative">
                <img
                  src={editItem.fotoDataUrl}
                  alt="Dokumentasi kegiatan K3"
                  className="w-full max-h-48 object-contain rounded border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setEditItem({ ...editItem, fotoDataUrl: undefined })}
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[11px] text-white"
                >
                  <Trash2 className="h-3 w-3" /> Hapus Foto
                </button>
              </div>
            )}
            {canEdit && (
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-700 cursor-pointer">
                <Camera className="h-4 w-4 text-[#0B3A53]" />
                <span>{editItem.fotoDataUrl ? 'Ganti Foto Dokumentasi' : 'Unggah Foto Dokumentasi'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await compressImageToDataUrl(file);
                      setEditItem({ ...editItem, fotoDataUrl: dataUrl });
                    } finally {
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                />
              </label>
            )}
            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Jumlah Peserta</span>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={editItem.jumlahPeserta}
                  onChange={(e) => setEditItem({ ...editItem, jumlahPeserta: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Skor Evaluasi</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canEdit}
                  value={editItem.skorEvaluasi ?? 90}
                  onChange={(e) => setEditItem({ ...editItem, skorEvaluasi: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Status</span>
                <select
                  disabled={!canEdit}
                  value={editItem.statusTL}
                  onChange={(e) => setEditItem({ ...editItem, statusTL: e.target.value as StatusTL })}
                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                >
                  {masterData.referensi.statusTL.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Daftar Hadir Peserta</span>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={editItem.daftarHadir || ''}
                onChange={(e) => setEditItem({ ...editItem, daftarHadir: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Evaluasi Pelatihan / Induksi</span>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={editItem.evaluasi || ''}
                onChange={(e) => setEditItem({ ...editItem, evaluasi: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Uraian Kegiatan</span>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={editItem.uraian}
                onChange={(e) => setEditItem({ ...editItem, uraian: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer"
              >
                Tutup
              </button>
              {canEdit && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onUpdate(editItem.id, {
                        statusTL: editItem.statusTL,
                        uraian: editItem.uraian,
                        jumlahPeserta: editItem.jumlahPeserta,
                        daftarHadir: editItem.daftarHadir,
                        evaluasi: editItem.evaluasi,
                        skorEvaluasi: editItem.skorEvaluasi,
                        fotoDataUrl: editItem.fotoDataUrl,
                      });
                      setEditItem(null);
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  Simpan Pembaruan
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
