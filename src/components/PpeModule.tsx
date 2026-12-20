import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useState, type FormEvent } from 'react';
import { FileSpreadsheet, FileText, HardHat, Plus, Search, Trash2, X } from 'lucide-react';
import { resolvePeriodeBulan } from '../data/masterDataSeed';
import type { MasterDataBundle, PpeInfrastructureRecord, StatusTL } from '../types/k3';
import {
  exportSingleModuleExcel,
  exportSingleModulePdf,
  exportToCsv,
} from '../utils/exportUtils';
import { StatusLabel } from './StatusText';

interface PpeModuleProps {
  masterData: MasterDataBundle;
  records: PpeInfrastructureRecord[];
  selectedMonth: number;
  canEdit: boolean;
  isAdmin: boolean;
  onCreate: (
    data: Omit<PpeInfrastructureRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdate: (
    id: string,
    updates: {
      statusTL: StatusTL;
      jumlahBaik: number;
      jumlahRusak: number;
      jumlahKurang: number;
      kebutuhanTindakan: string;
      namaPenerima?: string;
      nip?: string;
      merek?: string;
      ukuran?: string;
      spesifikasi?: string;
    }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function PpeModule({
  masterData,
  records,
  selectedMonth,
  canEdit,
  isAdmin,
  onCreate,
  onUpdate,
  onDelete,
}: PpeModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<PpeInfrastructureRecord | null>(null);
  const [search, setSearch] = useState('');
  const [filterItem, setFilterItem] = useState('ALL');
  const [saving, setSaving] = useState(false);

  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [namaPenerima, setNamaPenerima] = useState('');
  const [nip, setNip] = useState('');
  const [itemApd, setItemApd] = useState(
    () => masterData.referensi.itemApdInfrastruktur[0] || 'Helmet'
  );
  const [merek, setMerek] = useState('');
  const [ukuran, setUkuran] = useState('');
  const [spesifikasi, setSpesifikasi] = useState('');
  const [kodeBagian, setKodeBagian] = useState(() => masterData.bagian[0]?.kodeBagian || 'BG-02');
  const [kodeArea, setKodeArea] = useState(() => masterData.area[0]?.kodeArea || 'AR-01');
  const [jumlahBaik, setJumlahBaik] = useState(10);
  const [jumlahRusak, setJumlahRusak] = useState(0);
  const [jumlahKurang, setJumlahKurang] = useState(0);
  const [pemeriksa, setPemeriksa] = useState(() => masterData.pekerja[0]?.namaPekerja || 'Tim K3');
  const [kebutuhanTindakan, setKebutuhanTindakan] = useState('');
  const [statusTL, setStatusTL] = useState<StatusTL>('Closed');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return records
      .filter((r) => {
        if (selectedMonth > 0 && r.periodeBulan !== selectedMonth) return false;
        if (filterItem !== 'ALL' && r.itemApd !== filterItem) return false;
        if (q) {
          return (
            r.nomorLaporan.toLowerCase().includes(q) ||
            r.itemApd.toLowerCase().includes(q) ||
            r.namaArea.toLowerCase().includes(q) ||
            r.namaBagian.toLowerCase().includes(q) ||
            r.kebutuhanTindakan.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [records, selectedMonth, filterItem, search]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const bagian = masterData.bagian.find((b) => b.kodeBagian === kodeBagian);
    const area = masterData.area.find((a) => a.kodeArea === kodeArea);
    if (!bagian || !area) return;

    setSaving(true);
    try {
      const periodeBulan = resolvePeriodeBulan(tanggal);
      const yyyymm = tanggal.slice(0, 7).replace('-', '');
      const seq = String(records.length + 1).padStart(3, '0');
      await onCreate({
        nomorLaporan: `APD-DEM-${yyyymm}-${seq}`,
        tanggal,
        periodeBulan,
        namaPenerima: namaPenerima.trim(),
        nip: nip.trim(),
        itemApd,
        merek: merek.trim(),
        ukuran: ukuran.trim(),
        spesifikasi: spesifikasi.trim(),
        kodeBagian: bagian.kodeBagian,
        namaBagian: bagian.namaBagian,
        kodeArea: area.kodeArea,
        namaArea: area.namaArea,
        jumlahBaik: Math.max(0, Number(jumlahBaik) || 0),
        jumlahRusak: Math.max(0, Number(jumlahRusak) || 0),
        jumlahKurang: Math.max(0, Number(jumlahKurang) || 0),
        pemeriksa,
        kebutuhanTindakan: kebutuhanTindakan.trim() || '-',
        statusTL,
      });
      setKebutuhanTindakan('');
      setNamaPenerima('');
      setNip('');
      setMerek('');
      setUkuran('');
      setSpesifikasi('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (mode: 'csv' | 'xlsx' | 'pdf') => {
    const headers = [
      'Tanggal',
      'No Laporan',
      'Nama Penerima',
      'NIP',
      'Jenis APD',
      'Merek',
      'Ukuran',
      'Spesifikasi',
      'Bagian',
      'Area Distribusi',
      'Baik',
      'Rusak',
      'Kurang',
      'Pemeriksa / PIC',
      'Keterangan / Kebutuhan',
      'Status',
    ];
    const rows = filtered.map((r) => [
      r.tanggal,
      r.nomorLaporan,
      r.namaPenerima || '-',
      r.nip || '-',
      r.itemApd,
      r.merek || '-',
      r.ukuran || '-',
      r.spesifikasi || '-',
      r.namaBagian,
      r.namaArea,
      r.jumlahBaik,
      r.jumlahRusak,
      r.jumlahKurang,
      r.pemeriksa,
      r.kebutuhanTindakan || '-',
      r.statusTL,
    ]);
    if (mode === 'csv') exportToCsv('Pengadaan_Monitoring_APD.csv', headers, rows);
    else if (mode === 'xlsx') {
      exportSingleModuleExcel('Pengadaan_Monitoring_APD.xlsx', 'APD & Infrastruktur', headers, rows);
    } else {
      exportSingleModulePdf(
        'Pengadaan_Monitoring_APD.pdf',
        'Laporan Pengadaan & Monitoring APD / Infrastruktur K3',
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
          <h2 className="text-lg font-bold text-[#0B3A53]">Pengadaan APD &amp; Infrastruktur Keselamatan</h2>
          <p className="text-xs text-slate-500">
            Rekam distribusi &amp; kelayakan Helmet, Sepatu Safety, Wearpack, Rompi Safety, Sarung Tangan, APAR &amp; Kotak P3K.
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
              {showForm ? 'Tutup Form' : 'Input Pengadaan / Cek APD'}
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53] border-b border-slate-100 pb-2 flex items-center gap-2">
            <HardHat className="w-4 h-4 text-emerald-700" /> Formulir Pencatatan APD &amp; Sarana K3
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Nama Penerima</span>
              <input
                type="text"
                required
                value={namaPenerima}
                onChange={(e) => setNamaPenerima(e.target.value)}
                placeholder="Nama lengkap penerima APD"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">NIP</span>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="Nomor induk pegawai"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal</span>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Item APD / Infrastruktur</span>
              <select
                value={itemApd}
                onChange={(e) => setItemApd(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.referensi.itemApdInfrastruktur.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Merek APD</span>
              <input
                type="text"
                value={merek}
                onChange={(e) => setMerek(e.target.value)}
                placeholder="Contoh: Cheetah, K2"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Ukuran</span>
              <input
                type="text"
                value={ukuran}
                onChange={(e) => setUkuran(e.target.value)}
                placeholder="Contoh: L, XL, 42"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block lg:col-span-1">
              <span className="font-semibold text-slate-700">Spesifikasi</span>
              <input
                type="text"
                value={spesifikasi}
                onChange={(e) => setSpesifikasi(e.target.value)}
                placeholder="Contoh: SNI, kulit, anti-slip"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">PIC / Pemeriksa</span>
              <select
                value={pemeriksa}
                onChange={(e) => setPemeriksa(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.pekerja.map((p) => (
                  <option key={p.idPekerja} value={p.namaPekerja}>
                    {p.namaPekerja}
                  </option>
                ))}
              </select>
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
              <span className="font-semibold text-slate-700">Area Distribusi</span>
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
              <span className="font-semibold text-slate-700">Status Tindak Lanjut</span>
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
            <label className="space-y-1 block">
              <span className="font-semibold text-emerald-700">Jumlah Baik / Pengadaan</span>
              <input
                type="number"
                min={0}
                value={jumlahBaik}
                onChange={(e) => setJumlahBaik(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-red-700">Jumlah Rusak / Kedaluwarsa</span>
              <input
                type="number"
                min={0}
                value={jumlahRusak}
                onChange={(e) => setJumlahRusak(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-amber-700">Jumlah Kekurangan</span>
              <input
                type="number"
                min={0}
                value={jumlahKurang}
                onChange={(e) => setJumlahKurang(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 tabular-nums"
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-semibold text-slate-700">Keterangan / Kebutuhan Pengadaan</span>
            <textarea
              rows={2}
              value={kebutuhanTindakan}
              onChange={(e) => setKebutuhanTindakan(e.target.value)}
              placeholder="Detail distribusi atau rencana penggantian APD..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-5 py-2 font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data APD'}
            </button>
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
            placeholder="Cari item APD, lokasi distribusi, PIC..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
          />
        </div>
        <select
          value={filterItem}
          onChange={(e) => setFilterItem(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        >
          <option value="ALL">Semua Item APD / Infrastruktur</option>
          {masterData.referensi.itemApdInfrastruktur.map((i) => (
            <option key={i} value={i}>
              {i}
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
                <th className="text-left px-3 py-3 font-semibold">Penerima</th>
                <th className="text-left px-3 py-3 font-semibold">Jenis APD</th>
                <th className="text-left px-3 py-3 font-semibold">Merek / Ukuran</th>
                <th className="text-left px-3 py-3 font-semibold">Spesifikasi</th>
                <th className="text-left px-3 py-3 font-semibold">Area &amp; Bagian</th>
                <th className="text-right px-3 py-3 font-semibold">Baik</th>
                <th className="text-right px-3 py-3 font-semibold">Rusak</th>
                <th className="text-right px-3 py-3 font-semibold">Kurang</th>
                <th className="text-left px-3 py-3 font-semibold">Keterangan</th>
                <th className="text-left px-3 py-3 font-semibold">Status</th>
                <th className="text-right px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-[#0B3A53]">{r.nomorLaporan}</p>
                    <p className="font-mono text-slate-500 tabular-nums mt-0.5">{r.tanggal}</p>
                  </td>
                  <td className="px-3 py-3 font-semibold text-slate-900">
                    <p className="text-slate-900">{r.namaPenerima || '-'}</p>
                    <p className="text-[11px] font-normal text-slate-500">NIP: {r.nip || '-'}</p>
                  </td>
                  <td className="px-3 py-3 font-semibold text-slate-900">
                    {r.itemApd}
                    <p className="text-[11px] font-normal text-slate-500">PIC: {r.pemeriksa}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-700">
                    <p>{r.merek || '-'}</p>
                    <p className="text-[11px] text-slate-500">Ukuran: {r.ukuran || '-'}</p>
                  </td>
                  <td className="px-3 py-3 max-w-xs text-slate-600">{r.spesifikasi || '-'}</td>
                  <td className="px-3 py-3">
                    <p className="text-slate-900">{r.namaArea}</p>
                    <p className="text-[11px] text-slate-500">{r.namaBagian}</p>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700 font-bold">
                    {r.jumlahBaik}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-red-700 font-bold">
                    {r.jumlahRusak}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-700 font-bold">
                    {r.jumlahKurang}
                  </td>
                  <td className="px-3 py-3 max-w-xs text-slate-600">{r.kebutuhanTindakan || '-'}</td>
                  <td className="px-3 py-3">
                    <StatusLabel status={r.statusTL} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setEditItem({ ...r })}
                        className="text-[#0B3A53] font-medium hover:underline cursor-pointer"
                      >
                        Ubah
                      </button>
                    )}
                    {isAdmin && r.source === 'cloud' && (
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
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-4 py-8 text-center text-slate-400">
                    Belum ada catatan pengadaan / monitoring APD.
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
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Perbarui Stok/Kondisi — {editItem.itemApd}
              </h3>
              <button type="button" onClick={() => setEditItem(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Nama Penerima</span>
                <input
                  type="text"
                  value={editItem.namaPenerima || ''}
                  onChange={(e) => setEditItem({ ...editItem, namaPenerima: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">NIP</span>
                <input
                  type="text"
                  value={editItem.nip || ''}
                  onChange={(e) => setEditItem({ ...editItem, nip: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Merek</span>
                <input
                  type="text"
                  value={editItem.merek || ''}
                  onChange={(e) => setEditItem({ ...editItem, merek: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Ukuran</span>
                <input
                  type="text"
                  value={editItem.ukuran || ''}
                  onChange={(e) => setEditItem({ ...editItem, ukuran: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Spesifikasi</span>
              <input
                type="text"
                value={editItem.spesifikasi || ''}
                onChange={(e) => setEditItem({ ...editItem, spesifikasi: e.target.value })}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-emerald-700">Baik</span>
                <input
                  type="number"
                  min={0}
                  value={editItem.jumlahBaik}
                  onChange={(e) => setEditItem({ ...editItem, jumlahBaik: Number(e.target.value) })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-red-700">Rusak</span>
                <input
                  type="number"
                  min={0}
                  value={editItem.jumlahRusak}
                  onChange={(e) => setEditItem({ ...editItem, jumlahRusak: Number(e.target.value) })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-amber-700">Kurang</span>
                <input
                  type="number"
                  min={0}
                  value={editItem.jumlahKurang}
                  onChange={(e) => setEditItem({ ...editItem, jumlahKurang: Number(e.target.value) })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Status TL</span>
              <select
                value={editItem.statusTL}
                onChange={(e) => setEditItem({ ...editItem, statusTL: e.target.value as StatusTL })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.referensi.statusTL.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kebutuhan / Tindak Lanjut</span>
              <textarea
                rows={2}
                value={editItem.kebutuhanTindakan}
                onChange={(e) => setEditItem({ ...editItem, kebutuhanTindakan: e.target.value })}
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
                      statusTL: editItem.statusTL,
                      jumlahBaik: editItem.jumlahBaik,
                      jumlahRusak: editItem.jumlahRusak,
                      jumlahKurang: editItem.jumlahKurang,
                      kebutuhanTindakan: editItem.kebutuhanTindakan,
                      namaPenerima: editItem.namaPenerima,
                      nip: editItem.nip,
                      merek: editItem.merek,
                      ukuran: editItem.ukuran,
                      spesifikasi: editItem.spesifikasi,
                    });
                    setEditItem(null);
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
