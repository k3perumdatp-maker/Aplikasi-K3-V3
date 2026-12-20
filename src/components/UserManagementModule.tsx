import { useMemo, useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import {
  Activity,
  CheckCircle2,
  KeyRound,
  Pencil,
  Search,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  USER_ROLES_LIST,
  type AuditLogEntry,
  type MasterDataBundle,
  type UserRoleAssignment,
  type UserRoleName,
} from '../types/k3';

interface UserManagementModuleProps {
  roles: UserRoleAssignment[];
  auditLogs: AuditLogEntry[];
  masterData: MasterDataBundle;
  isAdmin: boolean;
  isCloudMode: boolean;
  currentUid: string;
  onUpsertRole: (
    entry: Omit<UserRoleAssignment, 'assignedBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onRemoveRole: (uid: string) => Promise<void>;
  onCreateInvitation: (email: string, role: UserRoleName) => Promise<string>;
}

const ROLE_MATRICES: Array<{ role: UserRoleName; scope: string }> = [
  { role: 'Administrator', scope: 'Akses penuh seluruh modul, manajemen user & penghapusan data.' },
  { role: 'Penanggung Jawab K3', scope: 'Akses penuh pengawasan, persetujuan dokumen, verifikasi CAPA & audit.' },
  { role: 'Ketua Tim K3', scope: 'Akses penuh pengesahan laporan bulanan, verifikasi CAPA, audit & user.' },
  { role: 'Sekretaris Tim K3', scope: 'Verifikasi & penutupan CAPA, kelola dokumen SMK3, audit & jam kerja.' },
  { role: 'Koordinator', scope: 'Verifikasi lapangan, penutupan CAPA, audit internal & monitoring unit.' },
  { role: 'Anggota Tim K3', scope: 'Input & pembaruan inspeksi, insiden, IBPR, pelatihan & unggah bukti CAPA.' },
  { role: 'Kepala Unit', scope: 'Lihat & tindak lanjuti temuan, inspeksi & CAPA khusus pada unit kerjanya.' },
  { role: 'Direksi / Manajemen', scope: 'Akses baca lintas seluruh unit untuk pemantauan kinerja, audit & laporan.' },
];

export function UserManagementModule({
  roles,
  auditLogs,
  masterData,
  isAdmin,
  isCloudMode,
  currentUid,
  onUpsertRole,
  onRemoveRole,
  onCreateInvitation,
}: UserManagementModuleProps) {
  const [tab, setTab] = useState<'roles' | 'logs'>('roles');
  const [searchLog, setSearchLog] = useState('');
  const [saving, setSaving] = useState(false);

  // Form states
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [nama, setNama] = useState('');
  const [jabatan, setJabatan] = useState('Anggota Tim K3');
  const [role, setRole] = useState<UserRoleName>('Anggota Tim K3');
  const [unitKode, setUnitKode] = useState('ALL');
  const [invitationEmail, setInvitationEmail] = useState('');
  const [invitationRole, setInvitationRole] = useState<UserRoleName>('Anggota Tim K3');
  const [invitationCode, setInvitationCode] = useState('');
  const [editingUid, setEditingUid] = useState('');
  const [editDraft, setEditDraft] = useState<UserRoleAssignment | null>(null);

  const filteredLogs = useMemo(() => {
    const q = searchLog.toLowerCase().trim();
    return auditLogs
      .filter((l) => {
        if (!q) return true;
        return (
          l.actorName.toLowerCase().includes(q) ||
          l.module.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q)
        );
      })
      .slice(0, 120);
  }, [auditLogs, searchLog]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!uid.trim() || !nama.trim()) return;
    setSaving(true);
    try {
      await onUpsertRole({
        uid: uid.trim(),
        email: email.trim() || '-',
        nama: nama.trim(),
        jabatan: jabatan.trim() || role,
        role,
        unitKode: role === 'Kepala Unit' ? (unitKode === 'ALL' ? masterData.bagian[0]?.kodeBagian || 'BG-07' : unitKode) : 'ALL',
        active: true,
      });
      setUid('');
      setEmail('');
      setNama('');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (entry: UserRoleAssignment) => {
    setEditingUid(entry.uid);
    setEditDraft({ ...entry });
  };

  const cancelEdit = () => {
    setEditingUid('');
    setEditDraft(null);
  };

  const saveEdit = async () => {
    if (!editDraft) return;
    setSaving(true);
    try {
      await onUpsertRole({
        uid: editDraft.uid,
        tenantId: editDraft.tenantId,
        email: editDraft.email.trim(),
        nama: editDraft.nama.trim(),
        jabatan: editDraft.jabatan.trim(),
        role: editDraft.role,
        unitKode: editDraft.role === 'Kepala Unit'
          ? (editDraft.unitKode === 'ALL'
            ? masterData.bagian[0]?.kodeBagian || 'BG-07'
            : editDraft.unitKode)
          : 'ALL',
        active: editDraft.active,
      });
      cancelEdit();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B3A53]">Manajemen Pengguna, Hak Akses (RBAC) &amp; Audit Trail</h2>
          <p className="text-xs text-slate-500">
            Pengelolaan 8 peran pengguna sesuai kewenangan operasional SMK3 dan pemantauan jejak aktivitas (audit trail).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              tab === 'roles' ? 'bg-[#0B3A53] text-white' : 'text-slate-600'
            }`}
          >
            Hak Akses Peran ({roles.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              tab === 'logs' ? 'bg-[#0B3A53] text-white' : 'text-slate-600'
            }`}
          >
            Audit Trail ({auditLogs.length})
          </button>
        </div>
      </div>

      {tab === 'roles' ? (
        <>
          {/* Role Matrix Summary */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-bold text-[#0B3A53] flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-700" /> Matriks Kewenangan 8 Peran Sistem K3
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {ROLE_MATRICES.map((m) => (
                <div key={m.role} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                  <p className="font-bold text-[#0B3A53]">{APP_CONFIG.roleLabels?.[m.role] || m.role}</p>
                  <p className="text-[11px] text-slate-600 mt-1">{m.scope}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Current User UID Helper */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0B3A53]" />
              <span>
                Status Koneksi: <strong>{isCloudMode ? 'Cloud Firestore Aktif' : 'Mode Preview Lokal (Masuk Google untuk kelola akun Cloud)'}</strong>
              </span>
            </div>
            {currentUid && (
              <span className="font-mono text-[11px] text-slate-600">UID Sesi Anda: {currentUid}</span>
            )}
          </div>

          {isAdmin && (
            <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-[#0B3A53] border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-emerald-700" /> Tambah / Perbarui Hak Akses Pengguna
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Firebase User UID</span>
                  <input
                    type="text"
                    required
                    value={uid}
                    onChange={(e) => setUid(e.target.value)}
                    placeholder="Salin UID akun Google pengguna..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Email Google</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={APP_CONFIG.adminEmailDefault}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Nama Lengkap</span>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama & gelar..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Jabatan Struktural</span>
                  <input
                    type="text"
                    required
                    value={jabatan}
                    onChange={(e) => setJabatan(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Peran (Role RBAC)</span>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRoleName)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    {USER_ROLES_LIST.map((r) => (
                      <option key={r} value={r}>
                        {APP_CONFIG.roleLabels?.[r] || r}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700">Cakupan Unit Kerja</span>
                  <select
                    disabled={role !== 'Kepala Unit'}
                    value={role === 'Kepala Unit' ? unitKode : 'ALL'}
                    onChange={(e) => setUnitKode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-50"
                  >
                    <option value="ALL">Seluruh Unit (ALL)</option>
                    {masterData.bagian.map((b) => (
                      <option key={b.kodeBagian} value={b.kodeBagian}>
                        {b.kodeBagian} — {b.namaBagian}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0B3A53] hover:bg-[#092e42] text-white px-5 py-2 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Hak Akses Pengguna'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B3A53]">Undang Pengguna ke Perusahaan</h3>
              <p className="text-xs text-slate-500">Kirim kode undangan kepada pengguna agar ia mendaftar dalam tenant ini.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_220px_auto] gap-3 items-end">
              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-slate-700">Email pengguna</span>
                <input
                  type="email"
                  value={invitationEmail}
                  onChange={(event) => setInvitationEmail(event.target.value)}
                  placeholder="nama@perusahaan.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-slate-700">Peran</span>
                <select
                  value={invitationRole}
                  onChange={(event) => setInvitationRole(event.target.value as UserRoleName)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {USER_ROLES_LIST.map((roleName) => (
                    <option key={roleName} value={roleName}>{APP_CONFIG.roleLabels?.[roleName] || roleName}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!invitationEmail.trim() || saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    const code = await onCreateInvitation(invitationEmail.trim(), invitationRole);
                    setInvitationCode(code);
                  } finally {
                    setSaving(false);
                  }
                }}
                className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white disabled:opacity-50"
              >
                Buat Undangan
              </button>
            </div>
            {invitationCode && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                Kode undangan: <strong className="font-mono">{invitationCode}</strong>
              </div>
            )}
          </div>

          {/* Assigned Roles Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Nama &amp; UID</th>
                    <th className="text-left px-3 py-3 font-semibold">Email &amp; Jabatan</th>
                    <th className="text-left px-3 py-3 font-semibold">Peran RBAC</th>
                    <th className="text-left px-3 py-3 font-semibold">Unit Cakupan</th>
                    <th className="text-left px-3 py-3 font-semibold">Status</th>
                    <th className="text-right px-4 py-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roles.map((r) => (
                    <tr key={r.uid} className="hover:bg-slate-50">
                      {editingUid === r.uid && editDraft ? (
                        <>
                          <td className="px-4 py-3">
                            <input
                              value={editDraft.nama}
                              onChange={(e) => setEditDraft({ ...editDraft, nama: e.target.value })}
                              className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold"
                            />
                            <p className="mt-1 font-mono text-[11px] text-slate-400">{r.uid}</p>
                          </td>
                          <td className="px-3 py-3 space-y-1.5">
                            <input
                              type="email"
                              value={editDraft.email}
                              onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })}
                              className="w-full rounded border border-slate-300 px-2 py-1.5"
                            />
                            <input
                              value={editDraft.jabatan}
                              onChange={(e) => setEditDraft({ ...editDraft, jabatan: e.target.value })}
                              className="w-full rounded border border-slate-300 px-2 py-1.5"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={editDraft.role}
                              onChange={(e) => setEditDraft({ ...editDraft, role: e.target.value as UserRoleName })}
                              className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold"
                            >
                              {USER_ROLES_LIST.map((roleName) => (
                                <option key={roleName} value={roleName}>
                                  {APP_CONFIG.roleLabels?.[roleName] || roleName}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={editDraft.role === 'Kepala Unit' ? editDraft.unitKode : 'ALL'}
                              disabled={editDraft.role !== 'Kepala Unit'}
                              onChange={(e) => setEditDraft({ ...editDraft, unitKode: e.target.value })}
                              className="w-full rounded border border-slate-300 px-2 py-1.5 disabled:bg-slate-50"
                            >
                              <option value="ALL">ALL</option>
                              {masterData.bagian.map((b) => (
                                <option key={b.kodeBagian} value={b.kodeBagian}>{b.kodeBagian}</option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setEditDraft({ ...editDraft, active: !editDraft.active })}
                              className={`rounded border px-2 py-1.5 font-medium ${editDraft.active ? 'border-emerald-200 text-emerald-700' : 'border-red-200 text-red-700'}`}
                            >
                              {editDraft.active ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              disabled={saving || !editDraft.nama.trim()}
                              onClick={saveEdit}
                              className="rounded bg-[#0B3A53] px-2.5 py-1.5 text-white disabled:opacity-50"
                            >
                              {saving ? 'Menyimpan...' : 'Simpan'}
                            </button>
                            <button type="button" onClick={cancelEdit} className="text-slate-600 hover:underline">
                              Batal
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{r.nama}</p>
                            <p className="font-mono text-[11px] text-slate-400">{r.uid}</p>
                          </td>
                          <td className="px-3 py-3">
                            <p className="text-slate-700">{r.email || '-'}</p>
                            <p className="text-[11px] text-slate-500">{r.jabatan}</p>
                          </td>
                          <td className="px-3 py-3 font-semibold text-[#0B3A53]">
                            {APP_CONFIG.roleLabels?.[r.role] || r.role}
                          </td>
                          <td className="px-3 py-3 font-mono text-slate-700">{r.unitKode}</td>
                          <td className="px-3 py-3">
                            <span className={`inline-flex items-center gap-1 font-medium ${r.active ? 'text-emerald-700' : 'text-red-700'}`}>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {r.active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEdit(r)}
                                  className="inline-flex items-center gap-1 text-[#0B3A53] hover:underline cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onUpsertRole({ ...r, active: !r.active })}
                                  className="text-[#0B3A53] hover:underline cursor-pointer"
                                >
                                  {r.active ? 'Nonaktifkan' : 'Aktifkan'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveRole(r.uid)}
                                  className="text-red-600 hover:text-red-800 cursor-pointer"
                                  title="Hapus Peran"
                                >
                                  <Trash2 className="w-3.5 h-3.5 inline" />
                                </button>
                              </>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {roles.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Menunggu sinkronisasi daftar pengguna tenant.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchLog}
                onChange={(e) => setSearchLog(e.target.value)}
                placeholder="Cari aktor, modul, aksi, ringkasan..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
              />
            </div>
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-emerald-700" /> Rekaman Audit Trail Sistem
            </span>
          </div>
          <div className="overflow-x-auto max-h-[60vh]">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Aktor &amp; Peran</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Modul &amp; Aksi</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Target</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Ringkasan Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-slate-900">{l.actorName}</p>
                      <p className="text-[11px] text-slate-500">{l.actorRole}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-[#0B3A53]">{l.module}</p>
                      <p className="font-mono text-[11px] text-slate-500">{l.action}</p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{l.targetId}</td>
                    <td className="px-4 py-2.5 text-slate-700">{l.summary}</td>
                  </tr>
                ))}
                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                      Belum ada rekaman audit trail tersedia.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
