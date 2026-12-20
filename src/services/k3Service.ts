import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrapAdminEmail,
  OperationType,
} from '../firebase';
import { buildLegacySeedBundle } from '../data/legacyTirtaPatriotData';
import { APP_CONFIG, updateAppConfig } from '../config/appConfig';
import type {
  ActivityReport,
  AparInspectionRecord,
  AuditLogEntry,
  CorrectiveAction,
  CustomMasterRecord,
  DigitalDocumentAttachment,
  EmergencyRecord,
  HiradcAssessment,
  IncidentReport,
  InspectionReport,
  InternalAuditRecord,
  InvestmentDocumentAttachment,
  InvestmentPlan,
  InvestmentPlanItem,
  InvestmentRealization,
  InvestmentRealizationItem,
  PpeInfrastructureRecord,
  Smk3Document,
  StatusTL,
  UserRoleAssignment,
  UserRoleName,
  WorkHourPeriod,
} from '../types/k3';

function clampStr(val: string | undefined, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

function minLenStr(val: string | undefined, min: number, max: number, fallback: string): string {
  const s = clampStr(val, max);
  if (s.length >= min) return s;
  return (s + ' ' + fallback).trim().slice(0, max);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function cleanDocId(raw: string, fallbackPrefix: string): string {
  const c = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '-');
  return c.length >= 1 ? c.slice(0, 120) : makeDocId(fallbackPrefix);
}

function withTenant<T extends Record<string, unknown>>(
  payload: T,
  access?: UserAccessProfile | null
): T & { tenantId: string } {
  return {
    ...payload,
    tenantId: access?.tenantId || '',
  };
}

export interface UserAccessProfile {
  uid: string;
  tenantId: string;
  companyName: string;
  email: string;
  displayName: string;
  role: UserRoleName;
  unitKode: string;
  isAdmin: boolean;
  isK3Verifier: boolean;
  isTeamMember: boolean;
  isExecutive: boolean;
  isUnitHead: boolean;
  isFinanceUnitHead: boolean;
  isInvestmentApprover: boolean;
  isInvestmentEvaluator: boolean;
  hasActiveRole: boolean;
}

export interface TeamMemberRecord {
  uid: string;
  nama: string;
  jabatan: string;
  addedBy: string;
}

function tenantSlug(companyName: string): string {
  const slug = companyName
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'tenant'}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function registerNewTenant(companyName: string, fullName: string): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('User not authenticated');

  const tenantId = tenantSlug(companyName);
  const now = serverTimestamp();
  await setDoc(doc(db, 'tenants', tenantId), {
    tenantId,
    companyName: clampStr(companyName, 160),
    ownerUid: user.uid,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });
  await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    tenantId,
    displayName: clampStr(fullName, 120),
    email: clampStr(user.email || '', 160),
    linkedWorkerId: '',
    createdAt: now,
    updatedAt: now,
  });
  await setDoc(doc(db, 'user_roles', user.uid), {
    uid: user.uid,
    tenantId,
    email: clampStr(user.email || '', 160),
    nama: clampStr(fullName, 120),
    jabatan: 'Pemilik Perusahaan',
    role: 'Administrator',
    unitKode: 'ALL',
    active: true,
    assignedBy: user.uid,
    createdAt: now,
    updatedAt: now,
  });
  await setDoc(doc(db, 'admins', user.uid), {
    tenantId,
    uid: user.uid,
  });
  updateAppConfig({ defaultCompanyName: clampStr(companyName, 160) });
  return tenantId;
}

