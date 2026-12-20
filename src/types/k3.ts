export type StatusTL = 'Open' | 'In Progress' | 'Closed' | 'Overdue';

export type UserRoleName =
  | 'Administrator'
  | 'Penanggung Jawab K3'
  | 'Ketua Tim K3'
  | 'Sekretaris Tim K3'
  | 'Koordinator'
  | 'Anggota Tim K3'
  | 'Kepala Unit'
  | 'Direksi / Manajemen';

export const USER_ROLES_LIST: UserRoleName[] = [
  'Administrator',
  'Penanggung Jawab K3',
  'Ketua Tim K3',
  'Sekretaris Tim K3',
  'Koordinator',
  'Anggota Tim K3',
  'Kepala Unit',
  'Direksi / Manajemen',
];

export interface UserRoleAssignment {
  uid: string;
  tenantId?: string;
  email: string;
  nama: string;
  jabatan: string;
  role: UserRoleName;
  unitKode: string;
  active: boolean;
  assignedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BagianItem {
  kodeBagian: string;
  namaBagian: string;
}

export interface AreaItem {
  kodeArea: string;
  namaArea: string;
  zona: string;
}

export interface PekerjaItem {
  idPekerja: string;
  namaPekerja: string;
  jabatan: string;
  statusInspektor: 'Ya' | 'Tidak';
}

export interface FormInspeksiItem {
  kodeForm: string;
  jenisInspeksi: string;
  frekuensi: string;
}

export interface ChecklistItemMaster {
  jenisInspeksi: string;
  noItem: number;
  itemPemeriksaan: string;
  standarKriteria: string;
}

export interface PeriodeItem {
  bulanKe: number;
  namaBulan: string;
  singkatan: string;
  tglMulai: string;
  tglSelesai: string;
  keteranganPola: string;
}

export type ReferensiGroup =
  | 'jenisKejadian'
  | 'tingkatRisiko'
  | 'statusTL'
  | 'jenisKegiatanK3'
  | 'itemApdInfrastruktur'
  | 'penyebabLangsung'
  | 'sumberData';

export interface MasterDataBundle {
  bagian: BagianItem[];
  area: AreaItem[];
  pekerja: PekerjaItem[];
  formInspeksi: FormInspeksiItem[];
  checklistItems: ChecklistItemMaster[];
  periode: PeriodeItem[];
  referensi: Record<ReferensiGroup, string[]>;
}

export interface ChecklistResultEntry {
  noItem: number;
  itemPemeriksaan: string;
  standarKriteria: string;
  kondisi: 'Sesuai' | 'Tidak Sesuai' | 'N/A';
  keterangan: string;
  fotoDataUrl?: string;
}

export interface InspectionReport {
  id: string;
  nomorLaporan: string;
  tanggal: string;
  periodeBulan: number;
  kodeForm: string;
  jenisInspeksi: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  zona: string;
  asetKode?: string;
  idInspektor: string;
  namaInspektor: string;
  tingkatRisiko: string;
  statusTL: StatusTL;
  totalItem: number;
  itemSesuai: number;
  itemTidakSesuai: number;
  skorKepatuhan: number;
  catatan: string;
  tindakLanjut: string;
  rekomendasi?: string;
  fotoDataUrl?: string;
  dokumentasiTambahan?: string[];
  hasilChecklist: ChecklistResultEntry[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export interface AparPartDocumentation {
  manometer?: string;
  fisikTabung?: string;
  pinPengaman?: string;
  selangNozzle?: string;
}

export interface AparInspectionRecord {
  id: string;
  idInspeksiApar: string;
  idInspeksi: string;
  noLaporan: string;
  tanggalInspeksi: string;
  periodeBulan: number;
  kelompok: string;
  subUnit: string;
  unitKerja: string;
  kodeBagian: string;
  jenisApar: string;
  ukuran: string;
  volume: number;
  satuan: string;
  kodeApar: string;
  tglPengisian: string;
  labelApar: string;
  manoMeter: string;
  fisikTabung: string;
  pinPengaman: string;
  selangNozzle: string;
  status: 'OK' | 'TEMUAN';
  keterangan?: string;
  fotoDataUrl?: string;
  dokumentasiBagian?: AparPartDocumentation;
  inspektor: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export interface WorkHourPeriod {
  id: string;
  idPeriode: string;
  tahun: number;
  bulanKe: number;
  namaBulan: string;
  tglMulai: string;
  tglSelesai: string;
  hariKerja: number;
  jamPerHari: number;
  deltaPekerja: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export interface IncidentReport {
  id: string;
  nomorLaporan: string;
  tanggal: string;
  periodeBulan: number;
  jenisKejadian: string;
  kategoriKecelakaan?: string;
  hariKerjaHilang?: number;
  idRefInspeksi?: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  penyebabLangsung: string;
  tingkatRisiko: string;
  sumberData: string;
  pelapor?: string;
  deskripsi: string;
  tindakanPerbaikan: string;
  penanggungJawab: string;
  targetSelesai: string;
  fotoDataUrl?: string;
  statusTL: StatusTL;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export interface ActivityReport {
  id: string;
  nomorLaporan: string;
  tanggal: string;
  periodeBulan: number;
  jenisKegiatan: string;
  kategoriPeserta?: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  idPelaksana: string;
  namaPelaksana: string;
  jumlahPeserta: number;
  materi?: string;
  daftarHadir?: string;
  evaluasi?: string;
  skorEvaluasi?: number;
  uraian: string;
  fotoDataUrl?: string;
  statusTL: StatusTL;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export interface PpeInfrastructureRecord {
  id: string;
  nomorLaporan: string;
  tanggal: string;
  periodeBulan: number;
  namaPenerima?: string;
  nip?: string;
  itemApd: string;
  merek?: string;
  ukuran?: string;
  spesifikasi?: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  jumlahBaik: number;
  jumlahRusak: number;
  jumlahKurang: number;
  pemeriksa: string;
  kebutuhanTindakan: string;
  statusTL: StatusTL;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export type HierarkiPengendalian =
  | 'Eliminasi'
  | 'Substitusi'
  | 'Rekayasa Teknik'
  | 'Pengendalian Administratif'
  | 'Alat Pelindung Diri (APD)';

export interface HiradcAssessment {
  id: string;
  nomorDokumen: string;
  tanggal: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  aktivitasPekerjaan: string;
  sumberBahaya: string;
  kategoriBahaya: string;
  risikoDampak: string;
  likelihood: number;
  severity: number;
  skorRisiko: number;
  tingkatRisiko: string;
  hierarkiPengendalian: string;
  rencanaPengendalian: string;
  residualLikelihood: number;
  residualSeverity: number;
  residualSkor: number;
  residualTingkat: string;
  picPengendalian: string;
  targetEvaluasi?: string;
  catatanEvaluasi?: string;
  dokumenDigital?: DigitalDocumentAttachment[];
  status: 'Aktif' | 'Perlu Review' | 'Terkendali';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export type CapaStage =
  | 'Identifikasi'
  | 'Penilaian'
  | 'Penugasan PIC'
  | 'Tindakan Perbaikan'
  | 'Upload Bukti'
  | 'Verifikasi Tim K3'
  | 'Penutupan';

export const CAPA_STAGES: CapaStage[] = [
  'Identifikasi',
  'Penilaian',
  'Penugasan PIC',
  'Tindakan Perbaikan',
  'Upload Bukti',
  'Verifikasi Tim K3',
  'Penutupan',
];

export interface CapaHistoryEntry {
  tanggal: string;
  tahap: CapaStage;
  aktor: string;
  catatan: string;
}

export interface CorrectiveAction {
  id: string;
  nomorCapa: string;
  sumberModul: 'Inspeksi' | 'Pelaporan' | 'IBPR' | 'Audit' | 'Darurat';
  referensiNomor?: string;
  tanggalIdentifikasi: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  deskripsiTemuan: string;
  tingkatRisiko: string;
  tahap: CapaStage;
  picNama: string;
  targetSelesai: string;
  rencanaPerbaikan?: string;
  catatanVerifikasi?: string;
  verifikator?: string;
  fotoSebelumDataUrl?: string;
  fotoSesudahDataUrl?: string;
  riwayat: CapaHistoryEntry[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export type Smk3DocCategory =
  | 'Kebijakan K3'
  | 'SOP K3'
  | 'Instruksi Kerja'
  | 'Formulir'
  | 'Rekaman Mutu';

export interface DigitalDocumentAttachment {
  id: string;
  namaFile: string;
  mimeType: string;
  ukuranBytes: number;
  dataUrl: string;
  uploadedAt: string;
}

export interface Smk3Document {
  id: string;
  kodeDokumen: string;
  judul: string;
  kategori: Smk3DocCategory;
  revisi: string;
  tanggalTerbit: string;
  masaBerlaku: string;
  periodePenyimpanan: string;
  distribusiUnit: string;
  statusDokumen: 'Berlaku' | 'Review' | 'Kedaluwarsa' | 'Arsip';
  ringkasan?: string;
  penanggungJawab?: string;
  dokumenDigital?: DigitalDocumentAttachment[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export type EmergencyRecordType =
  | 'Fasilitas Darurat'
  | 'Titik Kumpul & Evakuasi'
  | 'Kontak Darurat'
  | 'Simulasi Darurat';

export interface EmergencyRecord {
  id: string;
  tipe: EmergencyRecordType;
  kodeAset: string;
  nama: string;
  kelompok?: string;
  subUnit?: string;
  jenisApar?: string;
  ukuran?: string;
  volume?: number;
  satuan?: string;
  kodeBagian: string;
  kodeArea: string;
  namaArea: string;
  detailLokasi?: string;
  tanggal: string;
  tanggalKadaluarsa?: string;
  kondisi: 'Siap Pakai' | 'Perlu Perawatan' | 'Rusak / Tidak Aktif' | 'Selesai';
  kontakNomor?: string;
  evaluasi?: string;
  tindakLanjut?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export type AuditRequirementCategory = 'Regulasi' | 'Standar' | 'Ketentuan Internal';

export type AuditInspectionMethod =
  | 'Tinjauan Dokumen'
  | 'Wawancara'
  | 'Observasi Lapangan'
  | 'Uji Petik / Sampling'
  | 'Gabungan (Dokumen, Wawancara & Lapangan)';

export interface AuditChecklistItem {
  klausul: string;
  kriteria: string;
  elemen?: string;
  jenisPersyaratan?: AuditRequirementCategory;
  dasarHukum?: string;
  referensiSilang?: string;
  metodePemeriksaan?: AuditInspectionMethod | string;
  hasil: 'Sesuai' | 'Minor' | 'Major' | 'OFI';
  buktiObjektif: string;
  catatan: string;
  temuan?: string;
  pic?: string;
  tindakLanjut?: string;
  targetSelesai?: string;
  capaNomor?: string;
}

export interface InternalAuditRecord {
  id: string;
  nomorAudit: string;
  standar: 'PP No. 50 Tahun 2012' | 'ISO 45001:2018' | 'Terpadu (PP 50/2012 & ISO 45001:2018)';
  tanggal: string;
  kodeBagian: string;
  namaBagian: string;
  auditor: string;
  auditee: string;
  skorKepatuhan: number;
  jumlahSesuai: number;
  jumlahMinor: number;
  jumlahMajor: number;
  jumlahOfi?: number;
  ringkasanTemuan?: string;
  tindakanKorektif?: string;
  evaluasiEfektivitas?: string;
  catatanGapAnalysis?: string;
  statusAudit: 'Draft' | 'Verifikasi' | 'Selesai';
  checklistAudit: AuditChecklistItem[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
  source?: 'cloud' | 'local';
}

export type MasterRecordCategory =
  | 'bagian'
  | 'area'
  | 'pekerja'
  | 'form'
  | 'checklist'
  | 'referensi'
  | 'periode';

export interface CustomMasterRecord {
  id: string;
  category: MasterRecordCategory;
  code: string;
  label: string;
  subLabel?: string;
  extraA?: string;
  extraB?: string;
  orderIndex?: number;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InvestmentCategory =
  | 'Pengadaan APD'
  | 'Peralatan Tanggap Darurat & APAR'
  | 'Rekayasa Teknik & Pengaman Mesin'
  | 'Peralatan Pemantauan & Pengukuran K3'
  | 'Sarana Keselamatan IPA/WTP & Kimia'
  | 'Keselamatan Kelistrikan & LOTO'
  | 'Keselamatan Pekerjaan Distribusi & Galian'
  | 'Pelatihan, Sertifikasi & Kompetensi K3'
  | 'Kesehatan Kerja, Ergonomi & P3K'
  | 'Rambu K3 & Infrastruktur Evakuasi';

export const INVESTMENT_CATEGORIES: InvestmentCategory[] = [
  'Pengadaan APD',
  'Peralatan Tanggap Darurat & APAR',
  'Rekayasa Teknik & Pengaman Mesin',
  'Peralatan Pemantauan & Pengukuran K3',
  'Sarana Keselamatan IPA/WTP & Kimia',
  'Keselamatan Kelistrikan & LOTO',
  'Keselamatan Pekerjaan Distribusi & Galian',
  'Pelatihan, Sertifikasi & Kompetensi K3',
  'Kesehatan Kerja, Ergonomi & P3K',
  'Rambu K3 & Infrastruktur Evakuasi',
];

export type InvestmentDocType =
  | 'Bukti Pembelian'
  | 'Invoice'
  | 'Kuitansi'
  | 'Foto Barang'
  | 'Berita Acara Serah Terima'
  | 'Dokumen Pendukung Lainnya';

export interface InvestmentDocumentAttachment {
  id: string;
  jenis: InvestmentDocType;
  namaFile: string;
  mimeType: string;
  ukuranBytes: number;
  dataUrl: string;
  uploadedAt: string;
}

export interface InvestmentRealizationItem {
  namaBarang: string;
  spesifikasi: string;
  jumlah: number;
  satuan: string;
  hargaSatuan: number;
  subtotal: number;
  pajakPersen: number;
  pajakNominal: number;
  totalBiaya: number;
}

export type InvestmentPaymentStatus =
  | 'Belum Dibayar'
  | 'Pembayaran Bertahap (DP)'
  | 'Lunas';

export type InvestmentReceiptStatus =
  | 'Belum Diterima'
  | 'Diterima Sebagian'
  | 'Diterima Lengkap (BAST)';

export interface InvestmentRealization {
  id: string;
  nomorTransaksi: string;
  tahunAnggaran: number;
  tanggalTransaksi: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  namaProgram: string;
  kategoriInvestasi: string;
  penanggungJawab: string;
  rencanaId?: string;
  nomorUsulanRef?: string;
  hiradcIds?: string[];
  nomorIbprRefs?: string[];
  anggaranDisetujuiRef?: number;
  jumlahDirencanakanRef?: number;
  rincianBarang: InvestmentRealizationItem[];
  subtotalTransaksi: number;
  totalPajak: number;
  biayaTambahan: number;
  totalTransaksi: number;
  sumberAnggaran: string;
  nomorPoSpk: string;
  namaPenyedia: string;
  nomorInvoice: string;
  nilaiKomitmenPengadaan: number;
  nilaiBarangDiterima: number;
  nilaiPembayaran: number;
  tanggalPembayaran: string;
  statusPembayaran: InvestmentPaymentStatus;
  statusPenerimaan: InvestmentReceiptStatus;
  dokumenDigital: InvestmentDocumentAttachment[];
  statusTransaksi: 'Draft' | 'Tercatat' | 'Terverifikasi';
  keteranganRealisasi?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export type InvestmentSourceNeed =
  | 'IBPR'
  | 'Hasil inspeksi K3'
  | 'Hasil audit K3'
  | 'Kecelakaan kerja'
  | 'Near miss'
  | 'Evaluasi fasilitas K3'
  | 'Kewajiban peraturan'
  | 'Program kerja K3'
  | 'Kebutuhan lainnya';

export type InvestmentPlanStatus =
  | 'Draft'
  | 'Diajukan'
  | 'Dalam evaluasi'
  | 'Direkomendasikan'
  | 'Disetujui'
  | 'Ditolak'
  | 'Ditunda'
  | 'Direalisasikan';

export type InvestmentPriority =
  | 'Kritis / Segera'
  | 'Tinggi'
  | 'Sedang'
  | 'Rendah';

export interface InvestmentPlanItem {
  namaBarang: string;
  spesifikasiTeknis: string;
  jumlah: number;
  satuan: string;
  estimasiHargaSatuan: number;
  totalEstimasiBiaya: number;
  sumberHarga: string;
  targetWaktuPengadaan: string;
  prioritasKebutuhan: InvestmentPriority;
  keterangan: string;
}

export interface InvestmentIbprSnapshot {
  hiradcId: string;
  nomorDokumen: string;
  namaBagian: string;
  namaArea: string;
  aktivitasPekerjaan: string;
  sumberBahaya: string;
  risikoDampak: string;
  likelihood: number;
  severity: number;
  skorRisiko: number;
  tingkatRisiko: string;
  pengendalianEksisting: string;
  rekomendasiTambahan: string;
}

export interface InvestmentPlan {
  id: string;
  nomorUsulan: string;
  tahunRencana: number;
  tanggalPengajuan: string;
  kodeBagian: string;
  namaBagian: string;
  kodeArea: string;
  namaArea: string;
  namaProgram: string;
  kategoriInvestasi: string;
  namaPengusul: string;
  penanggungJawab: string;
  sumberKebutuhan: InvestmentSourceNeed;
  hiradcIds: string[];
  nomorIbprRefs: string[];
  ibprSnapshots: InvestmentIbprSnapshot[];
  tingkatRisikoTerkait: string;
  referensiSumberLain?: string;
  rincianRencana: InvestmentPlanItem[];
  totalJumlahUnit: number;
  totalEstimasiAnggaran: number;
  anggaranDisetujui: number;
  latarBelakang: string;
  risikoDikendalikan: string;
  manfaatDiharapkan: string;
  dampakTidakDilaksanakan: string;
  targetPenyelesaian: string;
  prioritasPengajuan: InvestmentPriority;
  statusPengajuan: InvestmentPlanStatus;
  catatanEvaluasi?: string;
  dievaluasiOleh?: string;
  disetujuiOleh?: string;
  tanggalPersetujuan?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'cloud' | 'local';
}

export type InvestmentSubmenu =
  | 'realisasi'
  | 'rencana'
  | 'ibpr'
  | 'monitoring'
  | 'riwayat'
  | 'laporan';

export type AppSection =
  | 'dashboard'
  | 'inspeksi'
  | 'kejadian'
  | 'hiradc'
  | 'capa'
  | 'investasi'
  | 'dokumen'
  | 'kegiatan'
  | 'darurat'
  | 'audit'
  | 'apd'
  | 'rekap'
  | 'pengguna'
  | 'master'
  | 'pengaturan';

