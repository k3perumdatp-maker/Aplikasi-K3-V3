import jsPDF from 'jspdf';
import { APP_CONFIG } from '../config/appConfig';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { resolvePeriodeBulan, resolvePeriodeYearMonth } from '../data/masterDataSeed';
import type {
  ActivityReport,
  AparInspectionRecord,
  CorrectiveAction,
  EmergencyRecord,
  HiradcAssessment,
  IncidentReport,
  InspectionReport,
  InternalAuditRecord,
  InvestmentPlan,
  InvestmentRealization,
  PpeInfrastructureRecord,
  WorkHourPeriod,
} from '../types/k3';

function getLogoFormat(url: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (url.includes('data:image/png') || url.toLowerCase().endsWith('.png')) return 'PNG';
  if (url.includes('data:image/jpeg') || url.toLowerCase().endsWith('.jpg') || url.toLowerCase().endsWith('.jpeg')) return 'JPEG';
  return 'WEBP';
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export interface MonthlyReportSection {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

export interface OfficialMonthlyK3Report {
  month: number;
  year: number;
  title: string;
  periodLabel: string;
  manHours: number;
  frequencyRate: string;
  severityRate: string;
  sections: MonthlyReportSection[];
  monthlyAccidents: { bulan: string; ringan: number; serius: number; fatal: number }[];
}

export function computeK3PerformanceStats(params: {
  month: number; // 0 = all year, 1..12 = specific period month
  year: number;
  workHours: WorkHourPeriod[];
  incidents: IncidentReport[];
  inspections: InspectionReport[];
  activities: ActivityReport[];
  investmentRealizations: InvestmentRealization[];
}) {
  const { month, year, workHours, incidents, inspections, activities, investmentRealizations } = params;
  const jamYear = workHours.filter((r) => Number(r.tahun) === year);

  const workersAt = (n: number) =>
    Math.max(
      0,
      jamYear.filter((r) => Number(r.bulanKe) <= n).reduce((a, r) => a + (Number(r.deltaPekerja) || 0), 0)
    );

  let hours = 0;
  for (let n = 1; n <= 12; n++) {
    if (!month || n === month) {
      const rows = jamYear.filter((r) => Number(r.bulanKe) === n);
      const hk = rows.reduce((a, r) => a + (Number(r.hariKerja) || 0), 0);
      const jph = rows[0]?.jamPerHari || 8;
      hours += workersAt(n) * hk * jph;
    }
  }

  const inPeriod = (isoDate: string) => {
    const [py, pm] = resolvePeriodeYearMonth(isoDate);
    return py === year && (!month || pm === month);
  };

  const k = incidents.filter((r) => inPeriod(r.tanggal));
  const countJenis = (j: string) => k.filter((r) => r.jenisKejadian === j).length;
  const kk = countJenis('Kecelakaan Kerja');
  const lost = k.reduce((a, r) => a + (Number(r.hariKerjaHilang) || 0), 0);

  return {
    workers: workersAt(month || 12),
    hours,
    kk,
    lost,
    ins: countJenis('Insiden'),
    near: countJenis('Nearmiss'),
    uc: countJenis('Unsafe Condition'),
    ua: countJenis('Unsafe Action'),
    rusakFasilitas: countJenis('Kerusakan Fasilitas Keselamatan'),
    fr: hours > 0 ? (kk * 1_000_000) / hours : 0,
    sr: hours > 0 ? (lost * 1_000_000) / hours : 0,
    insp: inspections.filter((r) => inPeriod(r.tanggal)).length,
    keg: activities.filter((r) => inPeriod(r.tanggal)).length,
    apd: investmentRealizations
      .filter(
        (r) =>
          r.statusTransaksi !== 'Draft' &&
          ['Pengadaan APD', 'Rambu K3 & Infrastruktur Evakuasi'].includes(r.kategoriInvestasi) &&
          inPeriod(r.tanggalTransaksi)
      )
      .reduce(
        (total, r) =>
          total + r.rincianBarang.reduce((itemsTotal, item) => itemsTotal + (Number(item.jumlah) || 0), 0),
        0
      ),
  };
}

export function buildMonthlyK3ReportData(params: {
  month: number;
  year: number;
  workHours: WorkHourPeriod[];
  incidents: IncidentReport[];
  inspections: InspectionReport[];
  activities: ActivityReport[];
  ppeRecords: PpeInfrastructureRecord[];
  jenisKegiatanRef: string[];
  itemApdRef: string[];
}): OfficialMonthlyK3Report {
  const { month, year, workHours, incidents, inspections, activities, ppeRecords, jenisKegiatanRef, itemApdRef } = params;
  const jam = workHours.filter((r) => Number(r.tahun) === year);

  const upto = <T extends { tanggal: string }>(list: T[], a: number, b: number) =>
    list.filter((r) => {
      const [py, pm] = resolvePeriodeYearMonth(r.tanggal);
      return py === year && pm >= a && pm <= b;
    });

  const hk = (a: number, b: number) =>
    jam.filter((r) => r.bulanKe >= a && r.bulanKe <= b).reduce((t, r) => t + (Number(r.hariKerja) || 0), 0);
  const jj = (a: number, b: number) =>
    jam
      .filter((r) => r.bulanKe >= a && r.bulanKe <= b)
      .reduce((t, r) => t + (Number(r.hariKerja) || 0) * (Number(r.jamPerHari) || 8), 0);
  const wk = (n: number) =>
    Math.max(0, jam.filter((r) => r.bulanKe <= n).reduce((t, r) => t + (Number(r.deltaPekerja) || 0), 0));

  const tri = <T extends { tanggal: string }>(label: string, list: T[], fn: (arr: T[]) => number): [string, number, number, number] => {
    const a = month > 1 ? fn(upto(list, 1, month - 1)) : 0;
    const b = fn(upto(list, month, month));
    return [label, a, b, a + b];
  };

  const isKk = (r: IncidentReport) => r.jenisKejadian === 'Kecelakaan Kerja';
  const catCount = (c: string) => (list: IncidentReport[]) =>
    list.filter((r) => isKk(r) && String(r.kategoriKecelakaan || '').includes(c)).length;

  const head = ['Uraian', 'Bulan lalu', 'Bulan ini', 'S/d bulan ini'];
  const a1 = ['Ringan', 'Serius', 'Fatal'].map((c) => tri(`Kecelakaan ${c}`, incidents, catCount(c)));
  const allKk = tri('Total kecelakaan', incidents, (l) => l.filter(isKk).length);
  const lti = tri('Kecelakaan hilang hari kerja (LTI)', incidents, (l) =>
    l.filter((r) => isKk(r) && (Number(r.hariKerjaHilang) || 0) > 0).length
  );
  const lta = tri('Kehilangan hari kerja (LTA)', incidents, (l) =>
    l.filter(isKk).reduce((t, r) => t + (Number(r.hariKerjaHilang) || 0), 0)
  );

  const totalHoursCumulative = wk(month) * jj(1, month);
  const r2 = (v: number) => (totalHoursCumulative > 0 ? ((v * 1_000_000) / totalHoursCumulative).toFixed(2) : '0.00');

  const causeRows: [string, number, number, number][] = ['Unsafe Action', 'Unsafe Condition'].map((c) =>
    tri(c, incidents, (l) => l.filter((r) => String(r.penyebabLangsung || '').includes(c)).length)
  );
  const sumRow = (label: string, rows: [string, number, number, number][]): [string, number, number, number] => [
    label,
    rows.reduce((t, x) => t + x[1], 0),
    rows.reduce((t, x) => t + x[2], 0),
    rows.reduce((t, x) => t + x[3], 0),
  ];

  const eventRows: [string, number, number, number][] = [
    'Unsafe Action',
    'Unsafe Condition',
    'Nearmiss',
    'Insiden',
    'Kerusakan Fasilitas Keselamatan',
  ].map((c) => tri(c, incidents, (l) => l.filter((r) => r.jenisKejadian === c).length));

  const activityRows = jenisKegiatanRef.map((j) => {
    const x = tri(j, activities, (l) => l.filter((r) => r.jenisKegiatan === j).length);
    if (j === 'Inspeksi Bulanan') {
      const y = tri(j, inspections, (l) => l.length);
      x[1] += y[1];
      x[2] += y[2];
      x[3] += y[3];
    }
    return x;
  });

  const ppeRows = itemApdRef.map((j) =>
    tri(j, ppeRecords, (l) => l.filter((r) => r.itemApd === j).reduce((t, r) => t + (Number(r.jumlahBaik) || 0), 0))
  );

  const monthlyAccidents = MONTH_NAMES.slice(0, month).map((b, i) => {
    const list = upto(incidents, i + 1, i + 1);
    return {
      bulan: b,
      ringan: catCount('Ringan')(list),
      serius: catCount('Serius')(list),
      fatal: catCount('Fatal')(list),
    };
  });

  const fmtDate = (y: number, moZeroIdx: number, day: number) =>
    new Date(y, moZeroIdx, day).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  const startPeriod = month === 1 ? fmtDate(year, 0, 1) : fmtDate(year, month - 2, 20);
  const endPeriod = fmtDate(year, month - 1, 19);

  const sections: MonthlyReportSection[] = [
    {
      title: 'A. Catatan K3 Berdasarkan Jam Kerja',
      headers: head,
      rows: [
        ['Jumlah hari kerja', month > 1 ? hk(1, month - 1) : 0, hk(month, month), hk(1, month)],
        ['Jumlah jam kerja (per pekerja)', month > 1 ? jj(1, month - 1) : 0, jj(month, month), jj(1, month)],
        ['Jumlah pekerja aktif', month > 1 ? wk(month - 1) : 0, wk(month) - (month > 1 ? wk(month - 1) : 0), wk(month)],
      ],
    },
    {
      title: 'A.1 Data Kecelakaan Kerja',
      headers: head,
      rows: [...a1, allKk, lti, lta],
    },
    {
      title: 'A.2 Hasil Unjuk Kerja K3 (Cumulative s.d. Bulan Ini)',
      headers: ['Indikator K3', 'Nilai'],
      rows: [
        ['Man Hours Kumulatif', totalHoursCumulative.toLocaleString('id-ID')],
        ['Frequency Rate (FR)', r2(allKk[3])],
        ['Severity Rate (SR)', r2(lta[3])],
      ],
    },
    {
      title: 'A.3 Penyebab Langsung Kejadian',
      headers: head,
      rows: [...causeRows, sumRow('Total penyebab langsung', causeRows)],
    },
    {
      title: 'B. Data Kejadian K3',
      headers: head,
      rows: [...eventRows, sumRow('Total kejadian', eventRows)],
    },
    {
      title: 'C. Kegiatan K3',
      headers: head,
      rows: activityRows,
    },
    {
      title: 'D. Pengadaan APD & Infrastruktur Keselamatan',
      headers: head,
      rows: ppeRows,
    },
    {
      title: 'E. Rekap Kecelakaan Kerja per Bulan',
      headers: ['Bulan', 'Ringan', 'Serius', 'Fatal'],
      rows: monthlyAccidents.map((m) => [m.bulan, m.ringan, m.serius, m.fatal]),
    },
  ];

  return {
    month,
    year,
    title: `LAPORAN BULANAN K3 ${MONTH_NAMES[month - 1].toUpperCase()} ${year}`,
    periodLabel: `Periode ${startPeriod} s.d. ${endPeriod}`,
    manHours: totalHoursCumulative,
    frequencyRate: r2(allKk[3]),
    severityRate: r2(lta[3]),
    sections,
    monthlyAccidents,
  };
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const content = [headers.join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join('\n');
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSingleModuleExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(16, Math.min(42, h.length + 6)) }));
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
}

