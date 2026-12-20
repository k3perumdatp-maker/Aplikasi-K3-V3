import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import { CloudUpload, Download, Edit3, Plus, Power, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { parseMasterDataCsv } from '../data/masterDataSeed';
import type {
  CustomMasterRecord,
  MasterDataBundle,
  MasterRecordCategory,
  ReferensiGroup,
} from '../types/k3';
import { exportSingleModuleExcel, exportToCsv } from '../utils/exportUtils';

interface MasterDataModuleProps {
  masterData: MasterDataBundle;
  customRecords: CustomMasterRecord[];
  isAdmin: boolean;
  isCloudConnected: boolean;
  onAddMasterRecord: (
    data: Omit<CustomMasterRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateMasterRecord: (
    id: string,
    data: Omit<CustomMasterRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteCustomRecord: (id: string) => Promise<void>;
  onImportCsvBundle: (bundle: MasterDataBundle) => void;
  onSyncAllLegacyToCloud: () => Promise<number>;
}

type MasterTab = 'bagian' | 'area' | 'pekerja' | 'form' | 'checklist' | 'referensi' | 'periode';

const REFERENSI_LABELS: Record<ReferensiGroup, string> = {
  jenisKejadian: 'Jenis Kejadian',
  tingkatRisiko: 'Tingkat Risiko',
  statusTL: 'Status Tindak Lanjut (Status_TL)',
  jenisKegiatanK3: 'Jenis Kegiatan K3',
  itemApdInfrastruktur: 'Item APD & Infrastruktur',
  penyebabLangsung: 'Penyebab Langsung',
  sumberData: 'Sumber Data',
};

export function MasterDataModule({
  masterData,
  customRecords,
  isAdmin,
  isCloudConnected,
  onAddMasterRecord,
  onDeleteCustomRecord,
  onImportCsvBundle,
  onSyncAllLegacyToCloud,
  onUpdateMasterRecord,
}: MasterDataModuleProps) {
  const [activeTab, setActiveTab] = useState<MasterTab>('bagian');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncingLegacy, setSyncingLegacy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [subLabel, setSubLabel] = useState('');
  const [extraA, setExtraA] = useState('');
  const [editingRecord, setEditingRecord] = useState<CustomMasterRecord | null>(null);
  const [deleteRecord, setDeleteRecord] = useState<CustomMasterRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [refGroup, setRefGroup] = useState<ReferensiGroup>('jenisKejadian');
  const [checklistFormFilter, setChecklistFormFilter] = useState<string>(
    () => masterData.formInspeksi[0]?.jenisInspeksi || 'Inspeksi APAR'
  );

  const handleSyncOfficialCsv = async () => {
    setFeedback(null);
    try {
      const res = await fetch('/assets/aistudio/MASTER_DATA_LAPORAN_K3_a9b3cb71.csv');
      if (!res.ok) throw new Error('File CSV master data tidak ditemukan');
      const text = await res.text();
      const parsed = parseMasterDataCsv(text);
      onImportCsvBundle(parsed);
      setFeedback(
        `Berhasil memuat ulang ${parsed.bagian.length} Bagian, ${parsed.area.length} Area, ${parsed.formInspeksi.length} Form, dan ${parsed.checklistItems.length} Item Checklist dari CSV resmi.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal membaca file CSV.');
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = parseMasterDataCsv(text);
      onImportCsvBundle(parsed);
      setFeedback(`CSV "${file.name}" berhasil diterapkan.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Format CSV tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportMaster = (fmt: 'csv' | 'xlsx') => {
    const headers = ['Kategori', 'Kode', 'Nama / Label', 'Keterangan / Zona / Jabatan'];
    const rows: (string | number)[][] = [
      ...masterData.bagian.map((b) => ['Bagian', b.kodeBagian, b.namaBagian, '-']),
      ...masterData.area.map((a) => ['Area', a.kodeArea, a.namaArea, a.zona]),
      ...masterData.pekerja.map((p) => ['Pekerja', p.idPekerja, p.namaPekerja, `${p.jabatan} (${p.statusInspektor})`]),
      ...masterData.formInspeksi.map((f) => ['Form Inspeksi', f.kodeForm, f.jenisInspeksi, f.frekuensi]),
      ...masterData.checklistItems.map((c) => ['Checklist', `${c.jenisInspeksi}#${c.noItem}`, c.itemPemeriksaan, c.standarKriteria]),
    ];
    if (fmt === 'csv') exportToCsv('Master_Data_K3_Template_K3.csv', headers, rows);
    else exportSingleModuleExcel('Master_Data_K3_Template_K3.xlsx', 'Master Data K3', headers, rows);
  };

  const handleAddRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setSaving(true);
    try {
      let category: MasterRecordCategory = 'bagian';
      let finalCode = code.trim();
      let finalSub = subLabel.trim();
      let finalExtraA = extraA.trim();
      let orderIndex = 1;

      if (activeTab === 'bagian') {
        category = 'bagian';
        finalCode = finalCode || `BG-${String(masterData.bagian.length + 1).padStart(2, '0')}`;
      } else if (activeTab === 'area') {
        category = 'area';
        finalCode = finalCode || `AR-${String(masterData.area.length + 1).padStart(2, '0')}`;
        finalSub = finalSub || 'Operasional';
      } else if (activeTab === 'pekerja') {
        category = 'pekerja';
        finalCode = finalCode || `PK-${String(masterData.pekerja.length + 1).padStart(3, '0')}`;
        finalSub = finalSub || 'Tim K3';
        finalExtraA = finalExtraA || 'Ya';
      } else if (activeTab === 'form') {
        category = 'form';
        finalCode = finalCode || `FORM-DEM-K3-${masterData.formInspeksi.length + 1}`;
        finalSub = finalSub || 'Bulanan';
      } else if (activeTab === 'checklist') {
        category = 'checklist';
        const targetJenis = extraA.trim() || checklistFormFilter;
        orderIndex = masterData.checklistItems.filter((c) => c.jenisInspeksi === targetJenis).length + 1;
        finalCode = `${targetJenis.slice(0, 12)}-${orderIndex}`;
        finalExtraA = targetJenis;
      } else if (activeTab === 'referensi') {
        category = 'referensi';
        finalCode = refGroup;
      }

      const payload = {
        category,
        code: finalCode,
        label: label.trim(),
        subLabel: finalSub,
        extraA: finalExtraA,
        extraB: '',
        orderIndex,
        active: true,
      };

      if (editingRecord) {
        if (editingRecord.id.startsWith('__builtin__')) {
          await onAddMasterRecord({ ...payload, active: true });
        } else {
          await onUpdateMasterRecord(editingRecord.id, { ...payload, active: editingRecord.active });
        }
      } else {
        await onAddMasterRecord(payload);
      }

      setCode('');
      setLabel('');
      setSubLabel('');
      setExtraA('');
      setEditingRecord(null);
    } finally {
      setSaving(false);
    }
  };

  const q = search.toLowerCase().trim();
  const filteredChecklist = useMemo(
    () =>
      masterData.checklistItems.filter(
        (c) =>
          (checklistFormFilter === 'all' || c.jenisInspeksi === checklistFormFilter) &&
          (!q ||
            c.itemPemeriksaan.toLowerCase().includes(q) ||
            c.standarKriteria.toLowerCase().includes(q) ||
            c.jenisInspeksi.toLowerCase().includes(q))
      ),
    [masterData.checklistItems, checklistFormFilter, q]
  );

  const beginEdit = (record: CustomMasterRecord) => {
    setEditingRecord(record);
    setCode(record.code);
    setLabel(record.label);
    setSubLabel(record.subLabel || '');
    setExtraA(record.extraA || '');
  };

  const beginBuiltinEdit = (
    category: MasterRecordCategory,
    codeValue: string,
    labelValue: string,
    subLabelValue = '',
    extraAValue = ''
  ) => {
    setActiveTab(category);
    beginEdit({
      id: `__builtin__${category}-${codeValue}`,
      category,
      code: codeValue,
      label: labelValue,
      subLabel: subLabelValue,
      extraA: extraAValue,
      active: true,
      createdBy: 'builtin',
    });
  };

  const deleteBuiltin = (
    category: MasterRecordCategory,
    codeValue: string,
    labelValue: string,
    subLabelValue = '',
    extraAValue = '',
    orderIndexValue?: number
  ) => {
    setDeleteRecord({
      id: `__builtin__${category}-${codeValue}`,
      category,
      code: codeValue,
      label: labelValue,
      subLabel: subLabelValue,
      extraA: extraAValue,
      orderIndex: orderIndexValue,
      active: false,
      createdBy: 'builtin',
    });
  };

  const cancelEdit = () => {
    setEditingRecord(null);
    setCode('');
    setLabel('');
    setSubLabel('');
    setExtraA('');
  };

  const toggleActive = async (record: CustomMasterRecord) => {
    setSaving(true);
    try {
      await onUpdateMasterRecord(record.id, {
        category: record.category,
        code: record.code,
        label: record.label,
        subLabel: record.subLabel,
        extraA: record.extraA,
        extraB: record.extraB,
        orderIndex: record.orderIndex,
        active: !record.active,
      });
      setFeedback(record.active ? 'Master data dinonaktifkan.' : 'Master data diaktifkan kembali.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">Master Data Dinamis</h2>
          <p className="text-xs text-slate-500">
            Kelola master data operasional K3 untuk {APP_CONFIG.defaultCompanyName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input ref={fileInputRef} type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
          <button
            type="button"
            onClick={handleSyncOfficialCsv}
            className="h-9 px-3 font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#0B3A53]" /> CSV Resmi
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-3 font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#0B3A53]" /> Impor CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportMaster('xlsx')}
            className="h-9 px-3 font-medium bg-[#0B3A53] text-white rounded-lg hover:bg-[#092e42] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Excel
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs flex items-center justify-between gap-3">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-semibold underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg text-xs">
            {(
              [
                ['bagian', `Bagian (${masterData.bagian.length})`],
                ['area', `Area & Zona (${masterData.area.length})`],
                ['pekerja', `Pekerja (${masterData.pekerja.length})`],
                ['form', `Form (${masterData.formInspeksi.length})`],
                ['checklist', `Checklist (${masterData.checklistItems.length})`],
                ['referensi', 'Referensi'],
                ['periode', 'Periode Cut-Off'],
              ] as Array<[MasterTab, string]>
            ).map(([key, title]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  setSearch('');
                }}
                className={`px-3 py-1.5 font-medium rounded-md cursor-pointer ${
                  activeTab === key ? 'bg-white text-[#0B3A53] shadow-xs' : 'text-slate-600'
                }`}
              >
                {title}
              </button>
            ))}
          </div>

          {activeTab !== 'periode' && (
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari master data..."
                className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
          )}
        </div>

        {activeTab !== 'periode' && (!isCloudConnected || isAdmin) && (
          <form onSubmit={handleAddRecord} className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-end gap-3 text-xs">
            {(activeTab === 'bagian' || activeTab === 'area' || activeTab === 'pekerja' || activeTab === 'form') && (
              <label className="space-y-1 w-32">
                <span className="font-semibold text-slate-700">Kode</span>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Otomatis..."
                  className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                />
              </label>
            )}
            {activeTab === 'checklist' && (
              <label className="space-y-1 w-52">
                <span className="font-semibold text-slate-700">Jenis Inspeksi</span>
                <select
                  value={extraA || checklistFormFilter}
                  onChange={(e) => setExtraA(e.target.value)}
                  className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
                >
                  {masterData.formInspeksi.map((f) => (
                    <option key={f.kodeForm} value={f.jenisInspeksi}>
                      {f.jenisInspeksi}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {activeTab === 'referensi' && (
              <label className="space-y-1 w-56">
                <span className="font-semibold text-slate-700">Kelompok Referensi</span>
                <select
                  value={refGroup}
                  onChange={(e) => setRefGroup(e.target.value as ReferensiGroup)}
                  className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
                >
                  {(Object.keys(REFERENSI_LABELS) as ReferensiGroup[]).map((g) => (
                    <option key={g} value={g}>
                      {REFERENSI_LABELS[g]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="space-y-1 flex-1 min-w-48">
              <span className="font-semibold text-slate-700">Nama / Item / Opsi Baru</span>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Isikan nilai baru..."
                className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
              />
            </label>
            {(activeTab === 'area' || activeTab === 'pekerja' || activeTab === 'form' || activeTab === 'checklist') && (
              <label className="space-y-1 flex-1 min-w-40">
                <span className="font-semibold text-slate-700">
                  {activeTab === 'area' ? 'Zona' : activeTab === 'pekerja' ? 'Jabatan' : activeTab === 'form' ? 'Frekuensi' : 'Standar Kriteria'}
                </span>
                <input
                  type="text"
                  value={subLabel}
                  onChange={(e) => setSubLabel(e.target.value)}
                  className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
                />
              </label>
            )}
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 font-semibold bg-[#0B3A53] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {editingRecord ? <Edit3 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {saving ? 'Menyimpan...' : editingRecord ? 'Simpan Perubahan' : 'Tambah'}
            </button>
            {editingRecord && (
              <button type="button" onClick={cancelEdit} className="h-9 px-3 rounded-lg border border-slate-300 text-slate-600">
                Batal Edit
              </button>
            )}
          </form>
        )}

        <div className="overflow-x-auto max-h-[60vh]">
          {activeTab === 'bagian' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="text-left py-2.5 px-4">Kode</th>
                  <th className="text-left py-2.5 px-4">Nama Bagian / Unit Kerja</th>
                  <th className="text-right py-2.5 px-4">Sumber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masterData.bagian
                  .filter((b) => !q || b.kodeBagian.toLowerCase().includes(q) || b.namaBagian.toLowerCase().includes(q))
                  .map((b) => {
                    const custom = customRecords.find((c) => c.category === 'bagian' && c.code === b.kodeBagian);
                    return (
                      <tr key={b.kodeBagian} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-mono text-slate-600">{b.kodeBagian}</td>
                        <td className="py-2 px-4 font-medium text-slate-900">{b.namaBagian}</td>
                        <td className="py-2 px-4 text-right">
                          {custom ? (
                            <span className="inline-flex items-center gap-2">
                              <button type="button" onClick={() => beginEdit(custom)} className="text-[#0B6B87] hover:underline">
                                <Edit3 className="mr-1 inline h-3.5 w-3.5" />Edit
                              </button>
                              <button type="button" onClick={() => toggleActive(custom)} className={custom.active ? 'text-amber-700 hover:underline' : 'text-emerald-700 hover:underline'}>
                                <Power className="mr-1 inline h-3.5 w-3.5" />{custom.active ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                              <button type="button" onClick={() => setDeleteRecord(custom)} className="text-red-600 hover:underline">
                                <Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus
                              </button>
                            </span>
                          ) : (
                            isAdmin ? (
                              <span className="inline-flex items-center gap-2">
                                <button type="button" onClick={() => beginBuiltinEdit('bagian', b.kodeBagian, b.namaBagian)} className="text-[#0B6B87] hover:underline"><Edit3 className="mr-1 inline h-3.5 w-3.5" />Edit</button>
                                <button type="button" onClick={() => deleteBuiltin('bagian', b.kodeBagian, b.namaBagian)} className="text-red-600 hover:underline"><Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus</button>
                              </span>
                            ) : (
                              <span className="text-slate-400">Master CSV</span>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}

          {activeTab === 'area' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="text-left py-2.5 px-4">Kode</th>
                  <th className="text-left py-2.5 px-4">Nama Area / Lokasi</th>
                  <th className="text-left py-2.5 px-4">Zona Operasional</th>
                  <th className="text-right py-2.5 px-4">Sumber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masterData.area
                  .filter((a) => !q || a.kodeArea.toLowerCase().includes(q) || a.namaArea.toLowerCase().includes(q) || a.zona.toLowerCase().includes(q))
                  .map((a) => {
                    const custom = customRecords.find((c) => c.category === 'area' && c.code === a.kodeArea);
                    return (
                      <tr key={a.kodeArea} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-mono text-slate-600">{a.kodeArea}</td>
                        <td className="py-2 px-4 font-medium text-slate-900">{a.namaArea}</td>
                        <td className="py-2 px-4 text-slate-600">{a.zona}</td>
                        <td className="py-2 px-4 text-right">
                          {custom ? (
                            <span className="inline-flex items-center gap-2">
                              <button type="button" onClick={() => beginEdit(custom)} className="text-[#0B6B87] hover:underline">
                                <Edit3 className="mr-1 inline h-3.5 w-3.5" />Edit
                              </button>
                              <button type="button" onClick={() => toggleActive(custom)} className={custom.active ? 'text-amber-700 hover:underline' : 'text-emerald-700 hover:underline'}>
                                <Power className="mr-1 inline h-3.5 w-3.5" />{custom.active ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                              <button type="button" onClick={() => setDeleteRecord(custom)} className="text-red-600 hover:underline">
                                <Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus
                              </button>
                            </span>
                          ) : (
                            isAdmin ? (
                              <span className="inline-flex items-center gap-2">
                                <button type="button" onClick={() => beginBuiltinEdit('area', a.kodeArea, a.namaArea, a.zona)} className="text-[#0B6B87] hover:underline"><Edit3 className="mr-1 inline h-3.5 w-3.5" />Edit</button>
                                <button type="button" onClick={() => deleteBuiltin('area', a.kodeArea, a.namaArea, a.zona)} className="text-red-600 hover:underline"><Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus</button>
                              </span>
                            ) : (
                              <span className="text-slate-400">Master CSV</span>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}

          {activeTab === 'pekerja' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="text-left py-2.5 px-4">ID</th>
                  <th className="text-left py-2.5 px-4">Nama Pekerja</th>
                  <th className="text-left py-2.5 px-4">Jabatan</th>
                  <th className="text-left py-2.5 px-4">Inspektor</th>
                  <th className="text-right py-2.5 px-4">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masterData.pekerja
                  .filter((p) => !q || p.namaPekerja.toLowerCase().includes(q) || p.jabatan.toLowerCase().includes(q))
                  .map((p) => {
                    const custom = customRecords.find((c) => c.category === 'pekerja' && c.code === p.idPekerja);
                    return (
                      <tr key={p.idPekerja} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-mono text-slate-600">{p.idPekerja}</td>
                        <td className="py-2 px-4 font-medium text-slate-900">{p.namaPekerja}</td>
                        <td className="py-2 px-4 text-slate-600">{p.jabatan}</td>
                        <td className="py-2 px-4 font-semibold text-emerald-700">{p.statusInspektor}</td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          {isAdmin && (
                            <span className="inline-flex items-center gap-2">
                              <button type="button" onClick={() => custom ? beginEdit(custom) : beginBuiltinEdit('pekerja', p.idPekerja, p.namaPekerja, p.jabatan, p.statusInspektor)} className="text-[#0B6B87] hover:underline">
                                <Edit3 className="mr-1 inline h-3.5 w-3.5" />Edit
                              </button>
                              <button type="button" onClick={() => custom ? setDeleteRecord(custom) : deleteBuiltin('pekerja', p.idPekerja, p.namaPekerja, p.jabatan, p.statusInspektor)} className="text-red-600 hover:underline">
                                <Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}

          {activeTab === 'form' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="text-left py-2.5 px-4">Jenis Inspeksi</th>
                  <th className="text-left py-2.5 px-4">Frekuensi</th>
                  <th className="text-right py-2.5 px-4">Jumlah Butir</th>
                  <th className="text-right py-2.5 px-4">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masterData.formInspeksi.map((f) => {
                  const custom = customRecords.find((c) => c.category === 'form' && c.code === f.kodeForm);
                  return (
                    <tr key={f.kodeForm} className="hover:bg-slate-50">
                      <td className="py-2 px-4 font-medium text-slate-900">{f.jenisInspeksi}</td>
                      <td className="py-2 px-4 text-slate-600">{f.frekuensi}</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums">
                        {masterData.checklistItems.filter((c) => c.jenisInspeksi === f.jenisInspeksi).length}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        {isAdmin && (
                          <span className="inline-flex items-center gap-2">
                            <button type="button" onClick={() => custom ? beginEdit(custom) : beginBuiltinEdit('form', f.kodeForm, f.jenisInspeksi, f.frekuensi)} className="text-[#0B6B87] hover:underline"><Edit3 className="mr-1 inline h-3.5 w-3.5" />Edit</button>
                            <button type="button" onClick={() => custom ? setDeleteRecord(custom) : deleteBuiltin('form', f.kodeForm, f.jenisInspeksi, f.frekuensi)} className="text-red-600 hover:underline"><Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activeTab === 'checklist' && (
            <div>
              <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">Filter Form:</span>
                <select
                  value={checklistFormFilter}
                  onChange={(e) => setChecklistFormFilter(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1 bg-white"
                >
                  <option value="all">Semua ({masterData.checklistItems.length})</option>
                  {masterData.formInspeksi.map((f) => (
                    <option key={f.kodeForm} value={f.jenisInspeksi}>
                      {f.jenisInspeksi}
                    </option>
                  ))}
                </select>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left py-2.5 px-4">Jenis Inspeksi</th>
                    <th className="text-left py-2.5 px-3">No</th>
                    <th className="text-left py-2.5 px-3">Item Pemeriksaan</th>
                    <th className="text-left py-2.5 px-4">Standar Kriteria</th>
                    <th className="text-right py-2.5 px-4">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredChecklist.map((c, idx) => {
                    const custom = customRecords.find((r) => r.category === 'checklist' && r.extraA === c.jenisInspeksi && r.orderIndex === c.noItem);
                    return (
                      <tr key={`${c.jenisInspeksi}-${c.noItem}-${idx}`} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-medium text-[#0B3A53]">{c.jenisInspeksi}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{c.noItem}</td>
                        <td className="py-2 px-3 font-medium text-slate-900">{c.itemPemeriksaan}</td>
                        <td className="py-2 px-4 text-slate-600">{c.standarKriteria}</td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          {isAdmin && (
                            <span className="inline-flex items-center gap-2">
                              <button type="button" onClick={() => custom ? beginEdit(custom) : beginBuiltinEdit('checklist', `${c.jenisInspeksi}-${c.noItem}`, c.itemPemeriksaan, c.standarKriteria, c.jenisInspeksi)} className="text-[#0B6B87] hover:underline"><Edit3 className="mr-1 inline h-3.5 w-3.5" />Edit</button>
                              <button type="button" onClick={() => custom ? setDeleteRecord(custom) : deleteBuiltin('checklist', `${c.jenisInspeksi}-${c.noItem}`, c.itemPemeriksaan, c.standarKriteria, c.jenisInspeksi, c.noItem)} className="text-red-600 hover:underline"><Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus</button>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'referensi' && (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {(Object.keys(REFERENSI_LABELS) as ReferensiGroup[]).map((g) => (
                <div key={g} className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                  <p className="font-bold text-[#0B3A53] border-b border-slate-100 pb-1.5">{REFERENSI_LABELS[g]}</p>
                  <ul className="space-y-1 text-slate-700">
                    {masterData.referensi[g].map((val, i) => (
                      <li key={i} className="flex items-start justify-between gap-2">
                        <span>{i + 1}. {val}</span>
                        {isAdmin && (
                          <span className="shrink-0 inline-flex gap-1">
                            {(() => {
                              const custom = customRecords.find((c) => c.category === 'referensi' && c.code === g && c.label === val);
                              return (
                                <>
                                  {custom ? (
                                    <button type="button" onClick={() => beginEdit(custom)} className="text-[#0B6B87] hover:underline" title="Edit referensi"><Edit3 className="h-3.5 w-3.5" /></button>
                                  ) : (
                                    <button type="button" onClick={() => beginBuiltinEdit('referensi', g, val)} className="text-[#0B6B87] hover:underline" title="Edit referensi"><Edit3 className="h-3.5 w-3.5" /></button>
                                  )}
                                  <button type="button" onClick={() => custom ? setDeleteRecord(custom) : deleteBuiltin('referensi', g, val)} className="text-red-600 hover:text-red-800" title="Hapus referensi"><Trash2 className="h-3.5 w-3.5" /></button>
                                </>
                              );
                            })()}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'periode' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left py-2.5 px-4">Bulan</th>
                  <th className="text-left py-2.5 px-3">Nama Periode</th>
                  <th className="text-left py-2.5 px-3">Mulai</th>
                  <th className="text-left py-2.5 px-3">Selesai</th>
                  <th className="text-left py-2.5 px-4">Keterangan Pola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masterData.periode.map((p) => (
                    <tr key={p.bulanKe} className="hover:bg-slate-50">
                      <td className="py-2 px-4 font-mono">{p.bulanKe}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{p.namaBulan}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{p.tglMulai}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{p.tglSelesai}</td>
                      <td className="py-2 px-4 text-slate-600">{p.keteranganPola}</td>
                    </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <ConfirmDeleteModal
        open={Boolean(deleteRecord)}
        title="Hapus master data?"
        description={deleteRecord ? `${deleteRecord.code} — ${deleteRecord.label}. Data akan dihapus permanen hanya bila tidak digunakan oleh laporan.` : ''}
        loading={deleteLoading}
        onCancel={() => setDeleteRecord(null)}
        onConfirm={async () => {
          if (!deleteRecord) return;
          setDeleteLoading(true);
          try {
            if (deleteRecord.id.startsWith('__builtin__')) {
              await onAddMasterRecord({
                category: deleteRecord.category,
                code: deleteRecord.code,
                label: deleteRecord.label,
                subLabel: deleteRecord.subLabel,
                extraA: deleteRecord.extraA,
                extraB: deleteRecord.extraB,
                orderIndex: deleteRecord.orderIndex,
                active: false,
              });
            } else {
              await onDeleteCustomRecord(deleteRecord.id);
            }
            setDeleteRecord(null);
          } finally {
            setDeleteLoading(false);
          }
        }}
      />
    </div>
  );
}
