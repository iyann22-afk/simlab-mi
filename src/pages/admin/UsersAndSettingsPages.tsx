import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Save, Shield, Trash2, Users, Wrench } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type {
  AppRole,
  Laboratory,
  LaboratoryRule,
  OrganizationMember,
  Profile,
  TechnicianDirectory,
} from '../../types/database';
import { ROLE_LABELS } from '../../utils/rbac';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { ActionReasonDialog } from '../../components/common/ModalDialog';
import { formatSupabaseError, isMissingSchemaObjectError } from '../../utils/format';
import { normalizeBuildingName } from '../../data/officialContacts';

export function UsersPage() {
  const { profile, role } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setUsers((data ?? []) as Profile[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const updateUser = async (target: Profile, patch: Partial<Pick<Profile, 'role' | 'is_active'>>) => {
    if (!supabase) return;
    const { error: err } = await supabase.from('profiles').update(patch).eq('id', target.id);
    if (err) {
      setError(err.message);
      return;
    }
    await recordAuditLog({
      actorId: profile?.id,
      actorRole: role,
      action: 'UPDATE_USER_ROLE',
      entityTable: 'profiles',
      entityId: target.id,
      summary: `Memperbarui akun ${target.email}: ${JSON.stringify(patch)}`,
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Manajemen Pengguna &amp; Role</h1>
        <p className="text-xs text-slate-400">
          Pembuatan akun baru dilakukan oleh Super Admin SILABSMI melalui Supabase Auth Dashboard / undangan resmi. Role disimpan pada tabel <code className="text-cyan-300">profiles</code> yang dilindungi RLS.
        </p>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : users.length === 0 ? (
        <EmptyState title="Belum Ada Data Pengguna" />
      ) : (
        <div className="surface-admin overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
              <tr>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">NIP / NIM</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-white">{u.full_name}</td>
                  <td className="px-4 py-3 text-slate-300">{u.email}</td>
                  <td className="px-4 py-3 font-mono text-slate-400">{u.nip_nim || '—'}</td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={u.id === profile?.id}
                      onChange={(e) => updateUser(u, { role: e.target.value as AppRole })}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-white disabled:opacity-50"
                    >
                      {Object.entries(ROLE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={u.id === profile?.id}
                      onClick={() => updateUser(u, { is_active: !u.is_active })}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium disabled:opacity-50 ${
                        u.is_active
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {u.is_active ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function OrganizationAdminPage() {
  const { profile, role } = useAuth();
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OrganizationMember | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    academic_title: '',
    position_title: '',
    role_type: 'kepala_lab' as OrganizationMember['role_type'],
    duties: '',
    official_contact: '',
    sort_order: 1,
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: err } = await supabase
      .from('organization_members')
      .select('*')
      .order('sort_order', { ascending: true });
    if (err) setError(err.message);
    else setMembers((data ?? []) as OrganizationMember[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const { error: err } = await supabase.from('organization_members').insert({
      full_name: form.full_name.trim(),
      academic_title: form.academic_title.trim() || null,
      position_title: form.position_title.trim(),
      role_type: form.role_type,
      duties: form.duties.trim() || null,
      official_contact: form.official_contact.trim() || null,
      sort_order: Number(form.sort_order),
      is_published: true,
    });
    if (err) {
      setError(err.message);
      return;
    }
    await recordAuditLog({
      actorId: profile?.id,
      actorRole: role,
      action: 'CREATE_ORG_MEMBER',
      entityTable: 'organization_members',
      summary: `Menambah pengurus ${form.full_name} (${form.position_title})`,
    });
    setForm({
      full_name: '',
      academic_title: '',
      position_title: '',
      role_type: 'kepala_lab',
      duties: '',
      official_contact: '',
      sort_order: members.length + 1,
    });
    await load();
  };

  const confirmDelete = async () => {
    if (!supabase || !deleteTarget) return;
    const { error: err } = await supabase.from('organization_members').delete().eq('id', deleteTarget.id);
    if (err) throw new Error(err.message);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Struktur Organisasi Laboratorium</h1>
        <p className="text-xs text-slate-400">
          Isi data resmi Ketua Jurusan, Ketua Program Studi, Kepala Laboratorium, dan Teknisi.
        </p>
      </div>

      <form onSubmit={handleAdd} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-3">
        <input
          required
          placeholder="Nama Lengkap *"
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          placeholder="Gelar Akademik (cth: S.Kom., M.T.I.)"
          value={form.academic_title}
          onChange={(e) => setForm({ ...form, academic_title: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <select
          value={form.role_type}
          onChange={(e) => setForm({ ...form, role_type: e.target.value as OrganizationMember['role_type'] })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        >
          <option value="kajur">Ketua Jurusan</option>
          <option value="kaprodi">Ketua Program Studi</option>
          <option value="kepala_lab">Kepala Laboratorium</option>
          <option value="teknisi">Teknisi / Laboran</option>
        </select>
        <input
          required
          placeholder="Nama Jabatan *"
          value={form.position_title}
          onChange={(e) => setForm({ ...form, position_title: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          placeholder="Kontak Resmi (opsional)"
          value={form.official_contact}
          onChange={(e) => setForm({ ...form, official_contact: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          type="number"
          placeholder="Urutan"
          value={form.sort_order}
          onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          placeholder="Deskripsi Tugas"
          value={form.duties}
          onChange={(e) => setForm({ ...form, duties: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white sm:col-span-2"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950"
        >
          <Plus className="h-3.5 w-3.5" /> Tambah Pengurus
        </button>
      </form>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : members.length === 0 ? (
        <EmptyState title="Belum Ada Data Pengurus" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <div key={m.id} className="surface-admin flex items-start justify-between rounded-2xl p-4 text-xs">
              <div>
                <span className="font-mono text-[10px] uppercase text-cyan-300">{m.position_title}</span>
                <p className="mt-1 font-display text-sm font-bold text-white">
                  {m.full_name}
                  {m.academic_title ? `, ${m.academic_title}` : ''}
                </p>
                {m.duties ? <p className="mt-1 text-slate-400">{m.duties}</p> : null}
              </div>
              <button
                type="button"
                aria-label={`Hapus pengurus ${m.full_name}`}
                onClick={() => setDeleteTarget(m)}
                className="text-rose-300 hover:text-rose-200"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ActionReasonDialog
        open={Boolean(deleteTarget)}
        title="Hapus Data Pengurus?"
        description={deleteTarget ? `Pengurus "${deleteTarget.full_name}" akan dihapus dari struktur.` : undefined}
        danger
        confirmLabel="Hapus"
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export function TechniciansPage() {
  const { profile, can } = useAuth();
  const canWrite = can('directory.write');
  const [technicians, setTechnicians] = useState<TechnicianDirectory[]>([]);
  const [techProfiles, setTechProfiles] = useState<Profile[]>([]);
  const [orgTechs, setOrgTechs] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [schemaNotice, setSchemaNotice] = useState<string | null>(null);
  const [editingTech, setEditingTech] = useState<TechnicianDirectory | null>(null);
  const [nipInput, setNipInput] = useState('');
  const [userIdInput, setUserIdInput] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setSchemaNotice(null);
    const [tRes, pRes, oRes] = await Promise.all([
      supabase
        .from('technicians')
        .select('*, user:profiles!technicians_user_id_fkey(id, full_name, email, role, is_active)')
        .order('full_name', { ascending: true }),
      supabase.from('profiles').select('*').eq('role', 'teknisi'),
      supabase.from('organization_members').select('*').eq('role_type', 'teknisi'),
    ]);
    if (tRes.error) {
      if (isMissingSchemaObjectError(tRes.error)) {
        setSchemaNotice(
          formatSupabaseError(
            tRes.error,
            'Tabel teknisi belum tersedia',
            'Terapkan migration 202612020006 agar direktori teknisi aktif di database Supabase.'
          )
        );
        setTechnicians([]);
      } else {
        setError(formatSupabaseError(tRes.error, 'Gagal memuat direktori teknisi'));
      }
    } else {
      setTechnicians((tRes.data ?? []) as TechnicianDirectory[]);
    }

    if (pRes.error) setError(formatSupabaseError(pRes.error, 'Gagal memuat profil teknisi'));
    else if (oRes.error) setError(formatSupabaseError(oRes.error, 'Gagal memuat struktur teknisi'));
    else {
      setTechProfiles((pRes.data ?? []) as Profile[]);
      setOrgTechs((oRes.data ?? []) as OrganizationMember[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const saveTechnicianLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !editingTech) return;
    setSaving(true);
    setError(null);
    const { error: upErr } = await supabase
      .from('technicians')
      .update({
        nip: nipInput.trim() || null,
        user_id: userIdInput || null,
      })
      .eq('id', editingTech.id);
    if (upErr) {
      setError(upErr.message);
      setSaving(false);
      return;
    }
    await recordAuditLog({
      actorId: profile?.id,
      action: 'UPDATE_TECHNICIAN',
      entityTable: 'technicians',
      entityId: editingTech.id,
      summary: `Memperbarui data teknisi ${editingTech.full_name}`,
    });
    setEditingTech(null);
    setSaving(false);
    await load();
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Data Teknisi Laboratorium</h1>
        <p className="text-xs text-slate-400">
          Satu teknisi melayani operasional Laboratorium Software 1 (SW1) dan Software 2 (SW2) di Gedung Sakura.
        </p>
      </div>

      {schemaNotice ? (
        <ErrorState message={schemaNotice} onRetry={load} />
      ) : null}

      {technicians.length === 0 && techProfiles.length === 0 && orgTechs.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Teknisi"
          description="Terapkan migration direktori teknisi atau tetapkan role Teknisi pada menu Pengguna."
        />
      ) : (
        <div className="space-y-4">
          {technicians.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {technicians.map((tech) => (
                <div key={tech.id} className="surface-admin space-y-3 rounded-2xl p-5 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                        <Wrench className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="font-mono text-[10px] uppercase text-teal-300">
                          {tech.personnel_type}
                        </span>
                        <p className="font-display text-sm font-bold text-white">
                          {tech.full_name}
                          {tech.academic_title ? `, ${tech.academic_title}` : ''}
                        </p>
                        <p className="text-slate-400">{tech.position_title}</p>
                      </div>
                    </div>
                    {canWrite ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTech(tech);
                          setNipInput(tech.nip ?? '');
                          setUserIdInput(tech.user_id ?? '');
                        }}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-400/50"
                      >
                        Lengkapi NIP / Akun
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                    <div>
                      <span className="text-slate-500">Penempatan</span>
                      <p className="font-mono font-semibold text-cyan-300">
                        {tech.room_scopes.join(' & ')} · {tech.building}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">NIP</span>
                      <p className="font-mono text-slate-200">{tech.nip || 'Belum diberikan'}</p>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500">Akun SILABSMI</span>
                      <p className="text-slate-300">
                        {tech.user ? `${tech.user.full_name} (${tech.user.email})` : 'Belum terhubung'}
                      </p>
                    </div>
                  </div>
                  {editingTech?.id === tech.id ? (
                    <form onSubmit={saveTechnicianLink} className="space-y-2 border-t border-slate-800 pt-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          value={nipInput}
                          onChange={(e) => setNipInput(e.target.value)}
                          placeholder="NIP (kosongkan jika belum ada)"
                          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-white"
                        />
                        <select
                          value={userIdInput}
                          onChange={(e) => setUserIdInput(e.target.value)}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
                        >
                          <option value="">Tidak terhubung akun login</option>
                          {techProfiles.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.full_name} ({p.email})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTech(null)}
                          className="rounded-lg border border-slate-700 px-3 py-1 text-slate-300"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={saving}
                          className="rounded-lg bg-cyan-400 px-3 py-1 font-semibold text-slate-950"
                        >
                          {saving ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </div>
                    </form>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {techProfiles.map((t) => (
              <div key={t.id} className="surface-admin flex items-center gap-4 rounded-2xl p-5 text-xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                  <Wrench className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">{t.full_name}</p>
                  <p className="text-slate-400">{t.email}</p>
                  <span className="mt-1 inline-block rounded bg-teal-500/15 px-2 py-0.5 text-[10px] text-teal-300">
                    Akun Role Teknisi · SW1 &amp; SW2
                  </span>
                </div>
              </div>
            ))}
            {orgTechs.map((o) => (
              <div key={o.id} className="surface-admin flex items-center gap-4 rounded-2xl p-5 text-xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">
                    {o.full_name}
                    {o.academic_title ? `, ${o.academic_title}` : ''}
                  </p>
                  <p className="text-slate-400">{o.position_title}</p>
                  {o.duties ? <p className="mt-1 text-slate-300">{o.duties}</p> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsPage() {
  const { laboratories, reloadLabs } = useLabFilter();
  const [editingLabs, setEditingLabs] = useState<Laboratory[]>([]);
  const [rules, setRules] = useState<LaboratoryRule[]>([]);
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleContent, setRuleContent] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEditingLabs(laboratories);
    if (supabase) {
      supabase
        .from('laboratory_rules')
        .select('*')
        .order('sort_order', { ascending: true })
        .then(({ data, error: err }) => {
          if (err) setError(err.message);
          else setRules((data ?? []) as LaboratoryRule[]);
        });
    }
  }, [laboratories]);

  const saveLab = async (lab: Laboratory) => {
    if (!supabase) return;
    setSavedMsg(null);
    setError(null);
    const { error: err } = await supabase
      .from('laboratories')
      .update({
        name: lab.name,
        capacity: lab.capacity,
        computer_count: lab.computer_count,
        description: lab.description,
        vision: lab.vision,
        mission: lab.mission,
        objectives: lab.objectives,
        functions: lab.functions,
        operating_hours: lab.operating_hours,
      })
      .eq('id', lab.id);
    if (err) {
      setError(err.message);
      return;
    }
    setSavedMsg(`Pengaturan ${lab.code} berhasil disimpan.`);
    await reloadLabs();
  };

  const addRule = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    const { error: insErr } = await supabase.from('laboratory_rules').insert({
      title: ruleTitle.trim(),
      content: ruleContent.trim(),
      sort_order: rules.length + 1,
      is_published: true,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setRuleTitle('');
    setRuleContent('');
    const { data, error: refErr } = await supabase.from('laboratory_rules').select('*').order('sort_order');
    if (refErr) setError(refErr.message);
    else setRules((data ?? []) as LaboratoryRule[]);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Pengaturan Master Laboratorium</h1>
        <p className="text-xs text-slate-400">
          Kelola kapasitas, jumlah komputer, visi-misi, jam operasional, dan tata tertib Software 1 &amp; Software 2.
        </p>
      </div>

      {error ? <ErrorState message={error} /> : null}
      {savedMsg ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
          {savedMsg}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {editingLabs.map((lab, idx) => (
          <div key={lab.id} className="surface-admin space-y-3 rounded-2xl p-5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-mono font-bold text-cyan-300">{lab.code}</span>
              <span className="text-slate-400">
                {normalizeBuildingName(lab.building)}, {lab.floor}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span>Kapasitas (orang)</span>
                <input
                  type="number"
                  min={0}
                  value={lab.capacity ?? ''}
                  onChange={(e) => {
                    const copy = [...editingLabs];
                    copy[idx] = { ...lab, capacity: e.target.value === '' ? null : Number(e.target.value) };
                    setEditingLabs(copy);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>Jumlah Komputer</span>
                <input
                  type="number"
                  min={0}
                  value={lab.computer_count ?? ''}
                  onChange={(e) => {
                    const copy = [...editingLabs];
                    copy[idx] = { ...lab, computer_count: e.target.value === '' ? null : Number(e.target.value) };
                    setEditingLabs(copy);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span>Jam Operasional</span>
              <input
                value={lab.operating_hours ?? ''}
                onChange={(e) => {
                  const copy = [...editingLabs];
                  copy[idx] = { ...lab, operating_hours: e.target.value };
                  setEditingLabs(copy);
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="block space-y-1">
              <span>Deskripsi</span>
              <textarea
                rows={2}
                value={lab.description ?? ''}
                onChange={(e) => {
                  const copy = [...editingLabs];
                  copy[idx] = { ...lab, description: e.target.value };
                  setEditingLabs(copy);
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="block space-y-1">
              <span>Visi</span>
              <input
                value={lab.vision ?? ''}
                onChange={(e) => {
                  const copy = [...editingLabs];
                  copy[idx] = { ...lab, vision: e.target.value };
                  setEditingLabs(copy);
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="block space-y-1">
              <span>Misi</span>
              <textarea
                rows={2}
                value={lab.mission ?? ''}
                onChange={(e) => {
                  const copy = [...editingLabs];
                  copy[idx] = { ...lab, mission: e.target.value };
                  setEditingLabs(copy);
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => saveLab(lab)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950"
            >
              <Save className="h-3.5 w-3.5" /> Simpan {lab.code}
            </button>
          </div>
        ))}
      </div>

      <section className="surface-admin space-y-4 rounded-2xl p-5 text-xs">
        <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
          <Shield className="h-4 w-4 text-teal-400" /> Tata Tertib Laboratorium
        </h2>
        <form onSubmit={addRule} className="grid gap-3 sm:grid-cols-3">
          <input
            required
            placeholder="Judul aturan *"
            value={ruleTitle}
            onChange={(e) => setRuleTitle(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <input
            required
            placeholder="Isi aturan *"
            value={ruleContent}
            onChange={(e) => setRuleContent(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <button type="submit" className="rounded-xl bg-teal-400 px-4 py-2 font-semibold text-slate-950">
            Tambah Tata Tertib
          </button>
        </form>
        <div className="space-y-2">
          {rules.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <div>
                <p className="font-semibold text-white">{r.title}</p>
                <p className="text-slate-400">{r.content}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!supabase) return;
                  await supabase.from('laboratory_rules').delete().eq('id', r.id);
                  setRules((prev) => prev.filter((item) => item.id !== r.id));
                }}
                className="text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
