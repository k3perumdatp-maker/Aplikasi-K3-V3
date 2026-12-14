import {
  INTEGRATED_SMK3_AUDIT_TEMPLATE,
  ISO45001_AUDIT_TEMPLATE,
  normalizeAuditChecklistItem,
  PP50_AUDIT_TEMPLATE,
} from '../../data/masterDataSeed';
import type {
  AuditChecklistItem,
  AuditInspectionMethod,
  AuditRequirementCategory,
  InternalAuditRecord,
} from '../../types/k3';

export const AUDIT_STANDARD_OPTIONS: InternalAuditRecord['standar'][] = [
  'PP No. 50 Tahun 2012',
  'ISO 45001:2018',
  'Terpadu (PP 50/2012 & ISO 45001:2018)',
];

export const AUDIT_CATEGORIES: AuditRequirementCategory[] = [
  'Regulasi',
  'Standar',
  'Ketentuan Internal',
];

export const AUDIT_INSPECTION_METHODS: AuditInspectionMethod[] = [
  'Tinjauan Dokumen',
  'Wawancara',
  'Observasi Lapangan',
  'Uji Petik / Sampling',
  'Gabungan (Dokumen, Wawancara & Lapangan)',
];

export function createInitialChecklist(standar: InternalAuditRecord['standar']): AuditChecklistItem[] {
  const tpl =
    standar === 'PP No. 50 Tahun 2012'
      ? PP50_AUDIT_TEMPLATE
      : standar === 'ISO 45001:2018'
        ? ISO45001_AUDIT_TEMPLATE
        : INTEGRATED_SMK3_AUDIT_TEMPLATE;

  return tpl.map((item) => ({
    ...item,
    hasil: 'Sesuai',
    buktiObjektif: '',
    catatan: '',
    temuan: '',
    pic: '',
    tindakLanjut: '',
    targetSelesai: '',
    capaNomor: '',
  }));
}

export function normalizeAuditRecordItems(audit: InternalAuditRecord): AuditChecklistItem[] {
  return (audit.checklistAudit || []).map((item) =>
    normalizeAuditChecklistItem(item, audit.standar, audit.auditee)
  );
}

export function summarizeChecklist(items: AuditChecklistItem[]) {
  const jumlahSesuai = items.filter((i) => i.hasil === 'Sesuai').length;
  const jumlahMinor = items.filter((i) => i.hasil === 'Minor').length;
  const jumlahMajor = items.filter((i) => i.hasil === 'Major').length;
  const jumlahOfi = items.filter((i) => i.hasil === 'OFI').length;
  const total = items.length || 1;
  const skorKepatuhan = Number(((jumlahSesuai / total) * 100).toFixed(1));
  return { jumlahSesuai, jumlahMinor, jumlahMajor, jumlahOfi, skorKepatuhan };
}

export interface CategoryComplianceStat {
  category: AuditRequirementCategory;
  total: number;
  sesuai: number;
  minor: number;
  major: number;
  ofi: number;
  persen: number;
}

export interface ElementComplianceStat {
  elemen: string;
  total: number;
  sesuai: number;
  gap: number;
  persen: number;
}

export interface UnitComplianceStat {
  kodeBagian: string;
  namaBagian: string;
  totalAudit: number;
  totalKriteria: number;
  sesuai: number;
  minor: number;
  major: number;
  ofi: number;
  persen: number;
}

export interface AuditGapEntry {
  auditId: string;
  nomorAudit: string;
  tanggal: string;
  standar: InternalAuditRecord['standar'];
  kodeBagian: string;
  namaBagian: string;
  auditor: string;
  auditee: string;
  itemIndex: number;
  klausul: string;
  kriteria: string;
  elemen: string;
  jenisPersyaratan: AuditRequirementCategory;
  dasarHukum: string;
  referensiSilang: string;
  metodePemeriksaan: string;
  buktiObjektif: string;
  hasil: AuditChecklistItem['hasil'];
  temuan: string;
  pic: string;
  tindakLanjut: string;
  targetSelesai: string;
  capaNomor: string;
}