export async function createTenantInvitation(
  email: string,
  role: UserRoleName,
  access: UserAccessProfile | null
): Promise<string> {
  if (!access?.tenantId) throw new Error('Tenant belum aktif');
  if (!access.isAdmin) throw new Error('Hanya Administrator yang dapat membuat undangan');
  const code = `INV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  await setDoc(doc(db, 'tenant_invitations', code), {
    code,
    tenantId: access.tenantId,
    email: clampStr(email, 160).toLowerCase(),
    role,
    status: 'pending',
    invitedBy: access.uid,
    createdAt: serverTimestamp(),
  });
  return code;
}

export async function acceptTenantInvitation(
  invitationCode: string,
  fullName: string
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('User not authenticated');
  const code = clampStr(invitationCode, 40).toUpperCase();
  if (!code) throw new Error('Kode undangan wajib diisi');

  const invitationRef = doc(db, 'tenant_invitations', code);
  const invitationSnap = await getDoc(invitationRef);
  if (!invitationSnap.exists()) throw new Error('Kode undangan tidak ditemukan');
  const invitation = invitationSnap.data();
  if (invitation.status !== 'pending') throw new Error('Undangan sudah digunakan');
  if (invitation.email && user.email && invitation.email !== user.email.toLowerCase()) {
    throw new Error('Undangan tidak berlaku untuk email akun ini');
  }

  const tenantId = clampStr(invitation.tenantId, 120);
  await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    tenantId,
    displayName: clampStr(fullName, 120),
    email: clampStr(user.email || '', 160),
    linkedWorkerId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'user_roles', user.uid), {
    uid: user.uid,
    tenantId,
    email: clampStr(user.email || '', 160),
    nama: clampStr(fullName, 120),
    jabatan: invitation.role,
    role: invitation.role,
    unitKode: 'ALL',
    active: true,
    assignedBy: clampStr(invitation.invitedBy, 120),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await updateDoc(invitationRef, {
    status: 'accepted',
    acceptedBy: user.uid,
    acceptedAt: serverTimestamp(),
  });
  return tenantId;
}

export async function ensurePublicUserProfile(fullName: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      tenantId: '',
      displayName: clampStr(fullName, 120),
      email: clampStr(user.email || '', 160),
      linkedWorkerId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(userRef, {
      displayName: clampStr(fullName, 120),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function resolveUserRoleAccess(): Promise<UserAccessProfile | null> {
  const user = auth.currentUser;
  if (!user) return null;

  const isEmailAdmin = isBootstrapAdminEmail(user.email);
  const displayName = clampStr(user.displayName || user.email || 'Pengguna K3', 120);
  const email = clampStr(user.email || '', 160);
  let bootstrapTenantId = '';
  try {
    const roleSnap = await getDoc(doc(db, 'user_roles', user.uid));
    if (roleSnap.exists()) {
      bootstrapTenantId = clampStr(roleSnap.data().tenantId, 120);
    }
  } catch {
    bootstrapTenantId = '';
  }

  if (!bootstrapTenantId) {
    try {
      const profileSnap = await getDoc(doc(db, 'users', user.uid));
      if (profileSnap.exists()) {
        bootstrapTenantId = clampStr(profileSnap.data().tenantId, 120);
      }
    } catch {
      bootstrapTenantId = '';
    }
  }

  let tenantCompanyName = '';
  if (bootstrapTenantId) {
    try {
      const tenantSnap = await getDoc(doc(db, 'tenants', bootstrapTenantId));
      if (tenantSnap.exists()) {
        tenantCompanyName = clampStr(tenantSnap.data().companyName, 160);
      }
    } catch {
      tenantCompanyName = '';
    }
  }
  if (tenantCompanyName) {
    updateAppConfig({ defaultCompanyName: tenantCompanyName });
  }

  // Sync profile document
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        tenantId: bootstrapTenantId,
        displayName,
        email,
        linkedWorkerId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: clampStr(user.displayName || snap.data().displayName || 'Pengguna K3', 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn(`Profil pengguna belum dapat disinkronkan: users/${user.uid}`, error);
  }

  if (!bootstrapTenantId) {
    try {
      const profileSnap = await getDoc(doc(db, 'users', user.uid));
      if (profileSnap.exists()) {
        bootstrapTenantId = clampStr(profileSnap.data().tenantId, 120);
      }
    } catch {
      bootstrapTenantId = '';
    }
  }

  if (bootstrapTenantId) {
    try {
      const roleRef = doc(db, 'user_roles', user.uid);
      const roleSnap = await getDoc(roleRef);
      if (!roleSnap.exists()) {
        await setDoc(roleRef, {
          uid: user.uid,
          tenantId: bootstrapTenantId,
          email,
          nama: clampStr(user.displayName || displayName, 120),
          jabatan: 'Pemilik Perusahaan',
          role: 'Administrator',
          unitKode: 'ALL',
          active: true,
          assignedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (!(await getDoc(doc(db, 'admins', user.uid))).exists()) {
        await setDoc(doc(db, 'admins', user.uid), {
          uid: user.uid,
          tenantId: bootstrapTenantId,
        });
      }
    } catch (error) {
      console.warn(`Peran tenant pemilik belum dapat dipulihkan: ${user.uid}`, error);
    }
  }

  if (isEmailAdmin) {
    return {
      uid: user.uid,
      tenantId: bootstrapTenantId,
      companyName: tenantCompanyName,
      email,
      displayName,
      role: 'Administrator',
      unitKode: '',
      isAdmin: true,
      isK3Verifier: true,
      isTeamMember: true,
      isExecutive: false,
      isUnitHead: false,
      isFinanceUnitHead: false,
      isInvestmentApprover: true,
      isInvestmentEvaluator: true,
      hasActiveRole: true,
    };
  }

  // Check unified user_roles collection first
  try {
    const roleSnap = await getDoc(doc(db, 'user_roles', user.uid));
    if (roleSnap.exists()) {
      const r = roleSnap.data() as UserRoleAssignment;
      if (r.active) {
        const role = r.role;
        const isAdmin = ['Administrator', 'Penanggung Jawab K3', 'Ketua Tim K3'].includes(role);
        const isK3Verifier = isAdmin || ['Sekretaris Tim K3', 'Koordinator'].includes(role);
        const isTeamMember = isK3Verifier || role === 'Anggota Tim K3';
        const isExecutive = role === 'Direksi / Manajemen';
        const isUnitHead = role === 'Kepala Unit';
        const isFinanceUnitHead = isUnitHead && r.unitKode === 'BG-04';
        const isInvestmentApprover = ['Administrator', 'Penanggung Jawab K3'].includes(role);
        const isInvestmentEvaluator =
          isInvestmentApprover || ['Ketua Tim K3', 'Sekretaris Tim K3', 'Koordinator'].includes(role);
        return {
          uid: user.uid,
          tenantId: r.tenantId || '',
          companyName: tenantCompanyName,
          email,
          displayName: r.nama || displayName,
          role,
          unitKode: r.unitKode || '',
          isAdmin,
          isK3Verifier,
          isTeamMember,
          isExecutive,
          isUnitHead,
          isFinanceUnitHead,
          isInvestmentApprover,
          isInvestmentEvaluator,
          hasActiveRole: true,
        };
      }
    }
  } catch {
    // Fallback to legacy collections
  }

  let isAdminFlag = false;
  let isMemberFlag = false;
  try {
    isAdminFlag = (await getDoc(doc(db, 'admins', user.uid))).exists();
  } catch {
    isAdminFlag = false;
  }
  try {
    isMemberFlag = isAdminFlag || (await getDoc(doc(db, 'team_members', user.uid))).exists();
  } catch {
    isMemberFlag = isAdminFlag;
  }

  return {
    uid: user.uid,
    tenantId: bootstrapTenantId,
    companyName: tenantCompanyName,
    email,
    displayName,
    role: isAdminFlag ? 'Administrator' : 'Anggota Tim K3',
    unitKode: '',
    isAdmin: isAdminFlag,
    isK3Verifier: true,
    isTeamMember: true,
    isExecutive: false,
    isUnitHead: false,
    isFinanceUnitHead: false,
    isInvestmentApprover: isAdminFlag,
    isInvestmentEvaluator: isAdminFlag,
    hasActiveRole: isMemberFlag,
  };
}

export async function logAuditEvent(
  access: UserAccessProfile | null,
  action: string,
  moduleName: string,
  targetId: string,
  summary: string
) {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid || !access) return;
  const id = makeDocId('log');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      tenantId: access.tenantId,
      actorUid: uid,
      actorName: clampStr(access.displayName || access.email || 'Pengguna K3', 120),
      actorRole: clampStr(access.role, 60),
      action: minLenStr(action, 2, 80, 'AKSI'),
      module: minLenStr(moduleName, 2, 60, 'SISTEM'),
      targetId: cleanDocId(targetId, 'target'),
      summary: minLenStr(summary, 2, 500, 'Aktivitas tercatat.'),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit logging never blocks main user operation
  }
}

export async function fetchAllCloudData(access: UserAccessProfile | null) {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid || !access) {
    return {
      inspections: [] as InspectionReport[],
      aparInspections: [] as AparInspectionRecord[],
      workHours: [] as WorkHourPeriod[],
      incidents: [] as IncidentReport[],
      activities: [] as ActivityReport[],
      ppeRecords: [] as PpeInfrastructureRecord[],
      hiradcAssessments: [] as HiradcAssessment[],
      correctiveActions: [] as CorrectiveAction[],
      smk3Documents: [] as Smk3Document[],
      emergencyRecords: [] as EmergencyRecord[],
      internalAudits: [] as InternalAuditRecord[],
      masterRecords: [] as CustomMasterRecord[],
      auditLogs: [] as AuditLogEntry[],
      investmentPlans: [] as InvestmentPlan[],
      investmentRealizations: [] as InvestmentRealization[],
    };
  }

  const tenantFilter = access.tenantId ? [where('tenantId', '==', access.tenantId)] : [];
  const canReadAll = access.isTeamMember || access.isExecutive;
  const canReadAllInvestment = canReadAll || access.isFinanceUnitHead;
  const unitScopedQuery = (colName: string) => {
    if (canReadAll) return query(collection(db, colName), ...tenantFilter, limit(300));
    if (access.isUnitHead && access.unitKode) {
      return query(collection(db, colName), ...tenantFilter, where('kodeBagian', '==', access.unitKode), limit(300));
    }
    return query(collection(db, colName), ...tenantFilter, where('createdBy', '==', uid), limit(300));
  };

  const investmentScopedQuery = (colName: string) => {
    if (canReadAllInvestment) return query(collection(db, colName), ...tenantFilter, limit(300));
    if (access.isUnitHead && access.unitKode) {
      return query(collection(db, colName), ...tenantFilter, where('kodeBagian', '==', access.unitKode), limit(300));
    }
    return query(collection(db, colName), ...tenantFilter, where('createdBy', '==', uid), limit(300));
  };

  const globalRefQuery = (colName: string) => {
    if (canReadAll || access.hasActiveRole) return query(collection(db, colName), ...tenantFilter, limit(300));
    return query(collection(db, colName), ...tenantFilter, where('createdBy', '==', uid), limit(300));
  };

  const auditLogQuery = () => {
    if (access.isAdmin || access.isExecutive) return query(collection(db, 'audit_logs'), ...tenantFilter, limit(150));
    return query(collection(db, 'audit_logs'), ...tenantFilter, where('actorUid', '==', uid), limit(150));
  };

  const fetchCol = async <T,>(q: ReturnType<typeof query>, colName: string): Promise<T[]> => {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as object),
        id: d.id,
        source: 'cloud',
      })) as T[];
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  const [
    inspections,
    aparInspections,
    workHours,
    incidents,
    activities,
    ppeRecords,
    hiradcAssessments,
    correctiveActions,
    smk3Documents,
    emergencyRecords,
    internalAudits,
    masterRecords,
    auditLogs,
    investmentPlans,
    investmentRealizations,
  ] = await Promise.all([
    fetchCol<InspectionReport>(unitScopedQuery('inspections'), 'inspections'),
    fetchCol<AparInspectionRecord>(unitScopedQuery('apar_inspections'), 'apar_inspections'),
    fetchCol<WorkHourPeriod>(globalRefQuery('work_hours'), 'work_hours'),
    fetchCol<IncidentReport>(unitScopedQuery('incidents'), 'incidents'),
    fetchCol<ActivityReport>(unitScopedQuery('activities'), 'activities'),
    fetchCol<PpeInfrastructureRecord>(unitScopedQuery('ppe_infrastructures'), 'ppe_infrastructures'),
    fetchCol<HiradcAssessment>(unitScopedQuery('hiradc_assessments'), 'hiradc_assessments'),
    fetchCol<CorrectiveAction>(unitScopedQuery('corrective_actions'), 'corrective_actions'),
    fetchCol<Smk3Document>(globalRefQuery('smk3_documents'), 'smk3_documents'),
    fetchCol<EmergencyRecord>(unitScopedQuery('emergency_assets'), 'emergency_assets'),
    fetchCol<InternalAuditRecord>(unitScopedQuery('internal_audits'), 'internal_audits'),
    fetchCol<CustomMasterRecord>(globalRefQuery('master_records'), 'master_records'),
    fetchCol<AuditLogEntry>(auditLogQuery(), 'audit_logs'),
    fetchCol<InvestmentPlan>(investmentScopedQuery('k3_investment_plans'), 'k3_investment_plans'),
    fetchCol<InvestmentRealization>(investmentScopedQuery('k3_investment_realizations'), 'k3_investment_realizations'),
  ]);

  return {
    inspections,
    aparInspections,
    workHours,
    incidents,
    activities,
    ppeRecords,
    hiradcAssessments,
    correctiveActions,
    smk3Documents,
    emergencyRecords,
    internalAudits,
    masterRecords,
    auditLogs,
    investmentPlans,
    investmentRealizations,
  };
}

function sanitizeChecklistItems(items: InspectionReport['hasilChecklist'] | undefined) {
  return (items || []).slice(0, 40).map((item) => {
    const clean: Record<string, unknown> = {
      noItem: Number(item.noItem) || 1,
      itemPemeriksaan: clampStr(item.itemPemeriksaan, 250),
      standarKriteria: clampStr(item.standarKriteria, 300),
      kondisi: item.kondisi || 'Sesuai',
      keterangan: clampStr(item.keterangan, 400),
    };
    if (item.fotoDataUrl && item.fotoDataUrl.length <= 75000) {
      clean.fotoDataUrl = item.fotoDataUrl;
    }
    return clean;
  });
}

function sanitizeExtraPhotos(urls: string[] | undefined): string[] {
  return (urls || []).filter((u) => typeof u === 'string' && u.length > 0 && u.length <= 120000).slice(0, 4);
}

function sanitizeAparPartDocs(docs: AparInspectionRecord['dokumentasiBagian'] | undefined) {
  if (!docs) return undefined;
  const out: Record<string, string> = {};
  if (docs.manometer && docs.manometer.length <= 75000) out.manometer = docs.manometer;
  if (docs.fisikTabung && docs.fisikTabung.length <= 75000) out.fisikTabung = docs.fisikTabung;
  if (docs.pinPengaman && docs.pinPengaman.length <= 75000) out.pinPengaman = docs.pinPengaman;
  if (docs.selangNozzle && docs.selangNozzle.length <= 75000) out.selangNozzle = docs.selangNozzle;
  return Object.keys(out).length > 0 ? out : undefined;
}

function buildInspectionDocPayload(
  data: Omit<InspectionReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    nomorLaporan: minLenStr(data.nomorLaporan, 2, 64, 'INSP'),
    tanggal: clampStr(data.tanggal, 10),
    periodeBulan: Math.min(12, Math.max(1, Math.round(data.periodeBulan || 1))),
    kodeForm: minLenStr(data.kodeForm, 2, 40, 'FORM-DEM-K3'),
    jenisInspeksi: minLenStr(data.jenisInspeksi, 2, 120, 'Inspeksi K3'),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Umum'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    zona: clampStr(data.zona, 80),
    idInspektor: minLenStr(data.idInspektor, 1, 40, 'PK-001'),
    namaInspektor: minLenStr(data.namaInspektor, 2, 120, 'Tim K3'),
    tingkatRisiko: minLenStr(data.tingkatRisiko, 2, 40, 'Low (Rendah)'),
    statusTL: data.statusTL,
    totalItem: Math.max(0, Math.min(100, Math.round(data.totalItem || 0))),
    itemSesuai: Math.max(0, Math.min(100, Math.round(data.itemSesuai || 0))),
    itemTidakSesuai: Math.max(0, Math.min(100, Math.round(data.itemTidakSesuai || 0))),
    skorKepatuhan: Number(Math.min(100, Math.max(0, data.skorKepatuhan || 0)).toFixed(1)),
    catatan: clampStr(data.catatan, 1000),
    tindakLanjut: clampStr(data.tindakLanjut, 1000),
    hasilChecklist: sanitizeChecklistItems(data.hasilChecklist),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.asetKode) payload.asetKode = clampStr(data.asetKode, 64);
  if (data.rekomendasi) payload.rekomendasi = clampStr(data.rekomendasi, 1000);
  if (data.fotoDataUrl && data.fotoDataUrl.length <= 220000) payload.fotoDataUrl = data.fotoDataUrl;
  const extra = sanitizeExtraPhotos(data.dokumentasiTambahan);
  if (extra.length > 0) payload.dokumentasiTambahan = extra;
  return payload;
}

export async function createCloudInspection(
  data: Omit<InspectionReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<InspectionReport> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('insp');
  const payload = buildInspectionDocPayload(data, uid);

  try {
    await setDoc(doc(db, 'inspections', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Inspeksi K3', id, `Input ${data.jenisInspeksi} (${data.nomorLaporan})`);
    return { ...(payload as Omit<InspectionReport, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inspections/${id}`);
  }
}

export async function updateCloudInspectionStatus(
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
  },
  access?: UserAccessProfile | null
) {
  try {
    const patch: Record<string, unknown> = {
      statusTL: updates.statusTL,
      tindakLanjut: clampStr(updates.tindakLanjut, 1000),
      catatan: clampStr(updates.catatan, 1000),
      tingkatRisiko: clampStr(updates.tingkatRisiko, 40),
      updatedAt: serverTimestamp(),
    };
    if (updates.rekomendasi !== undefined) {
      patch.rekomendasi = clampStr(updates.rekomendasi, 1000);
    }
    if (updates.fotoDataUrl !== undefined && updates.fotoDataUrl.length <= 220000) {
      patch.fotoDataUrl = updates.fotoDataUrl;
    }
    if (updates.dokumentasiTambahan !== undefined) {
      patch.dokumentasiTambahan = sanitizeExtraPhotos(updates.dokumentasiTambahan);
    }
    if (updates.hasilChecklist !== undefined) {
      patch.hasilChecklist = sanitizeChecklistItems(updates.hasilChecklist);
    }
    await updateDoc(doc(db, 'inspections', id), patch);
    await logAuditEvent(access || null, 'UPDATE', 'Inspeksi K3', id, `Perbarui inspeksi / dokumentasi (${updates.statusTL})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inspections/${id}`);
  }
}

