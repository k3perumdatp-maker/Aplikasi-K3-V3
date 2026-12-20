import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  CloudUpload,
  Database,
  FileSpreadsheet,
  HardHat,
  ListChecks,
  LogOut,
  Menu,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { APP_CONFIG } from './config/appConfig';
import { ActivityModule } from './components/ActivityModule';
import { AppSettingsModule } from './components/AppSettingsModule';
import { AuthScreen } from './components/AuthScreen';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { AuditInternalModule } from './components/AuditInternalModule';
import { CapaModule } from './components/CapaModule';
import { DashboardView } from './components/DashboardView';
import { EmergencyModule } from './components/EmergencyModule';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HiradcModule } from './components/HiradcModule';
import { IncidentModule } from './components/IncidentModule';
import { InspectionModule } from './components/InspectionModule';
import { K3InvestmentModule } from './components/K3InvestmentModule';
import { INVESTMENT_SUBMENUS } from './components/investment/InvestmentHelpers';
import { MasterDataModule } from './components/MasterDataModule';
import { PpeModule } from './components/PpeModule';
import { RecapExportModule } from './components/RecapExportModule';
import { Smk3DocumentsModule } from './components/Smk3DocumentsModule';
import { UserManagementModule } from './components/UserManagementModule';
import {
  buildLegacySeedBundle,
  normalizeArea,
  normalizeBagian,
} from './data/legacyTirtaPatriotData';
import {
  DEFAULT_MASTER_DATA,
  mergeMasterData,
  resolvePeriodeBulan,
} from './data/masterDataSeed';
import { auth, isBootstrapAdminEmail, testConnection } from './firebase';
import {
  createCloudActivity,
  createCloudAparInspectionsBatch,
  createCloudCapa,
  createCloudEmergency,
  createCloudEmergencyBatch,
  createCloudHiradc,
  createCloudIncident,
  createCloudInspection,
  createCloudInternalAudit,
  createCloudInvestmentPlan,
  createCloudInvestmentRealization,
  createCloudMasterRecord,
  createCloudPpeRecord,
  createCloudSmk3Doc,
  deleteCloudDocument,
  fetchAllCloudData,
  fetchUserRoles,
  ensurePublicUserProfile,
  updateCloudMasterRecord,
  removeUserRole,
  acceptTenantInvitation,
  createTenantInvitation,
  resolveUserRoleAccess,
  registerNewTenant,
  seedAllLegacyDataToCloud,
  updateCloudActivity,
  updateCloudAparInspection,
  updateCloudCapa,
  updateCloudEmergency,
  updateCloudHiradc,
  updateCloudIncidentStatus,
  updateCloudInspectionStatus,
  updateCloudInternalAudit,
  updateCloudInvestmentPlan,
  updateCloudInvestmentRealization,
  updateCloudPpeRecord,
  updateCloudSmk3Doc,
  upsertCloudWorkHour,
  upsertUserRole,
  type UserAccessProfile,
} from './services/k3Service';
import type {
  ActivityReport,
  AparInspectionRecord,
  AppSection,
  AuditLogEntry,
  CapaStage,
  CorrectiveAction,
  CustomMasterRecord,
  EmergencyRecord,
  HiradcAssessment,
  IncidentReport,
  InspectionReport,
  InternalAuditRecord,
  InvestmentPlan,
  InvestmentRealization,
  InvestmentSubmenu,
  MasterDataBundle,
  PpeInfrastructureRecord,
  Smk3Document,
  StatusTL,
  UserRoleAssignment,
  WorkHourPeriod,
  UserRoleName,
} from './types/k3';

const LOCAL_STORAGE_KEY = 'k3_tirta_patriot_v2';

interface LocalStoreState {
  inspections: InspectionReport[];
  aparInspections: AparInspectionRecord[];
  incidents: IncidentReport[];
  activities: ActivityReport[];
  workHours: WorkHourPeriod[];
  ppeRecords: PpeInfrastructureRecord[];
  correctiveActions: CorrectiveAction[];
  emergencyRecords: EmergencyRecord[];
  hiradcAssessments: HiradcAssessment[];
  smk3Documents: Smk3Document[];
  internalAudits: InternalAuditRecord[];
  investmentPlans: InvestmentPlan[];
  investmentRealizations: InvestmentRealization[];
  customMaster: CustomMasterRecord[];
  roles: UserRoleAssignment[];
  auditLogs: AuditLogEntry[];
  importedBaseMaster?: MasterDataBundle;
}

function createInitialLocalStore(): LocalStoreState {
  const seed = buildLegacySeedBundle('local-preview');
  return {
    inspections: seed.inspections,
    aparInspections: seed.aparInspections,
    incidents: seed.incidents,
    activities: seed.activities,
    workHours: seed.workHours,
    ppeRecords: seed.ppeRecords,
    correctiveActions: seed.correctiveActions,
    emergencyRecords: seed.emergencyRecords,
    hiradcAssessments: seed.hiradcAssessments,
    smk3Documents: seed.smk3Documents,
    internalAudits: seed.internalAudits,
    investmentPlans: seed.investmentPlans,
    investmentRealizations: seed.investmentRealizations,
    customMaster: [],
    roles: [],
    auditLogs: [],
  };
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const counts = new Map<string, number>();
  return items.map((item) => {
    const base = item.id || 'item';
    const seen = counts.get(base) || 0;
    counts.set(base, seen + 1);
    return seen === 0 ? item : { ...item, id: `${base}-${seen + 1}` };
  });
}

function loadLocalStore(): LocalStoreState {
  const defaults = createInitialLocalStore();
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<LocalStoreState>;
      return {
        inspections: dedupeById(p.inspections?.length ? p.inspections : defaults.inspections),
        aparInspections: dedupeById(p.aparInspections?.length ? p.aparInspections : defaults.aparInspections),
        incidents: dedupeById(p.incidents?.length ? p.incidents : defaults.incidents),
        activities: dedupeById(p.activities?.length ? p.activities : defaults.activities),
        workHours: dedupeById(p.workHours?.length ? p.workHours : defaults.workHours),
        ppeRecords: dedupeById(p.ppeRecords?.length ? p.ppeRecords : defaults.ppeRecords),
        correctiveActions: dedupeById(p.correctiveActions?.length ? p.correctiveActions : defaults.correctiveActions),
        emergencyRecords: dedupeById(p.emergencyRecords?.length ? p.emergencyRecords : defaults.emergencyRecords),
        hiradcAssessments: dedupeById(p.hiradcAssessments?.length ? p.hiradcAssessments : defaults.hiradcAssessments),
        smk3Documents: dedupeById(p.smk3Documents?.length ? p.smk3Documents : defaults.smk3Documents),
        internalAudits: dedupeById(p.internalAudits?.length ? p.internalAudits : defaults.internalAudits),
        investmentPlans: dedupeById(p.investmentPlans?.length ? p.investmentPlans : defaults.investmentPlans),
        investmentRealizations: dedupeById(
          p.investmentRealizations?.length ? p.investmentRealizations : defaults.investmentRealizations
        ),
        customMaster: dedupeById(p.customMaster || []),
        roles: p.roles?.length ? p.roles : defaults.roles,
        auditLogs: dedupeById(p.auditLogs?.length ? p.auditLogs : defaults.auditLogs),
        importedBaseMaster: p.importedBaseMaster,
      };
    }
  } catch {
    // Ignore corrupt localStorage payload
  }
  return defaults;
}

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatActionError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/email-already-in-use')) {
    return 'Email tersebut sudah digunakan oleh akun lain.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found')) {
    return 'Email atau password tidak sesuai.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Format email tidak valid.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Password terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Terjadi terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'Tidak dapat terhubung ke Firebase. Periksa koneksi internet Anda.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Login Email/Password dinonaktifkan di Firebase Authentication. Aktifkan provider Email/Password pada Firebase Console.';
  }
  if (msg.includes('auth/unauthorized-domain')) {
    return 'Domain aplikasi belum ditambahkan sebagai Authorized Domain di Firebase Authentication.';
  }
  if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
    return 'Akses ditolak oleh aturan keamanan Firestore. Pastikan peran Anda memiliki izin untuk tindakan ini.';
  }
  if (msg.startsWith('{') && msg.includes('"error"')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string; path?: string };
      if (parsed.error?.includes('permission-denied')) {
        return `Izin Firestore ditolak (${parsed.path || 'dokumen'}). Periksa hak akses peran Anda.`;
      }
      return parsed.error || 'Terjadi kesalahan saat menyimpan ke Firestore.';
    } catch {
      return msg;
    }
  }
  return msg;
}