export function exportSingleModulePdf(
  filename: string,
  reportTitle: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  landscape = true
) {
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  if (APP_CONFIG.defaultLogoUrl) {
    try {
      doc.addImage(APP_CONFIG.defaultLogoUrl, getLogoFormat(APP_CONFIG.defaultLogoUrl), 14, 10, 14, 18);
    } catch {
      // Ignore logo decode issues
    }
  }
  doc.setFontSize(13);
  doc.setTextColor(11, 58, 83);
  doc.text(`${APP_CONFIG.defaultCompanyName.toUpperCase()} — TIM K3`, 32, 16);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(reportTitle, 32, 22);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`${subtitle} • Dicetak ${new Date().toLocaleDateString('id-ID')}`, 32, 27);

  autoTable(doc, {
    startY: 32,
    head: [headers],
    body: rows.map((r) => r.map((c) => String(c ?? ''))),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [11, 58, 83], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(filename);
}

export function exportOfficialMonthlyExcel(report: OfficialMonthlyK3Report) {
  const wb = XLSX.utils.book_new();
  const aoa: (string | number)[][] = [
    [`${APP_CONFIG.defaultCompanyName.toUpperCase()} — SISTEM MANAJEMEN K3`],
    [report.title],
    [report.periodLabel],
    [],
  ];
  for (const sec of report.sections) {
    aoa.push([sec.title]);
    aoa.push(sec.headers);
    for (const r of sec.rows) aoa.push(r);
    aoa.push([]);
  }
  aoa.push(['Disetujui oleh,', '', '', 'Kota Contoh, ' + new Date().toLocaleDateString('id-ID')]);
  aoa.push(['Ketua Tim K3 — Ahmad Rizki, S.K3']);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 42 }, { wch: 16 }, { wch: 16 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Bulanan K3');
  XLSX.writeFile(wb, `Laporan_Bulanan_K3_${MONTH_NAMES[report.month - 1]}_${report.year}.xlsx`);
}

export function exportOfficialMonthlyPdf(report: OfficialMonthlyK3Report) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  if (APP_CONFIG.defaultLogoUrl) {
    try {
      doc.addImage(APP_CONFIG.defaultLogoUrl, getLogoFormat(APP_CONFIG.defaultLogoUrl), 14, 10, 14, 18);
    } catch {
      // Ignore logo decode issues
    }
  }
  doc.setFontSize(12);
  doc.setTextColor(11, 58, 83);
  doc.text(APP_CONFIG.defaultCompanyName.toUpperCase(), 32, 15);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(report.title, 32, 21);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(report.periodLabel, 32, 26);

  let y = 32;
  for (const sec of report.sections) {
    if (y > 250) {
      doc.addPage();
      y = 16;
    }
    doc.setFontSize(10);
    doc.setTextColor(11, 58, 83);
    doc.text(sec.title, 14, y);
    y += 2;
    autoTable(doc, {
      startY: y,
      head: [sec.headers],
      body: sec.rows.map((r) => r.map((c) => String(c ?? ''))),
      styles: { fontSize: 8, cellPadding: 1.8 },
      headStyles: { fillColor: [11, 58, 83], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14 },
    });
    const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || y + 20;
    y = lastY + 7;
  }

  if (report.monthlyAccidents.length > 0) {
    if (y > 182) {
      doc.addPage();
      y = 18;
    }

    doc.setFontSize(10);
    doc.setTextColor(11, 58, 83);
    doc.text('Grafik Kecelakaan Kerja per Bulan', 14, y);

    const series = [
      { key: 'ringan' as const, label: 'Ringan', color: [15, 118, 110] as const },
      { key: 'serius' as const, label: 'Serius', color: [217, 119, 6] as const },
      { key: 'fatal' as const, label: 'Fatal', color: [220, 38, 38] as const },
    ];
    let legendX = 14;
    doc.setFontSize(7);
    series.forEach((item) => {
      doc.setFillColor(item.color[0], item.color[1], item.color[2]);
      doc.rect(legendX, y + 5, 3, 3, 'F');
      doc.setTextColor(71, 85, 105);
      doc.text(item.label, legendX + 5, y + 7.5);
      legendX += 25;
    });

    const chartLeft = 20;
    const chartWidth = 170;
    const chartTop = y + 13;
    const chartHeight = 38;
    const chartBottom = chartTop + chartHeight;
    const maxTotal = Math.max(
      1,
      ...report.monthlyAccidents.map((month) => month.ringan + month.serius + month.fatal)
    );
    [0, 1, 2, 3].forEach((line) => {
      const lineY = chartBottom - (line * chartHeight) / 3;
      doc.setDrawColor(226, 232, 240);
      doc.line(chartLeft, lineY, chartLeft + chartWidth, lineY);
    });

    const groupWidth = chartWidth / report.monthlyAccidents.length;
    const barWidth = Math.min(8, groupWidth * 0.46);
    report.monthlyAccidents.forEach((month, monthIndex) => {
      const x = chartLeft + monthIndex * groupWidth + (groupWidth - barWidth) / 2;
      let segmentBottom = chartBottom;
      let total = 0;
      series.forEach((item) => {
        const value = month[item.key];
        total += value;
        const segmentHeight = (value / maxTotal) * chartHeight;
        if (segmentHeight > 0) {
          doc.setFillColor(item.color[0], item.color[1], item.color[2]);
          doc.rect(x, segmentBottom - segmentHeight, barWidth, segmentHeight, 'F');
        }
        segmentBottom -= segmentHeight;
      });
      doc.setFontSize(6);
      doc.setTextColor(71, 85, 105);
      doc.text(month.bulan.slice(0, 3), x + barWidth / 2, chartBottom + 5, { align: 'center' });
      if (total > 0) {
        doc.setFontSize(6);
        doc.setTextColor(15, 23, 42);
        doc.text(String(total), x + barWidth / 2, chartBottom - (total / maxTotal) * chartHeight - 1, {
          align: 'center',
        });
      }
    });
    y = chartBottom + 13;
  }

  if (y > 255) {
    doc.addPage();
    y = 20;
  }
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Disetujui oleh,', 14, y + 4);
  doc.text('Ahmad Rizki, S.K3', 14, y + 20);
  doc.text('Ketua Tim K3 / Ahli K3 Umum', 14, y + 25);

  doc.save(`Laporan_Bulanan_K3_${MONTH_NAMES[report.month - 1]}_${report.year}.pdf`);
}

