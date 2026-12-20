import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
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
import { RiskLabel, StatusLabel } from './StatusText';
import type {
  CorrectiveAction,
  IncidentReport,
  MasterDataBundle,
  StatusTL,
} from '../types/k3';

interface IncidentModuleProps {
  incidents: IncidentReport[];
  masterData: MasterDataBundle;
  selectedMonth: number;
  isAdmin: boolean;
  canEdit: boolean;
  onCreateIncident: (
    data: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdateIncident: (
    id: string,
    updates: {
      statusTL: StatusTL;
      tindakanPerbaikan: string;
      penanggungJawab: string;
      targetSelesai: string;
      tingkatRisiko: string;
      fotoDataUrl?: string;
    }
  ) => Promise<void>;
  onDeleteIncident: (id: string) => Promise<void>;
  onEscalateToCapa: (draft: Omit<CorrectiveAction, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>) => Promise<void>;
}

export function IncidentModule({
  incidents,
  masterData,
  selectedMonth,
  isAdmin,
  canEdit,
  onCreateIncident,
  onUpdateIncident,
  onDeleteIncident,
  onEscalateToCapa,
}: IncidentModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [editItem, setEditItem] = useState<IncidentReport | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form states
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [jenisKejadian, setJenisKejadian] = useState(masterData.referensi.jenisKejadian[0] || 'Unsafe Condition');
  const [kategoriKecelakaan, setKategoriKecelakaan] = useState('Kecelakaan Ringan');
  const [hariKerjaHilang, setHariKerjaHilang] = useState(0);
  const [kodeBagian, setKodeBagian] = useState(masterData.bagian[0]?.kodeBagian || 'BG-07');
  const [kodeArea, setKodeArea] = useState(masterData.area[0]?.kodeArea || 'AR-02');
  const [penyebabLangsung, setPenyebabLangsung] = useState(masterData.referensi.penyebabLangsung[0] || 'Kondisi Tidak Aman (Unsafe Condition)');
  const [tingkatRisiko, setTingkatRisiko] = useState(masterData.referensi.tingkatRisiko[1] || 'Medium (Sedang)');
  const [sumberData, setSumberData] = useState('Mandiri');
  const [pelapor, setPelapor] = useState(masterData.pekerja[0]?.namaPekerja || 'Tim K3');
  const [deskripsi, setDeskripsi] = useState('');
  const [tindakanPerbaikan, setTindakanPerbaikan] = useState('');
  const [penanggungJawab, setPenanggungJawab] = useState(masterData.pekerja[0]?.namaPekerja || 'Tim K3');
  const [targetSelesai, setTargetSelesai] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [fotoDataUrl, setFotoDataUrl] = useState('');
  const [autoCapa, setAutoCapa] = useState(true);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setFotoDataUrl(compressed);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (deskripsi.trim().length < 5) {
      setErrorMsg('Kronologi / uraian kejadian minimal 5 karakter.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const bagMeta = masterData.bagian.find((b) => b.kodeBagian === kodeBagian);
      const areaMeta = masterData.area.find((a) => a.kodeArea === kodeArea);
      const noLaporan = `DEM/K3/KEJ/${tanggal.slice(0, 7).replace('-', '/')}/${String(incidents.length + 1).padStart(3, '0')}`;
      const isAccident = jenisKejadian === 'Kecelakaan Kerja';

      await onCreateIncident({
        nomorLaporan: noLaporan,
        tanggal,
        periodeBulan: resolvePeriodeBulan(tanggal),
        jenisKejadian,
        kategoriKecelakaan: isAccident ? kategoriKecelakaan : '-',
        hariKerjaHilang: isAccident ? Math.max(0, Number(hariKerjaHilang) || 0) : 0,
        kodeBagian,
        namaBagian: bagMeta?.namaBagian || kodeBagian,
        kodeArea,
        namaArea: areaMeta?.namaArea || kodeArea,
        penyebabLangsung,
        tingkatRisiko,
        sumberData,
        pelapor,
        deskripsi,
        tindakanPerbaikan: tindakanPerbaikan || '-',
        penanggungJawab,
        targetSelesai,
        fotoDataUrl: fotoDataUrl || undefined,
        statusTL: 'Open',
      });

      if (autoCapa) {
        await onEscalateToCapa({
          nomorCapa: `CAPA-${tanggal.replace(/-/g, '')}-${String(incidents.length + 1).padStart(2, '0')}`,
          sumberModul: 'Pelaporan',
          referensiNomor: noLaporan,
          tanggalIdentifikasi: tanggal,
          kodeBagian,
          namaBagian: bagMeta?.namaBagian || kodeBagian,
          kodeArea,
          namaArea: areaMeta?.namaArea || kodeArea,
          deskripsiTemuan: `[${jenisKejadian}] ${deskripsi}`.slice(0, 950),
          tingkatRisiko,
          tahap: 'Identifikasi',
          picNama: penanggungJawab,
          targetSelesai,
          rencanaPerbaikan: tindakanPerbaikan || 'Investigasi & tindakan pengendalian kejadian K3.',
          fotoSebelumDataUrl: fotoDataUrl || undefined,
          riwayat: [{ tanggal, tahap: 'Identifikasi', aktor: pelapor, catatan: `Laporan otomatis dari ${noLaporan}.` }],
        });
      }

      setShowForm(false);
      setDeskripsi('');
      setTindakanPerbaikan('');
      setHariKerjaHilang(0);
      setFotoDataUrl('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan laporan kejadian.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return incidents
      .filter((r) => {
        if (selectedMonth > 0 && r.periodeBulan !== selectedMonth) return false;
        if (filterType !== 'ALL' && r.jenisKejadian !== filterType) return false;
        if (q) {
          return (
            r.nomorLaporan.toLowerCase().includes(q) ||
            r.deskripsi.toLowerCase().includes(q) ||
            r.namaArea.toLowerCase().includes(q) ||
            (r.pelapor || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [incidents, selectedMonth, filterType, search]);

  const handleExport = (mode: 'csv' | 'xlsx' | 'pdf') => {
    const headers = [
      'Tanggal', 'No Laporan', 'Jenis Kejadian', 'Kategori', 'Hari Hilang',
      'Unit/Bagian', 'Lokasi/Area', 'Pelapor', 'Kronologi', 'Risiko', 'Tindak Lanjut', 'PIC', 'Status',
    ];
    const rows = filtered.map((r) => [
      r.tanggal, r.nomorLaporan, r.jenisKejadian, r.kategoriKecelakaan || '-', r.hariKerjaHilang || 0,
      r.namaBagian, r.namaArea, r.pelapor || '-', r.deskripsi, r.tingkatRisiko, r.tindakanPerbaikan, r.penanggungJawab, r.statusTL,
    ]);
    if (mode === 'csv') exportToCsv('Laporan_Kejadian_K3.csv', headers, rows);
    else if (mode === 'xlsx') exportSingleModuleExcel('Laporan_Kejadian_K3.xlsx', 'Pelaporan K3', headers, rows);
    else exportSingleModulePdf('Laporan_Kejadian_K3.pdf', 'Rekap Pelaporan Kejadian & Insiden K3', APP_CONFIG.appName, headers, rows);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">Modul Pelaporan K3</h2>
          <p className="text-xs text-slate-500">
            Kecelakaan kerja (LTI/LTA), insiden, near miss, unsafe condition, unsafe action & kerusakan fasilitas keselamatan.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Tutup Formulir' : 'Laporkan Kejadian Baru'}
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{errorMsg}</div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-[#0B3A53]">Formulir Pelaporan Kejadian K3</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Kejadian</span>
              <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kategori Pelaporan</span>
              <select value={jenisKejadian} onChange={(e) => setJenisKejadian(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.referensi.jenisKejadian.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Nama Pelapor</span>
              <input type="text" required value={pelapor} onChange={(e) => setPelapor(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>

            {jenisKejadian === 'Kecelakaan Kerja' && (
              <>
                <label className="space-y-1 block">
                  <span className="font-semibold text-red-700">Kategori Kecelakaan</span>
                  <select value={kategoriKecelakaan} onChange={(e) => setKategoriKecelakaan(e.target.value)} className="w-full rounded-lg border border-red-300 px-3 py-2">
                    <option value="Kecelakaan Ringan">Kecelakaan Ringan</option>
                    <option value="Kecelakaan Serius">Kecelakaan Serius</option>
                    <option value="Kecelakaan Fatal">Kecelakaan Fatal</option>
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-red-700">Hari Kerja Hilang (LTA)</span>
                  <input type="number" min={0} value={hariKerjaHilang} onChange={(e) => setHariKerjaHilang(Number(e.target.value))} className="w-full rounded-lg border border-red-300 px-3 py-2" />
                </label>
              </>
            )}

            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Unit Kerja / Bagian</span>
              <select value={kodeBagian} onChange={(e) => setKodeBagian(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.bagian.map((b) => (
                  <option key={b.kodeBagian} value={b.kodeBagian}>{b.kodeBagian} — {b.namaBagian}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Lokasi Kejadian</span>
              <select value={kodeArea} onChange={(e) => setKodeArea(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.area.map((a) => (
                  <option key={a.kodeArea} value={a.kodeArea}>{a.namaArea}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Penyebab Langsung</span>
              <select value={penyebabLangsung} onChange={(e) => setPenyebabLangsung(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.referensi.penyebabLangsung.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tingkat Risiko</span>
              <select value={tingkatRisiko} onChange={(e) => setTingkatRisiko(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.referensi.tingkatRisiko.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">PIC Penanggung Jawab</span>
              <input type="text" required value={penanggungJawab} onChange={(e) => setPenanggungJawab(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Target Penyelesaian</span>
              <input type="date" required value={targetSelesai} onChange={(e) => setTargetSelesai(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Sumber Data</span>
              <select value={sumberData} onChange={(e) => setSumberData(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.referensi.sumberData.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kronologi & Deskripsi Kejadian</span>
              <textarea rows={3} required value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} placeholder="Uraikan kronologi kejadian secara lengkap..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Rencana / Tindakan Perbaikan Awal</span>
              <textarea rows={3} value={tindakanPerbaikan} onChange={(e) => setTindakanPerbaikan(e.target.value)} placeholder="Langkah pengamanan segera & tindakan perbaikan..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-2 cursor-pointer text-slate-700">
                <Camera className="w-4 h-4 text-[#0B3A53]" />
                <span>{fotoDataUrl ? 'Ganti Foto Kejadian' : 'Unggah Foto Bukti'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} className="hidden" />
              </label>
              {fotoDataUrl && (
                <div className="relative">
                  <img src={fotoDataUrl} alt="Foto kejadian" className="h-14 rounded border border-slate-200 object-cover" />
                  <button type="button" onClick={() => setFotoDataUrl('')} className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1 text-white" title="Hapus foto">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}
              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                <input type="checkbox" checked={autoCapa} onChange={(e) => setAutoCapa(e.target.checked)} />
                <span>Buat tiket Corrective Action (CAPA) otomatis</span>
              </label>
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 cursor-pointer">Batal</button>
              <button type="submit" disabled={submitting} className="rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-5 py-2 font-semibold cursor-pointer disabled:opacity-50">
                {submitting ? 'Menyimpan...' : 'Kirim Laporan Kejadian'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search & Export Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor, kronologi, lokasi, pelapor..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
            <option value="ALL">Semua Jenis Kejadian</option>
            {masterData.referensi.jenisKejadian.map((j) => (
              <option key={j} value={j}>{j}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => handleExport('xlsx')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel
          </button>
          <button type="button" onClick={() => handleExport('pdf')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <FileText className="w-3.5 h-3.5 text-red-700" /> PDF
          </button>
          <button type="button" onClick={() => handleExport('csv')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            CSV
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto max-h-[62vh]">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Tanggal & Nomor</th>
                <th className="text-left px-3 py-3 font-semibold">Jenis & Lokasi</th>
                <th className="text-left px-3 py-3 font-semibold">Kronologi & Tindak Lanjut</th>
                <th className="text-left px-3 py-3 font-semibold">Pelapor & PIC</th>
                <th className="text-left px-3 py-3 font-semibold">Risiko & Status</th>
                <th className="text-right px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 align-top">
                    <p className="font-mono text-slate-500 tabular-nums">{r.tanggal}</p>
                    <p className="font-semibold text-[#0B3A53]">{r.nomorLaporan}</p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <p className={`font-semibold ${r.jenisKejadian === 'Kecelakaan Kerja' ? 'text-red-700' : 'text-slate-900'}`}>
                      {r.jenisKejadian}
                    </p>
                    {r.kategoriKecelakaan && r.kategoriKecelakaan !== '-' && (
                      <p className="text-[11px] text-red-700">{r.kategoriKecelakaan} ({r.hariKerjaHilang || 0} hari hilang)</p>
                    )}
                    <p className="text-[11px] text-slate-600 mt-0.5">{r.namaArea}</p>
                  </td>
                  <td className="px-3 py-3 align-top max-w-sm">
                    <p className="text-slate-800 line-clamp-2">{r.deskripsi}</p>
                    {r.tindakanPerbaikan && r.tindakanPerbaikan !== '-' && (
                      <p className="text-[11px] text-emerald-700 mt-1 line-clamp-1">TL: {r.tindakanPerbaikan}</p>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top text-slate-700">
                    <p>Pelapor: {r.pelapor || '-'}</p>
                    <p className="text-[11px] text-slate-500">PIC: {r.penanggungJawab}</p>
                  </td>
                  <td className="px-3 py-3 align-top space-y-1">
                    <StatusLabel status={r.statusTL} />
                    <div><RiskLabel risk={r.tingkatRisiko} /></div>
                  </td>
                  <td className="px-4 py-3 align-top text-right whitespace-nowrap space-x-2">
                    <button type="button" onClick={() => setEditItem(r)} className="text-[#0B3A53] font-medium hover:underline cursor-pointer">
                      <Edit3 className="w-3.5 h-3.5 inline mr-1" />Edit
                    </button>
                    {canEdit && r.statusTL !== 'Closed' && (
                      <button
                        type="button"
                        onClick={() =>
                          onEscalateToCapa({
                            nomorCapa: `CAPA-${r.id}`,
                            sumberModul: 'Pelaporan',
                            referensiNomor: r.nomorLaporan,
                            tanggalIdentifikasi: r.tanggal,
                            kodeBagian: r.kodeBagian,
                            namaBagian: r.namaBagian,
                            kodeArea: r.kodeArea,
                            namaArea: r.namaArea,
                            deskripsiTemuan: `[${r.jenisKejadian}] ${r.deskripsi}`.slice(0, 950),
                            tingkatRisiko: r.tingkatRisiko,
                            tahap: 'Penugasan PIC',
                            picNama: r.penanggungJawab,
                            targetSelesai: /^\d{4}-\d{2}-\d{2}$/.test(r.targetSelesai) ? r.targetSelesai : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                            rencanaPerbaikan: r.tindakanPerbaikan,
                            fotoSebelumDataUrl: r.fotoDataUrl,
                            riwayat: [{ tanggal: r.tanggal, tahap: 'Identifikasi', aktor: r.pelapor || 'Tim K3', catatan: `Dieskalasi dari ${r.nomorLaporan}.` }],
                          })
                        }
                        title="Kirim ke Corrective Action"
                        className="inline-flex items-center gap-0.5 text-amber-700 hover:underline cursor-pointer"
                      >
                        <Send className="w-3 h-3" /> CAPA
                      </button>
                    )}
                    {isAdmin && (
                      <button type="button" onClick={() => onDeleteIncident(r.id)} className="text-red-600 hover:text-red-800 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Belum ada laporan kejadian untuk filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail / Edit Tindak Lanjut */}
      {editItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B3A53]">{editItem.nomorLaporan} — {editItem.jenisKejadian}</h3>
                <p className="text-slate-500">{editItem.tanggal} • {editItem.namaArea}</p>
              </div>
              <button type="button" onClick={() => setEditItem(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {editItem.fotoDataUrl && (
              <div className="relative">
                <img src={editItem.fotoDataUrl} alt="Bukti foto kejadian" className="w-full max-h-52 object-contain rounded-lg border border-slate-200" />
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
                <span>{editItem.fotoDataUrl ? 'Ganti Foto Bukti' : 'Unggah Foto Bukti'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await compressImageToDataUrl(file);
                      setEditItem({ ...editItem, fotoDataUrl: dataUrl });
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
                    } finally {
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                />
              </label>
            )}

            <div className="bg-slate-50 rounded-lg p-3 space-y-1">
              <p className="font-semibold text-slate-700">Kronologi:</p>
              <p className="text-slate-800">{editItem.deskripsi}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Status Tindak Lanjut</span>
                <select disabled={!canEdit} value={editItem.statusTL} onChange={(e) => setEditItem({ ...editItem, statusTL: e.target.value as StatusTL })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  {masterData.referensi.statusTL.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Tingkat Risiko</span>
                <select disabled={!canEdit} value={editItem.tingkatRisiko} onChange={(e) => setEditItem({ ...editItem, tingkatRisiko: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  {masterData.referensi.tingkatRisiko.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">PIC Perbaikan</span>
                <input disabled={!canEdit} type="text" value={editItem.penanggungJawab} onChange={(e) => setEditItem({ ...editItem, penanggungJawab: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Target Selesai</span>
                <input disabled={!canEdit} type="text" value={editItem.targetSelesai} onChange={(e) => setEditItem({ ...editItem, targetSelesai: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            </div>

            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tindakan Perbaikan</span>
              <textarea disabled={!canEdit} rows={3} value={editItem.tindakanPerbaikan} onChange={(e) => setEditItem({ ...editItem, tindakanPerbaikan: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onClick={() => setEditItem(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-medium cursor-pointer">Tutup</button>
              {canEdit && (
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateIncident(editItem.id, {
                      statusTL: editItem.statusTL,
                      tindakanPerbaikan: editItem.tindakanPerbaikan,
                      penanggungJawab: editItem.penanggungJawab,
                      targetSelesai: editItem.targetSelesai,
                      tingkatRisiko: editItem.tingkatRisiko,
                      fotoDataUrl: editItem.fotoDataUrl,
                    });
                    setEditItem(null);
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
