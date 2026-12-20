import { APP_CONFIG } from '../config/appConfig';
import { Fragment, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, Eye, FileSpreadsheet, FileText, Plus, ShieldAlert, Trash2, Upload, X, Pencil } from 'lucide-react';
import { exportSingleModuleExcel, exportSingleModulePdf } from '../utils/exportUtils';
import { RiskLabel } from './StatusText';
import type { DigitalDocumentAttachment, HiradcAssessment, MasterDataBundle } from '../types/k3';
import { compressImageToDataUrl } from '../utils/imageUtils';

interface HiradcModuleProps {
  records: HiradcAssessment[];
  masterData: MasterDataBundle;
  canEdit: boolean;
  isAdmin: boolean;
  onCreate: (data: Omit<HiradcAssessment, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>) => Promise<void>;
  onUpdate: (
    id: string,
    updates: Partial<HiradcAssessment>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const HAZARD_CATEGORIES = [
  'Listrik & Tegangan Menengah',
  'Mesin Berputar & Pompa',
  'Bahan Kimia Berbahaya (Klorin/PAC)',
  'Kebisingan & Getaran',
  'Ruang Terbatas (Confined Space)',
  'Pekerjaan Ketinggian',
  'Penggalian & Longsoran',
  'Lalu Lintas & Pekerjaan Lapangan',
  'Ergonomi & Manual Handling',
];

const HIERARCHY_CONTROLS = [
  'Eliminasi',
  'Substitusi',
  'Rekayasa Teknik',
  'Pengendalian Administratif',
  'Alat Pelindung Diri (APD)',
];

export function scoreToRiskLevel(score: number): string {
  if (score >= 16) return 'Extreme (Kritis)';
  if (score >= 10) return 'High (Tinggi)';
  if (score >= 5) return 'Medium (Sedang)';
  return 'Low (Rendah)';
}

export function HiradcModule({
  records,
  masterData,
  canEdit,
  isAdmin,
  onCreate,
  onUpdate,
  onDelete,
}: HiradcModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<HiradcAssessment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createDocs, setCreateDocs] = useState<DigitalDocumentAttachment[]>([]);
  const [previewDoc, setPreviewDoc] = useState<DigitalDocumentAttachment | null>(null);
  const [uploadError, setUploadError] = useState('');

  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [kodeBagian, setKodeBagian] = useState('BG-07');
  const [kodeArea, setKodeArea] = useState('AR-02');
  const [aktivitasPekerjaan, setAktivitasPekerjaan] = useState('');
  const [sumberBahaya, setSumberBahaya] = useState('');
  const [kategoriBahaya, setKategoriBahaya] = useState(HAZARD_CATEGORIES[0]);
  const [risikoDampak, setRisikoDampak] = useState('');
  const [likelihood, setLikelihood] = useState(3);
  const [severity, setSeverity] = useState(4);
  const [hierarkiPengendalian, setHierarkiPengendalian] = useState('Rekayasa Teknik');
  const [rencanaPengendalian, setRencanaPengendalian] = useState('');
  const [residualLikelihood, setResidualLikelihood] = useState(1);
  const [residualSeverity, setResidualSeverity] = useState(3);
  const [picPengendalian, setPicPengendalian] = useState(masterData.pekerja[0]?.namaPekerja || 'Tim K3');
  const [targetEvaluasi, setTargetEvaluasi] = useState(() => new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10));

  const skorRisiko = likelihood * severity;
  const tingkatRisiko = scoreToRiskLevel(skorRisiko);
  const residualSkor = residualLikelihood * residualSeverity;
  const residualTingkat = scoreToRiskLevel(residualSkor);

