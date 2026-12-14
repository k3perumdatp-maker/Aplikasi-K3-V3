import { LEGACY_RAW_D, TIRTA_PATRIOT_LOGO } from './legacyRawDump';
import {
  DEFAULT_MASTER_DATA,
  ISO45001_AUDIT_TEMPLATE,
  PP50_AUDIT_TEMPLATE,
  resolvePeriodeBulan,
} from './masterDataSeed';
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
  Smk3Document,
  StatusTL,
  WorkHourPeriod,
} from '../types/k3';

export { TIRTA_PATRIOT_LOGO };

function cleanId(raw: string, fallbackPrefix: string, idx: number): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '-');
  return cleaned.length >= 3 ? cleaned.slice(0, 120) : `${fallbackPrefix}-${idx + 1}`;
}

function createUniqueIdGenerator() {
  const counts = new Map<string, number>();
  return (raw: string, fallbackPrefix: string, idx: number): string => {
    const base = cleanId(raw, fallbackPrefix, idx);
    const seen = counts.get(base) || 0;
    counts.set(base, seen + 1);
    return seen === 0 ? base : `${base.slice(0, 110)}-${seen + 1}`;
  };
}

function clampDate(d: string | undefined, fallback = '2026-01-01'): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? String(d) : fallback;
}

export function normalizeBagian(rawName?: string): { kodeBagian: string; namaBagian: string } {
  const s = (rawName || '').trim();
  const lower = s.toLowerCase();

  const exact = DEFAULT_MASTER_DATA.bagian.find(
    (b) => b.namaBagian.toLowerCase() === lower || b.kodeBagian.toLowerCase() === lower
  );
  if (exact) return exact;

  if (lower.includes('produksi') || lower.includes('ipa') || lower.includes('teluk buyung') || lower.includes('wtp')) {
    return { kodeBagian: 'BG-07', namaBagian: s || 'Bagian Produksi' };
  }
  if (lower.includes('distribusi') || lower.includes('jaringan')) {
    return { kodeBagian: 'BG-06', namaBagian: s || 'Bagian Distribusi' };
  }
  if (lower.includes('sarana') || lower.includes('prasarana') || lower.includes('umum') || lower.includes('tim k3')) {
    return { kodeBagian: 'BG-02', namaBagian: s || 'Bagian Umum' };
  }
  if (lower.includes('sdm') || lower.includes('k3 & lingkungan')) {
    return { kodeBagian: 'BG-03', namaBagian: s || 'Bagian SDM' };
  }
  if (lower.includes('sekretariat') || lower.includes('sekper')) {
    return { kodeBagian: 'BG-01', namaBagian: s || 'Bagian Sekretaris Perusahaan' };
  }
  if (lower.includes('keuangan')) return { kodeBagian: 'BG-04', namaBagian: s };
  if (lower.includes('perencanaan')) return { kodeBagian: 'BG-05', namaBagian: s };
  if (lower.includes('spi')) return { kodeBagian: 'BG-08', namaBagian: s };
  if (lower.includes('ipmr')) return { kodeBagian: 'BG-09', namaBagian: s };
  if (lower.includes('zona 1')) return { kodeBagian: 'BG-10', namaBagian: s };
  if (lower.includes('zona 2')) return { kodeBagian: 'BG-11', namaBagian: s };
  if (lower.includes('zona 3')) return { kodeBagian: 'BG-12', namaBagian: s };
  if (lower.includes('zona 4')) return { kodeBagian: 'BG-13', namaBagian: s };
  if (lower.includes('zona 5')) return { kodeBagian: 'BG-14', namaBagian: s };
  if (lower.includes('zona 6')) return { kodeBagian: 'BG-15', namaBagian: s };
  if (lower.includes('ppk')) return { kodeBagian: 'BG-16', namaBagian: s };

  return { kodeBagian: 'BG-02', namaBagian: s || 'Bagian Umum' };
}

export function normalizeArea(rawArea?: string): { kodeArea: string; namaArea: string; zona: string } {
  const s = (rawArea || '').trim();
  const lower = s.toLowerCase();

  const exact = DEFAULT_MASTER_DATA.area.find(
    (a) => a.namaArea.toLowerCase() === lower || a.kodeArea.toLowerCase() === lower
  );
  if (exact) return exact;

  if (lower.includes('teluk buyung') || lower.includes('spam teluk buyung')) {
    return { kodeArea: 'AR-02', namaArea: s || 'IPA Bekasi Utara (Teluk Buyung)', zona: 'IPA/WTP' };
  }
  if (lower.includes('rawatembaga') || lower.includes('rawa tembaga')) {
    return { kodeArea: 'AR-03', namaArea: s || 'IPA Rawa Tembaga', zona: 'IPA/WTP' };
  }
  if (lower.includes('rawalumbu') || lower.includes('rawa lumbu') || lower.includes('rwl')) {
    return { kodeArea: 'AR-06', namaArea: s || 'IPA Rawa Lumbu', zona: 'IPA/WTP & Distribusi' };
  }
  if (lower.includes('pondok ungu')) {
    return { kodeArea: 'AR-04', namaArea: s || 'IPA Pondok Ungu', zona: 'IPA/WTP' };
  }
  if (lower.includes('kemang pratama')) {
    return { kodeArea: 'AR-07', namaArea: s || 'IPA Kemang Pratama', zona: 'IPA/WTP & Sarpras' };
  }
  if (lower.includes('kantor pusat') || lower.includes('gedung utama') || lower.includes('kp')) {
    return { kodeArea: 'AR-01', namaArea: s || 'Kantor Pusat PERUMDA Tirta Patriot', zona: 'Gedung Utama' };
  }
  if (lower.includes('kantor cabang')) {
    return { kodeArea: 'AR-11', namaArea: s || 'Kantor Cabang Pelayanan', zona: 'Pelayanan' };
  }
  if (lower.includes('gudang')) {
    return { kodeArea: 'AR-22', namaArea: s || 'Gudang Material & Bahan Kimia', zona: 'Gudang' };
  }
  if (lower.includes('bengkel') || lower.includes('workshop')) {
    return { kodeArea: 'AR-23', namaArea: s || 'Bengkel Meter & Workshop Pemeliharaan', zona: 'Bengkel Meter' };
  }
  if (lower.includes('pool') || lower.includes('tangki')) {
    return { kodeArea: 'AR-26', namaArea: s || 'Pool Kendaraan Operasional & Tangki Air', zona: 'Distribusi' };
  }
  if (lower.includes('lab')) {
    return { kodeArea: 'AR-24', namaArea: s || 'Laboratorium Kualitas Air', zona: 'Laboratorium' };
  }
  if (lower.includes('intake')) {
    return { kodeArea: 'AR-21', namaArea: s || 'Intake Kalimalang/Islamic Center', zona: 'Pengolahan Air' };
  }

  return { kodeArea: 'AR-01', namaArea: s || 'Kantor Pusat PERUMDA Tirta Patriot', zona: 'Umum' };
}

function resolveWorkerId(nama: string): string {
  const lower = (nama || '').toLowerCase();
  const hit = DEFAULT_MASTER_DATA.pekerja.find((p) =>
    lower.includes(p.namaPekerja.split(',')[0].toLowerCase())
  );
  return hit ? hit.idPekerja : 'PK-001';
}

function normalizeStatus(s?: string): StatusTL {
  if (s === 'Closed' || s === 'In Progress' || s === 'Overdue' || s === 'Open') return s;
  return 'Open';
}

