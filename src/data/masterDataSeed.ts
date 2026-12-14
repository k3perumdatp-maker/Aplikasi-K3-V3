import type {
  AuditChecklistItem,
  CustomMasterRecord,
  InternalAuditRecord,
  MasterDataBundle,
} from '../types/k3';

export const DEFAULT_MASTER_DATA: MasterDataBundle = {
  bagian: [
    { kodeBagian: 'BG-01', namaBagian: 'Bagian Sekretaris Perusahaan' },
    { kodeBagian: 'BG-02', namaBagian: 'Bagian Umum' },
    { kodeBagian: 'BG-03', namaBagian: 'Bagian SDM' },
    { kodeBagian: 'BG-04', namaBagian: 'Bagian Keuangan' },
    { kodeBagian: 'BG-05', namaBagian: 'Bagian Perencanaan Teknik' },
    { kodeBagian: 'BG-06', namaBagian: 'Bagian Distribusi' },
    { kodeBagian: 'BG-07', namaBagian: 'Bagian Produksi' },
    { kodeBagian: 'BG-08', namaBagian: 'Bagian SPI' },
    { kodeBagian: 'BG-09', namaBagian: 'Bagian IPMR' },
    { kodeBagian: 'BG-10', namaBagian: 'Bagian Pelayanan Zona 1' },
    { kodeBagian: 'BG-11', namaBagian: 'Bagian Pelayanan Zona 2' },
    { kodeBagian: 'BG-12', namaBagian: 'Bagian Pelayanan Zona 3' },
    { kodeBagian: 'BG-13', namaBagian: 'Bagian Pelayanan Zona 4' },
    { kodeBagian: 'BG-14', namaBagian: 'Bagian Pelayanan Zona 5' },
    { kodeBagian: 'BG-15', namaBagian: 'Bagian Pelayanan Zona 6' },
    { kodeBagian: 'BG-16', namaBagian: 'PPK' },
  ],
  area: [
    { kodeArea: 'AR-01', namaArea: 'Kantor Pusat PERUMDA Tirta Patriot', zona: 'Gedung Utama' },
    { kodeArea: 'AR-02', namaArea: 'IPA Bekasi Utara (Teluk Buyung)', zona: 'IPA/WTP' },
    { kodeArea: 'AR-03', namaArea: 'IPA Rawa Tembaga', zona: 'IPA/WTP' },
    { kodeArea: 'AR-04', namaArea: 'IPA Pondok Ungu', zona: 'IPA/WTP' },
    { kodeArea: 'AR-05', namaArea: 'IPA Bekasi Kota', zona: 'IPA/WTP' },
    { kodeArea: 'AR-06', namaArea: 'IPA Rawa Lumbu', zona: 'IPA/WTP & Distribusi' },
    { kodeArea: 'AR-07', namaArea: 'IPA Kemang Pratama', zona: 'IPA/WTP & Sarpras' },
    { kodeArea: 'AR-08', namaArea: 'Sumur Dalam Vida Bumi Pala', zona: 'Logistik & Produksi' },
    { kodeArea: 'AR-09', namaArea: 'Sumur Dalam Vida Bumi Wedari', zona: 'Mekanikal & Teknik' },
    { kodeArea: 'AR-10', namaArea: 'Off Take Jatibening', zona: 'Pengolahan Air' },
    { kodeArea: 'AR-11', namaArea: 'Kantor Cabang Pelayanan Zona 1 (Wisma Asri)', zona: 'Pelayanan & Lapangan' },
    { kodeArea: 'AR-12', namaArea: 'Kantor Cabang Pelayanan Zona 2 (KP2)', zona: 'Pelayanan' },
    { kodeArea: 'AR-13', namaArea: 'Kantor Cabang Pelayanan Zona 3 (KP 2)', zona: 'Pelayanan' },
    { kodeArea: 'AR-14', namaArea: 'Kantor Cabang Pelayanan Zona 4 (Rawalumbu)', zona: 'Pelayanan' },
    { kodeArea: 'AR-15', namaArea: 'Kantor Cabang Pelayanan Zona 5 (Bekasi Kota)', zona: 'Pelayanan' },
    { kodeArea: 'AR-16', namaArea: 'Kantor Cabang Pelayanan Zona 6 (Pondok Ungu)', zona: 'Pelayanan' },
    { kodeArea: 'AR-17', namaArea: 'Kantor Cabang Pelayanan Zona 5 (Setia Mekar)', zona: 'Pelayanan' },
    { kodeArea: 'AR-18', namaArea: 'Kantor Cabang Pelayanan Zona 2 (Puri Gading)', zona: 'Pelayanan' },
    { kodeArea: 'AR-19', namaArea: 'Kantor Cabang Pelayanan Zona 4 (Vida Bumi Pala)', zona: 'Pelayanan' },
    { kodeArea: 'AR-20', namaArea: 'Kantor Cabang Pelayanan Zona 2 (Jati Sari)', zona: 'Pelayanan' },
    { kodeArea: 'AR-21', namaArea: 'Intake Kalimalang/Islamic Center', zona: 'Pengolahan Air' },
    { kodeArea: 'AR-22', namaArea: 'Gudang Material & Bahan Kimia', zona: 'Gudang' },
    { kodeArea: 'AR-23', namaArea: 'Bengkel Meter & Workshop Pemeliharaan', zona: 'Bengkel Meter' },
    { kodeArea: 'AR-24', namaArea: 'Laboratorium Kualitas Air', zona: 'Laboratorium' },
    { kodeArea: 'AR-25', namaArea: 'Unit NRW & Kebocoran Jaringan', zona: 'NRW' },
    { kodeArea: 'AR-26', namaArea: 'Pool Kendaraan Operasional & Tangki Air', zona: 'Distribusi' },
  ],
  pekerja: [
    { idPekerja: 'PK-001', namaPekerja: 'Raditya Dwi Saputra, S.P', jabatan: 'Ketua Tim K3 / Ahli K3 Umum', statusInspektor: 'Ya' },
    { idPekerja: 'PK-002', namaPekerja: 'Erix Trihartanto, SH.', jabatan: 'Sekretaris Tim K3', statusInspektor: 'Ya' },
    { idPekerja: 'PK-003', namaPekerja: 'Chinara Abinawa, S.T.', jabatan: 'Koordinator Operator K3', statusInspektor: 'Ya' },
    { idPekerja: 'PK-004', namaPekerja: 'Ailsa Salwa Ri Cahya, S.T.', jabatan: 'Admin K3', statusInspektor: 'Tidak' },
    { idPekerja: 'PK-005', namaPekerja: 'Nurul Aini S.T.Kes', jabatan: 'Koordinator Safety Representatif', statusInspektor: 'Ya' },
  ],
  formInspeksi: [
    { kodeForm: 'FORM-PTP-K3-007.1', jenisInspeksi: 'Inspeksi APAR', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-007.3', jenisInspeksi: 'Inspeksi Kebersihan 5R', frekuensi: 'Mingguan/Bulanan' },
    { kodeForm: 'FORM-PTP-K3-007.5', jenisInspeksi: 'Inspeksi Kondisi Alat Kerja', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-007.9', jenisInspeksi: 'Inspeksi Ergonomi', frekuensi: 'Triwulan/Bulanan' },
    { kodeForm: 'FORM-PTP-K3-007.11', jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', frekuensi: 'Semester/Bulanan' },
    { kodeForm: 'FORM-PTP-K3-010.1', jenisInspeksi: 'Inspeksi APD', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-012.1', jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', frekuensi: 'Harian/Bulanan' },
    { kodeForm: 'FORM-PTP-K3-015.1', jenisInspeksi: 'Inspeksi Area IPA/WTP', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-016.1', jenisInspeksi: 'Inspeksi Mekanikal dan Elektrikal', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-017.1', jenisInspeksi: 'Inspeksi Laboratorium', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-018.1', jenisInspeksi: 'Inspeksi Distribusi', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-028.1', jenisInspeksi: 'Inspeksi Kotak P3K', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-030.1', jenisInspeksi: 'Inspeksi Kelistrikan', frekuensi: 'Bulanan' },
    { kodeForm: 'FORM-PTP-K3-031.1', jenisInspeksi: 'Inspeksi Gedung', frekuensi: 'Bulanan/Triwulan' },
  ],
  checklistItems: [
    // Inspeksi APAR
    { jenisInspeksi: 'Inspeksi APAR', noItem: 1, itemPemeriksaan: 'Tekanan (Jarum Hijau)', standarKriteria: 'Jarum manometer berada pada area hijau' },
    { jenisInspeksi: 'Inspeksi APAR', noItem: 2, itemPemeriksaan: 'Segel / Pin Pengaman', standarKriteria: 'Pin terpasang utuh dan segel tidak putus' },
    { jenisInspeksi: 'Inspeksi APAR', noItem: 3, itemPemeriksaan: 'Selang / Nozzle', standarKriteria: 'Selang lentur, tidak retak/tersumbat, nozzle bersih' },
    { jenisInspeksi: 'Inspeksi APAR', noItem: 4, itemPemeriksaan: 'Tabung (Karat / Penyok)', standarKriteria: 'Tabung bersih, tidak berkarat parah atau penyok' },
    { jenisInspeksi: 'Inspeksi APAR', noItem: 5, itemPemeriksaan: 'Tag / Masa Berlaku', standarKriteria: 'Kartu inspeksi terpasang dan media belum kedaluwarsa' },
    { jenisInspeksi: 'Inspeksi APAR', noItem: 6, itemPemeriksaan: 'Akses & Tanda APAR', standarKriteria: 'Tidak terhalang barang, tinggi sesuai, rambu terlihat jelas' },
    // Inspeksi Kebersihan 5R
    { jenisInspeksi: 'Inspeksi Kebersihan 5R', noItem: 1, itemPemeriksaan: 'Ringkas (Seiri)', standarKriteria: 'Tidak ada barang tidak terpakai menumpuk di area kerja' },
    { jenisInspeksi: 'Inspeksi Kebersihan 5R', noItem: 2, itemPemeriksaan: 'Rapi (Seiton)', standarKriteria: 'Barang & dokumen tertata pada tempat berlabel jelas' },
    { jenisInspeksi: 'Inspeksi Kebersihan 5R', noItem: 3, itemPemeriksaan: 'Resik (Seiso)', standarKriteria: 'Lantai, meja, mesin, dan area kerja bersih dari sampah/debu' },
    { jenisInspeksi: 'Inspeksi Kebersihan 5R', noItem: 4, itemPemeriksaan: 'Rawat (Seiketsu)', standarKriteria: 'Standar kebersihan & kerapian terjaga konsisten' },
    { jenisInspeksi: 'Inspeksi Kebersihan 5R', noItem: 5, itemPemeriksaan: 'Rajin (Shitsuke)', standarKriteria: 'Pekerja disiplin mematuhi aturan 5R tanpa pengawasan' },
    // Inspeksi Kondisi Alat Kerja
    { jenisInspeksi: 'Inspeksi Kondisi Alat Kerja', noItem: 1, itemPemeriksaan: 'Kondisi Fisik Alat', standarKriteria: 'Tidak retak, patah, aus berlebih, atau berkarat' },
    { jenisInspeksi: 'Inspeksi Kondisi Alat Kerja', noItem: 2, itemPemeriksaan: 'Fungsi Operasional Alat', standarKriteria: 'Berfungsi normal sesuai spesifikasi kerja' },
    { jenisInspeksi: 'Inspeksi Kondisi Alat Kerja', noItem: 3, itemPemeriksaan: 'Pengaman / Machine Guard', standarKriteria: 'Pelindung bagian berputar/tajam terpasang kokoh' },
    { jenisInspeksi: 'Inspeksi Kondisi Alat Kerja', noItem: 4, itemPemeriksaan: 'Label Kelayakan / Tagging', standarKriteria: 'Memiliki stiker/tag laik pakai yang masih berlaku' },
    // Inspeksi Ergonomi
    { jenisInspeksi: 'Inspeksi Ergonomi', noItem: 1, itemPemeriksaan: 'Postur Kerja', standarKriteria: 'Posisi punggung, leher, dan bahu netral tidak membungkuk' },
    { jenisInspeksi: 'Inspeksi Ergonomi', noItem: 2, itemPemeriksaan: 'Posisi Kursi dan Meja', standarKriteria: 'Tinggi kursi/meja ergonomis, kaki menapak lantai' },
    { jenisInspeksi: 'Inspeksi Ergonomi', noItem: 3, itemPemeriksaan: 'Posisi Layar Monitor', standarKriteria: 'Sejajar pandangan mata dengan jarak 50-70 cm' },
    { jenisInspeksi: 'Inspeksi Ergonomi', noItem: 4, itemPemeriksaan: 'Manual Handling / Angkat Beban', standarKriteria: 'Menggunakan teknik angkat aman / alat bantu angkut' },
    { jenisInspeksi: 'Inspeksi Ergonomi', noItem: 5, itemPemeriksaan: 'Gerakan Berulang', standarKriteria: 'Terdapat rotasi/jeda untuk mencegah cedera repetitif' },
    { jenisInspeksi: 'Inspeksi Ergonomi', noItem: 6, itemPemeriksaan: 'Pencahayaan Area Kerja', standarKriteria: 'Pencahayaan memadai, tidak silau atau terlalu redup' },
    { jenisInspeksi: 'Inspeksi Ergonomi', noItem: 7, itemPemeriksaan: 'Waktu Istirahat', standarKriteria: 'Pekerja mendapatkan waktu istirahat/peregangan cukup' },
    // Inspeksi Psikologi Lingkungan Kerja
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 1, itemPemeriksaan: 'Beban Kerja', standarKriteria: 'Beban tugas proporsional dengan kapasitas pekerja' },
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 2, itemPemeriksaan: 'Jam Kerja dan Shift', standarKriteria: 'Pengaturan jam kerja/lembur/shift sesuai regulasi' },
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 3, itemPemeriksaan: 'Hubungan Antar Rekan Kerja', standarKriteria: 'Komunikasi dan kerjasama tim harmonis' },
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 4, itemPemeriksaan: 'Dukungan Atasan', standarKriteria: 'Arahan dan dukungan atasan jelas serta konstruktif' },
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 5, itemPemeriksaan: 'Kejelasan Peran dan Tugas', standarKriteria: 'Uraian tugas dan tanggung jawab tidak tumpang tindih' },
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 6, itemPemeriksaan: 'Lingkungan Fisik (Bising / Panas)', standarKriteria: 'Tingkat kebisingan dan suhu ruang kerja nyaman' },
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 7, itemPemeriksaan: 'Perilaku Tidak Pantas / Kekerasan', standarKriteria: 'Bebas dari perundungan, pelecehan, atau intimidasi' },
    { jenisInspeksi: 'Inspeksi Psikologi Lingkungan Kerja', noItem: 8, itemPemeriksaan: 'Keseimbangan Kerja & Kehidupan', standarKriteria: 'Work-life balance pekerja terjaga baik' },
    // Inspeksi APD
    { jenisInspeksi: 'Inspeksi APD', noItem: 1, itemPemeriksaan: 'Helm Keselamatan (Safety Helmet)', standarKriteria: 'Dipakai di zona wajib APD, tali dagu terpasang, tempurung tidak retak' },
    { jenisInspeksi: 'Inspeksi APD', noItem: 2, itemPemeriksaan: 'Sepatu Keselamatan (Safety Shoes / Boot)', standarKriteria: 'Sole anti-slip utuh, pelindung baja ujung kaki baik, dipakai saat bertugas' },
    { jenisInspeksi: 'Inspeksi APD', noItem: 3, itemPemeriksaan: 'Rompi Reflektif & Wearpack', standarKriteria: 'Strip reflektif jelas terbaca khususnya pekerjaan malam/jalan raya' },
    { jenisInspeksi: 'Inspeksi APD', noItem: 4, itemPemeriksaan: 'Sarung Tangan Kerja / Kimia / Listrik', standarKriteria: 'Sesuai jenis bahaya (mekanik, bahan kimia klorin/PAC, atau bertegangan)' },
    { jenisInspeksi: 'Inspeksi APD', noItem: 5, itemPemeriksaan: 'Respirator / Masker Kimia & Kacamata Safety', standarKriteria: 'Cartridge tidak kedaluwarsa, seal wajah rapat di area pembubuhan bahan kimia' },
    { jenisInspeksi: 'Inspeksi APD', noItem: 6, itemPemeriksaan: 'Pelindung Telinga & Full Body Harness', standarKriteria: 'Tersedia di ruang pompa bising (>85 dB) dan pekerjaan ketinggian > 1,8 m' },
    // Inspeksi Kendaraan Operasional / Tangki Air
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 1, itemPemeriksaan: 'Kondisi Kabin (Kaca, Wiper, Lampu, Sirine, Bumper)', standarKriteria: 'Seluruh instrumen & lampu kabin berfungsi baik' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 2, itemPemeriksaan: 'Kondisi Tangki Air (Body, Manhole, Valve, Pompa, Sight Glass)', standarKriteria: 'Tangki tidak bocor/penyok, katup & pompa normal' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 3, itemPemeriksaan: 'Kondisi Baut Roda (Depan & Belakang Kanan/Kiri)', standarKriteria: 'Seluruh baut roda lengkap dan kencang' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 4, itemPemeriksaan: 'Kondisi Ban (Ban 1-6 & Ban Serep)', standarKriteria: 'Alur ban layak, tekanan angin sesuai, ban serep siap' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 5, itemPemeriksaan: 'Dokumen Kendaraan (STNK, KEUR, Izin Angkut Air)', standarKriteria: 'Dokumen lengkap dan masih berlaku' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 6, itemPemeriksaan: 'Eksterior Kabin (Body, Spion, Kaca Pintu, Tutup Tangki Solar)', standarKriteria: 'Spion lengkap, body dan tutup tangki aman' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 7, itemPemeriksaan: 'Kelengkapan Tangki Air (Selang, Kran, Flow Meter, Stop Kran)', standarKriteria: 'Seluruh selang, klem, dan flow meter berfungsi' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 8, itemPemeriksaan: 'Peralatan Darurat (Tool Set, Dongkrak, P3K, Segitiga, APAR, Ganjal)', standarKriteria: 'Peralatan darurat lengkap di dalam kendaraan' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 9, itemPemeriksaan: 'APD Pengemudi (Seragam, Safety Shoes, Rompi, Helmet, Sarung Tangan)', standarKriteria: 'Pengemudi memakai APD lengkap dan layak' },
    { jenisInspeksi: 'Inspeksi Kendaraan Operasional / Tangki Air', noItem: 10, itemPemeriksaan: 'Kondisi Mesin / Cairan (Radiator, Accu, Oli Mesin/Hidrolik, Air Wiper)', standarKriteria: 'Level cairan mesin cukup dan tidak ada kebocoran' },
    // Inspeksi Area IPA/WTP
    { jenisInspeksi: 'Inspeksi Area IPA/WTP', noItem: 1, itemPemeriksaan: 'Penyimpanan Bahan Kimia (PAC, Klorin, Kaporit, Soda Ash)', standarKriteria: 'MSDS/LDKB tersedia, wadah berlabel GHS, bak penampung tumpahan (bund wall) utuh' },
    { jenisInspeksi: 'Inspeksi Area IPA/WTP', noItem: 2, itemPemeriksaan: 'Emergency Eyewash & Safety Shower', standarKriteria: 'Aliran air bersih lancar, katup mudah dijangkau <10 detik, bebas hambatan' },
    { jenisInspeksi: 'Inspeksi Area IPA/WTP', noItem: 3, itemPemeriksaan: 'Pagar Pengaman (Guardrail) Bak Koagulasi, Flokulasi & Clarifier', standarKriteria: 'Handrail kokoh tinggi min. 105 cm, lantai grating anti-slip tidak keropos' },
    { jenisInspeksi: 'Inspeksi Area IPA/WTP', noItem: 4, itemPemeriksaan: 'Akses Ruang Terbatas (Confined Space / Bak Reservoir)', standarKriteria: 'Rambu ruang terbatas terpasang, izin kerja (CSWP) dan gas detector tersedia' },
    { jenisInspeksi: 'Inspeksi Area IPA/WTP', noItem: 5, itemPemeriksaan: 'Akses Ketinggian Tangki Dosing & Menara Air', standarKriteria: 'Tangga kage pengaman kokoh, wajib penggunaan full body harness > 1,8 m' },
    { jenisInspeksi: 'Inspeksi Area IPA/WTP', noItem: 6, itemPemeriksaan: 'Ventilasi & Detektor Kebocoran Gas Klorin', standarKriteria: 'Exhaust fan ruang pembubuhan bekerja baik dan alarm deteksi aktif' },
    // Inspeksi Mekanikal dan Elektrikal
    { jenisInspeksi: 'Inspeksi Mekanikal dan Elektrikal', noItem: 1, itemPemeriksaan: 'Pelindung Bagian Berputar (Coupling & Shaft Pompa Intake/Distribusi)', standarKriteria: 'Machine guard terpasang rapat, baut tidak kendur' },
    { jenisInspeksi: 'Inspeksi Mekanikal dan Elektrikal', noItem: 2, itemPemeriksaan: 'Kebisingan & Getaran Pompa / Blower / Genset', standarKriteria: 'Getaran wajar tanpa bunyi abnormal, rambu wajib ear muff terpasang bila >85 dB' },
    { jenisInspeksi: 'Inspeksi Mekanikal dan Elektrikal', noItem: 3, itemPemeriksaan: 'Panel Tegangan Menengah, Trafo & Switchgear', standarKriteria: 'Matras karet isolasi tersedia, box panel terkunci, grounding < 5 Ohm' },
    { jenisInspeksi: 'Inspeksi Mekanikal dan Elektrikal', noItem: 4, itemPemeriksaan: 'Ketersediaan & Penerapan Prosedur LOTO (Lock Out Tag Out)', standarKriteria: 'Gembok LOTO, tag perbaikan, dan catatan isolasi energi digunakan saat servis' },
    { jenisInspeksi: 'Inspeksi Mekanikal dan Elektrikal', noItem: 5, itemPemeriksaan: 'Alat Angkat & Angkut (Chain Hoist / Crane Ruang Pompa)', standarKriteria: 'Sertifikat riksa uji aktif, hook pengaman (safety latch) lengkap' },
    { jenisInspeksi: 'Inspeksi Mekanikal dan Elektrikal', noItem: 6, itemPemeriksaan: 'Kebersihan Sumpit Oli & Bebas Ceceran Pelumas', standarKriteria: 'Lantai ruang pompa/genset kering bebas tumpahan oli/BBM' },
    // Inspeksi Laboratorium
    { jenisInspeksi: 'Inspeksi Laboratorium', noItem: 1, itemPemeriksaan: 'Lemari Asam (Fume Hood) & Ventilasi Ruangan', standarKriteria: 'Daya hisap normal, kaca pengaman bersih, tidak dijadikan gudang permanen' },
    { jenisInspeksi: 'Inspeksi Laboratorium', noItem: 2, itemPemeriksaan: 'Pengelolaan Reagen Kimia & Limbah B3 Cair', standarKriteria: 'Pemisahan bahan asam/basa/oksidator, botol berlabel + MSDS, jerigen limbah B3 tertutup' },
    { jenisInspeksi: 'Inspeksi Laboratorium', noItem: 3, itemPemeriksaan: 'Peralatan Keselamatan Lab (Eyewash, APAR, Spill Kit, P3K)', standarKriteria: 'Eyewash dites rutin, spill kit kimia lengkap dan siap pakai' },
    { jenisInspeksi: 'Inspeksi Laboratorium', noItem: 4, itemPemeriksaan: 'APD Analis Laboratorium & Ergonomi Kerja', standarKriteria: 'Jas lab, sarung tangan nitril, kacamata pelindung dipakai; kursi lab ergonomis' },
    { jenisInspeksi: 'Inspeksi Laboratorium', noItem: 5, itemPemeriksaan: 'Kalibrasi & Keamanan Peralatan Listrik Lab (Autoclave, Oven, Inkubator)', standarKriteria: 'Kabel utuh, steker tahan panas, label kalibrasi masih berlaku' },
    // Inspeksi Distribusi
    { jenisInspeksi: 'Inspeksi Distribusi', noItem: 1, itemPemeriksaan: 'Pengamanan Galian Pipa & Penopang Dinding Galian (Shoring)', standarKriteria: 'Terdapat barikade, penahan tanah bila galian >1,5 m, serta jalan akses aman' },
    { jenisInspeksi: 'Inspeksi Distribusi', noItem: 2, itemPemeriksaan: 'Manajemen Lalu Lintas (Traffic Cone, Rambu Pekerjaan, Lampu Rotary)', standarKriteria: 'Rambu dipasang min. 20 m sebelum zona galian, pekerja memakai rompi reflektif' },
    { jenisInspeksi: 'Inspeksi Distribusi', noItem: 3, itemPemeriksaan: 'Keselamatan Ruang Terbatas (Chamber Valve / Bak Kontrol Pipa)', standarKriteria: 'Deteksi gas beracun/oksigen dilakukan sebelum masuk chamber, ada petugas standby' },
    { jenisInspeksi: 'Inspeksi Distribusi', noItem: 4, itemPemeriksaan: 'Alat Pemotong Pipa, Genset Portabel & Pompa Alkon Lapangan', standarKriteria: 'Kabel dan mesin dalam kondisi baik, pemakaian APD mata dan pelindung telinga' },
    { jenisInspeksi: 'Inspeksi Distribusi', noItem: 5, itemPemeriksaan: 'Ketersediaan Kotak P3K & APAR Mobile Tim Lapangan', standarKriteria: 'Mobil pikap perbaikan jaringan membawa P3K lengkap dan APAR siap pakai' },
    // Inspeksi Kotak P3K
    { jenisInspeksi: 'Inspeksi Kotak P3K', noItem: 1, itemPemeriksaan: 'Kasa Steril & Perban / Pembalut', standarKriteria: 'Jumlah sesuai standar, kemasan utuh, tidak kedaluwarsa' },
    { jenisInspeksi: 'Inspeksi Kotak P3K', noItem: 2, itemPemeriksaan: 'Plester & Kapas', standarKriteria: 'Tersedia cukup, bersih, dan kering' },
    { jenisInspeksi: 'Inspeksi Kotak P3K', noItem: 3, itemPemeriksaan: 'Cairan Antiseptik (Povidone Iodine) & Alkohol 70%', standarKriteria: 'Tersedia, tertutup rapat, belum kedaluwarsa' },
    { jenisInspeksi: 'Inspeksi Kotak P3K', noItem: 4, itemPemeriksaan: 'Gunting & Pinset', standarKriteria: 'Bersih, tidak berkarat, berfungsi baik' },
    { jenisInspeksi: 'Inspeksi Kotak P3K', noItem: 5, itemPemeriksaan: 'Sarung Tangan Sekali Pakai & Masker', standarKriteria: 'Tersedia dalam jumlah standar dan higienis' },
    { jenisInspeksi: 'Inspeksi Kotak P3K', noItem: 6, itemPemeriksaan: 'Obat Luka Bakar & Larutan Pencuci Mata', standarKriteria: 'Tersedia dan masa berlaku masih aktif' },
    // Inspeksi Kelistrikan
    { jenisInspeksi: 'Inspeksi Kelistrikan', noItem: 1, itemPemeriksaan: 'Panel Listrik Utama & Sub-Panel (Box & Kunci)', standarKriteria: 'Box panel tertutup rapat, terkunci, bersih, bebas korosi & kelembaban' },
    { jenisInspeksi: 'Inspeksi Kelistrikan', noItem: 2, itemPemeriksaan: 'MCB / MCCB / ELCB & Sekring Pengaman', standarKriteria: 'Berfungsi normal, kapasitas sesuai beban, tidak ada tanda panas/gosong' },
    { jenisInspeksi: 'Inspeksi Kelistrikan', noItem: 3, itemPemeriksaan: 'Kabel Instalasi & Pelindung (Conduit / Tray)', standarKriteria: 'Isolasi kabel utuh, tidak terkelupas, tertata dalam conduit/cable tray' },
    { jenisInspeksi: 'Inspeksi Kelistrikan', noItem: 4, itemPemeriksaan: 'Sistem Pembumian (Grounding) & Penyalur Petir', standarKriteria: 'Kabel grounding terpasang kencang, nilai tahanan sesuai standar (< 5 Ohm)' },
    { jenisInspeksi: 'Inspeksi Kelistrikan', noItem: 5, itemPemeriksaan: 'Stop Kontak, Saklar & Steker Industri', standarKriteria: 'Tidak pecah, tidak longgar, bebas percikan api, kapasitas sesuai' },
    { jenisInspeksi: 'Inspeksi Kelistrikan', noItem: 6, itemPemeriksaan: 'Rambu Bahaya Tegangan Tinggi & Diagram Satu Garis', standarKriteria: 'Rambu peringatan tegangan tinggi & single line diagram terpasang di pintu panel' },
    { jenisInspeksi: 'Inspeksi Kelistrikan', noItem: 7, itemPemeriksaan: 'Akses Area Panel & LOTO (Lock Out Tag Out)', standarKriteria: 'Depan panel bebas penghalang min. 1 meter & tersedia perlengkapan LOTO' },
    // Inspeksi Gedung
    { jenisInspeksi: 'Inspeksi Gedung', noItem: 1, itemPemeriksaan: 'Struktur Bangunan (Dinding, Kolom, Balok & Lantai)', standarKriteria: 'Tidak ada retak struktural, keramik lantai utuh, tidak licin atau bergelombang' },
    { jenisInspeksi: 'Inspeksi Gedung', noItem: 2, itemPemeriksaan: 'Atap, Plafon & Talang Air', standarKriteria: 'Tidak bocor, plafon terpasang kokoh tidak melendut/lapuk' },
    { jenisInspeksi: 'Inspeksi Gedung', noItem: 3, itemPemeriksaan: 'Pintu Darurat & Jalur Evakuasi', standarKriteria: 'Pintu darurat mudah dibuka ke arah luar, tidak terkunci, jalur evakuasi bebas hambatan' },
    { jenisInspeksi: 'Inspeksi Gedung', noItem: 4, itemPemeriksaan: 'Rambu Evakuasi, Titik Kumpul & Lampu Darurat', standarKriteria: 'Rambu exit menyala/jelas, emergency lamp berfungsi saat listrik padam' },
    { jenisInspeksi: 'Inspeksi Gedung', noItem: 5, itemPemeriksaan: 'Tangga, Handrail & Pagar Pengaman (Railing)', standarKriteria: 'Anak tangga tidak licin, memiliki anti-slip, handrail kokoh' },
    { jenisInspeksi: 'Inspeksi Gedung', noItem: 6, itemPemeriksaan: 'Sistem Proteksi Kebakaran Gedung (Hydrant / Smoke Detector / Alarm)', standarKriteria: 'Box hydrant lengkap, detector & alarm kebakaran aktif dan terawat' },
    { jenisInspeksi: 'Inspeksi Gedung', noItem: 7, itemPemeriksaan: 'Ventilasi, Pencahayaan Ruangan & Sanitasi', standarKriteria: 'Sirkulasi udara lancar, pencahayaan sesuai standar kerja, toilet bersih & tidak bocor' },
  ],
  periode: [
    { bulanKe: 1, namaBulan: 'JANUARI', singkatan: 'Jan', tglMulai: '01/01/2026', tglSelesai: '19/01/2026', keteranganPola: '01 Jan s.d. 19 Jan' },
    { bulanKe: 2, namaBulan: 'FEBRUARI', singkatan: 'Feb', tglMulai: '20/01/2026', tglSelesai: '19/02/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 3, namaBulan: 'MARET', singkatan: 'Mar', tglMulai: '20/02/2026', tglSelesai: '19/03/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 4, namaBulan: 'APRIL', singkatan: 'Apr', tglMulai: '20/03/2026', tglSelesai: '19/04/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 5, namaBulan: 'MEI', singkatan: 'Mei', tglMulai: '20/04/2026', tglSelesai: '19/05/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 6, namaBulan: 'JUNI', singkatan: 'Jun', tglMulai: '20/05/2026', tglSelesai: '19/06/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 7, namaBulan: 'JULI', singkatan: 'Jul', tglMulai: '20/06/2026', tglSelesai: '19/07/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 8, namaBulan: 'AGUSTUS', singkatan: 'Agu', tglMulai: '20/07/2026', tglSelesai: '19/08/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 9, namaBulan: 'SEPTEMBER', singkatan: 'Sep', tglMulai: '20/08/2026', tglSelesai: '19/09/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 10, namaBulan: 'OKTOBER', singkatan: 'Okt', tglMulai: '20/09/2026', tglSelesai: '19/10/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 11, namaBulan: 'NOVEMBER', singkatan: 'Nov', tglMulai: '20/10/2026', tglSelesai: '19/11/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
    { bulanKe: 12, namaBulan: 'DESEMBER', singkatan: 'Des', tglMulai: '20/11/2026', tglSelesai: '19/12/2026', keteranganPola: '20 Bln Lalu s.d. 19 Bln Berjalan' },
  ],
  referensi: {
    jenisKejadian: [
      'Kecelakaan Kerja',
      'Insiden',
      'Nearmiss',
      'Unsafe Condition',
      'Unsafe Action',
      'Kerusakan Fasilitas Keselamatan',
    ],
    tingkatRisiko: ['Low (Rendah)', 'Medium (Sedang)', 'High (Tinggi)', 'Extreme (Kritis)'],
    statusTL: ['Open', 'In Progress', 'Closed', 'Overdue'],
    jenisKegiatanK3: [
      'Safety Induction',
      'Induksi Pegawai',
      'Induksi Tamu',
      'Induksi Kontraktor',
      'Tool Box Meeting',
      'Safety Talk',
      'Inspeksi Bulanan',
      'Monitoring Kebersihan',
      'Surat Ijin Keselamatan Kerja',
      'Surat Peringatan',
    ],
    itemApdInfrastruktur: [
      'Helmet',
      'Sepatu Safety',
      'Wearpack',
      'Rompi Safety',
      'Sarung tangan',
      'APAR',
      'Kotak P3K',
    ],
    penyebabLangsung: [
      'Tindakan Tidak Aman (Unsafe Action)',
      'Kondisi Tidak Aman (Unsafe Condition)',
      '-',
    ],
    sumberData: ['Mandiri', 'Inspeksi'],
  },
};