function buildAparDocPayload(
  data: Omit<AparInspectionRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    idInspeksiApar: minLenStr(data.idInspeksiApar, 3, 64, 'APR-001'),
    idInspeksi: minLenStr(data.idInspeksi, 3, 64, 'INSP-001'),
    noLaporan: minLenStr(data.noLaporan, 3, 64, 'DEM-APAR'),
    tanggalInspeksi: clampStr(data.tanggalInspeksi, 10),
    periodeBulan: Math.min(12, Math.max(1, Math.round(data.periodeBulan || 1))),
    kelompok: clampStr(data.kelompok, 100),
    subUnit: clampStr(data.subUnit, 120),
    unitKerja: clampStr(data.unitKerja, 160),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    jenisApar: clampStr(data.jenisApar, 60),
    ukuran: clampStr(data.ukuran, 40),
    volume: Math.max(0, Math.min(1000, Math.round(data.volume || 1))),
    satuan: clampStr(data.satuan || 'tabung', 30),
    kodeApar: minLenStr(data.kodeApar, 3, 64, 'APAR-01'),
    tglPengisian: clampStr(data.tglPengisian, 20),
    labelApar: clampStr(data.labelApar || 'Ada', 30),
    manoMeter: clampStr(data.manoMeter, 30),
    fisikTabung: clampStr(data.fisikTabung, 20),
    pinPengaman: clampStr(data.pinPengaman, 20),
    selangNozzle: clampStr(data.selangNozzle, 20),
    status: data.status === 'TEMUAN' ? 'TEMUAN' : 'OK',
    keterangan: clampStr(data.keterangan, 500),
    inspektor: clampStr(data.inspektor || 'Tim K3', 120),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.fotoDataUrl && data.fotoDataUrl.length <= 220000) {
    payload.fotoDataUrl = data.fotoDataUrl;
  }
  const bagDocs = sanitizeAparPartDocs(data.dokumentasiBagian);
  if (bagDocs) {
    payload.dokumentasiBagian = bagDocs;
  }
  return payload;
}

export async function createCloudAparInspectionsBatch(
  items: Omit<AparInspectionRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>[],
  access?: UserAccessProfile | null
): Promise<AparInspectionRecord[]> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const created: AparInspectionRecord[] = [];
  const CHUNK = 12;

  for (let i = 0; i < items.length; i += CHUNK) {
    const slice = items.slice(i, i + CHUNK);
    const batch = writeBatch(db);
    for (const item of slice) {
      const id = cleanDocId(item.idInspeksiApar, 'apr');
      const payload = buildAparDocPayload(item, uid);
      batch.set(doc(db, 'apar_inspections', id), withTenant(payload, access));
      created.push({ ...(payload as Omit<AparInspectionRecord, 'id'>), id, source: 'cloud' });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'apar_inspections');
    }
  }

  await logAuditEvent(access || null, 'CREATE_BATCH', 'Inspeksi APAR', items[0]?.idInspeksi || 'APAR', `Simpan ${items.length} pengecekan unit APAR`);
  return created;
}

export async function updateCloudAparInspection(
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
  },
  access?: UserAccessProfile | null
) {
  try {
    const patch: Record<string, unknown> = {
      manoMeter: clampStr(updates.manoMeter, 30),
      fisikTabung: clampStr(updates.fisikTabung, 20),
      pinPengaman: clampStr(updates.pinPengaman, 20),
      selangNozzle: clampStr(updates.selangNozzle, 20),
      status: updates.status === 'TEMUAN' ? 'TEMUAN' : 'OK',
      keterangan: clampStr(updates.keterangan, 500),
      updatedAt: serverTimestamp(),
    };
    if (updates.fotoDataUrl !== undefined && updates.fotoDataUrl.length <= 220000) {
      patch.fotoDataUrl = updates.fotoDataUrl;
    }
    if (updates.dokumentasiBagian !== undefined) {
      patch.dokumentasiBagian = sanitizeAparPartDocs(updates.dokumentasiBagian) || {};
    }
    await updateDoc(doc(db, 'apar_inspections', id), patch);
    await logAuditEvent(access || null, 'UPDATE', 'Inspeksi APAR', id, `Perbarui hasil & dokumentasi bagian APAR (${updates.status})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `apar_inspections/${id}`);
  }
}

export async function upsertCloudWorkHour(
  data: Omit<WorkHourPeriod, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> & { existingId?: string },
  access?: UserAccessProfile | null
): Promise<WorkHourPeriod> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = data.existingId || cleanDocId(data.idPeriode, 'jk');
  try {
    const ref = doc(db, 'work_hours', id);
    const snap = await getDoc(ref);
    const base = {
      idPeriode: minLenStr(data.idPeriode, 3, 40, 'JK-2026'),
      tahun: Math.min(2100, Math.max(2020, Math.round(data.tahun))),
      bulanKe: Math.min(12, Math.max(1, Math.round(data.bulanKe))),
      namaBulan: minLenStr(data.namaBulan, 2, 30, 'JANUARI'),
      tglMulai: clampStr(data.tglMulai, 16),
      tglSelesai: clampStr(data.tglSelesai, 16),
      hariKerja: Math.max(0, Math.min(366, Math.round(data.hariKerja))),
      jamPerHari: Math.max(0, Math.min(24, Math.round(data.jamPerHari))),
      deltaPekerja: Math.max(-5000, Math.min(10000, Math.round(data.deltaPekerja))),
    };
    if (snap.exists()) {
      await updateDoc(ref, { ...base, updatedAt: serverTimestamp() });
      await logAuditEvent(access || null, 'UPDATE', 'Jam Kerja', id, `Perbarui jam kerja ${base.idPeriode}`);
    } else {
      await setDoc(ref, withTenant({
        ...base,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, access));
      await logAuditEvent(access || null, 'CREATE', 'Jam Kerja', id, `Tambah periode jam kerja ${base.idPeriode}`);
    }
    return { ...base, id, createdBy: snap.exists() ? String(snap.data().createdBy || uid) : uid, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `work_hours/${id}`);
  }
}

function buildIncidentPayload(
  data: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    nomorLaporan: minLenStr(data.nomorLaporan, 3, 64, 'KJD-DEM'),
    tanggal: clampStr(data.tanggal, 10),
    periodeBulan: Math.min(12, Math.max(1, Math.round(data.periodeBulan || 1))),
    jenisKejadian: minLenStr(data.jenisKejadian, 2, 80, 'Insiden'),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Umum'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    penyebabLangsung: minLenStr(data.penyebabLangsung, 1, 100, '-'),
    tingkatRisiko: minLenStr(data.tingkatRisiko, 2, 40, 'Medium (Sedang)'),
    sumberData: minLenStr(data.sumberData, 2, 40, 'Mandiri'),
    deskripsi: minLenStr(data.deskripsi, 3, 2500, 'Laporan kejadian K3'),
    tindakanPerbaikan: clampStr(data.tindakanPerbaikan, 2500),
    penanggungJawab: minLenStr(data.penanggungJawab, 1, 120, 'Tim K3'),
    targetSelesai: clampStr(data.targetSelesai, 20),
    statusTL: data.statusTL,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.kategoriKecelakaan) payload.kategoriKecelakaan = clampStr(data.kategoriKecelakaan, 60);
  if (data.hariKerjaHilang !== undefined) payload.hariKerjaHilang = Math.max(0, Math.min(10000, Math.round(data.hariKerjaHilang)));
  if (data.idRefInspeksi) payload.idRefInspeksi = clampStr(data.idRefInspeksi, 64);
  if (data.pelapor) payload.pelapor = clampStr(data.pelapor, 120);
  if (data.fotoDataUrl && data.fotoDataUrl.length <= 220000) payload.fotoDataUrl = data.fotoDataUrl;
  return payload;
}

export async function createCloudIncident(
  data: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<IncidentReport> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('inc');
  const payload = buildIncidentPayload(data, uid);

  try {
    await setDoc(doc(db, 'incidents', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Pelaporan K3', id, `Lapor ${data.jenisKejadian} (${data.nomorLaporan})`);
    return { ...(payload as Omit<IncidentReport, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `incidents/${id}`);
  }
}

export async function updateCloudIncidentStatus(
  id: string,
  updates: {
    statusTL: StatusTL;
    tindakanPerbaikan: string;
    penanggungJawab: string;
    targetSelesai: string;
    tingkatRisiko: string;
    fotoDataUrl?: string;
  },
  access?: UserAccessProfile | null
) {
  try {
    await updateDoc(doc(db, 'incidents', id), {
      statusTL: updates.statusTL,
      tindakanPerbaikan: clampStr(updates.tindakanPerbaikan, 2500),
      penanggungJawab: clampStr(updates.penanggungJawab, 120),
      targetSelesai: clampStr(updates.targetSelesai, 20),
      tingkatRisiko: clampStr(updates.tingkatRisiko, 40),
      fotoDataUrl: updates.fotoDataUrl || '',
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(access || null, 'UPDATE', 'Pelaporan K3', id, `Perbarui status kejadian ke ${updates.statusTL}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `incidents/${id}`);
  }
}

function buildActivityPayload(
  data: Omit<ActivityReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    nomorLaporan: minLenStr(data.nomorLaporan, 3, 64, 'KEG-DEM'),
    tanggal: clampStr(data.tanggal, 10),
    periodeBulan: Math.min(12, Math.max(1, Math.round(data.periodeBulan || 1))),
    jenisKegiatan: minLenStr(data.jenisKegiatan, 2, 120, 'Safety Induction'),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Umum'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    idPelaksana: minLenStr(data.idPelaksana, 1, 40, 'PK-001'),
    namaPelaksana: minLenStr(data.namaPelaksana, 2, 120, 'Tim K3'),
    jumlahPeserta: Math.max(0, Math.min(5000, Math.round(data.jumlahPeserta || 0))),
    uraian: minLenStr(data.uraian, 3, 1500, 'Kegiatan K3'),
    statusTL: data.statusTL,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.kategoriPeserta) payload.kategoriPeserta = clampStr(data.kategoriPeserta, 60);
  if (data.materi) payload.materi = clampStr(data.materi, 500);
  if (data.daftarHadir) payload.daftarHadir = clampStr(data.daftarHadir, 1500);
  if (data.evaluasi) payload.evaluasi = clampStr(data.evaluasi, 500);
  if (data.skorEvaluasi !== undefined) payload.skorEvaluasi = Math.min(100, Math.max(0, Number(data.skorEvaluasi)));
  if (data.fotoDataUrl && data.fotoDataUrl.length <= 220000) payload.fotoDataUrl = data.fotoDataUrl;
  return payload;
}