function convertExcelRowsToBundle(
  rawRows: Record<string, Record<string, unknown>[]>,
  actorUid: string
): ReturnType<typeof buildLegacySeedBundle> {
  const str = (r: Record<string, unknown>, ...keys: string[]) => {
    for (const k of keys) {
      if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') {
        return String(r[k]).trim();
      }
    }
    return '';
  };
  const num = (r: Record<string, unknown>, ...keys: string[]) => {
    const v = Number(str(r, ...keys));
    return Number.isFinite(v) ? v : 0;
  };
  const isoDate = (raw: string) => {
    const value = raw.trim();
    const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
    const dmy = value.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return '2026-01-01';
  };
  const normStatus = (s: string): StatusTL =>
    s === 'Closed' || s === 'In Progress' || s === 'Overdue' || s === 'Open' ? s : 'Open';

  const inspections: InspectionReport[] = (rawRows.DB_INSPEKSI || []).length
    ? (rawRows.DB_INSPEKSI || []).map((r, i) => {
        const tgl = isoDate(str(r, 'Tanggal', 'Tgl'));
        const bag = normalizeBagian(str(r, 'Bagian', 'Nama_Bagian'));
        const area = normalizeArea(str(r, 'Area', 'Nama_Area'));
        const totalItem = num(r, 'Total_Item');
        const temuan = num(r, 'Total_Temuan');
        const sesuai = Math.max(0, totalItem - temuan);
        return {
          id: str(r, 'ID_Inspeksi') || `INSP-IMP-${i + 1}`,
          nomorLaporan: str(r, 'No_Laporan', 'Nomor_Laporan') || `INSP-IMP-${i + 1}`,
          tanggal: tgl,
          periodeBulan: resolvePeriodeBulan(tgl),
          kodeForm: 'FORM-DEM-K3-007.1',
          jenisInspeksi: str(r, 'Jenis_Inspeksi') || 'Inspeksi K3',
          kodeBagian: bag.kodeBagian,
          namaBagian: bag.namaBagian,
          kodeArea: area.kodeArea,
          namaArea: area.namaArea,
          zona: area.zona,
          idInspektor: 'PK-001',
          namaInspektor: str(r, 'Inspektor') || 'Tim K3',
          tingkatRisiko: temuan > 0 ? 'Medium (Sedang)' : 'Low (Rendah)',
          statusTL: normStatus(str(r, 'Status_TL') || (temuan > 0 ? 'In Progress' : 'Closed')),
          totalItem,
          itemSesuai: sesuai,
          itemTidakSesuai: temuan,
          skorKepatuhan: totalItem > 0 ? Number(((sesuai / totalItem) * 100).toFixed(1)) : 100,
          catatan: str(r, 'Catatan', 'Keterangan') || 'Impor workbook Excel K3.',
          tindakLanjut: str(r, 'Tindak_Lanjut') || '-',
          hasilChecklist: [],
          createdBy: actorUid,
          source: 'local',
        };
      })
    : [];

  const aparInspections: AparInspectionRecord[] = (rawRows.DB_INSPEKSI_APAR || []).length
    ? (rawRows.DB_INSPEKSI_APAR || []).map((r, i) => {
        const tgl = isoDate(str(r, 'Tanggal_Inspeksi', 'Tgl_Pengecekan'));
        const kelompok = str(r, 'Kelompok') || 'KANTOR PUSAT';
        const bag = normalizeBagian(kelompok);
        return {
          id: str(r, 'ID_Inspeksi_APAR') || `APR-IMP-${i + 1}`,
          idInspeksiApar: str(r, 'ID_Inspeksi_APAR') || `APR-IMP-${i + 1}`,
          idInspeksi: str(r, 'ID_Inspeksi') || `INSP-APAR-${i + 1}`,
          noLaporan: str(r, 'No_Laporan') || `APAR-IMP-${i + 1}`,
          tanggalInspeksi: tgl,
          periodeBulan: resolvePeriodeBulan(tgl),
          kelompok,
          subUnit: str(r, 'Sub_Unit') || kelompok,
          unitKerja: str(r, 'Unit_Kerja') || '-',
          kodeBagian: bag.kodeBagian,
          jenisApar: str(r, 'Jenis_APAR') || 'Powder (ABC)',
          ukuran: str(r, 'Ukuran') || '3 KG',
          volume: num(r, 'Volume') || 1,
          satuan: str(r, 'Satuan') || 'tabung',
          kodeApar: str(r, 'Kode_APAR') || `APAR-${i + 1}`,
          tglPengisian: str(r, 'Tgl_Pengisian'),
          labelApar: str(r, 'Label_APAR') || 'Ada',
          manoMeter: str(r, 'Mano_Meter') || 'Hijau',
          fisikTabung: str(r, 'Fisik_Tabung') || 'B',
          pinPengaman: str(r, 'Pin_Pengaman') || 'T',
          selangNozzle: str(r, 'Selang_Nozzle') || 'B',
          status: str(r, 'Status') === 'TEMUAN' ? 'TEMUAN' : 'OK',
          keterangan: str(r, 'Keterangan'),
          inspektor: str(r, 'Inspektor') || 'Tim K3',
          createdBy: actorUid,
          source: 'local',
        };
      })
    : [];

  const incidents: IncidentReport[] = (rawRows.DB_KEJADIAN || []).length
    ? (rawRows.DB_KEJADIAN || []).map((r, i) => {
        const tgl = isoDate(str(r, 'Tanggal'));
        const bag = normalizeBagian(str(r, 'Bagian'));
        const area = normalizeArea(str(r, 'Area'));
        return {
          id: str(r, 'ID_Kejadian') || `KEJ-IMP-${i + 1}`,
          nomorLaporan: str(r, 'No_Laporan', 'Nomor_Laporan') || `KEJ-IMP-${i + 1}`,
          tanggal: tgl,
          periodeBulan: resolvePeriodeBulan(tgl),
          jenisKejadian: str(r, 'Jenis_Kejadian') || 'Unsafe Condition',
          kategoriKecelakaan: str(r, 'Kategori_Kecelakaan') || '-',
          hariKerjaHilang: num(r, 'Hari_Kerja_Hilang'),
          idRefInspeksi: str(r, 'ID_Ref_Inspeksi') && str(r, 'ID_Ref_Inspeksi') !== '-'
            ? str(r, 'ID_Ref_Inspeksi')
            : undefined,
          kodeBagian: bag.kodeBagian,
          namaBagian: bag.namaBagian,
          kodeArea: area.kodeArea,
          namaArea: area.namaArea,
          penyebabLangsung: str(r, 'Penyebab_Langsung') || 'Kondisi Tidak Aman (Unsafe Condition)',
          tingkatRisiko: str(r, 'Tingkat_Risiko') || 'Medium (Sedang)',
          sumberData: str(r, 'Sumber_Data') || 'Mandiri',
          pelapor: str(r, 'Pelapor') || 'Tim K3',
          deskripsi: str(r, 'Kronologi', 'Deskripsi') || '-',
          tindakanPerbaikan: str(r, 'Tindakan_Korektif', 'Tindakan_Perbaikan') || '-',
          penanggungJawab: str(r, 'PIC') || 'Tim K3',
          targetSelesai: isoDate(str(r, 'Target_Selesai') || tgl),
          statusTL: normStatus(str(r, 'Status_TL')),
          createdBy: actorUid,
          source: 'local',
        };
      })
    : [];

  const activities: ActivityReport[] = (rawRows.DB_KEGIATAN_K3 || []).length
    ? (rawRows.DB_KEGIATAN_K3 || []).map((r, i) => {
        const tgl = isoDate(str(r, 'Tanggal'));
        const area = normalizeArea(str(r, 'Area'));
        const bag = normalizeBagian(str(r, 'Bagian') || area.zona);
        return {
          id: str(r, 'ID_Kegiatan') || `KEG-IMP-${i + 1}`,
          nomorLaporan: str(r, 'No_Laporan') || `KEG-IMP-${i + 1}`,
          tanggal: tgl,
          periodeBulan: resolvePeriodeBulan(tgl),
          jenisKegiatan: str(r, 'Jenis_Kegiatan') || 'Safety Induction',
          kodeBagian: bag.kodeBagian,
          namaBagian: bag.namaBagian,
          kodeArea: area.kodeArea,
          namaArea: area.namaArea,
          idPelaksana: 'PK-001',
          namaPelaksana: str(r, 'PIC') || 'Tim K3',
          jumlahPeserta: num(r, 'Jumlah_Peserta'),
          uraian: str(r, 'Keterangan') || 'Kegiatan K3',
          statusTL: 'Closed',
          createdBy: actorUid,
          source: 'local',
        };
      })
    : [];

  const workHours: WorkHourPeriod[] = (rawRows.DB_JAM_KERJA || []).length
    ? (rawRows.DB_JAM_KERJA || []).map((r, i) => ({
        id: str(r, 'ID_Periode') || `JK-IMP-${i + 1}`,
        idPeriode: str(r, 'ID_Periode') || `JK-IMP-${i + 1}`,
        tahun: num(r, 'Tahun') || 2026,
        bulanKe: num(r, 'Bulan_Ke') || 1,
        namaBulan: str(r, 'Nama_Bulan') || 'JANUARI',
        tglMulai: isoDate(str(r, 'Tgl_Mulai')),
        tglSelesai: isoDate(str(r, 'Tgl_Selesai')),
        hariKerja: num(r, 'Hari_Kerja'),
        jamPerHari: num(r, 'Jam_Per_Hari') || 8,
        deltaPekerja: num(r, 'Delta_Pekerja'),
        createdBy: actorUid,
        source: 'local',
      }))
    : [];

  const ppeRecords: PpeInfrastructureRecord[] = (rawRows.DB_PENGADAAN_APD || []).length
    ? (rawRows.DB_PENGADAAN_APD || []).map((r, i) => {
        const tgl = isoDate(str(r, 'Tanggal'));
        const area = normalizeArea(str(r, 'Area_Distribusi'));
        const bag = normalizeBagian(str(r, 'Area_Distribusi'));
        return {
          id: str(r, 'ID_Pengadaan') || `APD-IMP-${i + 1}`,
          nomorLaporan: str(r, 'ID_Pengadaan') || `APD-IMP-${i + 1}`,
          tanggal: tgl,
          periodeBulan: resolvePeriodeBulan(tgl),
          itemApd: str(r, 'Item_APD') || 'APD',
          kodeBagian: bag.kodeBagian,
          namaBagian: bag.namaBagian,
          kodeArea: area.kodeArea,
          namaArea: area.namaArea,
          jumlahBaik: num(r, 'Jumlah'),
          jumlahRusak: 0,
          jumlahKurang: 0,
          pemeriksa: str(r, 'PIC') || 'Tim K3',
          kebutuhanTindakan: str(r, 'Keterangan') || '-',
          statusTL: 'Closed',
          createdBy: actorUid,
          source: 'local',
        };
      })
    : [];

  const correctiveActions: CorrectiveAction[] = (rawRows.DB_TEMUAN || []).length
    ? (rawRows.DB_TEMUAN || []).map((r, i) => {
        const tgl = isoDate(str(r, 'Tanggal'));
        const bag = normalizeBagian(str(r, 'Bagian'));
        const area = normalizeArea(str(r, 'Area'));
        return {
          id: `CAPA-IMP-${str(r, 'ID_Temuan') || i + 1}`,
          nomorCapa: str(r, 'ID_Temuan') || `CAPA-IMP-${i + 1}`,
          sumberModul: 'Inspeksi',
          referensiNomor: str(r, 'ID_Inspeksi'),
          tanggalIdentifikasi: tgl,
          kodeBagian: bag.kodeBagian,
          namaBagian: bag.namaBagian,
          kodeArea: area.kodeArea,
          namaArea: area.namaArea,
          deskripsiTemuan: `${str(r, 'Jenis_Inspeksi')}: ${str(r, 'Item_Pemeriksaan')}`,
          tingkatRisiko: 'Medium (Sedang)',
          tahap: 'Tindakan Perbaikan',
          picNama: 'Tim K3',
          targetSelesai: '2026-12-30',
          riwayat: [{ tanggal: tgl, tahap: 'Identifikasi', aktor: 'Impor Excel', catatan: 'Impor temuan workbook' }],
          createdBy: actorUid,
          source: 'local',
        };
      })
    : [];

  const importedAparAssets: EmergencyRecord[] = (rawRows.MASTER_APAR || []).length
    ? (rawRows.MASTER_APAR || []).map((r, i) => {
        const kf = str(r, 'KELOMPOK_FORM') || 'KANTOR PUSAT';
        const sub = str(r, 'SUB_UNIT') || kf;
        const bag = normalizeBagian(kf);
        const area = normalizeArea(kf);
        return {
          id: `APAR-IMP-${str(r, 'KODE_APAR') || i + 1}`,
          tipe: 'Fasilitas Darurat',
          kodeAset: str(r, 'KODE_APAR') || `APAR-${i + 1}`,
          nama: `APAR ${str(r, 'JENIS_APAR') || 'Powder'} ${str(r, 'UKURAN_APAR') || '3 KG'} — ${str(r, 'UNIT_KERJA')}`,
          kelompok: kf,
          subUnit: sub,
          jenisApar: str(r, 'JENIS_APAR') || 'Powder (ABC)',
          ukuran: str(r, 'UKURAN_APAR') || '3 KG',
          volume: num(r, 'VOLUME') || 1,
          satuan: str(r, 'SATUAN') || 'tabung',
          kodeBagian: bag.kodeBagian,
          kodeArea: area.kodeArea,
          namaArea: str(r, 'UNIT_KERJA') || area.namaArea,
          tanggal: isoDate(str(r, 'TGL_PENGISIAN') || '2026-03-17'),
          tanggalKadaluarsa: '2027-03-17',
          kondisi: 'Siap Pakai',
          createdBy: actorUid,
          source: 'local',
        };
      })
    : [];

  return {
    inspections: dedupeById(inspections),
    aparInspections: dedupeById(aparInspections),
    incidents: dedupeById(incidents),
    activities: dedupeById(activities),
    workHours: dedupeById(workHours),
    ppeRecords: dedupeById(ppeRecords),
    correctiveActions: dedupeById(correctiveActions),
    emergencyRecords: dedupeById(importedAparAssets),
    hiradcAssessments: [],
    smk3Documents: [],
    internalAudits: [],
    investmentPlans: [],
    investmentRealizations: [],
  };
}

