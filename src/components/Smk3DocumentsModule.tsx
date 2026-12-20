import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DigitalDocumentAttachment, Smk3DocCategory, Smk3Document } from '../types/k3';
import { exportSingleModuleExcel, exportSingleModulePdf } from '../utils/exportUtils';
import { compressImageToDataUrl } from '../utils/imageUtils';

interface Smk3DocumentsModuleProps {
  documents: Smk3Document[];
  canVerify: boolean;
  isAdmin: boolean;
  onCreate: (
    data: Omit<Smk3Document, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdate: (
    id: string,
    updates: Omit<Smk3Document, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const CATEGORIES: Smk3DocCategory[] = [
  'Kebijakan K3',
  'SOP K3',
  'Instruksi Kerja',
  'Formulir',
  'Rekaman Mutu',
];

export function Smk3DocumentsModule({
  documents,
  canVerify,
  isAdmin,
  onCreate,
  onUpdate,
  onDelete,
}: Smk3DocumentsModuleProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<Smk3Document | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createDocs, setCreateDocs] = useState<DigitalDocumentAttachment[]>([]);
  const [previewDoc, setPreviewDoc] = useState<DigitalDocumentAttachment | null>(null);
  const [uploadError, setUploadError] = useState('');
  const smk3FileRef = useRef<HTMLInputElement>(null);

  // Create form states
  const [kodeDokumen, setKodeDokumen] = useState('');
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState<Smk3DocCategory>('SOP K3');
  const [revisi, setRevisi] = useState('Rev.00');
  const [tanggalTerbit, setTanggalTerbit] = useState(() => new Date().toISOString().slice(0, 10));
  const [masaBerlaku, setMasaBerlaku] = useState(() =>
    new Date(Date.now() + 730 * 86400000).toISOString().slice(0, 10)
  );
  const [periodePenyimpanan, setPeriodePenyimpanan] = useState('5 Tahun');
  const [distribusiUnit, setDistribusiUnit] = useState('Seluruh Unit Kerja & IPA/WTP');
  const [penanggungJawab, setPenanggungJawab] = useState('Ketua Tim K3');
  const [ringkasan, setRingkasan] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return documents
      .filter((d) => {
        if (selectedCategory !== 'ALL' && d.kategori !== selectedCategory) return false;
        if (q) {
          return (
            d.kodeDokumen.toLowerCase().includes(q) ||
            d.judul.toLowerCase().includes(q) ||
            d.distribusiUnit.toLowerCase().includes(q) ||
            (d.penanggungJawab || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.kodeDokumen.localeCompare(b.kodeDokumen));
  }, [documents, selectedCategory, search]);

  const handleDocumentUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'create' | 'edit'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const currentDocs =
        target === 'create' ? createDocs : (editItem?.dokumenDigital || []);
      if (currentDocs.length >= 4) {
        throw new Error('Maksimal 4 dokumen digital per dokumen SMK3.');
      }
      if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('Gunakan file PDF, JPG, PNG, atau WEBP.');
      }

      let dataUrl: string;
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImageToDataUrl(file, 900, 185000);
      } else {
        if (file.size > 100 * 1024) {
          throw new Error('Ukuran PDF maksimal 100 KB untuk penyimpanan langsung.');
        }
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Gagal membaca berkas dokumen.'));
          reader.readAsDataURL(file);
        });
      }