export type AuditTemplateItem = Omit<
  AuditChecklistItem,
  'buktiObjektif' | 'catatan' | 'temuan' | 'pic' | 'tindakLanjut' | 'targetSelesai' | 'capaNomor'
>;

export interface Smk3CrossMappingRow {
  id: string;
  domain: string;
  jenisPersyaratan: 'Regulasi' | 'Standar' | 'Ketentuan Internal';
  pp50Klausul: string;
  pp50Persyaratan: string;
  isoKlausul: string;
  isoPersyaratan: string;
  regulasiTerkait: string;
  ketentuanInternal: string;
  metodePemeriksaan: string;
}

export const SMK3_CROSS_MAPPING_MATRIX: Smk3CrossMappingRow[] = [
  {
    id: 'MAP-01',
    domain: 'Kebijakan & Komitmen K3',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '1.1.1 & Pasal 6',
    pp50Persyaratan: 'Kebijakan K3 tertulis, bertanggal, ditandatangani Direksi serta menyatakan tujuan dan sasaran K3.',
    isoKlausul: '5.2',
    isoPersyaratan: 'Kebijakan K3 memuat komitmen pencegahan cedera/PAK, pemenuhan peraturan, dan peningkatan berkelanjutan.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Pasal 6 & Lampiran II (1.1.1); UU No. 1 Tahun 1970',
    ketentuanInternal: 'KEB-PTP-K3-001 (Kebijakan K3 Perumda Tirta Patriot Rev.02)',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-02',
    domain: 'Konsultasi & Partisipasi Pekerja',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '1.1.2 & 1.4.1',
    pp50Persyaratan: 'Kebijakan K3 disusun melalui konsultasi wakil tenaga kerja dan keterlibatan tenaga kerja didokumentasikan.',
    isoKlausul: '5.4',
    isoPersyaratan: 'Proses konsultasi dan partisipasi pekerja di semua tingkatan dalam pengembangan dan evaluasi SMK3.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Lampiran II (1.1.2 & 1.4.1)',
    ketentuanInternal: 'Notulensi Rapat P2K3 & Forum Konsultasi K3 Unit',
    metodePemeriksaan: 'Gabungan (Dokumen, Wawancara & Lapangan)',
  },
  {
    id: 'MAP-03',
    domain: 'Organisasi, Peran & P2K3',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '1.2.1, 1.2.2 & 1.4.3',
    pp50Persyaratan: 'Tanggung jawab & wewenang K3 ditetapkan serta perusahaan membentuk P2K3 dan menunjuk Ahli K3 sesuai regulasi.',
    isoKlausul: '5.3',
    isoPersyaratan: 'Peran, tanggung jawab, dan wewenang dalam SMK3 ditetapkan, dikomunikasikan, dan dipahami pekerja.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 (1.2.1, 1.2.2, 1.4.3); Permenaker No. PER.04/MEN/1987',
    ketentuanInternal: 'SK Direksi Pembentukan Tim K3 / P2K3 Perumda Air Minum Tirta Patriot',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-04',
    domain: 'Identifikasi Bahaya & Penilaian Risiko (HIRADC)',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '2.1.1, 2.1.2 & Pasal 9',
    pp50Persyaratan: 'Prosedur terdokumentasi HIRADC dilaksanakan oleh petugas kompeten sebagai dasar perencanaan strategi K3.',
    isoKlausul: '6.1.2 (6.1.2.1–6.1.2.3)',
    isoPersyaratan: 'Proses proaktif berkelanjutan untuk identifikasi bahaya, penilaian risiko K3, dan peluang K3.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Pasal 9 & Lampiran II (2.1.1, 2.1.2)',
    ketentuanInternal: 'SOP-PTP-K3-005 (SOP Identifikasi Bahaya, Penilaian & Pengendalian Risiko 5x5)',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-05',
    domain: 'Kepatuhan Peraturan & Persyaratan Lain',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '2.1.1 & 6.1.4',
    pp50Persyaratan: 'Peraturan perundang-undangan dan pedoman teknis K3 diperhatikan saat menyusun rencana dan petunjuk kerja.',
    isoKlausul: '6.1.3 & 9.1.2',
    isoPersyaratan: 'Menentukan, mengakses, memperbarui, dan mengevaluasi kepatuhan terhadap persyaratan hukum dan lainnya secara berkala.',
    regulasiTerkait: 'UU No. 1 Tahun 1970; PP No. 50 Tahun 2012; Permenaker terkait teknis K3',
    ketentuanInternal: 'Daftar Identifikasi & Evaluasi Kepatuhan Peraturan K3 Tirta Patriot',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-06',
    domain: 'Pengendalian Dokumen & Rekaman Mutu K3',
    jenisPersyaratan: 'Standar',
    pp50Klausul: '4.1.1, 4.1.2 & 4.2.1',
    pp50Persyaratan: 'Dokumen K3 memiliki identifikasi status, wewenang, tanggal terbit/revisi, serta penerima distribusi yang jelas.',
    isoKlausul: '7.5 (7.5.1–7.5.3)',
    isoPersyaratan: 'Pengendalian informasi terdokumentasi mencakup identifikasi, format, tinjauan, persetujuan, distribusi, dan retensi.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Lampiran II Elemen 4 (4.1.1, 4.1.2, 4.2.1)',
    ketentuanInternal: 'Daftar Induk Dokumen SMK3 & REK-PTP-K3-2026',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-07',
    domain: 'Perancangan, Perubahan, Pembelian & Kontraktor',
    jenisPersyaratan: 'Standar',
    pp50Klausul: '3.1.1, 3.2.1 & 5.1.1, 5.2.1',
    pp50Persyaratan: 'Tinjauan aspek K3 dalam perancangan/modifikasi, peninjauan kontrak pemasok, dan spesifikasi K3 pembelian barang/jasa.',
    isoKlausul: '8.1.3 & 8.1.4 (8.1.4.1–8.1.4.3)',
    isoPersyaratan: 'Manajemen perubahan (MOC) serta pengendalian pengadaan, kontraktor, dan proses alih daya (outsourcing).',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Lampiran II Elemen 3 & Elemen 5',
    ketentuanInternal: 'Persyaratan K3 Kontraktor (CSMS) & Spesifikasi Teknis Pengadaan K3',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-08',
    domain: 'Operasional Aman, Izin Kerja & Isolasi Energi',
    jenisPersyaratan: 'Ketentuan Internal',
    pp50Klausul: '6.1.1, 6.1.5 & 6.4.1',
    pp50Persyaratan: 'Pengendalian risiko operasional, pembatasan izin masuk area berisiko, dan sistem izin kerja tugas berisiko tinggi.',
    isoKlausul: '8.1.1 & 8.1.2',
    isoPersyaratan: 'Perencanaan pengendalian operasional dan penerapan hierarki pengendalian (eliminasi s.d. APD).',
    regulasiTerkait: 'PP No. 50 Tahun 2012 (6.1.1, 6.1.5, 6.4.1); Permenaker No. 12 Tahun 2015',
    ketentuanInternal: 'IK-PTP-K3-012 (Isolasi Energi LOTO & Keselamatan Ruang Terbatas / Confined Space)',
    metodePemeriksaan: 'Observasi Lapangan',
  },
  {
    id: 'MAP-09',
    domain: 'Penggunaan Alat Pelindung Diri (APD)',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '6.1.1 & 6.1.4',
    pp50Persyaratan: 'Penyediaan, pemeriksaan, dan kewajiban pemakaian APD sesuai potensi bahaya pekerjaan.',
    isoKlausul: '8.1.2 (e)',
    isoPersyaratan: 'APD sebagai pengendalian terakhir dalam hierarki pengendalian risiko untuk melindungi pekerja.',
    regulasiTerkait: 'Permenakertrans No. PER.08/MEN/VII/2010 tentang Alat Pelindung Diri',
    ketentuanInternal: 'Checklist Inspeksi APD Berkala & Catatan Distribusi APD Unit Kerja',
    metodePemeriksaan: 'Observasi Lapangan',
  },
  {
    id: 'MAP-10',
    domain: 'Kesiapsiagaan Tanggap Darurat, APAR & P3K',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '6.7.1, 6.7.4 & 6.8.1',
    pp50Persyaratan: 'Identifikasi keadaan darurat, prosedur & petugas darurat terlatih, serta evaluasi sistem P3K sesuai regulasi.',
    isoKlausul: '8.2',
    isoPersyaratan: 'Kesiapsiagaan dan respons keadaan darurat termasuk pengujian berkala prosedur tanggap darurat.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 (6.7.1, 6.7.4, 6.8.1); PER.04/MEN/1980 (APAR); PER.15/MEN/VIII/2008 (P3K)',
    ketentuanInternal: 'FORM-PTP-K3-007.1 (Checklist Inspeksi Berkala APAR & Fasilitas Tanggap Darurat)',
    metodePemeriksaan: 'Gabungan (Dokumen, Wawancara & Lapangan)',
  },
  {
    id: 'MAP-11',
    domain: 'Pengelolaan Bahan Kimia Berbahaya (B3)',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '9.1.1, 9.3.1 & 9.3.2',
    pp50Persyaratan: 'Prosedur penanganan material/B3 dan ketersediaan LDKB/MSDS yang mudah diakses di lokasi kerja.',
    isoKlausul: '8.1.1 & 8.2',
    isoPersyaratan: 'Pengendalian operasional penanganan zat berbahaya dan kesiapan terhadap tumpahan/kebocoran kimia.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 (9.3.1, 9.3.2); Kepmenaker No. KEP.187/MEN/1999',
    ketentuanInternal: 'Prosedur Penanganan Klorin, PAC & Reagen Laboratorium IPA Tirta Patriot',
    metodePemeriksaan: 'Observasi Lapangan',
  },
  {
    id: 'MAP-12',
    domain: 'Inspeksi, Lingkungan Kerja & Kesehatan Kerja',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '7.1.1, 7.1.2, 7.2.1 & 7.4.1',
    pp50Persyaratan: 'Inspeksi rutin oleh petugas terlatih, pengukuran lingkungan kerja, dan pemantauan kesehatan pekerja berisiko tinggi.',
    isoKlausul: '9.1.1 & 9.1.2',
    isoPersyaratan: 'Pemantauan, pengukuran, analisis, dan evaluasi kinerja K3 serta kepatuhan regulasi lingkungan kerja.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Elemen 7; Permenaker No. 5 Tahun 2018 (K3 Lingkungan Kerja)',
    ketentuanInternal: 'Program Inspeksi Bulanan 10 Jenis Area & Rekaman Jam Kerja/Statistik FR-SR',
    metodePemeriksaan: 'Uji Petik / Sampling',
  },
  {
    id: 'MAP-13',
    domain: 'Pelaporan Insiden, Investigasi & CAPA',
    jenisPersyaratan: 'Standar',
    pp50Klausul: '8.1.1, 8.2.1 & 8.3.1',
    pp50Persyaratan: 'Prosedur pelaporan bahaya/kecelakaan, investigasi kecelakaan kerja & PAK, serta tindak lanjut perbaikan.',
    isoKlausul: '10.2 & 10.3',
    isoPersyaratan: 'Penanganan insiden, ketidaksesuaian, tindakan korektif penghilangan akar masalah, dan perbaikan berkelanjutan.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Elemen 8 (8.1.1, 8.2.1, 8.3.1)',
    ketentuanInternal: 'Alur Pelaporan Insiden K3 & Verifikasi CAPA 1TirtaPatriotK3',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-14',
    domain: 'Pengumpulan, Analisis Data & Tinjauan Manajemen',
    jenisPersyaratan: 'Standar',
    pp50Klausul: '10.1.1, 10.2.1 & Pasal 15',
    pp50Persyaratan: 'Pengumpulan dan analisis data K3 mutakhir serta peninjauan berkala efektivitas penerapan SMK3.',
    isoKlausul: '9.1.1 & 9.3',
    isoPersyaratan: 'Analisis kinerja K3 dan tinjauan manajemen oleh pimpinan puncak secara terencana.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Pasal 15 & Lampiran II Elemen 10 (10.1.1, 10.2.1)',
    ketentuanInternal: 'REK-PTP-K3-2026 (Laporan Bulanan Kinerja K3 & Evaluasi Manajemen)',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-15',
    domain: 'Audit Internal SMK3',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '11.1.1, 11.1.2, 11.1.3 & Pasal 14',
    pp50Persyaratan: 'Audit internal terjadwal oleh auditor independen & kompeten serta pemantauan laporan untuk tindakan perbaikan.',
    isoKlausul: '9.2.1 & 9.2.2',
    isoPersyaratan: 'Program audit internal K3 untuk memastikan kesesuaian dan keefektifan implementasi SMK3.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Pasal 14 & Lampiran II (11.1.1–11.1.3); Permenaker No. 26 Tahun 2014',
    ketentuanInternal: 'Program & Kertas Kerja Audit Internal SMK3 Perumda Tirta Patriot',
    metodePemeriksaan: 'Tinjauan Dokumen',
  },
  {
    id: 'MAP-16',
    domain: 'Kompetensi, Pelatihan, Induksi & Lisensi',
    jenisPersyaratan: 'Regulasi',
    pp50Klausul: '12.1.1, 12.2.1 & 12.5.1',
    pp50Persyaratan: 'Analisis kebutuhan pelatihan K3, keterlibatan pengurus dalam pelatihan K3, dan jaminan lisensi tugas khusus.',
    isoKlausul: '7.2 & 7.3',
    isoPersyaratan: 'Kompetensi pekerja berdasarkan pendidikan/pelatihan/pengalaman serta kesadaran terhadap kebijakan dan bahaya K3.',
    regulasiTerkait: 'PP No. 50 Tahun 2012 Elemen 12 (12.1.1, 12.2.1, 12.5.1)',
    ketentuanInternal: 'Program Safety Induction, Tool Box Meeting & Matriks Sertifikasi/Lisensi K3',
    metodePemeriksaan: 'Wawancara',
  },
];