export function buildLegacySeedBundle(actorUid = 'legacy-seed') {
  const raw = LEGACY_RAW_D;

  // 1. 32 Inspeksi (D.ins)
  const nextInsId = createUniqueIdGenerator();
  const inspections: InspectionReport[] = (raw.ins || []).map((r, i) => {
    const tanggal = clampDate(r.Tanggal);
    const bag = normalizeBagian(r.Bagian);
    const area = normalizeArea(r.Area);
    const form = DEFAULT_MASTER_DATA.formInspeksi.find(
      (f) => f.jenisInspeksi.toLowerCase() === String(r.Jenis_Inspeksi || '').toLowerCase()
    );
    const totalItem = Number(r.Total_Item) || 0;
    const itemTidakSesuai = Number(r.Total_Temuan) || 0;
    const itemSesuai = Math.max(0, totalItem - itemTidakSesuai);
    const skorKepatuhan = totalItem > 0 ? Number(((itemSesuai / totalItem) * 100).toFixed(1)) : 100;
    return {
      id: nextInsId(r.ID_Inspeksi, 'INSP', i),
      nomorLaporan: String(r.No_Laporan || r.ID_Inspeksi || `INSP-${i + 1}`),
      tanggal,
      periodeBulan: resolvePeriodeBulan(tanggal),
      kodeForm: form?.kodeForm || 'FORM-PTP-K3-007.1',
      jenisInspeksi: String(r.Jenis_Inspeksi || 'Inspeksi APAR'),
      kodeBagian: bag.kodeBagian,
      namaBagian: bag.namaBagian,
      kodeArea: area.kodeArea,
      namaArea: area.namaArea,
      zona: area.zona,
      idInspektor: resolveWorkerId(r.Inspektor),
      namaInspektor: String(r.Inspektor || 'Tim K3'),
      tingkatRisiko: itemTidakSesuai > 0 ? 'Medium (Sedang)' : 'Low (Rendah)',
      statusTL: itemTidakSesuai > 0 ? 'In Progress' : 'Closed',
      totalItem,
      itemSesuai,
      itemTidakSesuai,
      skorKepatuhan,
      catatan: `Data historis laporan K3 (${r.No_Laporan || r.ID_Inspeksi}).`,
      tindakLanjut: itemTidakSesuai > 0 ? 'Ditindaklanjuti melalui monitoring temuan K3.' : 'Sesuai standar.',
      hasilChecklist: [],
      createdBy: actorUid,
      source: 'local',
    };
  });

  // 2. 210 Detail APAR per unit (D.apar)
  const nextAparId = createUniqueIdGenerator();
  const aparInspections: AparInspectionRecord[] = (raw.apar || []).map((r, i) => {
    const tanggalInspeksi = clampDate(r.Tanggal_Inspeksi || r.Tgl_Pengecekan);
    const bag = normalizeBagian(r.Kelompok || r.Sub_Unit);
    return {
      id: nextAparId(r.ID_Inspeksi_APAR, 'APR', i),
      idInspeksiApar: String(r.ID_Inspeksi_APAR || `APR-${i + 1}`),
      idInspeksi: String(r.ID_Inspeksi || ''),
      noLaporan: String(r.No_Laporan || ''),
      tanggalInspeksi,
      periodeBulan: resolvePeriodeBulan(tanggalInspeksi),
      kelompok: String(r.Kelompok || 'KANTOR PUSAT'),
      subUnit: String(r.Sub_Unit || r.Kelompok || 'KANTOR PUSAT'),
      unitKerja: String(r.Unit_Kerja || '-'),
      kodeBagian: bag.kodeBagian,
      jenisApar: String(r.Jenis_APAR || 'Powder (ABC)'),
      ukuran: String(r.Ukuran || '3 KG'),
      volume: Number(r.Volume) || 1,
      satuan: String(r.Satuan || 'tabung'),
      kodeApar: String(r.Kode_APAR || `APAR-${i + 1}`),
      tglPengisian: String(r.Tgl_Pengisian || ''),
      labelApar: String(r.Label_APAR || 'Ada'),
      manoMeter: String(r.Mano_Meter || 'Hijau'),
      fisikTabung: String(r.Fisik_Tabung || 'B'),
      pinPengaman: String(r.Pin_Pengaman || 'T'),
      selangNozzle: String(r.Selang_Nozzle || 'B'),
      status: r.Status === 'TEMUAN' ? 'TEMUAN' : 'OK',
      keterangan: String(r.Keterangan || ''),
      inspektor: String(r.Inspektor || 'Erix Trihartanto'),
      createdBy: actorUid,
      source: 'local',
    };
  });

  // 3. 36 Kejadian (D.kej)
  const nextKejId = createUniqueIdGenerator();
  const incidents: IncidentReport[] = (raw.kej || []).map((r, i) => {
    const tanggal = clampDate(r.Tanggal);
    const bag = normalizeBagian(r.Bagian);
    const area = normalizeArea(r.Area);
    return {
      id: nextKejId(r.ID_Kejadian, 'KEJ', i),
      nomorLaporan: String(r.No_Laporan || r.ID_Kejadian || `KEJ-${i + 1}`),
      tanggal,
      periodeBulan: resolvePeriodeBulan(tanggal),
      jenisKejadian: String(r.Jenis_Kejadian || 'Unsafe Condition'),
      kategoriKecelakaan: String(r.Kategori_Kecelakaan || '-'),
      hariKerjaHilang: Number(r.Hari_Kerja_Hilang) || 0,
      idRefInspeksi: String(r.ID_Ref_Inspeksi || ''),
      kodeBagian: bag.kodeBagian,
      namaBagian: bag.namaBagian,
      kodeArea: area.kodeArea,
      namaArea: area.namaArea,
      penyebabLangsung: String(r.Penyebab_Langsung || 'Kondisi Tidak Aman (Unsafe Condition)'),
      tingkatRisiko: String(r.Tingkat_Risiko || 'Medium (Sedang)'),
      sumberData: String(r.Sumber_Data || 'Mandiri'),
      pelapor: String(r.Pelapor || 'Tim K3'),
      deskripsi: String(r.Kronologi || '-'),
      tindakanPerbaikan: String(r.Tindakan_Korektif || '-'),
      penanggungJawab: String(r.PIC || 'Tim K3'),
      targetSelesai: String(r.Target_Selesai || tanggal),
      statusTL: normalizeStatus(r.Status_TL),
      createdBy: actorUid,
      source: 'local',
    };
  });

  // 4. 43 Kegiatan K3 (D.keg)
  const nextKegId = createUniqueIdGenerator();
  const activities: ActivityReport[] = (raw.keg || []).map((r, i) => {
    const tanggal = clampDate(r.Tanggal);
    const area = normalizeArea(r.Area);
    const bag = normalizeBagian(r.Bagian || (area.zona.includes('IPA') ? 'Bagian Produksi' : 'Bagian Umum'));
    return {
      id: nextKegId(r.ID_Kegiatan, 'KEG', i),
      nomorLaporan: String(r.No_Laporan || r.ID_Kegiatan || `KEG-${i + 1}`),
      tanggal,
      periodeBulan: resolvePeriodeBulan(tanggal),
      jenisKegiatan: String(r.Jenis_Kegiatan || 'Safety Induction'),
      kategoriPeserta: String(r.Jenis_Kegiatan || '').toLowerCase().includes('induction') ? 'Pegawai / Tamu / Kontraktor' : 'Internal Unit',
      kodeBagian: bag.kodeBagian,
      namaBagian: bag.namaBagian,
      kodeArea: area.kodeArea,
      namaArea: area.namaArea,
      idPelaksana: resolveWorkerId(r.PIC),
      namaPelaksana: String(r.PIC || 'Tim K3'),
      jumlahPeserta: Number(r.Jumlah_Peserta) || 0,
      materi: String(r.Jenis_Kegiatan || 'Materi K3'),
      evaluasi: 'Terlaksana sesuai jadwal kegiatan K3',
      uraian: String(r.Keterangan || r.Jenis_Kegiatan || '-'),
      statusTL: 'Closed',
      createdBy: actorUid,
      source: 'local',
    };
  });

  // 5. 24 Periode Jam Kerja (D.jam)
  const nextJamId = createUniqueIdGenerator();
  const workHours: WorkHourPeriod[] = (raw.jam || []).map((r, i) => ({
    id: nextJamId(r.ID_Periode, 'JK', i),
    idPeriode: String(r.ID_Periode || `JK-${i + 1}`),
    tahun: Number(r.Tahun) || 2026,
    bulanKe: Number(r.Bulan_Ke) || 1,
    namaBulan: String(r.Nama_Bulan || 'JANUARI'),
    tglMulai: clampDate(r.Tgl_Mulai),
    tglSelesai: clampDate(r.Tgl_Selesai),
    hariKerja: Number(r.Hari_Kerja) || 0,
    jamPerHari: Number(r.Jam_Per_Hari) || 8,
    deltaPekerja: Number(r.Delta_Pekerja) || 0,
    createdBy: actorUid,
    source: 'local',
  }));

  // 6. 8 Pengadaan APD & Infrastruktur (D.apd)
  const nextApdId = createUniqueIdGenerator();
  const ppeRecords: PpeInfrastructureRecord[] = (raw.apd || []).map((r, i) => {
    const tanggal = clampDate(r.Tanggal);
    const bag = normalizeBagian(r.Area_Distribusi);
    const area = normalizeArea(r.Area_Distribusi);
    return {
      id: nextApdId(r.ID_Pengadaan, 'APD', i),
      nomorLaporan: String(r.ID_Pengadaan || `APD-${i + 1}`),
      tanggal,
      periodeBulan: resolvePeriodeBulan(tanggal),
      itemApd: String(r.Item_APD || 'APAR'),
      kodeBagian: bag.kodeBagian,
      namaBagian: bag.namaBagian,
      kodeArea: area.kodeArea,
      namaArea: area.namaArea,
      jumlahBaik: Number(r.Jumlah) || 0,
      jumlahRusak: 0,
      jumlahKurang: 0,
      pemeriksa: String(r.PIC || 'Tim K3'),
      kebutuhanTindakan: String(r.Keterangan || 'Pengadaan & distribusi APD/infrastruktur K3'),
      statusTL: 'Closed',
      createdBy: actorUid,
      source: 'local',
    };
  });

  // 7. 10 Temuan Inspeksi (D.tem) -> Mapped into Corrective Action Tracking 7 Tahap (CAPA)
  const nextTemId = createUniqueIdGenerator();
  const correctiveActions: CorrectiveAction[] = (raw.tem || []).map((r, i) => {
    const tanggalIdentifikasi = clampDate(r.Tanggal);
    const bag = normalizeBagian(r.Bagian);
    const area = normalizeArea(r.Area);
    const isAparTB = String(r.Item_Pemeriksaan || '').includes('PTP-SPAM-TB-010');
    const isResolvedTB = isAparTB && (tanggalIdentifikasi === '2026-07-09' || tanggalIdentifikasi === '2026-08-09');
    const tahap = isResolvedTB ? 'Penutupan' : isAparTB ? 'Verifikasi Tim K3' : 'Tindakan Perbaikan';
    return {
      id: nextTemId(`CAPA-${r.ID_Temuan}`, 'CAPA', i),
      nomorCapa: String(r.ID_Temuan || `CAPA-${i + 1}`),
      sumberModul: 'Inspeksi',
      referensiNomor: String(r.ID_Inspeksi || ''),
      tanggalIdentifikasi,
      kodeBagian: bag.kodeBagian,
      namaBagian: bag.namaBagian,
      kodeArea: area.kodeArea,
      namaArea: area.namaArea,
      deskripsiTemuan: `${r.Jenis_Inspeksi}: ${r.Item_Pemeriksaan}`,
      tingkatRisiko: isAparTB ? 'High (Tinggi)' : 'Medium (Sedang)',
      tahap,
      picNama: 'Raditya Dwi Saputra, S.P',
      targetSelesai: '2026-12-30',
      rencanaPerbaikan: isAparTB
        ? 'Penggantian / pengisian ulang tekanan APAR PTP-SPAM-TB-010 dan pemasangan segel pengaman baru.'
        : `Perbaikan & pemenuhan standar pada item ${r.Item_Pemeriksaan}.`,
      catatanVerifikasi: isResolvedTB ? 'Telah diperbaiki dan diverifikasi oleh Tim K3.' : undefined,
      verifikator: isResolvedTB ? 'Erix Trihartanto, SH.' : undefined,
      riwayat: [
        {
          tanggal: tanggalIdentifikasi,
          tahap: 'Identifikasi',
          aktor: 'Tim K3',
          catatan: `Temuan tercatat dari ${r.Jenis_Inspeksi} (${r.ID_Inspeksi}).`,
        },
        {
          tanggal: tanggalIdentifikasi,
          tahap,
          aktor: 'Raditya Dwi Saputra, S.P',
          catatan: isResolvedTB
            ? 'Verifikasi perbaikan selesai.'
            : 'Penugasan PIC dan pemantauan tindakan perbaikan.',
        },
      ],
      createdBy: actorUid,
      source: 'local',
    };
  });

  // 8. 70 Master APAR (D.mas) + Evakuasi, Titik Kumpul, Kontak & Simulasi Darurat
  const nextAparAssetId = createUniqueIdGenerator();
  const aparAssets: EmergencyRecord[] = (raw.mas || []).map((r, i) => {
    const bag = normalizeBagian(r.KELOMPOK_FORM || r.SUB_UNIT);
    const area = normalizeArea(r.KELOMPOK_FORM || r.SUB_UNIT);
    return {
      id: nextAparAssetId(`APAR-${r.KODE_APAR}`, 'APAR', i),
      tipe: 'Fasilitas Darurat',
      kodeAset: String(r.KODE_APAR || `APAR-${i + 1}`),
      nama: `APAR ${r.JENIS_APAR || 'Powder'} ${r.UKURAN_APAR || '3 KG'} — ${r.UNIT_KERJA || ''}`.slice(0, 155),
      kelompok: String(r.KELOMPOK_FORM || 'KANTOR PUSAT'),
      subUnit: String(r.SUB_UNIT || 'KANTOR PUSAT'),
      jenisApar: String(r.JENIS_APAR || 'Powder (ABC)'),
      ukuran: String(r.UKURAN_APAR || '3 KG'),
      volume: Number(r.VOLUME) || 1,
      satuan: String(r.SATUAN || 'tabung'),
      kodeBagian: bag.kodeBagian,
      kodeArea: area.kodeArea,
      namaArea: String(r.UNIT_KERJA || area.namaArea),
      detailLokasi: `${r.KELOMPOK_FORM || ''} / ${r.SUB_UNIT || ''} - ${r.UNIT_KERJA || ''}`.slice(0, 195),
      tanggal: clampDate(r.TGL_PENGISIAN, '2026-03-17'),
      tanggalKadaluarsa: '2027-03-17',
      kondisi: r.KODE_APAR === 'PTP-SPAM-TB-010' ? 'Perlu Perawatan' : 'Siap Pakai',
      createdBy: actorUid,
      source: 'local',
    };
  });

  const supplementaryEmergency: EmergencyRecord[] = [
    {
      id: 'EMRG-TK-001',
      tipe: 'Titik Kumpul & Evakuasi',
      kodeAset: 'TK-KP-01',
      nama: 'Titik Kumpul Utama & Jalur Evakuasi Kantor Pusat',
      kodeBagian: 'BG-02',
      kodeArea: 'AR-01',
      namaArea: 'Kantor Pusat PERUMDA Tirta Patriot',
      detailLokasi: 'Halaman Parkir Depan Gedung Utama (Area Terbuka Utara)',
      tanggal: '2026-03-01',
      kondisi: 'Siap Pakai',
      evaluasi: 'Rambu titik kumpul & jalur keluar darurat Lt.1-3 terbaca jelas.',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'EMRG-TK-002',
      tipe: 'Titik Kumpul & Evakuasi',
      kodeAset: 'TK-TB-01',
      nama: 'Titik Kumpul & Jalur Evakuasi IPA Teluk Buyung',
      kodeBagian: 'BG-07',
      kodeArea: 'AR-02',
      namaArea: 'IPA Bekasi Utara (Teluk Buyung)',
      detailLokasi: 'Lapangan Pos Keamanan Gerbang Utama (bebas arah angin gedung kimia)',
      tanggal: '2026-03-01',
      kondisi: 'Siap Pakai',
      evaluasi: 'Jalur evakuasi menjauhi area tangki klorin & panel distribusi.',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'EMRG-KNT-001',
      tipe: 'Kontak Darurat',
      kodeAset: 'KNT-DAMKAR-01',
      nama: 'Dinas Pemadam Kebakaran & Penyelamatan Kota Bekasi',
      kodeBagian: 'BG-02',
      kodeArea: 'AR-01',
      namaArea: 'Kantor Pusat PERUMDA Tirta Patriot',
      detailLokasi: 'Posko Damkar Kota Bekasi / Layanan 24 Jam',
      tanggal: '2026-01-05',
      kondisi: 'Siap Pakai',
      kontakNomor: '113 / (021) 8895-7805',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'EMRG-KNT-002',
      tipe: 'Kontak Darurat',
      kodeAset: 'KNT-IGD-01',
      nama: 'IGD RSUD dr. Chasbullah Abdulmadjid Kota Bekasi',
      kodeBagian: 'BG-03',
      kodeArea: 'AR-01',
      namaArea: 'Kantor Pusat PERUMDA Tirta Patriot',
      detailLokasi: 'Rujukan Kecelakaan Kerja & Paparan Bahan Kimia',
      tanggal: '2026-01-05',
      kondisi: 'Siap Pakai',
      kontakNomor: '119 / (021) 8841-005',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'EMRG-SIM-001',
      tipe: 'Simulasi Darurat',
      kodeAset: 'SIM-KEB-2026',
      nama: 'Simulasi Tanggap Darurat Kebakaran & Evakuasi Gedung Kantor Pusat',
      kodeBagian: 'BG-02',
      kodeArea: 'AR-01',
      namaArea: 'Kantor Pusat PERUMDA Tirta Patriot',
      detailLokasi: 'Seluruh Gedung Utama & Ruang Panel Kantor Pusat',
      tanggal: '2026-08-18',
      kondisi: 'Selesai',
      evaluasi: 'Waktu evakuasi seluruh pegawai 3 menit 45 detik. Penggunaan APAR efektif.',
      tindakLanjut: 'Penambahan lampu darurat di tangga darurat sayap timur.',
      createdBy: actorUid,
      source: 'local',
    },
  ];

  // 9. Starter HIRADC / IBPR Air Minum (Module D)
  const hiradcAssessments: HiradcAssessment[] = [
    {
      id: 'HIRADC-2026-001',
      nomorDokumen: 'HIRADC-PTP-001/2026',
      tanggal: '2026-01-15',
      kodeBagian: 'BG-07',
      namaBagian: 'Bagian Produksi',
      kodeArea: 'AR-02',
      namaArea: 'IPA Bekasi Utara (Teluk Buyung)',
      aktivitasPekerjaan: 'Pembubuhan & Penggantian Tabung Gas Klorin / Kaporit',
      sumberBahaya: 'Kebocoran gas klorin bertekanan & percikan bahan kimia korosif',
      kategoriBahaya: 'Bahan Kimia Berbahaya',
      risikoDampak: 'Iritasi saluran pernapasan akut, luka bakar kimia mata/kulit, keracunan gas',
      likelihood: 3,
      severity: 5,
      skorRisiko: 15,
      tingkatRisiko: 'High (Tinggi)',
      hierarkiPengendalian: 'Rekayasa Teknik',
      rencanaPengendalian: 'Pemasangan gas detector + alarm, exhaust scrubber ruang klorin, eyewash/safety shower <10m, respirator cartridge khusus gas asam.',
      residualLikelihood: 1,
      residualSeverity: 4,
      residualSkor: 4,
      residualTingkat: 'Low (Rendah)',
      picPengendalian: 'Raditya Dwi Saputra, S.P',
      targetEvaluasi: '2026-12-30',
      catatanEvaluasi: 'Detektor gas klorin terpasang dan diuji fungsi rutin tiap bulan.',
      status: 'Terkendali',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'HIRADC-2026-002',
      nomorDokumen: 'HIRADC-PTP-002/2026',
      tanggal: '2026-02-10',
      kodeBagian: 'BG-06',
      namaBagian: 'Bagian Distribusi',
      kodeArea: 'AR-25',
      namaArea: 'Unit NRW & Kebocoran Jaringan',
      aktivitasPekerjaan: 'Pekerjaan Penggalian & Perbaikan Pipa Transmisi di Tepi Jalan Raya',
      sumberBahaya: 'Lalu lintas kendaraan umum, longsoran galian tanah > 1,5m & utilitas kabel bawah tanah',
      kategoriBahaya: 'Lalu Lintas & Penggalian',
      risikoDampak: 'Tertabrak kendaraan melintas, tertimbun dinding galian, tersetrum kabel tanam',
      likelihood: 4,
      severity: 4,
      skorRisiko: 16,
      tingkatRisiko: 'Extreme (Kritis)',
      hierarkiPengendalian: 'Pengendalian Administratif',
      rencanaPengendalian: 'Wajib traffic cone, lampu rotary malam, shoring penahan dinding galian, SIKK/JSA sebelum gali, serta rompi reflektif & helm safety.',
      residualLikelihood: 2,
      residualSeverity: 3,
      residualSkor: 6,
      residualTingkat: 'Medium (Sedang)',
      picPengendalian: 'Chinara Abinawa, S.T.',
      targetEvaluasi: '2026-12-20',
      catatanEvaluasi: 'Pengawasan berkala dilakukan lewat Tool Box Meeting lapangan.',
      status: 'Aktif',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'HIRADC-2026-003',
      nomorDokumen: 'HIRADC-PTP-003/2026',
      tanggal: '2026-03-05',
      kodeBagian: 'BG-07',
      namaBagian: 'Bagian Produksi',
      kodeArea: 'AR-03',
      namaArea: 'IPA Rawa Tembaga',
      aktivitasPekerjaan: 'Pembersihan Bak Clarifier / Reservoir (Ruang Terbatas) & Perawatan Pompa',
      sumberBahaya: 'Atmosfer kekurangan oksigen (<19,5%), mesin pompa berputar & panel listrik tegangan menengah',
      kategoriBahaya: 'Ruang Terbatas, Mesin Berputar & Listrik',
      risikoDampak: 'Asfiksia di ruang terbatas, terjepit kopling berputar, tersengat listrik',
      likelihood: 3,
      severity: 5,
      skorRisiko: 15,
      tingkatRisiko: 'High (Tinggi)',
      hierarkiPengendalian: 'Rekayasa Teknik',
      rencanaPengendalian: 'Penerapan LOTO wajib pada MCC pompa, pengukuran gas O2/H2S/CO sebelum masuk bak, blower ventilasi paksa & petugas standby luar bak.',
      residualLikelihood: 1,
      residualSeverity: 4,
      residualSkor: 4,
      residualTingkat: 'Low (Rendah)',
      picPengendalian: 'Erix Trihartanto, SH.',
      targetEvaluasi: '2026-12-25',
      status: 'Terkendali',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'HIRADC-2026-004',
      nomorDokumen: 'HIRADC-PTP-004/2026',
      tanggal: '2026-04-12',
      kodeBagian: 'BG-07',
      namaBagian: 'Bagian Produksi',
      kodeArea: 'AR-24',
      namaArea: 'Laboratorium Kualitas Air',
      aktivitasPekerjaan: 'Pengujian Parameter Mikrobiologi & Kimia Kualitas Air',
      sumberBahaya: 'Paparan reagen asam/basa, pecahan alat gelas, postur kerja statis mikroskop/komputer',
      kategoriBahaya: 'Bahan Kimia & Ergonomi',
      risikoDampak: 'Terpapar uap reagen di lemari asam, luka sayat kaca, nyeri muskuloskeletal',
      likelihood: 3,
      severity: 3,
      skorRisiko: 9,
      tingkatRisiko: 'Medium (Sedang)',
      hierarkiPengendalian: 'Alat Pelindung Diri (APD)',
      rencanaPengendalian: 'Pengoperasian Fume Hood saat pencampuran asam, wajib jas lab + sarung tangan nitril + goggles, serta peregangan ergonomi tiap 2 jam.',
      residualLikelihood: 1,
      residualSeverity: 2,
      residualSkor: 2,
      residualTingkat: 'Low (Rendah)',
      picPengendalian: 'Nurul Aini S.T.Kes',
      targetEvaluasi: '2026-12-30',
      status: 'Terkendali',
      createdBy: actorUid,
      source: 'local',
    },
  ];

  // 10. Starter Dokumen SMK3 (Module F)
  const smk3Documents: Smk3Document[] = [
    {
      id: 'DOC-SMK3-001',
      kodeDokumen: 'KEB-PTP-K3-001',
      judul: 'Kebijakan Keselamatan dan Kesehatan Kerja (K3) Perumda Air Minum Tirta Patriot',
      kategori: 'Kebijakan K3',
      revisi: 'Rev.02',
      tanggalTerbit: '2026-01-02',
      masaBerlaku: '2029-01-02',
      periodePenyimpanan: '5 Tahun',
      distribusiUnit: 'Seluruh Bagian, IPA/WTP, Kantor Cabang Zona 1-6',
      statusDokumen: 'Berlaku',
      ringkasan: 'Komitmen Direksi dalam penerapan SMK3 sesuai PP No. 50 Tahun 2012 & ISO 45001:2018 menuju Zero Accident.',
      penanggungJawab: 'Direktur Utama / Ketua Tim K3',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'DOC-SMK3-002',
      kodeDokumen: 'SOP-PTP-K3-005',
      judul: 'SOP Identifikasi Bahaya, Penilaian & Pengendalian Risiko (HIRADC / IBPR)',
      kategori: 'SOP K3',
      revisi: 'Rev.01',
      tanggalTerbit: '2026-01-10',
      masaBerlaku: '2028-01-10',
      periodePenyimpanan: '5 Tahun',
      distribusiUnit: 'Tim K3, Bagian Produksi, Bagian Distribusi, Bagian Perencanaan Teknik',
      statusDokumen: 'Berlaku',
      ringkasan: 'Tata cara penyusunan matriks risiko 5x5 dan penentuan hierarki pengendalian di area IPA, jaringan & kantor.',
      penanggungJawab: 'Raditya Dwi Saputra, S.P',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'DOC-SMK3-003',
      kodeDokumen: 'IK-PTP-K3-012',
      judul: 'Instruksi Kerja Isolasi Energi (LOTO) & Keselamatan Ruang Terbatas (Confined Space)',
      kategori: 'Instruksi Kerja',
      revisi: 'Rev.01',
      tanggalTerbit: '2026-02-01',
      masaBerlaku: '2028-02-01',
      periodePenyimpanan: '5 Tahun',
      distribusiUnit: 'Mekanikal Elektrikal, Produksi IPA/WTP, Distribusi',
      statusDokumen: 'Berlaku',
      ringkasan: 'Langkah penguncian MCC pompa & pengecekan kadar gas oksigen sebelum memasuki bak reservoir atau chamber valve.',
      penanggungJawab: 'Chinara Abinawa, S.T.',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'DOC-SMK3-004',
      kodeDokumen: 'FORM-PTP-K3-007.1',
      judul: 'Formulir Checklist Inspeksi Berkala APAR & Fasilitas Tanggap Darurat',
      kategori: 'Formulir',
      revisi: 'Rev.03',
      tanggalTerbit: '2026-03-17',
      masaBerlaku: '2028-03-17',
      periodePenyimpanan: '3 Tahun',
      distribusiUnit: 'Seluruh Unit Kerja & Area IPA/WTP',
      statusDokumen: 'Berlaku',
      ringkasan: 'Formulir pemeriksaan bulanan tekanan manometer, pin segel, selang nozzle, dan tabung APAR.',
      penanggungJawab: 'Erix Trihartanto, SH.',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'DOC-SMK3-005',
      kodeDokumen: 'REK-PTP-K3-2026',
      judul: 'Rekaman Mutu Laporan Bulanan Kinerja K3 & Evaluasi Audit Internal SMK3 2026',
      kategori: 'Rekaman Mutu',
      revisi: 'Rev.00',
      tanggalTerbit: '2026-11-20',
      masaBerlaku: '2031-11-20',
      periodePenyimpanan: '5 Tahun',
      distribusiUnit: 'Direksi, Dewan Pengawas, SPI, Tim K3',
      statusDokumen: 'Berlaku',
      ringkasan: 'Kumpulan rekaman jam kerja aman, FR, SR, hasil inspeksi bulanan & tindak lanjut temuan K3.',
      penanggungJawab: 'Ailsa Salwa Ri Cahya, S.T.',
      createdBy: actorUid,
      source: 'local',
    },
  ];

  // 11. Starter Audit Internal SMK3 (Module I)
  const internalAudits: InternalAuditRecord[] = [
    {
      id: 'AUD-PP50-2026-01',
      nomorAudit: 'AUD/PTP/PP50/2026/01',
      standar: 'PP No. 50 Tahun 2012',
      tanggal: '2026-10-15',
      kodeBagian: 'BG-07',
      namaBagian: 'Bagian Produksi',
      auditor: 'Raditya Dwi Saputra, S.P',
      auditee: 'Kepala Unit Produksi & IPA Teluk Buyung',
      skorKepatuhan: 90,
      jumlahSesuai: 18,
      jumlahMinor: 2,
      jumlahMajor: 0,
      jumlahOfi: 0,
      ringkasanTemuan:
        '2 ketidaksesuaian minor terkait pengisian formulir kartu inspeksi APAR ruang kimia (FORM-PTP-K3-007.1) dan pembaruan LDKB/MSDS PAC cair.',
      tindakanKorektif:
        'Pembaharuan kartu inspeksi bulanan APAR PTP-SPAM-TB-010 serta penempatan binder MSDS tahan air di gudang kimia IPA Teluk Buyung.',
      evaluasiEfektivitas:
        'Efektif; pada verifikasi lapangan Oktober–November 2026 seluruh APAR Teluk Buyung berstatus Siap Pakai dan binder MSDS telah terpasang.',
      catatanGapAnalysis:
        'Pemenuhan regulasi PP No. 50/2012 mencapai 94% sedangkan ketentuan internal 80% karena kedisiplinan pengisian FORM-PTP-K3-007.1.',
      statusAudit: 'Selesai',
      checklistAudit: PP50_AUDIT_TEMPLATE.map((item) => {
        const isFormIssue = item.klausul === 'FORM-PTP-K3-007.1';
        const isMsdsIssue = item.klausul === '9.3.1';
        return {
          ...item,
          hasil: isFormIssue || isMsdsIssue ? 'Minor' : 'Sesuai',
          buktiObjektif: isFormIssue
            ? 'Sampling kartu inspeksi APAR ruang kimia bulan September 2026 ditemukan 1 kolom tanda tangan terlewat'
            : isMsdsIssue
              ? 'Binder MSDS PAC di rak gudang bahan kimia IPA Teluk Buyung edisi lama dan sebagian lembap'
              : 'Dokumen SMK3, catatan lapangan, dan wawancara petugas produksi terverifikasi sesuai',
          catatan: isFormIssue
            ? 'Perlu digitalisasi inspeksi APAR via QR & FORM-PTP-K3-007.1'
            : isMsdsIssue
              ? 'Ganti binder MSDS terlapisi plastik & lengkapi LDKB Klorin/PAC mutakhir'
              : 'Memenuhi persyaratan PP No. 50 Tahun 2012',
          temuan: isFormIssue
            ? 'Pengisian FORM-PTP-K3-007.1 ruang kimia belum konsisten tertanda setiap periode bulan.'
            : isMsdsIssue
              ? 'Salinan LDKB/MSDS PAC di area penyimpanan bahan kimia perlu diperbarui dan dilaminasi.'
              : '',
          pic: isFormIssue || isMsdsIssue ? 'Kepala Unit Produksi & IPA Teluk Buyung' : '',
          tindakLanjut: isFormIssue
            ? 'Kalibrasi & inspeksi ulang APAR PTP-SPAM-TB-010 dengan unggah foto dokumentasi.'
            : isMsdsIssue
              ? 'Cetak ulang dan laminasi LDKB/MSDS Klorin dan PAC sesuai Kepmenaker KEP.187/MEN/1999.'
              : '',
          targetSelesai: isFormIssue || isMsdsIssue ? '2026-10-30' : '',
        };
      }),
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'AUD-ISO-2026-01',
      nomorAudit: 'AUD/PTP/ISO45001/2026/01',
      standar: 'ISO 45001:2018',
      tanggal: '2026-11-12',
      kodeBagian: 'BG-06',
      namaBagian: 'Bagian Distribusi',
      auditor: 'Nurul Aini S.T.Kes',
      auditee: 'Kepala Bagian Distribusi & Tim Lapangan',
      skorKepatuhan: 88.9,
      jumlahSesuai: 16,
      jumlahMinor: 1,
      jumlahMajor: 0,
      jumlahOfi: 1,
      ringkasanTemuan:
        '1 temuan minor pada konsistensi pelaporan daftar hadir Tool Box Meeting proyek perbaikan pipa zona serta 1 OFI pada pemutakhiran evaluasi kepatuhan regulasi APD (Klausul 9.1.2).',
      tindakanKorektif:
        'Digitalisasi pencatatan TBM langsung di modul Induksi & Pelatihan serta review daftar kepatuhan APD PER.08/MEN/VII/2010.',
      evaluasiEfektivitas: 'Sedang dipantau efektivitasnya pada siklus November-Desember 2026.',
      catatanGapAnalysis:
        'Gap utama berada pada bukti rekaman TBM lapangan kontraktor distribusi dan evaluasi berkala Klausul 9.1.2.',
      statusAudit: 'Verifikasi',
      checklistAudit: ISO45001_AUDIT_TEMPLATE.map((item) => {
        const isCompIssue = item.klausul === 'ISO 7.2';
        const isOfiReg = item.klausul === 'ISO 9.1.2';
        return {
          ...item,
          hasil: isCompIssue ? 'Minor' : isOfiReg ? 'OFI' : 'Sesuai',
          buktiObjektif: isCompIssue
            ? 'Rekaman daftar hadir TBM lapangan tim perbaikan kebocoran pipa sebagian belum disertai foto'
            : isOfiReg
              ? 'Evaluasi kepatuhan APD tim galian jalan raya terdokumentasi per kuartal namun belum terhubung ke jadwal kalibrasi detektor gas'
              : 'Implementasi klausul ISO 45001:2018 konsisten dan terdokumentasi',
          catatan: isCompIssue
            ? 'Wajib unggah bukti digital pada setiap sesi TBM sebelum penggalian pipa'
            : isOfiReg
              ? 'Integrasikan jadwal evaluasi kepatuhan regulasi K3 ke dalam dashboard triwulanan'
              : 'Sesuai persyaratan ISO 45001:2018',
          temuan: isCompIssue
            ? 'Bukti kehadiran Tool Box Meeting tim lapangan distribusi belum 100% terunggah.'
            : isOfiReg
              ? 'Peluang peningkatan integrasi matriks evaluasi kepatuhan regulasi PER.08/MEN/VII/2010 & kalibrasi alat ukur gas.'
              : '',
          pic: isCompIssue || isOfiReg ? 'Kepala Bagian Distribusi' : '',
          tindakLanjut: isCompIssue
            ? 'Terapkan absensi TBM digital wajib foto sebelum pekerjaan galian dimulai.'
            : isOfiReg
              ? 'Lengkapi checklist evaluasi kepatuhan hukum triwulan IV 2026.'
              : '',
          targetSelesai: isCompIssue || isOfiReg ? '2026-12-20' : '',
        };
      }),
      createdBy: actorUid,
      source: 'local',
    },
  ];

  // 12. Starter Rencana Investasi K3 (Terintegrasi IBPR/HIRADC)
  const investmentPlans: InvestmentPlan[] = [
    {
      id: 'INV-USL-2026-001',
      nomorUsulan: 'USL-K3-2026-001',
      tahunRencana: 2026,
      tanggalPengajuan: '2026-02-15',
      kodeBagian: 'BG-06',
      namaBagian: 'Bagian Distribusi',
      kodeArea: 'AR-25',
      namaArea: 'Unit NRW & Kebocoran Jaringan',
      namaProgram: 'Pengadaan Barikade Galian, Shoring Portable & Lampu Rotary Pekerjaan Pipa',
      kategoriInvestasi: 'Keselamatan Pekerjaan Distribusi & Galian',
      namaPengusul: 'Chinara Abinawa, S.T.',
      penanggungJawab: 'Kepala Bagian Distribusi',
      sumberKebutuhan: 'IBPR/HIRADC',
      hiradcIds: ['HIRADC-2026-002'],
      nomorIbprRefs: ['HIRADC-PTP-002/2026'],
      ibprSnapshots: [
        {
          hiradcId: 'HIRADC-2026-002',
          nomorDokumen: 'HIRADC-PTP-002/2026',
          namaBagian: 'Bagian Distribusi',
          namaArea: 'Unit NRW & Kebocoran Jaringan',
          aktivitasPekerjaan: 'Pekerjaan Penggalian & Perbaikan Pipa Transmisi di Tepi Jalan Raya',
          sumberBahaya: 'Lalu lintas kendaraan umum, longsoran galian tanah > 1,5m & utilitas kabel bawah tanah',
          risikoDampak: 'Tertabrak kendaraan melintas, tertimbun dinding galian, tersetrum kabel tanam',
          likelihood: 4,
          severity: 4,
          skorRisiko: 16,
          tingkatRisiko: 'Extreme (Kritis)',
          pengendalianEksisting: 'Wajib traffic cone, lampu rotary malam, shoring penahan dinding galian, SIKK/JSA sebelum gali, serta rompi reflektif & helm safety.',
          rekomendasiTambahan: 'Pengawasan berkala dilakukan lewat Tool Box Meeting lapangan.',
        },
      ],
      tingkatRisikoTerkait: 'Extreme (Kritis)',
      rincianRencana: [
        {
          namaBarang: 'Barikade Lipat Keselamatan Jalan (Safety Barrier PVC)',
          spesifikasiTeknis: 'Panjang 2,5m, reflektif 3M merah-putih, pemberat air',
          jumlah: 20,
          satuan: 'unit',
          estimasiHargaSatuan: 1150000,
          totalEstimasiBiaya: 23000000,
          sumberHarga: 'e-Katalog LKPP',
          targetWaktuPengadaan: '2026-06-30',
          prioritasKebutuhan: 'Kritis / Segera',
          keterangan: 'Untuk tim perbaikan pipa zona 1–6',
        },
        {
          namaBarang: 'Lampu Rotary LED Amber Tenaga Surya & Traffic Cone',
          spesifikasiTeknis: 'Traffic cone 75cm + lampu warning LED rechargeable',
          jumlah: 30,
          satuan: 'set',
          estimasiHargaSatuan: 450000,
          totalEstimasiBiaya: 13500000,
          sumberHarga: 'Survei Pasar / Vendor',
          targetWaktuPengadaan: '2026-06-30',
          prioritasKebutuhan: 'Tinggi',
          keterangan: 'Pekerjaan perbaikan kebocoran malam hari',
        },
      ],
      totalJumlahUnit: 50,
      totalEstimasiAnggaran: 36500000,
      anggaranDisetujui: 36500000,
      latarBelakang: 'Menindaklanjuti skor risiko Extreme (16) pada pekerjaan galian pipa distribusi di tepi jalan raya.',
      risikoDikendalikan: 'Tertabrak kendaraan umum dan tertimbun longsoran galian > 1,5 m.',
      manfaatDiharapkan: 'Zona kerja galian terlindungi standar lalu lintas dan mencegah kecelakaan fatal.',
      dampakTidakDilaksanakan: 'Potensi kecelakaan lalu lintas berat dan sanksi pengawasan ketenagakerjaan.',
      targetPenyelesaian: '2026-07-15',
      prioritasPengajuan: 'Kritis / Segera',
      statusPengajuan: 'Disetujui',
      catatanEvaluasi: 'Disetujui sesuai rekomendasi Tim K3 untuk segera direalisasikan.',
      dievaluasiOleh: 'Raditya Dwi Saputra, S.P',
      disetujuiOleh: 'Direktur Teknik / Penanggung Jawab K3',
      tanggalPersetujuan: '2026-03-10',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'INV-USL-2026-002',
      nomorUsulan: 'USL-K3-2026-002',
      tahunRencana: 2026,
      tanggalPengajuan: '2026-03-12',
      kodeBagian: 'BG-07',
      namaBagian: 'Bagian Produksi',
      kodeArea: 'AR-03',
      namaArea: 'IPA Rawa Tembaga',
      namaProgram: 'Pengadaan Multi-Gas Detector & Blower Ventilasi Confined Space',
      kategoriInvestasi: 'Peralatan Pemantauan & Pengukuran K3',
      namaPengusul: 'Erix Trihartanto, SH.',
      penanggungJawab: 'Kepala Bagian Produksi',
      sumberKebutuhan: 'IBPR/HIRADC',
      hiradcIds: ['HIRADC-2026-003'],
      nomorIbprRefs: ['HIRADC-PTP-003/2026'],
      ibprSnapshots: [
        {
          hiradcId: 'HIRADC-2026-003',
          nomorDokumen: 'HIRADC-PTP-003/2026',
          namaBagian: 'Bagian Produksi',
          namaArea: 'IPA Rawa Tembaga',
          aktivitasPekerjaan: 'Pembersihan Bak Clarifier / Reservoir (Ruang Terbatas) & Perawatan Pompa',
          sumberBahaya: 'Atmosfer kekurangan oksigen (<19,5%), mesin pompa berputar & panel listrik tegangan menengah',
          risikoDampak: 'Asfiksia di ruang terbatas, terjepit kopling berputar, tersengat listrik',
          likelihood: 3,
          severity: 5,
          skorRisiko: 15,
          tingkatRisiko: 'High (Tinggi)',
          pengendalianEksisting: 'Penerapan LOTO wajib pada MCC pompa, pengukuran gas O2/H2S/CO sebelum masuk bak, blower ventilasi paksa & petugas standby luar bak.',
          rekomendasiTambahan: 'Wajib alat ukur gas terkalibrasi sebelum penerbitan Izin Kerja Ruang Terbatas.',
        },
      ],
      tingkatRisikoTerkait: 'High (Tinggi)',
      rincianRencana: [
        {
          namaBarang: 'Portable 4-Gas Detector (O2, LEL, H2S, CO)',
          spesifikasiTeknis: 'Pump-aspirated + sertifikat kalibrasi KAN, IP67',
          jumlah: 2,
          satuan: 'unit',
          estimasiHargaSatuan: 12500000,
          totalEstimasiBiaya: 25000000,
          sumberHarga: 'Penawaran Vendor Resmi',
          targetWaktuPengadaan: '2026-05-15',
          prioritasKebutuhan: 'Kritis / Segera',
          keterangan: 'Untuk tim produksi IPA Rawa Tembaga & Teluk Buyung',
        },
        {
          namaBarang: 'Portable Confined Space Blower + Ducting 10m',
          spesifikasiTeknis: 'Diameter 300mm, 220V, selang fleksibel anti-statis',
          jumlah: 2,
          satuan: 'unit',
          estimasiHargaSatuan: 5500000,
          totalEstimasiBiaya: 11000000,
          sumberHarga: 'e-Katalog LKPP',
          targetWaktuPengadaan: '2026-05-15',
          prioritasKebutuhan: 'Tinggi',
          keterangan: 'Ventilasi paksa sebelum masuk bak reservoir',
        },
      ],
      totalJumlahUnit: 4,
      totalEstimasiAnggaran: 36000000,
      anggaranDisetujui: 36000000,
      latarBelakang: 'Aktivitas pengurasan bak clarifier & reservoir memiliki risiko tinggi kekurangan oksigen dan gas beracun.',
      risikoDikendalikan: 'Asfiksia dan keracunan gas di ruang terbatas.',
      manfaatDiharapkan: 'Memastikan kadar O2 aman (19,5%–23,5%) sebelum pekerja memasuki bak.',
      dampakTidakDilaksanakan: 'Pekerjaan pemeliharaan bak tertunda atau berisiko fatal bagi petugas.',
      targetPenyelesaian: '2026-05-30',
      prioritasPengajuan: 'Kritis / Segera',
      statusPengajuan: 'Direalisasikan',
      catatanEvaluasi: 'Sudah disetujui dan pengadaan telah selesai diserahterimakan.',
      dievaluasiOleh: 'Raditya Dwi Saputra, S.P',
      disetujuiOleh: 'Penanggung Jawab K3',
      tanggalPersetujuan: '2026-03-25',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'INV-USL-2027-001',
      nomorUsulan: 'USL-K3-2027-001',
      tahunRencana: 2027,
      tanggalPengajuan: '2026-11-18',
      kodeBagian: 'BG-07',
      namaBagian: 'Bagian Produksi',
      kodeArea: 'AR-02',
      namaArea: 'IPA Bekasi Utara (Teluk Buyung)',
      namaProgram: 'Penambahan Emergency Eyewash, Safety Shower & SCBA Ruang Klorin',
      kategoriInvestasi: 'Sarana Keselamatan IPA/WTP & Kimia',
      namaPengusul: 'Raditya Dwi Saputra, S.P',
      penanggungJawab: 'Kepala Bagian Produksi',
      sumberKebutuhan: 'IBPR/HIRADC',
      hiradcIds: ['HIRADC-2026-001'],
      nomorIbprRefs: ['HIRADC-PTP-001/2026'],
      ibprSnapshots: [
        {
          hiradcId: 'HIRADC-2026-001',
          nomorDokumen: 'HIRADC-PTP-001/2026',
          namaBagian: 'Bagian Produksi',
          namaArea: 'IPA Bekasi Utara (Teluk Buyung)',
          aktivitasPekerjaan: 'Pembubuhan Gas Klorin & Penanganan Bahan Kimia IPA',
          sumberBahaya: 'Kebocoran tabung gas klorin (Cl2) dan percikan larutan PAC/kaporit',
          risikoDampak: 'Iritasi saluran napas akut, keracunan gas, luka bakar kimia pada mata/kulit',
          likelihood: 4,
          severity: 4,
          skorRisiko: 16,
          tingkatRisiko: 'Extreme (Kritis)',
          pengendalianEksisting: 'Detektor gas klorin otomatis, Emergency Eyewash & Safety Shower, SCBA standby, masker respirator kimia & LDKB/MSDS.',
          rekomendasiTambahan: 'Detektor gas klorin terpasang dan diuji fungsi rutin tiap bulan.',
        },
      ],
      tingkatRisikoTerkait: 'Extreme (Kritis)',
      rincianRencana: [
        {
          namaBarang: 'Combination Emergency Safety Shower & Eyewash Stainless Steel',
          spesifikasiTeknis: 'SUS 304 anti-korosi, standar ANSI Z358.1',
          jumlah: 2,
          satuan: 'unit',
          estimasiHargaSatuan: 9500000,
          totalEstimasiBiaya: 19000000,
          sumberHarga: 'e-Katalog LKPP',
          targetWaktuPengadaan: '2027-02-28',
          prioritasKebutuhan: 'Tinggi',
          keterangan: 'Backup ruang pembubuhan klorin dan gudang B3',
        },
        {
          namaBarang: 'Self-Contained Breathing Apparatus (SCBA) 6,8L Carbon',
          spesifikasiTeknis: 'Tekanan 300 bar, sertifikat EN 137',
          jumlah: 2,
          satuan: 'set',
          estimasiHargaSatuan: 21500000,
          totalEstimasiBiaya: 43000000,
          sumberHarga: 'Penawaran Vendor K3',
          targetWaktuPengadaan: '2027-03-31',
          prioritasKebutuhan: 'Kritis / Segera',
          keterangan: 'Kesiapsiagaan tanggap darurat kebocoran gas klorin',
        },
      ],
      totalJumlahUnit: 4,
      totalEstimasiAnggaran: 62000000,
      anggaranDisetujui: 0,
      latarBelakang: 'Pembaruan peralatan tanggap darurat kebocoran gas klorin dan bahan kimia koagulan di IPA Bekasi Utara.',
      risikoDikendalikan: 'Paparan gas klorin beracun dan luka bakar kimia pada mata/kulit operator.',
      manfaatDiharapkan: 'Waktu respon pertolongan pertama < 10 detik dan perlindungan pernapasan maksimal saat darurat.',
      dampakTidakDilaksanakan: 'Keterlambatan penanggulangan kebocoran klorin dan risiko cedera berat operator.',
      targetPenyelesaian: '2027-04-30',
      prioritasPengajuan: 'Tinggi',
      statusPengajuan: 'Direkomendasikan',
      catatanEvaluasi: 'Direkomendasikan Ketua Tim K3 masuk RKAP K3 Tahun Anggaran 2027.',
      dievaluasiOleh: 'Raditya Dwi Saputra, S.P',
      createdBy: actorUid,
      source: 'local',
    },
  ];

  // 13. Starter Realisasi Investasi K3
  const investmentRealizations: InvestmentRealization[] = [
    {
      id: 'INV-REAL-2026-001',
      nomorTransaksi: 'REAL-K3-2026-001',
      tahunAnggaran: 2026,
      tanggalTransaksi: '2026-05-18',
      kodeBagian: 'BG-07',
      namaBagian: 'Bagian Produksi',
      kodeArea: 'AR-03',
      namaArea: 'IPA Rawa Tembaga',
      namaProgram: 'Pengadaan Multi-Gas Detector & Blower Ventilasi Confined Space',
      kategoriInvestasi: 'Peralatan Pemantauan & Pengukuran K3',
      penanggungJawab: 'Kepala Bagian Produksi',
      rencanaId: 'INV-USL-2026-002',
      nomorUsulanRef: 'USL-K3-2026-002',
      hiradcIds: ['HIRADC-2026-003'],
      nomorIbprRefs: ['HIRADC-PTP-003/2026'],
      anggaranDisetujuiRef: 36000000,
      jumlahDirencanakanRef: 4,
      rincianBarang: [
        {
          namaBarang: 'Portable 4-Gas Detector (O2, LEL, H2S, CO)',
          spesifikasi: 'Pump-aspirated + sertifikat kalibrasi KAN, IP67',
          jumlah: 2,
          satuan: 'unit',
          hargaSatuan: 11200000,
          subtotal: 22400000,
          pajakPersen: 11,
          pajakNominal: 2464000,
          totalBiaya: 24864000,
        },
        {
          namaBarang: 'Portable Confined Space Blower + Ducting 10m',
          spesifikasi: 'Diameter 300mm, 220V, selang fleksibel anti-statis',
          jumlah: 2,
          satuan: 'unit',
          hargaSatuan: 4800000,
          subtotal: 9600000,
          pajakPersen: 11,
          pajakNominal: 1056000,
          totalBiaya: 10656000,
        },
      ],
      subtotalTransaksi: 32000000,
      totalPajak: 3520000,
      biayaTambahan: 0,
      totalTransaksi: 35520000,
      sumberAnggaran: 'RKAP Investasi K3 2026',
      nomorPoSpk: 'SPK/PTP/K3/2026/041',
      namaPenyedia: 'PT Wahana Safety Nusantara',
      nomorInvoice: 'INV-WSN-260518',
      nilaiKomitmenPengadaan: 35520000,
      nilaiBarangDiterima: 35520000,
      nilaiPembayaran: 35520000,
      tanggalPembayaran: '2026-05-25',
      statusPembayaran: 'Lunas',
      statusPenerimaan: 'Diterima Lengkap (BAST)',
      dokumenDigital: [],
      statusTransaksi: 'Terverifikasi',
      keteranganRealisasi: 'Pengadaan selesai sesuai spesifikasi teknis, telah diterima lengkap dengan sertifikat kalibrasi.',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'INV-REAL-2026-002',
      nomorTransaksi: 'REAL-K3-2026-002',
      tahunAnggaran: 2026,
      tanggalTransaksi: '2026-04-08',
      kodeBagian: 'BG-02',
      namaBagian: 'Bagian Umum',
      kodeArea: 'AR-01',
      namaArea: 'Kantor Pusat PERUMDA Tirta Patriot',
      namaProgram: 'Pengadaan APD Rutin Semester I (Helm, Sepatu Safety, Rompi & Sarung Tangan)',
      kategoriInvestasi: 'Pengadaan APD',
      penanggungJawab: 'Raditya Dwi Saputra, S.P',
      rincianBarang: [
        {
          namaBarang: 'Safety Helmet Standar SNI/ANSI + Chin Strap',
          spesifikasi: 'ABS High Impact warna putih/kuning/biru',
          jumlah: 35,
          satuan: 'unit',
          hargaSatuan: 145000,
          subtotal: 5075000,
          pajakPersen: 11,
          pajakNominal: 558250,
          totalBiaya: 5633250,
        },
        {
          namaBarang: 'Sepatu Safety Boot Kulit Steel Toe Cap',
          spesifikasi: 'Anti-slip, tahan minyak & bahan kimia ringan',
          jumlah: 25,
          satuan: 'pasang',
          hargaSatuan: 420000,
          subtotal: 10500000,
          pajakPersen: 11,
          pajakNominal: 1155000,
          totalBiaya: 11655000,
        },
        {
          namaBarang: 'Rompi Safety Reflektif & Sarung Tangan Nitril Kimia',
          spesifikasi: 'Visibilitas tinggi strip 3M + sarung tangan tahan kimia',
          jumlah: 40,
          satuan: 'set',
          hargaSatuan: 110000,
          subtotal: 4400000,
          pajakPersen: 11,
          pajakNominal: 484000,
          totalBiaya: 4884000,
        },
      ],
      subtotalTransaksi: 19975000,
      totalPajak: 2197250,
      biayaTambahan: 250000,
      totalTransaksi: 22422250,
      sumberAnggaran: 'RKAP Biaya Operasional K3 2026',
      nomorPoSpk: 'PO/PTP/UMM/2026/118',
      namaPenyedia: 'CV Mitra Keselamatan Kerja',
      nomorInvoice: 'INV-MKK-2026-089',
      nilaiKomitmenPengadaan: 22422250,
      nilaiBarangDiterima: 22422250,
      nilaiPembayaran: 22422250,
      tanggalPembayaran: '2026-04-16',
      statusPembayaran: 'Lunas',
      statusPenerimaan: 'Diterima Lengkap (BAST)',
      dokumenDigital: [],
      statusTransaksi: 'Terverifikasi',
      keteranganRealisasi: 'APD didistribusikan ke petugas IPA, laboratorium, dan tim perbaikan jaringan.',
      createdBy: actorUid,
      source: 'local',
    },
    {
      id: 'INV-REAL-2026-003',
      nomorTransaksi: 'REAL-K3-2026-003',
      tahunAnggaran: 2026,
      tanggalTransaksi: '2026-07-22',
      kodeBagian: 'BG-02',
      namaBagian: 'Bagian Umum',
      kodeArea: 'AR-02',
      namaArea: 'IPA Bekasi Utara (Teluk Buyung)',
      namaProgram: 'Pengisian Ulang APAR & Penggantian Nozzle/Manometer Unit Darurat',
      kategoriInvestasi: 'Peralatan Tanggap Darurat & APAR',
      penanggungJawab: 'Erix Trihartanto, SH.',
      rincianBarang: [
        {
          namaBarang: 'Refill Media APAR Powder ABC 3 Kg & 6 Kg + Uji Tekan',
          spesifikasi: 'Termasuk penggantian manometer dan segel pin pengaman',
          jumlah: 24,
          satuan: 'tabung',
          hargaSatuan: 275000,
          subtotal: 6600000,
          pajakPersen: 11,
          pajakNominal: 726000,
          totalBiaya: 7326000,
        },
        {
          namaBarang: 'Kotak P3K Tipe B & Isi Ulang Paket Darurat Lapangan',
          spesifikasi: 'Sesuai Permenakertrans No. PER.15/MEN/VIII/2008',
          jumlah: 10,
          satuan: 'paket',
          hargaSatuan: 485000,
          subtotal: 4850000,
          pajakPersen: 11,
          pajakNominal: 533500,
          totalBiaya: 5383500,
        },
      ],
      subtotalTransaksi: 11450000,
      totalPajak: 1259500,
      biayaTambahan: 0,
      totalTransaksi: 12709500,
      sumberAnggaran: 'Biaya Pemeliharaan Sarana K3',
      nomorPoSpk: 'SPK/PTP/K3/2026/087',
      namaPenyedia: 'PT Proteksi Api Mandiri',
      nomorInvoice: 'INV-PAM-260722',
      nilaiKomitmenPengadaan: 12709500,
      nilaiBarangDiterima: 12709500,
      nilaiPembayaran: 12709500,
      tanggalPembayaran: '2026-07-29',
      statusPembayaran: 'Lunas',
      statusPenerimaan: 'Diterima Lengkap (BAST)',
      dokumenDigital: [],
      statusTransaksi: 'Terverifikasi',
      keteranganRealisasi: 'Seluruh unit APAR hasil temuan inspeksi Triwulan II telah direfill dan berstatus Siap Pakai.',
      createdBy: actorUid,
      source: 'local',
    },
  ];

  return {
    inspections,
    aparInspections,
    incidents,
    activities,
    workHours,
    ppeRecords,
    correctiveActions,
    emergencyRecords: [...aparAssets, ...supplementaryEmergency],
    hiradcAssessments,
    smk3Documents,
    internalAudits,
    investmentPlans,
    investmentRealizations,
  };
}