export function computePortfolioAuditAnalytics(audits: InternalAuditRecord[]) {
  const normalizedByAuditId = new Map<string, AuditChecklistItem[]>();
  const catMap = new Map<AuditRequirementCategory, CategoryComplianceStat>(
    AUDIT_CATEGORIES.map((category) => [
      category,
      { category, total: 0, sesuai: 0, minor: 0, major: 0, ofi: 0, persen: 0 },
    ])
  );
  const elementMap = new Map<string, { total: number; sesuai: number; gap: number }>();
  const unitMap = new Map<string, UnitComplianceStat>();
  const gaps: AuditGapEntry[] = [];

  let totalKriteria = 0;
  let totalSesuai = 0;
  let totalMinor = 0;
  let totalMajor = 0;
  let totalOfi = 0;

  audits.forEach((audit) => {
    const items = normalizeAuditRecordItems(audit);
    normalizedByAuditId.set(audit.id, items);

    const unitStat = unitMap.get(audit.kodeBagian) || {
      kodeBagian: audit.kodeBagian,
      namaBagian: audit.namaBagian,
      totalAudit: 0,
      totalKriteria: 0,
      sesuai: 0,
      minor: 0,
      major: 0,
      ofi: 0,
      persen: 0,
    };
    unitStat.totalAudit += 1;

    items.forEach((item, idx) => {
      totalKriteria += 1;
      unitStat.totalKriteria += 1;

      const cat = (item.jenisPersyaratan || 'Standar') as AuditRequirementCategory;
      const catStat = catMap.get(cat) || {
        category: cat,
        total: 0,
        sesuai: 0,
        minor: 0,
        major: 0,
        ofi: 0,
        persen: 0,
      };
      catStat.total += 1;

      const elKey = item.elemen || audit.standar;
      const elStat = elementMap.get(elKey) || { total: 0, sesuai: 0, gap: 0 };
      elStat.total += 1;

      if (item.hasil === 'Sesuai') {
        totalSesuai += 1;
        catStat.sesuai += 1;
        elStat.sesuai += 1;
        unitStat.sesuai += 1;
      } else {
        elStat.gap += 1;
        if (item.hasil === 'Minor') {
          totalMinor += 1;
          catStat.minor += 1;
          unitStat.minor += 1;
        } else if (item.hasil === 'Major') {
          totalMajor += 1;
          catStat.major += 1;
          unitStat.major += 1;
        } else {
          totalOfi += 1;
          catStat.ofi += 1;
          unitStat.ofi += 1;
        }

        gaps.push({
          auditId: audit.id,
          nomorAudit: audit.nomorAudit,
          tanggal: audit.tanggal,
          standar: audit.standar,
          kodeBagian: audit.kodeBagian,
          namaBagian: audit.namaBagian,
          auditor: audit.auditor,
          auditee: audit.auditee,
          itemIndex: idx,
          klausul: item.klausul,
          kriteria: item.kriteria,
          elemen: item.elemen || '-',
          jenisPersyaratan: cat,
          dasarHukum: item.dasarHukum || '-',
          referensiSilang: item.referensiSilang || '-',
          metodePemeriksaan: item.metodePemeriksaan || 'Tinjauan Dokumen',
          buktiObjektif: item.buktiObjektif || '-',
          hasil: item.hasil,
          temuan: item.temuan || item.catatan || 'Ketidaksesuaian tercatat pada kertas kerja audit.',
          pic: item.pic || audit.auditee,
          tindakLanjut: item.tindakLanjut || audit.tindakanKorektif || '-',
          targetSelesai: item.targetSelesai || '',
          capaNomor: item.capaNomor || '',
        });
      }

      catMap.set(cat, catStat);
      elementMap.set(elKey, elStat);
    });

    unitStat.persen =
      unitStat.totalKriteria > 0
        ? Number(((unitStat.sesuai / unitStat.totalKriteria) * 100).toFixed(1))
        : 0;
    unitMap.set(audit.kodeBagian, unitStat);
  });

  const categoryStats: CategoryComplianceStat[] = AUDIT_CATEGORIES.map((cat) => {
    const row = catMap.get(cat)!;
    return {
      ...row,
      persen: row.total > 0 ? Number(((row.sesuai / row.total) * 100).toFixed(1)) : 0,
    };
  });

  const elementStats: ElementComplianceStat[] = Array.from(elementMap.entries()).map(
    ([elemen, st]) => ({
      elemen,
      total: st.total,
      sesuai: st.sesuai,
      gap: st.gap,
      persen: st.total > 0 ? Number(((st.sesuai / st.total) * 100).toFixed(1)) : 0,
    })
  );

  const unitStats = Array.from(unitMap.values()).sort((a, b) => a.persen - b.persen);
  const overallCompliance =
    totalKriteria > 0 ? Number(((totalSesuai / totalKriteria) * 100).toFixed(1)) : 0;

  return {
    normalizedByAuditId,
    totalAudit: audits.length,
    totalKriteria,
    totalSesuai,
    totalMinor,
    totalMajor,
    totalOfi,
    overallCompliance,
    categoryStats,
    elementStats,
    unitStats,
    gaps: gaps.sort((a, b) => {
      const rank = { Major: 0, Minor: 1, OFI: 2, Sesuai: 3 };
      return rank[a.hasil] - rank[b.hasil] || b.tanggal.localeCompare(a.tanggal);
    }),
  };
}
