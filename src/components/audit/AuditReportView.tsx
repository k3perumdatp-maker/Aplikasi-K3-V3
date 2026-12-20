import { useState } from 'react';
import { APP_CONFIG } from '../../config/appConfig';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import type { InternalAuditRecord } from '../../types/k3';
import { exportInternalAuditDetailPdf } from '../../utils/exportUtils';
import {
  AUDIT_CATEGORIES,
  normalizeAuditRecordItems,
  summarizeChecklist,
} from './AuditHelpers';

interface AuditReportViewProps {
  audits: InternalAuditRecord[];
  selectedAuditId?: string;
  onExportConsolidatedExcel: () => void;
}

export function AuditReportView({
  audits,
  selectedAuditId,
  onExportConsolidatedExcel,
}: AuditReportViewProps) {
  const [chosenId, setChosenId] = useState<string>(selectedAuditId || audits[0]?.id || '');
  const activeAudit = audits.find((a) => a.id === chosenId) || audits[0] || null;

  if (!activeAudit) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
        Belum ada catatan audit internal SMK3 yang tersedia untuk ditampilkan dalam laporan.
      </div>
    );
  }

  const items = normalizeAuditRecordItems(activeAudit);
  const summary = summarizeChecklist(items);

  const catBreakdown = AUDIT_CATEGORIES.map((cat) => {
    const subset = items.filter((i) => (i.jenisPersyaratan || 'Standar') === cat);
    const sesuai = subset.filter((i) => i.hasil === 'Sesuai').length;
    const minor = subset.filter((i) => i.hasil === 'Minor').length;
    const major = subset.filter((i) => i.hasil === 'Major').length;
    const ofi = subset.filter((i) => i.hasil === 'OFI').length;
    const persen = subset.length > 0 ? Number(((sesuai / subset.length) * 100).toFixed(1)) : 0;
    return { cat, total: subset.length, sesuai, minor, major, ofi, persen };
  });

  const nonConformities = items.filter((i) => i.hasil !== 'Sesuai');

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 no-print text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="font-semibold text-slate-700" htmlFor="audit-report-selector">
            Pilih Sesi Audit:
          </label>
          <select
            id="audit-report-selector"
            value={activeAudit.id}
            onChange={(e) => setChosenId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white text-slate-800"
          >
            {audits.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nomorAudit} — {a.namaBagian} ({a.standar})
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#0B3A53]" /> Cetak Laporan
          </button>
          <button
            type="button"
            onClick={() => exportInternalAuditDetailPdf(activeAudit, items)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-3.5 py-1.5 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> Unduh PDF Sesi Ini
          </button>
          <button
            type="button"
            onClick={onExportConsolidatedExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Ekspor Workbook 5-Sheet
          </button>
        </div>
      </div>

      {/* Formal Printable Report Sheet */}
      <article className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6 text-xs text-slate-800">
        <header className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {APP_CONFIG.defaultLogoUrl && (
              <img
                src={APP_CONFIG.defaultLogoUrl}
                alt={`Logo ${APP_CONFIG.appName}`}
                className="w-12 h-14 object-contain shrink-0"
              />
            )}
            <div>
              <p className="text-[11px] font-semibold text-slate-500">
                {APP_CONFIG.defaultCompanyName.toUpperCase()} · SISTEM MANAJEMEN K3
              </p>
              <h3 className="text-base sm:text-lg font-bold text-[#0B3A53]">
                Laporan Hasil Evaluasi &amp; Audit Internal SMK3
              </h3>
              <p className="text-slate-600 mt-0.5">
                Acuan: {activeAudit.standar} · Status: <span className="font-semibold text-slate-900">{activeAudit.statusAudit}</span>
              </p>
            </div>
          </div>
          <div className="sm:text-right font-mono tabular-nums space-y-0.5">
            <p className="text-sm font-bold text-[#0B3A53]">{activeAudit.nomorAudit}</p>
            <p className="text-slate-500">Tanggal Audit: {activeAudit.tanggal}</p>
            <p className="text-emerald-700 font-bold text-sm">
              Skor Kepatuhan: {summary.skorKepatuhan}%
            </p>
          </div>
        </header>

        {/* Identity Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-[11px] text-slate-500">Unit Kerja / Bagian</p>
            <p className="font-semibold text-slate-900 mt-0.5">{activeAudit.namaBagian}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Lead Auditor K3</p>
            <p className="font-semibold text-slate-900 mt-0.5">{activeAudit.auditor}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Auditee / Wakil Unit</p>
            <p className="font-semibold text-slate-900 mt-0.5">{activeAudit.auditee}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Komposisi Temuan</p>
            <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
              {summary.jumlahSesuai} Sesuai · {summary.jumlahMinor} Minor · {summary.jumlahMajor} Major · {summary.jumlahOfi} OFI
            </p>
          </div>
        </section>

        {/* Breakdown by Requirement Category */}
        <section className="space-y-2">
          <h4 className="text-xs font-bold text-[#0B3A53]">
            01. Rekapitulasi Pemenuhan Berdasarkan Sumber Persyaratan
          </h4>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Kategori Persyaratan</th>
                  <th className="text-right px-3 py-2 font-semibold">Jumlah Kriteria</th>
                  <th className="text-right px-3 py-2 font-semibold">Sesuai</th>
                  <th className="text-right px-3 py-2 font-semibold">Minor</th>
                  <th className="text-right px-3 py-2 font-semibold">Major</th>
                  <th className="text-right px-3 py-2 font-semibold">OFI</th>
                  <th className="text-right px-3 py-2 font-semibold">Tingkat Pemenuhan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {catBreakdown.map((row) => (
                  <tr key={row.cat}>
                    <td className="px-3 py-2 font-semibold text-slate-900">{row.cat}</td>
                    <td className="px-3 py-2 text-right">{row.total}</td>
                    <td className="px-3 py-2 text-right text-emerald-700 font-medium">{row.sesuai}</td>
                    <td className="px-3 py-2 text-right text-amber-700">{row.minor}</td>
                    <td className="px-3 py-2 text-right text-red-700">{row.major}</td>
                    <td className="px-3 py-2 text-right text-sky-700">{row.ofi}</td>
                    <td className="px-3 py-2 text-right font-bold text-slate-900">
                      {row.total > 0 ? `${row.persen}%` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Full Audit Criteria Table */}
        <section className="space-y-2">
          <h4 className="text-xs font-bold text-[#0B3A53]">
            02. Rincian Kertas Kerja Pemeriksaan Kriteria &amp; Pemetaan
          </h4>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left px-2.5 py-2 font-semibold">No / Klausul</th>
                  <th className="text-left px-2.5 py-2 font-semibold">Kategori</th>
                  <th className="text-left px-2.5 py-2 font-semibold">Persyaratan &amp; Referensi</th>
                  <th className="text-left px-2.5 py-2 font-semibold">Metode</th>
                  <th className="text-left px-2.5 py-2 font-semibold">Bukti Objektif</th>
                  <th className="text-left px-2.5 py-2 font-semibold">Status</th>
                  <th className="text-left px-2.5 py-2 font-semibold">Temuan / Tindak Lanjut &amp; PIC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <tr key={`${item.klausul}-${idx}`} className="align-top">
                    <td className="px-2.5 py-2 font-mono font-bold text-[#0B3A53] whitespace-nowrap">
                      {item.klausul}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap font-medium text-slate-700">
                      {item.jenisPersyaratan}
                    </td>
                    <td className="px-2.5 py-2 min-w-[220px]">
                      <p className="text-slate-900 font-medium">{item.kriteria}</p>
                      <p className="text-slate-500 mt-0.5">
                        Acuan: {item.dasarHukum} · Map: {item.referensiSilang}
                      </p>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap text-slate-700">
                      {item.metodePemeriksaan}
                    </td>
                    <td className="px-2.5 py-2 min-w-[160px] text-slate-700">
                      {item.buktiObjektif || '-'}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap font-bold">
                      <span
                        className={
                          item.hasil === 'Sesuai'
                            ? 'text-emerald-700'
                            : item.hasil === 'Major'
                              ? 'text-red-700'
                              : item.hasil === 'Minor'
                                ? 'text-amber-700'
                                : 'text-sky-700'
                        }
                      >
                        {item.hasil}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 min-w-[190px]">
                      <p className="text-slate-800">{item.temuan || item.catatan || '-'}</p>
                      {(item.tindakLanjut || item.pic) && (
                        <p className="text-slate-500 mt-0.5">
                          TL: {item.tindakLanjut || '-'} · PIC: {item.pic || '-'}
                          {item.targetSelesai ? ` · Target: ${item.targetSelesai}` : ''}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Gap & Executive Conclusion */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-1.5">
            <h5 className="font-bold text-[#0B3A53]">03. Ringkasan Temuan &amp; Gap ({nonConformities.length} item)</h5>
            <p className="text-slate-700">{activeAudit.ringkasanTemuan || 'Tidak terdapat temuan ketidaksesuaian.'}</p>
            {activeAudit.catatanGapAnalysis && (
              <p className="text-slate-600 pt-1">
                <span className="font-semibold">Analisis Gap:</span> {activeAudit.catatanGapAnalysis}
              </p>
            )}
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-1.5">
            <h5 className="font-bold text-[#0B3A53]">04. Rencana Perbaikan &amp; Evaluasi Efektivitas</h5>
            <p className="text-slate-700">
              <span className="font-semibold">Tindakan Korektif:</span> {activeAudit.tindakanKorektif || '-'}
            </p>
            <p className="text-slate-700">
              <span className="font-semibold">Evaluasi Efektivitas:</span> {activeAudit.evaluasiEfektivitas || 'Dalam pemantauan verifikasi'}
            </p>
          </div>
        </section>

        {/* Signature Block */}
        <footer className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 border-t border-slate-200 text-center">
          <div className="space-y-10">
            <p className="text-slate-600">Disusun oleh Lead Auditor K3,</p>
            <div>
              <p className="font-bold text-slate-900 underline">{activeAudit.auditor}</p>
              <p className="text-[11px] text-slate-500">Tim Audit Internal SMK3 {APP_CONFIG.defaultCompanyName}</p>
            </div>
          </div>
          <div className="space-y-10">
            <p className="text-slate-600">Diketahui / Diterima Auditee,</p>
            <div>
              <p className="font-bold text-slate-900 underline">{activeAudit.auditee}</p>
              <p className="text-[11px] text-slate-500">{activeAudit.namaBagian}</p>
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}
