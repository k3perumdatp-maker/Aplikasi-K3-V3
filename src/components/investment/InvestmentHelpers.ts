import {
  INVESTMENT_CATEGORIES,
  type HiradcAssessment,
  type InvestmentDocType,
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
} from '../../types/k3';

export interface InvestmentSubmenuMeta {
  id: InvestmentSubmenu;
  label: string;
  shortLabel: string;
  description: string;
}

export const INVESTMENT_SUBMENUS: InvestmentSubmenuMeta[] = [
  {
    id: 'realisasi',
    label: 'Input Realisasi Investasi K3',
    shortLabel: 'Input Realisasi',
    description: 'Catat pengeluaran investasi K3 aktual, rincian barang/jasa, pembayaran, dan bukti digital.',
  },
  {
    id: 'rencana',
    label: 'Input Rencana Investasi K3',
    shortLabel: 'Input Rencana',
    description: 'Susun usulan kebutuhan investasi K3 tahun anggaran berikutnya beserta justifikasi risiko.',
  },
  {
    id: 'ibpr',
    label: 'Rencana Investasi dari IBPR',
    shortLabel: 'Dari IBPR / HIRADC',
    description: 'Konversi pengendalian risiko HIRADC/IBPR yang membutuhkan anggaran menjadi usulan investasi.',
  },
  {
    id: 'monitoring',
    label: 'Monitoring Anggaran K3',
    shortLabel: 'Monitoring Anggaran',
    description: 'Pantau realisasi, komitmen PO/SPK, penerimaan BAST, sisa anggaran, dan kesenjangan IBPR.',
  },
  {
    id: 'riwayat',
    label: 'Riwayat Investasi K3',
    shortLabel: 'Riwayat Investasi',
    description: 'Telusuri seluruh riwayat usulan rencana, realisasi transaksi, dan dokumen pendukung.',
  },
  {
    id: 'laporan',
    label: 'Laporan Investasi K3',
    shortLabel: 'Laporan & Ekspor',
    description: 'Unduh laporan realisasi, rencana, rekapitulasi unit/kategori, dan matriks ketertelusuran IBPR.',
  },
];

export const INVESTMENT_SOURCE_NEEDS: InvestmentSourceNeed[] = [
  'IBPR/HIRADC',
  'Hasil inspeksi K3',
  'Hasil audit K3',
  'Kecelakaan kerja',
  'Near miss',
  'Evaluasi fasilitas K3',
  'Kewajiban peraturan',
  'Program kerja K3',
  'Kebutuhan lainnya',
];

export const INVESTMENT_PRIORITIES: InvestmentPriority[] = [
  'Kritis / Segera',
  'Tinggi',
  'Sedang',
  'Rendah',
];

export const INVESTMENT_PLAN_STATUSES: InvestmentPlanStatus[] = [
  'Draft',
  'Diajukan',
  'Dalam evaluasi',
  'Direkomendasikan',
  'Disetujui',
  'Ditolak',
  'Ditunda',
  'Direalisasikan',
];

export const INVESTMENT_DOC_TYPES: InvestmentDocType[] = [
  'Bukti Pembelian',
  'Invoice',
  'Kuitansi',
  'Foto Barang',
  'Berita Acara Serah Terima',
  'Dokumen Pendukung Lainnya',
];

export const PAYMENT_STATUS_OPTIONS: InvestmentPaymentStatus[] = [
  'Belum Dibayar',
  'Pembayaran Bertahap (DP)',
  'Lunas',
];

export const RECEIPT_STATUS_OPTIONS: InvestmentReceiptStatus[] = [
  'Belum Diterima',
  'Diterima Sebagian',
  'Diterima Lengkap (BAST)',
];

export const SATUAN_OPTIONS = [
  'Unit',
  'Set',
  'Pasang',
  'Buah',
  'Tabung',
  'Paket',
  'Lot',
  'Meter',
  'Box',
  'Orang / Sertifikat',
];

export const SUMBER_ANGGARAN_OPTIONS = [
  'RKAP K3',
  'RKAP Operasional Produksi',
  'RKAP Distribusi & Pemeliharaan',
  'Anggaran K3 / Pengadaan Darurat',
  'Anggaran Umum & SDM',
];

export const NON_BUDGET_IBPR_STORAGE_KEY = 'k3_tirta_patriot_non_budget_ibpr_v1';

