import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  FileSpreadsheet,
  FileText,
  History,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAPA_STAGES,
  type CapaStage,
  type CorrectiveAction,
  type MasterDataBundle,
} from '../types/k3';
import { exportSingleModuleExcel, exportSingleModulePdf } from '../utils/exportUtils';
import { compressImageToDataUrl } from '../utils/imageUtils';
import { RiskLabel } from './StatusText';

interface CapaModuleProps {
  records: CorrectiveAction[];
  masterData: MasterDataBundle;
  canEdit: boolean;
  canVerify: boolean;
  isAdmin: boolean;
  actorName: string;
  onCreate: (
    data: Omit<CorrectiveAction, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdate: (
    id: string,
    updates: {
      tahap: CapaStage;
      picNama: string;
      targetSelesai: string;
      rencanaPerbaikan?: string;
      catatanVerifikasi?: string;
      verifikator?: string;
      fotoSebelumDataUrl?: string;
      fotoSesudahDataUrl?: string;
      riwayat: CorrectiveAction['riwayat'];
    }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function CapaModule({
  records,
  masterData,
  canEdit,
  canVerify,
  isAdmin,
  actorName,
  onCreate,
  onUpdate,
  onDelete,
}: CapaModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState<string>('ALL');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [activeItem, setActiveItem] = useState<CorrectiveAction | null>(null);
  const [stageNote, setStageNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form states
  const [sumberModul, setSumberModul] = useState<CorrectiveAction['sumberModul']>('Inspeksi');
  const [referensiNomor, setReferensiNomor] = useState('');
  const [tanggalIdentifikasi, setTanggalIdentifikasi] = useState(() => new Date().toISOString().slice(0, 10));
  const [kodeBagian, setKodeBagian] = useState(masterData.bagian[0]?.kodeBagian || 'BG-07');
  const [kodeArea, setKodeArea] = useState(masterData.area[0]?.kodeArea || 'AR-02');
  const [deskripsiTemuan, setDeskripsiTemuan] = useState('');
  const [tingkatRisiko, setTingkatRisiko] = useState(masterData.referensi.tingkatRisiko[1] || 'Medium (Sedang)');
  const [picNama, setPicNama] = useState(masterData.pekerja[0]?.namaPekerja || 'Ahmad Rizki, S.K3');
  const [targetSelesai, setTargetSelesai] = useState(() =>
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [rencanaPerbaikan, setRencanaPerbaikan] = useState('');
  const [fotoSebelumDataUrl, setFotoSebelumDataUrl] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const total = records.length;
    const closed = records.filter((r) => r.tahap === 'Penutupan').length;
    const overdue = records.filter((r) => r.tahap !== 'Penutupan' && r.targetSelesai < todayIso).length;
    const nearDue = records.filter((r) => {
      if (r.tahap === 'Penutupan') return false;
      const diff = (new Date(r.targetSelesai).getTime() - new Date(todayIso).getTime()) / 86400000;
      return diff >= 0 && diff <= 5;
    }).length;
    return { total, closed, open: total - closed, overdue, nearDue };
  }, [records, todayIso]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return records
      .filter((r) => {
        if (filterStage !== 'ALL' && r.tahap !== filterStage) return false;
        if (onlyOverdue && !(r.tahap !== 'Penutupan' && r.targetSelesai < todayIso)) return false;
        if (q) {
          return (
            r.nomorCapa.toLowerCase().includes(q) ||
            r.deskripsiTemuan.toLowerCase().includes(q) ||
            r.namaBagian.toLowerCase().includes(q) ||
            r.namaArea.toLowerCase().includes(q) ||
            r.picNama.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggalIdentifikasi.localeCompare(a.tanggalIdentifikasi));
  }, [records, filterStage, onlyOverdue, search, todayIso]);

  const handlePhotoChange = async (
    e: ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setter(dataUrl);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto bukti.');
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (deskripsiTemuan.trim().length < 5) {
      setErrorMsg('Deskripsi temuan minimal 5 karakter.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const bag = masterData.bagian.find((b) => b.kodeBagian === kodeBagian);
      const area = masterData.area.find((a) => a.kodeArea === kodeArea);
      const seq = String(records.length + 1).padStart(3, '0');
      await onCreate({
        nomorCapa: `CAPA-DEM-${tanggalIdentifikasi.slice(0, 7).replace('-', '')}-${seq}`,
        sumberModul,
        referensiNomor: referensiNomor.trim() || undefined,
        tanggalIdentifikasi,
        kodeBagian,
        namaBagian: bag?.namaBagian || kodeBagian,
        kodeArea,
        namaArea: area?.namaArea || kodeArea,
        deskripsiTemuan: deskripsiTemuan.trim(),
        tingkatRisiko,
        tahap: 'Identifikasi',
        picNama: picNama.trim(),
        targetSelesai,
        rencanaPerbaikan: rencanaPerbaikan.trim() || undefined,
        fotoSebelumDataUrl: fotoSebelumDataUrl || undefined,
        riwayat: [
          {
            tanggal: tanggalIdentifikasi,
            tahap: 'Identifikasi',
            aktor: actorName,
            catatan: `Tiket tindakan korektif dibuka dari modul ${sumberModul}.`,
          },
        ],
      });
      setShowForm(false);
      setDeskripsiTemuan('');
      setRencanaPerbaikan('');
      setReferensiNomor('');
      setFotoSebelumDataUrl('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan CAPA.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveModalUpdate = async () => {
    if (!activeItem) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const today = new Date().toISOString().slice(0, 10);
      const newHistory = [
        ...(activeItem.riwayat || []),
        {
          tanggal: today,
          tahap: activeItem.tahap,
          aktor: actorName,
          catatan: stageNote.trim() || `Pembaruan tahap menjadi ${activeItem.tahap} (PIC: ${activeItem.picNama}).`,
        },
      ];
      await onUpdate(activeItem.id, {
        tahap: activeItem.tahap,
        picNama: activeItem.picNama,
        targetSelesai: activeItem.targetSelesai,
        rencanaPerbaikan: activeItem.rencanaPerbaikan,
        catatanVerifikasi: activeItem.catatanVerifikasi,
        verifikator: activeItem.tahap === 'Penutupan' ? activeItem.verifikator || actorName : activeItem.verifikator,
        fotoSebelumDataUrl: activeItem.fotoSebelumDataUrl,
        fotoSesudahDataUrl: activeItem.fotoSesudahDataUrl,
        riwayat: newHistory,
      });
      setActiveItem(null);
      setStageNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui CAPA.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = (mode: 'xlsx' | 'pdf') => {
    const headers = [
      'No CAPA',
      'Sumber',
      'Tanggal',
      'Bagian',
      'Area',
      'Deskripsi Temuan',
      'Risiko',
      'Tahap',
      'PIC',
      'Target Selesai',
      'Verifikator',
    ];
    const rows = filtered.map((r) => [
      r.nomorCapa,
      r.sumberModul,
      r.tanggalIdentifikasi,
      r.namaBagian,
      r.namaArea,
      r.deskripsiTemuan,
      r.tingkatRisiko,
      r.tahap,
      r.picNama,
      r.targetSelesai,
      r.verifikator || '-',
    ]);
    if (mode === 'xlsx') {
      exportSingleModuleExcel('Monitoring_Tindak_Lanjut_CAPA.xlsx', 'CAPA Tracking', headers, rows);
    } else {
      exportSingleModulePdf(
        'Monitoring_Tindak_Lanjut_CAPA.pdf',
        'Laporan Monitoring Corrective Action (CAPA) K3',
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
          <h2 className="text-lg font-bold text-[#0B3A53]">Corrective Action Tracking (CAPA 7 Tahap)</h2>
          <p className="text-xs text-slate-500">
            Alur: Identifikasi → Penilaian → Penugasan PIC → Tindakan Perbaikan → Upload Bukti → Verifikasi Tim K3 → Penutupan.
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
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Tutup Form' : 'Buka Tiket CAPA'}
            </button>
          )}
        </div>
      </div>

      {/* Automatic Reminder & KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500">Total Tiket CAPA</span>
          <p className="mt-1 text-2xl font-bold text-[#0B3A53] tabular-nums">{stats.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500">Proses / Terbuka</span>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{stats.open}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 text-red-600" /> Overdue (Lewat Target)
          </span>
          <p className="mt-1 text-2xl font-bold text-red-700 tabular-nums">{stats.overdue}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-slate-500 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Ditutup (Verified)
          </span>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">{stats.closed}</p>
        </div>
      </div>

      {(stats.overdue > 0 || stats.nearDue > 0) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Pengingat Otomatis CAPA:</strong> Terdapat <strong>{stats.overdue}</strong> temuan melewati batas target (Overdue) dan{' '}
              <strong>{stats.nearDue}</strong> temuan mendekati tenggat (&le; 5 hari).
            </span>
          </div>
          {stats.overdue > 0 && (
            <button
              type="button"
              onClick={() => setOnlyOverdue((v) => !v)}
              className="rounded-lg bg-white border border-amber-400 px-3 py-1 font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              {onlyOverdue ? 'Tampilkan Semua' : 'Filter Hanya Overdue'}
            </button>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{errorMsg}</div>
      )}

      {showForm && (
        <form onSubmit={handleCreateSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53] border-b border-slate-100 pb-2">
            Registrasi Tiket Corrective Action (CAPA) Baru
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Sumber Temuan</span>
              <select
                value={sumberModul}
                onChange={(e) => setSumberModul(e.target.value as CorrectiveAction['sumberModul'])}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="Inspeksi">Inspeksi</option>
                <option value="Pelaporan">Pelaporan</option>
                <option value="IBPR">IBPR</option>
                <option value="Audit">Audit</option>
                <option value="Darurat">Darurat</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Nomor Referensi (Opsional)</span>
              <input
                type="text"
                value={referensiNomor}
                onChange={(e) => setReferensiNomor(e.target.value)}
                placeholder="INSP-... / AUD-..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Identifikasi</span>
              <input
                type="date"
                required
                value={tanggalIdentifikasi}
                onChange={(e) => setTanggalIdentifikasi(e.target.value)}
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
              <span className="font-semibold text-slate-700">Tingkat Risiko</span>
              <select
                value={tingkatRisiko}
                onChange={(e) => setTingkatRisiko(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {masterData.referensi.tingkatRisiko.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">PIC Perbaikan</span>
              <input
                type="text"
                required
                value={picNama}
                onChange={(e) => setPicNama(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Target Penyelesaian</span>
              <input
                type="date"
                required
                value={targetSelesai}
                onChange={(e) => setTargetSelesai(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <div className="space-y-1">
              <span className="font-semibold text-slate-700 block">Foto Sebelum Perbaikan</span>
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 cursor-pointer text-slate-700">
                <Camera className="w-4 h-4 text-[#0B3A53]" />
                <span>{fotoSebelumDataUrl ? 'Ganti Foto Sebelum' : 'Unggah Bukti Awal'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handlePhotoChange(e, setFotoSebelumDataUrl)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Deskripsi Temuan / Ketidaksesuaian</span>
              <textarea
                rows={2}
                required
                value={deskripsiTemuan}
                onChange={(e) => setDeskripsiTemuan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Rencana Tindakan Korektif</span>
              <textarea
                rows={2}
                value={rencanaPerbaikan}
                onChange={(e) => setRencanaPerbaikan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-5 py-2 font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Tiket CAPA'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor CAPA, temuan, PIC, area..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setFilterStage('ALL')}
            className={`px-2.5 py-1.5 rounded-lg border cursor-pointer ${
              filterStage === 'ALL'
                ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Semua ({records.length})
          </button>
          {CAPA_STAGES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStage(st)}
              className={`px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                filterStage === st
                  ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {st} ({records.filter((r) => r.tahap === st).length})
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto max-h-[62vh]">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Nomor &amp; Sumber</th>
                <th className="text-left px-3 py-3 font-semibold">Unit &amp; Temuan</th>
                <th className="text-left px-3 py-3 font-semibold">Risiko &amp; Tahap (7 Langkah)</th>
                <th className="text-left px-3 py-3 font-semibold">PIC &amp; Target</th>
                <th className="text-center px-3 py-3 font-semibold">Bukti Foto</th>
                <th className="text-right px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => {
                const isOverdue = r.tahap !== 'Penutupan' && r.targetSelesai < todayIso;
                const stageIdx = CAPA_STAGES.indexOf(r.tahap);
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 align-top">
                      <p className="font-mono font-bold text-[#0B3A53]">{r.nomorCapa}</p>
                      <p className="text-slate-500 mt-0.5">
                        {r.sumberModul} • <span className="font-mono tabular-nums">{r.tanggalIdentifikasi}</span>
                      </p>
                      {r.referensiNomor && (
                        <p className="text-[11px] font-mono text-slate-400">Ref: {r.referensiNomor}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top max-w-sm">
                      <p className="font-semibold text-slate-900">{r.namaBagian}</p>
                      <p className="text-[11px] text-slate-500">{r.namaArea}</p>
                      <p className="text-slate-700 mt-1">{r.deskripsiTemuan}</p>
                      {r.rencanaPerbaikan && (
                        <p className="text-[11px] text-emerald-700 mt-0.5">Rencana: {r.rencanaPerbaikan}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <RiskLabel risk={r.tingkatRisiko} />
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {r.tahap === 'Penutupan' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <ShieldCheck className="w-3.5 h-3.5" /> {r.tahap}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0B3A53]">
                            <Clock className="w-3.5 h-3.5" /> {r.tahap}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-0.5 mt-1.5">
                        {CAPA_STAGES.map((st, idx) => (
                          <span
                            key={st}
                            title={st}
                            className={`h-1.5 w-4 rounded-full ${
                              idx <= stageIdx
                                ? r.tahap === 'Penutupan'
                                  ? 'bg-emerald-600'
                                  : 'bg-[#0B3A53]'
                                : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-medium text-slate-900">{r.picNama}</p>
                      <p
                        className={`font-mono tabular-nums mt-0.5 ${
                          isOverdue ? 'text-red-700 font-bold' : 'text-slate-500'
                        }`}
                      >
                        Target: {r.targetSelesai} {isOverdue ? '(OVERDUE)' : ''}
                      </p>
                      {r.verifikator && (
                        <p className="text-[11px] text-emerald-700 mt-0.5">Verifikator: {r.verifikator}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top text-center">
                      <span className="text-[11px] text-slate-600">
                        {r.fotoSebelumDataUrl ? 'Sblm ✓' : 'Sblm —'} / {r.fotoSesudahDataUrl ? 'Ssdh ✓' : 'Ssdh —'}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveItem({ ...r });
                          setStageNote('');
                        }}
                        className="text-[#0B3A53] font-semibold hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 inline mr-1" />
                        {canEdit ? 'Edit / Verifikasi' : 'Detail'}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onDelete(r.id)}
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                          title="Hapus CAPA"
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
                    Tidak ada tiket CAPA untuk filter yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stage Progression, Before/After Photo & Verification Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B3A53]">
                  Tindak Lanjut &amp; Verifikasi CAPA — {activeItem.nomorCapa}
                </h3>
                <p className="text-slate-500">
                  {activeItem.namaBagian} • {activeItem.namaArea}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-lg p-3 space-y-1">
              <p className="font-semibold text-slate-700">Deskripsi Temuan:</p>
              <p className="text-slate-900">{activeItem.deskripsiTemuan}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Tahap Saat Ini</span>
                <select
                  disabled={!canEdit || (!canVerify && activeItem.tahap === 'Penutupan')}
                  value={activeItem.tahap}
                  onChange={(e) => setActiveItem({ ...activeItem, tahap: e.target.value as CapaStage })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  {CAPA_STAGES.map((st) => {
                    const disabledOpt =
                      (!canVerify && (st === 'Penutupan' || (activeItem.source === 'cloud' && st === 'Identifikasi')));
                    return (
                      <option key={st} value={st} disabled={disabledOpt}>
                        {st}
                        {st === 'Penutupan' && !canVerify ? ' (Khusus Verifikator K3)' : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">PIC Pelaksana</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={activeItem.picNama}
                  onChange={(e) => setActiveItem({ ...activeItem, picNama: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Target Selesai</span>
                <input
                  type="date"
                  disabled={!canEdit}
                  value={activeItem.targetSelesai}
                  onChange={(e) => setActiveItem({ ...activeItem, targetSelesai: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </label>
            </div>

            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Rencana &amp; Realisasi Tindakan Perbaikan</span>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={activeItem.rencanaPerbaikan || ''}
                onChange={(e) => setActiveItem({ ...activeItem, rencanaPerbaikan: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            {/* Before & After Photos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-lg p-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Bukti Foto Sebelum</span>
                  {canEdit && (
                    <label className="text-[#0B3A53] font-medium hover:underline cursor-pointer">
                      Unggah
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          handlePhotoChange(e, (url) => setActiveItem({ ...activeItem, fotoSebelumDataUrl: url }))
                        }
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
                {activeItem.fotoSebelumDataUrl ? (
                  <img
                    src={activeItem.fotoSebelumDataUrl}
                    alt="Foto sebelum perbaikan"
                    className="w-full h-36 object-cover rounded border border-slate-200 bg-white"
                  />
                ) : (
                  <div className="h-24 rounded border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                    Belum ada foto sebelum
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-800">Bukti Foto Sesudah Perbaikan</span>
                  {canEdit && (
                    <label className="text-emerald-700 font-medium hover:underline cursor-pointer">
                      Unggah
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          handlePhotoChange(e, (url) => setActiveItem({ ...activeItem, fotoSesudahDataUrl: url }))
                        }
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
                {activeItem.fotoSesudahDataUrl ? (
                  <img
                    src={activeItem.fotoSesudahDataUrl}
                    alt="Foto sesudah perbaikan"
                    className="w-full h-36 object-cover rounded border border-emerald-200 bg-white"
                  />
                ) : (
                  <div className="h-24 rounded border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                    Belum ada foto sesudah
                  </div>
                )}
              </div>
            </div>

            {canVerify && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                <label className="space-y-1 block">
                  <span className="font-semibold text-emerald-800">Verifikator Tim K3</span>
                  <input
                    type="text"
                    value={activeItem.verifikator || actorName}
                    onChange={(e) => setActiveItem({ ...activeItem, verifikator: e.target.value })}
                    className="w-full rounded-lg border border-emerald-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-emerald-800">Catatan Verifikasi &amp; Penutupan</span>
                  <input
                    type="text"
                    value={activeItem.catatanVerifikasi || ''}
                    onChange={(e) => setActiveItem({ ...activeItem, catatanVerifikasi: e.target.value })}
                    placeholder="Hasil verifikasi efektivitas perbaikan..."
                    className="w-full rounded-lg border border-emerald-300 px-3 py-2"
                  />
                </label>
              </div>
            )}

            {canEdit && (
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Catatan Riwayat Perubahan Tahap Ini</span>
                <input
                  type="text"
                  value={stageNote}
                  onChange={(e) => setStageNote(e.target.value)}
                  placeholder="Keterangan progres untuk dicatat ke riwayat perubahan..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            )}

            {/* History Log */}
            <div className="border-t border-slate-200 pt-3 space-y-2">
              <h4 className="font-bold text-slate-700 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" /> Riwayat Perubahan ({activeItem.riwayat?.length || 0})
              </h4>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {(activeItem.riwayat || []).map((h, i) => (
                  <div key={i} className="rounded bg-slate-50 px-3 py-2 flex items-start justify-between gap-3">
                    <div>
                      <span className="font-semibold text-[#0B3A53]">{h.tahap}</span>{' '}
                      <span className="text-slate-500">oleh {h.aktor}</span>
                      <p className="text-slate-700 mt-0.5">{h.catatan}</p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">{h.tanggal}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-medium cursor-pointer"
              >
                Tutup
              </button>
              {canEdit && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSaveModalUpdate}
                  className="rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-4 py-2 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan CAPA'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
