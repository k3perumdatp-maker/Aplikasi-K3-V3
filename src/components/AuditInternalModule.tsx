import { APP_CONFIG } from '../config/appConfig';
import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { SMK3_CROSS_MAPPING_MATRIX } from '../data/masterDataSeed';
import type {
  AuditChecklistItem,
  AuditRequirementCategory,
  CorrectiveAction,
  InternalAuditRecord,
  MasterDataBundle,
  Smk3Document,
} from '../types/k3';
import {
  exportInternalAuditConsolidatedExcel,
  exportInternalAuditDetailPdf,
  exportSingleModulePdf,
} from '../utils/exportUtils';
import {
  AUDIT_CATEGORIES,
  AUDIT_INSPECTION_METHODS,
  AUDIT_STANDARD_OPTIONS,
  computePortfolioAuditAnalytics,
  createInitialChecklist,
  normalizeAuditRecordItems,
  summarizeChecklist,
} from './audit/AuditHelpers';
import { AuditReportView } from './audit/AuditReportView';

interface AuditInternalModuleProps {
  audits: InternalAuditRecord[];
  masterData: MasterDataBundle;
  smk3Documents?: Smk3Document[];
  correctiveActions?: CorrectiveAction[];
  canVerify: boolean;
  canEdit: boolean;
  isAdmin: boolean;
  actorName: string;
  onCreate: (
    data: Omit<InternalAuditRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdate: (
    id: string,
    data: Omit<InternalAuditRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onEscalateToCapa: (
    draft: Omit<CorrectiveAction, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
}

type AuditWorkspaceTab = 'kertas_kerja' | 'pemetaan' | 'rekap' | 'gap_analysis' | 'laporan';

function categoryBadgeStyle(cat?: AuditRequirementCategory) {
  if (cat === 'Regulasi') return 'border-sky-200 bg-sky-50 text-sky-900';
  if (cat === 'Ketentuan Internal') return 'border-emerald-200 bg-emerald-50 text-emerald-900';
  return 'border-slate-200 bg-slate-100 text-slate-800';
}

function resultBadgeStyle(hasil: AuditChecklistItem['hasil']) {
  if (hasil === 'Sesuai') return 'text-emerald-700';
  if (hasil === 'Major') return 'text-red-700';
  if (hasil === 'Minor') return 'text-amber-700';
  return 'text-sky-700';
}

export function AuditInternalModule({
  audits,
  masterData,
  smk3Documents = [],
  correctiveActions = [],
  canVerify,
  canEdit,
  isAdmin,
  actorName,
  onCreate,
  onUpdate,
  onDelete,
  onEscalateToCapa,
}: AuditInternalModuleProps) {
  const [activeTab, setActiveTab] = useState<AuditWorkspaceTab>('kertas_kerja');
  const [showForm, setShowForm] = useState(false);
  const [activeAudit, setActiveAudit] = useState<InternalAuditRecord | null>(null);
  const [reportAuditId, setReportAuditId] = useState<string>('');
  const [filterStandard, setFilterStandard] = useState<'ALL' | InternalAuditRecord['standar']>('ALL');
  const [saving, setSaving] = useState(false);

  // Create form state
  const [standar, setStandar] = useState<InternalAuditRecord['standar']>('Terpadu (PP 50/2012 & ISO 45001:2018)');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [kodeBagian, setKodeBagian] = useState(masterData.bagian[0]?.kodeBagian || 'BG-07');
  const [auditor, setAuditor] = useState(actorName || masterData.pekerja[0]?.namaPekerja || 'Tim K3');
  const [auditee, setAuditee] = useState('Kepala Unit / Penanggung Jawab Area');
  const [statusAudit, setStatusAudit] = useState<InternalAuditRecord['statusAudit']>('Verifikasi');
  const [ringkasanTemuan, setRingkasanTemuan] = useState('');
  const [tindakanKorektif, setTindakanKorektif] = useState('');
  const [evaluasiEfektivitas, setEvaluasiEfektivitas] = useState('');
  const [catatanGapAnalysis, setCatatanGapAnalysis] = useState('');
  const [checklist, setChecklist] = useState<AuditChecklistItem[]>(() =>
    createInitialChecklist('Terpadu (PP 50/2012 & ISO 45001:2018)')
  );
  const [formCategoryFilter, setFormCategoryFilter] = useState<'ALL' | AuditRequirementCategory>('ALL');
  const [formSearch, setFormSearch] = useState('');

  // Custom criterion builder inside Create Form
  const [customKlausul, setCustomKlausul] = useState('');
  const [customKategori, setCustomKategori] = useState<AuditRequirementCategory>('Ketentuan Internal');
  const [customKriteria, setCustomKriteria] = useState('');
  const [customDasarHukum, setCustomDasarHukum] = useState('');
  const [customRefSilang, setCustomRefSilang] = useState('');
  const [customMetode, setCustomMetode] = useState<string>('Tinjauan Dokumen');

  // Mapping tab filters
  const [mapCategoryFilter, setMapCategoryFilter] = useState<'ALL' | AuditRequirementCategory>('ALL');
  const [mapSearch, setMapSearch] = useState('');

  // Gap analysis filters
  const [gapSeverityFilter, setGapSeverityFilter] = useState<'ALL' | 'Major' | 'Minor' | 'OFI'>('ALL');
  const [gapCategoryFilter, setGapCategoryFilter] = useState<'ALL' | AuditRequirementCategory>('ALL');
  const [gapUnitFilter, setGapUnitFilter] = useState<string>('ALL');

  // Modal worksheet filter
  const [modalCategoryFilter, setModalCategoryFilter] = useState<'ALL' | AuditRequirementCategory>('ALL');
  const [modalOnlyGaps, setModalOnlyGaps] = useState(false);

  const analytics = useMemo(() => computePortfolioAuditAnalytics(audits), [audits]);

  const capaIndex = useMemo(() => {
    const map = new Map<string, CorrectiveAction>();
    correctiveActions.forEach((c) => {
      map.set(c.nomorCapa, c);
    });
    return map;
  }, [correctiveActions]);

  const handleStandardChange = (nextStd: InternalAuditRecord['standar']) => {
    setStandar(nextStd);
    setChecklist(createInitialChecklist(nextStd));
  };

  const formSummary = useMemo(() => summarizeChecklist(checklist), [checklist]);

  const filteredAudits = useMemo(() => {
    return audits
      .filter((a) => filterStandard === 'ALL' || a.standar === filterStandard)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [audits, filterStandard]);

  const filteredMapping = useMemo(() => {
    const q = mapSearch.trim().toLowerCase();
    return SMK3_CROSS_MAPPING_MATRIX.filter((row) => {
      if (mapCategoryFilter !== 'ALL' && row.jenisPersyaratan !== mapCategoryFilter) return false;
      if (!q) return true;
      return [
        row.domain,
        row.pp50Klausul,
        row.pp50Persyaratan,
        row.isoKlausul,
        row.isoPersyaratan,
        row.regulasiTerkait,
        row.ketentuanInternal,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [mapCategoryFilter, mapSearch]);

  const filteredGaps = useMemo(() => {
    return analytics.gaps.filter((g) => {
      if (gapSeverityFilter !== 'ALL' && g.hasil !== gapSeverityFilter) return false;
      if (gapCategoryFilter !== 'ALL' && g.jenisPersyaratan !== gapCategoryFilter) return false;
      if (gapUnitFilter !== 'ALL' && g.kodeBagian !== gapUnitFilter) return false;
      return true;
    });
  }, [analytics.gaps, gapSeverityFilter, gapCategoryFilter, gapUnitFilter]);

  const handleAddCustomCriterion = () => {
    if (!customKlausul.trim() || !customKriteria.trim()) return;
    if (checklist.length >= 80) return;
    const item: AuditChecklistItem = {
      klausul: customKlausul.trim(),
      elemen:
        customKategori === 'Ketentuan Internal'
          ? 'Ketentuan Internal Perusahaan'
          : customKategori === 'Regulasi'
            ? 'Persyaratan Regulasi K3'
            : 'Persyaratan Standar ISO 45001:2018',
      jenisPersyaratan: customKategori,
      dasarHukum: customDasarHukum.trim() || `Kebijakan & SOP K3 ${APP_CONFIG.defaultCompanyName}`,
      referensiSilang: customRefSilang.trim() || '-',
      metodePemeriksaan: customMetode,
      kriteria: customKriteria.trim(),
      hasil: 'Sesuai',
      buktiObjektif: '',
      catatan: '',
      temuan: '',
      pic: '',
      tindakLanjut: '',
      targetSelesai: '',
      capaNomor: '',
    };
    setChecklist((prev) => [...prev, item]);
    setCustomKlausul('');
    setCustomKriteria('');
    setCustomDasarHukum('');
    setCustomRefSilang('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const bag = masterData.bagian.find((b) => b.kodeBagian === kodeBagian);
      const seq = String(audits.length + 1).padStart(2, '0');
      const codeTag =
        standar === 'PP No. 50 Tahun 2012'
          ? 'PP50'
          : standar === 'ISO 45001:2018'
            ? 'ISO45001'
            : 'SMK3';
      await onCreate({
        nomorAudit: `AUD/DEM/${codeTag}/${tanggal.slice(0, 4)}/${seq}`,
        standar,
        tanggal,
        kodeBagian,
        namaBagian: bag?.namaBagian || kodeBagian,
        auditor: auditor.trim(),
        auditee: auditee.trim(),
        ...formSummary,
        ringkasanTemuan: ringkasanTemuan.trim() || undefined,
        tindakanKorektif: tindakanKorektif.trim() || undefined,
        evaluasiEfektivitas: evaluasiEfektivitas.trim() || undefined,
        catatanGapAnalysis: catatanGapAnalysis.trim() || undefined,
        statusAudit,
        checklistAudit: checklist,
      });
      setShowForm(false);
      setRingkasanTemuan('');
      setTindakanKorektif('');
      setEvaluasiEfektivitas('');
      setCatatanGapAnalysis('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!activeAudit) return;
    setSaving(true);
    try {
      const summary = summarizeChecklist(activeAudit.checklistAudit);
      await onUpdate(activeAudit.id, {
        nomorAudit: activeAudit.nomorAudit,
        standar: activeAudit.standar,
        tanggal: activeAudit.tanggal,
        kodeBagian: activeAudit.kodeBagian,
        namaBagian: activeAudit.namaBagian,
        auditor: activeAudit.auditor,
        auditee: activeAudit.auditee,
        ...summary,
        ringkasanTemuan: activeAudit.ringkasanTemuan,
        tindakanKorektif: activeAudit.tindakanKorektif,
        evaluasiEfektivitas: activeAudit.evaluasiEfektivitas,
        catatanGapAnalysis: activeAudit.catatanGapAnalysis,
        statusAudit: activeAudit.statusAudit,
        checklistAudit: activeAudit.checklistAudit,
      });
      setActiveAudit(null);
    } finally {
      setSaving(false);
    }
  };

  const handleEscalateCriterionToCapa = async (
    audit: InternalAuditRecord,
    item: AuditChecklistItem,
    itemIndex: number
  ) => {
    const cleanClause = item.klausul.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 18);
    const capaNo = item.capaNomor || `CAPA-${audit.id}-${cleanClause}`;
    await onEscalateToCapa({
      nomorCapa: capaNo,
      sumberModul: 'Audit',
      referensiNomor: `${audit.nomorAudit} (${item.klausul})`,
      tanggalIdentifikasi: audit.tanggal,
      kodeBagian: audit.kodeBagian,
      namaBagian: audit.namaBagian,
      kodeArea: 'AR-01',
      namaArea: audit.namaBagian,
      deskripsiTemuan: `[${item.jenisPersyaratan || 'SMK3'} · ${item.klausul}] ${item.temuan || item.catatan || item.kriteria}`.slice(0, 950),
      tingkatRisiko: item.hasil === 'Major' ? 'High (Tinggi)' : 'Medium (Sedang)',
      tahap: 'Penugasan PIC',
      picNama: item.pic || audit.auditee,
      targetSelesai:
        item.targetSelesai || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      rencanaPerbaikan: item.tindakLanjut || audit.tindakanKorektif,
      riwayat: [
        {
          tanggal: audit.tanggal,
          tahap: 'Identifikasi',
          aktor: audit.auditor,
          catatan: `Temuan Audit ${audit.nomorAudit} Klausul ${item.klausul}`,
        },
      ],
    });

    if (canVerify) {
      const normalizedItems = normalizeAuditRecordItems(audit);
      const updatedItems = normalizedItems.map((c, idx) =>
        idx === itemIndex ? { ...c, capaNomor: capaNo } : c
      );
      const summary = summarizeChecklist(updatedItems);
      await onUpdate(audit.id, {
        nomorAudit: audit.nomorAudit,
        standar: audit.standar,
        tanggal: audit.tanggal,
        kodeBagian: audit.kodeBagian,
        namaBagian: audit.namaBagian,
        auditor: audit.auditor,
        auditee: audit.auditee,
        ...summary,
        ringkasanTemuan: audit.ringkasanTemuan,
        tindakanKorektif: audit.tindakanKorektif,
        evaluasiEfektivitas: audit.evaluasiEfektivitas,
        catatanGapAnalysis: audit.catatanGapAnalysis,
        statusAudit: audit.statusAudit,
        checklistAudit: updatedItems,
      });
      if (activeAudit && activeAudit.id === audit.id) {
        setActiveAudit({ ...activeAudit, checklistAudit: updatedItems });
      }
    }
  };

  const handleExportConsolidatedExcel = () => {
    exportInternalAuditConsolidatedExcel(
      filteredAudits,
      SMK3_CROSS_MAPPING_MATRIX,
      analytics.normalizedByAuditId
    );
  };

  const handleExportSummaryPdf = () => {
    exportSingleModulePdf(
      'Laporan_Audit_Internal_SMK3.pdf',
      'Laporan Evaluasi & Audit Internal SMK3 (PP 50/2012 & ISO 45001:2018)',
      APP_CONFIG.appName,
      [
        'No Audit',
        'Standar',
        'Tanggal',
        'Unit Kerja',
        'Auditor',
        'Auditee',
        'Skor (%)',
        'Sesuai',
        'Minor',
        'Major',
        'OFI',
        'Status',
      ],
      filteredAudits.map((a) => {
        const items = analytics.normalizedByAuditId.get(a.id) || a.checklistAudit;
        return [
          a.nomorAudit,
          a.standar,
          a.tanggal,
          a.namaBagian,
          a.auditor,
          a.auditee,
          a.skorKepatuhan,
          a.jumlahSesuai,
          a.jumlahMinor,
          a.jumlahMajor,
          items.filter((i) => i.hasil === 'OFI').length,
          a.statusAudit,
        ];
      })
    );
  };

  const regulasiStat = analytics.categoryStats.find((c) => c.category === 'Regulasi');
  const standarStat = analytics.categoryStats.find((c) => c.category === 'Standar');
  const internalStat = analytics.categoryStats.find((c) => c.category === 'Ketentuan Internal');

  return (
    <div className="space-y-5">
      {/* Header & Primary Export/Create Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 no-print">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">
            Evaluasi &amp; Audit Internal SMK3 (PP No. 50/2012 &amp; ISO 45001:2018)
          </h2>
          <p className="text-xs text-slate-500">
            Pemetaan persyaratan regulasi, standar internasional, dan ketentuan internal perusahaan beserta rekap pemenuhan, gap analysis, dan laporan audit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportConsolidatedExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel 5-Sheet
          </button>
          <button
            type="button"
            onClick={handleExportSummaryPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-red-700" /> Ringkasan PDF
          </button>
          {canVerify && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('kertas_kerja');
                setShowForm((s) => !s);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Tutup Form Audit' : 'Buat Audit Internal Baru'}
            </button>
          )}
        </div>
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Kepatuhan Keseluruhan</p>
          <p className="text-xl font-bold text-[#0B3A53] mt-1 tabular-nums">
            {analytics.overallCompliance}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {analytics.totalSesuai} dari {analytics.totalKriteria} kriteria ({analytics.totalAudit} audit)
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Pemenuhan Regulasi (PP 50/Permenaker)</p>
          <p className="text-xl font-bold text-sky-800 mt-1 tabular-nums">
            {regulasiStat?.persen ?? 0}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {regulasiStat?.sesuai ?? 0}/{regulasiStat?.total ?? 0} sesuai · {(regulasiStat?.minor ?? 0) + (regulasiStat?.major ?? 0)} temuan
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Standar ISO 45001 &amp; Ketentuan Internal</p>
          <p className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
            {standarStat?.persen ?? 0}% / {internalStat?.persen ?? 0}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Standar ({standarStat?.total ?? 0}) · Internal ({internalStat?.total ?? 0})
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Gap &amp; Ketidaksesuaian Aktif</p>
          <p className="text-xl font-bold text-amber-700 mt-1 tabular-nums">
            {analytics.totalMajor + analytics.totalMinor + analytics.totalOfi}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {analytics.totalMajor} Major · {analytics.totalMinor} Minor · {analytics.totalOfi} OFI
          </p>
        </div>
      </div>

      {/* Workspace Navigation Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex items-center gap-1 overflow-x-auto no-print text-xs">
        {(
          [
            ['kertas_kerja', 'Kertas Kerja & Daftar Audit', ClipboardCheck],
            ['pemetaan', 'Pemetaan PP 50/2012 & ISO 45001:2018', GitCompare],
            ['rekap', 'Rekap Pemenuhan', BarChart3],
            ['gap_analysis', `Gap Analysis (${analytics.gaps.length})`, AlertTriangle],
            ['laporan', 'Laporan Hasil Audit', FileText],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === id
                ? 'bg-[#0B3A53] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: KERTAS KERJA & DAFTAR AUDIT */}
      {activeTab === 'kertas_kerja' && (
        <div className="space-y-4">
          {showForm && canVerify && (
            <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0B3A53] flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-emerald-700" /> Kertas Kerja Audit Internal SMK3
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Lengkapi metode pemeriksaan, bukti objektif, status pemenuhan, temuan, PIC, dan rencana tindak lanjut per kriteria.
                  </p>
                </div>
                <span className="font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                  Skor Sementara: {formSummary.skorKepatuhan}% ({formSummary.jumlahSesuai} Sesuai · {formSummary.jumlahMinor} Minor · {formSummary.jumlahMajor} Major · {formSummary.jumlahOfi} OFI)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Standar Acuan Audit</span>
                  <select
                    value={standar}
                    onChange={(e) => handleStandardChange(e.target.value as InternalAuditRecord['standar'])}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    {AUDIT_STANDARD_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Tanggal Audit</span>
                  <input
                    type="date"
                    required
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Bagian / Unit Terperiksa</span>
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
                  <span className="font-semibold text-slate-700">Lead Auditor K3</span>
                  <input
                    type="text"
                    required
                    value={auditor}
                    onChange={(e) => setAuditor(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Auditee / Wakil Unit</span>
                  <input
                    type="text"
                    required
                    value={auditee}
                    onChange={(e) => setAuditee(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Status Audit</span>
                  <select
                    value={statusAudit}
                    onChange={(e) => setStatusAudit(e.target.value as InternalAuditRecord['statusAudit'])}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Verifikasi">Verifikasi</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </label>
              </div>

              {/* Filter & Search inside Worksheet */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['ALL', ...AUDIT_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFormCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        formCategoryFilter === cat
                          ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                          : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      {cat === 'ALL' ? `Semua Kriteria (${checklist.length})` : cat}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    placeholder="Cari nomor klausul / persyaratan..."
                    value={formSearch}
                    onChange={(e) => setFormSearch(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white pl-8 pr-2.5 py-1 text-[11px]"
                  />
                </div>
              </div>

              {/* Criteria Rows */}
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-[28rem] overflow-y-auto">
                {checklist.map((item, idx) => {
                  if (
                    formCategoryFilter !== 'ALL' &&
                    (item.jenisPersyaratan || 'Standar') !== formCategoryFilter
                  ) {
                    return null;
                  }
                  if (formSearch.trim()) {
                    const q = formSearch.trim().toLowerCase();
                    const hit = [item.klausul, item.kriteria, item.dasarHukum, item.referensiSilang]
                      .join(' ')
                      .toLowerCase()
                      .includes(q);
                    if (!hit) return null;
                  }

                  return (
                    <div key={`${item.klausul}-${idx}`} className="p-3.5 space-y-2.5">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono font-bold text-[#0B3A53]">{item.klausul}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded border font-medium ${categoryBadgeStyle(
                                item.jenisPersyaratan
                              )}`}
                            >
                              {item.jenisPersyaratan || 'Standar'}
                            </span>
                            <span className="text-slate-500">{item.elemen}</span>
                          </div>
                          <p className="font-medium text-slate-900">{item.kriteria}</p>
                          <p className="text-[11px] text-slate-500">
                            Acuan: {item.dasarHukum || '-'} · Pemetaan: {item.referensiSilang || '-'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {(['Sesuai', 'Minor', 'Major', 'OFI'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setChecklist((prev) =>
                                  prev.map((c, i) => (i === idx ? { ...c, hasil: opt } : c))
                                )
                              }
                              className={`px-2.5 py-1 rounded border cursor-pointer font-medium whitespace-nowrap ${
                                item.hasil === opt
                                  ? opt === 'Sesuai'
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : opt === 'Major'
                                      ? 'bg-red-700 text-white border-red-700'
                                      : opt === 'Minor'
                                        ? 'bg-amber-600 text-white border-amber-600'
                                        : 'bg-sky-700 text-white border-sky-700'
                                  : 'bg-white text-slate-600 border-slate-300'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <select
                          value={item.metodePemeriksaan || 'Tinjauan Dokumen'}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, metodePemeriksaan: e.target.value } : c
                              )
                            )
                          }
                          aria-label={`Metode pemeriksaan ${item.klausul}`}
                          className="rounded border border-slate-300 px-2.5 py-1.5 bg-white"
                        >
                          {AUDIT_INSPECTION_METHODS.map((m) => (
                            <option key={m} value={m}>
                              Metode: {m}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Bukti objektif (nomor dokumen, rekaman, hasil observasi)..."
                          value={item.buktiObjektif}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, buktiObjektif: e.target.value } : c
                              )
                            )
                          }
                          className="rounded border border-slate-300 px-2.5 py-1.5 md:col-span-2"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                        <input
                          type="text"
                          placeholder={
                            item.hasil === 'Sesuai'
                              ? 'Catatan auditor (opsional)...'
                              : 'Uraian temuan ketidaksesuaian...'
                          }
                          value={item.temuan ?? item.catatan}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx
                                  ? { ...c, temuan: e.target.value, catatan: e.target.value }
                                  : c
                              )
                            )
                          }
                          className="rounded border border-slate-300 px-2.5 py-1.5"
                        />
                        <input
                          type="text"
                          placeholder="PIC tindak lanjut..."
                          value={item.pic || ''}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, pic: e.target.value } : c))
                            )
                          }
                          className="rounded border border-slate-300 px-2.5 py-1.5"
                        />
                        <input
                          type="text"
                          placeholder="Rencana tindak lanjut / perbaikan..."
                          value={item.tindakLanjut || ''}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, tindakLanjut: e.target.value } : c
                              )
                            )
                          }
                          className="rounded border border-slate-300 px-2.5 py-1.5"
                        />
                        <input
                          type="date"
                          title="Target penyelesaian"
                          value={item.targetSelesai || ''}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, targetSelesai: e.target.value } : c
                              )
                            )
                          }
                          className="rounded border border-slate-300 px-2.5 py-1.5"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Custom Company Internal / Special Requirement */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-800">
                    Tambah Kriteria Tambahan (Ketentuan Internal Perusahaan / Regulasi Spesifik)
                  </p>
                  {smk3Documents.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const docItem = smk3Documents.find((d) => d.kodeDokumen === e.target.value);
                        if (!docItem) return;
                        setCustomKlausul(docItem.kodeDokumen);
                        setCustomKategori('Ketentuan Internal');
                        setCustomKriteria(`Kepatuhan pelaksanaan ${docItem.judul} (${docItem.revisi})`);
                        setCustomDasarHukum(`${docItem.kodeDokumen} · ${docItem.distribusiUnit}`);
                      }}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px]"
                    >
                      <option value="">Isi cepat dari Dokumen SMK3...</option>
                      {smk3Documents.map((d) => (
                        <option key={d.id} value={d.kodeDokumen}>
                          {d.kodeDokumen} — {d.judul.slice(0, 48)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
                  <input
                    type="text"
                    placeholder="No / Kode (mis. SOP-DEM-09)"
                    value={customKlausul}
                    onChange={(e) => setCustomKlausul(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <select
                    value={customKategori}
                    onChange={(e) => setCustomKategori(e.target.value as AuditRequirementCategory)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    {AUDIT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Persyaratan kriteria..."
                    value={customKriteria}
                    onChange={(e) => setCustomKriteria(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 md:col-span-2"
                  />
                  <input
                    type="text"
                    placeholder="Dasar hukum / dokumen..."
                    value={customDasarHukum}
                    onChange={(e) => setCustomDasarHukum(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    placeholder="Ref. silang PP50/ISO..."
                    value={customRefSilang}
                    onChange={(e) => setCustomRefSilang(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <div className="flex gap-1">
                    <select
                      value={customMetode}
                      onChange={(e) => setCustomMetode(e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1.5 flex-1 min-w-0"
                    >
                      {AUDIT_INSPECTION_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddCustomCriterion}
                      className="px-3 py-1.5 rounded bg-[#0B3A53] text-white font-semibold whitespace-nowrap cursor-pointer"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Ringkasan Ketidaksesuaian</span>
                  <textarea
                    rows={2}
                    value={ringkasanTemuan}
                    onChange={(e) => setRingkasanTemuan(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Tindakan Korektif Umum</span>
                  <textarea
                    rows={2}
                    value={tindakanKorektif}
                    onChange={(e) => setTindakanKorektif(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Catatan Gap Analysis</span>
                  <textarea
                    rows={2}
                    value={catatanGapAnalysis}
                    onChange={(e) => setCatatanGapAnalysis(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Evaluasi Efektivitas Tindak Lanjut</span>
                  <textarea
                    rows={2}
                    value={evaluasiEfektivitas}
                    onChange={(e) => setEvaluasiEfektivitas(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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
                  {saving ? 'Menyimpan...' : 'Simpan Hasil Audit SMK3'}
                </button>
              </div>
            </form>
          )}

          {/* Filter Standard Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap gap-2 text-xs">
            {(['ALL', ...AUDIT_STANDARD_OPTIONS] as const).map((std) => (
              <button
                key={std}
                type="button"
                onClick={() => setFilterStandard(std)}
                className={`px-3 py-1.5 rounded-lg border cursor-pointer whitespace-nowrap shrink-0 ${
                  filterStandard === std
                    ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {std === 'ALL' ? `Semua Standar (${audits.length})` : std}
              </button>
            ))}
          </div>

          {/* Audit List Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Nomor &amp; Standar Acuan</th>
                    <th className="text-left px-3 py-3 font-semibold">Unit Kerja &amp; Tim Audit</th>
                    <th className="text-center px-3 py-3 font-semibold">Skor &amp; Komposisi</th>
                    <th className="text-left px-3 py-3 font-semibold">Rekap Regulasi / Standar / Internal</th>
                    <th className="text-left px-3 py-3 font-semibold">Temuan &amp; Efektivitas</th>
                    <th className="text-left px-3 py-3 font-semibold">Status</th>
                    <th className="text-right px-4 py-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAudits.map((a) => {
                    const normItems = analytics.normalizedByAuditId.get(a.id) || a.checklistAudit;
                    const ofiCount = normItems.filter((i) => i.hasil === 'OFI').length;
                    const reg = normItems.filter((i) => (i.jenisPersyaratan || 'Standar') === 'Regulasi');
                    const std = normItems.filter((i) => (i.jenisPersyaratan || 'Standar') === 'Standar');
                    const intl = normItems.filter((i) => i.jenisPersyaratan === 'Ketentuan Internal');
                    return (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 align-top">
                          <p className="font-mono font-bold text-[#0B3A53]">{a.nomorAudit}</p>
                          <p className="text-slate-700 font-medium mt-0.5">{a.standar}</p>
                          <p className="font-mono text-slate-400 tabular-nums">{a.tanggal}</p>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <p className="font-semibold text-slate-900">{a.namaBagian}</p>
                          <p className="text-[11px] text-slate-500">Auditor: {a.auditor}</p>
                          <p className="text-[11px] text-slate-500">Auditee: {a.auditee}</p>
                        </td>
                        <td className="px-3 py-3 align-top text-center tabular-nums whitespace-nowrap">
                          <p className="text-base font-bold text-emerald-700">{a.skorKepatuhan}%</p>
                          <p className="text-[11px] text-slate-600">
                            {a.jumlahSesuai} Sesuai · {a.jumlahMinor} Minor · {a.jumlahMajor} Major
                            {ofiCount > 0 ? ` · ${ofiCount} OFI` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top tabular-nums whitespace-nowrap text-[11px] text-slate-700 space-y-0.5">
                          <p>
                            Regulasi:{' '}
                            <span className="font-semibold">
                              {reg.filter((i) => i.hasil === 'Sesuai').length}/{reg.length}
                            </span>
                          </p>
                          <p>
                            Standar:{' '}
                            <span className="font-semibold">
                              {std.filter((i) => i.hasil === 'Sesuai').length}/{std.length}
                            </span>
                          </p>
                          <p>
                            Internal:{' '}
                            <span className="font-semibold">
                              {intl.filter((i) => i.hasil === 'Sesuai').length}/{intl.length}
                            </span>
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top max-w-sm">
                          <p className="text-slate-800">
                            {a.ringkasanTemuan || 'Tidak ada ketidaksesuaian signifikan.'}
                          </p>
                          {a.evaluasiEfektivitas && (
                            <p className="text-[11px] text-emerald-700 mt-1">
                              Efektivitas: {a.evaluasiEfektivitas}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              a.statusAudit === 'Selesai' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> {a.statusAudit}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top text-right whitespace-nowrap space-y-1">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setModalCategoryFilter('ALL');
                                setModalOnlyGaps(false);
                                setActiveAudit({
                                  ...a,
                                  checklistAudit: normalizeAuditRecordItems(a),
                                });
                              }}
                              className="text-[#0B3A53] font-semibold hover:underline cursor-pointer"
                            >
                              Kertas Kerja
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReportAuditId(a.id);
                                setActiveTab('laporan');
                              }}
                              className="text-slate-600 hover:text-[#0B3A53] hover:underline cursor-pointer"
                            >
                              Laporan
                            </button>
                            {isAdmin && a.source === 'cloud' && (
                              <button
                                type="button"
                                onClick={() => onDelete(a.id)}
                                className="text-red-600 hover:text-red-800 cursor-pointer"
                                title="Hapus Audit"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => exportInternalAuditDetailPdf(a, normItems)}
                              className="text-[11px] text-red-700 hover:underline cursor-pointer"
                            >
                              Unduh PDF Detail
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredAudits.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        Belum ada catatan audit internal SMK3.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MATRIKS PEMETAAN PP 50/2012 <-> ISO 45001:2018 */}
      {activeTab === 'pemetaan' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', ...AUDIT_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMapCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg border font-medium whitespace-nowrap cursor-pointer ${
                    mapCategoryFilter === cat
                      ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat === 'ALL' ? `Semua Pemetaan (${SMK3_CROSS_MAPPING_MATRIX.length})` : cat}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari klausul PP 50, ISO 45001, Permenaker, SOP..."
                value={mapSearch}
                onChange={(e) => setMapSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5"
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Domain &amp; Sumber Utama</th>
                    <th className="text-left px-3 py-3 font-semibold">PP No. 50 Tahun 2012</th>
                    <th className="text-left px-3 py-3 font-semibold">ISO 45001:2018</th>
                    <th className="text-left px-3 py-3 font-semibold">Regulasi Terkait &amp; Ketentuan Internal</th>
                    <th className="text-left px-3 py-3 font-semibold">Metode Pemeriksaan</th>
                    <th className="text-left px-3 py-3 font-semibold">Status Audit Terkini</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMapping.map((row) => {
                    const tokens = [
                      ...row.pp50Klausul.split(/[,&\s]+/),
                      ...row.isoKlausul.split(/[,&\s()–-]+/).map((t) => `ISO ${t}`),
                      row.ketentuanInternal.split(' ')[0],
                    ].filter((t) => t.length >= 3);
                    const matchedEval = audits.flatMap((a) =>
                      (analytics.normalizedByAuditId.get(a.id) || a.checklistAudit)
                        .filter((c) => tokens.some((tok) => c.klausul === tok || c.klausul.includes(tok)))
                        .map((c) => ({ audit: a.nomorAudit, hasil: c.hasil, klausul: c.klausul }))
                    );
                    const hasGap = matchedEval.some((m) => m.hasil !== 'Sesuai');
                    return (
                      <tr key={row.id} className="align-top hover:bg-slate-50">
                        <td className="px-4 py-3 min-w-[180px]">
                          <p className="font-bold text-[#0B3A53]">{row.domain}</p>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded border text-[11px] font-medium ${categoryBadgeStyle(
                              row.jenisPersyaratan
                            )}`}
                          >
                            {row.jenisPersyaratan}
                          </span>
                        </td>
                        <td className="px-3 py-3 min-w-[210px]">
                          <p className="font-mono font-bold text-sky-900">Kriteria {row.pp50Klausul}</p>
                          <p className="text-slate-700 mt-0.5">{row.pp50Persyaratan}</p>
                        </td>
                        <td className="px-3 py-3 min-w-[210px]">
                          <p className="font-mono font-bold text-emerald-800">Klausul {row.isoKlausul}</p>
                          <p className="text-slate-700 mt-0.5">{row.isoPersyaratan}</p>
                        </td>
                        <td className="px-3 py-3 min-w-[230px] space-y-1">
                          <p className="text-slate-800">
                            <span className="font-semibold text-sky-900">Regulasi:</span> {row.regulasiTerkait}
                          </p>
                          <p className="text-slate-700">
                            <span className="font-semibold text-emerald-800">Internal:</span> {row.ketentuanInternal}
                          </p>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700">
                          {row.metodePemeriksaan}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {matchedEval.length === 0 ? (
                            <span className="text-slate-400">Belum diaudit</span>
                          ) : hasGap ? (
                            <div className="space-y-0.5">
                              <span className="font-bold text-amber-700">Perlu Tindak Lanjut</span>
                              <p className="text-[11px] text-slate-500">
                                {matchedEval.filter((m) => m.hasil !== 'Sesuai').map((m) => `${m.klausul}: ${m.hasil}`).join(' · ')}
                              </p>
                            </div>
                          ) : (
                            <span className="font-semibold text-emerald-700">
                              Terpenuhi ({matchedEval.length} evaluasi)
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredMapping.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Tidak ada pemetaan klausul yang cocok dengan filter pencarian.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REKAP PEMENUHAN */}
      {activeTab === 'rekap' && (
        <div className="space-y-5">
          {/* Category Comparison Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Rekap Pemenuhan Berdasarkan Kategori Persyaratan (Regulasi · Standar · Ketentuan Internal)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Memisahkan kepatuhan hukum wajib (PP 50/2012 &amp; Permenaker), standar sistem manajemen ISO 45001:2018, serta prosedur internal PT Contoh Nusantara.
              </p>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Kategori Persyaratan</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Total Kriteria</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Sesuai</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Minor</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Major</th>
                    <th className="text-right px-3 py-2.5 font-semibold">OFI</th>
                    <th className="text-left px-4 py-2.5 font-semibold w-52">Persentase Pemenuhan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {analytics.categoryStats.map((row) => (
                    <tr key={row.category}>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-medium ${categoryBadgeStyle(
                            row.category
                          )}`}
                        >
                          {row.category}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">{row.total}</td>
                      <td className="px-3 py-3 text-right font-semibold text-emerald-700">{row.sesuai}</td>
                      <td className="px-3 py-3 text-right text-amber-700">{row.minor}</td>
                      <td className="px-3 py-3 text-right text-red-700">{row.major}</td>
                      <td className="px-3 py-3 text-right text-sky-700">{row.ofi}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.persen >= 90
                                  ? 'bg-emerald-600'
                                  : row.persen >= 75
                                    ? 'bg-amber-500'
                                    : 'bg-red-600'
                              }`}
                              style={{ width: `${row.persen}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-900 w-12 text-right">{row.persen}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Element/Clause Breakdown */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Pemenuhan per Elemen PP 50/2012 &amp; Klausul ISO 45001:2018
              </h3>
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto text-xs">
                {analytics.elementStats.map((el) => (
                  <div key={el.elemen} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{el.elemen}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {el.sesuai}/{el.total} sesuai · {el.gap} gap
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 w-36">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0B3A53] rounded-full"
                          style={{ width: `${el.persen}%` }}
                        />
                      </div>
                      <span className="font-bold tabular-nums w-11 text-right">{el.persen}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Unit Kerja Compliance */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Rekap Pemenuhan per Unit Kerja / Bagian
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Unit Kerja</th>
                      <th className="text-right px-2.5 py-2 font-semibold">Audit</th>
                      <th className="text-right px-2.5 py-2 font-semibold">Sesuai</th>
                      <th className="text-right px-2.5 py-2 font-semibold">Gap</th>
                      <th className="text-right px-3 py-2 font-semibold">Skor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {analytics.unitStats.map((u) => (
                      <tr key={u.kodeBagian}>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{u.namaBagian}</td>
                        <td className="px-2.5 py-2.5 text-right">{u.totalAudit}</td>
                        <td className="px-2.5 py-2.5 text-right text-emerald-700 font-semibold">
                          {u.sesuai}/{u.totalKriteria}
                        </td>
                        <td className="px-2.5 py-2.5 text-right text-amber-700">
                          {u.minor + u.major + u.ofi}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-[#0B3A53]">{u.persen}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GAP ANALYSIS & TINDAK LANJUT */}
      {activeTab === 'gap_analysis' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={gapSeverityFilter}
                onChange={(e) => setGapSeverityFilter(e.target.value as 'ALL' | 'Major' | 'Minor' | 'OFI')}
                className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              >
                <option value="ALL">Semua Tingkat Gap ({analytics.gaps.length})</option>
                <option value="Major">Major ({analytics.totalMajor})</option>
                <option value="Minor">Minor ({analytics.totalMinor})</option>
                <option value="OFI">OFI ({analytics.totalOfi})</option>
              </select>
              <select
                value={gapCategoryFilter}
                onChange={(e) =>
                  setGapCategoryFilter(e.target.value as 'ALL' | AuditRequirementCategory)
                }
                className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              >
                <option value="ALL">Semua Kategori Persyaratan</option>
                {AUDIT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                value={gapUnitFilter}
                onChange={(e) => setGapUnitFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              >
                <option value="ALL">Semua Unit Kerja</option>
                {masterData.bagian.map((b) => (
                  <option key={b.kodeBagian} value={b.kodeBagian}>
                    {b.namaBagian}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-slate-500">
              Menampilkan <span className="font-bold text-slate-900 tabular-nums">{filteredGaps.length}</span> celah ketidaksesuaian / peluang perbaikan
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Audit &amp; Unit</th>
                    <th className="text-left px-3 py-3 font-semibold">Klausul &amp; Kategori</th>
                    <th className="text-left px-3 py-3 font-semibold">Status Gap</th>
                    <th className="text-left px-3 py-3 font-semibold">Temuan &amp; Bukti Objektif</th>
                    <th className="text-left px-3 py-3 font-semibold">Rencana Tindak Lanjut &amp; PIC</th>
                    <th className="text-right px-4 py-3 font-semibold">Eskalasi CAPA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGaps.map((gap) => {
                    const auditRef = audits.find((a) => a.id === gap.auditId);
                    const linkedCapa = gap.capaNomor ? capaIndex.get(gap.capaNomor) : undefined;
                    return (
                      <tr key={`${gap.auditId}-${gap.itemIndex}-${gap.klausul}`} className="align-top hover:bg-slate-50">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-mono font-bold text-[#0B3A53]">{gap.nomorAudit}</p>
                          <p className="text-slate-700 font-medium">{gap.namaBagian}</p>
                          <p className="text-[11px] text-slate-400 font-mono tabular-nums">{gap.tanggal}</p>
                        </td>
                        <td className="px-3 py-3 min-w-[200px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-900">{gap.klausul}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[11px] font-medium ${categoryBadgeStyle(
                                gap.jenisPersyaratan
                              )}`}
                            >
                              {gap.jenisPersyaratan}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1">{gap.dasarHukum}</p>
                          <p className="text-[11px] text-slate-500">Map: {gap.referensiSilang}</p>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className={`font-bold ${resultBadgeStyle(gap.hasil)}`}>
                            {gap.hasil === 'Major' && <ShieldAlert className="w-3.5 h-3.5 inline mr-1" />}
                            {gap.hasil}
                          </span>
                          {gap.jenisPersyaratan === 'Regulasi' && (
                            <p className="text-[10px] text-red-700 font-semibold mt-0.5">
                              Prioritas Kepatuhan Hukum
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 min-w-[220px]">
                          <p className="text-slate-900 font-medium">{gap.temuan}</p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Bukti ({gap.metodePemeriksaan}): {gap.buktiObjektif}
                          </p>
                        </td>
                        <td className="px-3 py-3 min-w-[210px]">
                          <p className="text-slate-800">{gap.tindakLanjut}</p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            PIC: <span className="font-semibold text-slate-700">{gap.pic}</span>
                            {gap.targetSelesai ? ` · Target: ${gap.targetSelesai}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-y-1">
                          {linkedCapa ? (
                            <div className="text-[11px]">
                              <p className="font-mono font-bold text-emerald-700">{linkedCapa.nomorCapa}</p>
                              <p className="text-slate-600">Tahap: {linkedCapa.tahap}</p>
                            </div>
                          ) : gap.capaNomor ? (
                            <p className="font-mono text-[11px] font-bold text-emerald-700">{gap.capaNomor}</p>
                          ) : (
                            canEdit &&
                            auditRef && (
                              <button
                                type="button"
                                onClick={() => {
                                  const norm = normalizeAuditRecordItems(auditRef);
                                  const targetItem = norm[gap.itemIndex];
                                  if (targetItem) {
                                    handleEscalateCriterionToCapa(auditRef, targetItem, gap.itemIndex);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 px-2.5 py-1 font-semibold cursor-pointer"
                              >
                                <Send className="w-3 h-3" /> Kirim ke CAPA
                              </button>
                            )
                          )}
                          {auditRef && (
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalCategoryFilter('ALL');
                                  setModalOnlyGaps(true);
                                  setActiveAudit({
                                    ...auditRef,
                                    checklistAudit: normalizeAuditRecordItems(auditRef),
                                  });
                                }}
                                className="text-[11px] text-[#0B3A53] hover:underline cursor-pointer"
                              >
                                Edit di Kertas Kerja
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredGaps.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Tidak terdapat gap ketidaksesuaian pada filter yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LAPORAN HASIL AUDIT */}
      {activeTab === 'laporan' && (
        <AuditReportView
          audits={audits}
          selectedAuditId={reportAuditId || audits[0]?.id}
          onExportConsolidatedExcel={handleExportConsolidatedExcel}
        />
      )}

      {/* AUDIT DETAIL & EVALUATION MODAL */}
      {activeAudit && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B3A53]">
                  Kertas Kerja Evaluasi — {activeAudit.nomorAudit} ({activeAudit.standar})
                </h3>
                <p className="text-slate-500 mt-0.5">
                  {activeAudit.namaBagian} · {activeAudit.tanggal} · Auditor: {activeAudit.auditor} · Auditee: {activeAudit.auditee}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportInternalAuditDetailPdf(
                      activeAudit,
                      normalizeAuditRecordItems(activeAudit)
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-red-700" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAudit(null)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', ...AUDIT_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setModalCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                      modalCategoryFilter === cat
                        ? 'bg-[#0B3A53] text-white border-[#0B3A53]'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {cat === 'ALL' ? `Semua (${activeAudit.checklistAudit.length})` : cat}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modalOnlyGaps}
                  onChange={(e) => setModalOnlyGaps(e.target.checked)}
                />
                Hanya tampilkan temuan / gap (Non-Sesuai)
              </label>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg max-h-[26rem] overflow-y-auto">
              {activeAudit.checklistAudit.map((c, idx) => {
                if (
                  modalCategoryFilter !== 'ALL' &&
                  (c.jenisPersyaratan || 'Standar') !== modalCategoryFilter
                ) {
                  return null;
                }
                if (modalOnlyGaps && c.hasil === 'Sesuai') return null;

                return (
                  <div key={`${c.klausul}-${idx}`} className="p-3 space-y-2">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <strong className="font-mono text-[#0B3A53]">{c.klausul}</strong>
                          <span
                            className={`px-1.5 py-0.5 rounded border font-medium ${categoryBadgeStyle(
                              c.jenisPersyaratan
                            )}`}
                          >
                            {c.jenisPersyaratan || 'Standar'}
                          </span>
                          <span className="text-slate-500">{c.elemen}</span>
                        </div>
                        <p className="font-medium text-slate-900">{c.kriteria}</p>
                        <p className="text-[11px] text-slate-500">
                          Acuan: {c.dasarHukum || '-'} · Pemetaan: {c.referensiSilang || '-'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          disabled={!canVerify}
                          value={c.hasil}
                          onChange={(e) =>
                            setActiveAudit({
                              ...activeAudit,
                              checklistAudit: activeAudit.checklistAudit.map((item, i) =>
                                i === idx
                                  ? { ...item, hasil: e.target.value as AuditChecklistItem['hasil'] }
                                  : item
                              ),
                            })
                          }
                          className="rounded border border-slate-300 px-2 py-1 font-semibold bg-white"
                        >
                          <option value="Sesuai">Sesuai</option>
                          <option value="Minor">Minor</option>
                          <option value="Major">Major</option>
                          <option value="OFI">OFI</option>
                        </select>
                        {c.hasil !== 'Sesuai' && canEdit && !c.capaNomor && (
                          <button
                            type="button"
                            onClick={() => handleEscalateCriterionToCapa(activeAudit, c, idx)}
                            className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 px-2 py-1 text-[11px] font-semibold cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> CAPA
                          </button>
                        )}
                        {c.capaNomor && (
                          <span className="font-mono text-[11px] font-bold text-emerald-700">
                            {c.capaNomor}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <select
                        disabled={!canVerify}
                        value={c.metodePemeriksaan || 'Tinjauan Dokumen'}
                        onChange={(e) =>
                          setActiveAudit({
                            ...activeAudit,
                            checklistAudit: activeAudit.checklistAudit.map((item, i) =>
                              i === idx ? { ...item, metodePemeriksaan: e.target.value } : item
                            ),
                          })
                        }
                        className="rounded border border-slate-300 px-2 py-1 bg-white"
                      >
                        {AUDIT_INSPECTION_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        disabled={!canVerify}
                        placeholder="Bukti objektif..."
                        value={c.buktiObjektif}
                        onChange={(e) =>
                          setActiveAudit({
                            ...activeAudit,
                            checklistAudit: activeAudit.checklistAudit.map((item, i) =>
                              i === idx ? { ...item, buktiObjektif: e.target.value } : item
                            ),
                          })
                        }
                        className="rounded border border-slate-300 px-2 py-1 md:col-span-2"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                      <input
                        type="text"
                        disabled={!canVerify}
                        placeholder="Temuan / Catatan..."
                        value={c.temuan ?? c.catatan}
                        onChange={(e) =>
                          setActiveAudit({
                            ...activeAudit,
                            checklistAudit: activeAudit.checklistAudit.map((item, i) =>
                              i === idx
                                ? { ...item, temuan: e.target.value, catatan: e.target.value }
                                : item
                            ),
                          })
                        }
                        className="rounded border border-slate-300 px-2 py-1"
                      />
                      <input
                        type="text"
                        disabled={!canVerify}
                        placeholder="PIC..."
                        value={c.pic || ''}
                        onChange={(e) =>
                          setActiveAudit({
                            ...activeAudit,
                            checklistAudit: activeAudit.checklistAudit.map((item, i) =>
                              i === idx ? { ...item, pic: e.target.value } : item
                            ),
                          })
                        }
                        className="rounded border border-slate-300 px-2 py-1"
                      />
                      <input
                        type="text"
                        disabled={!canVerify}
                        placeholder="Tindak lanjut..."
                        value={c.tindakLanjut || ''}
                        onChange={(e) =>
                          setActiveAudit({
                            ...activeAudit,
                            checklistAudit: activeAudit.checklistAudit.map((item, i) =>
                              i === idx ? { ...item, tindakLanjut: e.target.value } : item
                            ),
                          })
                        }
                        className="rounded border border-slate-300 px-2 py-1"
                      />
                      <input
                        type="date"
                        disabled={!canVerify}
                        value={c.targetSelesai || ''}
                        onChange={(e) =>
                          setActiveAudit({
                            ...activeAudit,
                            checklistAudit: activeAudit.checklistAudit.map((item, i) =>
                              i === idx ? { ...item, targetSelesai: e.target.value } : item
                            ),
                          })
                        }
                        className="rounded border border-slate-300 px-2 py-1"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Status Audit</span>
                <select
                  disabled={!canVerify}
                  value={activeAudit.statusAudit}
                  onChange={(e) =>
                    setActiveAudit({
                      ...activeAudit,
                      statusAudit: e.target.value as InternalAuditRecord['statusAudit'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="Draft">Draft</option>
                  <option value="Verifikasi">Verifikasi</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Tindakan Korektif Umum</span>
                <input
                  type="text"
                  disabled={!canVerify}
                  value={activeAudit.tindakanKorektif || ''}
                  onChange={(e) =>
                    setActiveAudit({ ...activeAudit, tindakanKorektif: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Catatan Gap Analysis</span>
                <textarea
                  rows={2}
                  disabled={!canVerify}
                  value={activeAudit.catatanGapAnalysis || ''}
                  onChange={(e) =>
                    setActiveAudit({ ...activeAudit, catatanGapAnalysis: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-slate-700">Evaluasi Efektivitas Hasil Audit</span>
                <textarea
                  rows={2}
                  disabled={!canVerify}
                  value={activeAudit.evaluasiEfektivitas || ''}
                  onChange={(e) =>
                    setActiveAudit({ ...activeAudit, evaluasiEfektivitas: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveAudit(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 cursor-pointer"
              >
                Tutup
              </button>
              {canVerify && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveEdit}
                  className="rounded-lg bg-[#0B3A53] text-white px-4 py-2 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Evaluasi Audit'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