      const attachment: DigitalDocumentAttachment = {
        id: `smk3_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        namaFile: file.name,
        mimeType: file.type,
        ukuranBytes: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
      };
      if (target === 'create') setCreateDocs((prev) => [...prev, attachment]);
      else if (editItem) setEditItem({ ...editItem, dokumenDigital: [...currentDocs, attachment] });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!kodeDokumen.trim() || !judul.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({
        kodeDokumen: kodeDokumen.trim(),
        judul: judul.trim(),
        kategori,
        revisi: revisi.trim() || 'Rev.00',
        tanggalTerbit,
        masaBerlaku,
        periodePenyimpanan: periodePenyimpanan.trim() || '5 Tahun',
        distribusiUnit: distribusiUnit.trim() || 'Seluruh Unit',
        statusDokumen: masaBerlaku < todayIso ? 'Kedaluwarsa' : 'Berlaku',
        penanggungJawab: penanggungJawab.trim() || undefined,
        ringkasan: ringkasan.trim() || undefined,
        dokumenDigital: createDocs,
      });
      setShowForm(false);
      setKodeDokumen('');
      setJudul('');
      setRingkasan('');
      setCreateDocs([]);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editItem) return;
    setSubmitting(true);
    try {
      await onUpdate(editItem.id, {
        kodeDokumen: editItem.kodeDokumen,
        judul: editItem.judul,
        kategori: editItem.kategori,
        revisi: editItem.revisi,
        tanggalTerbit: editItem.tanggalTerbit,
        masaBerlaku: editItem.masaBerlaku,
        periodePenyimpanan: editItem.periodePenyimpanan,
        distribusiUnit: editItem.distribusiUnit,
        statusDokumen: editItem.statusDokumen,
        penanggungJawab: editItem.penanggungJawab,
        ringkasan: editItem.ringkasan,
        dokumenDigital: editItem.dokumenDigital || [],
      });
      setEditItem(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = (mode: 'xlsx' | 'pdf') => {
    const headers = [
      'Kode Dokumen',
      'Judul Dokumen',
      'Kategori',
      'Revisi',
      'Tgl Terbit',
      'Masa Berlaku',
      'Penyimpanan',
      'Distribusi Unit',
      'Status',
      'PIC',
    ];
    const rows = filtered.map((d) => [
      d.kodeDokumen,
      d.judul,
      d.kategori,
      d.revisi,
      d.tanggalTerbit,
      d.masaBerlaku,
      d.periodePenyimpanan,
      d.distribusiUnit,
      d.statusDokumen,
      d.penanggungJawab || '-',
    ]);
    if (mode === 'xlsx') {
      exportSingleModuleExcel('Daftar_Induk_Dokumen_SMK3.xlsx', 'Daftar Induk Dokumen', headers, rows);
    } else {
      exportSingleModulePdf(
        'Daftar_Induk_Dokumen_SMK3.pdf',
        'Daftar Induk Dokumen Terkendali SMK3',
        APP_CONFIG.appName,
        headers,
        rows
      );
    }
  };

  const computeExpiryLabel = (dateStr: string) => {
    const days = Math.round((new Date(dateStr).getTime() - new Date(todayIso).getTime()) / 86400000);
    if (days < 0) return { text: `Kedaluwarsa ${Math.abs(days)} hari lalu`, urgent: true };
    if (days <= 60) return { text: `Perlu review (${days} hari lagi)`, urgent: true };
    return { text: `Aktif (${days} hari)`, urgent: false };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">Dokumen SMK3 &amp; Daftar Induk Terkendali</h2>
          <p className="text-xs text-slate-500">
            Pengendalian Kebijakan K3, SOP K3, Instruksi Kerja, Formulir, Rekaman Mutu, revisi, masa retensi &amp; distribusi unit.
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
          {(canVerify || isAdmin) && (
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Tutup Form' : 'Terbitkan Dokumen Baru'}
            </button>
          )}
        </div>
      </div>

      {showForm && canVerify && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0B3A53] border-b border-slate-100 pb-2">
            Registrasi Daftar Induk Dokumen SMK3
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kode Dokumen</span>
              <input
                type="text"
                required
                value={kodeDokumen}
                onChange={(e) => setKodeDokumen(e.target.value)}
                placeholder="SOP-DEM-K3-015"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="font-semibold text-slate-700">Judul Dokumen</span>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="SOP Keselamatan Pekerjaan Pembubuhan Gas Klorin..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kategori SMK3</span>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value as Smk3DocCategory)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Nomor Revisi</span>
              <input
                type="text"
                required
                value={revisi}
                onChange={(e) => setRevisi(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Periode Penyimpanan (Retensi)</span>
              <input
                type="text"
                required
                value={periodePenyimpanan}
                onChange={(e) => setPeriodePenyimpanan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Tanggal Terbit</span>
              <input
                type="date"
                required
                value={tanggalTerbit}
                onChange={(e) => setTanggalTerbit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Masa Berlaku / Jadwal Review</span>
              <input
                type="date"
                required
                value={masaBerlaku}
                onChange={(e) => setMasaBerlaku(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Penanggung Jawab Dokumen</span>
              <input
                type="text"
                value={penanggungJawab}
                onChange={(e) => setPenanggungJawab(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block sm:col-span-3">
              <span className="font-semibold text-slate-700">Pengendalian Distribusi Unit</span>
              <input
                type="text"
                required
                value={distribusiUnit}
                onChange={(e) => setDistribusiUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="space-y-1 block sm:col-span-3">
              <span className="font-semibold text-slate-700">Ringkasan Isi &amp; Ruang Lingkup</span>
              <textarea
                rows={2}
                value={ringkasan}
                onChange={(e) => setRingkasan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <div className="block sm:col-span-3 space-y-2">
              <span className="font-semibold text-slate-700">Unggah Dokumen Digital</span>
              <input
                ref={smk3FileRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => void handleDocumentUpload(e, 'create')}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => smk3FileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-4 w-4" /> Pilih PDF/Gambar
              </button>
              {uploadError && <p className="text-red-600">{uploadError}</p>}
              {createDocs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {createDocs.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
                      <span className="max-w-48 truncate">{doc.namaFile}</span>
                      <button type="button" onClick={() => setPreviewDoc(doc)} className="text-[#0B3A53]" title="Pratinjau">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => setCreateDocs((prev) => prev.filter((item) => item.id !== doc.id))} className="text-red-600" title="Hapus lampiran">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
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
              {submitting ? 'Menyimpan...' : 'Simpan Dokumen Terkendali'}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Category Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Semua ({documents.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {cat} ({documents.filter((d) => d.kategori === cat).length})
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, judul, unit distribusi..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Document Registry Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Kode &amp; Revisi</th>
                <th className="text-left px-3 py-3 font-semibold">Judul &amp; Kategori</th>
                <th className="text-left px-3 py-3 font-semibold">Masa Berlaku &amp; Retensi</th>
                <th className="text-left px-3 py-3 font-semibold">Distribusi Unit</th>
                <th className="text-left px-3 py-3 font-semibold">Status</th>
                <th className="text-right px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((d) => {
                const exp = computeExpiryLabel(d.masaBerlaku);
                return (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 align-top">
                      <p className="font-mono font-bold text-[#0B3A53]">{d.kodeDokumen}</p>
                      <p className="text-slate-500 font-mono mt-0.5">{d.revisi}</p>
                    </td>
                    <td className="px-3 py-3 align-top max-w-md">
                      <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#0B3A53] shrink-0" />
                        <span>{d.judul}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{d.kategori}</p>
                      {d.ringkasan && <p className="text-[11px] text-slate-600 mt-1">{d.ringkasan}</p>}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-mono tabular-nums text-slate-700">
                        {d.tanggalTerbit} → {d.masaBerlaku}
                      </p>
                      <p className={`text-[11px] mt-0.5 ${exp.urgent ? 'text-amber-700 font-semibold' : 'text-emerald-700'}`}>
                        {exp.text}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Retensi: {d.periodePenyimpanan}</p>
                    </td>
                    <td className="px-3 py-3 align-top max-w-xs text-slate-700">
                      <p>{d.distribusiUnit}</p>
                      {d.penanggungJawab && (
                        <p className="text-[11px] text-slate-500 mt-0.5">PIC: {d.penanggungJawab}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          d.statusDokumen === 'Berlaku'
                            ? 'text-emerald-700'
                            : d.statusDokumen === 'Kedaluwarsa'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {d.statusDokumen === 'Berlaku' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {d.statusDokumen}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap space-x-2">
                      {(d.dokumenDigital?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(d.dokumenDigital![0])}
                          className="text-[#0B3A53] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                          title="Pratinjau dokumen pertama"
                        >
                          <Eye className="w-3.5 h-3.5" /> Dokumen
                        </button>
                      )}
                      {canVerify && (
                        <button
                          type="button"
                          onClick={() => setEditItem({ ...d })}
                          className="text-[#0B3A53] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onDelete(d.id)}
                          className="text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                          title="Hapus dokumen dari database"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Tidak ada dokumen SMK3 untuk kategori ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Revision Modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold text-[#0B3A53]">Revisi &amp; Pengendalian Dokumen — {editItem.kodeDokumen}</h3>
              <button type="button" onClick={() => setEditItem(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Kode Dokumen</span>
                <input
                  type="text"
                  value={editItem.kodeDokumen}
                  onChange={(e) => setEditItem({ ...editItem, kodeDokumen: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Kategori</span>
                <select
                  value={editItem.kategori}
                  onChange={(e) => setEditItem({ ...editItem, kategori: e.target.value as Smk3DocCategory })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Judul Dokumen</span>
              <input
                type="text"
                value={editItem.judul}
                onChange={(e) => setEditItem({ ...editItem, judul: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Revisi</span>
                <input
                  type="text"
                  value={editItem.revisi}
                  onChange={(e) => setEditItem({ ...editItem, revisi: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Status Dokumen</span>
                <select
                  value={editItem.statusDokumen}
                  onChange={(e) =>
                    setEditItem({ ...editItem, statusDokumen: e.target.value as Smk3Document['statusDokumen'] })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="Berlaku">Berlaku</option>
                  <option value="Review">Review</option>
                  <option value="Kedaluwarsa">Kedaluwarsa</option>
                  <option value="Arsip">Arsip</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Masa Berlaku</span>
                <input
                  type="date"
                  value={editItem.masaBerlaku}
                  onChange={(e) => setEditItem({ ...editItem, masaBerlaku: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Periode Penyimpanan</span>
                <input
                  type="text"
                  value={editItem.periodePenyimpanan}
                  onChange={(e) => setEditItem({ ...editItem, periodePenyimpanan: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Tanggal Terbit</span>
                <input
                  type="date"
                  value={editItem.tanggalTerbit}
                  onChange={(e) => setEditItem({ ...editItem, tanggalTerbit: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Penanggung Jawab / PIC</span>
                <input
                  type="text"
                  value={editItem.penanggungJawab || ''}
                  onChange={(e) => setEditItem({ ...editItem, penanggungJawab: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Distribusi Unit Kerja</span>
              <input
                type="text"
                value={editItem.distribusiUnit}
                onChange={(e) => setEditItem({ ...editItem, distribusiUnit: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Ringkasan / Keterangan</span>
              <textarea
                rows={3}
                value={editItem.ringkasan || ''}
                onChange={(e) => setEditItem({ ...editItem, ringkasan: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <div className="space-y-2">
              <span className="font-semibold text-slate-700">Lampiran Dokumen</span>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => void handleDocumentUpload(e, 'edit')}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              {uploadError && <p className="text-red-600">{uploadError}</p>}
              {(editItem.dokumenDigital?.length || 0) > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editItem.dokumenDigital!.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
                      <span className="max-w-48 truncate">{doc.namaFile}</span>
                      <button type="button" onClick={() => setPreviewDoc(doc)} className="text-[#0B3A53]" title="Pratinjau">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditItem({ ...editItem, dokumenDigital: (editItem.dokumenDigital || []).filter((item) => item.id !== doc.id) })}
                        className="text-red-600"
                        title="Hapus lampiran"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSaveEdit}
                className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer disabled:opacity-50"
              >
                Simpan Revisi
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
                <button type="button" onClick={() => setPreviewDoc(null)} className="text-slate-500">
                  <X className="h-5 w-5" />
                </button>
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