export const PP50_AUDIT_TEMPLATE: AuditTemplateItem[] = [
  {
    klausul: '1.1.1',
    elemen: 'Elemen 1: Pembangunan & Pemeliharaan Komitmen',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (1.1.1) & Pasal 6',
    referensiSilang: 'ISO 45001:2018 Klausul 5.2',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Terdapat kebijakan K3 tertulis, bertanggal, ditandatangani Direksi yang menyatakan tujuan, sasaran K3, dan komitmen peningkatan K3.',
    hasil: 'Sesuai',
  },
  {
    klausul: '1.1.2',
    elemen: 'Elemen 1: Pembangunan & Pemeliharaan Komitmen',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (1.1.2)',
    referensiSilang: 'ISO 45001:2018 Klausul 5.4',
    metodePemeriksaan: 'Wawancara',
    kriteria: 'Kebijakan K3 disusun setelah konsultasi dengan wakil tenaga kerja serta disosialisasikan ke seluruh pekerja.',
    hasil: 'Sesuai',
  },
  {
    klausul: '1.2.1',
    elemen: 'Elemen 1: Pembangunan & Pemeliharaan Komitmen',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (1.2.1 & 1.2.2)',
    referensiSilang: 'ISO 45001:2018 Klausul 5.3',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Tanggung jawab dan wewenang K3 ditetapkan, didokumentasikan, serta penunjukan penanggung jawab K3 sesuai peraturan.',
    hasil: 'Sesuai',
  },
  {
    klausul: '1.4.3',
    elemen: 'Elemen 1: Pembangunan & Pemeliharaan Komitmen',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (1.4.3); Permenaker PER.04/MEN/1987',
    referensiSilang: 'ISO 45001:2018 Klausul 5.3 & 5.4',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Perusahaan membentuk P2K3 / Tim K3 dan menunjuk Ahli K3 Umum sesuai ketentuan peraturan perundang-undangan.',
    hasil: 'Sesuai',
  },
  {
    klausul: '2.1.1',
    elemen: 'Elemen 2: Pembuatan & Pendokumentasian Rencana K3',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (2.1.1 & 2.1.2) & Pasal 9',
    referensiSilang: 'ISO 45001:2018 Klausul 6.1.2 & 6.2.1',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Terdapat prosedur terdokumentasi identifikasi potensi bahaya, penilaian, dan pengendalian risiko (HIRADC/IBPR) oleh petugas kompeten.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'SOP-PTP-K3-005',
    elemen: 'Elemen 2: Ketentuan Internal Tirta Patriot',
    jenisPersyaratan: 'Ketentuan Internal',
    dasarHukum: 'SOP-PTP-K3-005 Rev.01 Perumda Tirta Patriot',
    referensiSilang: 'PP 50/2012 (2.1.1) ↔ ISO 45001:2018 (6.1.2)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Dokumen HIRADC/IBPR unit kerja dimutakhirkan menggunakan matriks risiko 5x5 dan evaluasi risiko residual.',
    hasil: 'Sesuai',
  },
  {
    klausul: '3.1.1',
    elemen: 'Elemen 3: Pengendalian Perancangan & Peninjauan Kontrak',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (3.1.1 & 3.2.1)',
    referensiSilang: 'ISO 45001:2018 Klausul 8.1.3 & 8.1.4.2',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Prosedur perancangan/modifikasi instalasi & peninjauan kontrak menjamin pemasok/kontraktor memenuhi persyaratan K3.',
    hasil: 'Sesuai',
  },
  {
    klausul: '4.1.1',
    elemen: 'Elemen 4: Pengendalian Dokumen',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (4.1.1, 4.1.2 & 4.2.1)',
    referensiSilang: 'ISO 45001:2018 Klausul 7.5 (7.5.2–7.5.3)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Dokumen SMK3 memuat status revisi, wewenang, tanggal terbit/perubahan, daftar distribusi unit, dan pengendalian revisi.',
    hasil: 'Sesuai',
  },
  {
    klausul: '5.1.1',
    elemen: 'Elemen 5: Pembelian & Pengendalian Produk',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (5.1.1 & 5.2.1)',
    referensiSilang: 'ISO 45001:2018 Klausul 8.1.4.1',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Prosedur pembelian barang dan jasa dilengkapi spesifikasi persyaratan K3 (APD, bahan kimia, dan peralatan kerja).',
    hasil: 'Sesuai',
  },
  {
    klausul: '6.1.5',
    elemen: 'Elemen 6: Keamanan Bekerja Berdasarkan SMK3',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (6.1.1, 6.1.5); Permenaker No. 12 Tahun 2015',
    referensiSilang: 'ISO 45001:2018 Klausul 8.1.1 & 8.1.2',
    metodePemeriksaan: 'Uji Petik / Sampling',
    kriteria: 'Pekerjaan berisiko tinggi (kelistrikan, ruang terbatas, galian dalam, ketinggian) wajib dilengkapi izin kerja aman.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'IK-PTP-K3-012',
    elemen: 'Elemen 6: Ketentuan Internal Tirta Patriot',
    jenisPersyaratan: 'Ketentuan Internal',
    dasarHukum: 'IK-PTP-K3-012 Rev.01 Perumda Tirta Patriot',
    referensiSilang: 'PP 50/2012 (6.1.5) ↔ ISO 45001:2018 (8.1.2)',
    metodePemeriksaan: 'Observasi Lapangan',
    kriteria: 'Penerapan isolasi energi (LOTO) panel MCC pompa dan uji gas sebelum memasuki bak reservoir/chamber valve.',
    hasil: 'Sesuai',
  },
  {
    klausul: '6.7.1',
    elemen: 'Elemen 6: Keamanan Bekerja Berdasarkan SMK3',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (6.7.1, 6.7.4); Permenakertrans PER.04/MEN/1980',
    referensiSilang: 'ISO 45001:2018 Klausul 8.2',
    metodePemeriksaan: 'Gabungan (Dokumen, Wawancara & Lapangan)',
    kriteria: 'Keadaan darurat diidentifikasi, prosedur & petugas darurat ditetapkan/dilatih, serta sarana APAR & evakuasi siap pakai.',
    hasil: 'Sesuai',
  },
  {
    klausul: '6.8.1',
    elemen: 'Elemen 6: Keamanan Bekerja Berdasarkan SMK3',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (6.8.1); Permenakertrans PER.15/MEN/VIII/2008',
    referensiSilang: 'ISO 45001:2018 Klausul 8.2',
    metodePemeriksaan: 'Observasi Lapangan',
    kriteria: 'Kelengkapan kotak P3K dan sistem pertolongan pertama dievaluasi agar memenuhi peraturan perundang-undangan.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'FORM-PTP-K3-007.1',
    elemen: 'Elemen 7: Ketentuan Internal Tirta Patriot',
    jenisPersyaratan: 'Ketentuan Internal',
    dasarHukum: 'FORM-PTP-K3-007.1 Rev.03 Perumda Tirta Patriot',
    referensiSilang: 'PP 50/2012 (6.7.1 & 7.1.1) ↔ ISO 45001:2018 (8.2 & 9.1.1)',
    metodePemeriksaan: 'Uji Petik / Sampling',
    kriteria: 'Formulir inspeksi bulanan APAR (manometer, tabung, pin segel, selang/nozzle) terisi lengkap beserta dokumentasi foto.',
    hasil: 'Sesuai',
  },
  {
    klausul: '7.1.1',
    elemen: 'Elemen 7: Standar Pemantauan',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (7.1.1, 7.1.2, 7.2.1); Permenaker No. 5 Tahun 2018',
    referensiSilang: 'ISO 45001:2018 Klausul 9.1.1 & 9.1.2',
    metodePemeriksaan: 'Gabungan (Dokumen, Wawancara & Lapangan)',
    kriteria: 'Inspeksi tempat kerja, cara kerja, pengukuran lingkungan kerja, dan pemantauan kesehatan pekerja berisiko dilaksanakan berkala.',
    hasil: 'Sesuai',
  },
  {
    klausul: '8.1.1',
    elemen: 'Elemen 8: Pelaporan & Perbaikan Kekurangan',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (8.1.1 & 8.3.1)',
    referensiSilang: 'ISO 45001:2018 Klausul 10.2',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Tersedia prosedur pelaporan bahaya, nearmiss, unsafe condition/action serta investigasi kecelakaan & CAPA.',
    hasil: 'Sesuai',
  },
  {
    klausul: '9.3.1',
    elemen: 'Elemen 9: Pengelolaan Material & Perpindahannya',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (9.3.1, 9.3.2); Kepmenaker KEP.187/MEN/1999',
    referensiSilang: 'ISO 45001:2018 Klausul 8.1.1 & 8.2',
    metodePemeriksaan: 'Observasi Lapangan',
    kriteria: 'Penanganan Bahan Kimia Berbahaya (Klorin, PAC, Reagen Lab) sesuai regulasi dan tersedia MSDS/LDKB di lokasi.',
    hasil: 'Sesuai',
  },
  {
    klausul: '10.1.1',
    elemen: 'Elemen 10: Pengumpulan & Penggunaan Data',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Lampiran II (10.1.1 & 10.2.1)',
    referensiSilang: 'ISO 45001:2018 Klausul 7.5 & 9.1.1',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Catatan data K3 terbaru (jam kerja, FR, SR, statistik inspeksi & insiden) dikumpulkan, diarsipkan, dan dianalisis.',
    hasil: 'Sesuai',
  },
  {
    klausul: '11.1.1',
    elemen: 'Elemen 11: Pemeriksaan SMK3',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (11.1.1–11.1.3) & Pasal 14',
    referensiSilang: 'ISO 45001:2018 Klausul 9.2.1 & 9.2.2',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Audit internal SMK3 berkala dilaksanakan oleh petugas independen/kompeten dan hasilnya dipantau untuk perbaikan.',
    hasil: 'Sesuai',
  },
  {
    klausul: '12.1.1',
    elemen: 'Elemen 12: Pengembangan Keterampilan & Kemampuan',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 (12.1.1 & 12.5.1)',
    referensiSilang: 'ISO 45001:2018 Klausul 7.2 & 7.3',
    metodePemeriksaan: 'Wawancara',
    kriteria: 'Analisis kebutuhan pelatihan K3, safety induction/TBM, serta pemenuhan lisensi tugas khusus (kelistrikan, K3 kimia, dll.) dilaksanakan.',
    hasil: 'Sesuai',
  },
];

