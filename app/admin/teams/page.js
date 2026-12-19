'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Trash2, FileText, Pencil, X, Check, Upload } from 'lucide-react';
import api from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import toast from 'react-hot-toast';
import DocumentViewer from '@/components/DocumentViewer';
import ConfirmModal from '@/components/ConfirmModal';
import TeamDetailsModal from '@/components/TeamDetailsModal';
import SidebarShell, { ADMIN_NAV } from '@/components/SidebarShell';

const EMPTY_FORM = {
  teamName: '', leaderName: '', email: '', institute: '',
  projectTitle: '', problemStatement: '', techStack: '',
  members: '', group: '', rounds: '1', prdUrl: '', trdUrl: '', pdfUrl: '',
  prd: null, trd: null, pdf: null
};

export default function AdminTeams() {
  const { user, loading, logout } = useAuth('admin');
  const [teams, setTeams]       = useState([]);
  const [search, setSearch]     = useState('');
  const [deleting, setDel]      = useState(null);
  const [editTeam, setEditTeam] = useState(null);
  const [form, setForm]         = useState(EMPTY_FORM);
  const [saving, setSaving]     = useState(false);
  const [activeDoc, setActiveDoc] = useState(null);
  const [confirmTeam, setConfirmTeam] = useState(null);
  const [viewTeam, setViewTeam] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [clearScoresTeam, setClearScoresTeam] = useState(null);
  const [clearingScores, setClearingScores] = useState(false);

  useEffect(() => { if (!loading) load(); }, [loading]);

  const load = async () => {
    try { const { data } = await api.get('/teams'); setTeams(data); }
    catch { toast.error('Failed to load teams'); }
  };

  const del = async () => {
    if (!confirmTeam) return;
    setDel(confirmTeam._id);
    try {
      await api.delete(`/teams/${confirmTeam._id}`);
      setTeams(p => p.filter(t => t._id !== confirmTeam._id));
      setSelectedIds(p => p.filter(id => id !== confirmTeam._id));
      toast.success('Team deleted');
      setConfirmTeam(null);
    } catch { toast.error('Failed to delete'); } finally { setDel(null); }
  };

  const toggleSelect = (id) => {
    setSelectedIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  };

  const filtered = teams.filter(t =>
    [t.teamName, t.projectTitle, t.email].some(v =>
      v?.toLowerCase().includes(search.toLowerCase())
    )
  );

  const filteredIds = filtered.map(t => t._id);
  const allFilteredSelected = filtered.length > 0 && filteredIds.every(id => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(p => p.filter(id => !filteredIds.includes(id)));
    } else {
      setSelectedIds(p => Array.from(new Set([...p, ...filteredIds])));
    }
  };

  const bulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data } = await api.post('/teams/bulk-delete', { ids: selectedIds });
      const deletedSet = new Set(selectedIds);
      setTeams(p => p.filter(t => !deletedSet.has(t._id)));
      setSelectedIds([]);
      setConfirmBulk(false);
      toast.success(data.message || 'Selected teams deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk delete failed');
    } finally {
      setBulkDeleting(false);
    }
  };

  const clearTeamScores = async () => {
    if (!clearScoresTeam) return;
    setClearingScores(true);
    try {
      const { data } = await api.delete(`/teams/${clearScoresTeam._id}/scores`);
      if (data.team) {
        setTeams(p => p.map(t => t._id === data.team._id ? data.team : t));
      }
      toast.success(data.message || 'Team scores cleared');
      setClearScoresTeam(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to clear scores');
    } finally {
      setClearingScores(false);
    }
  };

  const openEdit = (team) => {
    setForm({
      teamName: team.teamName || '',
      leaderName: team.leaderName || '',
      email: team.email || '',
      institute: team.institute || '',
      projectTitle: team.projectTitle || '',
      problemStatement: team.problemStatement || '',
      techStack: team.techStack || '',
      members: (team.members || []).join(', '),
      group: team.group || '',
      rounds: (Array.isArray(team.rounds) ? team.rounds : [1]).join(', '),
      prdUrl: team.prdUrl || '',
      trdUrl: team.trdUrl || '',
      pdfUrl: team.pdfUrl || '',
      prd: null,
      trd: null,
      pdf: null
    });
    setEditTeam(team);
  };

  const closeEdit = () => { setEditTeam(null); setForm(EMPTY_FORM); };

  const save = async () => {
    const totalNewSize = (form.prd?.size || 0) + (form.trd?.size || 0) + (form.pdf?.size || 0);
    if (totalNewSize > 40 * 1024 * 1024) {
      return toast.error('Total combined size of uploaded documents must not exceed 40 MB');
    }
    setSaving(true);
    try {
      const fd = new FormData();
      ['teamName', 'leaderName', 'email', 'institute', 'projectTitle', 'problemStatement', 'techStack', 'members', 'group', 'rounds'].forEach(k => {
        fd.append(k, form[k] ?? '');
      });
      if (form.prd) fd.append('prd', form.prd);
      if (form.trd) fd.append('trd', form.trd);
      if (form.pdf) fd.append('pdf', form.pdf);

      const { data } = await api.put(`/teams/${editTeam._id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000
      });
      setTeams(p => p.map(t => t._id === data._id ? data : t));
      toast.success('Team updated');
      closeEdit();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update');
    } finally { setSaving(false); }
  };

  if (loading) return <Loader />;

  return (
    <SidebarShell
      navItems={ADMIN_NAV}
      user={user}
      roleLabel="Admin"
      onLogout={logout}
      homeHref="/admin"
      title="Teams"
      subtitle={`${teams.length} registered`}
    >
      <div className="w-full max-w-4xl mx-auto px-5 py-6">
        <div className="relative mb-4">
          <Search size={13} strokeWidth={1.5} className="absolute left-4 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--cream-35)' }} />
          <input placeholder="Search teams…" value={search} onChange={e => setSearch(e.target.value)}
            className="field" style={{ paddingLeft: '38px' }} />
        </div>

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-1">
            <button type="button" onClick={toggleSelectAll}
              className="flex items-center gap-2.5 text-xs font-medium cursor-pointer"
              style={{ color: 'var(--cream-60)' }}>
              <span
                className="w-4 h-4 rounded flex items-center justify-center transition-colors"
                style={allFilteredSelected
                  ? { background: 'var(--cream)', color: 'var(--bg)' }
                  : { background: 'var(--surface)', border: '1px solid var(--line-hi)' }}>
                {allFilteredSelected && <Check size={11} strokeWidth={3} />}
              </span>
              <span>
                {allFilteredSelected ? 'Deselect all' : 'Select all'} ({filtered.length})
              </span>
            </button>

            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setSelectedIds([])} className="btn-ghost"
                  style={{ padding: '5px 10px', fontSize: '11px' }}>
                  Clear ({selectedIds.length})
                </button>
                <button type="button" onClick={() => setConfirmBulk(true)}
                  className="btn-ghost"
                  style={{
                    padding: '5px 12px', fontSize: '11px', gap: '5px',
                    background: 'rgba(220,107,107,0.12)',
                    color: '#dc6b6b',
                    borderColor: 'rgba(220,107,107,0.3)'
                  }}>
                  <Trash2 size={11} strokeWidth={1.5} /> Delete selected ({selectedIds.length})
                </button>
              </div>
            )}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-sm" style={{ color: 'var(--cream-35)' }}>No teams found</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((team, i) => {
              const isSelected = selectedIds.includes(team._id);
              return (
              <motion.div key={team._id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setViewTeam(team)}
                className="card-hi p-4 cursor-pointer"
                style={isSelected ? { borderColor: 'var(--accent)' } : undefined}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button type="button"
                      aria-label={`Select ${team.teamName}`}
                      onClick={e => { e.stopPropagation(); toggleSelect(team._id); }}
                      className="mt-1 w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors"
                      style={isSelected
                        ? { background: 'var(--cream)', color: 'var(--bg)' }
                        : { background: 'var(--surface)', border: '1px solid var(--line-hi)' }}>
                      {isSelected && <Check size={11} strokeWidth={3} />}
                    </button>
                    <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className="tag shrink-0 whitespace-nowrap">{team.teamId}</span>
                      {team.group && (
                        <span className="tag shrink-0 whitespace-nowrap" style={{ color: 'var(--accent)', borderColor: 'rgba(192,168,122,0.28)' }}>
                          {team.group}
                        </span>
                      )}
                      {(Array.isArray(team.rounds) ? team.rounds : [1]).length === 0 ? (
                        <span className="tag shrink-0 whitespace-nowrap" style={{ color: 'var(--cream-35)' }}>No rounds</span>
                      ) : (
                        (Array.isArray(team.rounds) ? team.rounds : [1]).map((r) => (
                          <span key={r} className="tag shrink-0 whitespace-nowrap">R{r}</span>
                        ))
                      )}
                    </div>
                    <p className="font-semibold text-sm mb-0.5" style={{ color: 'var(--cream)' }}>
                      {team.teamName}
                    </p>
                    <p className="text-sm truncate" style={{ color: 'var(--cream-35)' }}>
                      {team.projectTitle}
                    </p>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2.5 text-xs"
                      style={{ color: 'var(--cream-35)' }}>
                      <span>{team.leaderName}</span>
                      <span style={{ color: 'var(--line-hi)' }}>·</span>
                      <span>{team.institute}</span>
                      <span style={{ color: 'var(--line-hi)' }}>·</span>
                      <span className="break-all">{team.email}</span>
                    </div>

                    {team.techStack && (
                      <p className="text-xs mt-1.5 truncate" style={{ color: 'var(--cream-35)', opacity: 0.7 }}>
                        {team.techStack}
                      </p>
                    )}

                    {team.members?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {team.members.map((m, idx) => <span key={idx} className="tag">{m}</span>)}
                      </div>
                    )}
                    </div>
                  </div>

                  <div className="flex items-center flex-wrap sm:justify-end gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 w-full sm:w-auto"
                    style={{ borderColor: 'var(--line)' }}
                    onClick={e => e.stopPropagation()}>
                    {team.prdUrl && (
                      <button type="button" onClick={() => setActiveDoc({ title: `${team.teamName} — PRD`, url: team.prdUrl })}
                        className="btn-ghost"
                        style={{ padding: '6px 10px', fontSize: '11px', gap: '4px' }}>
                        <FileText size={11} strokeWidth={1.5} /> PRD
                      </button>
                    )}
                    {team.trdUrl && (
                      <button type="button" onClick={() => setActiveDoc({ title: `${team.teamName} — TRD`, url: team.trdUrl })}
                        className="btn-ghost"
                        style={{ padding: '6px 10px', fontSize: '11px', gap: '4px' }}>
                        <FileText size={11} strokeWidth={1.5} /> TRD
                      </button>
                    )}
                    {team.pdfUrl && (
                      <button type="button" onClick={() => setActiveDoc({ title: `${team.teamName} — Project PDF`, url: team.pdfUrl })}
                        className="btn-ghost"
                        style={{ padding: '6px 10px', fontSize: '11px', gap: '4px' }}>
                        <FileText size={11} strokeWidth={1.5} /> PDF
                      </button>
                    )}
                    <button type="button" onClick={() => openEdit(team)} className="btn-ghost"
                      style={{ padding: '6px 10px' }}>
                      <Pencil size={12} strokeWidth={1.5} />
                    </button>
                    <button type="button" onClick={() => setConfirmTeam(team)} disabled={deleting === team._id}
                      className="btn-ghost"
                      style={{ padding: '6px 10px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.2)' }}>
                      {deleting === team._id
                        ? <span className="w-3 h-3 border rounded-full animate-spin"
                            style={{ borderColor: 'rgba(220,107,107,0.2)', borderTopColor: '#dc6b6b' }} />
                        : <Trash2 size={12} strokeWidth={1.5} />}
                    </button>
                  </div>
                </div>
              </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <AnimatePresence>
        {editTeam && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(6,6,6,0.85)', backdropFilter: 'blur(6px)' }}
            onClick={e => e.target === e.currentTarget && closeEdit()}>
            <motion.div initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              className="w-full max-w-lg rounded-2xl overflow-hidden"
              style={{ background: 'var(--surface)', border: '1px solid var(--line)', maxHeight: '90vh', overflowY: 'auto' }}>

              {/* Modal header */}
              <div className="flex items-center justify-between px-5 py-4"
                style={{ borderBottom: '1px solid var(--line)' }}>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--cream)' }}>Edit Team</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--cream-35)' }}>{editTeam.teamId}</p>
                </div>
                <button onClick={closeEdit} className="btn-ghost" style={{ padding: '6px 8px', border: 'none' }}>
                  <X size={15} strokeWidth={1.5} />
                </button>
              </div>

              {/* Form */}
              <div className="px-5 py-5 space-y-3.5">
                <Row label="Team Name">
                  <input className="field" value={form.teamName}
                    onChange={e => setForm(p => ({ ...p, teamName: e.target.value }))} />
                </Row>
                <Row label="Leader Name">
                  <input className="field" value={form.leaderName}
                    onChange={e => setForm(p => ({ ...p, leaderName: e.target.value }))} />
                </Row>
                <Row label="Email">
                  <input className="field" type="email" value={form.email}
                    onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
                </Row>
                <Row label="Institute">
                  <input className="field" value={form.institute}
                    onChange={e => setForm(p => ({ ...p, institute: e.target.value }))} />
                </Row>
                <Row label="Project Title">
                  <input className="field" value={form.projectTitle}
                    onChange={e => setForm(p => ({ ...p, projectTitle: e.target.value }))} />
                </Row>
                <Row label="Tech Stack">
                  <input className="field" value={form.techStack}
                    onChange={e => setForm(p => ({ ...p, techStack: e.target.value }))} />
                </Row>
                <Row label="Members" hint="comma-separated">
                  <input className="field" value={form.members} placeholder="Alice, Bob, Charlie"
                    onChange={e => setForm(p => ({ ...p, members: e.target.value }))} />
                </Row>
                <div className="grid grid-cols-2 gap-3">
                  <Row label="Group" hint="optional">
                    <input className="field" value={form.group} placeholder="Group A"
                      onChange={e => setForm(p => ({ ...p, group: e.target.value }))} />
                  </Row>
                  <Row label="Rounds" hint="e.g. 1, 2">
                    <input className="field" value={form.rounds} placeholder="1"
                      onChange={e => setForm(p => ({ ...p, rounds: e.target.value }))} />
                  </Row>
                </div>
                <Row label="Problem Statement">
                  <textarea className="field" rows={3} value={form.problemStatement}
                    onChange={e => setForm(p => ({ ...p, problemStatement: e.target.value }))}
                    style={{ resize: 'vertical', minHeight: '72px' }} />
                </Row>
                <Row label="PRD Document" hint="optional — PDF, DOC, DOCX">
                  <EditFileField
                    file={form.prd}
                    existingUrl={form.prdUrl}
                    accept=".pdf,.doc,.docx"
                    onChange={f => setForm(p => ({ ...p, prd: f }))}
                  />
                </Row>
                <Row label="TRD Document" hint="optional — PDF, DOC, DOCX">
                  <EditFileField
                    file={form.trd}
                    existingUrl={form.trdUrl}
                    accept=".pdf,.doc,.docx"
                    onChange={f => setForm(p => ({ ...p, trd: f }))}
                  />
                </Row>
                <Row label="Project PDF" hint="optional — PDF only">
                  <EditFileField
                    file={form.pdf}
                    existingUrl={form.pdfUrl}
                    accept=".pdf"
                    onChange={f => setForm(p => ({ ...p, pdf: f }))}
                  />
                </Row>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 px-5 py-4"
                style={{ borderTop: '1px solid var(--line)' }}>
                <button onClick={closeEdit} className="btn-ghost"
                  style={{ padding: '8px 16px', fontSize: '13px' }}>
                  Cancel
                </button>
                <button onClick={save} disabled={saving} className="btn-primary"
                  style={{ padding: '8px 18px', fontSize: '13px', gap: '6px' }}>
                  {saving
                    ? <span className="w-3.5 h-3.5 border rounded-full animate-spin"
                        style={{ borderColor: 'rgba(6,6,6,0.3)', borderTopColor: '#060606' }} />
                    : <Check size={13} strokeWidth={2} />}
                  Save changes
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <TeamDetailsModal
        team={viewTeam}
        onClose={() => setViewTeam(null)}
        onOpenDoc={setActiveDoc}
        onEdit={(t) => { setViewTeam(null); openEdit(t); }}
        onClearScores={(t) => { setViewTeam(null); setClearScoresTeam(t); }}
      />

      <DocumentViewer doc={activeDoc} onClose={() => setActiveDoc(null)} />

      <ConfirmModal
        open={Boolean(confirmTeam)}
        title="Delete team?"
        message={confirmTeam ? `Remove "${confirmTeam.teamName}" and its submitted scores? This action cannot be undone.` : ''}
        confirmLabel="Delete team"
        loading={Boolean(confirmTeam && deleting === confirmTeam._id)}
        onConfirm={del}
        onCancel={() => setConfirmTeam(null)}
      />

      <ConfirmModal
        open={confirmBulk}
        title="Delete selected teams?"
        message={`Remove ${selectedIds.length} selected team${selectedIds.length === 1 ? '' : 's'} and all of their submitted scores? This action cannot be undone.`}
        confirmLabel={`Delete ${selectedIds.length}`}
        loading={bulkDeleting}
        onConfirm={bulkDelete}
        onCancel={() => setConfirmBulk(false)}
      />

      <ConfirmModal
        open={Boolean(clearScoresTeam)}
        title="Clear team scores?"
        message={clearScoresTeam ? `Remove all submitted scores for "${clearScoresTeam.teamName}" and remove it from all rounds? This action cannot be undone.` : ''}
        confirmLabel="Clear scores"
        loading={clearingScores}
        onConfirm={clearTeamScores}
        onCancel={() => setClearScoresTeam(null)}
      />
    </SidebarShell>
  );
}

function EditFileField({ file, existingUrl, accept, onChange }) {
  const existingName = existingUrl ? existingUrl.split('/').pop() : '';
  return (
    <label className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors"
      style={{ background: 'var(--bg)', border: '1px dashed var(--line-md)' }}>
      <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: 'var(--hover)' }}>
        <Upload size={13} strokeWidth={1.75} style={{ color: 'var(--cream-60)' }} />
      </div>
      <div className="flex-1 min-w-0">
        {file ? (
          <p className="text-xs font-medium truncate" style={{ color: 'var(--cream)' }}>{file.name}</p>
        ) : existingName ? (
          <p className="text-xs truncate" style={{ color: 'var(--cream-60)' }}>
            Current: <span className="mono">{existingName}</span> (click to replace)
          </p>
        ) : (
          <p className="text-xs" style={{ color: 'var(--cream-35)' }}>Click to upload file</p>
        )}
      </div>
      {file && (
        <button type="button"
          onClick={e => { e.preventDefault(); onChange(null); }}
          className="p-1 rounded-md hover:opacity-80 shrink-0"
          style={{ color: 'var(--cream-35)' }}>
          <X size={13} />
        </button>
      )}
      <input type="file" accept={accept} className="hidden"
        onChange={e => onChange(e.target.files?.[0] || null)} />
    </label>
  );
}

function Row({ label, hint, children }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1.5">
        <label className="text-xs font-medium" style={{ color: 'var(--cream-60)' }}>{label}</label>
        {hint && <span className="text-xs" style={{ color: 'var(--cream-35)' }}>· {hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Loader() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
      <div className="w-7 h-7 border rounded-full animate-spin"
        style={{ borderColor: 'var(--line-md)', borderTopColor: 'var(--cream)' }} />
    </div>
  );
}