interface NavGroup {
  label: string;
  items: { id: AppSection; label: string; icon: typeof BarChart3 }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operasional & Risiko',
    items: [
      { id: 'dashboard', label: 'Dashboard K3', icon: BarChart3 },
      { id: 'inspeksi', label: 'Inspeksi K3', icon: ClipboardCheck },
      { id: 'kejadian', label: 'Pelaporan K3', icon: AlertTriangle },
      { id: 'hiradc', label: 'IBPR', icon: ShieldAlert },
      { id: 'capa', label: 'Corrective Action', icon: ListChecks },
      { id: 'investasi', label: 'Manajemen Investasi K3', icon: Wallet },
    ],
  },
  {
    label: 'SMK3 & Darurat',
    items: [
      { id: 'dokumen', label: 'Dokumen SMK3', icon: BookOpen },
      { id: 'kegiatan', label: 'Induksi & Pelatihan', icon: CalendarCheck },
      { id: 'darurat', label: 'Kesiapsiagaan Darurat', icon: Siren },
      { id: 'audit', label: 'Audit Internal SMK3', icon: ShieldCheck },
      { id: 'apd', label: 'APD & Infrastruktur', icon: HardHat },
    ],
  },
  {
    label: 'Pelaporan & Pengaturan',
    items: [
      { id: 'rekap', label: 'Laporan & Rekap', icon: FileSpreadsheet },
      { id: 'pengguna', label: 'Manajemen Pengguna', icon: Users },
      { id: 'master', label: 'Master Data', icon: Database },
      { id: 'pengaturan', label: 'Pengaturan Aplikasi', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const [previewAdminMode, setPreviewAdminMode] = useState(false);
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [investmentSubmenu, setInvestmentSubmenu] = useState<InvestmentSubmenu>('monitoring');
  const [selectedMonth, setSelectedMonth] = useState<number>(0); // 0 = Semua Bulan
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [, setAppConfigVersion] = useState(0);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [access, setAccess] = useState<UserAccessProfile | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    title: string;
    description: string;
    resolve: (confirmed: boolean) => void;
  } | null>(null);
  const [deleteConfirmLoading, setDeleteConfirmLoading] = useState(false);

  const [localStore, setLocalStore] = useState<LocalStoreState>(() => loadLocalStore());
  const [cloudData, setCloudData] = useState<{
    inspections: InspectionReport[];
    aparInspections: AparInspectionRecord[];
    workHours: WorkHourPeriod[];
    incidents: IncidentReport[];
    activities: ActivityReport[];
    ppeRecords: PpeInfrastructureRecord[];
    hiradcAssessments: HiradcAssessment[];
    correctiveActions: CorrectiveAction[];
    smk3Documents: Smk3Document[];
    emergencyRecords: EmergencyRecord[];
    internalAudits: InternalAuditRecord[];
    investmentPlans: InvestmentPlan[];
    investmentRealizations: InvestmentRealization[];
    masterRecords: CustomMasterRecord[];
    auditLogs: AuditLogEntry[];
  }>({
    inspections: [],
    aparInspections: [],
    workHours: [],
    incidents: [],
    activities: [],
    ppeRecords: [],
    hiradcAssessments: [],
    correctiveActions: [],
    smk3Documents: [],
    emergencyRecords: [],
    internalAudits: [],
    investmentPlans: [],
    investmentRealizations: [],
    masterRecords: [],
    auditLogs: [],
  });
  const [cloudRoles, setCloudRoles] = useState<UserRoleAssignment[]>([]);

  useEffect(() => {
    const applyBranding = () => {
      document.title = `${APP_CONFIG.appName} — ${APP_CONFIG.defaultCompanyName}`;
      document.documentElement.style.setProperty('--brand-primary', APP_CONFIG.primaryColor);
      document.documentElement.style.setProperty('--brand-secondary', APP_CONFIG.secondaryColor);
      document.documentElement.style.setProperty('--brand-accent', APP_CONFIG.accentColor);

      let favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!favicon) {
        favicon = document.createElement('link');
        favicon.rel = 'icon';
        document.head.appendChild(favicon);
      }
      favicon.href = APP_CONFIG.faviconUrl;

      setAppConfigVersion((version) => version + 1);
    };

    applyBranding();
    const handleConfigChange = () => applyBranding();
    window.addEventListener('guardika-app-config-change', handleConfigChange);
    return () => window.removeEventListener('guardika-app-config-change', handleConfigChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localStore));
    } catch {
      // Ignore quota exceeded if compressed photos exceed 5MB
    }
  }, [localStore]);

  const refreshCloudState = useCallback(async (currentAccess: UserAccessProfile | null) => {
    setLoadingCloud(true);
    try {
      const data = await fetchAllCloudData(currentAccess);
      setCloudData(data);
      if (currentAccess?.isAdmin) {
        try {
          const roles = await fetchUserRoles(currentAccess);
          setCloudRoles(roles);
        } catch {
          setCloudRoles([]);
        }
      } else {
        setCloudRoles([]);
      }
    } catch (err) {
      setAuthError(formatActionError(err));
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    testConnection();

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser) => {
        setUser(currentUser);
        setAuthError(null);
        setAuthReady(true);

        if (!currentUser) {
          setAccess(null);
          setCloudRoles([]);
          setCloudData({
            inspections: [],
            aparInspections: [],
            incidents: [],
            activities: [],
            workHours: [],
            ppeRecords: [],
            hiradcAssessments: [],
            correctiveActions: [],
            emergencyRecords: [],
            smk3Documents: [],
            internalAudits: [],
            investmentPlans: [],
            investmentRealizations: [],
            masterRecords: [],
            auditLogs: [],
          });
          return;
        }

        try {
          const currentAccess = await resolveUserRoleAccess();
          setAccess(currentAccess);
          await refreshCloudState(currentAccess);
        } catch (err) {
          setAccess(null);
          setAuthError(formatActionError(err));
        }
      },
      (err) => {
        setUser(null);
        setAccess(null);
        setAuthReady(true);
        setAuthError(formatActionError(err));
      }
    );

    return unsubscribe;
  }, [refreshCloudState]);

  const isCloudMode = Boolean(user);
  const tenantCompanyName =
    access?.companyName?.trim() || APP_CONFIG.defaultCompanyName;
  useEffect(() => {
    document.title = `${APP_CONFIG.appName} — ${tenantCompanyName}`;
  }, [tenantCompanyName]);
  const isBootstrapAdmin = isBootstrapAdminEmail(user?.email);
  const roleLabel = isBootstrapAdmin ? 'Administrator' : access?.role;
  const isAdmin = isCloudMode ? isBootstrapAdmin || Boolean(access?.isAdmin) : true;
  const canVerify = isCloudMode ? true : true;
  const canEdit = isCloudMode ? true : true;
  const isExecutive = isCloudMode ? Boolean(access?.isExecutive) : false;
  const isFinanceUnitHead = isCloudMode ? Boolean(access?.isFinanceUnitHead) : false;
  const isInvestmentEvaluator = isCloudMode ? true : true;
  const isInvestmentApprover = isCloudMode ? Boolean(access?.isInvestmentApprover) : true;
  const actorName = isCloudMode
    ? access?.displayName || user?.displayName || user?.email || 'Pengguna K3'
    : 'Mode Preview Lokal';

  const inspections = isCloudMode ? cloudData.inspections : localStore.inspections;
  const aparInspections = isCloudMode ? cloudData.aparInspections : localStore.aparInspections;
  const workHours = isCloudMode ? cloudData.workHours : localStore.workHours;
  const incidents = isCloudMode ? cloudData.incidents : localStore.incidents;
  const activities = isCloudMode ? cloudData.activities : localStore.activities;
  const ppeRecords = isCloudMode ? cloudData.ppeRecords : localStore.ppeRecords;
  const hiradcAssessments = isCloudMode ? cloudData.hiradcAssessments : localStore.hiradcAssessments;
  const correctiveActions = isCloudMode ? cloudData.correctiveActions : localStore.correctiveActions;
  const smk3Documents = isCloudMode ? cloudData.smk3Documents : localStore.smk3Documents;
  const emergencyRecords = isCloudMode ? cloudData.emergencyRecords : localStore.emergencyRecords;
  const internalAudits = isCloudMode ? cloudData.internalAudits : localStore.internalAudits;
  const investmentPlans = isCloudMode ? cloudData.investmentPlans : localStore.investmentPlans;
  const investmentRealizations = isCloudMode
    ? cloudData.investmentRealizations
    : localStore.investmentRealizations;
  const customMasterRecords = isCloudMode ? cloudData.masterRecords : localStore.customMaster;
  const auditLogs = isCloudMode ? cloudData.auditLogs : localStore.auditLogs;
  const userRoles = isCloudMode ? cloudRoles : localStore.roles;

  const masterData = useMemo<MasterDataBundle>(() => {
    const base = localStore.importedBaseMaster || DEFAULT_MASTER_DATA;
    return mergeMasterData(base, customMasterRecords);
  }, [localStore.importedBaseMaster, customMasterRecords]);

  const activeCapaBadge = useMemo(
    () => correctiveActions.filter((c) => c.tahap !== 'Penutupan').length,
    [correctiveActions]
  );

  const appendLocalAuditLog = useCallback(
    (action: string, moduleName: string, targetId: string, summary: string) => {
      setLocalStore((prev) => ({
        ...prev,
        auditLogs: [
          {
            id: makeLocalId('LOG'),
            actorUid: 'local-preview',
            actorName: 'Mode Preview Lokal',
            actorRole: 'Administrator',
            action,
            module: moduleName,
            targetId,
            summary,
          },
          ...prev.auditLogs.slice(0, 149),
        ],
      }));
    },
    []
  );

  const runAction = async <T,>(fn: () => Promise<T>): Promise<T> => {
    setActionError(null);
    setActionSuccess(null);
    try {
      return await fn();
    } catch (err) {
      setActionError(formatActionError(err));
      throw err;
    }
  };

  const confirmDelete = (title: string, description: string): Promise<boolean> =>
    new Promise((resolve) => {
      setDeleteConfirm({ title, description, resolve });
    });

  const handleSignIn = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(formatActionError(err));
      throw err;
    }
  };

  const handleSignUp = async (
    companyName: string,
    fullName: string,
    email: string,
    password: string,
    invitationCode: string
  ) => {
    setAuthError(null);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: fullName });
      if (invitationCode) {
        await acceptTenantInvitation(invitationCode, fullName);
      } else {
        await registerNewTenant(companyName, fullName);
      }
    } catch (err) {
      setAuthError(formatActionError(err));
      throw err;
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      setAuthError(formatActionError(err));
      throw err;
    }
  };

  const handleSignOut = async () => {
    setPreviewAdminMode(false);
    await signOut(auth);
  };

  const handleSyncAllLegacyToCloud = async (): Promise<number> => {
    return runAction(async () => {
      setSeedingCloud(true);
      try {
        const res = await seedAllLegacyDataToCloud(access);
        await refreshCloudState(access);
        setActionSuccess(`Berhasil menyinkronkan ${res.totalWritten} dokumen ke Cloud Firestore.`);
        return res.totalWritten;
      } finally {
        setSeedingCloud(false);
      }
    });
  };

  // ==================== INSPEKSI K3 ====================
  const handleCreateInspection = async (
    data: Omit<InspectionReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudInspection(data, access);
        setCloudData((prev) => ({ ...prev, inspections: [created, ...prev.inspections] }));
      } else {
        const created: InspectionReport = { ...data, id: makeLocalId('INSP'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, inspections: [created, ...prev.inspections] }));
        appendLocalAuditLog('CREATE', 'Inspeksi K3', created.id, `Input ${data.jenisInspeksi} (${data.nomorLaporan})`);
      }
    });
  };

  const handleCreateAparBatch = async (
    items: Omit<AparInspectionRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>[],
    parentInspection: Omit<InspectionReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const [createdApar, createdParent] = await Promise.all([
          createCloudAparInspectionsBatch(items, access),
          createCloudInspection(parentInspection, access),
        ]);
        setCloudData((prev) => ({
          ...prev,
          aparInspections: [...createdApar, ...prev.aparInspections],
          inspections: [createdParent, ...prev.inspections],
        }));
      } else {
        const createdApar: AparInspectionRecord[] = items.map((item) => ({
          ...item,
          id: item.idInspeksiApar || makeLocalId('APR'),
          createdBy: 'local',
          source: 'local',
        }));
        const createdParent: InspectionReport = {
          ...parentInspection,
          id: makeLocalId('INSP'),
          createdBy: 'local',
          source: 'local',
        };
        setLocalStore((prev) => ({
          ...prev,
          aparInspections: [...createdApar, ...prev.aparInspections],
          inspections: [createdParent, ...prev.inspections],
        }));
        appendLocalAuditLog('CREATE_BATCH', 'Inspeksi APAR', createdParent.id, `Simpan ${items.length} pengecekan unit APAR`);
      }
    });
  };

  const handleUpdateInspection = async (
    id: string,
    updates: {
      statusTL: StatusTL;
      tindakLanjut: string;
      catatan: string;
      rekomendasi?: string;
      tingkatRisiko: string;
      fotoDataUrl?: string;
      dokumentasiTambahan?: string[];
      hasilChecklist?: InspectionReport['hasilChecklist'];
    }
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudInspectionStatus(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          inspections: prev.inspections.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          inspections: prev.inspections.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'Inspeksi K3', id, `Perbarui inspeksi / dokumentasi (${updates.statusTL})`);
      }
    });
  };

  const handleUpdateAparInspection = async (
    id: string,
    updates: {
      manoMeter: string;
      fisikTabung: string;
      pinPengaman: string;
      selangNozzle: string;
      status: 'OK' | 'TEMUAN';
      keterangan?: string;
      fotoDataUrl?: string;
      dokumentasiBagian?: AparInspectionRecord['dokumentasiBagian'];
    }
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudAparInspection(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          aparInspections: prev.aparInspections.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          aparInspections: prev.aparInspections.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'Inspeksi APAR', id, `Perbarui hasil & dokumentasi bagian APAR (${updates.status})`);
      }
    });
  };

  const handleDeleteInspection = async (id: string) => {
    if (!(await confirmDelete('Hapus laporan inspeksi?', `Dokumen inspeksi ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('inspections', id, access);
        setCloudData((prev) => ({ ...prev, inspections: prev.inspections.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, inspections: prev.inspections.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'Inspeksi K3', id, `Hapus laporan inspeksi ${id}`);
      }
    });
  };

  const handleDeleteAparInspection = async (id: string) => {
    if (!(await confirmDelete('Hapus inspeksi APAR?', `Dokumen inspeksi APAR ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('apar_inspections', id, access);
        setCloudData((prev) => ({
          ...prev,
          aparInspections: prev.aparInspections.filter((record) => record.id !== id),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          aparInspections: prev.aparInspections.filter((record) => record.id !== id),
        }));
        appendLocalAuditLog('DELETE', 'Inspeksi APAR', id, `Hapus unit inspeksi APAR ${id}`);
      }
    });
  };

  // ==================== PELAPORAN K3 ====================
  const handleCreateIncident = async (
    data: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudIncident(data, access);
        setCloudData((prev) => ({ ...prev, incidents: [created, ...prev.incidents] }));
      } else {
        const created: IncidentReport = { ...data, id: makeLocalId('KEJ'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, incidents: [created, ...prev.incidents] }));
        appendLocalAuditLog('CREATE', 'Pelaporan K3', created.id, `Lapor ${data.jenisKejadian} (${data.nomorLaporan})`);
      }
    });
  };

  const handleUpdateIncident = async (
    id: string,
    updates: {
      statusTL: StatusTL;
      tindakanPerbaikan: string;
      penanggungJawab: string;
      targetSelesai: string;
      tingkatRisiko: string;
      fotoDataUrl?: string;
    }
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudIncidentStatus(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          incidents: prev.incidents.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          incidents: prev.incidents.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'Pelaporan K3', id, `Ubah status kejadian ke ${updates.statusTL}`);
      }
    });
  };

  const handleDeleteIncident = async (id: string) => {
    if (!(await confirmDelete('Hapus laporan kejadian?', `Dokumen kejadian ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('incidents', id, access);
        setCloudData((prev) => ({ ...prev, incidents: prev.incidents.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, incidents: prev.incidents.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'Pelaporan K3', id, `Hapus laporan kejadian ${id}`);
      }
    });
  };

  // ==================== IBPR ====================
  const handleCreateHiradc = async (
    data: Omit<HiradcAssessment, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudHiradc(data, access);
        setCloudData((prev) => ({ ...prev, hiradcAssessments: [created, ...prev.hiradcAssessments] }));
      } else {
        const created: HiradcAssessment = { ...data, id: makeLocalId('HIR'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, hiradcAssessments: [created, ...prev.hiradcAssessments] }));
        appendLocalAuditLog('CREATE', 'IBPR', created.id, `Tambah penilaian risiko ${data.nomorDokumen}`);
      }
    });
  };

  const handleUpdateHiradc = async (
    id: string,
    updates: Partial<HiradcAssessment>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudHiradc(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          hiradcAssessments: prev.hiradcAssessments.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          hiradcAssessments: prev.hiradcAssessments.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'IBPR', id, `Evaluasi IBPR status ${updates.status}`);
      }
    });
  };

  const handleDeleteHiradc = async (id: string) => {
    if (!(await confirmDelete('Hapus penilaian IBPR?', `Dokumen IBPR ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('hiradc_assessments', id, access);
        setCloudData((prev) => ({ ...prev, hiradcAssessments: prev.hiradcAssessments.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, hiradcAssessments: prev.hiradcAssessments.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'IBPR', id, `Hapus dokumen IBPR ${id}`);
      }
    });
  };

  // ==================== CORRECTIVE ACTION (CAPA) ====================
  const handleCreateCapa = async (
    data: Omit<CorrectiveAction, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudCapa(data, access);
        setCloudData((prev) => ({ ...prev, correctiveActions: [created, ...prev.correctiveActions] }));
      } else {
        const created: CorrectiveAction = { ...data, id: makeLocalId('CAPA'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, correctiveActions: [created, ...prev.correctiveActions] }));
        appendLocalAuditLog('CREATE', 'Corrective Action', created.id, `Buka CAPA ${data.nomorCapa}`);
      }
      setActionSuccess(`CAPA ${data.nomorCapa} berhasil dibuat.`);
    });
  };

  const handleUpdateCapa = async (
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
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudCapa(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          correctiveActions: prev.correctiveActions.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          correctiveActions: prev.correctiveActions.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE_STAGE', 'Corrective Action', id, `Tahap CAPA diperbarui ke ${updates.tahap}`);
      }
    });
  };

  const handleDeleteCapa = async (id: string) => {
    if (!(await confirmDelete('Hapus tindak lanjut CAPA?', `Dokumen CAPA ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('corrective_actions', id, access);
        setCloudData((prev) => ({ ...prev, correctiveActions: prev.correctiveActions.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, correctiveActions: prev.correctiveActions.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'Corrective Action', id, `Hapus CAPA ${id}`);
      }
    });
  };

  // ==================== DOKUMEN SMK3 ====================
  const handleCreateSmk3Doc = async (
    data: Omit<Smk3Document, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudSmk3Doc(data, access);
        setCloudData((prev) => ({ ...prev, smk3Documents: [created, ...prev.smk3Documents] }));
      } else {
        const created: Smk3Document = { ...data, id: makeLocalId('DOC'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, smk3Documents: [created, ...prev.smk3Documents] }));
        appendLocalAuditLog('CREATE', 'Dokumen SMK3', created.id, `Terbitkan ${data.kodeDokumen} (${data.revisi})`);
      }
    });
  };

  const handleUpdateSmk3Doc = async (
    id: string,
    updates: Omit<Smk3Document, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudSmk3Doc(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          smk3Documents: prev.smk3Documents.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          smk3Documents: prev.smk3Documents.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'Dokumen SMK3', id, `Revisi/status ${updates.kodeDokumen}: ${updates.statusDokumen}`);
      }
    });
  };

  const handleDeleteSmk3Doc = async (id: string) => {
    if (!(await confirmDelete('Hapus dokumen SMK3?', `Dokumen ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('smk3_documents', id, access);
        setCloudData((prev) => ({ ...prev, smk3Documents: prev.smk3Documents.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, smk3Documents: prev.smk3Documents.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'Dokumen SMK3', id, `Hapus dokumen SMK3 ${id}`);
      }
    });
  };

  // ==================== INDUKSI & PELATIHAN ====================
  const handleCreateActivity = async (
    data: Omit<ActivityReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudActivity(data, access);
        setCloudData((prev) => ({ ...prev, activities: [created, ...prev.activities] }));
      } else {
        const created: ActivityReport = { ...data, id: makeLocalId('ACT'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, activities: [created, ...prev.activities] }));
        appendLocalAuditLog('CREATE', 'Induksi & Pelatihan', created.id, `Catat ${data.jenisKegiatan} (${data.nomorLaporan})`);
      }
    });
  };

  const handleUpdateActivity = async (
    id: string,
    updates: {
      statusTL: StatusTL;
      uraian: string;
      jumlahPeserta: number;
      daftarHadir?: string;
      evaluasi?: string;
      skorEvaluasi?: number;
      fotoDataUrl?: string;
    }
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudActivity(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          activities: prev.activities.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          activities: prev.activities.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'Induksi & Pelatihan', id, `Perbarui evaluasi/status kegiatan ${id}`);
      }
    });
  };

  const handleDeleteActivity = async (id: string) => {
    if (!(await confirmDelete('Hapus kegiatan K3?', `Catatan kegiatan ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('activities', id, access);
        setCloudData((prev) => ({ ...prev, activities: prev.activities.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, activities: prev.activities.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'Induksi & Pelatihan', id, `Hapus catatan kegiatan ${id}`);
      }
    });
  };

  // ==================== KESIAPSIAGAAN DARURAT ====================
  const handleCreateEmergency = async (
    data: Omit<EmergencyRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudEmergency(data, access);
        setCloudData((prev) => ({ ...prev, emergencyRecords: [created, ...prev.emergencyRecords] }));
      } else {
        const created: EmergencyRecord = { ...data, id: makeLocalId('EMRG'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, emergencyRecords: [created, ...prev.emergencyRecords] }));
        appendLocalAuditLog('CREATE', 'Kesiapsiagaan Darurat', created.id, `Tambah ${data.tipe}: ${data.kodeAset}`);
      }
    });
  };

  const handleAddAparInspectionsToInventory = async (inspections: AparInspectionRecord[]) => {
    await runAction(async () => {
      const existingCodes = new Set(
        emergencyRecords
          .filter((record) => record.tipe === 'Fasilitas Darurat')
          .map((record) => record.kodeAset.trim().toUpperCase())
      );
      const latestByCode = new Map<string, AparInspectionRecord>();
      inspections.forEach((inspection) => {
        const code = inspection.kodeApar.trim().toUpperCase();
        if (!code || existingCodes.has(code)) return;
        const current = latestByCode.get(code);
        if (!current || inspection.tanggalInspeksi > current.tanggalInspeksi) {
          latestByCode.set(code, inspection);
        }
      });

      const items: Omit<EmergencyRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>[] =
        [...latestByCode.values()].map((inspection) => {
          const location = inspection.unitKerja || inspection.subUnit || inspection.kelompok;
          const area = normalizeArea(location || '');
          const bagian = normalizeBagian(inspection.kelompok || location || '');
          const hasFinding = inspection.status === 'TEMUAN';
          const evaluation = [
            `Hasil inspeksi APAR ${inspection.tanggalInspeksi}: ${inspection.status}.`,
            inspection.keterangan,
          ]
            .filter(Boolean)
            .join(' ');
          return {
            tipe: 'Fasilitas Darurat',
            kodeAset: inspection.kodeApar.trim(),
            nama: `APAR ${inspection.jenisApar || 'APAR'} ${inspection.ukuran || ''} - ${location || 'Lokasi tidak ditentukan'}`,
            kelompok: inspection.kelompok || undefined,
            subUnit: inspection.subUnit || inspection.kelompok || undefined,
            jenisApar: inspection.jenisApar || undefined,
            ukuran: inspection.ukuran || undefined,
            volume: inspection.volume || 1,
            satuan: inspection.satuan || 'tabung',
            kodeBagian: inspection.kodeBagian || bagian.kodeBagian,
            kodeArea: area.kodeArea,
            namaArea: location || area.namaArea,
            detailLokasi: location || undefined,
            tanggal: inspection.tanggalInspeksi,
            kondisi: hasFinding ? 'Perlu Perawatan' : 'Siap Pakai',
            evaluasi: evaluation,
            tindakLanjut: hasFinding ? 'Tindak lanjut hasil inspeksi diperlukan.' : undefined,
          };
        });

      if (items.length === 0) {
        setActionSuccess('Tidak ada APAR baru untuk ditambahkan ke inventaris.');
        return;
      }

      if (isCloudMode) {
        const created = await createCloudEmergencyBatch(items, access);
        setCloudData((prev) => ({ ...prev, emergencyRecords: [...created, ...prev.emergencyRecords] }));
      } else {
        const created = items.map((item) => ({
          ...item,
          id: makeLocalId('EMRG'),
          createdBy: user?.uid || 'local',
          source: 'local' as const,
        }));
        setLocalStore((prev) => ({ ...prev, emergencyRecords: [...created, ...prev.emergencyRecords] }));
        appendLocalAuditLog(
          'IMPORT_APAR_INSPECTIONS',
          'Kesiapsiagaan Darurat',
          'APAR_INSPECTIONS',
          `Tambahkan ${created.length} aset APAR dari hasil inspeksi`
        );
      }
      setActionSuccess(`${items.length} hasil inspeksi APAR ditambahkan ke inventaris.`);
    });
  };

  const handleUpdateEmergency = async (
    id: string,
    updates: {
      kondisi: EmergencyRecord['kondisi'];
      tanggal: string;
      tanggalKadaluarsa?: string;
      evaluasi?: string;
      tindakLanjut?: string;
    }
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudEmergency(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          emergencyRecords: prev.emergencyRecords.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          emergencyRecords: prev.emergencyRecords.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'Kesiapsiagaan Darurat', id, `Perbarui kondisi fasilitas darurat ke ${updates.kondisi}`);
      }
    });
  };

  const handleDeleteEmergency = async (id: string) => {
    if (!(await confirmDelete('Hapus aset darurat?', `Catatan aset darurat ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('emergency_assets', id, access);
        setCloudData((prev) => ({ ...prev, emergencyRecords: prev.emergencyRecords.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, emergencyRecords: prev.emergencyRecords.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'Kesiapsiagaan Darurat', id, `Hapus aset darurat ${id}`);
      }
    });
  };

  // ==================== AUDIT INTERNAL SMK3 ====================
  const handleCreateAudit = async (
    data: Omit<InternalAuditRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudInternalAudit(data, access);
        setCloudData((prev) => ({ ...prev, internalAudits: [created, ...prev.internalAudits] }));
      } else {
        const created: InternalAuditRecord = { ...data, id: makeLocalId('AUD'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, internalAudits: [created, ...prev.internalAudits] }));
        appendLocalAuditLog('CREATE', 'Audit Internal SMK3', created.id, `Simpan ${data.standar} (${data.nomorAudit})`);
      }
    });
  };

  const handleUpdateAudit = async (
    id: string,
    data: Omit<InternalAuditRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudInternalAudit(id, data, access);
        setCloudData((prev) => ({
          ...prev,
          internalAudits: prev.internalAudits.map((r) => (r.id === id ? { ...r, ...data } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          internalAudits: prev.internalAudits.map((r) => (r.id === id ? { ...r, ...data } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'Audit Internal SMK3', id, `Perbarui audit ${data.nomorAudit} (${data.statusAudit})`);
      }
    });
  };

  const handleDeleteAudit = async (id: string) => {
    if (!(await confirmDelete('Hapus audit internal?', `Audit internal ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('internal_audits', id, access);
        setCloudData((prev) => ({ ...prev, internalAudits: prev.internalAudits.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, internalAudits: prev.internalAudits.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'Audit Internal SMK3', id, `Hapus hasil audit ${id}`);
      }
    });
  };

  // ==================== APD & INFRASTRUKTUR ====================
  const handleCreatePpe = async (
    data: Omit<PpeInfrastructureRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudPpeRecord(data, access);
        setCloudData((prev) => ({ ...prev, ppeRecords: [created, ...prev.ppeRecords] }));
      } else {
        const created: PpeInfrastructureRecord = { ...data, id: makeLocalId('APD'), createdBy: 'local', source: 'local' };
        setLocalStore((prev) => ({ ...prev, ppeRecords: [created, ...prev.ppeRecords] }));
        appendLocalAuditLog('CREATE', 'APD & Infrastruktur', created.id, `Catat ${data.itemApd} (${data.nomorLaporan})`);
      }
    });
  };

  const handleUpdatePpe = async (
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
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudPpeRecord(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          ppeRecords: prev.ppeRecords.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          ppeRecords: prev.ppeRecords.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        }));
        appendLocalAuditLog('UPDATE', 'APD & Infrastruktur', id, `Perbarui jumlah/status APD (${updates.statusTL})`);
      }
    });
  };

  const handleDeletePpe = async (id: string) => {
    if (!(await confirmDelete('Hapus data APD/infrastruktur?', `Catatan APD/infrastruktur ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('ppe_infrastructures', id, access);
        setCloudData((prev) => ({ ...prev, ppeRecords: prev.ppeRecords.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, ppeRecords: prev.ppeRecords.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'APD & Infrastruktur', id, `Hapus catatan APD ${id}`);
      }
    });
  };

  // ==================== REKAP, JAM KERJA & IMPOR EXCEL ====================
  const handleUpsertWorkHour = async (
    data: Omit<WorkHourPeriod, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> & { existingId?: string }
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const saved = await upsertCloudWorkHour(data, access);
        setCloudData((prev) => {
          const exists = prev.workHours.some((w) => w.id === saved.id);
          return {
            ...prev,
            workHours: exists
              ? prev.workHours.map((w) => (w.id === saved.id ? saved : w))
              : [saved, ...prev.workHours],
          };
        });
      } else {
        const targetId = data.existingId || data.idPeriode || makeLocalId('JK');
        const { existingId: _ignored, ...rest } = data;
        const saved: WorkHourPeriod = { ...rest, id: targetId, createdBy: 'local', source: 'local' };
        setLocalStore((prev) => {
          const exists = prev.workHours.some((w) => w.id === targetId);
          return {
            ...prev,
            workHours: exists
              ? prev.workHours.map((w) => (w.id === targetId ? saved : w))
              : [saved, ...prev.workHours],
          };
        });
        appendLocalAuditLog('UPSERT', 'Jam Kerja', targetId, `Simpan jam kerja ${data.idPeriode}`);
      }
    });
  };

  const handleImportExcelWorkbook = async (rawRows: Record<string, Record<string, unknown>[]>) => {
    await runAction(async () => {
      const uid = user?.uid || 'local-preview';
      const bundle = convertExcelRowsToBundle(rawRows, uid);
      const importedCount = Object.values(bundle).reduce((total, records) => total + records.length, 0);
      if (importedCount === 0) {
        throw new Error('Workbook tidak berisi data pada sheet K3 yang didukung.');
      }
      if (isCloudMode) {
        if (!isAdmin) {
          throw new Error('Hanya Administrator / Tim K3 berwenang yang dapat mengimpor workbook ke Firestore.');
        }
        const res = await seedAllLegacyDataToCloud(access, bundle);
        await refreshCloudState(access);
        setActionSuccess(`Impor workbook selesai (${res.totalWritten} dokumen disinkronkan ke Firestore).`);
      } else {
        const mergeById = <T extends { id: string },>(current: T[], imported: T[]) => {
          const records = new Map(current.map((record) => [record.id, record]));
          imported.forEach((record) => records.set(record.id, record));
          return Array.from(records.values());
        };
        setLocalStore((prev) => ({
          ...prev,
          inspections: mergeById(prev.inspections, bundle.inspections),
          aparInspections: mergeById(prev.aparInspections, bundle.aparInspections),
          incidents: mergeById(prev.incidents, bundle.incidents),
          activities: mergeById(prev.activities, bundle.activities),
          workHours: mergeById(prev.workHours, bundle.workHours),
          ppeRecords: mergeById(prev.ppeRecords, bundle.ppeRecords),
          correctiveActions: mergeById(prev.correctiveActions, bundle.correctiveActions),
          emergencyRecords: mergeById(prev.emergencyRecords, bundle.emergencyRecords),
        }));
        appendLocalAuditLog('IMPORT_EXCEL', 'Laporan & Rekap', 'WORKBOOK', 'Impor workbook Excel K3 ke mode lokal.');
        setActionSuccess('Data workbook Excel berhasil dimuat ke sistem.');
      }
    });
  };

  // ==================== MANAJEMEN PENGGUNA & MASTER DATA ====================
  const handleUpsertRole = async (
    entry: Omit<UserRoleAssignment, 'assignedBy' | 'createdAt' | 'updatedAt'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await upsertUserRole(entry, access);
        const roles = await fetchUserRoles(access);
        setCloudRoles(roles);
      } else {
        setLocalStore((prev) => {
          const exists = prev.roles.some((r) => r.uid === entry.uid);
          const nextEntry: UserRoleAssignment = { ...entry, assignedBy: 'local-admin' };
          return {
            ...prev,
            roles: exists
              ? prev.roles.map((r) => (r.uid === entry.uid ? nextEntry : r))
              : [nextEntry, ...prev.roles],
          };
        });
        appendLocalAuditLog('UPSERT_ROLE', 'Manajemen Pengguna', entry.uid, `Tetapkan role ${entry.nama}: ${entry.role}`);
      }
    });
  };

  const handleCreateTenantInvitation = async (
    email: string,
    role: UserRoleName
  ): Promise<string> => {
    return runAction(() => createTenantInvitation(email, role, access));
  };

  const handleRemoveRole = async (uid: string) => {
    await runAction(async () => {
      if (isCloudMode) {
        await removeUserRole(uid, access);
        setCloudRoles((prev) => prev.filter((r) => r.uid !== uid));
      } else {
        setLocalStore((prev) => ({ ...prev, roles: prev.roles.filter((r) => r.uid !== uid) }));
        appendLocalAuditLog('DELETE_ROLE', 'Manajemen Pengguna', uid, `Hapus hak akses pengguna ${uid}`);
      }
    });
  };

  const handleAddMasterRecord = async (
    data: Omit<CustomMasterRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudMasterRecord(data, access);
        setCloudData((prev) => ({ ...prev, masterRecords: [created, ...prev.masterRecords] }));
      } else {
        const created: CustomMasterRecord = { ...data, id: makeLocalId('MST'), createdBy: 'local' };
        setLocalStore((prev) => ({ ...prev, customMaster: [created, ...prev.customMaster] }));
        appendLocalAuditLog('CREATE', 'Master Data', created.id, `Tambah master ${data.category}: ${data.code}`);
      }
    });
  };

  const handleUpdateMasterRecord = async (
    id: string,
    data: Omit<CustomMasterRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudMasterRecord(id, data, access);
        setCloudData((prev) => ({
          ...prev,
          masterRecords: prev.masterRecords.map((record) =>
            record.id === id ? { ...record, ...data } : record
          ),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          customMaster: prev.customMaster.map((record) =>
            record.id === id ? { ...record, ...data } : record
          ),
        }));
        appendLocalAuditLog('UPDATE', 'Master Data', id, `Perbarui master ${data.category}: ${data.code}`);
      }
    });
  };

  const handleDeleteCustomRecord = async (id: string) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudMasterRecord(
          id,
          {
            category: cloudData.masterRecords.find((record) => record.id === id)?.category || 'referensi',
            code: cloudData.masterRecords.find((record) => record.id === id)?.code || id,
            label: cloudData.masterRecords.find((record) => record.id === id)?.label || 'Master Data',
            subLabel: cloudData.masterRecords.find((record) => record.id === id)?.subLabel,
            extraA: cloudData.masterRecords.find((record) => record.id === id)?.extraA,
            extraB: cloudData.masterRecords.find((record) => record.id === id)?.extraB,
            orderIndex: cloudData.masterRecords.find((record) => record.id === id)?.orderIndex,
            active: false,
          },
          access
        );
        setCloudData((prev) => ({
          ...prev,
          masterRecords: prev.masterRecords.map((record) =>
            record.id === id ? { ...record, active: false } : record
          ),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          customMaster: prev.customMaster.map((record) =>
            record.id === id ? { ...record, active: false } : record
          ),
        }));
        appendLocalAuditLog('DELETE', 'Master Data', id, `Hapus master kustom ${id}`);
      }
    });
  };

  // ==================== MANAJEMEN INVESTASI K3 ====================
  const handleCreateInvestmentPlan = async (
    data: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        const created = await createCloudInvestmentPlan(data, access);
        setCloudData((prev) => ({ ...prev, investmentPlans: [created, ...prev.investmentPlans] }));
      } else {
        const created: InvestmentPlan = {
          ...data,
          id: makeLocalId('INVPLAN'),
          createdBy: 'local',
          source: 'local',
        };
        setLocalStore((prev) => ({ ...prev, investmentPlans: [created, ...prev.investmentPlans] }));
        appendLocalAuditLog(
          'CREATE',
          'Investasi K3 (Rencana)',
          created.id,
          `Buat usulan ${data.nomorUsulan}: ${data.namaProgram} (${data.statusPengajuan})`
        );
      }
      setActionSuccess(`Usulan rencana investasi ${data.nomorUsulan} berhasil disimpan.`);
    });
  };

  const handleUpdateInvestmentPlan = async (
    id: string,
    updates: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudInvestmentPlan(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          investmentPlans: prev.investmentPlans.map((p) => (p.id === id ? { ...p, ...updates } : p)),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          investmentPlans: prev.investmentPlans.map((p) => (p.id === id ? { ...p, ...updates } : p)),
        }));
        appendLocalAuditLog(
          'UPDATE',
          'Investasi K3 (Rencana)',
          id,
          `Perbarui usulan ${updates.nomorUsulan} ke status ${updates.statusPengajuan}`
        );
      }
      setActionSuccess(`Usulan rencana ${updates.nomorUsulan} diperbarui (${updates.statusPengajuan}).`);
    });
  };

  const handleDeleteInvestmentPlan = async (id: string) => {
    if (!(await confirmDelete('Hapus rencana investasi?', `Rencana investasi ${id} beserta relasinya akan diproses aman dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('k3_investment_plans', id, access);
        setCloudData((prev) => ({
          ...prev,
          investmentPlans: prev.investmentPlans.filter((p) => p.id !== id),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          investmentPlans: prev.investmentPlans.filter((p) => p.id !== id),
        }));
        appendLocalAuditLog('DELETE', 'Investasi K3 (Rencana)', id, `Hapus usulan rencana ${id}`);
      }
      setActionSuccess('Usulan rencana investasi telah dihapus.');
    });
  };

  const handleCreateInvestmentRealization = async (
    data: Omit<InvestmentRealization, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      let createdRecord: InvestmentRealization;
      if (isCloudMode) {
        createdRecord = await createCloudInvestmentRealization(data, access);
        setCloudData((prev) => ({
          ...prev,
          investmentRealizations: [createdRecord, ...prev.investmentRealizations],
        }));
      } else {
        createdRecord = {
          ...data,
          id: makeLocalId('INVREAL'),
          createdBy: 'local',
          source: 'local',
        };
        setLocalStore((prev) => ({
          ...prev,
          investmentRealizations: [createdRecord, ...prev.investmentRealizations],
        }));
        appendLocalAuditLog(
          'CREATE',
          'Investasi K3 (Realisasi)',
          createdRecord.id,
          `Catat realisasi ${data.nomorTransaksi}: ${data.namaProgram} (${data.statusTransaksi})`
        );
      }

      // Sinkronkan status usulan 'Disetujui' -> 'Direalisasikan' bila transaksi resmi (non-Draft) disimpan
      if (data.rencanaId && data.statusTransaksi !== 'Draft') {
        const linked = investmentPlans.find((p) => p.id === data.rencanaId);
        if (linked && linked.statusPengajuan === 'Disetujui') {
          const syncedPlan: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> = {
            ...linked,
            statusPengajuan: 'Direalisasikan',
          };
          if (isCloudMode) {
            await updateCloudInvestmentPlan(linked.id, syncedPlan, access);
            setCloudData((prev) => ({
              ...prev,
              investmentPlans: prev.investmentPlans.map((p) =>
                p.id === linked.id ? { ...p, statusPengajuan: 'Direalisasikan' } : p
              ),
            }));
          } else {
            setLocalStore((prev) => ({
              ...prev,
              investmentPlans: prev.investmentPlans.map((p) =>
                p.id === linked.id ? { ...p, statusPengajuan: 'Direalisasikan' } : p
              ),
            }));
            appendLocalAuditLog(
              'SYNC_STATUS',
              'Investasi K3 (Rencana)',
              linked.id,
              `Status usulan ${linked.nomorUsulan} otomatis berubah menjadi Direalisasikan.`
            );
          }
        }
      }

      setActionSuccess(`Transaksi realisasi ${data.nomorTransaksi} berhasil disimpan.`);
    });
  };

  const handleUpdateInvestmentRealization = async (
    id: string,
    updates: Omit<InvestmentRealization, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>
  ) => {
    await runAction(async () => {
      if (isCloudMode) {
        await updateCloudInvestmentRealization(id, updates, access);
        setCloudData((prev) => ({
          ...prev,
          investmentRealizations: prev.investmentRealizations.map((r) =>
            r.id === id ? { ...r, ...updates } : r
          ),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          investmentRealizations: prev.investmentRealizations.map((r) =>
            r.id === id ? { ...r, ...updates } : r
          ),
        }));
        appendLocalAuditLog(
          'UPDATE',
          'Investasi K3 (Realisasi)',
          id,
          `Perbarui realisasi ${updates.nomorTransaksi} (${updates.statusTransaksi})`
        );
      }

      if (updates.rencanaId && updates.statusTransaksi !== 'Draft') {
        const linked = investmentPlans.find((p) => p.id === updates.rencanaId);
        if (linked && linked.statusPengajuan === 'Disetujui') {
          const syncedPlan: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> = {
            ...linked,
            statusPengajuan: 'Direalisasikan',
          };
          if (isCloudMode) {
            await updateCloudInvestmentPlan(linked.id, syncedPlan, access);
            setCloudData((prev) => ({
              ...prev,
              investmentPlans: prev.investmentPlans.map((p) =>
                p.id === linked.id ? { ...p, statusPengajuan: 'Direalisasikan' } : p
              ),
            }));
          } else {
            setLocalStore((prev) => ({
              ...prev,
              investmentPlans: prev.investmentPlans.map((p) =>
                p.id === linked.id ? { ...p, statusPengajuan: 'Direalisasikan' } : p
              ),
            }));
          }
        }
      }

      setActionSuccess(`Transaksi realisasi ${updates.nomorTransaksi} berhasil diperbarui.`);
    });
  };

  const handleDeleteInvestmentRealization = async (id: string) => {
    if (!(await confirmDelete('Hapus realisasi anggaran?', `Realisasi anggaran ${id} akan dihapus dari aplikasi.`))) return;
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('k3_investment_realizations', id, access);
        setCloudData((prev) => ({
          ...prev,
          investmentRealizations: prev.investmentRealizations.filter((r) => r.id !== id),
        }));
      } else {
        setLocalStore((prev) => ({
          ...prev,
          investmentRealizations: prev.investmentRealizations.filter((r) => r.id !== id),
        }));
        appendLocalAuditLog('DELETE', 'Investasi K3 (Realisasi)', id, `Hapus realisasi ${id}`);
      }
      setActionSuccess('Transaksi realisasi investasi telah dihapus.');
    });
  };

  const currentNavMeta = ALL_NAV_ITEMS.find((n) => n.id === activeSection) || ALL_NAV_ITEMS[0];

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <DashboardView
            inspections={inspections}
            aparInspections={aparInspections}
            incidents={incidents}
            activities={activities}
            investmentRealizations={investmentRealizations}
            workHours={workHours}
            correctiveActions={correctiveActions}
            hiradcAssessments={hiradcAssessments}
            masterData={masterData}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            onNavigate={setActiveSection}
          />
        );
      case 'inspeksi':
        return (
          <InspectionModule
            inspections={inspections}
            aparInspections={aparInspections}
            emergencyAssets={emergencyRecords}
            masterData={masterData}
            selectedMonth={selectedMonth}
            isAdmin={isAdmin}
            canEdit={canEdit}
            onCreateInspection={handleCreateInspection}
            onCreateAparBatch={handleCreateAparBatch}
            onUpdateInspection={handleUpdateInspection}
            onUpdateAparInspection={handleUpdateAparInspection}
            onDeleteInspection={handleDeleteInspection}
            onDeleteAparInspection={handleDeleteAparInspection}
            onEscalateToCapa={handleCreateCapa}
          />
        );
      case 'kejadian':
        return (
          <IncidentModule
            incidents={incidents}
            masterData={masterData}
            selectedMonth={selectedMonth}
            isAdmin={isAdmin}
            canEdit={canEdit}
            onCreateIncident={handleCreateIncident}
            onUpdateIncident={handleUpdateIncident}
            onDeleteIncident={handleDeleteIncident}
            onEscalateToCapa={handleCreateCapa}
          />
        );
      case 'hiradc':
        return (
          <HiradcModule
            records={hiradcAssessments}
            masterData={masterData}
            canEdit={canEdit}
            isAdmin={isAdmin}
            onCreate={handleCreateHiradc}
            onUpdate={handleUpdateHiradc}
            onDelete={handleDeleteHiradc}
          />
        );
      case 'capa':
        return (
          <CapaModule
            records={correctiveActions}
            masterData={masterData}
            canEdit={canEdit}
            canVerify={canVerify}
            isAdmin={isAdmin}
            actorName={actorName}
            onCreate={handleCreateCapa}
            onUpdate={handleUpdateCapa}
            onDelete={handleDeleteCapa}
          />
        );
      case 'investasi':
        return (
          <K3InvestmentModule
            activeSubmenu={investmentSubmenu}
            onChangeSubmenu={setInvestmentSubmenu}
            plans={investmentPlans}
            realizations={investmentRealizations}
            hiradcAssessments={hiradcAssessments}
            masterData={masterData}
            selectedYear={selectedYear}
            actorName={actorName}
            userRole={roleLabel}
            userUnitKode={access?.unitKode}
            canEdit={canEdit}
            canVerify={canVerify}
            isAdmin={isAdmin}
            isExecutive={isExecutive}
            isInvestmentEvaluator={isInvestmentEvaluator}
            isInvestmentApprover={isInvestmentApprover}
            isFinanceUnitHead={isFinanceUnitHead}
            onCreatePlan={handleCreateInvestmentPlan}
            onUpdatePlan={handleUpdateInvestmentPlan}
            onDeletePlan={handleDeleteInvestmentPlan}
            onCreateRealization={handleCreateInvestmentRealization}
            onUpdateRealization={handleUpdateInvestmentRealization}
            onDeleteRealization={handleDeleteInvestmentRealization}
          />
        );
      case 'dokumen':
        return (
          <Smk3DocumentsModule
            documents={smk3Documents}
            canVerify={canVerify}
            isAdmin={isAdmin}
            onCreate={handleCreateSmk3Doc}
            onUpdate={handleUpdateSmk3Doc}
            onDelete={handleDeleteSmk3Doc}
          />
        );
      case 'kegiatan':
        return (
          <ActivityModule
            masterData={masterData}
            activities={activities}
            selectedMonth={selectedMonth}
            canEdit={canEdit}
            isAdmin={isAdmin}
            onCreate={handleCreateActivity}
            onUpdate={handleUpdateActivity}
            onDelete={handleDeleteActivity}
          />
        );
      case 'darurat':
        return (
          <EmergencyModule
            records={emergencyRecords}
            aparInspections={aparInspections}
            masterData={masterData}
            canEdit={canEdit}
            isAdmin={isAdmin}
            onCreate={handleCreateEmergency}
            onAddAparInspectionsToInventory={handleAddAparInspectionsToInventory}
            onUpdate={handleUpdateEmergency}
            onDelete={handleDeleteEmergency}
          />
        );
      case 'audit':
        return (
          <AuditInternalModule
            audits={internalAudits}
            masterData={masterData}
            smk3Documents={smk3Documents}
            correctiveActions={correctiveActions}
            canVerify={canVerify}
            canEdit={canEdit}
            isAdmin={isAdmin}
            actorName={actorName}
            onCreate={handleCreateAudit}
            onUpdate={handleUpdateAudit}
            onDelete={handleDeleteAudit}
            onEscalateToCapa={handleCreateCapa}
          />
        );
      case 'apd':
        return (
          <PpeModule
            masterData={masterData}
            records={ppeRecords}
            selectedMonth={selectedMonth}
            canEdit={canEdit}
            isAdmin={isAdmin}
            onCreate={handleCreatePpe}
            onUpdate={handleUpdatePpe}
            onDelete={handleDeletePpe}
          />
        );
      case 'rekap':
        return (
          <RecapExportModule
            masterData={masterData}
            inspections={inspections}
            aparInspections={aparInspections}
            incidents={incidents}
            activities={activities}
            ppeRecords={ppeRecords}
            workHours={workHours}
            correctiveActions={correctiveActions}
            hiradcAssessments={hiradcAssessments}
            emergencyRecords={emergencyRecords}
            internalAudits={internalAudits}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            canVerify={canVerify}
            onUpsertWorkHour={handleUpsertWorkHour}
            onImportExcelWorkbook={handleImportExcelWorkbook}
          />
        );
      case 'pengguna':
        return (
          <UserManagementModule
            roles={userRoles}
            auditLogs={auditLogs}
            masterData={masterData}
            isAdmin={isAdmin}
            isCloudMode={isCloudMode}
            currentUid={user?.uid || 'local-preview'}
            onUpsertRole={handleUpsertRole}
            onRemoveRole={handleRemoveRole}
            onCreateInvitation={handleCreateTenantInvitation}
          />
        );
      case 'master':
        return (
          <MasterDataModule
            masterData={masterData}
            customRecords={customMasterRecords}
            isAdmin={isAdmin}
            isCloudConnected={isCloudMode}
            onAddMasterRecord={handleAddMasterRecord}
            onUpdateMasterRecord={handleUpdateMasterRecord}
            onDeleteCustomRecord={handleDeleteCustomRecord}
            onImportCsvBundle={(bundle) =>
              setLocalStore((prev) => ({ ...prev, importedBaseMaster: bundle }))
            }
            onSyncAllLegacyToCloud={handleSyncAllLegacyToCloud}
          />
        );
      case 'pengaturan':
        return (
          <AppSettingsModule
            isAdmin={isAdmin}
            tenantCompanyName={tenantCompanyName}
          />
        );
    }
  };

  if (!authReady && !previewAdminMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memuat sesi...
      </div>
    );
  }

  if (!user && !previewAdminMode) {
    return (
      <AuthScreen
        logo={APP_CONFIG.defaultLogoUrl}
        initialError={authError}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
        onResetPassword={handleResetPassword}
        onClearError={() => setAuthError(null)}
      />
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#0B3A53] text-white border-r border-slate-800 no-print">
          <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3">
            {APP_CONFIG.defaultLogoUrl ? (
              <img
                src={APP_CONFIG.defaultLogoUrl}
                alt={`Logo ${APP_CONFIG.appName}`}
                className="w-10 h-11 object-contain rounded-lg bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-[#15803D] flex items-center justify-center font-bold text-sm">
                K3
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display font-bold text-sm leading-tight truncate">{APP_CONFIG.appName}</p>
              <p className="text-[11px] text-sky-200/80 leading-tight mt-0.5">
                SMK3 • PP 50/2012 & ISO 45001
              </p>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200/60">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <div key={item.id}>
                        <button
                          type="button"
                          onClick={() => setActiveSection(item.id)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left ${
                            active
                              ? 'bg-[#15803D] text-white shadow-sm'
                              : 'text-slate-200 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.id === 'capa' && activeCapaBadge > 0 && (
                            <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-400 text-slate-900">
                              {activeCapaBadge}
                            </span>
                          )}
                        </button>
                        {item.id === 'investasi' && (
                          <div className="mt-1 ml-3 pl-2.5 border-l border-white/15 space-y-0.5">
                            {INVESTMENT_SUBMENUS.map((sub) => {
                              const subActive = activeSection === 'investasi' && investmentSubmenu === sub.id;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveSection('investasi');
                                    setInvestmentSubmenu(sub.id);
                                  }}
                                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors truncate ${
                                    subActive
                                      ? 'bg-white/15 text-white font-semibold'
                                      : 'text-sky-100/75 hover:bg-white/10 hover:text-white'
                                  }`}
                                >
                                  {sub.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="p-3 border-t border-white/10 text-xs text-sky-100/80">
            <p className="font-semibold truncate">{actorName}</p>
            <p className="text-[11px] text-sky-200/70 truncate">
              {isCloudMode ? roleLabel || 'Anggota Tim K3' : 'Mode Preview Lokal'}
              {access?.unitKode && access.unitKode !== 'ALL' ? ` (${access.unitKode})` : ''}
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex no-print">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-[#0B3A53] text-white flex flex-col h-full shadow-xl">
              <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {APP_CONFIG.defaultLogoUrl && (
                    <img
                      src={APP_CONFIG.defaultLogoUrl}
                      alt="Logo"
                      className="w-8 h-9 object-contain rounded bg-white p-0.5"
                    />
                  )}
                  <div>
                    <p className="font-display font-bold text-sm">{APP_CONFIG.appName}</p>
                    <p className="text-[11px] text-sky-200/80">{APP_CONFIG.appName}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10"
                  aria-label="Tutup menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                {NAV_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200/60">
                      {group.label}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeSection === item.id;
                        return (
                          <div key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSection(item.id);
                                if (item.id !== 'investasi') setMobileMenuOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-left ${
                                active ? 'bg-[#15803D] text-white' : 'text-slate-200 hover:bg-white/10'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className="w-4 h-4 shrink-0" />
                                <span>{item.label}</span>
                              </span>
                              {item.id === 'capa' && activeCapaBadge > 0 && (
                                <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-400 text-slate-900">
                                  {activeCapaBadge}
                                </span>
                              )}
                            </button>
                            {item.id === 'investasi' && (
                              <div className="mt-1 ml-3 pl-2.5 border-l border-white/15 space-y-0.5">
                                {INVESTMENT_SUBMENUS.map((sub) => {
                                  const subActive =
                                    activeSection === 'investasi' && investmentSubmenu === sub.id;
                                  return (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => {
                                        setActiveSection('investasi');
                                        setInvestmentSubmenu(sub.id);
                                        setMobileMenuOpen(false);
                                      }}
                                      className={`w-full text-left px-2.5 py-1.5 rounded text-xs truncate ${
                                        subActive
                                          ? 'bg-white/15 text-white font-semibold'
                                          : 'text-sky-100/75 hover:bg-white/10'
                                      }`}
                                    >
                                      {sub.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="h-auto min-h-16 bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display font-bold text-base sm:text-lg text-[#0B3A53] truncate">
                  {currentNavMeta.label}
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {tenantCompanyName} • Pengendalian Operasional K3
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                aria-label="Filter Tahun"
                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700"
              >
                <option value={2026}>Tahun 2026</option>
                <option value={2027}>Tahun 2027</option>
              </select>

              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                aria-label="Filter Periode Bulan"
                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700"
              >
                <option value={0}>Semua Bulan</option>
                {masterData.periode.map((p) => (
                  <option key={p.bulanKe} value={p.bulanKe}>
                    {p.namaBulan} (Bln {p.bulanKe})
                  </option>
                ))}
              </select>

              {!authReady && !previewAdminMode ? (
                <span className="text-xs text-slate-400 px-2">Memuat sesi...</span>
              ) : previewAdminMode ? (
                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Shield className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>Administrator (Preview Lokal)</span>
                  </span>
                </div>
              ) : user ? (
                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Shield className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>{roleLabel || 'Pengguna K3'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Keluar
                  </button>
                </div>
              ) : (
                null
              )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
            {authError && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-sm text-red-800 no-print">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{authError}</span>
                </div>
                <button type="button" onClick={() => setAuthError(null)} className="text-red-500 hover:text-red-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {actionError && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-sm text-red-800 no-print">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{actionError}</span>
                </div>
                <button type="button" onClick={() => setActionError(null)} className="text-red-500 hover:text-red-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {actionSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-sm text-emerald-800 no-print">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
                  <span>{actionSuccess}</span>
                </div>
                <button type="button" onClick={() => setActionSuccess(null)} className="text-emerald-600 hover:text-emerald-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {isCloudMode && loadingCloud ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                Memuat data SMK3 dari Cloud Firestore...
              </div>
            ) : (
              renderSection()
            )}
          </main>
        </div>
        <ConfirmDeleteModal
          open={Boolean(deleteConfirm)}
          title={deleteConfirm?.title || 'Hapus data?'}
          description={deleteConfirm?.description || 'Data yang dihapus tidak dapat dikembalikan.'}
          loading={deleteConfirmLoading}
          onCancel={() => {
            deleteConfirm?.resolve(false);
            setDeleteConfirm(null);
          }}
          onConfirm={async () => {
            if (!deleteConfirm) return;
            setDeleteConfirmLoading(true);
            deleteConfirm.resolve(true);
            setDeleteConfirmLoading(false);
            setDeleteConfirm(null);
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