export const ISO45001_AUDIT_TEMPLATE: AuditTemplateItem[] = [
  {
    klausul: 'ISO 4.1',
    elemen: 'Klausul 4: Konteks Organisasi',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 4.1',
    referensiSilang: 'PP No. 50 Tahun 2012 Pasal 9 (Penelaahan Awal)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Penentuan isu internal dan eksternal yang relevan terhadap tujuan strategis dan hasil yang diinginkan dari SMK3.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 4.2',
    elemen: 'Klausul 4: Konteks Organisasi',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 4.2',
    referensiSilang: 'PP No. 50 Tahun 2012 (1.1.2 & 1.4.1)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Identifikasi kebutuhan dan harapan pekerja serta pihak berkepentingan lainnya yang relevan dengan SMK3.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 5.2',
    elemen: 'Klausul 5: Kepemimpinan & Partisipasi Pekerja',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 5.2',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 1 (1.1.1)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Kebijakan K3 memuat komitmen tempat kerja aman/sehat, penghapusan bahaya, konsultasi pekerja, dan perbaikan berkelanjutan.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'KEB-PTP-K3-001',
    elemen: 'Klausul 5: Ketentuan Internal Tirta Patriot',
    jenisPersyaratan: 'Ketentuan Internal',
    dasarHukum: 'KEB-PTP-K3-001 Rev.02 Perumda Tirta Patriot',
    referensiSilang: 'ISO 45001:2018 (5.2) ↔ PP 50/2012 (1.1.1)',
    metodePemeriksaan: 'Wawancara',
    kriteria: 'Sosialisasi dan pemahaman pekerja terhadap Kebijakan K3 Perumda Air Minum Tirta Patriot menuju Zero Accident.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 5.4',
    elemen: 'Klausul 5: Kepemimpinan & Partisipasi Pekerja',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 5.4',
    referensiSilang: 'PP No. 50 Tahun 2012 (1.4.1 & 1.4.3)',
    metodePemeriksaan: 'Wawancara',
    kriteria: 'Konsultasi dan partisipasi pekerja aktif dalam penyusunan HIRADC, investigasi insiden, dan pengendalian K3.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 6.1.2',
    elemen: 'Klausul 6: Perencanaan',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 6.1.2 (6.1.2.1–6.1.2.3)',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 2 (2.1.1 & 2.1.2)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Proses proaktif identifikasi bahaya, penilaian risiko K3 dan peluang K3 (HIRADC/IBPR 5x5) rutin dan non-rutin.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 6.1.3',
    elemen: 'Klausul 6: Perencanaan (Kepatuhan Hukum)',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'ISO 45001:2018 Klausul 6.1.3; UU No. 1 Tahun 1970 & PP No. 50 Tahun 2012',
    referensiSilang: 'PP No. 50 Tahun 2012 Pasal 9 & (6.1.4)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Penentuan dan akses terhadap peraturan perundang-undangan K3 (PER.08/MEN/VII/2010, PER.04/MEN/1980, Permenaker 5/2018, dll.).',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 6.2.1',
    elemen: 'Klausul 6: Perencanaan',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 6.2.1 & 6.2.2',
    referensiSilang: 'PP No. 50 Tahun 2012 Pasal 6 & Elemen 2',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Penetapan sasaran K3 terukur (Zero LTI, penyelesaian CAPA, target inspeksi) beserta program pencapaiannya.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 7.2',
    elemen: 'Klausul 7: Dukungan (Support)',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 7.2 & 7.3',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 12 (12.1.1 & 12.5.1)',
    metodePemeriksaan: 'Wawancara',
    kriteria: 'Kompetensi, safety induction pekerja/tamu/kontraktor, Tool Box Meeting, dan kesadaran terhadap risiko K3.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 7.5',
    elemen: 'Klausul 7: Dukungan (Support)',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 7.5 (7.5.1–7.5.3)',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 4 (4.1.1 & 4.2.1)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Pengendalian informasi terdokumentasi (SOP, IK, Formulir, Rekaman Mutu & masa retensi) terjaga kemutakhirannya.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 8.1.2',
    elemen: 'Klausul 8: Operasional',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 8.1.2',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 6 (6.1.1 & 6.1.5)',
    metodePemeriksaan: 'Observasi Lapangan',
    kriteria: 'Penerapan hierarki pengendalian (Eliminasi, Substitusi, Rekayasa Teknik, Administratif, APD) pada aktivitas operasional.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 8.1.4',
    elemen: 'Klausul 8: Operasional',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 8.1.4 (8.1.4.1–8.1.4.3)',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 3 (3.2.1) & Elemen 5 (5.1.1)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Pengendalian pengadaan barang/jasa, kontraktor di area kerja, dan proses alih daya agar selaras dengan persyaratan K3.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 8.2',
    elemen: 'Klausul 8: Operasional',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 8.2',
    referensiSilang: 'PP No. 50 Tahun 2012 (6.7.1, 6.7.4 & 6.8.1)',
    metodePemeriksaan: 'Gabungan (Dokumen, Wawancara & Lapangan)',
    kriteria: 'Kesiapsiagaan dan tanggap darurat (APAR, Hydrant, Eyewash, P3K, jalur evakuasi, dan simulasi keadaan darurat).',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 9.1.1',
    elemen: 'Klausul 9: Evaluasi Kinerja',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 9.1.1',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 7 (7.1.1) & Elemen 10 (10.2.1)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Pemantauan, pengukuran (FR, SR, kepatuhan inspeksi bulanan), analisis, dan evaluasi kinerja K3 perusahaan.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 9.1.2',
    elemen: 'Klausul 9: Evaluasi Kinerja (Kepatuhan Hukum)',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'ISO 45001:2018 Klausul 9.1.2; PER.08/MEN/VII/2010 & Permenaker 5/2018',
    referensiSilang: 'PP No. 50 Tahun 2012 (6.1.4 & 7.2.1)',
    metodePemeriksaan: 'Uji Petik / Sampling',
    kriteria: 'Evaluasi kepatuhan berkala terhadap ketentuan perundang-undangan K3 (APD, APAR, P3K, kelistrikan, lingkungan kerja & B3).',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 9.2.2',
    elemen: 'Klausul 9: Evaluasi Kinerja',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 9.2.1 & 9.2.2',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 11 (11.1.1–11.1.3) & Pasal 14',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Program audit internal K3 direncanakan, dilaksanakan oleh auditor objektif, dan dilaporkan ke manajemen.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 9.3',
    elemen: 'Klausul 9: Evaluasi Kinerja',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 9.3',
    referensiSilang: 'PP No. 50 Tahun 2012 Pasal 15',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Tinjauan manajemen (Management Review) mengevaluasi kesesuaian, kecukupan, dan efektivitas SMK3 secara berkala.',
    hasil: 'Sesuai',
  },
  {
    klausul: 'ISO 10.2',
    elemen: 'Klausul 10: Peningkatan',
    jenisPersyaratan: 'Standar',
    dasarHukum: 'ISO 45001:2018 Klausul 10.2 & 10.3',
    referensiSilang: 'PP No. 50 Tahun 2012 Elemen 8 (8.1.1 & 8.3.1)',
    metodePemeriksaan: 'Tinjauan Dokumen',
    kriteria: 'Pengelolaan insiden, ketidaksesuaian, tindakan korektif (CAPA) hingga verifikasi efektivitas dan perbaikan berkelanjutan.',
    hasil: 'Sesuai',
  },
];

