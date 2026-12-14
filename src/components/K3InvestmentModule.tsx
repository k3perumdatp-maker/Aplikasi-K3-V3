import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  exportInvestmentPlanPdf,
  exportInvestmentRealizationPdf,
  exportInvestmentReportExcel,
  exportInvestmentReportPdf,
  exportSingleModuleExcel,
  formatRupiah,
} from '../utils/exportUtils';
import { compressImageToDataUrl } from '../utils/imageUtils';
import {
  INVESTMENT_DOC_TYPES,
  INVESTMENT_PLAN_STATUSES,
  INVESTMENT_PRIORITIES,
  INVESTMENT_SOURCE_NEEDS,
  INVESTMENT_SUBMENUS,
  NON_BUDGET_IBPR_STORAGE_KEY,
  PAYMENT_STATUS_OPTIONS,
  RECEIPT_STATUS_OPTIONS,
  SATUAN_OPTIONS,
  SUMBER_ANGGARAN_OPTIONS,
  buildIbprSnapshotsFromHiradc,
  computePlanRealizationProgress,
  createEmptyPlanItem,
  createEmptyRealizationItem,
  generateNomorTransaksi,
  generateNomorUsulan,
  mapHiradcControlToCategory,
  planStatusColorClass,
  realizationStatusColorClass,
  recalcPlanItem,
  recalcRealizationItem,
} from './investment/InvestmentHelpers';
import {
  IbprPickerModal,
  PlanDetailModal,
  RealizationDetailModal,
} from './investment/InvestmentModals';
import {
  INVESTMENT_CATEGORIES,
  type HiradcAssessment,
  type InvestmentDocType,
  type InvestmentDocumentAttachment,
  type InvestmentIbprSnapshot,
  type InvestmentPaymentStatus,
  type InvestmentPlan,
  type InvestmentPlanItem,
  type InvestmentPlanStatus,
  type InvestmentPriority,
  type InvestmentRealization,
  type InvestmentRealizationItem,
  type InvestmentReceiptStatus,
  type InvestmentSourceNeed,
  type InvestmentSubmenu,
  type MasterDataBundle,
  type UserRoleName,
} from '../types/k3';

