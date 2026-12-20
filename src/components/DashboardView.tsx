import { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flame,
  HardHat,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { computeK3PerformanceStats } from '../utils/exportUtils';
import { RiskLabel, StatusLabel } from './StatusText';
import type {
  ActivityReport,
  AparInspectionRecord,
  AppSection,
  CorrectiveAction,
  HiradcAssessment,
  IncidentReport,
  InspectionReport,
  InvestmentRealization,
  MasterDataBundle,
  WorkHourPeriod,
} from '../types/k3';

interface DashboardViewProps {
  inspections: InspectionReport[];
  aparInspections: AparInspectionRecord[];
  incidents: IncidentReport[];
  activities: ActivityReport[];
  investmentRealizations: InvestmentRealization[];
  workHours: WorkHourPeriod[];
  correctiveActions: CorrectiveAction[];
  hiradcAssessments: HiradcAssessment[];
  masterData: MasterDataBundle;
  selectedMonth: number; // 0 = all year, 1..12 = month
  selectedYear: number;
  onNavigate: (sec: AppSection) => void;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function DashboardView({
  inspections,
  aparInspections,
  incidents,
  activities,
  investmentRealizations,
  workHours,
  correctiveActions,
  hiradcAssessments,
  masterData,
  selectedMonth,
  selectedYear,
  onNavigate,
}: DashboardViewProps) {
  const stats = useMemo(
    () =>
      computeK3PerformanceStats({
        month: selectedMonth,
        year: selectedYear,
        workHours,
        incidents,
        inspections,
        activities,
        investmentRealizations,
      }),
    [selectedMonth, selectedYear, workHours, incidents, inspections, activities, investmentRealizations]
  );

  // Safe days since last work accident (Kecelakaan Kerja)
  const safeDaysInfo = useMemo(() => {
    const lastAccDate = incidents
      .filter((r) => r.jenisKejadian === 'Kecelakaan Kerja')
      .map((r) => r.tanggal)
      .sort()
      .pop();
    if (!lastAccDate) return { days: 0, lastDate: 'Belum tercatat' };
    const diff = Math.floor((Date.now() - new Date(lastAccDate).getTime()) / 86400000);
    return { days: Math.max(0, diff), lastDate: lastAccDate };
  }, [incidents]);

  const todayIso = new Date().toISOString().slice(0, 10);

  // CAPA & Findings stats
  const capaSummary = useMemo(() => {
    const total = correctiveActions.length;
    const closed = correctiveActions.filter((c) => c.tahap === 'Penutupan').length;
    const overdue = correctiveActions.filter((c) => c.tahap !== 'Penutupan' && c.targetSelesai < todayIso).length;
    const open = total - closed;
    const rate = total > 0 ? Math.round((closed / total) * 100) : 100;
    return { total, closed, open, overdue, rate };
  }, [correctiveActions, todayIso]);

  const incidentOverdueCount = useMemo(
    () => incidents.filter((r) => r.statusTL === 'Open' || r.statusTL === 'Overdue').length,
    [incidents]
  );

  // Monthly trends 1..12
  const monthlySeries = useMemo(() => {
    return MONTH_SHORT.map((label, idx) => {
      const m = idx + 1;
      const mStat = computeK3PerformanceStats({
        month: m,
        year: selectedYear,
        workHours,
        incidents,
        inspections,
        activities,
        investmentRealizations,
      });
      return { month: m, label, ...mStat };
    });
  }, [selectedYear, workHours, incidents, inspections, activities, investmentRealizations]);

  const maxTrendValue = useMemo(
    () => Math.max(4, ...monthlySeries.map((m) => m.insp + m.keg + m.uc + m.near + m.kk)),
    [monthlySeries]
  );

  // Unit Kerja (Bagian) summary
  const unitStats = useMemo(() => {
    const map = new Map<string, { kode: string; nama: string; insp: number; kej: number; capaOpen: number }>();
    for (const b of masterData.bagian) {
      map.set(b.kodeBagian, { kode: b.kodeBagian, nama: b.namaBagian, insp: 0, kej: 0, capaOpen: 0 });
    }
    for (const i of inspections) {
      if (selectedMonth === 0 || i.periodeBulan === selectedMonth) {
        const entry = map.get(i.kodeBagian) || { kode: i.kodeBagian, nama: i.namaBagian, insp: 0, kej: 0, capaOpen: 0 };
        entry.insp++;
        map.set(i.kodeBagian, entry);
      }
    }
    for (const k of incidents) {
      if (selectedMonth === 0 || k.periodeBulan === selectedMonth) {
        const entry = map.get(k.kodeBagian) || { kode: k.kodeBagian, nama: k.namaBagian, insp: 0, kej: 0, capaOpen: 0 };
        entry.kej++;
        map.set(k.kodeBagian, entry);
      }
    }
    for (const c of correctiveActions) {
      if (c.tahap !== 'Penutupan') {
        const entry = map.get(c.kodeBagian) || { kode: c.kodeBagian, nama: c.namaBagian, insp: 0, kej: 0, capaOpen: 0 };
        entry.capaOpen++;
        map.set(c.kodeBagian, entry);
      }
    }
    return [...map.values()]
      .filter((u) => u.insp > 0 || u.kej > 0 || u.capaOpen > 0)
      .sort((a, b) => b.insp + b.kej - (a.insp + a.kej));
  }, [masterData.bagian, inspections, incidents, correctiveActions, selectedMonth]);

  // Risk distribution across IBPR + Incidents
  const riskDist = useMemo(() => {
    const counts = { low: 0, medium: 0, high: 0, extreme: 0 };
    const countRisk = (r: string) => {
      const l = (r || '').toLowerCase();
      if (l.includes('extreme') || l.includes('kritis')) counts.extreme++;
      else if (l.includes('high') || l.includes('tinggi')) counts.high++;
      else if (l.includes('medium') || l.includes('sedang')) counts.medium++;
      else counts.low++;
    };
    incidents.forEach((i) => countRisk(i.tingkatRisiko));
    hiradcAssessments.forEach((h) => countRisk(h.tingkatRisiko));
    const max = Math.max(1, counts.low, counts.medium, counts.high, counts.extreme);
    return { ...counts, max };
  }, [incidents, hiradcAssessments]);

  const aparTemuan = useMemo(() => aparInspections.filter((a) => a.status === 'TEMUAN').length, [aparInspections]);

  const recentIncidents = useMemo(
    () => [...incidents].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 6),
    [incidents]
  );

  return (
    <div className="space-y-6">
      {/* Safe-Days & Hero Banner (Navy + Safety Green theme) */}
      <section className="rounded-xl bg-[#0B3A53] text-white p-5 sm:p-6 shadow-sm border border-[#0B3A53]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Pusat Pengendalian Operasional K3 • PP No. 50 Tahun 2012 & ISO 45001:2018
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-white">
                {safeDaysInfo.days}
              </span>
              <span className="text-sm sm:text-base font-medium text-slate-200">
                Hari Tanpa Kecelakaan Kerja (kecelakaan terakhir: <span className="font-mono text-emerald-300">{safeDaysInfo.lastDate}</span>)
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Periode Cut-off 20 s.d. 19 • Tahun {selectedYear}{' '}
              {selectedMonth > 0 ? `• Bulan ke-${selectedMonth}` : '• Akumulasi Tahunan'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('inspeksi')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              Input Inspeksi
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kejadian')}
              className="inline-flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" />
              Lapor Kejadian
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rekap')}
              className="inline-flex items-center gap-2 rounded-lg bg-white text-[#0B3A53] hover:bg-slate-100 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
            >
              Laporan Bulanan PDF/Excel
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Primary K3 KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pekerja Aktif</span>
            <Users className="w-4 h-4 text-[#0B3A53]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{stats.workers.toLocaleString('id-ID')}</p>
          <p className="mt-1 text-[11px] text-slate-500">Tenaga kerja kumulatif</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Man Hours</span>
            <Clock className="w-4 h-4 text-[#0B3A53]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{stats.hours.toLocaleString('id-ID')}</p>
          <p className="mt-1 text-[11px] text-slate-500">Jam kerja aman</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Frequency Rate</span>
            <Activity className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{stats.fr.toFixed(2)}</p>
          <p className="mt-1 text-[11px] text-slate-500">KK × 10⁶ / Man Hours</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Severity Rate</span>
            <ShieldAlert className="w-4 h-4 text-amber-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{stats.sr.toFixed(2)}</p>
          <p className="mt-1 text-[11px] text-slate-500">LTA ({stats.lost} hr) × 10⁶</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Inspeksi</span>
            <ClipboardCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{stats.insp}</p>
          <p className="mt-1 text-[11px] text-slate-500">{aparInspections.length} cek unit APAR ({aparTemuan} temuan)</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Penyelesaian CAPA</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">{capaSummary.rate}%</p>
          <p className="mt-1 text-[11px] text-slate-500">
            {capaSummary.closed} selesai • {capaSummary.open} terbuka ({capaSummary.overdue} overdue)
          </p>
        </div>
      </section>

      {/* Secondary Incident Breakdown Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <span className="text-xs text-slate-500">Kecelakaan Kerja</span>
          <p className="text-xl font-bold text-red-700 tabular-nums mt-0.5">{stats.kk}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <span className="text-xs text-slate-500">Insiden</span>
          <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">{stats.ins}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <span className="text-xs text-slate-500">Nearmiss</span>
          <p className="text-xl font-bold text-amber-700 tabular-nums mt-0.5">{stats.near}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <span className="text-xs text-slate-500">Unsafe Condition</span>
          <p className="text-xl font-bold text-orange-700 tabular-nums mt-0.5">{stats.uc}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <span className="text-xs text-slate-500">Unsafe Action</span>
          <p className="text-xl font-bold text-[#0B3A53] tabular-nums mt-0.5">{stats.ua}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <span className="text-xs text-slate-500">Temuan / Kejadian Open</span>
          <p className="text-xl font-bold text-red-700 tabular-nums mt-0.5">{incidentOverdueCount}</p>
        </div>
      </section>

      {/* Charts Row: Monthly Trends + Risk Level Matrix Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Tren Bulanan Aktivitas & Kejadian K3 ({selectedYear})</h2>
              <p className="text-xs text-slate-500">Cut-off periode tanggal 20 bulan sebelumnya s.d. tanggal 19 bulan berjalan</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0B3A53]" /> Inspeksi & Kegiatan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" /> Kejadian K3
              </span>
            </div>
          </div>
          <div className="grid grid-cols-12 gap-1.5 items-end h-44 pt-4 border-b border-slate-200">
            {monthlySeries.map((m) => {
              const opsCount = m.insp + m.keg;
              const incCount = m.kk + m.ins + m.near + m.uc + m.ua;
              const opsH = Math.max(4, Math.round((opsCount / maxTrendValue) * 140));
              const incH = incCount > 0 ? Math.max(4, Math.round((incCount / maxTrendValue) * 140)) : 0;
              return (
                <div key={m.month} className="flex flex-col items-center justify-end h-full group">
                  <div className="flex items-end gap-0.5 w-full justify-center">
                    <div
                      title={`${m.label}: ${opsCount} Inspeksi/Kegiatan`}
                      style={{ height: `${opsH}px` }}
                      className="w-2.5 sm:w-3 bg-[#0B3A53] rounded-t-xs transition-all"
                    />
                    {incH > 0 && (
                      <div
                        title={`${m.label}: ${incCount} Kejadian`}
                        style={{ height: `${incH}px` }}
                        className="w-2.5 sm:w-3 bg-emerald-600 rounded-t-xs transition-all"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-12 gap-1.5 pt-1.5 text-center text-[11px] font-medium text-slate-500 tabular-nums">
            {monthlySeries.map((m) => (
              <span key={m.month}>{m.label}</span>
            ))}
          </div>
        </div>

        {/* Risk Distribution & CAPA Progress */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Profil Tingkat Risiko (IBPR & Kejadian)</h2>
            <p className="text-xs text-slate-500 mb-4">Distribusi keseluruhan bahaya dan kejadian tercatat</p>
            <div className="space-y-3">
              {[
                { label: 'Extreme (Kritis)', val: riskDist.extreme, color: 'bg-red-700' },
                { label: 'High (Tinggi)', val: riskDist.high, color: 'bg-orange-600' },
                { label: 'Medium (Sedang)', val: riskDist.medium, color: 'bg-amber-500' },
                { label: 'Low (Rendah)', val: riskDist.low, color: 'bg-emerald-600' },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{item.val}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full`}
                      style={{ width: `${Math.round((item.val / riskDist.max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('capa')}
              className="rounded-lg border border-slate-200 hover:border-[#0B3A53] p-2.5 text-left transition-colors cursor-pointer"
            >
              <span className="text-slate-500 block">CAPA Terbuka</span>
              <span className="text-base font-bold text-[#0B3A53] tabular-nums">{capaSummary.open} Temuan</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kegiatan')}
              className="rounded-lg border border-slate-200 hover:border-emerald-700 p-2.5 text-left transition-colors cursor-pointer"
            >
              <span className="text-slate-500 block">Kegiatan & Induksi</span>
              <span className="text-base font-bold text-emerald-700 tabular-nums">{stats.keg} Sesi</span>
            </button>
          </div>
        </div>
      </section>

      {/* Unit Kerja Statistics & Recent Incidents */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Statistik Kinerja K3 per Unit Kerja</h2>
              <p className="text-xs text-slate-500">Inspeksi, kejadian, dan temuan terbuka berdasarkan bagian</p>
            </div>
            <HardHat className="w-4 h-4 text-[#0B3A53]" />
          </div>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 sticky top-0">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Bagian / Unit Kerja</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Inspeksi</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Kejadian</th>
                  <th className="text-right px-4 py-2.5 font-semibold">CAPA Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unitStats.map((u) => (
                  <tr key={u.kode} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-800 font-medium">
                      <span className="font-mono text-[11px] text-slate-400 mr-1.5">{u.kode}</span>
                      {u.nama}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{u.insp}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{u.kej}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-amber-700">{u.capaOpen}</td>
                  </tr>
                ))}
                {unitStats.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                      Belum ada catatan aktivitas unit untuk filter periode ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pelaporan Kejadian Terbaru</h2>
              <p className="text-xs text-slate-500">Kecelakaan, near miss, unsafe condition/action & fasilitas</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kejadian')}
              className="text-xs font-medium text-[#0B3A53] hover:underline cursor-pointer"
            >
              Lihat Semua →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentIncidents.map((inc) => (
              <div key={inc.id} className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-slate-500 tabular-nums">{inc.tanggal}</span>
                    <span className="font-semibold text-[#0B3A53]">{inc.jenisKejadian}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-600 truncate">{inc.namaArea}</span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1 line-clamp-1">{inc.deskripsi}</p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <StatusLabel status={inc.statusTL} />
                  <RiskLabel risk={inc.tingkatRisiko} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Summary Strip */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#0B3A53]" />
          <span>Pengadaan APD & Infrastruktur periode terpilih: <strong className="text-slate-900 tabular-nums">{stats.apd}</strong> item</span>
        </div>
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-emerald-700" />
          <span>Total APAR diperiksa: <strong className="text-slate-900 tabular-nums">{aparInspections.length}</strong> riwayat unit</span>
        </div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>Kajian IBPR aktif: <strong className="text-slate-900 tabular-nums">{hiradcAssessments.length}</strong> aktivitas kerja</span>
        </div>
      </section>
    </div>
  );
}