export const INTEGRATED_SMK3_AUDIT_TEMPLATE: AuditTemplateItem[] = [
  ...PP50_AUDIT_TEMPLATE,
  ...ISO45001_AUDIT_TEMPLATE.filter((iso) =>
    ['ISO 4.1', 'ISO 4.2', 'KEB-PTP-K3-001', 'ISO 6.1.3', 'ISO 6.2.1', 'ISO 9.1.2', 'ISO 9.3'].includes(iso.klausul)
  ),
];

const LEGACY_KLAUSUL_META_MAP: Record<string, Partial<AuditTemplateItem>> = {
  'PP50-1.1': PP50_AUDIT_TEMPLATE[0],
  'PP50-1.4': PP50_AUDIT_TEMPLATE[3],
  'PP50-2.1': PP50_AUDIT_TEMPLATE[4],
  'PP50-4.1': PP50_AUDIT_TEMPLATE[7],
  'PP50-6.1': PP50_AUDIT_TEMPLATE[9],
  'PP50-6.5': {
    elemen: 'Elemen 6: Keamanan Bekerja Berdasarkan SMK3',
    jenisPersyaratan: 'Regulasi',
    dasarHukum: 'PP No. 50 Tahun 2012 Elemen 6 (6.5.1); Permenakertrans PER.04/MEN/1980',
    referensiSilang: 'ISO 45001:2018 Klausul 8.1.1 & 8.2',
    metodePemeriksaan: 'Observasi Lapangan',
  },
  'PP50-6.7': PP50_AUDIT_TEMPLATE[11],
  'PP50-7.1': PP50_AUDIT_TEMPLATE[14],
  'PP50-8.1': PP50_AUDIT_TEMPLATE[15],
  'PP50-9.3': PP50_AUDIT_TEMPLATE[16],
  'PP50-12.1': PP50_AUDIT_TEMPLATE[19],
  'ISO-4.1': ISO45001_AUDIT_TEMPLATE[0],
  'ISO-5.2': ISO45001_AUDIT_TEMPLATE[2],
  'ISO-5.4': ISO45001_AUDIT_TEMPLATE[4],
  'ISO-6.1.2': ISO45001_AUDIT_TEMPLATE[5],
  'ISO-7.2': ISO45001_AUDIT_TEMPLATE[8],
  'ISO-7.5': ISO45001_AUDIT_TEMPLATE[9],
  'ISO-8.1.2': ISO45001_AUDIT_TEMPLATE[10],
  'ISO-8.2': ISO45001_AUDIT_TEMPLATE[12],
  'ISO-9.1': ISO45001_AUDIT_TEMPLATE[13],
  'ISO-10.2': ISO45001_AUDIT_TEMPLATE[17],
};