  const handleDocumentUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'create' | 'edit'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const currentDocs = target === 'create' ? createDocs : (editItem?.dokumenDigital || []);
      if (currentDocs.length >= 4) throw new Error('Maksimal 4 lampiran per kajian IBPR.');
      if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('Gunakan file PDF, JPG, PNG, atau WEBP.');
      }
      const dataUrl = file.type.startsWith('image/')
        ? await compressImageToDataUrl(file, 900, 185000)
        : await new Promise<string>((resolve, reject) => {
            if (file.size > 100 * 1024) {
              reject(new Error('Ukuran PDF maksimal 100 KB.'));
              return;
            }
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
            reader.readAsDataURL(file);
          });
      const attachment: DigitalDocumentAttachment = {
        id: `ibpr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        namaFile: file.name,
        mimeType: file.type,
        ukuranBytes: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
      };
      if (target === 'create') setCreateDocs((prev) => [...prev, attachment]);
      else if (editItem) setEditItem({ ...editItem, dokumenDigital: [...currentDocs, attachment] });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah lampiran.');
    } finally {
      e.target.value = '';
    }
  };

  // Build 5x5 interactive count matrix
  const matrixCounts = useMemo(() => {
    const grid: number[][] = Array.from({ length: 5 }, () => Array(5).fill(0));
    records.forEach((r) => {
      const lIdx = Math.min(5, Math.max(1, r.likelihood)) - 1;
      const sIdx = Math.min(5, Math.max(1, r.severity)) - 1;
      grid[5 - 1 - lIdx][sIdx]++;
    });
    return grid;
  }, [records]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const bag = masterData.bagian.find((b) => b.kodeBagian === kodeBagian);
      const area = masterData.area.find((a) => a.kodeArea === kodeArea);
      await onCreate({
        nomorDokumen: `IBPR-DEM-${String(records.length + 1).padStart(3, '0')}/${tanggal.slice(0, 4)}`,
        tanggal,
        kodeBagian,
        namaBagian: bag?.namaBagian || kodeBagian,
        kodeArea,
        namaArea: area?.namaArea || kodeArea,
        aktivitasPekerjaan,
        sumberBahaya,
        kategoriBahaya,
        risikoDampak,
        likelihood,
        severity,
        skorRisiko,
        tingkatRisiko,
        hierarkiPengendalian,
        rencanaPengendalian,
        residualLikelihood,
        residualSeverity,
        residualSkor,
        residualTingkat,
        picPengendalian,
        targetEvaluasi,
        dokumenDigital: createDocs,
        status: residualSkor <= 4 ? 'Terkendali' : 'Aktif',
      });
      setShowForm(false);
      setAktivitasPekerjaan('');
      setSumberBahaya('');
      setRisikoDampak('');
      setRencanaPengendalian('');
      setCreateDocs([]);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = (mode: 'xlsx' | 'pdf') => {
    const headers = ['No Dokumen', 'Bagian', 'Area', 'Aktivitas', 'Sumber Bahaya', 'L×S', 'Risiko Awal', 'Hierarki', 'Pengendalian', 'Residual', 'PIC', 'Status'];
    const rows = records.map((r) => [
      r.nomorDokumen, r.namaBagian, r.namaArea, r.aktivitasPekerjaan, r.sumberBahaya, `${r.likelihood}×${r.severity}=${r.skorRisiko}`,
      r.tingkatRisiko, r.hierarkiPengendalian, r.rencanaPengendalian, `${r.residualSkor} (${r.residualTingkat})`, r.picPengendalian, r.status,
    ]);
    if (mode === 'xlsx') exportSingleModuleExcel('Register_IBPR.xlsx', 'IBPR', headers, rows);
    else exportSingleModulePdf('Register_IBPR.pdf', 'Register IBPR Perusahaan Air Minum', APP_CONFIG.appName, headers, rows);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">IBPR — Penilaian & Pengendalian Risiko</h2>
          <p className="text-xs text-slate-500">
            Matriks Risiko 5×5 & Hierarki Pengendalian untuk bahaya khas perusahaan air minum (listrik, pompa, klorin, ruang terbatas, galian).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => handleExport('xlsx')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel
          </button>
          <button type="button" onClick={() => handleExport('pdf')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer">
            <FileText className="w-3.5 h-3.5 text-red-700" /> PDF
          </button>
          {canEdit && (
            <button type="button" onClick={() => setShowForm((s) => !s)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] text-white px-4 py-2 text-xs font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> {showForm ? 'Tutup Form' : 'Tambah Kajian IBPR'}
            </button>
          )}
        </div>
      </div>

      {/* 5x5 Risk Matrix Visualization */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-6">
          <div className="flex-1 space-y-2">
            <h3 className="text-sm font-bold text-[#0B3A53] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Matriks Risiko 5×5 (Likelihood vs Severity)
            </h3>
            <p className="text-xs text-slate-500">
              Menampilkan sebaran risiko awal ({records.length} aktivitas terdaftar). Skor 1–4 Rendah (Hijau), 5–9 Sedang (Kuning), 10–15 Tinggi (Oranye), 16–25 Kritis (Merah).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
                <span className="text-emerald-800 font-semibold">1–4: Low (Rendah)</span>
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                <span className="text-amber-800 font-semibold">5–9: Medium (Sedang)</span>
              </div>
              <div className="rounded-lg bg-orange-50 border border-orange-200 px-3 py-2">
                <span className="text-orange-800 font-semibold">10–15: High (Tinggi)</span>
              </div>
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2">
                <span className="text-red-800 font-semibold">16–25: Extreme (Kritis)</span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <div className="grid grid-cols-6 gap-1 text-[11px] text-center font-mono">
              <div className="p-1 text-slate-400">L\S</div>
              {[1, 2, 3, 4, 5].map((s) => (
                <div key={s} className="p-1 font-bold text-slate-700">S{s}</div>
              ))}
              {matrixCounts.map((row, rIdx) => {
                const L = 5 - rIdx;
                return (
                  <Fragment key={L}>
                    <div className="p-1.5 font-bold text-slate-700 flex items-center justify-center">L{L}</div>
                    {row.map((cnt, cIdx) => {
                      const S = cIdx + 1;
                      const score = L * S;
                      const bg =
                        score >= 16
                          ? 'bg-red-600 text-white'
                          : score >= 10
                            ? 'bg-orange-500 text-white'
                            : score >= 5
                              ? 'bg-amber-300 text-slate-900'
                              : 'bg-emerald-500 text-white';
                      return (
                        <div
                          key={`${L}-${S}`}
                          title={`Likelihood ${L} × Severity ${S} = Skor ${score} (${cnt} item)`}
                          className={`w-11 h-9 rounded flex flex-col items-center justify-center leading-tight ${bg}`}
                        >
                          <span className="text-[10px] opacity-80">{score}</span>
                          {cnt > 0 && <span className="font-bold text-xs">({cnt})</span>}
                        </div>
                      );
                    })}
                  </Fragment>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53] border-b border-slate-100 pb-2">Identifikasi Bahaya & Penilaian Risiko Baru</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Identifikasi</span>
              <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Unit Kerja / Bagian</span>
              <select value={kodeBagian} onChange={(e) => setKodeBagian(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.bagian.map((b) => <option key={b.kodeBagian} value={b.kodeBagian}>{b.kodeBagian} — {b.namaBagian}</option>)}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Area / Lokasi</span>
              <select value={kodeArea} onChange={(e) => setKodeArea(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {masterData.area.map((a) => <option key={a.kodeArea} value={a.kodeArea}>{a.namaArea}</option>)}
              </select>
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="font-semibold text-slate-700">Aktivitas Pekerjaan</span>
              <input type="text" required value={aktivitasPekerjaan} onChange={(e) => setAktivitasPekerjaan(e.target.value)} placeholder="Contoh: Pengurasan bak clarifier IPA" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kategori Bahaya Khas</span>
              <select value={kategoriBahaya} onChange={(e) => setKategoriBahaya(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {HAZARD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Sumber Bahaya</span>
              <input type="text" required value={sumberBahaya} onChange={(e) => setSumberBahaya(e.target.value)} placeholder="Gas berbahaya, tegangan listrik, beban berat..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="font-semibold text-slate-700">Risiko & Dampak Potensial</span>
              <input type="text" required value={risikoDampak} onChange={(e) => setRisikoDampak(e.target.value)} placeholder="Cedera, sesak napas, sengatan listrik..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 rounded-lg p-4">
            <div className="space-y-2">
              <p className="font-bold text-slate-800">Risiko Awal (Inherent Risk): Skor {skorRisiko} — {tingkatRisiko}</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span>Likelihood (1–5)</span>
                  <input type="number" min={1} max={5} value={likelihood} onChange={(e) => setLikelihood(Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                </label>
                <label className="space-y-1 block">
                  <span>Severity (1–5)</span>
                  <input type="number" min={1} max={5} value={severity} onChange={(e) => setSeverity(Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                </label>
              </div>
            </div>
            <div className="space-y-2">
              <p className="font-bold text-emerald-800">Residual Risk (Setelah Kontrol): Skor {residualSkor} — {residualTingkat}</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span>Residual L (1–5)</span>
                  <input type="number" min={1} max={5} value={residualLikelihood} onChange={(e) => setResidualLikelihood(Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                </label>
                <label className="space-y-1 block">
                  <span>Residual S (1–5)</span>
                  <input type="number" min={1} max={5} value={residualSeverity} onChange={(e) => setResidualSeverity(Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Hierarki Pengendalian Risiko</span>
              <select value={hierarkiPengendalian} onChange={(e) => setHierarkiPengendalian(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {HIERARCHY_CONTROLS.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">PIC Pengendalian</span>
              <input type="text" required value={picPengendalian} onChange={(e) => setPicPengendalian(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Target Evaluasi Berkala</span>
              <input type="date" value={targetEvaluasi} onChange={(e) => setTargetEvaluasi(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-semibold text-slate-700">Rencana Pengendalian Teknis & Operasional</span>
            <textarea rows={2} required value={rencanaPengendalian} onChange={(e) => setRencanaPengendalian(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>

          <div className="space-y-2">
            <span className="font-semibold text-slate-700">Lampiran Bukti IBPR</span>
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => void handleDocumentUpload(e, 'create')}
              className="block w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            {uploadError && <p className="text-red-600">{uploadError}</p>}
            {createDocs.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {createDocs.map((doc) => (
                  <div key={doc.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
                    <span className="max-w-48 truncate">{doc.namaFile}</span>
                    <button type="button" onClick={() => setPreviewDoc(doc)} className="text-[#0B3A53]" title="Pratinjau"><Eye className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => setCreateDocs((prev) => prev.filter((item) => item.id !== doc.id))} className="text-red-600" title="Hapus lampiran"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer">Batal</button>
            <button type="submit" disabled={submitting} className="rounded-lg bg-emerald-700 text-white px-5 py-2 font-semibold cursor-pointer">Simpan IBPR</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Dokumen & Unit</th>
                <th className="text-left px-3 py-3 font-semibold">Aktivitas & Bahaya</th>
                <th className="text-center px-3 py-3 font-semibold">Risiko Awal</th>
                <th className="text-left px-3 py-3 font-semibold">Hierarki & Pengendalian</th>
                <th className="text-center px-3 py-3 font-semibold">Residual Risk</th>
                <th className="text-right px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 align-top">
                    <p className="font-mono font-semibold text-[#0B3A53]">{r.nomorDokumen}</p>
                    <p className="text-slate-600">{r.namaBagian}</p>
                    <p className="text-[11px] text-slate-400">{r.namaArea}</p>
                  </td>
                  <td className="px-3 py-3 align-top max-w-xs">
                    <p className="font-semibold text-slate-900">{r.aktivitasPekerjaan}</p>
                    <p className="text-slate-600 mt-0.5">Bahaya ({r.kategoriBahaya}): {r.sumberBahaya}</p>
                    <p className="text-[11px] text-slate-500">Dampak: {r.risikoDampak}</p>
                  </td>
                  <td className="px-3 py-3 align-top text-center">
                    <p className="font-mono font-bold text-slate-900 tabular-nums">{r.likelihood}×{r.severity} = {r.skorRisiko}</p>
                    <RiskLabel risk={r.tingkatRisiko} />
                  </td>
                  <td className="px-3 py-3 align-top max-w-xs">
                    <p className="font-semibold text-[#0B3A53]">{r.hierarkiPengendalian}</p>
                    <p className="text-slate-700 mt-0.5">{r.rencanaPengendalian}</p>
                    <p className="text-[11px] text-slate-500 mt-1">PIC: {r.picPengendalian} • Target: {r.targetEvaluasi || '-'}</p>
                  </td>
                  <td className="px-3 py-3 align-top text-center">
                    <p className="font-mono font-bold text-emerald-700 tabular-nums">{r.residualLikelihood}×{r.residualSeverity} = {r.residualSkor}</p>
                    <RiskLabel risk={r.residualTingkat} />
                    <p className="text-[11px] text-slate-500 mt-0.5">{r.status}</p>
                  </td>
                  <td className="px-4 py-3 align-top text-right whitespace-nowrap space-x-2">
                    {(r.dokumenDigital?.length || 0) > 0 && (
                      <button type="button" onClick={() => setPreviewDoc(r.dokumenDigital![0])} className="inline-flex items-center gap-1 text-[#0B3A53] font-medium hover:underline cursor-pointer" title="Pratinjau lampiran">
                        <Eye className="w-3.5 h-3.5" /> Lampiran
                      </button>
                    )}
                    {canEdit && (
                      <button type="button" onClick={() => setEditItem({ ...r })} className="inline-flex items-center gap-1 text-[#0B3A53] font-medium hover:underline cursor-pointer" title="Edit atau evaluasi IBPR">
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                    )}
                    {isAdmin && (
                      <button type="button" onClick={() => onDelete(r.id)} className="text-red-600 hover:text-red-800 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Evaluation Modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold text-[#0B3A53]">Edit & Evaluasi IBPR — {editItem.nomorDokumen}</h3>
              <button type="button" onClick={() => setEditItem(null)} className="text-slate-400 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Nomor Dokumen</span>
                <input value={editItem.nomorDokumen} onChange={(e) => setEditItem({ ...editItem, nomorDokumen: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Tanggal</span>
                <input type="date" value={editItem.tanggal} onChange={(e) => setEditItem({ ...editItem, tanggal: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Unit Kerja</span>
                <select value={editItem.kodeBagian} onChange={(e) => {
                  const bag = masterData.bagian.find((b) => b.kodeBagian === e.target.value);
                  setEditItem({ ...editItem, kodeBagian: e.target.value, namaBagian: bag?.namaBagian || e.target.value });
                }} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  {masterData.bagian.map((b) => <option key={b.kodeBagian} value={b.kodeBagian}>{b.kodeBagian} — {b.namaBagian}</option>)}
                </select>
              </label>
              <label className="space-y-1 block sm:col-span-2">
                <span className="font-semibold text-slate-700">Aktivitas Pekerjaan</span>
                <input value={editItem.aktivitasPekerjaan} onChange={(e) => setEditItem({ ...editItem, aktivitasPekerjaan: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Kategori Bahaya</span>
                <select value={editItem.kategoriBahaya} onChange={(e) => setEditItem({ ...editItem, kategoriBahaya: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  {HAZARD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Sumber Bahaya</span>
                <input value={editItem.sumberBahaya} onChange={(e) => setEditItem({ ...editItem, sumberBahaya: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1 block sm:col-span-2">
                <span className="font-semibold text-slate-700">Risiko & Dampak Potensial</span>
                <input value={editItem.risikoDampak} onChange={(e) => setEditItem({ ...editItem, risikoDampak: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Rencana & Implementasi Pengendalian</span>
              <textarea rows={3} value={editItem.rencanaPengendalian} onChange={(e) => setEditItem({ ...editItem, rencanaPengendalian: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1 block">
                <span>Area / Lokasi</span>
                <select value={editItem.kodeArea} onChange={(e) => {
                  const area = masterData.area.find((a) => a.kodeArea === e.target.value);
                  setEditItem({ ...editItem, kodeArea: e.target.value, namaArea: area?.namaArea || e.target.value });
                }} className="w-full rounded border border-slate-300 px-2 py-1.5">
                  {masterData.area.map((a) => <option key={a.kodeArea} value={a.kodeArea}>{a.namaArea}</option>)}
                </select>
              </label>
              <label className="space-y-1 block">
                <span>Likelihood Awal</span>
                <input type="number" min={1} max={5} value={editItem.likelihood} onChange={(e) => {
                  const likelihood = Number(e.target.value);
                  const skorRisiko = likelihood * editItem.severity;
                  setEditItem({ ...editItem, likelihood, skorRisiko, tingkatRisiko: scoreToRiskLevel(skorRisiko) });
                }} className="w-full rounded border border-slate-300 px-2 py-1.5" />
              </label>
              <label className="space-y-1 block">
                <span>Severity Awal</span>
                <input type="number" min={1} max={5} value={editItem.severity} onChange={(e) => {
                  const severity = Number(e.target.value);
                  const skorRisiko = editItem.likelihood * severity;
                  setEditItem({ ...editItem, severity, skorRisiko, tingkatRisiko: scoreToRiskLevel(skorRisiko) });
                }} className="w-full rounded border border-slate-300 px-2 py-1.5" />
              </label>
              <label className="space-y-1 block">
                <span>Hierarki</span>
                <select value={editItem.hierarkiPengendalian} onChange={(e) => setEditItem({ ...editItem, hierarkiPengendalian: e.target.value })} className="w-full rounded border border-slate-300 px-2 py-1.5">
                  {HIERARCHY_CONTROLS.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <label className="space-y-1 block sm:col-span-2">
                <span>PIC Pengendalian</span>
                <input value={editItem.picPengendalian} onChange={(e) => setEditItem({ ...editItem, picPengendalian: e.target.value })} className="w-full rounded border border-slate-300 px-2 py-1.5" />
              </label>
              <label className="space-y-1 block">
                <span>Target Evaluasi</span>
                <input type="date" value={editItem.targetEvaluasi || ''} onChange={(e) => setEditItem({ ...editItem, targetEvaluasi: e.target.value })} className="w-full rounded border border-slate-300 px-2 py-1.5" />
              </label>
              <label className="space-y-1 block">
                <span>Residual L (1–5)</span>
                <input type="number" min={1} max={5} value={editItem.residualLikelihood} onChange={(e) => {
                  const rl = Number(e.target.value);
                  const rs = rl * editItem.residualSeverity;
                  setEditItem({ ...editItem, residualLikelihood: rl, residualSkor: rs, residualTingkat: scoreToRiskLevel(rs) });
                }} className="w-full rounded border border-slate-300 px-2 py-1.5" />
              </label>
              <label className="space-y-1 block">
                <span>Residual S (1–5)</span>
                <input type="number" min={1} max={5} value={editItem.residualSeverity} onChange={(e) => {
                  const rsev = Number(e.target.value);
                  const rs = editItem.residualLikelihood * rsev;
                  setEditItem({ ...editItem, residualSeverity: rsev, residualSkor: rs, residualTingkat: scoreToRiskLevel(rs) });
                }} className="w-full rounded border border-slate-300 px-2 py-1.5" />
              </label>
              <label className="space-y-1 block">
                <span>Status Kontrol</span>
                <select value={editItem.status} onChange={(e) => setEditItem({ ...editItem, status: e.target.value as HiradcAssessment['status'] })} className="w-full rounded border border-slate-300 px-2 py-1.5">
                  <option value="Aktif">Aktif</option>
                  <option value="Perlu Review">Perlu Review</option>
                  <option value="Terkendali">Terkendali</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Catatan Evaluasi Berkala</span>
              <textarea rows={2} value={editItem.catatanEvaluasi || ''} onChange={(e) => setEditItem({ ...editItem, catatanEvaluasi: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="space-y-2">
              <span className="font-semibold text-slate-700">Lampiran Bukti IBPR</span>
              <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => void handleDocumentUpload(e, 'edit')} className="block w-full rounded-lg border border-slate-300 px-3 py-2" />
              {uploadError && <p className="text-red-600">{uploadError}</p>}
              {(editItem.dokumenDigital?.length || 0) > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editItem.dokumenDigital!.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
                      <span className="max-w-48 truncate">{doc.namaFile}</span>
                      <button type="button" onClick={() => setPreviewDoc(doc)} className="text-[#0B3A53]" title="Pratinjau"><Eye className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => setEditItem({ ...editItem, dokumenDigital: (editItem.dokumenDigital || []).filter((item) => item.id !== doc.id) })} className="text-red-600" title="Hapus lampiran"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditItem(null)} className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer">Batal</button>
              <button
                type="button"
                onClick={async () => {
                  await onUpdate(editItem.id, editItem);
                  setEditItem(null);
                }}
                className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer"
              >
                Simpan Evaluasi
              </button>
            </div>
          </div>
        </div>
      )}
      {previewDoc && (
        <div className="fixed inset-0 z-[60] bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-5xl w-full h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0B3A53] truncate">{previewDoc.namaFile}</p>
                <p className="text-[11px] text-slate-500">{previewDoc.mimeType}</p>
              </div>
              <div className="flex items-center gap-2">
                <a href={previewDoc.dataUrl} download={previewDoc.namaFile} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> Unduh
                </a>
                <button type="button" onClick={() => setPreviewDoc(null)} className="text-slate-500"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-3">
              {previewDoc.mimeType === 'application/pdf' ? (
                <iframe title={previewDoc.namaFile} src={previewDoc.dataUrl} className="h-full w-full rounded border-0" />
              ) : (
                <div className="h-full overflow-auto flex items-center justify-center">
                  <img src={previewDoc.dataUrl} alt={previewDoc.namaFile} className="max-h-full max-w-full object-contain" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