interface K3InvestmentModuleProps {
  activeSubmenu: InvestmentSubmenu;
  onChangeSubmenu: (sub: InvestmentSubmenu) => void;
  plans: InvestmentPlan[];
  realizations: InvestmentRealization[];
  hiradcAssessments: HiradcAssessment[];
  masterData: MasterDataBundle;
  selectedYear: number;
  actorName: string;
  userRole?: UserRoleName;
  userUnitKode?: string;
  canEdit: boolean;
  canVerify: boolean;
  isAdmin: boolean;
  isExecutive: boolean;
  isInvestmentEvaluator: boolean;
  isInvestmentApprover: boolean;
  isFinanceUnitHead: boolean;
  onCreatePlan: (
    data: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdatePlan: (
    id: string,
    updates: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
  onCreateRealization: (
    data: Omit<InvestmentRealization, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onUpdateRealization: (
    id: string,
    updates: Omit<InvestmentRealization, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => Promise<void>;
  onDeleteRealization: (id: string) => Promise<void>;
}

export function K3InvestmentModule({
  activeSubmenu,
  onChangeSubmenu,
  plans,
  realizations,
  hiradcAssessments,
  masterData,
  selectedYear,
  actorName,
  canEdit,
  canVerify,
  isAdmin,
  isExecutive,
  isInvestmentEvaluator,
  isInvestmentApprover,
  isFinanceUnitHead,
  onCreatePlan,
  onUpdatePlan,
  onDeletePlan,
  onCreateRealization,
  onUpdateRealization,
  onDeleteRealization,
}: K3InvestmentModuleProps) {
  const defaultBagian = masterData.bagian[0] || { kodeBagian: 'BG-07', namaBagian: 'Bagian Produksi' };
  const defaultArea = masterData.area[0] || { kodeArea: 'AR-02', namaArea: 'IPA Teluk Buyung' };
  const todayIso = () => new Date().toISOString().slice(0, 10);

  // Module-level inline alerts
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Non-budget IBPR tracking
  const [nonBudgetIbprIds, setNonBudgetIbprIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(NON_BUDGET_IBPR_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(NON_BUDGET_IBPR_STORAGE_KEY, JSON.stringify(nonBudgetIbprIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [nonBudgetIbprIds]);

  // Modals state
  const [showIbprModal, setShowIbprModal] = useState(false);
  const [detailPlan, setDetailPlan] = useState<InvestmentPlan | null>(null);
  const [detailRealization, setDetailRealization] = useState<InvestmentRealization | null>(null);

  // ==================== STATE FORM REALISASI ====================
  const [editingRealId, setEditingRealId] = useState<string | null>(null);
  const [realNomorTransaksi, setRealNomorTransaksi] = useState(() =>
    generateNomorTransaksi(realizations, selectedYear)
  );
  const [realTahunAnggaran, setRealTahunAnggaran] = useState<number>(selectedYear);
  const [realTanggal, setRealTanggal] = useState<string>(todayIso);
  const [realKodeBagian, setRealKodeBagian] = useState<string>(defaultBagian.kodeBagian);
  const [realKodeArea, setRealKodeArea] = useState<string>(defaultArea.kodeArea);
  const [realNamaProgram, setRealNamaProgram] = useState<string>('');
  const [realKategori, setRealKategori] = useState<string>(INVESTMENT_CATEGORIES[0]);
  const [realPenanggungJawab, setRealPenanggungJawab] = useState<string>(actorName);
  const [realRencanaId, setRealRencanaId] = useState<string>('');
  const [realNomorUsulanRef, setRealNomorUsulanRef] = useState<string>('');
  const [realHiradcIds, setRealHiradcIds] = useState<string[]>([]);
  const [realNomorIbprRefs, setRealNomorIbprRefs] = useState<string[]>([]);
  const [realAnggaranDisetujuiRef, setRealAnggaranDisetujuiRef] = useState<number>(0);
  const [realJumlahDirencanakanRef, setRealJumlahDirencanakanRef] = useState<number>(0);
  const [realItems, setRealItems] = useState<InvestmentRealizationItem[]>([createEmptyRealizationItem()]);
  const [realBiayaTambahan, setRealBiayaTambahan] = useState<number>(0);
  const [realSumberAnggaran, setRealSumberAnggaran] = useState<string>(SUMBER_ANGGARAN_OPTIONS[0]);
  const [realNomorPoSpk, setRealNomorPoSpk] = useState<string>('');
  const [realNamaPenyedia, setRealNamaPenyedia] = useState<string>('');
  const [realNomorInvoice, setRealNomorInvoice] = useState<string>('');
  const [realNilaiKomitmen, setRealNilaiKomitmen] = useState<number>(0);
  const [realNilaiBarangDiterima, setRealNilaiBarangDiterima] = useState<number>(0);
  const [realNilaiPembayaran, setRealNilaiPembayaran] = useState<number>(0);
  const [realTanggalPembayaran, setRealTanggalPembayaran] = useState<string>(todayIso);
  const [realStatusPembayaran, setRealStatusPembayaran] = useState<InvestmentPaymentStatus>('Lunas');
  const [realStatusPenerimaan, setRealStatusPenerimaan] =
    useState<InvestmentReceiptStatus>('Diterima Lengkap (BAST)');
  const [realDocs, setRealDocs] = useState<InvestmentDocumentAttachment[]>([]);
  const [realUploadDocType, setRealUploadDocType] = useState<InvestmentDocType>('Invoice');
  const [realKeterangan, setRealKeterangan] = useState<string>('');

  const realSubtotal = useMemo(
    () => realItems.reduce((acc, item) => acc + (item.subtotal || 0), 0),
    [realItems]
  );
  const realTotalPajak = useMemo(
    () => realItems.reduce((acc, item) => acc + (item.pajakNominal || 0), 0),
    [realItems]
  );
  const realTotalTransaksi = realSubtotal + realTotalPajak + (Number(realBiayaTambahan) || 0);

  const linkedRealPlanObj = useMemo(
    () => plans.find((p) => p.id === realRencanaId) || null,
    [plans, realRencanaId]
  );
  const linkedPlanProgress = useMemo(
    () => (linkedRealPlanObj ? computePlanRealizationProgress(linkedRealPlanObj, realizations) : null),
    [linkedRealPlanObj, realizations]
  );

  // ==================== STATE FORM RENCANA ====================
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planNomorUsulan, setPlanNomorUsulan] = useState(() =>
    generateNomorUsulan(plans, selectedYear + 1)
  );
  const [planTahunRencana, setPlanTahunRencana] = useState<number>(selectedYear + 1);
  const [planTanggalPengajuan, setPlanTanggalPengajuan] = useState<string>(todayIso);
  const [planKodeBagian, setPlanKodeBagian] = useState<string>(defaultBagian.kodeBagian);
  const [planKodeArea, setPlanKodeArea] = useState<string>(defaultArea.kodeArea);
  const [planNamaProgram, setPlanNamaProgram] = useState<string>('');
  const [planKategori, setPlanKategori] = useState<string>(INVESTMENT_CATEGORIES[0]);
  const [planNamaPengusul, setPlanNamaPengusul] = useState<string>(actorName);
  const [planPenanggungJawab, setPlanPenanggungJawab] = useState<string>(actorName);
  const [planSumberKebutuhan, setPlanSumberKebutuhan] =
    useState<InvestmentSourceNeed>('IBPR/HIRADC');
  const [planReferensiSumberLain, setPlanReferensiSumberLain] = useState<string>('');
  const [planHiradcIds, setPlanHiradcIds] = useState<string[]>([]);
  const [planNomorIbprRefs, setPlanNomorIbprRefs] = useState<string[]>([]);
  const [planIbprSnapshots, setPlanIbprSnapshots] = useState<InvestmentIbprSnapshot[]>([]);
  const [planTingkatRisiko, setPlanTingkatRisiko] = useState<string>('High (Tinggi)');
  const [planItems, setPlanItems] = useState<InvestmentPlanItem[]>([
    createEmptyPlanItem(selectedYear + 1),
  ]);
  const [planLatarBelakang, setPlanLatarBelakang] = useState<string>('');
  const [planRisikoDikendalikan, setPlanRisikoDikendalikan] = useState<string>('');
  const [planManfaat, setPlanManfaat] = useState<string>('');
  const [planDampakTidakDilaksanakan, setPlanDampakTidakDilaksanakan] = useState<string>('');
  const [planTargetPenyelesaian, setPlanTargetPenyelesaian] = useState<string>(
    `${selectedYear + 1}-06-30`
  );
  const [planPrioritas, setPlanPrioritas] = useState<InvestmentPriority>('Tinggi');
  const [planStatus, setPlanStatus] = useState<InvestmentPlanStatus>('Diajukan');
  const [planAnggaranDisetujui, setPlanAnggaranDisetujui] = useState<number>(0);

  const planTotalUnit = useMemo(
    () => planItems.reduce((acc, it) => acc + (Number(it.jumlah) || 0), 0),
    [planItems]
  );
  const planTotalEstimasi = useMemo(
    () => planItems.reduce((acc, it) => acc + (Number(it.totalEstimasiBiaya) || 0), 0),
    [planItems]
  );

  // ==================== FILTER & SORT TABLES ====================
  const [realSearch, setRealSearch] = useState('');
  const [realFilterUnit, setRealFilterUnit] = useState('');
  const [realFilterCat, setRealFilterCat] = useState('');
  const [realFilterYear, setRealFilterYear] = useState<number>(0);
  const [realSort, setRealSort] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>(
    'date_desc'
  );

  const [planSearch, setPlanSearch] = useState('');
  const [planFilterUnit, setPlanFilterUnit] = useState('');
  const [planFilterStatus, setPlanFilterStatus] = useState('');
  const [planFilterYear, setPlanFilterYear] = useState<number>(0);
  const [planSort, setPlanSort] = useState<'date_desc' | 'amount_desc' | 'priority'>('date_desc');

  // ==================== IBPR WORKBENCH STATE ====================
  const [ibprSelectedIds, setIbprSelectedIds] = useState<string[]>([]);
  const [ibprSearch, setIbprSearch] = useState('');
  const [ibprFilterTab, setIbprFilterTab] = useState<
    'all' | 'unplanned' | 'planned' | 'high' | 'non_budget'
  >('all');

  // ==================== RIWAYAT & LAPORAN STATE ====================
  const [riwayatTab, setRiwayatTab] = useState<'rencana' | 'realisasi'>('realisasi');
  const [reportYearFilter, setReportYearFilter] = useState<number>(0);

  // Reset helpers
  const resetRealizationForm = () => {
    setEditingRealId(null);
    setRealNomorTransaksi(generateNomorTransaksi(realizations, selectedYear));
    setRealTahunAnggaran(selectedYear);
    setRealTanggal(todayIso());
    setRealKodeBagian(defaultBagian.kodeBagian);
    setRealKodeArea(defaultArea.kodeArea);
    setRealNamaProgram('');
    setRealKategori(INVESTMENT_CATEGORIES[0]);
    setRealPenanggungJawab(actorName);
    setRealRencanaId('');
    setRealNomorUsulanRef('');
    setRealHiradcIds([]);
    setRealNomorIbprRefs([]);
    setRealAnggaranDisetujuiRef(0);
    setRealJumlahDirencanakanRef(0);
    setRealItems([createEmptyRealizationItem()]);
    setRealBiayaTambahan(0);
    setRealSumberAnggaran(SUMBER_ANGGARAN_OPTIONS[0]);
    setRealNomorPoSpk('');
    setRealNamaPenyedia('');
    setRealNomorInvoice('');
    setRealNilaiKomitmen(0);
    setRealNilaiBarangDiterima(0);
    setRealNilaiPembayaran(0);
    setRealTanggalPembayaran(todayIso());
    setRealStatusPembayaran('Lunas');
    setRealStatusPenerimaan('Diterima Lengkap (BAST)');
    setRealDocs([]);
    setRealKeterangan('');
  };

  const resetPlanForm = () => {
    setEditingPlanId(null);
    const nextY = selectedYear + 1;
    setPlanNomorUsulan(generateNomorUsulan(plans, nextY));
    setPlanTahunRencana(nextY);
    setPlanTanggalPengajuan(todayIso());
    setPlanKodeBagian(defaultBagian.kodeBagian);
    setPlanKodeArea(defaultArea.kodeArea);
    setPlanNamaProgram('');
    setPlanKategori(INVESTMENT_CATEGORIES[0]);
    setPlanNamaPengusul(actorName);
    setPlanPenanggungJawab(actorName);
    setPlanSumberKebutuhan('IBPR/HIRADC');
    setPlanReferensiSumberLain('');
    setPlanHiradcIds([]);
    setPlanNomorIbprRefs([]);
    setPlanIbprSnapshots([]);
    setPlanTingkatRisiko('High (Tinggi)');
    setPlanItems([createEmptyPlanItem(nextY)]);
    setPlanLatarBelakang('');
    setPlanRisikoDikendalikan('');
    setPlanManfaat('');
    setPlanDampakTidakDilaksanakan('');
    setPlanTargetPenyelesaian(`${nextY}-06-30`);
    setPlanPrioritas('Tinggi');
    setPlanStatus('Diajukan');
    setPlanAnggaranDisetujui(0);
  };

  // Populate Plan Form from selected IBPR records
  const applyIbprRecordsToPlanForm = (selected: HiradcAssessment[]) => {
    if (selected.length === 0) return;
    const snapshots = buildIbprSnapshotsFromHiradc(selected);
    const primary = selected[0];
    const highestRisk = [...selected].sort((a, b) => b.skorRisiko - a.skorRisiko)[0];
    const suggestedCat = mapHiradcControlToCategory(selected);

    setPlanSumberKebutuhan('IBPR/HIRADC');
    setPlanHiradcIds(selected.map((h) => h.id));
    setPlanNomorIbprRefs(selected.map((h) => h.nomorDokumen));
    setPlanIbprSnapshots(snapshots);
    setPlanKodeBagian(primary.kodeBagian);
    setPlanKodeArea(primary.kodeArea);
    setPlanKategori(suggestedCat);
    setPlanTingkatRisiko(`${highestRisk.tingkatRisiko} (Skor ${highestRisk.skorRisiko})`);
    setPlanPrioritas(
      highestRisk.skorRisiko >= 16
        ? 'Kritis / Segera'
        : highestRisk.skorRisiko >= 10
        ? 'Tinggi'
        : 'Sedang'
    );
    if (!planNamaProgram.trim()) {
      setPlanNamaProgram(
        selected.length === 1
          ? `Pengendalian ${primary.sumberBahaya} (${primary.nomorDokumen})`
          : `Program Pengendalian Risiko K3 Terpadu (${selected.map((s) => s.nomorDokumen).join(', ')})`
      );
    }
    setPlanLatarBelakang(
      `Kebutuhan pengadaan/pengendalian teknis berdasarkan identifikasi IBPR (${selected
        .map((s) => s.nomorDokumen)
        .join(', ')}): ${selected.map((s) => s.rencanaPengendalian).join('; ')}.`
    );
    setPlanRisikoDikendalikan(
      selected.map((s) => `${s.sumberBahaya} -> ${s.risikoDampak} (L${s.likelihood}×S${s.severity})`).join('; ')
    );
    setPlanManfaat(
      `Menurunkan tingkat risiko dari ${highestRisk.tingkatRisiko} menuju kategori terkendali sesuai target residual HIRADC.`
    );
    setPlanDampakTidakDilaksanakan(
      `Potensi ${primary.risikoDampak} tetap tinggi dan belum memenuhi persyaratan pengendalian risiko PP 50/2012 & ISO 45001:2018.`
    );

    // Pre-seed items from each HIRADC recommendation
    setPlanItems(
      selected.map((h) =>
        recalcPlanItem({
          namaBarang: h.rencanaPengendalian.slice(0, 120),
          spesifikasiTeknis: `Pengendalian ${h.kategoriBahaya} — ${h.namaArea}`,
          jumlah: 1,
          satuan: 'Paket',
          estimasiHargaSatuan: 0,
          totalEstimasiBiaya: 0,
          sumberHarga: 'Estimasi HPS / Vendor',
          targetWaktuPengadaan: `Triwulan I ${planTahunRencana}`,
          prioritasKebutuhan: h.skorRisiko >= 16 ? 'Kritis / Segera' : 'Tinggi',
          keterangan: `Ref. ${h.nomorDokumen}`,
        })
      )
    );
    setFormNotice(
      `Berhasil menarik ${selected.length} data pengendalian IBPR ke formulir Rencana Investasi K3. Lengkapi spesifikasi teknis, jumlah, dan estimasi harga satuan.`
    );
    onChangeSubmenu('rencana');
  };

  // Pre-fill Input Realisasi from an Approved Plan ("INPUT REALISASI")
  const handleStartRealizationFromPlan = (plan: InvestmentPlan) => {
    resetRealizationForm();
    const yearNow = Math.max(selectedYear, plan.tahunRencana >= 2026 ? selectedYear : plan.tahunRencana);
    setRealNomorTransaksi(generateNomorTransaksi(realizations, yearNow));
    setRealTahunAnggaran(yearNow);
    setRealKodeBagian(plan.kodeBagian);
    setRealKodeArea(plan.kodeArea);
    setRealNamaProgram(plan.namaProgram);
    setRealKategori(plan.kategoriInvestasi);
    setRealPenanggungJawab(plan.penanggungJawab || actorName);
    setRealRencanaId(plan.id);
    setRealNomorUsulanRef(plan.nomorUsulan);
    setRealHiradcIds(plan.hiradcIds || []);
    setRealNomorIbprRefs(plan.nomorIbprRefs || []);
    setRealAnggaranDisetujuiRef(plan.anggaranDisetujui || plan.totalEstimasiAnggaran);
    setRealJumlahDirencanakanRef(plan.totalJumlahUnit || 0);
    setRealKeterangan(`Realisasi atas Usulan ${plan.nomorUsulan}.`);

    const mappedItems = plan.rincianRencana.map((it) =>
      recalcRealizationItem({
        namaBarang: it.namaBarang,
        spesifikasi: it.spesifikasiTeknis,
        jumlah: it.jumlah,
        satuan: it.satuan,
        hargaSatuan: it.estimasiHargaSatuan,
        subtotal: 0,
        pajakPersen: 11,
        pajakNominal: 0,
        totalBiaya: 0,
      })
    );
    if (mappedItems.length > 0) {
      setRealItems(mappedItems);
      const totalEst = mappedItems.reduce((a, x) => a + x.totalBiaya, 0);
      setRealNilaiKomitmen(totalEst);
      setRealNilaiBarangDiterima(totalEst);
      setRealNilaiPembayaran(totalEst);
    }
    setFormError(null);
    setFormNotice(
      `Formulir Realisasi diisi otomatis dari Rencana Disetujui ${plan.nomorUsulan} (${formatRupiah(
        plan.anggaranDisetujui || plan.totalEstimasiAnggaran
      )}). Sesuaikan harga aktual, PO/SPK, dan unggah bukti transaksi.`
    );
    onChangeSubmenu('realisasi');
  };

  // Load existing Realization into Edit mode
  const handleEditRealization = (real: InvestmentRealization) => {
    setEditingRealId(real.id);
    setRealNomorTransaksi(real.nomorTransaksi);
    setRealTahunAnggaran(real.tahunAnggaran);
    setRealTanggal(real.tanggalTransaksi);
    setRealKodeBagian(real.kodeBagian);
    setRealKodeArea(real.kodeArea);
    setRealNamaProgram(real.namaProgram);
    setRealKategori(real.kategoriInvestasi);
    setRealPenanggungJawab(real.penanggungJawab);
    setRealRencanaId(real.rencanaId || '');
    setRealNomorUsulanRef(real.nomorUsulanRef || '');
    setRealHiradcIds(real.hiradcIds || []);
    setRealNomorIbprRefs(real.nomorIbprRefs || []);
    setRealAnggaranDisetujuiRef(real.anggaranDisetujuiRef || 0);
    setRealJumlahDirencanakanRef(real.jumlahDirencanakanRef || 0);
    setRealItems(
      real.rincianBarang.length
        ? real.rincianBarang.map(recalcRealizationItem)
        : [createEmptyRealizationItem()]
    );
    setRealBiayaTambahan(real.biayaTambahan || 0);
    setRealSumberAnggaran(real.sumberAnggaran);
    setRealNomorPoSpk(real.nomorPoSpk || '');
    setRealNamaPenyedia(real.namaPenyedia || '');
    setRealNomorInvoice(real.nomorInvoice || '');
    setRealNilaiKomitmen(real.nilaiKomitmenPengadaan || 0);
    setRealNilaiBarangDiterima(real.nilaiBarangDiterima || 0);
    setRealNilaiPembayaran(real.nilaiPembayaran || 0);
    setRealTanggalPembayaran(real.tanggalPembayaran || todayIso());
    setRealStatusPembayaran(real.statusPembayaran);
    setRealStatusPenerimaan(real.statusPenerimaan);
    setRealDocs(real.dokumenDigital || []);
    setRealKeterangan(real.keteranganRealisasi || '');
    setFormError(null);
    setFormNotice(`Mengubah transaksi realisasi ${real.nomorTransaksi}.`);
    onChangeSubmenu('realisasi');
  };

  // Load existing Plan into Edit mode
  const handleEditPlan = (plan: InvestmentPlan) => {
    setEditingPlanId(plan.id);
    setPlanNomorUsulan(plan.nomorUsulan);
    setPlanTahunRencana(plan.tahunRencana);
    setPlanTanggalPengajuan(plan.tanggalPengajuan);
    setPlanKodeBagian(plan.kodeBagian);
    setPlanKodeArea(plan.kodeArea);
    setPlanNamaProgram(plan.namaProgram);
    setPlanKategori(plan.kategoriInvestasi);
    setPlanNamaPengusul(plan.namaPengusul);
    setPlanPenanggungJawab(plan.penanggungJawab);
    setPlanSumberKebutuhan(plan.sumberKebutuhan);
    setPlanReferensiSumberLain(plan.referensiSumberLain || '');
    setPlanHiradcIds(plan.hiradcIds || []);
    setPlanNomorIbprRefs(plan.nomorIbprRefs || []);
    setPlanIbprSnapshots(plan.ibprSnapshots || []);
    setPlanTingkatRisiko(plan.tingkatRisikoTerkait || 'High (Tinggi)');
    setPlanItems(
      plan.rincianRencana.length ? plan.rincianRencana.map(recalcPlanItem) : [createEmptyPlanItem()]
    );
    setPlanLatarBelakang(plan.latarBelakang);
    setPlanRisikoDikendalikan(plan.risikoDikendalikan);
    setPlanManfaat(plan.manfaatDiharapkan);
    setPlanDampakTidakDilaksanakan(plan.dampakTidakDilaksanakan);
    setPlanTargetPenyelesaian(plan.targetPenyelesaian);
    setPlanPrioritas(plan.prioritasPengajuan);
    setPlanStatus(plan.statusPengajuan);
    setPlanAnggaranDisetujui(plan.anggaranDisetujui || 0);
    setFormError(null);
    setFormNotice(`Mengubah usulan rencana ${plan.nomorUsulan}.`);
    onChangeSubmenu('rencana');
  };

  // Upload digital attachment handler
  const handleUploadRealizationDoc = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFormError(null);

    if (realDocs.length >= 6) {
      setFormError('Maksimal 6 dokumen digital per transaksi agar ukuran penyimpanan tetap optimal.');
      e.target.value = '';
      return;
    }

    const file = files[0];
    try {
      let dataUrl = '';
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImageToDataUrl(file, 720, 110000);
      } else {
        if (file.size > 100 * 1024) {
          throw new Error(
            'Ukuran file non-gambar (PDF/dokumen) maksimal 100 KB untuk penyimpanan langsung. Untuk ukuran besar, unggah foto/tangkapan layar JPG/PNG.'
          );
        }
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Gagal membaca berkas dokumen.'));
          reader.readAsDataURL(file);
        });
        if (dataUrl.length > 140000) {
          throw new Error('Berkas melebihi batas penyimpanan dokumen (140 KB DataURL).');
        }
      }

      const attachment: InvestmentDocumentAttachment = {
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        jenis: realUploadDocType,
        namaFile: file.name,
        mimeType: file.type || 'application/octet-stream',
        ukuranBytes: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
      };
      setRealDocs((prev) => [...prev, attachment]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      e.target.value = '';
    }
  };

  // Save Realization
  const handleSaveRealization = async (targetStatus: 'Draft' | 'Tercatat') => {
    setFormError(null);
    setFormNotice(null);

    if (!canEdit && !isFinanceUnitHead) {
      setFormError('Peran Anda hanya memiliki akses baca/monitoring pada transaksi realisasi.');
      return;
    }
    if (realNamaProgram.trim().length < 3) {
      setFormError('Nama program / kegiatan investasi wajib diisi minimal 3 karakter.');
      return;
    }
    const validItems = realItems.filter((it) => it.namaBarang.trim().length > 0 && it.jumlah > 0);
    if (validItems.length === 0) {
      setFormError('Tambahkan minimal satu baris barang/jasa dengan nama dan jumlah yang valid.');
      return;
    }
    if (targetStatus === 'Tercatat' && realTotalTransaksi <= 0) {
      setFormError('Total transaksi realisasi harus lebih dari Rp 0 sebelum disimpan permanen.');
      return;
    }

    const bag = masterData.bagian.find((b) => b.kodeBagian === realKodeBagian);
    const area = masterData.area.find((a) => a.kodeArea === realKodeArea);
    const payload: Omit<
      InvestmentRealization,
      'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'
    > = {
      nomorTransaksi: realNomorTransaksi.trim() || generateNomorTransaksi(realizations, realTahunAnggaran),
      tahunAnggaran: realTahunAnggaran,
      tanggalTransaksi: realTanggal,
      kodeBagian: realKodeBagian,
      namaBagian: bag?.namaBagian || realKodeBagian,
      kodeArea: realKodeArea,
      namaArea: area?.namaArea || realKodeArea,
      namaProgram: realNamaProgram.trim(),
      kategoriInvestasi: realKategori,
      penanggungJawab: realPenanggungJawab.trim() || actorName,
      rencanaId: realRencanaId || undefined,
      nomorUsulanRef: realNomorUsulanRef || undefined,
      hiradcIds: realHiradcIds.length ? realHiradcIds : undefined,
      nomorIbprRefs: realNomorIbprRefs.length ? realNomorIbprRefs : undefined,
      anggaranDisetujuiRef: realAnggaranDisetujuiRef || undefined,
      jumlahDirencanakanRef: realJumlahDirencanakanRef || undefined,
      rincianBarang: validItems.map(recalcRealizationItem),
      subtotalTransaksi: realSubtotal,
      totalPajak: realTotalPajak,
      biayaTambahan: Math.max(0, Number(realBiayaTambahan) || 0),
      totalTransaksi: realTotalTransaksi,
      sumberAnggaran: realSumberAnggaran,
      nomorPoSpk: realNomorPoSpk.trim(),
      namaPenyedia: realNamaPenyedia.trim(),
      nomorInvoice: realNomorInvoice.trim(),
      nilaiKomitmenPengadaan: Math.max(0, Number(realNilaiKomitmen) || 0),
      nilaiBarangDiterima: Math.max(0, Number(realNilaiBarangDiterima) || 0),
      nilaiPembayaran: Math.max(0, Number(realNilaiPembayaran) || 0),
      tanggalPembayaran: realTanggalPembayaran,
      statusPembayaran: realStatusPembayaran,
      statusPenerimaan: realStatusPenerimaan,
      dokumenDigital: realDocs,
      statusTransaksi: targetStatus,
      keteranganRealisasi: realKeterangan.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editingRealId) {
        await onUpdateRealization(editingRealId, payload);
        setFormNotice(`Transaksi realisasi ${payload.nomorTransaksi} berhasil diperbarui.`);
      } else {
        await onCreateRealization(payload);
        setFormNotice(
          `Transaksi realisasi ${payload.nomorTransaksi} (${targetStatus}) berhasil disimpan.`
        );
      }
      resetRealizationForm();
    } catch {
      // Action error banner handled by App.tsx
    } finally {
      setSaving(false);
    }
  };

  // Save Plan
  const handleSavePlan = async (targetStatus: InvestmentPlanStatus) => {
    setFormError(null);
    setFormNotice(null);

    if (!canEdit) {
      setFormError('Peran Anda hanya memiliki akses baca/monitoring.');
      return;
    }
    if (planNamaProgram.trim().length < 3) {
      setFormError('Nama program investasi K3 wajib diisi minimal 3 karakter.');
      return;
    }
    const validItems = planItems.filter((it) => it.namaBarang.trim().length > 0 && it.jumlah > 0);
    if (validItems.length === 0) {
      setFormError('Tambahkan minimal satu baris rincian kebutuhan rencana investasi.');
      return;
    }
    if (targetStatus === 'Disetujui' && !isInvestmentApprover) {
      setFormError('Hanya Penanggung Jawab K3 atau Administrator yang dapat menetapkan status Disetujui.');
      return;
    }

    const bag = masterData.bagian.find((b) => b.kodeBagian === planKodeBagian);
    const area = masterData.area.find((a) => a.kodeArea === planKodeArea);
    const sanitizedItems = validItems.map(recalcPlanItem);
    const totalEst = sanitizedItems.reduce((a, x) => a + x.totalEstimasiBiaya, 0);
    const totalQty = sanitizedItems.reduce((a, x) => a + x.jumlah, 0);

    const payload: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> = {
      nomorUsulan: planNomorUsulan.trim() || generateNomorUsulan(plans, planTahunRencana),
      tahunRencana: planTahunRencana,
      tanggalPengajuan: planTanggalPengajuan,
      kodeBagian: planKodeBagian,
      namaBagian: bag?.namaBagian || planKodeBagian,
      kodeArea: planKodeArea,
      namaArea: area?.namaArea || planKodeArea,
      namaProgram: planNamaProgram.trim(),
      kategoriInvestasi: planKategori,
      namaPengusul: planNamaPengusul.trim() || actorName,
      penanggungJawab: planPenanggungJawab.trim() || actorName,
      sumberKebutuhan: planSumberKebutuhan,
      hiradcIds: planHiradcIds,
      nomorIbprRefs: planNomorIbprRefs,
      ibprSnapshots: planIbprSnapshots,
      tingkatRisikoTerkait: planTingkatRisiko,
      referensiSumberLain: planReferensiSumberLain.trim() || undefined,
      rincianRencana: sanitizedItems,
      totalJumlahUnit: totalQty,
      totalEstimasiAnggaran: totalEst,
      anggaranDisetujui:
        targetStatus === 'Disetujui'
          ? planAnggaranDisetujui || totalEst
          : planAnggaranDisetujui,
      latarBelakang:
        planLatarBelakang.trim() || 'Pemenuhan standar keselamatan kerja PP No. 50 Tahun 2012.',
      risikoDikendalikan:
        planRisikoDikendalikan.trim() || 'Pengurangan risiko kecelakaan kerja dan gangguan operasional.',
      manfaatDiharapkan:
        planManfaat.trim() || 'Meningkatkan kepatuhan K3 dan perlindungan pekerja.',
      dampakTidakDilaksanakan:
        planDampakTidakDilaksanakan.trim() || 'Potensi temuan audit dan risiko K3 tetap tinggi.',
      targetPenyelesaian: planTargetPenyelesaian,
      prioritasPengajuan: planPrioritas,
      statusPengajuan: targetStatus,
    };

    setSaving(true);
    try {
      if (editingPlanId) {
        await onUpdatePlan(editingPlanId, payload);
        setFormNotice(`Usulan rencana ${payload.nomorUsulan} berhasil diperbarui (${targetStatus}).`);
      } else {
        await onCreatePlan(payload);
        setFormNotice(`Usulan rencana ${payload.nomorUsulan} berhasil disimpan (${targetStatus}).`);
      }
      resetPlanForm();
    } catch {
      // Handled by App banner
    } finally {
      setSaving(false);
    }
  };

  // Update status directly from Plan Detail Modal
  const handleUpdatePlanStatusFromModal = async (
    plan: InvestmentPlan,
    newStatus: InvestmentPlanStatus,
    approvedBudget: number,
    evaluationNote: string
  ) => {
    await onUpdatePlan(plan.id, {
      nomorUsulan: plan.nomorUsulan,
      tahunRencana: plan.tahunRencana,
      tanggalPengajuan: plan.tanggalPengajuan,
      kodeBagian: plan.kodeBagian,
      namaBagian: plan.namaBagian,
      kodeArea: plan.kodeArea,
      namaArea: plan.namaArea,
      namaProgram: plan.namaProgram,
      kategoriInvestasi: plan.kategoriInvestasi,
      namaPengusul: plan.namaPengusul,
      penanggungJawab: plan.penanggungJawab,
      sumberKebutuhan: plan.sumberKebutuhan,
      hiradcIds: plan.hiradcIds,
      nomorIbprRefs: plan.nomorIbprRefs,
      ibprSnapshots: plan.ibprSnapshots,
      tingkatRisikoTerkait: plan.tingkatRisikoTerkait,
      referensiSumberLain: plan.referensiSumberLain,
      rincianRencana: plan.rincianRencana,
      totalJumlahUnit: plan.totalJumlahUnit,
      totalEstimasiAnggaran: plan.totalEstimasiAnggaran,
      anggaranDisetujui: newStatus === 'Disetujui' ? approvedBudget : plan.anggaranDisetujui,
      latarBelakang: plan.latarBelakang,
      risikoDikendalikan: plan.risikoDikendalikan,
      manfaatDiharapkan: plan.manfaatDiharapkan,
      dampakTidakDilaksanakan: plan.dampakTidakDilaksanakan,
      targetPenyelesaian: plan.targetPenyelesaian,
      prioritasPengajuan: plan.prioritasPengajuan,
      statusPengajuan: newStatus,
      catatanEvaluasi: evaluationNote || plan.catatanEvaluasi,
      dievaluasiOleh:
        newStatus === 'Dalam evaluasi' || newStatus === 'Direkomendasikan'
          ? actorName
          : plan.dievaluasiOleh,
      disetujuiOleh: newStatus === 'Disetujui' ? actorName : plan.disetujuiOleh,
      tanggalPersetujuan: newStatus === 'Disetujui' ? todayIso() : plan.tanggalPersetujuan,
    });
    setFormNotice(`Status usulan ${plan.nomorUsulan} diperbarui menjadi ${newStatus}.`);
  };

  // Verify realization transaction from Detail Modal
  const handleVerifyRealizationFromModal = async (real: InvestmentRealization) => {
    await onUpdateRealization(real.id, {
      nomorTransaksi: real.nomorTransaksi,
      tahunAnggaran: real.tahunAnggaran,
      tanggalTransaksi: real.tanggalTransaksi,
      kodeBagian: real.kodeBagian,
      namaBagian: real.namaBagian,
      kodeArea: real.kodeArea,
      namaArea: real.namaArea,
      namaProgram: real.namaProgram,
      kategoriInvestasi: real.kategoriInvestasi,
      penanggungJawab: real.penanggungJawab,
      rencanaId: real.rencanaId,
      nomorUsulanRef: real.nomorUsulanRef,
      hiradcIds: real.hiradcIds,
      nomorIbprRefs: real.nomorIbprRefs,
      anggaranDisetujuiRef: real.anggaranDisetujuiRef,
      jumlahDirencanakanRef: real.jumlahDirencanakanRef,
      rincianBarang: real.rincianBarang,
      subtotalTransaksi: real.subtotalTransaksi,
      totalPajak: real.totalPajak,
      biayaTambahan: real.biayaTambahan,
      totalTransaksi: real.totalTransaksi,
      sumberAnggaran: real.sumberAnggaran,
      nomorPoSpk: real.nomorPoSpk,
      namaPenyedia: real.namaPenyedia,
      nomorInvoice: real.nomorInvoice,
      nilaiKomitmenPengadaan: real.nilaiKomitmenPengadaan,
      nilaiBarangDiterima: real.nilaiBarangDiterima,
      nilaiPembayaran: real.nilaiPembayaran,
      tanggalPembayaran: real.tanggalPembayaran,
      statusPembayaran: real.statusPembayaran,
      statusPenerimaan: real.statusPenerimaan,
      dokumenDigital: real.dokumenDigital,
      statusTransaksi: 'Terverifikasi',
      keteranganRealisasi: real.keteranganRealisasi,
    });
    setFormNotice(`Transaksi realisasi ${real.nomorTransaksi} telah diverifikasi.`);
  };

  // Filtered & sorted realizations list
  const filteredRealizations = useMemo(() => {
    const q = realSearch.trim().toLowerCase();
    const list = realizations.filter((r) => {
      if (realFilterYear && r.tahunAnggaran !== realFilterYear) return false;
      if (realFilterUnit && r.kodeBagian !== realFilterUnit) return false;
      if (realFilterCat && r.kategoriInvestasi !== realFilterCat) return false;
      if (!q) return true;
      return (
        r.nomorTransaksi.toLowerCase().includes(q) ||
        r.namaProgram.toLowerCase().includes(q) ||
        r.namaBagian.toLowerCase().includes(q) ||
        (r.namaPenyedia || '').toLowerCase().includes(q) ||
        (r.nomorUsulanRef || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (realSort === 'date_asc') return a.tanggalTransaksi.localeCompare(b.tanggalTransaksi);
      if (realSort === 'amount_desc') return b.totalTransaksi - a.totalTransaksi;
      if (realSort === 'amount_asc') return a.totalTransaksi - b.totalTransaksi;
      return b.tanggalTransaksi.localeCompare(a.tanggalTransaksi);
    });
  }, [realizations, realSearch, realFilterUnit, realFilterCat, realFilterYear, realSort]);

  // Filtered & sorted plans list
  const filteredPlans = useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    const priorityRank: Record<InvestmentPriority, number> = {
      'Kritis / Segera': 4,
      Tinggi: 3,
      Sedang: 2,
      Rendah: 1,
    };
    const list = plans.filter((p) => {
      if (planFilterYear && p.tahunRencana !== planFilterYear) return false;
      if (planFilterUnit && p.kodeBagian !== planFilterUnit) return false;
      if (planFilterStatus && p.statusPengajuan !== planFilterStatus) return false;
      if (!q) return true;
      return (
        p.nomorUsulan.toLowerCase().includes(q) ||
        p.namaProgram.toLowerCase().includes(q) ||
        p.namaBagian.toLowerCase().includes(q) ||
        (p.nomorIbprRefs || []).join(',').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (planSort === 'amount_desc') return b.totalEstimasiAnggaran - a.totalEstimasiAnggaran;
      if (planSort === 'priority')
        return (priorityRank[b.prioritasPengajuan] || 0) - (priorityRank[a.prioritasPengajuan] || 0);
      return b.tanggalPengajuan.localeCompare(a.tanggalPengajuan);
    });
  }, [plans, planSearch, planFilterUnit, planFilterStatus, planFilterYear, planSort]);

  // Dashboard / Monitoring Aggregations (Strictly computed from database records)
  const monitoringStats = useMemo(() => {
    const nonDraftReals = realizations.filter((r) => r.statusTransaksi !== 'Draft');
    const totalRealisasi = nonDraftReals.reduce((acc, r) => acc + (r.totalTransaksi || 0), 0);
    const totalKomitmen = nonDraftReals.reduce((acc, r) => acc + (r.nilaiKomitmenPengadaan || 0), 0);
    const totalBast = nonDraftReals.reduce((acc, r) => acc + (r.nilaiBarangDiterima || 0), 0);
    const totalDibayar = nonDraftReals.reduce((acc, r) => acc + (r.nilaiPembayaran || 0), 0);

    const activePlans = plans.filter((p) => p.statusPengajuan !== 'Ditolak');
    const totalRencana = activePlans.reduce((acc, p) => acc + (p.totalEstimasiAnggaran || 0), 0);
    const approvedPlans = plans.filter(
      (p) => p.statusPengajuan === 'Disetujui' || p.statusPengajuan === 'Direalisasikan'
    );
    const totalDisetujui = approvedPlans.reduce(
      (acc, p) => acc + (p.anggaranDisetujui || p.totalEstimasiAnggaran || 0),
      0
    );
    const pendingPlans = plans.filter((p) =>
      ['Draft', 'Diajukan', 'Dalam evaluasi', 'Direkomendasikan', 'Ditunda'].includes(p.statusPengajuan)
    );
    const totalUsulanBelumDisetujui = pendingPlans.reduce(
      (acc, p) => acc + (p.totalEstimasiAnggaran || 0),
      0
    );

    const ibprPlans = plans.filter(
      (p) => p.sumberKebutuhan === 'IBPR/HIRADC' || (p.hiradcIds && p.hiradcIds.length > 0)
    );
    const totalInvestasiDariIbpr = ibprPlans.reduce((acc, p) => acc + (p.totalEstimasiAnggaran || 0), 0);

    const nonBudgetSet = new Set(nonBudgetIbprIds);
    const plannedHiradcIds = new Set(activePlans.flatMap((p) => p.hiradcIds || []));
    const unbudgetedIbpr = hiradcAssessments.filter(
      (h) => !nonBudgetSet.has(h.id) && !plannedHiradcIds.has(h.id)
    );

    // By Year
    const yearMap = new Map<number, { rencana: number; disetujui: number; realisasi: number }>();
    activePlans.forEach((p) => {
      const cur = yearMap.get(p.tahunRencana) || { rencana: 0, disetujui: 0, realisasi: 0 };
      cur.rencana += p.totalEstimasiAnggaran || 0;
      if (p.statusPengajuan === 'Disetujui' || p.statusPengajuan === 'Direalisasikan') {
        cur.disetujui += p.anggaranDisetujui || p.totalEstimasiAnggaran || 0;
      }
      yearMap.set(p.tahunRencana, cur);
    });
    nonDraftReals.forEach((r) => {
      const cur = yearMap.get(r.tahunAnggaran) || { rencana: 0, disetujui: 0, realisasi: 0 };
      cur.realisasi += r.totalTransaksi || 0;
      yearMap.set(r.tahunAnggaran, cur);
    });

    // By Unit
    const unitMap = new Map<string, { rencana: number; disetujui: number; realisasi: number }>();
    activePlans.forEach((p) => {
      const cur = unitMap.get(p.namaBagian) || { rencana: 0, disetujui: 0, realisasi: 0 };
      cur.rencana += p.totalEstimasiAnggaran || 0;
      if (p.statusPengajuan === 'Disetujui' || p.statusPengajuan === 'Direalisasikan') {
        cur.disetujui += p.anggaranDisetujui || p.totalEstimasiAnggaran || 0;
      }
      unitMap.set(p.namaBagian, cur);
    });
    nonDraftReals.forEach((r) => {
      const cur = unitMap.get(r.namaBagian) || { rencana: 0, disetujui: 0, realisasi: 0 };
      cur.realisasi += r.totalTransaksi || 0;
      unitMap.set(r.namaBagian, cur);
    });

    // By Category
    const catMap = new Map<string, { rencana: number; disetujui: number; realisasi: number }>();
    activePlans.forEach((p) => {
      const cur = catMap.get(p.kategoriInvestasi) || { rencana: 0, disetujui: 0, realisasi: 0 };
      cur.rencana += p.totalEstimasiAnggaran || 0;
      if (p.statusPengajuan === 'Disetujui' || p.statusPengajuan === 'Direalisasikan') {
        cur.disetujui += p.anggaranDisetujui || p.totalEstimasiAnggaran || 0;
      }
      catMap.set(p.kategoriInvestasi, cur);
    });
    nonDraftReals.forEach((r) => {
      const cur = catMap.get(r.kategoriInvestasi) || { rencana: 0, disetujui: 0, realisasi: 0 };
      cur.realisasi += r.totalTransaksi || 0;
      catMap.set(r.kategoriInvestasi, cur);
    });

    return {
      totalRealisasi,
      totalKomitmen,
      totalBast,
      totalDibayar,
      totalRencana,
      totalDisetujui,
      totalUsulanBelumDisetujui,
      pendingCount: pendingPlans.length,
      totalInvestasiDariIbpr,
      ibprPlanCount: ibprPlans.length,
      unbudgetedIbprCount: unbudgetedIbpr.length,
      byYear: Array.from(yearMap.entries()).sort((a, b) => a[0] - b[0]),
      byUnit: Array.from(unitMap.entries()).sort((a, b) => b[1].realisasi + b[1].rencana - (a[1].realisasi + a[1].rencana)),
      byCategory: Array.from(catMap.entries()).sort((a, b) => b[1].realisasi + b[1].rencana - (a[1].realisasi + a[1].rencana)),
      approvedPlans,
    };
  }, [plans, realizations, hiradcAssessments, nonBudgetIbprIds]);

  const currentSubMeta =
    INVESTMENT_SUBMENUS.find((s) => s.id === activeSubmenu) || INVESTMENT_SUBMENUS[0];

  // Duplicate check warning in Plan form for selected IBPR IDs
  const duplicatePlanWarning = useMemo(() => {
    if (planHiradcIds.length === 0) return [];
    return plans.filter(
      (p) =>
        p.id !== editingPlanId &&
        p.statusPengajuan !== 'Ditolak' &&
        p.hiradcIds.some((id) => planHiradcIds.includes(id))
    );
  }, [plans, planHiradcIds, editingPlanId]);

  const canWriteRealization = canEdit || isFinanceUnitHead;
  const availableYears = useMemo(() => {
    const s = new Set<number>([2025, 2026, 2027, selectedYear]);
    plans.forEach((p) => s.add(p.tahunRencana));
    realizations.forEach((r) => s.add(r.tahunAnggaran));
    return Array.from(s).sort((a, b) => a - b);
  }, [plans, realizations, selectedYear]);

  // ==================== SHARED TABLE RENDERERS ====================
  const renderRealizationTable = () => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0B3A53]">
            Daftar Realisasi Investasi K3 ({filteredRealizations.length} transaksi)
          </h3>
          <p className="text-xs text-slate-500">
            Catatan pengeluaran aktual investasi K3 lengkap dengan komitmen PO/SPK, BAST, dan pembayaran.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={realSearch}
              onChange={(e) => setRealSearch(e.target.value)}
              placeholder="Cari no, program, penyedia..."
              className="pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white w-48"
            />
          </div>
          <select
            value={realFilterYear}
            onChange={(e) => setRealFilterYear(Number(e.target.value))}
            aria-label="Filter Tahun Realisasi"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50"
          >
            <option value={0}>Semua Tahun</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                TA {y}
              </option>
            ))}
          </select>
          <select
            value={realFilterUnit}
            onChange={(e) => setRealFilterUnit(e.target.value)}
            aria-label="Filter Unit Kerja Realisasi"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50 max-w-[150px]"
          >
            <option value="">Semua Unit</option>
            {masterData.bagian.map((b) => (
              <option key={b.kodeBagian} value={b.kodeBagian}>
                {b.namaBagian}
              </option>
            ))}
          </select>
          <select
            value={realFilterCat}
            onChange={(e) => setRealFilterCat(e.target.value)}
            aria-label="Filter Kategori Realisasi"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50 max-w-[160px]"
          >
            <option value="">Semua Kategori</option>
            {INVESTMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={realSort}
            onChange={(e) =>
              setRealSort(e.target.value as 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc')
            }
            aria-label="Urutkan Realisasi"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50"
          >
            <option value="date_desc">Terbaru</option>
            <option value="date_asc">Terlama</option>
            <option value="amount_desc">Nilai Tertinggi</option>
            <option value="amount_asc">Nilai Terendah</option>
          </select>
          <button
            type="button"
            onClick={() =>
              exportInvestmentReportExcel('realisasi', plans, filteredRealizations, hiradcAssessments, realFilterYear)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
            Ekspor Excel
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-3 py-2.5 whitespace-nowrap">Nomor Transaksi</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Tanggal</th>
              <th className="px-3 py-2.5">Unit Kerja</th>
              <th className="px-3 py-2.5">Nama Program</th>
              <th className="px-3 py-2.5">Kategori</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Komitmen PO/SPK</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Total Realisasi</th>
              <th className="px-3 py-2.5">Status Pembayaran</th>
              <th className="px-3 py-2.5">Status Penerimaan</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRealizations.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                  Belum ada data realisasi investasi K3 yang sesuai filter.
                </td>
              </tr>
            ) : (
              filteredRealizations.map((r) => {
                const linkedPlan = r.rencanaId ? plans.find((p) => p.id === r.rencanaId) || null : null;
                return (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3A53] whitespace-nowrap">
                      <div>{r.nomorTransaksi}</div>
                      <div className={`text-[10px] font-sans ${realizationStatusColorClass(r.statusTransaksi)}`}>
                        {r.statusTransaksi}
                        {r.nomorUsulanRef ? ` • Ref ${r.nomorUsulanRef}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{r.tanggalTransaksi}</td>
                    <td className="px-3 py-2.5 text-slate-700">
                      <div className="font-medium">{r.namaBagian}</div>
                      <div className="text-[11px] text-slate-400">{r.namaArea}</div>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900 max-w-[220px]">
                      <div className="line-clamp-2">{r.namaProgram}</div>
                      <div className="text-[11px] text-slate-400">{r.namaPenyedia || '-'}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 max-w-[160px]">{r.kategoriInvestasi}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatRupiah(r.nilaiKomitmenPengadaan)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      <div className="font-bold text-slate-900">{formatRupiah(r.totalTransaksi)}</div>
                      <div className="text-[11px] text-[#15803D]">
                        Dibayar: {formatRupiah(r.nilaiPembayaran)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={
                          r.statusPembayaran === 'Lunas'
                            ? 'text-[#15803D] font-semibold'
                            : r.statusPembayaran === 'Pembayaran Bertahap (DP)'
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-600'
                        }
                      >
                        {r.statusPembayaran}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{r.statusPenerimaan}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailRealization(r)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0B3A53] hover:bg-slate-100"
                          title="Lihat Detail & Dokumen"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canWriteRealization && (
                          <button
                            type="button"
                            onClick={() => handleEditRealization(r)}
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0B3A53] hover:bg-slate-100"
                            title="Edit Transaksi"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => exportInvestmentRealizationPdf(r, linkedPlan)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0B3A53] hover:bg-slate-100"
                          title="Cetak Bukti PDF"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onDeleteRealization(r.id)}
                            className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50"
                            title="Hapus Transaksi"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderPlanTable = () => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0B3A53]">
            Daftar Usulan Rencana Investasi K3 ({filteredPlans.length} usulan)
          </h3>
          <p className="text-xs text-slate-500">
            Usulan berstatus <strong>Disetujui</strong> dapat langsung ditindaklanjuti melalui tombol INPUT REALISASI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={planSearch}
              onChange={(e) => setPlanSearch(e.target.value)}
              placeholder="Cari no usulan, program, IBPR..."
              className="pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white w-48"
            />
          </div>
          <select
            value={planFilterYear}
            onChange={(e) => setPlanFilterYear(Number(e.target.value))}
            aria-label="Filter Tahun Rencana"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50"
          >
            <option value={0}>Semua Tahun</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                TA {y}
              </option>
            ))}
          </select>
          <select
            value={planFilterUnit}
            onChange={(e) => setPlanFilterUnit(e.target.value)}
            aria-label="Filter Unit Pengusul"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50 max-w-[150px]"
          >
            <option value="">Semua Unit</option>
            {masterData.bagian.map((b) => (
              <option key={b.kodeBagian} value={b.kodeBagian}>
                {b.namaBagian}
              </option>
            ))}
          </select>
          <select
            value={planFilterStatus}
            onChange={(e) => setPlanFilterStatus(e.target.value)}
            aria-label="Filter Status Usulan"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50"
          >
            <option value="">Semua Status</option>
            {INVESTMENT_PLAN_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            value={planSort}
            onChange={(e) =>
              setPlanSort(e.target.value as 'date_desc' | 'amount_desc' | 'priority')
            }
            aria-label="Urutkan Rencana"
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50"
          >
            <option value="date_desc">Terbaru</option>
            <option value="amount_desc">Estimasi Tertinggi</option>
            <option value="priority">Prioritas Tertinggi</option>
          </select>
          <button
            type="button"
            onClick={() =>
              exportInvestmentReportExcel('rencana', filteredPlans, realizations, hiradcAssessments, planFilterYear)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
            Ekspor Excel
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-3 py-2.5 whitespace-nowrap">Nomor Usulan</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Tahun</th>
              <th className="px-3 py-2.5">Unit Pengusul</th>
              <th className="px-3 py-2.5">Nama Program</th>
              <th className="px-3 py-2.5">Dasar & Ref. IBPR</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Estimasi Biaya</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Anggaran Disetujui</th>
              <th className="px-3 py-2.5">Prioritas</th>
              <th className="px-3 py-2.5">Status Pengajuan</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredPlans.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                  Belum ada usulan rencana investasi K3 yang sesuai filter.
                </td>
              </tr>
            ) : (
              filteredPlans.map((p) => {
                const progress = computePlanRealizationProgress(p, realizations);
                const canDoRealization =
                  canWriteRealization &&
                  (p.statusPengajuan === 'Disetujui' ||
                    (p.statusPengajuan === 'Direalisasikan' && progress.sisaAnggaran > 0));
                return (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3A53] whitespace-nowrap">
                      <div>{p.nomorUsulan}</div>
                      <div className="text-[11px] font-sans text-slate-400">{p.tanggalPengajuan}</div>
                    </td>
                    <td className="px-3 py-2.5 font-semibold tabular-nums text-slate-700 whitespace-nowrap">
                      {p.tahunRencana}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      <div className="font-medium">{p.namaBagian}</div>
                      <div className="text-[11px] text-slate-400">{p.namaArea}</div>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900 max-w-[220px]">
                      <div className="line-clamp-2">{p.namaProgram}</div>
                      <div className="text-[11px] text-slate-400">{p.kategoriInvestasi}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      <div className="font-medium">{p.sumberKebutuhan}</div>
                      {p.nomorIbprRefs.length > 0 && (
                        <div className="text-[11px] font-mono text-[#0B3A53]">
                          {p.nomorIbprRefs.join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                      {formatRupiah(p.totalEstimasiAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      <div className="font-bold text-[#0B3A53]">{formatRupiah(p.anggaranDisetujui)}</div>
                      {progress.jumlahTransaksi > 0 && (
                        <div className="text-[11px] text-[#15803D]">
                          Serapan {progress.persentaseRealisasi}%
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={
                          p.prioritasPengajuan === 'Kritis / Segera'
                            ? 'text-red-700 font-bold'
                            : p.prioritasPengajuan === 'Tinggi'
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-600'
                        }
                      >
                        {p.prioritasPengajuan}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className={planStatusColorClass(p.statusPengajuan)}>
                        {p.statusPengajuan}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canDoRealization && (
                          <button
                            type="button"
                            onClick={() => handleStartRealizationFromPlan(p)}
                            className="px-2.5 py-1 rounded bg-[#15803D] text-white text-[11px] font-bold hover:bg-emerald-800 whitespace-nowrap"
                          >
                            INPUT REALISASI
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailPlan(p)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0B3A53] hover:bg-slate-100"
                          title="Lihat Detail & Evaluasi"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canEdit && p.statusPengajuan !== 'Direalisasikan' && (
                          <button
                            type="button"
                            onClick={() => handleEditPlan(p)}
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0B3A53] hover:bg-slate-100"
                            title="Edit Rencana"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => exportInvestmentPlanPdf(p, realizations)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0B3A53] hover:bg-slate-100"
                          title="Cetak Usulan PDF"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onDeletePlan(p.id)}
                            className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50"
                            title="Hapus Usulan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Submenu Strip & Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0B3A53]">
              Manajemen Investasi K3 — {currentSubMeta.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{currentSubMeta.description}</p>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-3 shrink-0">
            <span>
              Rencana Aktif:{' '}
              <strong className="text-[#0B3A53] tabular-nums">{plans.length}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Realisasi Tercatat:{' '}
              <strong className="text-[#15803D] tabular-nums">{realizations.length}</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-t border-slate-100 pt-3">
          {INVESTMENT_SUBMENUS.map((sub) => {
            const active = activeSubmenu === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setFormError(null);
                  onChangeSubmenu(sub.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0B3A53] text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {sub.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Feedback Banners */}
      {formError && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800 flex items-start justify-between gap-2 no-print">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="text-red-600 font-semibold hover:underline"
          >
            Tutup
          </button>
        </div>
      )}
      {formNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-800 flex items-start justify-between gap-2 no-print">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
            <span>{formNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormNotice(null)}
            className="text-emerald-700 font-semibold hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* ==================== SUBMENU 1: INPUT REALISASI INVESTASI K3 ==================== */}
      {activeSubmenu === 'realisasi' && (
        <div className="space-y-5">
          {canWriteRealization ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-[#0B3A53]">
                    {editingRealId
                      ? `Edit Transaksi Realisasi (${realNomorTransaksi})`
                      : 'Formulir Digital Input Realisasi Investasi K3'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Catat transaksi pengadaan, rincian barang/jasa, komitmen PO/SPK, penerimaan BAST, pembayaran aktual, serta dokumen bukti digital.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {editingRealId && (
                    <button
                      type="button"
                      onClick={resetRealizationForm}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Batal Edit
                    </button>
                  )}
                </div>
              </div>

              {/* Linked Approved Plan Tracker Banner */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Tautkan ke Usulan Rencana Disetujui (Opsional)
                    </label>
                    <select
                      value={realRencanaId}
                      onChange={(e) => {
                        const chosen = plans.find((p) => p.id === e.target.value);
                        if (!chosen) {
                          setRealRencanaId('');
                          setRealNomorUsulanRef('');
                          setRealAnggaranDisetujuiRef(0);
                          setRealJumlahDirencanakanRef(0);
                          return;
                        }
                        handleStartRealizationFromPlan(chosen);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="">-- Pengadaan Langsung / Tanpa Referensi Rencana --</option>
                      {plans
                        .filter(
                          (p) =>
                            p.statusPengajuan === 'Disetujui' ||
                            p.statusPengajuan === 'Direalisasikan' ||
                            p.id === realRencanaId
                        )
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nomorUsulan} — {p.namaProgram} ({formatRupiah(p.anggaranDisetujui || p.totalEstimasiAnggaran)})
                          </option>
                        ))}
                    </select>
                  </div>
                  {linkedRealPlanObj && linkedPlanProgress && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div className="bg-white border border-slate-200 rounded-lg p-2">
                        <span className="text-slate-500 block">Anggaran Disetujui</span>
                        <strong className="text-[#0B3A53] tabular-nums">
                          {formatRupiah(linkedPlanProgress.anggaranDisetujui)}
                        </strong>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2">
                        <span className="text-slate-500 block">Sudah Realisasi</span>
                        <strong className="text-slate-800 tabular-nums">
                          {formatRupiah(linkedPlanProgress.totalTransaksiRealisasi)}
                        </strong>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2">
                        <span className="text-slate-500 block">Sisa Anggaran</span>
                        <strong className="text-[#15803D] tabular-nums">
                          {formatRupiah(linkedPlanProgress.sisaAnggaran)}
                        </strong>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2">
                        <span className="text-slate-500 block">Serapan / IBPR</span>
                        <strong className="text-slate-800">
                          {linkedPlanProgress.persentaseRealisasi}% •{' '}
                          {realNomorIbprRefs.join(', ') || 'Non-IBPR'}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 1. Identitas Transaksi */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Identitas Transaksi
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nomor Transaksi (Otomatis)</label>
                    <input
                      type="text"
                      value={realNomorTransaksi}
                      onChange={(e) => setRealNomorTransaksi(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono font-semibold text-[#0B3A53]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tahun Anggaran</label>
                    <input
                      type="number"
                      min={2020}
                      max={2099}
                      value={realTahunAnggaran}
                      onChange={(e) => setRealTahunAnggaran(Number(e.target.value) || selectedYear)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tanggal Transaksi</label>
                    <input
                      type="date"
                      value={realTanggal}
                      onChange={(e) => setRealTanggal(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Penanggung Jawab</label>
                    <input
                      type="text"
                      value={realPenanggungJawab}
                      onChange={(e) => setRealPenanggungJawab(e.target.value)}
                      placeholder="Nama Penanggung Jawab"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Unit Kerja</label>
                    <select
                      value={realKodeBagian}
                      onChange={(e) => setRealKodeBagian(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {masterData.bagian.map((b) => (
                        <option key={b.kodeBagian} value={b.kodeBagian}>
                          {b.namaBagian} ({b.kodeBagian})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Lokasi Penggunaan</label>
                    <select
                      value={realKodeArea}
                      onChange={(e) => setRealKodeArea(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {masterData.area.map((a) => (
                        <option key={a.kodeArea} value={a.kodeArea}>
                          {a.namaArea} ({a.zona})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Kategori Investasi K3</label>
                    <select
                      value={realKategori}
                      onChange={(e) => setRealKategori(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {INVESTMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama Program / Kegiatan K3</label>
                    <input
                      type="text"
                      value={realNamaProgram}
                      onChange={(e) => setRealNamaProgram(e.target.value)}
                      placeholder="Contoh: Pengadaan APD & Gas Detector IPA"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Rincian Investasi (Dynamic Line Items Table) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    2. Rincian Investasi Barang / Jasa (Perhitungan Otomatis)
                  </h4>
                  <button
                    type="button"
                    onClick={() => setRealItems((prev) => [...prev, createEmptyRealizationItem()])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B3A53] text-white text-xs font-semibold hover:bg-[#092e42]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris Barang
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs text-left min-w-[860px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-2.5 py-2">Nama Barang / Jasa</th>
                        <th className="px-2.5 py-2">Spesifikasi</th>
                        <th className="px-2.5 py-2 w-20 text-right">Jumlah</th>
                        <th className="px-2.5 py-2 w-28">Satuan</th>
                        <th className="px-2.5 py-2 w-36 text-right">Harga Satuan (Rp)</th>
                        <th className="px-2.5 py-2 w-32 text-right">Subtotal</th>
                        <th className="px-2.5 py-2 w-20 text-right">Pajak (%)</th>
                        <th className="px-2.5 py-2 w-36 text-right">Total Biaya</th>
                        <th className="px-2.5 py-2 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {realItems.map((item, idx) => (
                        <tr key={idx}>
                          <td className="p-2">
                            <input
                              type="text"
                              value={item.namaBarang}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRealItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, namaBarang: val } : row))
                                );
                              }}
                              placeholder="Nama barang / jasa..."
                              className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={item.spesifikasi}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRealItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, spesifikasi: val } : row))
                                );
                              }}
                              placeholder="Merek / tipe / standar SNI"
                              className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={1}
                              value={item.jumlah}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setRealItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? recalcRealizationItem({ ...row, jumlah: val }) : row
                                  )
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={item.satuan}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRealItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, satuan: val } : row))
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 bg-white"
                            >
                              {SATUAN_OPTIONS.map((sat) => (
                                <option key={sat} value={sat}>
                                  {sat}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={0}
                              value={item.hargaSatuan}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setRealItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? recalcRealizationItem({ ...row, hargaSatuan: val }) : row
                                  )
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2 text-right font-medium text-slate-700 tabular-nums whitespace-nowrap">
                            {formatRupiah(item.subtotal)}
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={item.pajakPersen}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setRealItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? recalcRealizationItem({ ...row, pajakPersen: val }) : row
                                  )
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2 text-right font-bold text-[#0B3A53] tabular-nums whitespace-nowrap">
                            {formatRupiah(item.totalBiaya)}
                          </td>
                          <td className="p-2 text-center">
                            {realItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setRealItems((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1 rounded text-red-600 hover:bg-red-50"
                                title="Hapus Baris"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Transaction Total Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                  <div>
                    <span className="text-slate-500 block">Subtotal Barang / Jasa</span>
                    <strong className="text-sm text-slate-800 tabular-nums">
                      {formatRupiah(realSubtotal)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Total Pajak (PPN/PPh)</span>
                    <strong className="text-sm text-slate-800 tabular-nums">
                      {formatRupiah(realTotalPajak)}
                    </strong>
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-0.5">Biaya Tambahan / Ongkir / Pasang (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={realBiayaTambahan}
                      onChange={(e) => setRealBiayaTambahan(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-1 rounded border border-slate-200 bg-white tabular-nums font-semibold"
                    />
                  </div>
                  <div className="md:text-right">
                    <span className="text-slate-500 block">Total Nilai Transaksi</span>
                    <strong className="text-base text-[#0B3A53] tabular-nums">
                      {formatRupiah(realTotalTransaksi)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* 3. Informasi Pembayaran & Penerimaan */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    3. Informasi Pengadaan, Pembayaran & Penerimaan (Tanpa Perhitungan Ganda)
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setRealNilaiKomitmen(realTotalTransaksi);
                      setRealNilaiBarangDiterima(realTotalTransaksi);
                      setRealNilaiPembayaran(realTotalTransaksi);
                    }}
                    className="text-[11px] font-semibold text-[#0B3A53] hover:underline"
                  >
                    Samakan Nilai Komitmen, BAST & Pembayaran dengan Total Transaksi
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Sumber Anggaran</label>
                    <select
                      value={realSumberAnggaran}
                      onChange={(e) => setRealSumberAnggaran(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {SUMBER_ANGGARAN_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nomor PO / SPK</label>
                    <input
                      type="text"
                      value={realNomorPoSpk}
                      onChange={(e) => setRealNomorPoSpk(e.target.value)}
                      placeholder="Contoh: SPK/041/PENG/PTP/2026"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama Penyedia / Vendor</label>
                    <input
                      type="text"
                      value={realNamaPenyedia}
                      onChange={(e) => setRealNamaPenyedia(e.target.value)}
                      placeholder="Nama PT / CV Penyedia"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nomor Invoice / Kuitansi</label>
                    <input
                      type="text"
                      value={realNomorInvoice}
                      onChange={(e) => setRealNomorInvoice(e.target.value)}
                      placeholder="Nomor Invoice / Nota"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nilai Komitmen PO/SPK (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={realNilaiKomitmen}
                      onChange={(e) => setRealNilaiKomitmen(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nilai Barang Diterima / BAST (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={realNilaiBarangDiterima}
                      onChange={(e) => setRealNilaiBarangDiterima(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nilai Pembayaran Aktual (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={realNilaiPembayaran}
                      onChange={(e) => setRealNilaiPembayaran(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tanggal Pembayaran</label>
                    <input
                      type="date"
                      value={realTanggalPembayaran}
                      onChange={(e) => setRealTanggalPembayaran(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Status Pembayaran</label>
                    <select
                      value={realStatusPembayaran}
                      onChange={(e) =>
                        setRealStatusPembayaran(e.target.value as InvestmentPaymentStatus)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {PAYMENT_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Status Penerimaan Barang/Jasa</label>
                    <select
                      value={realStatusPenerimaan}
                      onChange={(e) =>
                        setRealStatusPenerimaan(e.target.value as InvestmentReceiptStatus)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {RECEIPT_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Catatan Realisasi</label>
                    <input
                      type="text"
                      value={realKeterangan}
                      onChange={(e) => setRealKeterangan(e.target.value)}
                      placeholder="Catatan tambahan distribusi / serah terima..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Dokumen Digital */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  4. Unggah Dokumen Digital Bukti Investasi K3 (Maks. 6 lampiran)
                </h4>
                <div className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                  <select
                    value={realUploadDocType}
                    onChange={(e) => setRealUploadDocType(e.target.value as InvestmentDocType)}
                    aria-label="Jenis Dokumen Digital"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white font-medium"
                  >
                    {INVESTMENT_DOC_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B3A53] text-white font-semibold cursor-pointer hover:bg-[#092e42]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pilih Berkas (JPG/PNG/PDF)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleUploadRealizationDoc}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Gambar dikompresi otomatis; berkas PDF maksimal 100 KB per file.
                  </span>
                </div>

                {realDocs.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                    {realDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2 bg-white"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Paperclip className="w-3.5 h-3.5 text-[#0B3A53] shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-[#0B3A53] text-[11px]">{doc.jenis}</p>
                            <p className="truncate text-slate-700">{doc.namaFile}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={doc.dataUrl}
                            download={doc.namaFile}
                            className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Unduh"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setRealDocs((prev) => prev.filter((x) => x.id !== doc.id))
                            }
                            className="p-1 rounded border border-slate-200 text-red-600 hover:bg-red-50"
                            title="Hapus Lampiran"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. Simpan Buttons */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  Data yang disimpan akan tercatat pada Audit Trail dan langsung memperbarui Dashboard Anggaran K3.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveRealization('Draft')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Simpan Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveRealization('Tercatat')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-xs text-[#0B3A53]">
              Mode monitoring baca-saja aktif untuk peran Anda. Anda dapat meninjau seluruh realisasi, melihat bukti digital, serta mencetak/mengekspor laporan.
            </div>
          )}

          {renderRealizationTable()}
        </div>
      )}

      {/* ==================== SUBMENU 2: INPUT RENCANA INVESTASI K3 ==================== */}
      {activeSubmenu === 'rencana' && (
        <div className="space-y-5">
          {canEdit ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-[#0B3A53]">
                    {editingPlanId
                      ? `Edit Usulan Rencana Investasi (${planNomorUsulan})`
                      : 'Formulir Digital Input Rencana Investasi K3'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Susun kebutuhan investasi K3 tahun anggaran berikutnya lengkap dengan ketertelusuran IBPR, rincian estimasi biaya, dan justifikasi risiko.
                  </p>
                </div>
                {editingPlanId && (
                  <button
                    type="button"
                    onClick={resetPlanForm}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Batal Edit
                  </button>
                )}
              </div>

              {/* 1. Identitas Rencana */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Identitas Usulan Rencana
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nomor Usulan (Otomatis)</label>
                    <input
                      type="text"
                      value={planNomorUsulan}
                      onChange={(e) => setPlanNomorUsulan(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono font-semibold text-[#0B3A53]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tahun Rencana Anggaran</label>
                    <input
                      type="number"
                      min={2024}
                      max={2099}
                      value={planTahunRencana}
                      onChange={(e) => setPlanTahunRencana(Number(e.target.value) || selectedYear + 1)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tanggal Pengajuan</label>
                    <input
                      type="date"
                      value={planTanggalPengajuan}
                      onChange={(e) => setPlanTanggalPengajuan(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Unit Pengusul</label>
                    <select
                      value={planKodeBagian}
                      onChange={(e) => setPlanKodeBagian(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {masterData.bagian.map((b) => (
                        <option key={b.kodeBagian} value={b.kodeBagian}>
                          {b.namaBagian} ({b.kodeBagian})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Lokasi / Area</label>
                    <select
                      value={planKodeArea}
                      onChange={(e) => setPlanKodeArea(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {masterData.area.map((a) => (
                        <option key={a.kodeArea} value={a.kodeArea}>
                          {a.namaArea} ({a.zona})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Kategori Investasi</label>
                    <select
                      value={planKategori}
                      onChange={(e) => setPlanKategori(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {INVESTMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama Pengusul</label>
                    <input
                      type="text"
                      value={planNamaPengusul}
                      onChange={(e) => setPlanNamaPengusul(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Penanggung Jawab</label>
                    <input
                      type="text"
                      value={planPenanggungJawab}
                      onChange={(e) => setPlanPenanggungJawab(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="block font-semibold text-slate-700 mb-1">Nama Program Investasi K3</label>
                    <input
                      type="text"
                      value={planNamaProgram}
                      onChange={(e) => setPlanNamaProgram(e.target.value)}
                      placeholder="Contoh: Pengadaan SCBA & Gas Detector Klorin IPA Teluk Buyung"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Dasar Pengajuan & Integrasi IBPR */}
              <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      2. Dasar Pengajuan & Ketertelusuran IBPR / HIRADC
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pilih sumber kebutuhan; jika bersumber dari IBPR/HIRADC, gunakan tombol AMBIL DATA DARI IBPR untuk sinkronisasi otomatis.
                    </p>
                  </div>
                  {planSumberKebutuhan === 'IBPR/HIRADC' && (
                    <button
                      type="button"
                      onClick={() => setShowIbprModal(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3A53] text-white text-xs font-bold hover:bg-[#092e42] shadow-sm"
                    >
                      <ShieldAlert className="w-4 h-4 text-amber-300" />
                      AMBIL DATA DARI IBPR
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Dasar / Sumber Kebutuhan</label>
                    <select
                      value={planSumberKebutuhan}
                      onChange={(e) =>
                        setPlanSumberKebutuhan(e.target.value as InvestmentSourceNeed)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {INVESTMENT_SOURCE_NEEDS.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tingkat Risiko Terkait</label>
                    <input
                      type="text"
                      value={planTingkatRisiko}
                      onChange={(e) => setPlanTingkatRisiko(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Referensi Dokumen / Sumber Lain (Opsional)
                    </label>
                    <input
                      type="text"
                      value={planReferensiSumberLain}
                      onChange={(e) => setPlanReferensiSumberLain(e.target.value)}
                      placeholder="No. Laporan Inspeksi / Audit / Kejadian"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>

                {duplicatePlanWarning.length > 0 && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Perhatian duplikasi: Item IBPR yang dipilih sudah tercantum pada usulan{' '}
                      <strong>
                        {duplicatePlanWarning.map((d) => `${d.nomorUsulan} (${d.statusPengajuan})`).join(', ')}
                      </strong>
                      . Pastikan pengajuan ini tidak menggandakan anggaran.
                    </span>
                  </div>
                )}

                {planIbprSnapshots.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-bold text-[#0B3A53]">
                      Data IBPR Tertaut ({planIbprSnapshots.length} item):{' '}
                      {planNomorIbprRefs.join(', ')}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {planIbprSnapshots.map((snap) => (
                        <div
                          key={snap.hiradcId}
                          className="bg-white border border-slate-200 rounded-lg p-2.5 text-[11px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-[#0B3A53]">
                            <span>{snap.nomorDokumen} — {snap.namaBagian}</span>
                            <span className="text-red-700">
                              L{snap.likelihood}×S{snap.severity} = {snap.skorRisiko} ({snap.tingkatRisiko})
                            </span>
                          </div>
                          <p className="text-slate-700 font-medium">{snap.aktivitasPekerjaan}</p>
                          <p className="text-slate-500">
                            Bahaya: {snap.sumberBahaya} • Risiko: {snap.risikoDampak}
                          </p>
                          <p className="text-slate-600">
                            Rekomendasi: {snap.rekomendasiTambahan}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Rincian Kebutuhan & Estimasi Biaya */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    3. Rincian Rencana Kebutuhan & Estimasi Biaya
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setPlanItems((prev) => [...prev, createEmptyPlanItem(planTahunRencana)])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B3A53] text-white text-xs font-semibold hover:bg-[#092e42]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris Rencana
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs text-left min-w-[960px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-2.5 py-2">Nama Barang / Jasa</th>
                        <th className="px-2.5 py-2">Spesifikasi Teknis</th>
                        <th className="px-2.5 py-2 w-20 text-right">Qty</th>
                        <th className="px-2.5 py-2 w-28">Satuan</th>
                        <th className="px-2.5 py-2 w-36 text-right">Est. Harga Satuan</th>
                        <th className="px-2.5 py-2 w-36 text-right">Total Estimasi</th>
                        <th className="px-2.5 py-2 w-36">Target Waktu</th>
                        <th className="px-2.5 py-2 w-32">Prioritas</th>
                        <th className="px-2.5 py-2 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {planItems.map((item, idx) => (
                        <tr key={idx}>
                          <td className="p-2">
                            <input
                              type="text"
                              value={item.namaBarang}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPlanItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, namaBarang: val } : row))
                                );
                              }}
                              placeholder="Nama investasi..."
                              className="w-full px-2.5 py-1.5 rounded border border-slate-200"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={item.spesifikasiTeknis}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPlanItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, spesifikasiTeknis: val } : row
                                  )
                                );
                              }}
                              placeholder="Spesifikasi teknis"
                              className="w-full px-2.5 py-1.5 rounded border border-slate-200"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={1}
                              value={item.jumlah}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setPlanItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? recalcPlanItem({ ...row, jumlah: val }) : row
                                  )
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={item.satuan}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPlanItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, satuan: val } : row))
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 bg-white"
                            >
                              {SATUAN_OPTIONS.map((sat) => (
                                <option key={sat} value={sat}>
                                  {sat}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={0}
                              value={item.estimasiHargaSatuan}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setPlanItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? recalcPlanItem({ ...row, estimasiHargaSatuan: val })
                                      : row
                                  )
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2 text-right font-bold text-[#0B3A53] tabular-nums whitespace-nowrap">
                            {formatRupiah(item.totalEstimasiBiaya)}
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={item.targetWaktuPengadaan}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPlanItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, targetWaktuPengadaan: val } : row
                                  )
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={item.prioritasKebutuhan}
                              onChange={(e) => {
                                const val = e.target.value as InvestmentPriority;
                                setPlanItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, prioritasKebutuhan: val } : row
                                  )
                                );
                              }}
                              className="w-full px-2 py-1.5 rounded border border-slate-200 bg-white"
                            >
                              {INVESTMENT_PRIORITIES.map((pr) => (
                                <option key={pr} value={pr}>
                                  {pr}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2 text-center">
                            {planItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setPlanItems((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1 rounded text-red-600 hover:bg-red-50"
                                title="Hapus Baris"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-slate-600">
                    Total Kuantitas Direncanakan: <strong className="tabular-nums">{planTotalUnit}</strong> item/unit
                  </span>
                  <span className="text-slate-700">
                    Total Estimasi Biaya Usulan:{' '}
                    <strong className="text-base text-[#0B3A53] tabular-nums">
                      {formatRupiah(planTotalEstimasi)}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 4. Justifikasi, Target & Prioritas */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  4. Justifikasi Kebutuhan & Prioritas Pengajuan
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Latar Belakang Kebutuhan</label>
                    <textarea
                      rows={2}
                      value={planLatarBelakang}
                      onChange={(e) => setPlanLatarBelakang(e.target.value)}
                      placeholder="Jelaskan urgensi kebutuhan berdasarkan temuan/IBPR/peraturan..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Risiko yang Dikendalikan</label>
                    <textarea
                      rows={2}
                      value={planRisikoDikendalikan}
                      onChange={(e) => setPlanRisikoDikendalikan(e.target.value)}
                      placeholder="Potensi cedera, paparan bahan kimia, kebakaran, atau kecelakaan..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Manfaat yang Diharapkan</label>
                    <textarea
                      rows={2}
                      value={planManfaat}
                      onChange={(e) => setPlanManfaat(e.target.value)}
                      placeholder="Penurunan skor risiko residual dan kepatuhan SMK3..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Dampak Jika Tidak Dilaksanakan</label>
                    <textarea
                      rows={2}
                      value={planDampakTidakDilaksanakan}
                      onChange={(e) => setPlanDampakTidakDilaksanakan(e.target.value)}
                      placeholder="Konsekuensi keselamatan kerja dan ketidaksesuaian regulasi..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Target Waktu Penyelesaian</label>
                    <input
                      type="date"
                      value={planTargetPenyelesaian}
                      onChange={(e) => setPlanTargetPenyelesaian(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Prioritas Pengajuan</label>
                    <select
                      value={planPrioritas}
                      onChange={(e) => setPlanPrioritas(e.target.value as InvestmentPriority)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {INVESTMENT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  {isInvestmentApprover && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Anggaran Disetujui (Khusus Approver, Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={planAnggaranDisetujui}
                        onChange={(e) => setPlanAnggaranDisetujui(Number(e.target.value) || 0)}
                        placeholder="Isi jika langsung disetujui"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500">
                  Evaluasi & persetujuan berjenjang dapat dilakukan langsung melalui tombol Detail pada tabel usulan di bawah.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSavePlan('Draft')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Simpan Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSavePlan('Diajukan')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3A53] text-white text-xs font-semibold hover:bg-[#092e42] disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Ajukan Usulan Rencana
                  </button>
                  {isInvestmentEvaluator && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSavePlan('Direkomendasikan')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 disabled:opacity-50"
                    >
                      Rekomendasikan
                    </button>
                  )}
                  {isInvestmentApprover && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSavePlan('Disetujui')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Setujui Anggaran
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-xs text-[#0B3A53]">
              Mode baca-saja untuk peran Anda. Anda dapat memantau seluruh usulan rencana dan mengunduh dokumen rekap.
            </div>
          )}

          {renderPlanTable()}
        </div>
      )}

      {/* ==================== SUBMENU 3: RENCANA INVESTASI DARI IBPR ==================== */}
      {activeSubmenu === 'ibpr' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B3A53]">
                  Integrasi Database IBPR / HIRADC ke Rencana Investasi K3
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih item pengendalian risiko yang membutuhkan pengadaan/anggaran. Item yang bersifat prosedural dapat ditandai Non-Anggaran agar tidak masuk antrean pengadaan.
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={ibprSelectedIds.length === 0}
                  onClick={() => {
                    const selected = hiradcAssessments.filter((h) => ibprSelectedIds.includes(h.id));
                    applyIbprRecordsToPlanForm(selected);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-45 shrink-0"
                >
                  <span>Buat Usulan Investasi dari IBPR Terpilih ({ibprSelectedIds.length})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ibprSearch}
                  onChange={(e) => setIbprSearch(e.target.value)}
                  placeholder="Cari nomor IBPR, unit kerja, bahaya, atau rekomendasi..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {[
                  { id: 'all', label: `Semua (${hiradcAssessments.length})` },
                  { id: 'unplanned', label: 'Belum Ada Usulan' },
                  { id: 'planned', label: 'Sudah Diusulkan' },
                  { id: 'high', label: 'Risiko Tinggi / Kritis' },
                  { id: 'non_budget', label: `Non-Anggaran (${nonBudgetIbprIds.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      setIbprFilterTab(
                        tab.id as 'all' | 'unplanned' | 'planned' | 'high' | 'non_budget'
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                      ibprFilterTab === tab.id
                        ? 'bg-[#0B3A53] text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {hiradcAssessments
              .filter((h) => {
                const isNonBudget = nonBudgetIbprIds.includes(h.id);
                const linked = plans.filter(
                  (p) => p.hiradcIds.includes(h.id) && p.statusPengajuan !== 'Ditolak'
                );
                if (ibprFilterTab === 'non_budget' && !isNonBudget) return false;
                if (ibprFilterTab === 'unplanned' && (isNonBudget || linked.length > 0)) return false;
                if (ibprFilterTab === 'planned' && linked.length === 0) return false;
                if (ibprFilterTab === 'high' && h.skorRisiko < 10) return false;
                const q = ibprSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  h.nomorDokumen.toLowerCase().includes(q) ||
                  h.namaBagian.toLowerCase().includes(q) ||
                  h.aktivitasPekerjaan.toLowerCase().includes(q) ||
                  h.sumberBahaya.toLowerCase().includes(q) ||
                  h.rencanaPengendalian.toLowerCase().includes(q)
                );
              })
              .map((h) => {
                const isNonBudget = nonBudgetIbprIds.includes(h.id);
                const linkedPlans = plans.filter((p) => p.hiradcIds.includes(h.id));
                const checked = ibprSelectedIds.includes(h.id);
                return (
                  <div
                    key={h.id}
                    className={`bg-white border rounded-xl p-4 transition-colors ${
                      checked
                        ? 'border-[#15803D] bg-emerald-50/30'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <input
                          type="checkbox"
                          disabled={isNonBudget || !canEdit}
                          checked={checked}
                          onChange={() =>
                            setIbprSelectedIds((prev) =>
                              prev.includes(h.id)
                                ? prev.filter((x) => x !== h.id)
                                : [...prev, h.id]
                            )
                          }
                          className="mt-1 rounded border-slate-300 text-[#15803D] focus:ring-[#15803D] disabled:opacity-40"
                          aria-label={`Pilih ${h.nomorDokumen}`}
                        />
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#0B3A53]">
                              {h.nomorDokumen}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="font-semibold text-slate-800">{h.namaBagian}</span>
                            <span className="text-slate-300">•</span>
                            <span className="text-slate-600">{h.namaArea}</span>
                            <span className="text-slate-300">•</span>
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
                          </div>
                          <p className="text-xs font-bold text-slate-900">{h.aktivitasPekerjaan}</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-600">
                            <div>
                              <span className="font-semibold text-slate-700">Sumber Bahaya & Risiko:</span>{' '}
                              {h.sumberBahaya} — {h.risikoDampak}
                            </div>
                            <div>
                              <span className="font-semibold text-slate-700">Pengendalian Eksisting:</span>{' '}
                              {h.hierarkiPengendalian} (Residual {h.residualSkor} — {h.residualTingkat})
                            </div>
                          </div>
                          <div className="text-xs text-[#0B3A53] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            <strong>Rekomendasi Pengendalian Tambahan:</strong> {h.rencanaPengendalian}
                          </div>
                          {linkedPlans.length > 0 && (
                            <div className="text-xs flex flex-wrap items-center gap-2 pt-1">
                              <span className="text-slate-500">Terhubung ke Usulan Investasi:</span>
                              {linkedPlans.map((lp) => (
                                <button
                                  key={lp.id}
                                  type="button"
                                  onClick={() => setDetailPlan(lp)}
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border border-slate-200 bg-white font-mono text-[11px] font-semibold text-[#0B3A53] hover:bg-slate-50"
                                >
                                  {lp.nomorUsulan} ({lp.statusPengajuan})
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-row lg:flex-col items-end justify-end gap-2 shrink-0">
                        {canEdit && !isNonBudget && (
                          <button
                            type="button"
                            onClick={() => applyIbprRecordsToPlanForm([h])}
                            className="px-3 py-1.5 rounded-lg bg-[#0B3A53] text-white text-xs font-semibold hover:bg-[#092e42] whitespace-nowrap"
                          >
                            Buat Usulan Tunggal
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setNonBudgetIbprIds((prev) =>
                                prev.includes(h.id)
                                  ? prev.filter((x) => x !== h.id)
                                  : [...prev, h.id]
                              );
                              setIbprSelectedIds((prev) => prev.filter((x) => x !== h.id));
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                          >
                            {isNonBudget
                              ? 'Kembalikan ke Butuh Anggaran'
                              : 'Tandai Non-Anggaran / Administratif'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ==================== SUBMENU 4: MONITORING ANGGARAN K3 ==================== */}
      {activeSubmenu === 'monitoring' && (
        <div className="space-y-5">
          {/* Top 6 KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Total Realisasi Investasi K3</p>
              <p className="text-xl font-bold text-[#15803D] tabular-nums mt-1">
                {formatRupiah(monitoringStats.totalRealisasi)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Pembayaran aktual lunas/DP: {formatRupiah(monitoringStats.totalDibayar)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Total Rencana Investasi Diajukan</p>
              <p className="text-xl font-bold text-[#0B3A53] tabular-nums mt-1">
                {formatRupiah(monitoringStats.totalRencana)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {plans.filter((p) => p.statusPengajuan !== 'Ditolak').length} program rencana aktif
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Total Anggaran Disetujui</p>
              <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                {formatRupiah(monitoringStats.totalDisetujui)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Serapan terhadap disetujui:{' '}
                <strong className="text-[#15803D]">
                  {monitoringStats.totalDisetujui > 0
                    ? Math.round(
                        (monitoringStats.totalRealisasi / monitoringStats.totalDisetujui) * 100
                      )
                    : 0}
                  %
                </strong>
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Usulan Belum Disetujui</p>
              <p className="text-xl font-bold text-amber-700 tabular-nums mt-1">
                {formatRupiah(monitoringStats.totalUsulanBelumDisetujui)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {monitoringStats.pendingCount} usulan dalam tahap Draft/Evaluasi/Rekomendasi
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Investasi K3 Bersumber dari IBPR</p>
              <p className="text-xl font-bold text-[#0B3A53] tabular-nums mt-1">
                {formatRupiah(monitoringStats.totalInvestasiDariIbpr)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {monitoringStats.ibprPlanCount} usulan terhubung langsung ke register risiko HIRADC
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Kebutuhan IBPR Belum Ada Anggaran</p>
              <p className="text-xl font-bold text-red-700 tabular-nums mt-1">
                {monitoringStats.unbudgetedIbprCount} item IBPR
              </p>
              <button
                type="button"
                onClick={() => onChangeSubmenu('ibpr')}
                className="text-[11px] font-semibold text-[#0B3A53] hover:underline mt-1"
              >
                Tinjau & ajukan usulan dari IBPR →
              </button>
            </div>
          </div>

          {/* 3-Stage Pipeline: Komitmen vs BAST vs Pembayaran */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
              Pemisahan Tahap Pengadaan (Mencegah Perhitungan Ganda Anggaran)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <span className="text-slate-500">1. Nilai Komitmen Pengadaan (PO/SPK)</span>
                <p className="text-base font-bold text-slate-900 tabular-nums mt-1">
                  {formatRupiah(monitoringStats.totalKomitmen)}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <span className="text-slate-500">2. Nilai Barang / Jasa Diterima (BAST)</span>
                <p className="text-base font-bold text-[#0B3A53] tabular-nums mt-1">
                  {formatRupiah(monitoringStats.totalBast)}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <span className="text-slate-500">3. Nilai Pembayaran Aktual (Lunas/DP)</span>
                <p className="text-base font-bold text-[#15803D] tabular-nums mt-1">
                  {formatRupiah(monitoringStats.totalDibayar)}
                </p>
              </div>
            </div>
          </div>

          {/* Perbandingan Tahun & Unit Kerja */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#0B3A53] flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Rencana vs Realisasi per Tahun Anggaran
              </h3>
              <div className="space-y-2.5 text-xs">
                {monitoringStats.byYear.map(([yr, v]) => {
                  const maxV = Math.max(v.rencana, v.disetujui, v.realisasi, 1);
                  return (
                    <div key={yr} className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-[#0B3A53]">
                        <span>Tahun Anggaran {yr}</span>
                        <span className="tabular-nums text-[#15803D]">
                          Realisasi {formatRupiah(v.realisasi)}
                        </span>
                      </div>
                      <div className="space-y-1 text-[11px] text-slate-600">
                        <div className="flex justify-between">
                          <span>Rencana ({formatRupiah(v.rencana)})</span>
                          <span>Disetujui ({formatRupiah(v.disetujui)})</span>
                        </div>
                        <div className="h-2 rounded bg-slate-100 overflow-hidden flex">
                          <div
                            className="bg-[#0B3A53]"
                            style={{ width: `${Math.min(100, (v.disetujui / maxV) * 100)}%` }}
                            title="Disetujui"
                          />
                          <div
                            className="bg-[#15803D]"
                            style={{ width: `${Math.min(100, (v.realisasi / maxV) * 100)}%` }}
                            title="Realisasi"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Realisasi & Anggaran per Unit Kerja
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2">Unit Kerja</th>
                      <th className="px-2.5 py-2 text-right">Rencana</th>
                      <th className="px-2.5 py-2 text-right">Disetujui</th>
                      <th className="px-2.5 py-2 text-right">Realisasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monitoringStats.byUnit.map(([unit, v]) => (
                      <tr key={unit}>
                        <td className="px-2.5 py-2 font-medium text-slate-800">{unit}</td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-slate-600">
                          {formatRupiah(v.rencana)}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-[#0B3A53] font-semibold">
                          {formatRupiah(v.disetujui)}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-[#15803D] font-bold">
                          {formatRupiah(v.realisasi)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Perbandingan Kategori */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0B3A53]">
              Rekapitulasi Investasi K3 per Kategori
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Kategori Investasi K3</th>
                    <th className="px-3 py-2 text-right">Total Rencana</th>
                    <th className="px-3 py-2 text-right">Anggaran Disetujui</th>
                    <th className="px-3 py-2 text-right">Realisasi Aktual</th>
                    <th className="px-3 py-2 w-40">Tingkat Serapan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monitoringStats.byCategory.map(([cat, v]) => {
                    const base = v.disetujui || v.rencana || 1;
                    const pct = Math.min(100, Math.round((v.realisasi / base) * 100));
                    return (
                      <tr key={cat}>
                        <td className="px-3 py-2 font-medium text-slate-800">{cat}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {formatRupiah(v.rencana)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[#0B3A53] font-semibold">
                          {formatRupiah(v.disetujui)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[#15803D] font-bold">
                          {formatRupiah(v.realisasi)}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded overflow-hidden">
                              <div className="h-full bg-[#15803D]" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="tabular-nums text-[11px] font-semibold w-9 text-right">
                              {pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Monitoring Realisasi dari Rencana Disetujui */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Monitoring Realisasi per Usulan Rencana Disetujui
              </h3>
              <p className="text-xs text-slate-500">
                Perbandingan anggaran disetujui, komitmen PO/SPK, penerimaan BAST, pembayaran aktual, sisa anggaran, dan persentase realisasi.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">No Usulan & Program</th>
                    <th className="px-3 py-2.5 text-right">Anggaran Disetujui</th>
                    <th className="px-3 py-2.5 text-right">Komitmen PO/SPK</th>
                    <th className="px-3 py-2.5 text-right">Realisasi Transaksi</th>
                    <th className="px-3 py-2.5 text-right">Sisa Anggaran</th>
                    <th className="px-3 py-2.5 text-right">Serapan (%)</th>
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monitoringStats.approvedPlans.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                        Belum ada usulan rencana investasi berstatus Disetujui.
                      </td>
                    </tr>
                  ) : (
                    monitoringStats.approvedPlans.map((p) => {
                      const pr = computePlanRealizationProgress(p, realizations);
                      return (
                        <tr key={p.id}>
                          <td className="px-3 py-2.5">
                            <div className="font-mono font-bold text-[#0B3A53]">{p.nomorUsulan}</div>
                            <div className="font-medium text-slate-900">{p.namaProgram}</div>
                            <div className="text-[11px] text-slate-500">
                              {p.namaBagian} • {p.nomorIbprRefs.join(', ') || p.sumberKebutuhan}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                            {formatRupiah(pr.anggaranDisetujui)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                            {formatRupiah(pr.totalKomitmenPoSpk)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-bold text-[#15803D]">
                            {formatRupiah(pr.totalTransaksiRealisasi)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                            {formatRupiah(pr.sisaAnggaran)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-bold">
                            {pr.persentaseRealisasi}%
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {canWriteRealization && (pr.sisaAnggaran > 0 || p.statusPengajuan === 'Disetujui') ? (
                              <button
                                type="button"
                                onClick={() => handleStartRealizationFromPlan(p)}
                                className="px-2.5 py-1 rounded bg-[#15803D] text-white text-[11px] font-bold hover:bg-emerald-800"
                              >
                                INPUT REALISASI
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDetailPlan(p)}
                                className="px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Detail
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBMENU 5: RIWAYAT INVESTASI K3 ==================== */}
      {activeSubmenu === 'riwayat' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRiwayatTab('realisasi')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                  riwayatTab === 'realisasi'
                    ? 'bg-[#0B3A53] text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700'
                }`}
              >
                Riwayat Realisasi Investasi ({realizations.length})
              </button>
              <button
                type="button"
                onClick={() => setRiwayatTab('rencana')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                  riwayatTab === 'rencana'
                    ? 'bg-[#0B3A53] text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700'
                }`}
              >
                Riwayat Rencana Investasi ({plans.length})
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              <span>Gunakan filter pencarian, tahun, unit, dan pengurutan langsung pada tabel di bawah.</span>
            </div>
          </div>

          {riwayatTab === 'realisasi' ? renderRealizationTable() : renderPlanTable()}
        </div>
      )}

      {/* ==================== SUBMENU 6: LAPORAN INVESTASI K3 ==================== */}
      {activeSubmenu === 'laporan' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
            <div>
              <h3 className="text-sm font-bold text-[#0B3A53]">
                Pusat Laporan & Ekspor Investasi K3 (Excel & PDF)
              </h3>
              <p className="text-xs text-slate-500">
                Hasilkan dokumen resmi laporan realisasi, usulan rencana, rekapitulasi anggaran per unit/kategori, serta matriks ketertelusuran IBPR.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={reportYearFilter}
                onChange={(e) => setReportYearFilter(Number(e.target.value))}
                aria-label="Filter Tahun Laporan"
                className="text-xs font-semibold border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
              >
                <option value={0}>Semua Tahun Anggaran</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    Tahun Anggaran {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Halaman
              </button>
              <button
                type="button"
                onClick={() =>
                  exportInvestmentReportExcel(
                    'semua',
                    plans,
                    realizations,
                    hiradcAssessments,
                    reportYearFilter
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Unduh Workbook Lengkap (.xlsx)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 no-print">
            {[
              {
                key: 'realisasi' as const,
                title: '1. Laporan Realisasi Investasi K3',
                desc: 'Memuat seluruh transaksi realisasi aktual, komitmen PO/SPK, BAST, pembayaran, dan status transaksi.',
                count: `${(reportYearFilter ? realizations.filter((r) => r.tahunAnggaran === reportYearFilter) : realizations).length} transaksi`,
              },
              {
                key: 'rencana' as const,
                title: '2. Laporan Rencana Investasi K3',
                desc: 'Memuat daftar usulan rencana anggaran K3, sumber kebutuhan, prioritas, estimasi biaya, dan anggaran disetujui.',
                count: `${(reportYearFilter ? plans.filter((p) => p.tahunRencana === reportYearFilter) : plans).length} usulan`,
              },
              {
                key: 'traceability' as const,
                title: '3. Matriks Ketertelusuran IBPR → Rencana → Realisasi',
                desc: 'Audit trail lengkap dari temuan bahaya HIRADC hingga usulan anggaran dan realisasi pengadaannya.',
                count: `${hiradcAssessments.length} item IBPR`,
              },
              {
                key: 'rekap_unit_kategori' as const,
                title: '4. Rekapitulasi Anggaran per Unit Kerja & Kategori',
                desc: 'Perbandingan rencana, anggaran disetujui, komitmen, dan pembayaran aktual per Bagian & Kategori.',
                count: `${monitoringStats.byUnit.length} unit kerja`,
              },
            ].map((card) => (
              <div
                key={card.key}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#0B3A53]">{card.title}</h4>
                    <span className="text-[11px] font-semibold text-slate-500">{card.count}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{card.desc}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      exportInvestmentReportExcel(
                        card.key,
                        plans,
                        realizations,
                        hiradcAssessments,
                        reportYearFilter
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
                    Ekspor Excel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportInvestmentReportPdf(
                        card.key,
                        plans,
                        realizations,
                        hiradcAssessments,
                        reportYearFilter
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3A53] text-white text-xs font-semibold hover:bg-[#092e42]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Ekspor PDF
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Printable Traceability Preview Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[#0B3A53] flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4" />
                  Pratinjau Matriks Ketertelusuran IBPR → Rencana → Realisasi
                </h4>
                <p className="text-xs text-slate-500">
                  Perumda Air Minum Tirta Patriot • Ringkasan keterhubungan identifikasi bahaya dan pengendalian investasi K3.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const headers = [
                    'Nomor IBPR',
                    'Unit Kerja',
                    'Sumber Bahaya',
                    'Risiko Awal',
                    'No Usulan',
                    'Status Usulan',
                    'Anggaran Disetujui',
                    'Realisasi Aktual',
                  ];
                  const rows = hiradcAssessments.map((h) => {
                    const lp = plans.filter((p) => p.hiradcIds.includes(h.id));
                    const lpIds = new Set(lp.map((p) => p.id));
                    const lr = realizations.filter(
                      (r) =>
                        r.statusTransaksi !== 'Draft' &&
                        ((r.rencanaId && lpIds.has(r.rencanaId)) || (r.hiradcIds || []).includes(h.id))
                    );
                    const app = lp.reduce(
                      (a, p) => a + (p.anggaranDisetujui || p.totalEstimasiAnggaran),
                      0
                    );
                    const real = lr.reduce((a, r) => a + (r.totalTransaksi || 0), 0);
                    return [
                      h.nomorDokumen,
                      h.namaBagian,
                      h.sumberBahaya,
                      `${h.tingkatRisiko} (${h.skorRisiko})`,
                      lp.map((p) => p.nomorUsulan).join(', ') || 'Belum Diusulkan',
                      lp.map((p) => p.statusPengajuan).join(', ') || '-',
                      app,
                      real,
                    ];
                  });
                  exportSingleModuleExcel(
                    'Matriks_Ketertelusuran_IBPR_Investasi_K3.xlsx',
                    'Traceability_IBPR',
                    headers,
                    rows
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 no-print"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Tabel
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Nomor IBPR</th>
                    <th className="px-3 py-2">Unit Kerja</th>
                    <th className="px-3 py-2">Bahaya & Pengendalian</th>
                    <th className="px-3 py-2">Risiko Awal</th>
                    <th className="px-3 py-2">Usulan Rencana Terkait</th>
                    <th className="px-3 py-2 text-right">Disetujui</th>
                    <th className="px-3 py-2 text-right">Realisasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hiradcAssessments.map((h) => {
                    const isNonBudget = nonBudgetIbprIds.includes(h.id);
                    const lp = plans.filter((p) => p.hiradcIds.includes(h.id));
                    const lpIds = new Set(lp.map((p) => p.id));
                    const lr = realizations.filter(
                      (r) =>
                        r.statusTransaksi !== 'Draft' &&
                        ((r.rencanaId && lpIds.has(r.rencanaId)) || (r.hiradcIds || []).includes(h.id))
                    );
                    const app = lp.reduce(
                      (a, p) => a + (p.anggaranDisetujui || p.totalEstimasiAnggaran),
                      0
                    );
                    const real = lr.reduce((a, r) => a + (r.totalTransaksi || 0), 0);
                    return (
                      <tr key={h.id}>
                        <td className="px-3 py-2 font-mono font-bold text-[#0B3A53] whitespace-nowrap">
                          {h.nomorDokumen}
                        </td>
                        <td className="px-3 py-2 text-slate-700">{h.namaBagian}</td>
                        <td className="px-3 py-2 text-slate-700 max-w-xs">
                          <div className="font-medium text-slate-900">{h.sumberBahaya}</div>
                          <div className="text-[11px] text-slate-500">{h.rencanaPengendalian}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {h.tingkatRisiko} ({h.skorRisiko})
                        </td>
                        <td className="px-3 py-2">
                          {lp.length > 0 ? (
                            lp.map((p) => (
                              <div key={p.id} className="font-mono text-[11px]">
                                {p.nomorUsulan} —{' '}
                                <span className={planStatusColorClass(p.statusPengajuan)}>
                                  {p.statusPengajuan}
                                </span>
                              </div>
                            ))
                          ) : (
                            <span className="text-slate-400">
                              {isNonBudget ? 'Non-Anggaran / Administratif' : 'Belum Diusulkan'}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(app)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-bold text-[#15803D]">
                          {formatRupiah(real)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <IbprPickerModal
        open={showIbprModal}
        onClose={() => setShowIbprModal(false)}
        hiradcAssessments={hiradcAssessments}
        existingPlans={plans}
        nonBudgetIbprIds={nonBudgetIbprIds}
        initialSelectedIds={planHiradcIds}
        onConfirm={applyIbprRecordsToPlanForm}
      />

      <PlanDetailModal
        key={detailPlan?.id || 'no-plan'}
        plan={detailPlan}
        realizations={realizations}
        canVerify={canVerify}
        isInvestmentEvaluator={isInvestmentEvaluator}
        isInvestmentApprover={isInvestmentApprover}
        canEdit={canEdit && !isExecutive}
        actorName={actorName}
        onClose={() => setDetailPlan(null)}
        onEditPlan={handleEditPlan}
        onStartRealization={handleStartRealizationFromPlan}
        onUpdatePlanStatus={handleUpdatePlanStatusFromModal}
      />

      <RealizationDetailModal
        key={detailRealization?.id || 'no-real'}
        realization={detailRealization}
        linkedPlan={
          detailRealization?.rencanaId
            ? plans.find((p) => p.id === detailRealization.rencanaId) || null
            : null
        }
        canEdit={canWriteRealization}
        canVerify={canVerify}
        isFinanceUnitHead={isFinanceUnitHead}
        onClose={() => setDetailRealization(null)}
        onEdit={handleEditRealization}
        onVerifyTransaction={handleVerifyRealizationFromModal}
      />
    </div>
  );
}