const ALL_TEMPLATES_INDEX: Record<string, AuditTemplateItem> = Object.fromEntries(
  [...PP50_AUDIT_TEMPLATE, ...ISO45001_AUDIT_TEMPLATE].map((t) => [t.klausul, t])
);

export function normalizeAuditChecklistItem(
  item: AuditChecklistItem,
  auditStandard?: InternalAuditRecord['standar'],
  defaultPic?: string
): AuditChecklistItem {
  const tplMeta = ALL_TEMPLATES_INDEX[item.klausul] || LEGACY_KLAUSUL_META_MAP[item.klausul];
  const fallbackCategory =
    item.jenisPersyaratan ||
    tplMeta?.jenisPersyaratan ||
    (auditStandard === 'ISO 45001:2018' ? 'Standar' : 'Regulasi');
  return {
    ...item,
    elemen: item.elemen || tplMeta?.elemen || (auditStandard === 'ISO 45001:2018' ? 'ISO 45001:2018' : 'PP No. 50 Tahun 2012'),
    jenisPersyaratan: fallbackCategory,
    dasarHukum: item.dasarHukum || tplMeta?.dasarHukum || (auditStandard || 'SMK3 Perusahaan'),
    referensiSilang: item.referensiSilang || tplMeta?.referensiSilang || '-',
    metodePemeriksaan: item.metodePemeriksaan || tplMeta?.metodePemeriksaan || 'Tinjauan Dokumen',
    temuan: item.temuan || (item.hasil !== 'Sesuai' ? item.catatan : ''),
    pic: item.pic || (item.hasil !== 'Sesuai' ? defaultPic || '' : ''),
    tindakLanjut: item.tindakLanjut || '',
    targetSelesai: item.targetSelesai || '',
    capaNomor: item.capaNomor || '',
  };
}