export async function createCloudActivity(
  data: Omit<ActivityReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<ActivityReport> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('act');
  const payload = buildActivityPayload(data, uid);

  try {
    await setDoc(doc(db, 'activities', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Induksi & Pelatihan', id, `Catat ${data.jenisKegiatan} (${data.nomorLaporan})`);
    return { ...(payload as Omit<ActivityReport, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activities/${id}`);
  }
}

export async function updateCloudActivity(
  id: string,
  updates: {
    statusTL: StatusTL;
    uraian: string;
    jumlahPeserta: number;
    daftarHadir?: string;
    evaluasi?: string;
    skorEvaluasi?: number;
    fotoDataUrl?: string;
  },
  access?: UserAccessProfile | null
) {
  try {
    const patch: Record<string, unknown> = {
      statusTL: updates.statusTL,
      uraian: minLenStr(updates.uraian, 3, 1500, 'Kegiatan K3'),
      jumlahPeserta: Math.max(0, Math.min(5000, Math.round(updates.jumlahPeserta || 0))),
      updatedAt: serverTimestamp(),
    };
    if (updates.daftarHadir !== undefined) patch.daftarHadir = clampStr(updates.daftarHadir, 1500);
    if (updates.evaluasi !== undefined) patch.evaluasi = clampStr(updates.evaluasi, 500);
    if (updates.skorEvaluasi !== undefined) patch.skorEvaluasi = Math.min(100, Math.max(0, Number(updates.skorEvaluasi)));
    patch.fotoDataUrl = updates.fotoDataUrl || '';
    await updateDoc(doc(db, 'activities', id), patch);
    await logAuditEvent(access || null, 'UPDATE', 'Induksi & Pelatihan', id, `Perbarui status/evaluasi kegiatan ke ${updates.statusTL}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `activities/${id}`);
  }
}

function buildPpePayload(
  data: Omit<PpeInfrastructureRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  return {
    nomorLaporan: minLenStr(data.nomorLaporan, 3, 64, 'APD-DEM'),
    tanggal: clampStr(data.tanggal, 10),
    periodeBulan: Math.min(12, Math.max(1, Math.round(data.periodeBulan || 1))),
    itemApd: minLenStr(data.itemApd, 2, 100, 'APD'),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Umum'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    jumlahBaik: Math.max(0, Math.round(data.jumlahBaik || 0)),
    jumlahRusak: Math.max(0, Math.round(data.jumlahRusak || 0)),
    jumlahKurang: Math.max(0, Math.round(data.jumlahKurang || 0)),
    namaPenerima: clampStr(data.namaPenerima, 120),
    nip: clampStr(data.nip, 50),
    merek: clampStr(data.merek, 120),
    ukuran: clampStr(data.ukuran, 50),
    spesifikasi: clampStr(data.spesifikasi, 500),
    pemeriksa: minLenStr(data.pemeriksa, 2, 120, 'Tim K3'),
    kebutuhanTindakan: clampStr(data.kebutuhanTindakan, 1000),
    statusTL: data.statusTL,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function createCloudPpeRecord(
  data: Omit<PpeInfrastructureRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<PpeInfrastructureRecord> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('apd');
  const payload = buildPpePayload(data, uid);

  try {
    await setDoc(doc(db, 'ppe_infrastructures', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'APD & Infrastruktur', id, `Catat ${data.itemApd} (${data.nomorLaporan})`);
    return { ...payload, id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `ppe_infrastructures/${id}`);
  }
}

export async function updateCloudPpeRecord(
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
  },
  access?: UserAccessProfile | null
) {
  try {
    await updateDoc(doc(db, 'ppe_infrastructures', id), {
      statusTL: updates.statusTL,
      jumlahBaik: Math.max(0, Math.round(updates.jumlahBaik)),
      jumlahRusak: Math.max(0, Math.round(updates.jumlahRusak)),
      jumlahKurang: Math.max(0, Math.round(updates.jumlahKurang)),
      kebutuhanTindakan: clampStr(updates.kebutuhanTindakan, 1000),
      namaPenerima: clampStr(updates.namaPenerima, 120),
      nip: clampStr(updates.nip, 50),
      merek: clampStr(updates.merek, 120),
      ukuran: clampStr(updates.ukuran, 50),
      spesifikasi: clampStr(updates.spesifikasi, 500),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(access || null, 'UPDATE', 'APD & Infrastruktur', id, `Perbarui jumlah/status APD (${updates.statusTL})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ppe_infrastructures/${id}`);
  }
}

function buildHiradcPayload(
  data: Omit<HiradcAssessment, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    nomorDokumen: minLenStr(data.nomorDokumen, 3, 64, 'IBPR-DEM'),
    tanggal: clampStr(data.tanggal, 10),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-07'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Produksi'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-02'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'IPA Fasilitas Utama'),
    aktivitasPekerjaan: minLenStr(data.aktivitasPekerjaan, 3, 300, 'Aktivitas Operasional'),
    sumberBahaya: minLenStr(data.sumberBahaya, 3, 300, 'Sumber Bahaya'),
    kategoriBahaya: minLenStr(data.kategoriBahaya, 2, 80, 'Operasional'),
    risikoDampak: minLenStr(data.risikoDampak, 3, 500, 'Risiko K3'),
    likelihood: Math.min(5, Math.max(1, Math.round(data.likelihood))),
    severity: Math.min(5, Math.max(1, Math.round(data.severity))),
    skorRisiko: Math.min(25, Math.max(1, Math.round(data.skorRisiko))),
    tingkatRisiko: minLenStr(data.tingkatRisiko, 2, 40, 'Medium (Sedang)'),
    hierarkiPengendalian: minLenStr(data.hierarkiPengendalian, 2, 80, 'Pengendalian Administratif'),
    rencanaPengendalian: minLenStr(data.rencanaPengendalian, 3, 1000, 'Pengendalian K3'),
    residualLikelihood: Math.min(5, Math.max(1, Math.round(data.residualLikelihood))),
    residualSeverity: Math.min(5, Math.max(1, Math.round(data.residualSeverity))),
    residualSkor: Math.min(25, Math.max(1, Math.round(data.residualSkor))),
    residualTingkat: minLenStr(data.residualTingkat, 2, 40, 'Low (Rendah)'),
    picPengendalian: minLenStr(data.picPengendalian, 2, 120, 'Tim K3'),
    status: data.status,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.targetEvaluasi) payload.targetEvaluasi = clampStr(data.targetEvaluasi, 20);
  if (data.catatanEvaluasi) payload.catatanEvaluasi = clampStr(data.catatanEvaluasi, 600);
  payload.dokumenDigital = sanitizeDigitalDocs(data.dokumenDigital);
  return payload;
}

export async function createCloudHiradc(
  data: Omit<HiradcAssessment, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<HiradcAssessment> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('hir');
  const payload = buildHiradcPayload(data, uid);

  try {
    await setDoc(doc(db, 'hiradc_assessments', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'IBPR', id, `Tambah penilaian risiko ${data.nomorDokumen}`);
    return { ...(payload as Omit<HiradcAssessment, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `hiradc_assessments/${id}`);
  }
}

export async function updateCloudHiradc(
  id: string,
  updates: Partial<HiradcAssessment>,
  access?: UserAccessProfile | null
) {
  try {
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.nomorDokumen !== undefined) patch.nomorDokumen = minLenStr(updates.nomorDokumen, 3, 64, 'IBPR-DEM');
    if (updates.tanggal !== undefined) patch.tanggal = clampStr(updates.tanggal, 10);
    if (updates.kodeBagian !== undefined) patch.kodeBagian = clampStr(updates.kodeBagian, 40);
    if (updates.namaBagian !== undefined) patch.namaBagian = clampStr(updates.namaBagian, 120);
    if (updates.kodeArea !== undefined) patch.kodeArea = clampStr(updates.kodeArea, 40);
    if (updates.namaArea !== undefined) patch.namaArea = clampStr(updates.namaArea, 160);
    if (updates.aktivitasPekerjaan !== undefined) patch.aktivitasPekerjaan = minLenStr(updates.aktivitasPekerjaan, 3, 300, 'Aktivitas Operasional');
    if (updates.sumberBahaya !== undefined) patch.sumberBahaya = minLenStr(updates.sumberBahaya, 3, 300, 'Sumber Bahaya');
    if (updates.kategoriBahaya !== undefined) patch.kategoriBahaya = clampStr(updates.kategoriBahaya, 80);
    if (updates.risikoDampak !== undefined) patch.risikoDampak = minLenStr(updates.risikoDampak, 3, 500, 'Risiko K3');
    if (updates.likelihood !== undefined) patch.likelihood = Math.min(5, Math.max(1, Math.round(updates.likelihood)));
    if (updates.severity !== undefined) patch.severity = Math.min(5, Math.max(1, Math.round(updates.severity)));
    if (updates.skorRisiko !== undefined) patch.skorRisiko = Math.min(25, Math.max(1, Math.round(updates.skorRisiko)));
    if (updates.tingkatRisiko !== undefined) patch.tingkatRisiko = clampStr(updates.tingkatRisiko, 40);
    if (updates.hierarkiPengendalian !== undefined) patch.hierarkiPengendalian = clampStr(updates.hierarkiPengendalian, 80);
    if (updates.rencanaPengendalian !== undefined) patch.rencanaPengendalian = minLenStr(updates.rencanaPengendalian, 3, 1000, 'Pengendalian');
    if (updates.residualLikelihood !== undefined) patch.residualLikelihood = Math.min(5, Math.max(1, Math.round(updates.residualLikelihood)));
    if (updates.residualSeverity !== undefined) patch.residualSeverity = Math.min(5, Math.max(1, Math.round(updates.residualSeverity)));
    if (updates.residualSkor !== undefined) patch.residualSkor = Math.min(25, Math.max(1, Math.round(updates.residualSkor)));
    if (updates.residualTingkat !== undefined) patch.residualTingkat = clampStr(updates.residualTingkat, 40);
    if (updates.picPengendalian !== undefined) patch.picPengendalian = minLenStr(updates.picPengendalian, 2, 120, 'Tim K3');
    if (updates.status !== undefined) patch.status = updates.status;
    if (updates.targetEvaluasi !== undefined) patch.targetEvaluasi = clampStr(updates.targetEvaluasi, 20);
    if (updates.catatanEvaluasi !== undefined) patch.catatanEvaluasi = clampStr(updates.catatanEvaluasi, 600);
    if (updates.dokumenDigital !== undefined) patch.dokumenDigital = sanitizeDigitalDocs(updates.dokumenDigital);
    await updateDoc(doc(db, 'hiradc_assessments', id), patch);
    await logAuditEvent(access || null, 'UPDATE', 'IBPR', id, `Evaluasi IBPR status ${updates.status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `hiradc_assessments/${id}`);
  }
}

function buildCapaPayload(
  data: Omit<CorrectiveAction, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    nomorCapa: minLenStr(data.nomorCapa, 3, 64, 'CAPA-DEM'),
    sumberModul: data.sumberModul,
    tanggalIdentifikasi: clampStr(data.tanggalIdentifikasi, 10),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Umum'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    deskripsiTemuan: minLenStr(data.deskripsiTemuan, 3, 1000, 'Temuan K3'),
    tingkatRisiko: minLenStr(data.tingkatRisiko, 2, 40, 'Medium (Sedang)'),
    tahap: data.tahap,
    picNama: minLenStr(data.picNama, 2, 120, 'Tim K3'),
    targetSelesai: clampStr(data.targetSelesai, 10),
    riwayat: (data.riwayat || []).slice(-30),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.referensiNomor) payload.referensiNomor = clampStr(data.referensiNomor, 64);
  if (data.rencanaPerbaikan) payload.rencanaPerbaikan = clampStr(data.rencanaPerbaikan, 1000);
  if (data.catatanVerifikasi) payload.catatanVerifikasi = clampStr(data.catatanVerifikasi, 1000);
  if (data.verifikator) payload.verifikator = clampStr(data.verifikator, 120);
  if (data.fotoSebelumDataUrl && data.fotoSebelumDataUrl.length <= 220000) {
    payload.fotoSebelumDataUrl = data.fotoSebelumDataUrl;
  }
  if (data.fotoSesudahDataUrl && data.fotoSesudahDataUrl.length <= 220000) {
    payload.fotoSesudahDataUrl = data.fotoSesudahDataUrl;
  }
  return payload;
}

export async function createCloudCapa(
  data: Omit<CorrectiveAction, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<CorrectiveAction> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('capa');
  const payload = buildCapaPayload(data, uid);

  try {
    await setDoc(doc(db, 'corrective_actions', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Corrective Action', id, `Buka CAPA ${data.nomorCapa}`);
    return { ...(payload as Omit<CorrectiveAction, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `corrective_actions/${id}`);
  }
}

export async function updateCloudCapa(
  id: string,
  updates: {
    tahap: CorrectiveAction['tahap'];
    picNama: string;
    targetSelesai: string;
    rencanaPerbaikan?: string;
    catatanVerifikasi?: string;
    verifikator?: string;
    fotoSebelumDataUrl?: string;
    fotoSesudahDataUrl?: string;
    riwayat: CorrectiveAction['riwayat'];
  },
  access?: UserAccessProfile | null
) {
  try {
    const patch: Record<string, unknown> = {
      tahap: updates.tahap,
      picNama: minLenStr(updates.picNama, 2, 120, 'Tim K3'),
      targetSelesai: clampStr(updates.targetSelesai, 10),
      riwayat: updates.riwayat.slice(-30),
      updatedAt: serverTimestamp(),
    };
    if (updates.rencanaPerbaikan !== undefined) patch.rencanaPerbaikan = clampStr(updates.rencanaPerbaikan, 1000);
    if (updates.fotoSebelumDataUrl) patch.fotoSebelumDataUrl = updates.fotoSebelumDataUrl;
    if (updates.fotoSesudahDataUrl) patch.fotoSesudahDataUrl = updates.fotoSesudahDataUrl;
    if (access?.isK3Verifier) {
      if (updates.catatanVerifikasi !== undefined) patch.catatanVerifikasi = clampStr(updates.catatanVerifikasi, 1000);
      if (updates.verifikator !== undefined) patch.verifikator = clampStr(updates.verifikator, 120);
    }
    await updateDoc(doc(db, 'corrective_actions', id), patch);
    await logAuditEvent(access || null, 'UPDATE_STAGE', 'Corrective Action', id, `Tahap CAPA diperbarui menjadi ${updates.tahap}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `corrective_actions/${id}`);
  }
}

function sanitizeDigitalDocs(docs: DigitalDocumentAttachment[] | undefined): DigitalDocumentAttachment[] {
  return (docs || [])
    .filter((item) => item && typeof item.dataUrl === 'string' && item.dataUrl.length > 0 && item.dataUrl.length <= 220000)
    .slice(0, 4);
}

function buildSmk3DocPayload(
  data: Omit<Smk3Document, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    kodeDokumen: minLenStr(data.kodeDokumen, 2, 64, 'DOC-K3'),
    judul: minLenStr(data.judul, 3, 200, 'Dokumen SMK3'),
    kategori: data.kategori,
    revisi: minLenStr(data.revisi, 1, 20, 'Rev.00'),
    tanggalTerbit: clampStr(data.tanggalTerbit, 10),
    masaBerlaku: clampStr(data.masaBerlaku, 10),
    periodePenyimpanan: minLenStr(data.periodePenyimpanan, 1, 60, '5 Tahun'),
    distribusiUnit: minLenStr(data.distribusiUnit, 1, 300, 'Seluruh Unit'),
    statusDokumen: data.statusDokumen,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.ringkasan) payload.ringkasan = clampStr(data.ringkasan, 1000);
  if (data.penanggungJawab) payload.penanggungJawab = clampStr(data.penanggungJawab, 120);
  payload.dokumenDigital = sanitizeDigitalDocs(data.dokumenDigital);
  return payload;
}

export async function createCloudSmk3Doc(
  data: Omit<Smk3Document, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<Smk3Document> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('doc');
  const payload = buildSmk3DocPayload(data, uid);

  try {
    await setDoc(doc(db, 'smk3_documents', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Dokumen SMK3', id, `Terbitkan ${data.kodeDokumen} (${data.revisi})`);
    return { ...(payload as Omit<Smk3Document, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `smk3_documents/${id}`);
  }
}

export async function updateCloudSmk3Doc(
  id: string,
  updates: Omit<Smk3Document, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
) {
  try {
    await updateDoc(doc(db, 'smk3_documents', id), {
      kodeDokumen: minLenStr(updates.kodeDokumen, 2, 64, 'DOC-K3'),
      judul: minLenStr(updates.judul, 3, 200, 'Dokumen SMK3'),
      kategori: updates.kategori,
      revisi: minLenStr(updates.revisi, 1, 20, 'Rev.00'),
      tanggalTerbit: clampStr(updates.tanggalTerbit, 10),
      masaBerlaku: clampStr(updates.masaBerlaku, 10),
      periodePenyimpanan: minLenStr(updates.periodePenyimpanan, 1, 60, '5 Tahun'),
      distribusiUnit: minLenStr(updates.distribusiUnit, 1, 300, 'Seluruh Unit'),
      statusDokumen: updates.statusDokumen,
      ringkasan: clampStr(updates.ringkasan, 1000),
      penanggungJawab: clampStr(updates.penanggungJawab, 120),
      dokumenDigital: sanitizeDigitalDocs(updates.dokumenDigital),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(access || null, 'UPDATE', 'Dokumen SMK3', id, `Revisi/status ${updates.kodeDokumen}: ${updates.statusDokumen}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `smk3_documents/${id}`);
  }
}

function buildEmergencyPayload(
  data: Omit<EmergencyRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const payload: Record<string, unknown> = {
    tipe: data.tipe,
    kodeAset: minLenStr(data.kodeAset, 2, 64, 'EMRG-01'),
    nama: minLenStr(data.nama, 2, 160, 'Aset Darurat'),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    tanggal: clampStr(data.tanggal, 10),
    kondisi: data.kondisi,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.kelompok) payload.kelompok = clampStr(data.kelompok, 100);
  if (data.subUnit) payload.subUnit = clampStr(data.subUnit, 120);
  if (data.jenisApar) payload.jenisApar = clampStr(data.jenisApar, 60);
  if (data.ukuran) payload.ukuran = clampStr(data.ukuran, 40);
  if (data.volume !== undefined) payload.volume = Math.max(0, Math.min(1000, Math.round(data.volume)));
  if (data.satuan) payload.satuan = clampStr(data.satuan, 30);
  if (data.detailLokasi) payload.detailLokasi = clampStr(data.detailLokasi, 200);
  if (data.tanggalKadaluarsa) payload.tanggalKadaluarsa = clampStr(data.tanggalKadaluarsa, 20);
  if (data.kontakNomor) payload.kontakNomor = clampStr(data.kontakNomor, 60);
  if (data.evaluasi) payload.evaluasi = clampStr(data.evaluasi, 1000);
  if (data.tindakLanjut) payload.tindakLanjut = clampStr(data.tindakLanjut, 1000);
  return payload;
}

export async function createCloudEmergency(
  data: Omit<EmergencyRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<EmergencyRecord> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('emrg');
  const payload = buildEmergencyPayload(data, uid);

  try {
    await setDoc(doc(db, 'emergency_assets', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Kesiapsiagaan Darurat', id, `Tambah ${data.tipe}: ${data.kodeAset}`);
    return { ...(payload as Omit<EmergencyRecord, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `emergency_assets/${id}`);
  }
}

export async function createCloudEmergencyBatch(
  items: Omit<EmergencyRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>[],
  access?: UserAccessProfile | null
): Promise<EmergencyRecord[]> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  if (items.length === 0) return [];

  const created: EmergencyRecord[] = [];
  const CHUNK_SIZE = 400;
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const chunkRecords = chunk.map((item) => {
      const id = makeDocId('emrg');
      batch.set(doc(db, 'emergency_assets', id), withTenant(buildEmergencyPayload(item, uid), access));
      return { ...item, id, createdBy: uid, source: 'cloud' as const };
    });
    try {
      await batch.commit();
      created.push(...chunkRecords);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'emergency_assets_apar_inspection_import');
    }
  }

  await logAuditEvent(
    access || null,
    'CREATE',
    'Kesiapsiagaan Darurat',
    'APAR_INSPECTIONS',
    `Tambahkan ${created.length} aset APAR dari hasil inspeksi`
  );
  return created;
}

export async function updateCloudEmergency(
  id: string,
  updates: {
    kondisi: EmergencyRecord['kondisi'];
    tanggal: string;
    tanggalKadaluarsa?: string;
    evaluasi?: string;
    tindakLanjut?: string;
  },
  access?: UserAccessProfile | null
) {
  try {
    const patch: Record<string, unknown> = {
      kondisi: updates.kondisi,
      tanggal: clampStr(updates.tanggal, 10),
      updatedAt: serverTimestamp(),
    };
    if (updates.tanggalKadaluarsa !== undefined) patch.tanggalKadaluarsa = clampStr(updates.tanggalKadaluarsa, 20);
    if (updates.evaluasi !== undefined) patch.evaluasi = clampStr(updates.evaluasi, 1000);
    if (updates.tindakLanjut !== undefined) patch.tindakLanjut = clampStr(updates.tindakLanjut, 1000);
    await updateDoc(doc(db, 'emergency_assets', id), patch);
    await logAuditEvent(access || null, 'UPDATE', 'Kesiapsiagaan Darurat', id, `Perbarui kondisi fasilitas darurat ke ${updates.kondisi}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `emergency_assets/${id}`);
  }
}

function sanitizeAuditChecklistItems(items: InternalAuditRecord['checklistAudit']) {
  return (items || []).slice(0, 80).map((it) => ({
    klausul: clampStr(it.klausul, 40) || '-',
    kriteria: clampStr(it.kriteria, 500) || '-',
    elemen: clampStr(it.elemen, 140),
    jenisPersyaratan: it.jenisPersyaratan || 'Standar',
    dasarHukum: clampStr(it.dasarHukum, 240),
    referensiSilang: clampStr(it.referensiSilang, 200),
    metodePemeriksaan: clampStr(it.metodePemeriksaan, 100) || 'Tinjauan Dokumen',
    hasil: it.hasil || 'Sesuai',
    buktiObjektif: clampStr(it.buktiObjektif, 500),
    catatan: clampStr(it.catatan, 400),
    temuan: clampStr(it.temuan, 500),
    pic: clampStr(it.pic, 120),
    tindakLanjut: clampStr(it.tindakLanjut, 500),
    targetSelesai: clampStr(it.targetSelesai, 20),
    capaNomor: clampStr(it.capaNomor, 64),
  }));
}

function buildInternalAuditPayload(
  data: Omit<InternalAuditRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const sanitizedChecklist = sanitizeAuditChecklistItems(data.checklistAudit);
  const payload: Record<string, unknown> = {
    nomorAudit: minLenStr(data.nomorAudit, 3, 64, 'AUD-DEM'),
    standar: data.standar,
    tanggal: clampStr(data.tanggal, 10),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-07'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Produksi'),
    auditor: minLenStr(data.auditor, 2, 120, 'Tim K3'),
    auditee: minLenStr(data.auditee, 2, 120, 'Kepala Unit'),
    skorKepatuhan: Number(Math.min(100, Math.max(0, data.skorKepatuhan)).toFixed(1)),
    jumlahSesuai: Math.max(0, Math.min(100, Math.round(data.jumlahSesuai))),
    jumlahMinor: Math.max(0, Math.min(100, Math.round(data.jumlahMinor))),
    jumlahMajor: Math.max(0, Math.min(100, Math.round(data.jumlahMajor))),
    jumlahOfi: Math.max(0, Math.min(100, Math.round(data.jumlahOfi ?? sanitizedChecklist.filter((i) => i.hasil === 'OFI').length))),
    statusAudit: data.statusAudit,
    checklistAudit: sanitizedChecklist,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.ringkasanTemuan) payload.ringkasanTemuan = clampStr(data.ringkasanTemuan, 1000);
  if (data.tindakanKorektif) payload.tindakanKorektif = clampStr(data.tindakanKorektif, 1000);
  if (data.evaluasiEfektivitas) payload.evaluasiEfektivitas = clampStr(data.evaluasiEfektivitas, 600);
  if (data.catatanGapAnalysis) payload.catatanGapAnalysis = clampStr(data.catatanGapAnalysis, 1500);
  return payload;
}

export async function createCloudInternalAudit(
  data: Omit<InternalAuditRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<InternalAuditRecord> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('aud');
  const payload = buildInternalAuditPayload(data, uid);

  try {
    await setDoc(doc(db, 'internal_audits', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Audit Internal SMK3', id, `Simpan ${data.standar} (${data.nomorAudit})`);
    return { ...(payload as Omit<InternalAuditRecord, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `internal_audits/${id}`);
  }
}

export async function updateCloudInternalAudit(
  id: string,
  data: Omit<InternalAuditRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
) {
  try {
    const sanitizedChecklist = sanitizeAuditChecklistItems(data.checklistAudit);
    await updateDoc(doc(db, 'internal_audits', id), {
      standar: data.standar,
      tanggal: clampStr(data.tanggal, 10),
      kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-07'),
      namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Produksi'),
      auditor: minLenStr(data.auditor, 2, 120, 'Tim K3'),
      auditee: minLenStr(data.auditee, 2, 120, 'Kepala Unit'),
      skorKepatuhan: Number(Math.min(100, Math.max(0, data.skorKepatuhan)).toFixed(1)),
      jumlahSesuai: Math.max(0, Math.min(100, Math.round(data.jumlahSesuai))),
      jumlahMinor: Math.max(0, Math.min(100, Math.round(data.jumlahMinor))),
      jumlahMajor: Math.max(0, Math.min(100, Math.round(data.jumlahMajor))),
      jumlahOfi: Math.max(0, Math.min(100, Math.round(data.jumlahOfi ?? sanitizedChecklist.filter((i) => i.hasil === 'OFI').length))),
      ringkasanTemuan: clampStr(data.ringkasanTemuan, 1000),
      tindakanKorektif: clampStr(data.tindakanKorektif, 1000),
      evaluasiEfektivitas: clampStr(data.evaluasiEfektivitas, 600),
      catatanGapAnalysis: clampStr(data.catatanGapAnalysis, 1500),
      statusAudit: data.statusAudit,
      checklistAudit: sanitizedChecklist,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(access || null, 'UPDATE', 'Audit Internal SMK3', id, `Perbarui hasil audit (${data.statusAudit})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `internal_audits/${id}`);
  }
}

function sanitizePlanItems(items: InvestmentPlanItem[]): InvestmentPlanItem[] {
  return (items || []).slice(0, 50).map((it) => {
    const jumlah = Math.max(0, Number(it.jumlah) || 0);
    const estimasiHargaSatuan = Math.max(0, Number(it.estimasiHargaSatuan) || 0);
    return {
      namaBarang: minLenStr(it.namaBarang, 1, 200, 'Item Investasi K3'),
      spesifikasiTeknis: clampStr(it.spesifikasiTeknis, 400),
      jumlah,
      satuan: clampStr(it.satuan || 'unit', 40),
      estimasiHargaSatuan,
      totalEstimasiBiaya: Math.max(0, jumlah * estimasiHargaSatuan),
      sumberHarga: clampStr(it.sumberHarga || 'Survei Pasar / Vendor', 120),
      targetWaktuPengadaan: clampStr(it.targetWaktuPengadaan, 40),
      prioritasKebutuhan: it.prioritasKebutuhan || 'Sedang',
      keterangan: clampStr(it.keterangan, 400),
    };
  });
}

function sanitizeRealizationItems(items: InvestmentRealizationItem[]): InvestmentRealizationItem[] {
  return (items || []).slice(0, 50).map((it) => {
    const jumlah = Math.max(0, Number(it.jumlah) || 0);
    const hargaSatuan = Math.max(0, Number(it.hargaSatuan) || 0);
    const subtotal = jumlah * hargaSatuan;
    const pajakPersen = Math.max(0, Number(it.pajakPersen) || 0);
    const pajakNominal = Math.max(0, Number(it.pajakNominal) || Math.round((subtotal * pajakPersen) / 100));
    return {
      namaBarang: minLenStr(it.namaBarang, 1, 200, 'Barang/Jasa K3'),
      spesifikasi: clampStr(it.spesifikasi, 400),
      jumlah,
      satuan: clampStr(it.satuan || 'unit', 40),
      hargaSatuan,
      subtotal,
      pajakPersen,
      pajakNominal,
      totalBiaya: subtotal + pajakNominal,
    };
  });
}

function sanitizeInvestmentDocs(docs: InvestmentDocumentAttachment[] | undefined): InvestmentDocumentAttachment[] {
  return (docs || [])
    .filter((d) => d && typeof d.dataUrl === 'string' && d.dataUrl.length > 0 && d.dataUrl.length <= 140000)
    .slice(0, 6)
    .map((d) => ({
      id: clampStr(d.id || makeDocId('dok'), 64),
      jenis: d.jenis || 'Dokumen Pendukung Lainnya',
      namaFile: clampStr(d.namaFile || 'dokumen', 160),
      mimeType: clampStr(d.mimeType || 'application/octet-stream', 100),
      ukuranBytes: Math.max(0, Number(d.ukuranBytes) || 0),
      dataUrl: d.dataUrl,
      uploadedAt: clampStr(d.uploadedAt || new Date().toISOString().slice(0, 10), 30),
    }));
}

function buildInvestmentPlanPayload(
  data: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const rincianRencana = sanitizePlanItems(data.rincianRencana);
  const totalJumlahUnit = rincianRencana.reduce((acc, r) => acc + r.jumlah, 0);
  const totalEstimasiAnggaran = rincianRencana.reduce((acc, r) => acc + r.totalEstimasiBiaya, 0);
  const hiradcIds = (data.hiradcIds || []).slice(0, 25).map((x) => clampStr(x, 128)).filter(Boolean);
  const nomorIbprRefs = (data.nomorIbprRefs || []).slice(0, 25).map((x) => clampStr(x, 64)).filter(Boolean);
  const ibprSnapshots = (data.ibprSnapshots || []).slice(0, 25).map((s) => ({
    hiradcId: clampStr(s.hiradcId, 128),
    nomorDokumen: clampStr(s.nomorDokumen, 64),
    namaBagian: clampStr(s.namaBagian, 120),
    namaArea: clampStr(s.namaArea, 160),
    aktivitasPekerjaan: clampStr(s.aktivitasPekerjaan, 300),
    sumberBahaya: clampStr(s.sumberBahaya, 300),
    risikoDampak: clampStr(s.risikoDampak, 400),
    likelihood: Math.min(5, Math.max(1, Math.round(s.likelihood || 1))),
    severity: Math.min(5, Math.max(1, Math.round(s.severity || 1))),
    skorRisiko: Math.min(25, Math.max(1, Math.round(s.skorRisiko || 1))),
    tingkatRisiko: clampStr(s.tingkatRisiko, 40),
    pengendalianEksisting: clampStr(s.pengendalianEksisting, 500),
    rekomendasiTambahan: clampStr(s.rekomendasiTambahan, 500),
  }));

  const payload: Record<string, unknown> = {
    nomorUsulan: minLenStr(data.nomorUsulan, 3, 64, 'USL-K3'),
    tahunRencana: Math.min(2100, Math.max(2020, Math.round(data.tahunRencana || 2027))),
    tanggalPengajuan: clampStr(data.tanggalPengajuan, 10),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Umum'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    namaProgram: minLenStr(data.namaProgram, 3, 240, 'Usulan Investasi K3'),
    kategoriInvestasi: minLenStr(data.kategoriInvestasi, 2, 120, 'Pengadaan APD'),
    namaPengusul: minLenStr(data.namaPengusul, 2, 120, 'Tim K3'),
    penanggungJawab: minLenStr(data.penanggungJawab, 2, 120, 'Tim K3'),
    sumberKebutuhan: data.sumberKebutuhan,
    hiradcIds,
    nomorIbprRefs,
    ibprSnapshots,
    tingkatRisikoTerkait: clampStr(data.tingkatRisikoTerkait || 'Medium (Sedang)', 40),
    rincianRencana,
    totalJumlahUnit,
    totalEstimasiAnggaran,
    anggaranDisetujui: Math.max(0, Number(data.anggaranDisetujui) || 0),
    latarBelakang: minLenStr(data.latarBelakang, 3, 2000, 'Kebutuhan pengendalian K3.'),
    prioritasPengajuan: data.prioritasPengajuan || 'Sedang',
    statusPengajuan: data.statusPengajuan || 'Draft',
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (data.referensiSumberLain) payload.referensiSumberLain = clampStr(data.referensiSumberLain, 240);
  if (data.risikoDikendalikan) payload.risikoDikendalikan = clampStr(data.risikoDikendalikan, 1000);
  if (data.manfaatDiharapkan) payload.manfaatDiharapkan = clampStr(data.manfaatDiharapkan, 1000);
  if (data.dampakTidakDilaksanakan) payload.dampakTidakDilaksanakan = clampStr(data.dampakTidakDilaksanakan, 1000);
  if (data.targetPenyelesaian) payload.targetPenyelesaian = clampStr(data.targetPenyelesaian, 30);
  if (data.catatanEvaluasi) payload.catatanEvaluasi = clampStr(data.catatanEvaluasi, 1000);
  if (data.dievaluasiOleh) payload.dievaluasiOleh = clampStr(data.dievaluasiOleh, 120);
  if (data.disetujuiOleh) payload.disetujuiOleh = clampStr(data.disetujuiOleh, 120);
  if (data.tanggalPersetujuan) payload.tanggalPersetujuan = clampStr(data.tanggalPersetujuan, 20);

  return payload;
}

export async function createCloudInvestmentPlan(
  data: Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<InvestmentPlan> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('invplan');
  const payload = buildInvestmentPlanPayload(data, uid);

  try {
    await setDoc(doc(db, 'k3_investment_plans', id), withTenant(payload, access));
    await logAuditEvent(
      access || null,
      'CREATE',
      'Investasi K3 (Rencana)',
      id,
      `Buat usulan ${data.nomorUsulan}: ${data.namaProgram} (${data.statusPengajuan})`
    );
    return { ...(payload as Omit<InvestmentPlan, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `k3_investment_plans/${id}`);
  }
}

export async function updateCloudInvestmentPlan(
  id: string,
  updates: Partial<Omit<InvestmentPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>>,
  access?: UserAccessProfile | null,
  auditSummary?: string
) {
  try {
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.tahunRencana !== undefined) patch.tahunRencana = Math.min(2100, Math.max(2020, Math.round(updates.tahunRencana)));
    if (updates.tanggalPengajuan !== undefined) patch.tanggalPengajuan = clampStr(updates.tanggalPengajuan, 10);
    if (updates.kodeBagian !== undefined) patch.kodeBagian = minLenStr(updates.kodeBagian, 2, 40, 'BG-02');
    if (updates.namaBagian !== undefined) patch.namaBagian = minLenStr(updates.namaBagian, 2, 120, 'Bagian Umum');
    if (updates.kodeArea !== undefined) patch.kodeArea = minLenStr(updates.kodeArea, 2, 40, 'AR-01');
    if (updates.namaArea !== undefined) patch.namaArea = minLenStr(updates.namaArea, 2, 160, 'Kantor Pusat');
    if (updates.namaProgram !== undefined) patch.namaProgram = minLenStr(updates.namaProgram, 3, 240, 'Usulan Investasi K3');
    if (updates.kategoriInvestasi !== undefined) patch.kategoriInvestasi = minLenStr(updates.kategoriInvestasi, 2, 120, 'Pengadaan APD');
    if (updates.namaPengusul !== undefined) patch.namaPengusul = minLenStr(updates.namaPengusul, 2, 120, 'Tim K3');
    if (updates.penanggungJawab !== undefined) patch.penanggungJawab = minLenStr(updates.penanggungJawab, 2, 120, 'Tim K3');
    if (updates.sumberKebutuhan !== undefined) patch.sumberKebutuhan = updates.sumberKebutuhan;
    if (updates.hiradcIds !== undefined) patch.hiradcIds = updates.hiradcIds.slice(0, 25).map((x) => clampStr(x, 128));
    if (updates.nomorIbprRefs !== undefined) patch.nomorIbprRefs = updates.nomorIbprRefs.slice(0, 25).map((x) => clampStr(x, 64));
    if (updates.ibprSnapshots !== undefined) patch.ibprSnapshots = updates.ibprSnapshots.slice(0, 25);
    if (updates.tingkatRisikoTerkait !== undefined) patch.tingkatRisikoTerkait = clampStr(updates.tingkatRisikoTerkait, 40);
    if (updates.referensiSumberLain !== undefined) patch.referensiSumberLain = clampStr(updates.referensiSumberLain, 240);
    if (updates.rincianRencana !== undefined) {
      const cleanItems = sanitizePlanItems(updates.rincianRencana);
      patch.rincianRencana = cleanItems;
      patch.totalJumlahUnit = cleanItems.reduce((a, i) => a + i.jumlah, 0);
      patch.totalEstimasiAnggaran = cleanItems.reduce((a, i) => a + i.totalEstimasiBiaya, 0);
    }
    if (updates.anggaranDisetujui !== undefined) patch.anggaranDisetujui = Math.max(0, Number(updates.anggaranDisetujui) || 0);
    if (updates.latarBelakang !== undefined) patch.latarBelakang = minLenStr(updates.latarBelakang, 3, 2000, 'Kebutuhan K3');
    if (updates.risikoDikendalikan !== undefined) patch.risikoDikendalikan = clampStr(updates.risikoDikendalikan, 1000);
    if (updates.manfaatDiharapkan !== undefined) patch.manfaatDiharapkan = clampStr(updates.manfaatDiharapkan, 1000);
    if (updates.dampakTidakDilaksanakan !== undefined) patch.dampakTidakDilaksanakan = clampStr(updates.dampakTidakDilaksanakan, 1000);
    if (updates.targetPenyelesaian !== undefined) patch.targetPenyelesaian = clampStr(updates.targetPenyelesaian, 30);
    if (updates.prioritasPengajuan !== undefined) patch.prioritasPengajuan = updates.prioritasPengajuan;
    if (updates.statusPengajuan !== undefined) patch.statusPengajuan = updates.statusPengajuan;
    if (updates.catatanEvaluasi !== undefined) patch.catatanEvaluasi = clampStr(updates.catatanEvaluasi, 1000);
    if (updates.dievaluasiOleh !== undefined) patch.dievaluasiOleh = clampStr(updates.dievaluasiOleh, 120);
    if (updates.disetujuiOleh !== undefined) patch.disetujuiOleh = clampStr(updates.disetujuiOleh, 120);
    if (updates.tanggalPersetujuan !== undefined) patch.tanggalPersetujuan = clampStr(updates.tanggalPersetujuan, 20);

    await updateDoc(doc(db, 'k3_investment_plans', id), patch);
    await logAuditEvent(
      access || null,
      'UPDATE',
      'Investasi K3 (Rencana)',
      id,
      auditSummary || `Perbarui rencana investasi ${id}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `k3_investment_plans/${id}`);
  }
}

function buildInvestmentRealizationPayload(
  data: Omit<InvestmentRealization, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  uid: string
) {
  const rincianBarang = sanitizeRealizationItems(data.rincianBarang);
  const subtotalTransaksi = rincianBarang.reduce((a, r) => a + r.subtotal, 0);
  const totalPajak = rincianBarang.reduce((a, r) => a + r.pajakNominal, 0);
  const biayaTambahan = Math.max(0, Number(data.biayaTambahan) || 0);
  const totalTransaksi = subtotalTransaksi + totalPajak + biayaTambahan;

  const payload: Record<string, unknown> = {
    nomorTransaksi: minLenStr(data.nomorTransaksi, 3, 64, 'REAL-K3'),
    tahunAnggaran: Math.min(2100, Math.max(2020, Math.round(data.tahunAnggaran || 2026))),
    tanggalTransaksi: clampStr(data.tanggalTransaksi, 10),
    kodeBagian: minLenStr(data.kodeBagian, 2, 40, 'BG-02'),
    namaBagian: minLenStr(data.namaBagian, 2, 120, 'Bagian Umum'),
    kodeArea: minLenStr(data.kodeArea, 2, 40, 'AR-01'),
    namaArea: minLenStr(data.namaArea, 2, 160, 'Kantor Pusat'),
    namaProgram: minLenStr(data.namaProgram, 3, 240, 'Realisasi Investasi K3'),
    kategoriInvestasi: minLenStr(data.kategoriInvestasi, 2, 120, 'Pengadaan APD'),
    penanggungJawab: minLenStr(data.penanggungJawab, 2, 120, 'Tim K3'),
    rincianBarang,
    subtotalTransaksi,
    totalPajak,
    biayaTambahan,
    totalTransaksi,
    sumberAnggaran: minLenStr(data.sumberAnggaran, 2, 120, 'RKAP K3'),
    nomorPoSpk: clampStr(data.nomorPoSpk, 100),
    namaPenyedia: clampStr(data.namaPenyedia, 160),
    nomorInvoice: clampStr(data.nomorInvoice, 100),
    nilaiKomitmenPengadaan: Math.max(0, Number(data.nilaiKomitmenPengadaan) || 0),
    nilaiBarangDiterima: Math.max(0, Number(data.nilaiBarangDiterima) || 0),
    nilaiPembayaran: Math.max(0, Number(data.nilaiPembayaran) || 0),
    tanggalPembayaran: clampStr(data.tanggalPembayaran, 20),
    statusPembayaran: data.statusPembayaran || 'Belum Dibayar',
    statusPenerimaan: data.statusPenerimaan || 'Belum Diterima',
    dokumenDigital: sanitizeInvestmentDocs(data.dokumenDigital),
    statusTransaksi: data.statusTransaksi || 'Draft',
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (data.rencanaId) payload.rencanaId = clampStr(data.rencanaId, 128);
  if (data.nomorUsulanRef) payload.nomorUsulanRef = clampStr(data.nomorUsulanRef, 64);
  if (data.hiradcIds && data.hiradcIds.length > 0) payload.hiradcIds = data.hiradcIds.slice(0, 25).map((x) => clampStr(x, 128));
  if (data.nomorIbprRefs && data.nomorIbprRefs.length > 0) payload.nomorIbprRefs = data.nomorIbprRefs.slice(0, 25).map((x) => clampStr(x, 64));
  if (data.anggaranDisetujuiRef !== undefined) payload.anggaranDisetujuiRef = Math.max(0, Number(data.anggaranDisetujuiRef) || 0);
  if (data.jumlahDirencanakanRef !== undefined) payload.jumlahDirencanakanRef = Math.max(0, Number(data.jumlahDirencanakanRef) || 0);
  if (data.keteranganRealisasi) payload.keteranganRealisasi = clampStr(data.keteranganRealisasi, 1000);

  return payload;
}

export async function createCloudInvestmentRealization(
  data: Omit<InvestmentRealization, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
): Promise<InvestmentRealization> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('invreal');
  const payload = buildInvestmentRealizationPayload(data, uid);

  try {
    await setDoc(doc(db, 'k3_investment_realizations', id), withTenant(payload, access));
    await logAuditEvent(
      access || null,
      'CREATE',
      'Investasi K3 (Realisasi)',
      id,
      `Catat realisasi ${data.nomorTransaksi}: ${data.namaProgram} (${data.statusTransaksi})`
    );
    return { ...(payload as Omit<InvestmentRealization, 'id'>), id, source: 'cloud' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `k3_investment_realizations/${id}`);
  }
}

export async function updateCloudInvestmentRealization(
  id: string,
  updates: Omit<InvestmentRealization, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'>,
  access?: UserAccessProfile | null
) {
  try {
    const rincianBarang = sanitizeRealizationItems(updates.rincianBarang);
    const subtotalTransaksi = rincianBarang.reduce((a, r) => a + r.subtotal, 0);
    const totalPajak = rincianBarang.reduce((a, r) => a + r.pajakNominal, 0);
    const biayaTambahan = Math.max(0, Number(updates.biayaTambahan) || 0);
    const totalTransaksi = subtotalTransaksi + totalPajak + biayaTambahan;

    const patch: Record<string, unknown> = {
      tahunAnggaran: Math.min(2100, Math.max(2020, Math.round(updates.tahunAnggaran || 2026))),
      tanggalTransaksi: clampStr(updates.tanggalTransaksi, 10),
      kodeBagian: minLenStr(updates.kodeBagian, 2, 40, 'BG-02'),
      namaBagian: minLenStr(updates.namaBagian, 2, 120, 'Bagian Umum'),
      kodeArea: minLenStr(updates.kodeArea, 2, 40, 'AR-01'),
      namaArea: minLenStr(updates.namaArea, 2, 160, 'Kantor Pusat'),
      namaProgram: minLenStr(updates.namaProgram, 3, 240, 'Realisasi Investasi K3'),
      kategoriInvestasi: minLenStr(updates.kategoriInvestasi, 2, 120, 'Pengadaan APD'),
      penanggungJawab: minLenStr(updates.penanggungJawab, 2, 120, 'Tim K3'),
      rincianBarang,
      subtotalTransaksi,
      totalPajak,
      biayaTambahan,
      totalTransaksi,
      sumberAnggaran: minLenStr(updates.sumberAnggaran, 2, 120, 'RKAP K3'),
      nomorPoSpk: clampStr(updates.nomorPoSpk, 100),
      namaPenyedia: clampStr(updates.namaPenyedia, 160),
      nomorInvoice: clampStr(updates.nomorInvoice, 100),
      nilaiKomitmenPengadaan: Math.max(0, Number(updates.nilaiKomitmenPengadaan) || 0),
      nilaiBarangDiterima: Math.max(0, Number(updates.nilaiBarangDiterima) || 0),
      nilaiPembayaran: Math.max(0, Number(updates.nilaiPembayaran) || 0),
      tanggalPembayaran: clampStr(updates.tanggalPembayaran, 20),
      statusPembayaran: updates.statusPembayaran || 'Belum Dibayar',
      statusPenerimaan: updates.statusPenerimaan || 'Belum Diterima',
      dokumenDigital: sanitizeInvestmentDocs(updates.dokumenDigital),
      statusTransaksi: updates.statusTransaksi || 'Draft',
      keteranganRealisasi: clampStr(updates.keteranganRealisasi, 1000),
      updatedAt: serverTimestamp(),
    };
    if (updates.rencanaId !== undefined) patch.rencanaId = clampStr(updates.rencanaId, 128);
    if (updates.nomorUsulanRef !== undefined) patch.nomorUsulanRef = clampStr(updates.nomorUsulanRef, 64);
    if (updates.hiradcIds !== undefined) patch.hiradcIds = updates.hiradcIds.slice(0, 25).map((x) => clampStr(x, 128));
    if (updates.nomorIbprRefs !== undefined) patch.nomorIbprRefs = updates.nomorIbprRefs.slice(0, 25).map((x) => clampStr(x, 64));
    if (updates.anggaranDisetujuiRef !== undefined) patch.anggaranDisetujuiRef = Math.max(0, Number(updates.anggaranDisetujuiRef) || 0);
    if (updates.jumlahDirencanakanRef !== undefined) patch.jumlahDirencanakanRef = Math.max(0, Number(updates.jumlahDirencanakanRef) || 0);

    await updateDoc(doc(db, 'k3_investment_realizations', id), patch);
    await logAuditEvent(
      access || null,
      'UPDATE',
      'Investasi K3 (Realisasi)',
      id,
      `Perbarui realisasi ${updates.nomorTransaksi} (${updates.statusTransaksi})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `k3_investment_realizations/${id}`);
  }
}

export async function createCloudMasterRecord(
  data: Omit<CustomMasterRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  access?: UserAccessProfile | null
): Promise<CustomMasterRecord> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const id = makeDocId('mst');
  const payload = {
    category: data.category,
    code: clampStr(data.code, 80),
    label: clampStr(data.label, 200),
    subLabel: clampStr(data.subLabel, 300),
    extraA: clampStr(data.extraA, 160),
    extraB: clampStr(data.extraB, 160),
    orderIndex: data.orderIndex ?? 1,
    active: data.active,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'master_records', id), withTenant(payload, access));
    await logAuditEvent(access || null, 'CREATE', 'Master Data', id, `Tambah master ${data.category}: ${data.code}`);
    return { ...payload, id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `master_records/${id}`);
  }
}

export async function updateCloudMasterRecord(
  id: string,
  data: Omit<CustomMasterRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  access?: UserAccessProfile | null
): Promise<void> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');

  try {
    await updateDoc(doc(db, 'master_records', id), {
      category: data.category,
      code: clampStr(data.code, 80),
      label: clampStr(data.label, 200),
      subLabel: clampStr(data.subLabel, 300),
      extraA: clampStr(data.extraA, 160),
      extraB: clampStr(data.extraB, 160),
      orderIndex: data.orderIndex ?? 1,
      active: data.active,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(access || null, 'UPDATE', 'Master Data', id, `Perbarui master ${data.category}: ${data.code}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `master_records/${id}`);
  }
}

export async function deleteCloudDocument(collectionName: string, id: string, access?: UserAccessProfile | null) {
  try {
    await deleteDoc(doc(db, collectionName, id));
    await logAuditEvent(access || null, 'DELETE', collectionName, id, `Hapus dokumen ${collectionName}/${id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

export async function fetchUserRoles(access?: UserAccessProfile | null): Promise<UserRoleAssignment[]> {
  try {
    const merged = new Map<string, UserRoleAssignment>();

    if (access?.uid) {
      try {
        const ownRoleSnap = await getDoc(doc(db, 'user_roles', access.uid));
        if (ownRoleSnap.exists()) {
          const ownRole = ownRoleSnap.data() as UserRoleAssignment;
          merged.set(ownRole.uid || access.uid, ownRole);
        } else {
          merged.set(access.uid, {
            uid: access.uid,
            tenantId: access.tenantId,
            email: access.email,
            nama: access.displayName,
            jabatan: access.role === 'Administrator' ? 'Pemilik Perusahaan' : access.role,
            role: access.role,
            unitKode: access.unitKode || 'ALL',
            active: true,
            assignedBy: access.uid,
          });
        }
      } catch {
        merged.set(access.uid, {
          uid: access.uid,
          tenantId: access.tenantId,
          email: access.email,
          nama: access.displayName,
          jabatan: access.role === 'Administrator' ? 'Pemilik Perusahaan' : access.role,
          role: access.role,
          unitKode: access.unitKode || 'ALL',
          active: true,
          assignedBy: access.uid,
        });
      }
    }

    const roleQuery = access?.tenantId
      ? query(collection(db, 'user_roles'), where('tenantId', '==', access.tenantId), limit(100))
      : query(collection(db, 'user_roles'), limit(100));
    const snap = await getDocs(roleQuery);
    snap.docs.forEach((d) => {
      const role = d.data() as UserRoleAssignment;
      merged.set(role.uid || d.id, role);
    });
    return [...merged.values()].filter((role) =>
      !access?.tenantId || role.tenantId === access.tenantId
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'user_roles');
  }
}

export async function upsertUserRole(
  entry: Omit<UserRoleAssignment, 'assignedBy' | 'createdAt' | 'updatedAt'>,
  access?: UserAccessProfile | null
) {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('User not authenticated');
  const cleanId = cleanDocId(entry.uid, 'usr');
  try {
    const ref = doc(db, 'user_roles', cleanId);
    const snap = await getDoc(ref);
    const body = {
      uid: cleanId,
      tenantId: access?.tenantId || '',
      email: clampStr(entry.email, 160),
      nama: minLenStr(entry.nama, 1, 120, 'Pengguna K3'),
      jabatan: minLenStr(entry.jabatan, 1, 120, 'Staf'),
      role: entry.role,
      unitKode: minLenStr(entry.unitKode || 'ALL', 2, 24, 'ALL'),
      active: Boolean(entry.active),
      assignedBy: uid,
    };
    if (snap.exists()) {
      await updateDoc(ref, { ...body, updatedAt: serverTimestamp() });
      await logAuditEvent(access || null, 'UPDATE_ROLE', 'Manajemen Pengguna', cleanId, `Ubah role ${body.nama} -> ${body.role}`);
    } else {
      await setDoc(ref, { ...body, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await logAuditEvent(access || null, 'ASSIGN_ROLE', 'Manajemen Pengguna', cleanId, `Tetapkan role ${body.nama} sebagai ${body.role}`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `user_roles/${cleanId}`);
  }
}

export async function removeUserRole(targetUid: string, access?: UserAccessProfile | null) {
  try {
    await deleteDoc(doc(db, 'user_roles', targetUid));
    await logAuditEvent(access || null, 'DELETE_ROLE', 'Manajemen Pengguna', targetUid, `Hapus hak akses ${targetUid}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `user_roles/${targetUid}`);
  }
}

/**
 * Seeds ALL 433 legacy HTML records + starter IBPR, SMK3 Documents, Emergency, Audit Internal & Investasi K3 data
 * into Cloud Firestore using batched deterministic writes (100% idempotent).
 */
export async function seedAllLegacyDataToCloud(
  access: UserAccessProfile | null,
  customBundle?: ReturnType<typeof buildLegacySeedBundle>
): Promise<{ totalWritten: number }> {
  const uid = auth.currentUser?.uid || 'admin-k3-lokal';
  if (!uid) throw new Error('Silakan masuk dengan akun Google sebelum sinkronisasi ke Firestore.');
  const data = customBundle || buildLegacySeedBundle(uid);

  const ops: { col: string; id: string; payload: Record<string, unknown> }[] = [];

  for (const r of data.inspections) {
    ops.push({ col: 'inspections', id: cleanDocId(r.id, 'insp'), payload: buildInspectionDocPayload(r, uid) });
  }
  for (const r of data.aparInspections) {
    ops.push({ col: 'apar_inspections', id: cleanDocId(r.id, 'apr'), payload: buildAparDocPayload(r, uid) });
  }
  for (const r of data.workHours) {
    ops.push({
      col: 'work_hours',
      id: cleanDocId(r.id, 'jk'),
      payload: {
        idPeriode: minLenStr(r.idPeriode, 3, 40, 'JK'),
        tahun: Math.min(2100, Math.max(2020, Math.round(r.tahun))),
        bulanKe: Math.min(12, Math.max(1, Math.round(r.bulanKe))),
        namaBulan: minLenStr(r.namaBulan, 2, 30, 'JANUARI'),
        tglMulai: clampStr(r.tglMulai, 16),
        tglSelesai: clampStr(r.tglSelesai, 16),
        hariKerja: Math.max(0, Math.min(366, Math.round(r.hariKerja))),
        jamPerHari: Math.max(0, Math.min(24, Math.round(r.jamPerHari))),
        deltaPekerja: Math.max(-5000, Math.min(10000, Math.round(r.deltaPekerja))),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }
  for (const r of data.incidents) {
    ops.push({ col: 'incidents', id: cleanDocId(r.id, 'kej'), payload: buildIncidentPayload(r, uid) });
  }
  for (const r of data.activities) {
    ops.push({ col: 'activities', id: cleanDocId(r.id, 'keg'), payload: buildActivityPayload(r, uid) });
  }
  for (const r of data.ppeRecords) {
    ops.push({ col: 'ppe_infrastructures', id: cleanDocId(r.id, 'apd'), payload: buildPpePayload(r, uid) });
  }
  for (const r of data.correctiveActions) {
    ops.push({ col: 'corrective_actions', id: cleanDocId(r.id, 'capa'), payload: buildCapaPayload(r, uid) });
  }
  for (const r of data.emergencyRecords) {
    ops.push({ col: 'emergency_assets', id: cleanDocId(r.id, 'emrg'), payload: buildEmergencyPayload(r, uid) });
  }
  for (const r of data.hiradcAssessments) {
    ops.push({ col: 'hiradc_assessments', id: cleanDocId(r.id, 'hir'), payload: buildHiradcPayload(r, uid) });
  }
  for (const r of data.smk3Documents) {
    ops.push({ col: 'smk3_documents', id: cleanDocId(r.id, 'doc'), payload: buildSmk3DocPayload(r, uid) });
  }
  for (const r of data.internalAudits) {
    ops.push({ col: 'internal_audits', id: cleanDocId(r.id, 'aud'), payload: buildInternalAuditPayload(r, uid) });
  }
  for (const r of data.investmentPlans) {
    ops.push({ col: 'k3_investment_plans', id: cleanDocId(r.id, 'invplan'), payload: buildInvestmentPlanPayload(r, uid) });
  }
  for (const r of data.investmentRealizations) {
    ops.push({ col: 'k3_investment_realizations', id: cleanDocId(r.id, 'invreal'), payload: buildInvestmentRealizationPayload(r, uid) });
  }

  const CHUNK_SIZE = 280;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const existingSnapshots = await Promise.all(
      chunk.map(async (op) => {
        try {
          return await getDoc(doc(db, op.col, op.id));
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `${op.col}/${op.id}`);
        }
      })
    );
    existingSnapshots.forEach((snapshot, index) => {
      if (!snapshot.exists()) return;
      const existing = snapshot.data();
      if (typeof existing.createdBy !== 'string' || existing.createdAt == null) {
        throw new Error(`Metadata pemilik dokumen ${chunk[index].col}/${chunk[index].id} tidak lengkap; impor dibatalkan.`);
      }
      chunk[index].payload.createdBy = existing.createdBy;
      chunk[index].payload.createdAt = existing.createdAt;
    });

    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(doc(db, op.col, op.id), withTenant(op.payload, access));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${chunk[0]?.col || 'batch'}_seed`);
    }
  }

  await logAuditEvent(
    access,
    'SEED_DATABASE',
    'Sistem & Migrasi',
    'LEGACY_SEED',
    `Sinkronisasi ${ops.length} dokumen database K3 ${APP_CONFIG.defaultCompanyName} ke Cloud Firestore`
  );
  return { totalWritten: ops.length };
}