export function exportFullLegacyWorkbookExcel(bundle: {
  inspections: InspectionReport[];
  aparInspections: AparInspectionRecord[];
  incidents: IncidentReport[];
  activities: ActivityReport[];
  workHours: WorkHourPeriod[];
  correctiveActions: CorrectiveAction[];
  ppeRecords: PpeInfrastructureRecord[];
  emergencyRecords: EmergencyRecord[];
  hiradcAssessments: HiradcAssessment[];
  internalAudits: InternalAuditRecord[];
}) {
  const wb = XLSX.utils.book_new();
  const addSheet = (name: string, headers: string[], rows: (string | number)[][]) => {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = headers.map(() => ({ wch: 20 }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  };

  addSheet(
    'DB_INSPEKSI',
    ['ID_Inspeksi', 'No_Laporan', 'Tanggal', 'Jenis_Inspeksi', 'Area', 'Bagian', 'Inspektor', 'Total_Item', 'Total_Temuan', 'Status_TL'],
    bundle.inspections.map((r) => [r.id, r.nomorLaporan, r.tanggal, r.jenisInspeksi, r.namaArea, r.namaBagian, r.namaInspektor, r.totalItem, r.itemTidakSesuai, r.statusTL])
  );
  addSheet(
    'DB_INSPEKSI_APAR',
    ['ID_Inspeksi_APAR', 'No_Laporan', 'Tanggal_Inspeksi', 'Kelompok', 'Unit_Kerja', 'Kode_APAR', 'Mano_Meter', 'Fisik_Tabung', 'Pin_Pengaman', 'Selang_Nozzle', 'Status', 'Keterangan', 'Inspektor'],
    bundle.aparInspections.map((r) => [r.idInspeksiApar, r.noLaporan, r.tanggalInspeksi, r.kelompok, r.unitKerja, r.kodeApar, r.manoMeter, r.fisikTabung, r.pinPengaman, r.selangNozzle, r.status, r.keterangan || '', r.inspektor])
  );
  addSheet(
    'DB_KEJADIAN',
    ['ID_Kejadian', 'No_Laporan', 'Tanggal', 'Jenis_Kejadian', 'Kategori_Kecelakaan', 'Hari_Kerja_Hilang', 'Penyebab_Langsung', 'Area', 'Bagian', 'Pelapor', 'Kronologi', 'Tingkat_Risiko', 'Tindakan_Korektif', 'PIC', 'Target_Selesai', 'Status_TL'],
    bundle.incidents.map((r) => [r.id, r.nomorLaporan, r.tanggal, r.jenisKejadian, r.kategoriKecelakaan || '-', r.hariKerjaHilang || 0, r.penyebabLangsung, r.namaArea, r.namaBagian, r.pelapor || '-', r.deskripsi, r.tingkatRisiko, r.tindakanPerbaikan, r.penanggungJawab, r.targetSelesai, r.statusTL])
  );
  addSheet(
    'DB_KEGIATAN_K3',
    ['ID_Kegiatan', 'No_Laporan', 'Tanggal', 'Jenis_Kegiatan', 'Area', 'Bagian', 'Jumlah_Peserta', 'PIC', 'Keterangan'],
    bundle.activities.map((r) => [r.id, r.nomorLaporan, r.tanggal, r.jenisKegiatan, r.namaArea, r.namaBagian, r.jumlahPeserta, r.namaPelaksana, r.uraian])
  );
  addSheet(
    'DB_JAM_KERJA',
    ['ID_Periode', 'Tahun', 'Bulan_Ke', 'Nama_Bulan', 'Tgl_Mulai', 'Tgl_Selesai', 'Hari_Kerja', 'Jam_Per_Hari', 'Delta_Pekerja'],
    bundle.workHours.map((r) => [r.idPeriode, r.tahun, r.bulanKe, r.namaBulan, r.tglMulai, r.tglSelesai, r.hariKerja, r.jamPerHari, r.deltaPekerja])
  );
  addSheet(
    'DB_TEMUAN_CAPA',
    ['Nomor_CAPA', 'Sumber', 'Tanggal', 'Bagian', 'Area', 'Deskripsi_Temuan', 'Tingkat_Risiko', 'Tahap', 'PIC', 'Target_Selesai'],
    bundle.correctiveActions.map((r) => [r.nomorCapa, r.sumberModul, r.tanggalIdentifikasi, r.namaBagian, r.namaArea, r.deskripsiTemuan, r.tingkatRisiko, r.tahap, r.picNama, r.targetSelesai])
  );
  addSheet(
    'DB_PENGADAAN_APD',
    ['ID_Pengadaan', 'Tanggal', 'Item_APD', 'Jumlah_Baik', 'Area_Distribusi', 'PIC', 'Keterangan'],
    bundle.ppeRecords.map((r) => [r.nomorLaporan, r.tanggal, r.itemApd, r.jumlahBaik, r.namaArea, r.pemeriksa, r.kebutuhanTindakan])
  );
  addSheet(
    'MASTER_DARURAT',
    ['Kode_Aset', 'Tipe', 'Nama', 'Kelompok', 'Jenis_APAR', 'Ukuran', 'Lokasi', 'Kondisi'],
    bundle.emergencyRecords.map((r) => [r.kodeAset, r.tipe, r.nama, r.kelompok || '-', r.jenisApar || '-', r.ukuran || '-', r.namaArea, r.kondisi])
  );
  addSheet(
    'IBPR',
    ['Nomor_Dokumen', 'Tanggal', 'Bagian', 'Area', 'Aktivitas', 'Sumber_Bahaya', 'L', 'S', 'Skor', 'Tingkat', 'Hierarki', 'Pengendalian', 'Residual_Skor', 'PIC', 'Status'],
    bundle.hiradcAssessments.map((r) => [r.nomorDokumen, r.tanggal, r.namaBagian, r.namaArea, r.aktivitasPekerjaan, r.sumberBahaya, r.likelihood, r.severity, r.skorRisiko, r.tingkatRisiko, r.hierarkiPengendalian, r.rencanaPengendalian, r.residualSkor, r.picPengendalian, r.status])
  );
  addSheet(
    'AUDIT_INTERNAL',
    ['Nomor_Audit', 'Standar', 'Tanggal', 'Bagian', 'Auditor', 'Auditee', 'Skor', 'Sesuai', 'Minor', 'Major', 'Status'],
    bundle.internalAudits.map((r) => [r.nomorAudit, r.standar, r.tanggal, r.namaBagian, r.auditor, r.auditee, r.skorKepatuhan, r.jumlahSesuai, r.jumlahMinor, r.jumlahMajor, r.statusAudit])
  );

  XLSX.writeFile(wb, `Database_K3_Template_K3_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function parseK3ExcelWorkbook(file: File): Promise<{
  summary: Record<string, number>;
  rawRows: Record<string, Record<string, unknown>[]>;
}> {
  const buf = await file.arrayBuffer();
  const isCsv = /\.csv$/i.test(file.name);
  const wb = XLSX.read(buf, { type: 'array', cellDates: true, ...(isCsv ? { FS: ';', raw: true } : {}) });
  const targetSheets = [
    'DB_INSPEKSI',
    'DB_INSPEKSI_APAR',
    'DB_KEJADIAN',
    'DB_KEGIATAN_K3',
    'DB_JAM_KERJA',
    'DB_TEMUAN',
    'DB_PENGADAAN_APD',
    'MASTER_APAR',
  ];

  const summary: Record<string, number> = {};
  const rawRows: Record<string, Record<string, unknown>[]> = {};

  if (isCsv) {
    const sheetName = wb.SheetNames[0];
    const worksheet = sheetName ? wb.Sheets[sheetName] : undefined;
    if (!worksheet) throw new Error('Sheet CSV tidak ditemukan.');
    const table = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });
    const headerRow = table.findIndex((row) => row.some((cell) => String(cell || '').trim() === 'ID_Kejadian'));
    if (headerRow < 0) throw new Error('CSV tidak memiliki kolom ID_Kejadian.');

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '', range: headerRow });
    const normalized = rows
      .filter((row) => Object.values(row).some((value) => String(value || '').trim() !== ''))
      .map((row) => {
        const next: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(row)) {
          next[key.trim()] = typeof value === 'string' ? value.trim() : value;
        }
        return next;
      });
    rawRows.DB_KEJADIAN = normalized;
    summary.DB_KEJADIAN = normalized.length;
    return { summary, rawRows };
  }

  for (const name of targetSheets) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
    // Normalize any Date values to YYYY-MM-DD
    const normalized = rows
      .filter((r) => Object.values(r).some((v) => String(v || '').trim() !== ''))
      .map((r) => {
        const next: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(r)) {
          if (v instanceof Date && !isNaN(v.getTime())) {
            next[k.trim()] = v.toISOString().slice(0, 10);
          } else {
            next[k.trim()] = typeof v === 'string' ? v.trim() : v;
          }
        }
        return next;
      });
    rawRows[name] = normalized;
    summary[name] = normalized.length;
  }

  if (Object.keys(rawRows).length === 0) {
    throw new Error('Sheet DB_INSPEKSI / DB_KEJADIAN / MASTER_APAR tidak ditemukan dalam file Excel.');
  }

  return { summary, rawRows };
}

export function getPeriodMonthFromDate(isoDate: string): number {
  return resolvePeriodeBulan(isoDate);
}

// ==================== MANAJEMEN INVESTASI K3 ====================

export function formatRupiah(amount: number | string | undefined | null): string {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? Math.round(num) : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(safe).toLocaleString('id-ID')}`;
}

export function exportInvestmentRealizationPdf(
  real: InvestmentRealization,
  linkedPlan?: InvestmentPlan | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  if (APP_CONFIG.defaultLogoUrl) {
    try {
      doc.addImage(APP_CONFIG.defaultLogoUrl, getLogoFormat(APP_CONFIG.defaultLogoUrl), 14, 10, 14, 18);
    } catch {
      // Ignore logo decode issues
    }
  }
  doc.setFontSize(12);
  doc.setTextColor(11, 58, 83);
  doc.text(APP_CONFIG.defaultCompanyName.toUpperCase(), 32, 15);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`BUKTI REALISASI INVESTASI K3 — ${real.nomorTransaksi}`, 32, 21);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Tahun Anggaran ${real.tahunAnggaran} • Status: ${real.statusTransaksi} • Dicetak ${new Date().toLocaleDateString('id-ID')}`,
    32,
    26
  );

  autoTable(doc, {
    startY: 32,
    head: [['Atribut Transaksi', 'Informasi', 'Pembayaran & Pengadaan', 'Nilai / Keterangan']],
    body: [
      ['No. Transaksi', real.nomorTransaksi, 'Sumber Anggaran', real.sumberAnggaran],
      ['Tgl. Transaksi', real.tanggalTransaksi, 'Nomor PO / SPK', real.nomorPoSpk || '-'],
      ['Program K3', real.namaProgram, 'Nama Penyedia', real.namaPenyedia || '-'],
      ['Kategori Investasi', real.kategoriInvestasi, 'No. Invoice / Kuitansi', real.nomorInvoice || '-'],
      ['Unit Kerja / Area', `${real.namaBagian} (${real.namaArea})`, 'Status Pembayaran', real.statusPembayaran],
      ['Penanggung Jawab', real.penanggungJawab, 'Status Penerimaan', real.statusPenerimaan],
      [
        'Ref. Usulan / IBPR',
        `${real.nomorUsulanRef || 'Non-Usulan'} / ${(real.nomorIbprRefs || []).join(', ') || '-'}`,
        'Tgl. Pembayaran',
        real.tanggalPembayaran || '-',
      ],
    ],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [11, 58, 83], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  const yAfterMeta = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 82;

  autoTable(doc, {
    startY: yAfterMeta + 5,
    head: [['No', 'Nama Barang / Jasa', 'Spesifikasi', 'Qty', 'Harga Satuan', 'Subtotal', 'Pajak', 'Total Biaya']],
    body: real.rincianBarang.map((item, idx) => [
      idx + 1,
      item.namaBarang,
      item.spesifikasi || '-',
      `${item.jumlah} ${item.satuan}`,
      formatRupiah(item.hargaSatuan),
      formatRupiah(item.subtotal),
      `${item.pajakPersen}% (${formatRupiah(item.pajakNominal)})`,
      formatRupiah(item.totalBiaya),
    ]),
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [21, 128, 61], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  const yAfterItems = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 140;

  const summaryRows: (string | number)[][] = [
    ['Subtotal Barang / Jasa', formatRupiah(real.subtotalTransaksi)],
    ['Total Pajak (PPN/PPh)', formatRupiah(real.totalPajak)],
    ['Biaya Tambahan / Pengiriman / Pemasangan', formatRupiah(real.biayaTambahan)],
    ['TOTAL NILAI TRANSAKSI REALISASI', formatRupiah(real.totalTransaksi)],
    ['Nilai Komitmen Pengadaan (PO/SPK)', formatRupiah(real.nilaiKomitmenPengadaan)],
    ['Nilai Barang Diterima (BAST)', formatRupiah(real.nilaiBarangDiterima)],
    ['Nilai Pembayaran Aktual', formatRupiah(real.nilaiPembayaran)],
  ];
  if (linkedPlan) {
    const sisa = Math.max(0, (linkedPlan.anggaranDisetujui || linkedPlan.totalEstimasiAnggaran) - real.totalTransaksi);
    summaryRows.push(['Anggaran Disetujui (Ref. Usulan)', formatRupiah(linkedPlan.anggaranDisetujui || linkedPlan.totalEstimasiAnggaran)]);
    summaryRows.push(['Selisih / Sisa Terhadap Usulan', formatRupiah(sisa)]);
  }

  autoTable(doc, {
    startY: yAfterItems + 5,
    head: [['Ringkasan Keuangan & Komitmen (Tanpa Perhitungan Ganda)', 'Nilai']],
    body: summaryRows,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [11, 58, 83], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  const yEnd = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 210;
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Dokumen Digital Terlampir (${real.dokumenDigital.length}): ${
      real.dokumenDigital.map((d) => `${d.jenis} (${d.namaFile})`).join('; ') || 'Belum ada lampiran'
    }`,
    14,
    Math.min(265, yEnd + 7),
    { maxWidth: 180 }
  );
  doc.text('Disiapkan oleh Penanggung Jawab,', 14, Math.min(276, yEnd + 20));
  doc.text(real.penanggungJawab, 14, Math.min(289, yEnd + 33));
  doc.text('Mengetahui Ketua Tim K3,', 125, Math.min(276, yEnd + 20));
  doc.text('Ahmad Rizki, S.K3', 125, Math.min(289, yEnd + 33));

  doc.save(`Realisasi_Investasi_K3_${real.nomorTransaksi}.pdf`);
}

export function exportInvestmentPlanPdf(
  plan: InvestmentPlan,
  realizations: InvestmentRealization[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  if (APP_CONFIG.defaultLogoUrl) {
    try {
      doc.addImage(APP_CONFIG.defaultLogoUrl, getLogoFormat(APP_CONFIG.defaultLogoUrl), 14, 10, 14, 18);
    } catch {
      // Ignore logo decode issues
    }
  }
  doc.setFontSize(12);
  doc.setTextColor(11, 58, 83);
  doc.text(APP_CONFIG.defaultCompanyName.toUpperCase(), 32, 15);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`USULAN RENCANA INVESTASI K3 — ${plan.nomorUsulan}`, 32, 21);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Tahun Rencana ${plan.tahunRencana} • Status: ${plan.statusPengajuan} • Prioritas: ${plan.prioritasPengajuan}`,
    32,
    26
  );

  autoTable(doc, {
    startY: 32,
    head: [['Identitas Rencana', 'Keterangan', 'Dasar & Risiko', 'Detail']],
    body: [
      ['No. Usulan', plan.nomorUsulan, 'Sumber Kebutuhan', plan.sumberKebutuhan],
      ['Tgl. Pengajuan', plan.tanggalPengajuan, 'Referensi IBPR', (plan.nomorIbprRefs || []).join(', ') || plan.referensiSumberLain || '-'],
      ['Unit Pengusul / Lokasi', `${plan.namaBagian} (${plan.namaArea})`, 'Tingkat Risiko', plan.tingkatRisikoTerkait || '-'],
      ['Nama Program', plan.namaProgram, 'Target Penyelesaian', plan.targetPenyelesaian || '-'],
      ['Kategori Investasi', plan.kategoriInvestasi, 'Pengusul / PIC', `${plan.namaPengusul} / ${plan.penanggungJawab}`],
      ['Total Estimasi Biaya', formatRupiah(plan.totalEstimasiAnggaran), 'Anggaran Disetujui', formatRupiah(plan.anggaranDisetujui)],
    ],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [11, 58, 83], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  const y1 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 82;

  autoTable(doc, {
    startY: y1 + 5,
    head: [['No', 'Nama Barang / Jasa', 'Spesifikasi Teknis', 'Qty', 'Estimasi Satuan', 'Total Estimasi', 'Target & Prioritas']],
    body: plan.rincianRencana.map((item, idx) => [
      idx + 1,
      item.namaBarang,
      item.spesifikasiTeknis || '-',
      `${item.jumlah} ${item.satuan}`,
      formatRupiah(item.estimasiHargaSatuan),
      formatRupiah(item.totalEstimasiBiaya),
      `${item.targetWaktuPengadaan || '-'} (${item.prioritasKebutuhan})`,
    ]),
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [21, 128, 61], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  const y2 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 135;

  const linkedReals = realizations.filter((r) => r.rencanaId === plan.id && r.statusTransaksi !== 'Draft');
  const totalPaid = linkedReals.reduce((a, r) => a + (r.nilaiPembayaran || 0), 0);
  const totalTrans = linkedReals.reduce((a, r) => a + (r.totalTransaksi || 0), 0);

  autoTable(doc, {
    startY: y2 + 5,
    head: [['Justifikasi & Ketertelusuran K3', 'Uraian']],
    body: [
      ['Latar Belakang Kebutuhan', plan.latarBelakang || '-'],
      ['Risiko yang Dikendalikan', plan.risikoDikendalikan || '-'],
      ['Manfaat yang Diharapkan', plan.manfaatDiharapkan || '-'],
      ['Dampak Jika Tidak Dilaksanakan', plan.dampakTidakDilaksanakan || '-'],
      ['Catatan Evaluasi / Persetujuan', `${plan.catatanEvaluasi || '-'} (Evaluasi: ${plan.dievaluasiOleh || '-'} / Persetujuan: ${plan.disetujuiOleh || '-'})`],
      ['Realisasi Tercatat Terkait', `${linkedReals.length} transaksi • Nilai Realisasi ${formatRupiah(totalTrans)} • Dibayar ${formatRupiah(totalPaid)}`],
    ],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [11, 58, 83], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`Rencana_Investasi_K3_${plan.nomorUsulan}.pdf`);
}

export function exportInvestmentReportExcel(
  type: 'realisasi' | 'rencana' | 'traceability' | 'rekap_unit_kategori' | 'semua',
  plans: InvestmentPlan[],
  realizations: InvestmentRealization[],
  hiradc: HiradcAssessment[],
  yearFilter = 0
) {
  const wb = XLSX.utils.book_new();
  const filteredPlans = yearFilter ? plans.filter((p) => p.tahunRencana === yearFilter) : plans;
  const filteredReals = yearFilter ? realizations.filter((r) => r.tahunAnggaran === yearFilter) : realizations;

  const addSheet = (name: string, headers: string[], rows: (string | number)[][]) => {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(16, Math.min(40, h.length + 6)) }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  };

  if (type === 'realisasi' || type === 'semua') {
    addSheet(
      'Realisasi_Investasi_K3',
      [
        'No Transaksi',
        'Tahun',
        'Tanggal',
        'Unit Kerja',
        'Lokasi',
        'Program / Kegiatan',
        'Kategori',
        'Penanggung Jawab',
        'Ref Usulan',
        'Ref IBPR',
        'Subtotal',
        'Pajak',
        'Biaya Tambahan',
        'Total Transaksi',
        'Komitmen PO/SPK',
        'Barang Diterima (BAST)',
        'Pembayaran Aktual',
        'Status Pembayaran',
        'Status Penerimaan',
        'Status Transaksi',
      ],
      filteredReals.map((r) => [
        r.nomorTransaksi,
        r.tahunAnggaran,
        r.tanggalTransaksi,
        r.namaBagian,
        r.namaArea,
        r.namaProgram,
        r.kategoriInvestasi,
        r.penanggungJawab,
        r.nomorUsulanRef || '-',
        (r.nomorIbprRefs || []).join(', ') || '-',
        r.subtotalTransaksi,
        r.totalPajak,
        r.biayaTambahan,
        r.totalTransaksi,
        r.nilaiKomitmenPengadaan,
        r.nilaiBarangDiterima,
        r.nilaiPembayaran,
        r.statusPembayaran,
        r.statusPenerimaan,
        r.statusTransaksi,
      ])
    );
  }

  if (type === 'rencana' || type === 'semua') {
    addSheet(
      'Rencana_Investasi_K3',
      [
        'No Usulan',
        'Tahun Rencana',
        'Tanggal Pengajuan',
        'Unit Pengusul',
        'Lokasi',
        'Program Investasi',
        'Kategori',
        'Dasar / Sumber Kebutuhan',
        'Ref IBPR',
        'Tingkat Risiko',
        'Prioritas',
        'Total Estimasi Biaya',
        'Anggaran Disetujui',
        'Target Penyelesaian',
        'Status Pengajuan',
        'Penanggung Jawab',
      ],
      filteredPlans.map((p) => [
        p.nomorUsulan,
        p.tahunRencana,
        p.tanggalPengajuan,
        p.namaBagian,
        p.namaArea,
        p.namaProgram,
        p.kategoriInvestasi,
        p.sumberKebutuhan,
        (p.nomorIbprRefs || []).join(', ') || '-',
        p.tingkatRisikoTerkait || '-',
        p.prioritasPengajuan,
        p.totalEstimasiAnggaran,
        p.anggaranDisetujui,
        p.targetPenyelesaian,
        p.statusPengajuan,
        p.penanggungJawab,
      ])
    );
  }

  if (type === 'traceability' || type === 'semua') {
    addSheet(
      'Ketertelusuran_IBPR',
      [
        'Nomor IBPR',
        'Unit Kerja',
        'Aktivitas Pekerjaan',
        'Sumber Bahaya',
        'Tingkat Risiko Awal',
        'Pengendalian Tambahan (IBPR)',
        'Status IBPR',
        'No Usulan Investasi Terkait',
        'Status Usulan',
        'Anggaran Disetujui',
        'Realisasi Pembayaran Aktual',
        'Persentase Serapan (%)',
      ],
      hiradc.map((h) => {
        const linkedPlans = plans.filter((p) => p.hiradcIds.includes(h.id));
        const linkedPlanIds = new Set(linkedPlans.map((p) => p.id));
        const linkedReals = realizations.filter(
          (r) => r.statusTransaksi !== 'Draft' && ((r.rencanaId && linkedPlanIds.has(r.rencanaId)) || (r.hiradcIds || []).includes(h.id))
        );
        const approvedBudget = linkedPlans.reduce((a, p) => a + (p.anggaranDisetujui || p.totalEstimasiAnggaran), 0);
        const realizedPaid = linkedReals.reduce((a, r) => a + (r.totalTransaksi || 0), 0);
        const pct = approvedBudget > 0 ? Math.round((realizedPaid / approvedBudget) * 100) : 0;
        return [
          h.nomorDokumen,
          h.namaBagian,
          h.aktivitasPekerjaan,
          h.sumberBahaya,
          `${h.tingkatRisiko} (${h.skorRisiko})`,
          h.rencanaPengendalian,
          h.status,
          linkedPlans.map((p) => p.nomorUsulan).join(', ') || 'Belum Diusulkan',
          linkedPlans.map((p) => p.statusPengajuan).join(', ') || '-',
          approvedBudget,
          realizedPaid,
          pct,
        ];
      })
    );
  }

  if (type === 'rekap_unit_kategori' || type === 'semua') {
    const unitMap = new Map<string, { rencana: number; disetujui: number; komitmen: number; dibayar: number }>();
    filteredPlans.forEach((p) => {
      const cur = unitMap.get(p.namaBagian) || { rencana: 0, disetujui: 0, komitmen: 0, dibayar: 0 };
      cur.rencana += p.totalEstimasiAnggaran || 0;
      cur.disetujui += p.anggaranDisetujui || 0;
      unitMap.set(p.namaBagian, cur);
    });
    filteredReals
      .filter((r) => r.statusTransaksi !== 'Draft')
      .forEach((r) => {
        const cur = unitMap.get(r.namaBagian) || { rencana: 0, disetujui: 0, komitmen: 0, dibayar: 0 };
        cur.komitmen += r.nilaiKomitmenPengadaan || 0;
        cur.dibayar += r.nilaiPembayaran || 0;
        unitMap.set(r.namaBagian, cur);
      });

    addSheet(
      'Rekap_Per_Unit_Kerja',
      ['Unit Kerja / Bagian', 'Total Usulan Rencana', 'Anggaran Disetujui', 'Komitmen PO/SPK', 'Pembayaran Aktual', 'Sisa Terhadap Disetujui'],
      Array.from(unitMap.entries()).map(([unit, v]) => [
        unit,
        v.rencana,
        v.disetujui,
        v.komitmen,
        v.dibayar,
        Math.max(0, v.disetujui - v.dibayar),
      ])
    );

    const catMap = new Map<string, { rencana: number; disetujui: number; dibayar: number; transaksi: number }>();
    filteredPlans.forEach((p) => {
      const cur = catMap.get(p.kategoriInvestasi) || { rencana: 0, disetujui: 0, dibayar: 0, transaksi: 0 };
      cur.rencana += p.totalEstimasiAnggaran || 0;
      cur.disetujui += p.anggaranDisetujui || 0;
      catMap.set(p.kategoriInvestasi, cur);
    });
    filteredReals
      .filter((r) => r.statusTransaksi !== 'Draft')
      .forEach((r) => {
        const cur = catMap.get(r.kategoriInvestasi) || { rencana: 0, disetujui: 0, dibayar: 0, transaksi: 0 };
        cur.dibayar += r.nilaiPembayaran || 0;
        cur.transaksi += r.totalTransaksi || 0;
        catMap.set(r.kategoriInvestasi, cur);
      });

    addSheet(
      'Rekap_Per_Kategori',
      ['Kategori Investasi K3', 'Total Rencana', 'Anggaran Disetujui', 'Total Realisasi Transaksi', 'Pembayaran Aktual'],
      Array.from(catMap.entries()).map(([kat, v]) => [kat, v.rencana, v.disetujui, v.transaksi, v.dibayar])
    );
  }

  const label = yearFilter ? `_TA_${yearFilter}` : '';
  XLSX.writeFile(wb, `Laporan_Investasi_K3_${type}${label}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportInvestmentReportPdf(
  type: 'realisasi' | 'rencana' | 'traceability' | 'rekap_unit_kategori',
  plans: InvestmentPlan[],
  realizations: InvestmentRealization[],
  hiradc: HiradcAssessment[],
  yearFilter = 0
) {
  const filteredPlans = yearFilter ? plans.filter((p) => p.tahunRencana === yearFilter) : plans;
  const filteredReals = yearFilter ? realizations.filter((r) => r.tahunAnggaran === yearFilter) : realizations;
  const yearNote = yearFilter ? `Tahun Anggaran ${yearFilter}` : 'Semua Tahun Anggaran';

  if (type === 'realisasi') {
    exportSingleModulePdf(
      `Laporan_Realisasi_Investasi_K3_${yearFilter || 'Semua'}.pdf`,
      'Laporan Realisasi Investasi K3',
      `${APP_CONFIG.defaultCompanyName} • ${yearNote}`,
      ['No Transaksi', 'Tanggal', 'Unit Kerja', 'Program Investasi', 'Kategori', 'Total Biaya', 'Dibayar', 'Pembayaran', 'BAST', 'Status'],
      filteredReals.map((r) => [
        r.nomorTransaksi,
        r.tanggalTransaksi,
        r.namaBagian,
        r.namaProgram,
        r.kategoriInvestasi,
        formatRupiah(r.totalTransaksi),
        formatRupiah(r.nilaiPembayaran),
        r.statusPembayaran,
        r.statusPenerimaan,
        r.statusTransaksi,
      ])
    );
    return;
  }

  if (type === 'rencana') {
    exportSingleModulePdf(
      `Laporan_Rencana_Investasi_K3_${yearFilter || 'Semua'}.pdf`,
      'Laporan Rencana Investasi K3',
      `${APP_CONFIG.defaultCompanyName} • ${yearNote}`,
      ['No Usulan', 'Tahun', 'Unit Pengusul', 'Program Investasi', 'Sumber / IBPR', 'Prioritas', 'Estimasi Biaya', 'Disetujui', 'Status'],
      filteredPlans.map((p) => [
        p.nomorUsulan,
        p.tahunRencana,
        p.namaBagian,
        p.namaProgram,
        `${p.sumberKebutuhan}${p.nomorIbprRefs.length ? ` (${p.nomorIbprRefs.join(', ')})` : ''}`,
        p.prioritasPengajuan,
        formatRupiah(p.totalEstimasiAnggaran),
        formatRupiah(p.anggaranDisetujui),
        p.statusPengajuan,
      ])
    );
    return;
  }

  if (type === 'traceability') {
    exportSingleModulePdf(
      `Matriks_Ketertelusuran_IBPR_Investasi_${yearFilter || 'Semua'}.pdf`,
      'Matriks Ketertelusuran IBPR -> Rencana -> Realisasi Investasi K3',
      `${APP_CONFIG.defaultCompanyName} • ${yearNote}`,
      ['Nomor IBPR', 'Unit Kerja', 'Sumber Bahaya', 'Risiko Awal', 'No Usulan Terkait', 'Status Usulan', 'Anggaran Disetujui', 'Realisasi Aktual'],
      hiradc.map((h) => {
        const linkedPlans = plans.filter((p) => p.hiradcIds.includes(h.id));
        const linkedPlanIds = new Set(linkedPlans.map((p) => p.id));
        const linkedReals = realizations.filter(
          (r) => r.statusTransaksi !== 'Draft' && ((r.rencanaId && linkedPlanIds.has(r.rencanaId)) || (r.hiradcIds || []).includes(h.id))
        );
        const approvedBudget = linkedPlans.reduce((a, p) => a + (p.anggaranDisetujui || p.totalEstimasiAnggaran), 0);
        const realizedTotal = linkedReals.reduce((a, r) => a + (r.totalTransaksi || 0), 0);
        return [
          h.nomorDokumen,
          h.namaBagian,
          h.sumberBahaya,
          `${h.tingkatRisiko} (${h.skorRisiko})`,
          linkedPlans.map((p) => p.nomorUsulan).join(', ') || 'Belum Diusulkan',
          linkedPlans.map((p) => p.statusPengajuan).join(', ') || '-',
          formatRupiah(approvedBudget),
          formatRupiah(realizedTotal),
        ];
      })
    );
    return;
  }

  const unitMap = new Map<string, { rencana: number; disetujui: number; komitmen: number; dibayar: number }>();
  filteredPlans.forEach((p) => {
    const cur = unitMap.get(p.namaBagian) || { rencana: 0, disetujui: 0, komitmen: 0, dibayar: 0 };
    cur.rencana += p.totalEstimasiAnggaran || 0;
    cur.disetujui += p.anggaranDisetujui || 0;
    unitMap.set(p.namaBagian, cur);
  });
  filteredReals
    .filter((r) => r.statusTransaksi !== 'Draft')
    .forEach((r) => {
      const cur = unitMap.get(r.namaBagian) || { rencana: 0, disetujui: 0, komitmen: 0, dibayar: 0 };
      cur.komitmen += r.nilaiKomitmenPengadaan || 0;
      cur.dibayar += r.nilaiPembayaran || 0;
      unitMap.set(r.namaBagian, cur);
    });

  exportSingleModulePdf(
    `Rekap_Anggaran_Investasi_K3_Per_Unit_${yearFilter || 'Semua'}.pdf`,
    'Rekapitulasi Anggaran & Realisasi Investasi K3 per Unit Kerja',
    `${APP_CONFIG.defaultCompanyName} • ${yearNote}`,
    ['Unit Kerja / Bagian', 'Usulan Rencana', 'Anggaran Disetujui', 'Komitmen PO/SPK', 'Pembayaran Aktual', 'Sisa Anggaran'],
    Array.from(unitMap.entries()).map(([unit, v]) => [
      unit,
      formatRupiah(v.rencana),
      formatRupiah(v.disetujui),
      formatRupiah(v.komitmen),
      formatRupiah(v.dibayar),
      formatRupiah(Math.max(0, v.disetujui - v.dibayar)),
    ])
  );
}

// ==================== EVALUASI & AUDIT INTERNAL SMK3 ====================

export function exportInternalAuditConsolidatedExcel(
  audits: InternalAuditRecord[],
  crossMapping: {
    domain: string;
    jenisPersyaratan: string;
    pp50Klausul: string;
    pp50Persyaratan: string;
    isoKlausul: string;
    isoPersyaratan: string;
    regulasiTerkait: string;
    ketentuanInternal: string;
    metodePemeriksaan: string;
  }[],
  normalizedItemsByAudit: Map<string, InternalAuditRecord['checklistAudit']>
) {
  const wb = XLSX.utils.book_new();
  const addSheet = (name: string, headers: string[], rows: (string | number)[][]) => {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(16, Math.min(48, h.length + 10)) }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  };

  addSheet(
    'Ringkasan_Audit',
    ['Nomor Audit', 'Standar Acuan', 'Tanggal', 'Unit Kerja', 'Auditor', 'Auditee', 'Skor (%)', 'Sesuai', 'Minor', 'Major', 'OFI', 'Status', 'Ringkasan Temuan', 'Evaluasi Efektivitas'],
    audits.map((a) => {
      const items = normalizedItemsByAudit.get(a.id) || a.checklistAudit;
      const ofiCount = items.filter((i) => i.hasil === 'OFI').length;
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
        ofiCount,
        a.statusAudit,
        a.ringkasanTemuan || '-',
        a.evaluasiEfektivitas || '-',
      ];
    })
  );

  const criteriaRows: (string | number)[][] = [];
  const gapRows: (string | number)[][] = [];
  const catStats = new Map<string, { total: number; sesuai: number; minor: number; major: number; ofi: number }>();

  audits.forEach((a) => {
    const items = normalizedItemsByAudit.get(a.id) || a.checklistAudit;
    items.forEach((c) => {
      const cat = c.jenisPersyaratan || 'Standar';
      const cur = catStats.get(cat) || { total: 0, sesuai: 0, minor: 0, major: 0, ofi: 0 };
      cur.total += 1;
      if (c.hasil === 'Sesuai') cur.sesuai += 1;
      else if (c.hasil === 'Minor') cur.minor += 1;
      else if (c.hasil === 'Major') cur.major += 1;
      else cur.ofi += 1;
      catStats.set(cat, cur);

      criteriaRows.push([
        a.nomorAudit,
        a.namaBagian,
        c.klausul,
        cat,
        c.elemen || '-',
        c.kriteria,
        c.dasarHukum || '-',
        c.referensiSilang || '-',
        c.metodePemeriksaan || 'Tinjauan Dokumen',
        c.buktiObjektif || '-',
        c.hasil,
        c.temuan || c.catatan || '-',
        c.pic || '-',
        c.tindakLanjut || '-',
        c.targetSelesai || '-',
      ]);

      if (c.hasil !== 'Sesuai') {
        gapRows.push([
          a.nomorAudit,
          a.tanggal,
          a.namaBagian,
          c.klausul,
          cat,
          c.dasarHukum || '-',
          c.referensiSilang || '-',
          c.hasil,
          c.temuan || c.catatan || '-',
          c.tindakLanjut || a.tindakanKorektif || '-',
          c.pic || a.auditee,
          c.targetSelesai || '-',
          c.capaNomor || '-',
        ]);
      }
    });
  });

  addSheet(
    'Kertas_Kerja_Kriteria',
    ['Nomor Audit', 'Unit Kerja', 'No/Klausul', 'Kategori', 'Elemen', 'Persyaratan', 'Dasar Hukum / Acuan', 'Pemetaan Silang', 'Metode Pemeriksaan', 'Bukti Objektif', 'Status Pemenuhan', 'Temuan / Catatan', 'PIC', 'Tindak Lanjut', 'Target Selesai'],
    criteriaRows
  );

  addSheet(
    'Rekap_Pemenuhan_Kategori',
    ['Kategori Persyaratan', 'Total Kriteria', 'Sesuai', 'Minor', 'Major', 'OFI', 'Tingkat Pemenuhan (%)'],
    Array.from(catStats.entries()).map(([cat, s]) => [
      cat,
      s.total,
      s.sesuai,
      s.minor,
      s.major,
      s.ofi,
      s.total > 0 ? Number(((s.sesuai / s.total) * 100).toFixed(1)) : 0,
    ])
  );

  addSheet(
    'Gap_Analysis_Tindak_Lanjut',
    ['Nomor Audit', 'Tanggal', 'Unit Kerja', 'No/Klausul', 'Kategori', 'Dasar Hukum / Acuan', 'Pemetaan Silang', 'Status Gap', 'Uraian Temuan / Gap', 'Rencana Tindak Lanjut', 'PIC', 'Target Selesai', 'No. CAPA'],
    gapRows
  );

  addSheet(
    'Matriks_Pemetaan_SMK3',
    ['Domain SMK3', 'Kategori Utama', 'PP 50/2012', 'Persyaratan PP 50/2012', 'ISO 45001:2018', 'Persyaratan ISO 45001:2018', 'Regulasi Terkait', 'Ketentuan Internal Perusahaan', 'Metode Pemeriksaan'],
    crossMapping.map((m) => [
      m.domain,
      m.jenisPersyaratan,
      m.pp50Klausul,
      m.pp50Persyaratan,
      m.isoKlausul,
      m.isoPersyaratan,
      m.regulasiTerkait,
      m.ketentuanInternal,
      m.metodePemeriksaan,
    ])
  );

  XLSX.writeFile(wb, `Laporan_Evaluasi_Audit_SMK3_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportInternalAuditDetailPdf(
  audit: InternalAuditRecord,
  normalizedChecklist: InternalAuditRecord['checklistAudit']
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  if (APP_CONFIG.defaultLogoUrl) {
    try {
      doc.addImage(APP_CONFIG.defaultLogoUrl, getLogoFormat(APP_CONFIG.defaultLogoUrl), 14, 10, 14, 18);
    } catch {
      // Ignore logo decode issues
    }
  }
  doc.setFontSize(12);
  doc.setTextColor(11, 58, 83);
  doc.text(`${APP_CONFIG.defaultCompanyName.toUpperCase()} — LAPORAN HASIL AUDIT INTERNAL SMK3`, 32, 15);
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`${audit.nomorAudit} • Acuan: ${audit.standar}`, 32, 21);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Unit Kerja: ${audit.namaBagian} • Tanggal: ${audit.tanggal} • Auditor: ${audit.auditor} • Auditee: ${audit.auditee}`,
    32,
    26
  );

  const catSummary = (['Regulasi', 'Standar', 'Ketentuan Internal'] as const).map((cat) => {
    const subset = normalizedChecklist.filter((i) => (i.jenisPersyaratan || 'Standar') === cat);
    const ok = subset.filter((i) => i.hasil === 'Sesuai').length;
    const pct = subset.length > 0 ? `${((ok / subset.length) * 100).toFixed(1)}%` : '-';
    return [cat, subset.length, ok, subset.filter((i) => i.hasil === 'Minor').length, subset.filter((i) => i.hasil === 'Major').length, subset.filter((i) => i.hasil === 'OFI').length, pct];
  });

  autoTable(doc, {
    startY: 31,
    head: [['Kategori Persyaratan', 'Total Kriteria', 'Sesuai', 'Minor', 'Major', 'OFI', 'Pemenuhan (%)']],
    body: [
      ...catSummary,
      ['TOTAL KESELURUHAN', normalizedChecklist.length, audit.jumlahSesuai, audit.jumlahMinor, audit.jumlahMajor, normalizedChecklist.filter((i) => i.hasil === 'OFI').length, `${audit.skorKepatuhan}%`],
    ],
    styles: { fontSize: 8, cellPadding: 1.8 },
    headStyles: { fillColor: [11, 58, 83], textColor: [255, 255, 255], fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });

  const yAfterSummary = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 64;

  autoTable(doc, {
    startY: yAfterSummary + 5,
    head: [['No/Klausul', 'Kategori', 'Persyaratan & Pemetaan', 'Metode', 'Bukti Objektif', 'Status', 'Temuan & Tindak Lanjut', 'PIC / Target']],
    body: normalizedChecklist.map((c) => [
      c.klausul,
      c.jenisPersyaratan || 'Standar',
      `${c.kriteria}\n[${c.dasarHukum || '-'} | Map: ${c.referensiSilang || '-'}]`,
      c.metodePemeriksaan || 'Tinjauan Dokumen',
      c.buktiObjektif || '-',
      c.hasil,
      `${c.temuan || c.catatan || '-'}${c.tindakLanjut ? `\nTL: ${c.tindakLanjut}` : ''}`,
      `${c.pic || '-'}${c.targetSelesai ? `\n(${c.targetSelesai})` : ''}`,
    ]),
    styles: { fontSize: 7, cellPadding: 1.8, overflow: 'linebreak' },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 22 },
      2: { cellWidth: 68 },
      3: { cellWidth: 26 },
      4: { cellWidth: 46 },
      5: { cellWidth: 16 },
      6: { cellWidth: 44 },
      7: { cellWidth: 25 },
    },
    headStyles: { fillColor: [21, 128, 61], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  const yAfterTable = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 170;
  const footerY = yAfterTable > 175 ? 20 : yAfterTable + 8;
  if (yAfterTable > 175) doc.addPage();
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Ringkasan Temuan: ${audit.ringkasanTemuan || '-'}`, 14, footerY);
  doc.text(`Evaluasi Efektivitas: ${audit.evaluasiEfektivitas || '-'}`, 14, footerY + 5);
  doc.text(`Auditor K3: ${audit.auditor}`, 14, footerY + 14);
  doc.text(`Auditee / Penanggung Jawab Unit: ${audit.auditee}`, 160, footerY + 14);

  const safeSlug = audit.nomorAudit.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Laporan_Audit_${safeSlug}.pdf`);
}