/**
 * Resolves reporting period month (1..12) using Perumda Tirta Patriot's 20th-19th cut-off rule.
 */
export function resolvePeriodeBulan(isoDate: string): number {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return 12;
  const [, month, day] = parts;
  if (month === 1 && day <= 19) return 1;
  if (day >= 20) {
    return month < 12 ? month + 1 : 12;
  }
  return month;
}

/**
 * Resolves exact [year, periodMonth] pair using the legacy HTML rule `per(s)`.
 */
export function resolvePeriodeYearMonth(isoDate: string): [number, number] {
  if (!isoDate) return [0, 0];
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return [0, 0];
  const [y, m, d] = parts;
  let nextM = m;
  if (d >= 20) nextM++;
  return nextM > 12 ? [y + 1, 1] : [y, nextM];
}

export function mergeMasterData(
  base: MasterDataBundle,
  customRecords: CustomMasterRecord[]
): MasterDataBundle {
  const result: MasterDataBundle = {
    bagian: [...base.bagian],
    area: [...base.area],
    pekerja: [...base.pekerja],
    formInspeksi: [...base.formInspeksi],
    checklistItems: [...base.checklistItems],
    periode: [...base.periode],
    referensi: {
      jenisKejadian: [...base.referensi.jenisKejadian],
      tingkatRisiko: [...base.referensi.tingkatRisiko],
      statusTL: [...base.referensi.statusTL],
      jenisKegiatanK3: [...base.referensi.jenisKegiatanK3],
      itemApdInfrastruktur: [...base.referensi.itemApdInfrastruktur],
      penyebabLangsung: [...base.referensi.penyebabLangsung],
      sumberData: [...base.referensi.sumberData],
    },
  };

  for (const rec of customRecords) {
    if (!rec.active) continue;
    if (rec.category === 'bagian') {
      const idx = result.bagian.findIndex((b) => b.kodeBagian === rec.code);
      const item = { kodeBagian: rec.code, namaBagian: rec.label };
      if (idx >= 0) result.bagian[idx] = item;
      else result.bagian.push(item);
    } else if (rec.category === 'area') {
      const idx = result.area.findIndex((a) => a.kodeArea === rec.code);
      const item = { kodeArea: rec.code, namaArea: rec.label, zona: rec.subLabel || 'Umum' };
      if (idx >= 0) result.area[idx] = item;
      else result.area.push(item);
    } else if (rec.category === 'pekerja') {
      const idx = result.pekerja.findIndex((p) => p.idPekerja === rec.code);
      const item = {
        idPekerja: rec.code,
        namaPekerja: rec.label,
        jabatan: rec.subLabel || 'Tim K3',
        statusInspektor: (rec.extraA === 'Tidak' ? 'Tidak' : 'Ya') as 'Ya' | 'Tidak',
      };
      if (idx >= 0) result.pekerja[idx] = item;
      else result.pekerja.push(item);
    } else if (rec.category === 'form') {
      const idx = result.formInspeksi.findIndex((f) => f.kodeForm === rec.code);
      const item = {
        kodeForm: rec.code,
        jenisInspeksi: rec.label,
        frekuensi: rec.subLabel || 'Bulanan',
      };
      if (idx >= 0) result.formInspeksi[idx] = item;
      else result.formInspeksi.push(item);
    } else if (rec.category === 'checklist') {
      const jenisInspeksi = rec.extraA || 'Inspeksi APAR';
      const noItem = rec.orderIndex || result.checklistItems.filter((c) => c.jenisInspeksi === jenisInspeksi).length + 1;
      const idx = result.checklistItems.findIndex(
        (c) => c.jenisInspeksi === jenisInspeksi && c.noItem === noItem
      );
      const item = {
        jenisInspeksi,
        noItem,
        itemPemeriksaan: rec.label,
        standarKriteria: rec.subLabel || '-',
      };
      if (idx >= 0) result.checklistItems[idx] = item;
      else result.checklistItems.push(item);
    } else if (rec.category === 'referensi') {
      const group = (rec.code || 'jenisKejadian') as keyof MasterDataBundle['referensi'];
      if (result.referensi[group] && !result.referensi[group].includes(rec.label)) {
        result.referensi[group].push(rec.label);
      }
    }
  }

  return result;
}

