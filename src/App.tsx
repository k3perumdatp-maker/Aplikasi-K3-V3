import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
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
  LogIn,
  LogOut,
  Menu,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityModule } from './components/ActivityModule';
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
  TIRTA_PATRIOT_LOGO,
} from './data/legacyTirtaPatriotData';
import {
  DEFAULT_MASTER_DATA,
  mergeMasterData,
  resolvePeriodeBulan,
} from './data/masterDataSeed';
import { auth, googleProvider, testConnection } from './firebase';
import {
  createCloudActivity,
  createCloudAparInspectionsBatch,
  createCloudCapa,
  createCloudEmergency,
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
  removeUserRole,
  resolveUserRoleAccess,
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
    roles: [
      {
        uid: 'demo-admin',
        email: 'k3perumdatp@gmail.com',
        nama: 'Raditya Dwi Saputra, S.P',
        jabatan: 'Ketua Tim K3 / Ahli K3 Umum',
        role: 'Ketua Tim K3',
        unitKode: 'ALL',
        active: true,
        assignedBy: 'system',
      },
      {
        uid: 'demo-sekretaris',
        email: 'erix.k3@tirtapatriot.co.id',
        nama: 'Erix Trihartanto, SH.',
        jabatan: 'Sekretaris Tim K3',
        role: 'Sekretaris Tim K3',
        unitKode: 'ALL',
        active: true,
        assignedBy: 'system',
      },
      {
        uid: 'demo-produksi',
        email: 'kepala.produksi@tirtapatriot.co.id',
        nama: 'Kepala Bagian Produksi',
        jabatan: 'Kepala Unit IPA/WTP',
        role: 'Kepala Unit',
        unitKode: 'BG-07',
        active: true,
        assignedBy: 'system',
      },
    ],
    auditLogs: [
      {
        id: 'LOG-INIT-1',
        actorUid: 'system',
        actorName: 'Sistem SMK3',
        actorRole: 'Administrator',
        action: 'SEED_DATA',
        module: 'Sistem',
        targetId: 'LEGACY_433',
        summary: 'Memuat 433+ data historis K3 Perumda Air Minum Tirta Patriot.',
      },
    ],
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
  const fallback = buildLegacySeedBundle(actorUid);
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
  const isoDate = (raw: string) => (/^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : '2026-01-01');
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
          kodeForm: 'FORM-PTP-K3-007.1',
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
    : fallback.inspections;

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
    : fallback.aparInspections;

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
    : fallback.incidents;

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
    : fallback.activities;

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
    : fallback.workHours;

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
    : fallback.ppeRecords;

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
    : fallback.correctiveActions;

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
    : fallback.emergencyRecords.filter((e) => e.tipe === 'Fasilitas Darurat');

  const supplementaryEmergency = fallback.emergencyRecords.filter((e) => e.tipe !== 'Fasilitas Darurat');

  return {
    inspections: dedupeById(inspections),
    aparInspections: dedupeById(aparInspections),
    incidents: dedupeById(incidents),
    activities: dedupeById(activities),
    workHours: dedupeById(workHours),
    ppeRecords: dedupeById(ppeRecords),
    correctiveActions: dedupeById(correctiveActions),
    emergencyRecords: dedupeById([...importedAparAssets, ...supplementaryEmergency]),
    hiradcAssessments: fallback.hiradcAssessments,
    smk3Documents: fallback.smk3Documents,
    internalAudits: fallback.internalAudits,
    investmentPlans: fallback.investmentPlans,
    investmentRealizations: fallback.investmentRealizations,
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
      { id: 'hiradc', label: 'HIRADC / IBPR', icon: ShieldAlert },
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
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [investmentSubmenu, setInvestmentSubmenu] = useState<InvestmentSubmenu>('monitoring');
  const [selectedMonth, setSelectedMonth] = useState<number>(0); // 0 = Semua Bulan
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [access, setAccess] = useState<UserAccessProfile | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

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
          const roles = await fetchUserRoles();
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
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setAccess(null);
        setAuthReady(true);
        return;
      }

      setLoadingCloud(true);
      try {
        const profileAccess = await resolveUserRoleAccess();
        setAccess(profileAccess);
        await refreshCloudState(profileAccess);
      } catch (err) {
        setAuthError(formatActionError(err));
      } finally {
        setLoadingCloud(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [refreshCloudState]);

  const isCloudMode = Boolean(user);
  const isAdmin = isCloudMode ? Boolean(access?.isAdmin) : true;
  const canVerify = isCloudMode ? Boolean(access?.isK3Verifier) : true;
  const canEdit = isCloudMode ? Boolean(access && !access.isExecutive) : true;
  const isExecutive = isCloudMode ? Boolean(access?.isExecutive) : false;
  const isFinanceUnitHead = isCloudMode ? Boolean(access?.isFinanceUnitHead) : false;
  const isInvestmentEvaluator = isCloudMode ? Boolean(access?.isInvestmentEvaluator) : true;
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

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatActionError(err));
    }
  };

  const handleSignOut = async () => {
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

  // ==================== HIRADC / IBPR ====================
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
        appendLocalAuditLog('CREATE', 'HIRADC / IBPR', created.id, `Tambah penilaian risiko ${data.nomorDokumen}`);
      }
    });
  };

  const handleUpdateHiradc = async (
    id: string,
    updates: {
      rencanaPengendalian: string;
      residualLikelihood: number;
      residualSeverity: number;
      residualSkor: number;
      residualTingkat: string;
      picPengendalian: string;
      targetEvaluasi?: string;
      catatanEvaluasi?: string;
      status: 'Aktif' | 'Perlu Review' | 'Terkendali';
    }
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
        appendLocalAuditLog('UPDATE', 'HIRADC / IBPR', id, `Evaluasi HIRADC status ${updates.status}`);
      }
    });
  };

  const handleDeleteHiradc = async (id: string) => {
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('hiradc_assessments', id, access);
        setCloudData((prev) => ({ ...prev, hiradcAssessments: prev.hiradcAssessments.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, hiradcAssessments: prev.hiradcAssessments.filter((r) => r.id !== id) }));
        appendLocalAuditLog('DELETE', 'HIRADC / IBPR', id, `Hapus dokumen HIRADC ${id}`);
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
      if (isCloudMode) {
        if (!isAdmin) {
          throw new Error('Hanya Administrator / Tim K3 berwenang yang dapat mengimpor workbook ke Firestore.');
        }
        const res = await seedAllLegacyDataToCloud(access, bundle);
        await refreshCloudState(access);
        setActionSuccess(`Impor workbook selesai (${res.totalWritten} dokumen disinkronkan ke Firestore).`);
      } else {
        setLocalStore((prev) => ({
          ...prev,
          inspections: bundle.inspections,
          aparInspections: bundle.aparInspections,
          incidents: bundle.incidents,
          activities: bundle.activities,
          workHours: bundle.workHours,
          ppeRecords: bundle.ppeRecords,
          correctiveActions: bundle.correctiveActions,
          emergencyRecords: bundle.emergencyRecords,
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
        const roles = await fetchUserRoles();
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

  const handleDeleteCustomRecord = async (id: string) => {
    await runAction(async () => {
      if (isCloudMode) {
        await deleteCloudDocument('master_records', id, access);
        setCloudData((prev) => ({ ...prev, masterRecords: prev.masterRecords.filter((r) => r.id !== id) }));
      } else {
        setLocalStore((prev) => ({ ...prev, customMaster: prev.customMaster.filter((r) => r.id !== id) }));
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
            ppeRecords={ppeRecords}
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
            userRole={access?.role}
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
            masterData={masterData}
            canEdit={canEdit}
            isAdmin={isAdmin}
            onCreate={handleCreateEmergency}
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
            onDeleteCustomRecord={handleDeleteCustomRecord}
            onImportCsvBundle={(bundle) =>
              setLocalStore((prev) => ({ ...prev, importedBaseMaster: bundle }))
            }
            onSyncAllLegacyToCloud={handleSyncAllLegacyToCloud}
          />
        );
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#0B3A53] text-white border-r border-slate-800 no-print">
          <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3">
            {TIRTA_PATRIOT_LOGO ? (
              <img
                src={TIRTA_PATRIOT_LOGO}
                alt="Logo Perumda Tirta Patriot"
                className="w-10 h-11 object-contain rounded-lg bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-[#15803D] flex items-center justify-center font-bold text-sm">
                K3
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display font-bold text-sm leading-tight truncate">1TirtaPatriotK3</p>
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
              {isCloudMode ? access?.role || 'Anggota Tim K3' : 'Mode Preview Lokal'}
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
                  {TIRTA_PATRIOT_LOGO && (
                    <img
                      src={TIRTA_PATRIOT_LOGO}
                      alt="Logo"
                      className="w-8 h-9 object-contain rounded bg-white p-0.5"
                    />
                  )}
                  <div>
                    <p className="font-display font-bold text-sm">1TirtaPatriotK3</p>
                    <p className="text-[11px] text-sky-200/80">Perumda Tirta Patriot</p>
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
                  Perumda Air Minum Tirta Patriot • Pengendalian Operasional K3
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

              {!authReady ? (
                <span className="text-xs text-slate-400 px-2">Memuat sesi...</span>
              ) : user ? (
                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Shield className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>{access?.role || 'Pengguna K3'}</span>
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
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0B3A53] text-white hover:bg-[#092e42]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Masuk Google
                </button>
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

            {isCloudMode && !loadingCloud && isAdmin && cloudData.inspections.length === 0 && (
              <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
                <div>
                  <p className="text-sm font-semibold text-[#0B3A53]">
                    Database Cloud Firestore Belum Terisi Data Historis
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Impor seluruh 433+ data historis K3 (Inspeksi, 210 pengecekan APAR, Kejadian, Kegiatan, Jam Kerja, Temuan CAPA, 70 Master APAR) beserta template HIRADC, Dokumen SMK3 & Audit Internal ke Firestore.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={seedingCloud}
                  onClick={handleSyncAllLegacyToCloud}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                >
                  <CloudUpload className="w-4 h-4" />
                  {seedingCloud ? 'Menyinkronkan...' : 'Sinkronkan Semua Data ke Firestore'}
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
      </div>
    </ErrorBoundary>
  );
}
