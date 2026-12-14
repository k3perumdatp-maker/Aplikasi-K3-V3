import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Printer,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  exportInvestmentPlanPdf,
  exportInvestmentRealizationPdf,
  formatRupiah,
} from '../../utils/exportUtils';
import {
  computePlanRealizationProgress,
  planStatusColorClass,
  realizationStatusColorClass,
} from './InvestmentHelpers';
import type {
  HiradcAssessment,
  InvestmentDocumentAttachment,
  InvestmentPlan,
  InvestmentPlanStatus,
  InvestmentRealization,
} from '../../types/k3';

interface IbprPickerModalProps {
  open: boolean;
  onClose: () => void;
  hiradcAssessments: HiradcAssessment[];
  existingPlans: InvestmentPlan[];
  nonBudgetIbprIds: string[];
  initialSelectedIds: string[];
  onConfirm: (selected: HiradcAssessment[]) => void;
}

export function IbprPickerModal({
  open,
  onClose,
  hiradcAssessments,
  existingPlans,
  nonBudgetIbprIds,
  initialSelectedIds,
  onConfirm,
}: IbprPickerModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'unplanned' | 'high'>('all');

  const nonBudgetSet = useMemo(() => new Set(nonBudgetIbprIds), [nonBudgetIbprIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hiradcAssessments.filter((h) => {
      if (nonBudgetSet.has(h.id)) return false;
      const linkedPlans = existingPlans.filter(
        (p) => p.hiradcIds.includes(h.id) && p.statusPengajuan !== 'Ditolak'
      );
      if (filterMode === 'unplanned' && linkedPlans.length > 0) return false;
      if (filterMode === 'high' && h.skorRisiko < 10) return false;
      if (!q) return true;
      return (
        h.nomorDokumen.toLowerCase().includes(q) ||
        h.namaBagian.toLowerCase().includes(q) ||
        h.aktivitasPekerjaan.toLowerCase().includes(q) ||
        h.sumberBahaya.toLowerCase().includes(q) ||
        h.rencanaPengendalian.toLowerCase().includes(q)
      );
    });
  }, [hiradcAssessments, existingPlans, nonBudgetSet, filterMode, search]);

  if (!open) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectedRecords = hiradcAssessments.filter((h) => selectedIds.includes(h.id));
  const duplicateCount = selectedRecords.filter((h) =>
    existingPlans.some((p) => p.hiradcIds.includes(h.id) && p.statusPengajuan !== 'Ditolak')
  ).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0B3A53]">
              Ambil Data Kebutuhan Investasi dari Database IBPR / HIRADC
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih satu atau beberapa item HIRADC/IBPR yang membutuhkan pengadaan/anggaran K3. Item bertanda Non-Anggaran disembunyikan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Tutup modal IBPR"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor IBPR, unit kerja, bahaya, atau pengendalian..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3A53]/20"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'Semua IBPR' },
              { id: 'unplanned', label: 'Belum Ada Usulan' },
              { id: 'high', label: 'Risiko Tinggi / Kritis' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id as 'all' | 'unplanned' | 'high')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  filterMode === tab.id
                    ? 'bg-[#0B3A53] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {duplicateCount > 0 && (
          <div className="mx-5 mt-3 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Terdapat <strong>{duplicateCount}</strong> item IBPR terpilih yang sudah terhubung dengan usulan investasi aktif. Pastikan usulan baru ini merupakan tahapan terpisah agar tidak terjadi duplikasi anggaran.
            </span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Tidak ada data IBPR yang sesuai dengan filter.
            </div>
          ) : (
            filtered.map((h) => {
              const checked = selectedIds.includes(h.id);
              const linkedPlans = existingPlans.filter((p) => p.hiradcIds.includes(h.id));
              return (
                <label
                  key={h.id}
                  className={`block border rounded-xl p-3.5 cursor-pointer transition-colors ${
                    checked
                      ? 'border-[#15803D] bg-emerald-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(h.id)}
                      className="mt-1 rounded border-slate-300 text-[#15803D] focus:ring-[#15803D]"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#0B3A53]">
                          {h.nomorDokumen} <span className="text-slate-400 font-normal">•</span> {h.namaBagian}{' '}
                          <span className="text-slate-400 font-normal">•</span> {h.namaArea}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-medium">
                          <span
                            className={
                              h.skorRisiko >= 16
                                ? 'text-red-700 font-bold'
                                : h.skorRisiko >= 10
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-600'
                            }
                          >
                            L{h.likelihood} × S{h.severity} = {h.skorRisiko} ({h.tingkatRisiko})
                          </span>
                          {linkedPlans.length > 0 && (
                            <span className="text-[#0B3A53] font-semibold border-l border-slate-200 pl-2">
                              Terkait: {linkedPlans.map((p) => `${p.nomorUsulan} (${p.statusPengajuan})`).join(', ')}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-slate-800">{h.aktivitasPekerjaan}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-600">
                        <div>
                          <span className="font-semibold text-slate-700">Bahaya & Risiko:</span> {h.sumberBahaya} —{' '}
                          {h.risikoDampak}
                        </div>
                        <div>
                          <span className="font-semibold text-slate-700">Pengendalian Tambahan:</span>{' '}
                          {h.rencanaPengendalian}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Eksisting: {h.hierarkiPengendalian} (Residual {h.residualSkor} — {h.residualTingkat}) • PIC:{' '}
                        {h.picPengendalian}
                      </div>
                    </div>
                  </div>
                </label>
              );
            })
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600">
            {selectedRecords.length} item IBPR dipilih
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={selectedRecords.length === 0}
              onClick={() => {
                onConfirm(selectedRecords);
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
            >
              Terapkan {selectedRecords.length} Data IBPR ke Form Rencana
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PlanDetailModalProps {
  plan: InvestmentPlan | null;
  realizations: InvestmentRealization[];
  canVerify: boolean;
  isInvestmentEvaluator: boolean;
  isInvestmentApprover: boolean;
  canEdit: boolean;
  actorName: string;
  onClose: () => void;
  onEditPlan: (plan: InvestmentPlan) => void;
  onStartRealization: (plan: InvestmentPlan) => void;
  onUpdatePlanStatus: (
    plan: InvestmentPlan,
    newStatus: InvestmentPlanStatus,
    approvedBudget: number,
    evaluationNote: string
  ) => Promise<void>;
}

export function PlanDetailModal({
  plan,
  realizations,
  isInvestmentEvaluator,
  isInvestmentApprover,
  canEdit,
  onClose,
  onEditPlan,
  onStartRealization,
  onUpdatePlanStatus,
}: PlanDetailModalProps) {
  const [statusInput, setStatusInput] = useState<InvestmentPlanStatus>(plan?.statusPengajuan || 'Dalam evaluasi');
  const [approvedBudgetInput, setApprovedBudgetInput] = useState<number>(
    plan ? plan.anggaranDisetujui || plan.totalEstimasiAnggaran : 0
  );
  const [evalNote, setEvalNote] = useState<string>(plan?.catatanEvaluasi || '');
  const [savingStatus, setSavingStatus] = useState(false);

  if (!plan) return null;

  const progress = computePlanRealizationProgress(plan, realizations);
  const linkedReals = realizations.filter((r) => r.rencanaId === plan.id);
  const canStartRealization =
    canEdit &&
    (plan.statusPengajuan === 'Disetujui' ||
      (plan.statusPengajuan === 'Direalisasikan' && progress.sisaAnggaran > 0));

  const evaluatorStatuses: InvestmentPlanStatus[] = ['Dalam evaluasi', 'Direkomendasikan'];
  const approverStatuses: InvestmentPlanStatus[] = [
    'Dalam evaluasi',
    'Direkomendasikan',
    'Disetujui',
    'Ditolak',
    'Ditunda',
  ];
  const availableStatuses = isInvestmentApprover
    ? approverStatuses
    : isInvestmentEvaluator
    ? evaluatorStatuses
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-bold text-[#0B3A53]">{plan.nomorUsulan}</span>
              <span>•</span>
              <span>Tahun Rencana {plan.tahunRencana}</span>
              <span>•</span>
              <span className={planStatusColorClass(plan.statusPengajuan)}>{plan.statusPengajuan}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">{plan.namaProgram}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportInvestmentPlanPdf(plan, realizations)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Tutup detail rencana"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Estimasi Usulan</p>
              <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                {formatRupiah(plan.totalEstimasiAnggaran)}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Anggaran Disetujui</p>
              <p className="text-sm font-bold text-[#0B3A53] tabular-nums mt-0.5">
                {formatRupiah(plan.anggaranDisetujui)}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Komitmen PO/SPK</p>
              <p className="text-sm font-bold text-slate-800 tabular-nums mt-0.5">
                {formatRupiah(progress.totalKomitmenPoSpk)}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Realisasi Aktual</p>
              <p className="text-sm font-bold text-[#15803D] tabular-nums mt-0.5">
                {formatRupiah(progress.totalPembayaranAktual || progress.totalTransaksiRealisasi)}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Sisa Anggaran ({progress.persentaseRealisasi}%)</p>
              <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                {formatRupiah(progress.sisaAnggaran)}
              </p>
            </div>
          </div>

          {/* Identity & Justifikasi */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2">
              <h4 className="font-bold text-[#0B3A53]">Identitas & Dasar Pengajuan</h4>
              <p><span className="text-slate-500">Unit Pengusul:</span> <strong>{plan.namaBagian}</strong> ({plan.namaArea})</p>
              <p><span className="text-slate-500">Kategori:</span> {plan.kategoriInvestasi}</p>
              <p><span className="text-slate-500">Pengusul / PIC:</span> {plan.namaPengusul} / {plan.penanggungJawab}</p>
              <p><span className="text-slate-500">Sumber Kebutuhan:</span> <strong>{plan.sumberKebutuhan}</strong></p>
              <p><span className="text-slate-500">Prioritas / Target:</span> {plan.prioritasPengajuan} • {plan.targetPenyelesaian}</p>
              <p><span className="text-slate-500">Tingkat Risiko Terkait:</span> {plan.tingkatRisikoTerkait || '-'}</p>
            </div>
            <div className="border border-slate-200 rounded-xl p-4 space-y-2">
              <h4 className="font-bold text-[#0B3A53]">Justifikasi K3</h4>
              <p><span className="font-semibold text-slate-700">Latar Belakang:</span> {plan.latarBelakang}</p>
              <p><span className="font-semibold text-slate-700">Risiko Dikendalikan:</span> {plan.risikoDikendalikan}</p>
              <p><span className="font-semibold text-slate-700">Manfaat Diharapkan:</span> {plan.manfaatDiharapkan}</p>
              <p><span className="font-semibold text-slate-700">Dampak Jika Ditunda:</span> {plan.dampakTidakDilaksanakan}</p>
            </div>
          </div>

          {/* IBPR Traceability */}
          {plan.ibprSnapshots && plan.ibprSnapshots.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-4 space-y-2">
              <h4 className="text-xs font-bold text-[#0B3A53] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Ketertelusuran Database IBPR / HIRADC ({plan.ibprSnapshots.length} item)
              </h4>
              <div className="space-y-2">
                {plan.ibprSnapshots.map((snap) => (
                  <div key={snap.hiradcId} className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#0B3A53]">
                      <span>{snap.nomorDokumen} — {snap.aktivitasPekerjaan}</span>
                      <span className="text-red-700">
                        L{snap.likelihood} × S{snap.severity} = {snap.skorRisiko} ({snap.tingkatRisiko})
                      </span>
                    </div>
                    <p className="text-slate-600">
                      <strong>Bahaya & Risiko:</strong> {snap.sumberBahaya} — {snap.risikoDampak}
                    </p>
                    <p className="text-slate-600">
                      <strong>Rekomendasi Pengendalian:</strong> {snap.rekomendasiTambahan}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rincian Rencana Biaya */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#0B3A53]">
              Rincian Rencana Kebutuhan & Estimasi Biaya
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Barang / Jasa</th>
                    <th className="px-3 py-2">Spesifikasi Teknis</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Est. Harga Satuan</th>
                    <th className="px-3 py-2 text-right">Total Estimasi</th>
                    <th className="px-3 py-2">Target Waktu</th>
                    <th className="px-3 py-2">Prioritas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {plan.rincianRencana.map((item, idx) => (
                    <tr key={`${item.namaBarang}-${idx}`}>
                      <td className="px-3 py-2 font-medium text-slate-900">{item.namaBarang}</td>
                      <td className="px-3 py-2 text-slate-600">{item.spesifikasiTeknis}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {item.jumlah} {item.satuan}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(item.estimasiHargaSatuan)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatRupiah(item.totalEstimasiBiaya)}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{item.targetWaktuPengadaan}</td>
                      <td className="px-3 py-2 text-slate-700">{item.prioritasKebutuhan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Linked Realizations */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-2">
            <h4 className="text-xs font-bold text-[#0B3A53]">
              Riwayat Realisasi Terhubung ({linkedReals.length})
            </h4>
            {linkedReals.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada transaksi realisasi untuk usulan ini.</p>
            ) : (
              <div className="space-y-2">
                {linkedReals.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#0B3A53]">{r.nomorTransaksi}</span>
                      <span className="text-slate-400 mx-1.5">•</span>
                      <span>{r.tanggalTransaksi}</span>
                      <span className="text-slate-400 mx-1.5">•</span>
                      <span className={realizationStatusColorClass(r.statusTransaksi)}>{r.statusTransaksi}</span>
                    </div>
                    <div className="font-semibold tabular-nums text-slate-800">
                      Total: {formatRupiah(r.totalTransaksi)} • Dibayar: {formatRupiah(r.nilaiPembayaran)} ({r.statusPembayaran})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Evaluasi & Persetujuan Panel */}
          {availableStatuses.length > 0 && plan.statusPengajuan !== 'Direalisasikan' && (
            <div className="border border-sky-200 bg-sky-50/50 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-[#0B3A53]">
                Evaluasi & Persetujuan Usulan Rencana K3
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Keputusan Status</label>
                  <select
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value as InvestmentPlanStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {availableStatuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                {isInvestmentApprover && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Anggaran Disetujui (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={approvedBudgetInput}
                      onChange={(e) => setApprovedBudgetInput(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                    />
                  </div>
                )}
                <div className={isInvestmentApprover ? '' : 'md:col-span-2'}>
                  <label className="block font-semibold text-slate-700 mb-1">Catatan Evaluasi / Persetujuan</label>
                  <input
                    type="text"
                    value={evalNote}
                    onChange={(e) => setEvalNote(e.target.value)}
                    placeholder="Contoh: Disetujui dalam RKAP K3 Triwulan I..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={async () => {
                    setSavingStatus(true);
                    try {
                      await onUpdatePlanStatus(
                        plan,
                        statusInput,
                        statusInput === 'Disetujui'
                          ? approvedBudgetInput || plan.totalEstimasiAnggaran
                          : plan.anggaranDisetujui,
                        evalNote
                      );
                      onClose();
                    } finally {
                      setSavingStatus(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3A53] text-white text-xs font-semibold hover:bg-[#092e42] disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {savingStatus ? 'Menyimpan...' : 'Simpan Keputusan Evaluasi'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {canEdit && plan.statusPengajuan !== 'Direalisasikan' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditPlan(plan);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Edit Rencana
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {canStartRealization && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartRealization(plan);
                }}
                className="px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800"
              >
                INPUT REALISASI
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RealizationDetailModalProps {
  realization: InvestmentRealization | null;
  linkedPlan: InvestmentPlan | null;
  canEdit: boolean;
  canVerify: boolean;
  isFinanceUnitHead: boolean;
  onClose: () => void;
  onEdit: (real: InvestmentRealization) => void;
  onVerifyTransaction: (real: InvestmentRealization) => Promise<void>;
}

export function RealizationDetailModal({
  realization,
  linkedPlan,
  canEdit,
  canVerify,
  isFinanceUnitHead,
  onClose,
  onEdit,
  onVerifyTransaction,
}: RealizationDetailModalProps) {
  const [previewDoc, setPreviewDoc] = useState<InvestmentDocumentAttachment | null>(null);
  const [verifying, setVerifying] = useState(false);

  if (!realization) return null;

  const canVerifyThis =
    (canVerify || isFinanceUnitHead) && realization.statusTransaksi === 'Tercatat';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-bold text-[#0B3A53]">{realization.nomorTransaksi}</span>
              <span>•</span>
              <span>TA {realization.tahunAnggaran}</span>
              <span>•</span>
              <span>{realization.tanggalTransaksi}</span>
              <span>•</span>
              <span className={realizationStatusColorClass(realization.statusTransaksi)}>
                {realization.statusTransaksi}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">{realization.namaProgram}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportInvestmentRealizationPdf(realization, linkedPlan)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Tutup detail realisasi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Payment & Commitment Breakdown */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Total Nilai Transaksi</p>
              <p className="text-sm font-bold text-[#0B3A53] tabular-nums mt-0.5">
                {formatRupiah(realization.totalTransaksi)}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Komitmen PO / SPK</p>
              <p className="text-sm font-bold text-slate-800 tabular-nums mt-0.5">
                {formatRupiah(realization.nilaiKomitmenPengadaan)}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Barang Diterima (BAST)</p>
              <p className="text-sm font-bold text-slate-800 tabular-nums mt-0.5">
                {formatRupiah(realization.nilaiBarangDiterima)}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-[11px] text-slate-500">Pembayaran Aktual ({realization.statusPembayaran})</p>
              <p className="text-sm font-bold text-[#15803D] tabular-nums mt-0.5">
                {formatRupiah(realization.nilaiPembayaran)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
              <h4 className="font-bold text-[#0B3A53] mb-1">Identitas & Referensi</h4>
              <p><span className="text-slate-500">Unit Kerja:</span> <strong>{realization.namaBagian}</strong> ({realization.namaArea})</p>
              <p><span className="text-slate-500">Kategori:</span> {realization.kategoriInvestasi}</p>
              <p><span className="text-slate-500">Penanggung Jawab:</span> {realization.penanggungJawab}</p>
              <p><span className="text-slate-500">Referensi Usulan:</span> {realization.nomorUsulanRef || 'Tanpa Usulan Rencana'}</p>
              <p><span className="text-slate-500">Referensi IBPR:</span> {(realization.nomorIbprRefs || []).join(', ') || '-'}</p>
            </div>
            <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
              <h4 className="font-bold text-[#0B3A53] mb-1">Informasi Pengadaan & Pembayaran</h4>
              <p><span className="text-slate-500">Sumber Anggaran:</span> {realization.sumberAnggaran}</p>
              <p><span className="text-slate-500">Nomor PO / SPK:</span> {realization.nomorPoSpk || '-'}</p>
              <p><span className="text-slate-500">Nama Penyedia:</span> {realization.namaPenyedia || '-'}</p>
              <p><span className="text-slate-500">No. Invoice / Kuitansi:</span> {realization.nomorInvoice || '-'}</p>
              <p><span className="text-slate-500">Status Penerimaan:</span> {realization.statusPenerimaan} • <span className="text-slate-500">Tgl Bayar:</span> {realization.tanggalPembayaran || '-'}</p>
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#0B3A53]">
              Rincian Barang / Jasa Realisasi
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Nama Barang / Jasa</th>
                    <th className="px-3 py-2">Spesifikasi</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Harga Satuan</th>
                    <th className="px-3 py-2 text-right">Subtotal</th>
                    <th className="px-3 py-2 text-right">Pajak</th>
                    <th className="px-3 py-2 text-right">Total Biaya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {realization.rincianBarang.map((item, idx) => (
                    <tr key={`${item.namaBarang}-${idx}`}>
                      <td className="px-3 py-2 font-medium text-slate-900">{item.namaBarang}</td>
                      <td className="px-3 py-2 text-slate-600">{item.spesifikasi || '-'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {item.jumlah} {item.satuan}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(item.hargaSatuan)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(item.subtotal)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {item.pajakPersen}% ({formatRupiah(item.pajakNominal)})
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatRupiah(item.totalBiaya)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200 text-xs">
                  <tr>
                    <td colSpan={6} className="px-3 py-1.5 text-right text-slate-600">
                      Subtotal + Pajak + Biaya Tambahan ({formatRupiah(realization.biayaTambahan)}):
                    </td>
                    <td className="px-3 py-1.5 text-right font-bold text-[#0B3A53] tabular-nums">
                      {formatRupiah(realization.totalTransaksi)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Digital Docs */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
            <h4 className="text-xs font-bold text-[#0B3A53]">
              Dokumen Digital Terlampir ({realization.dokumenDigital.length})
            </h4>
            {realization.dokumenDigital.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada dokumen digital yang diunggah untuk transaksi ini.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {realization.dokumenDigital.map((doc) => (
                  <div
                    key={doc.id}
                    className="border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2 bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#0B3A53]">{doc.jenis}</p>
                      <p className="text-xs text-slate-700 truncate">{doc.namaFile}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        title="Lihat Dokumen"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={doc.dataUrl}
                        download={doc.namaFile}
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        title="Unduh Dokumen"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {previewDoc && (
            <div className="border border-slate-300 rounded-xl p-3 bg-slate-100 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#0B3A53]">
                  Pratinjau: {previewDoc.jenis} — {previewDoc.namaFile}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="text-slate-600 hover:text-slate-900 font-semibold"
                >
                  Tutup Pratinjau
                </button>
              </div>
              {previewDoc.mimeType.startsWith('image/') ? (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.namaFile}
                  className="max-h-96 mx-auto rounded border border-slate-200 bg-white object-contain"
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded p-4 text-center text-xs text-slate-600 space-y-2">
                  <FileText className="w-8 h-8 text-[#0B3A53] mx-auto" />
                  <p>Dokumen {previewDoc.namaFile} siap diunduh.</p>
                  <a
                    href={previewDoc.dataUrl}
                    download={previewDoc.namaFile}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3A53] text-white font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh Dokumen
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(realization);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Edit Transaksi
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {canVerifyThis && (
              <button
                type="button"
                disabled={verifying}
                onClick={async () => {
                  setVerifying(true);
                  try {
                    await onVerifyTransaction(realization);
                    onClose();
                  } finally {
                    setVerifying(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {verifying ? 'Memverifikasi...' : 'Verifikasi Transaksi'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