export function parseMasterDataCsv(csvText: string): MasterDataBundle {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  const headerIdx = lines.findIndex((l) => l.includes('Kode_Bagian') && l.includes('Kode_Area'));
  if (headerIdx === -1) {
    throw new Error('Format CSV tidak dikenali. Pastikan header Kode_Bagian dan Kode_Area tersedia.');
  }

  const parsed: MasterDataBundle = {
    bagian: [],
    area: [],
    pekerja: [],
    formInspeksi: [],
    checklistItems: [],
    periode: [],
    referensi: {
      jenisKejadian: [],
      tingkatRisiko: [],
      statusTL: [],
      jenisKegiatanK3: [],
      itemApdInfrastruktur: [],
      penyebabLangsung: [],
      sumberData: [],
    },
  };

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = lines[i].split(';').map((c) => c.trim());
    if (cols[0] && cols[1]) {
      parsed.bagian.push({ kodeBagian: cols[0], namaBagian: cols[1] });
    }
    if (cols[3] && cols[4]) {
      parsed.area.push({ kodeArea: cols[3], namaArea: cols[4], zona: cols[5] || '' });
    }
    if (cols[7] && cols[8]) {
      parsed.pekerja.push({
        idPekerja: cols[7],
        namaPekerja: cols[8],
        jabatan: cols[9] || '',
        statusInspektor: cols[10] === 'Tidak' ? 'Tidak' : 'Ya',
      });
    }
    if (cols[12] && cols[13]) {
      parsed.formInspeksi.push({
        kodeForm: cols[12],
        jenisInspeksi: cols[13],
        frekuensi: cols[14] || 'Bulanan',
      });
    }
    if (cols[16] && cols[17] && cols[18]) {
      parsed.checklistItems.push({
        jenisInspeksi: cols[16],
        noItem: Number(cols[17]) || 1,
        itemPemeriksaan: cols[18],
        standarKriteria: cols[19] || '-',
      });
    }
    if (cols[21]) parsed.referensi.jenisKejadian.push(cols[21]);
    if (cols[23]) parsed.referensi.tingkatRisiko.push(cols[23]);
    if (cols[25]) parsed.referensi.statusTL.push(cols[25]);
    if (cols[27]) parsed.referensi.jenisKegiatanK3.push(cols[27]);
    if (cols[29]) parsed.referensi.itemApdInfrastruktur.push(cols[29]);
    if (cols[31]) parsed.referensi.penyebabLangsung.push(cols[31]);
    if (cols[33]) parsed.referensi.sumberData.push(cols[33]);
    if (cols[35] && cols[36]) {
      parsed.periode.push({
        bulanKe: Number(cols[35]) || parsed.periode.length + 1,
        namaBulan: cols[36],
        singkatan: cols[37] || cols[36].slice(0, 3),
        tglMulai: cols[38] || '',
        tglSelesai: cols[39] || '',
        keteranganPola: cols[40] || '',
      });
    }
  }

  if (parsed.periode.length === 0) parsed.periode = DEFAULT_MASTER_DATA.periode;
  return parsed;
}