export function generateNomorTransaksi(existing: InvestmentRealization[], year: number): string {
  const prefix = `INV-REAL-${year}-`;
  let maxSeq = 0;
  for (const item of existing) {
    if (item.nomorTransaksi.startsWith(prefix)) {
      const n = Number(item.nomorTransaksi.slice(prefix.length));
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function generateNomorUsulan(existing: InvestmentPlan[], year: number): string {
  const prefix = `INV-USL-${year}-`;
  let maxSeq = 0;
  for (const item of existing) {
    if (item.nomorUsulan.startsWith(prefix)) {
      const n = Number(item.nomorUsulan.slice(prefix.length));
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function createEmptyRealizationItem(): InvestmentRealizationItem {
  return {
    namaBarang: '',
    spesifikasi: '',
    jumlah: 1,
    satuan: 'Unit',
    hargaSatuan: 0,
    subtotal: 0,
    pajakPersen: 11,
    pajakNominal: 0,
    totalBiaya: 0,
  };
}

export function recalcRealizationItem(item: InvestmentRealizationItem): InvestmentRealizationItem {
  const jumlah = Math.max(0, Number(item.jumlah) || 0);
  const hargaSatuan = Math.max(0, Number(item.hargaSatuan) || 0);
  const pajakPersen = Math.min(100, Math.max(0, Number(item.pajakPersen) || 0));
  const subtotal = Math.round(jumlah * hargaSatuan);
  const pajakNominal = Math.round((subtotal * pajakPersen) / 100);
  return {
    ...item,
    jumlah,
    hargaSatuan,
    pajakPersen,
    subtotal,
    pajakNominal,
    totalBiaya: subtotal + pajakNominal,
  };
}

export function createEmptyPlanItem(targetYear = 2027): InvestmentPlanItem {
  return {
    namaBarang: '',
    spesifikasiTeknis: '',
    jumlah: 1,
    satuan: 'Unit',
    estimasiHargaSatuan: 0,
    totalEstimasiBiaya: 0,
    sumberHarga: 'Penawaran Vendor / E-Katalog',
    targetWaktuPengadaan: `Triwulan II ${targetYear}`,
    prioritasKebutuhan: 'Tinggi',
    keterangan: '',
  };
}

export function recalcPlanItem(item: InvestmentPlanItem): InvestmentPlanItem {
  const jumlah = Math.max(0, Number(item.jumlah) || 0);
  const estimasiHargaSatuan = Math.max(0, Number(item.estimasiHargaSatuan) || 0);
  return {
    ...item,
    jumlah,
    estimasiHargaSatuan,
    totalEstimasiBiaya: Math.round(jumlah * estimasiHargaSatuan),
  };
}

export function buildIbprSnapshotsFromHiradc(records: HiradcAssessment[]): InvestmentIbprSnapshot[] {
  return records.map((h) => ({
    hiradcId: h.id,
    nomorDokumen: h.nomorDokumen,
    namaBagian: h.namaBagian,
    namaArea: h.namaArea,
    aktivitasPekerjaan: h.aktivitasPekerjaan,
    sumberBahaya: h.sumberBahaya,
    risikoDampak: h.risikoDampak,
    likelihood: h.likelihood,
    severity: h.severity,
    skorRisiko: h.skorRisiko,
    tingkatRisiko: h.tingkatRisiko,
    pengendalianEksisting: `${h.hierarkiPengendalian} (Residual ${h.residualSkor} - ${h.residualTingkat})`,
    rekomendasiTambahan: h.rencanaPengendalian,
  }));
}

export function mapHiradcControlToCategory(records: HiradcAssessment[]): string {
  const joined = records
    .map((r) => `${r.kategoriBahaya} ${r.sumberBahaya} ${r.rencanaPengendalian}`)
    .join(' ')
    .toLowerCase();

  if (joined.includes('apd') || joined.includes('helm') || joined.includes('scba') || joined.includes('masker')) {
    return 'Pengadaan APD';
  }
  if (joined.includes('apar') || joined.includes('darurat') || joined.includes('kebakaran') || joined.includes('hydrant')) {
    return 'Peralatan Tanggap Darurat & APAR';
  }
  if (joined.includes('klorin') || joined.includes('kimia') || joined.includes('detector') || joined.includes('gas')) {
    return 'Sarana Keselamatan IPA/WTP & Kimia';
  }
  if (joined.includes('listrik') || joined.includes('panel') || joined.includes('loto')) {
    return 'Keselamatan Kelistrikan & LOTO';
  }
  if (joined.includes('galian') || joined.includes('pipa') || joined.includes('distribusi') || joined.includes('traffic')) {
    return 'Keselamatan Pekerjaan Distribusi & Galian';
  }
  if (joined.includes('mesin') || joined.includes('pompa') || joined.includes('guard')) {
    return 'Rekayasa Teknik & Pengaman Mesin';
  }
  if (joined.includes('pelatihan') || joined.includes('sertifikasi') || joined.includes('kompetensi')) {
    return 'Pelatihan, Sertifikasi & Kompetensi K3';
  }
  return INVESTMENT_CATEGORIES[0];
}

export interface PlanRealizationSummary {
  anggaranDisetujui: number;
  totalTransaksiRealisasi: number;
  totalKomitmenPoSpk: number;
  totalBarangDiterima: number;
  totalPembayaranAktual: number;
  sisaAnggaran: number;
  selisihAnggaran: number; // positif = hemat/sisa, negatif = melebihi anggaran disetujui
  persentaseRealisasi: number;
  jumlahTransaksi: number;
}

/**
 * Menghitung progres realisasi rencana tanpa perhitungan ganda antara:
 * komitmen PO/SPK, penerimaan BAST, dan pembayaran aktual.
 */
export function computePlanRealizationProgress(
  plan: InvestmentPlan,
  realizations: InvestmentRealization[]
): PlanRealizationSummary {
  const budget = plan.anggaranDisetujui > 0 ? plan.anggaranDisetujui : plan.totalEstimasiAnggaran;
  const linked = realizations.filter((r) => r.rencanaId === plan.id && r.statusTransaksi !== 'Draft');

  const totalTransaksiRealisasi = linked.reduce((acc, r) => acc + (Number(r.totalTransaksi) || 0), 0);
  const totalKomitmenPoSpk = linked.reduce((acc, r) => acc + (Number(r.nilaiKomitmenPengadaan) || 0), 0);
  const totalBarangDiterima = linked.reduce((acc, r) => acc + (Number(r.nilaiBarangDiterima) || 0), 0);
  const totalPembayaranAktual = linked.reduce((acc, r) => acc + (Number(r.nilaiPembayaran) || 0), 0);

  // Gunakan nilai pembayaran aktual bila sudah dibayar, atau nilai transaksi realisasi bila BAST/kontrak berjalan
  const acuanRealisasi = Math.max(totalPembayaranAktual, totalTransaksiRealisasi);
  const sisaAnggaran = Math.max(0, budget - acuanRealisasi);
  const selisihAnggaran = budget - acuanRealisasi;
  const persentaseRealisasi = budget > 0 ? Math.min(200, Math.round((acuanRealisasi / budget) * 100)) : 0;

  return {
    anggaranDisetujui: budget,
    totalTransaksiRealisasi,
    totalKomitmenPoSpk,
    totalBarangDiterima,
    totalPembayaranAktual,
    sisaAnggaran,
    selisihAnggaran,
    persentaseRealisasi,
    jumlahTransaksi: linked.length,
  };
}

export function planStatusColorClass(status: InvestmentPlanStatus): string {
  switch (status) {
    case 'Direalisasikan':
      return 'text-[#15803D] font-semibold';
    case 'Disetujui':
      return 'text-emerald-700 font-semibold';
    case 'Direkomendasikan':
      return 'text-sky-700 font-semibold';
    case 'Dalam evaluasi':
    case 'Diajukan':
      return 'text-amber-700 font-semibold';
    case 'Ditunda':
      return 'text-slate-600 font-semibold';
    case 'Ditolak':
      return 'text-red-700 font-semibold';
    default:
      return 'text-slate-500 font-medium';
  }
}

export function realizationStatusColorClass(status: InvestmentRealization['statusTransaksi']): string {
  switch (status) {
    case 'Terverifikasi':
      return 'text-[#15803D] font-semibold';
    case 'Tercatat':
      return 'text-[#0B3A53] font-semibold';
    default:
      return 'text-slate-500 font-medium';
  }
}
