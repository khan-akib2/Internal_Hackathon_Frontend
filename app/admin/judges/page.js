'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, ToggleLeft, ToggleRight, X, Eye, EyeOff, Users, Check } from 'lucide-react';
import api from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import toast from 'react-hot-toast';
import ConfirmModal from '@/components/ConfirmModal';
import SidebarShell, { ADMIN_NAV } from '@/components/SidebarShell';

function getAssignedForRound(judge, roundNum, teams = []) {
  const key = String(roundNum);
  const ra = judge?.roundAssignments;
  let rawIds = [];
  if (ra && Array.isArray(ra[key])) {
    rawIds = ra[key].map((t) => (t?._id || t).toString()).filter(Boolean);
  } else if (Number(roundNum) === 1) {
    rawIds = (judge?.assignedTeams || []).map((t) => (t?._id || t).toString()).filter(Boolean);
  }
  const validForRound = new Set(
    teams
      .filter((t) => (Array.isArray(t.rounds) ? t.rounds : [1]).includes(roundNum))
      .map((t) => t._id)
  );
  return rawIds.filter((id) => validForRound.has(id));
}

export default function AdminJudges() {
  const { user, loading, logout } = useAuth('admin');
  const [judges, setJudges]       = useState([]);
  const [teams, setTeams]         = useState([]);
  const [modal, setModal]         = useState(false);
  const [form, setForm]           = useState({ name: '', email: '', password: '' });
  const [showPwd, setShowPwd]     = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId]   = useState(null);
  const [confirmJudge, setConfirmJudge] = useState(null);
  const [assignJudge, setAssignJudge]   = useState(null);
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const [groupFilter, setGroupFilter]   = useState('ALL');
  const [assignRound, setAssignRound]   = useState(1);
  const [rounds, setRounds]             = useState([]);
  const [currentRound, setCurrentRound] = useState(1);
  const [savingAssign, setSavingAssign] = useState(false);

  useEffect(() => { if (!loading) load(); }, [loading]);

  const load = async () => {
    try {
      const [jRes, tRes, sRes] = await Promise.all([
        api.get('/admin/judges'),
        api.get('/teams'),
        api.get('/admin/settings')
      ]);
      setJudges(jRes.data);
      setTeams(tRes.data || []);
      setRounds(sRes.data?.rounds || []);
      setCurrentRound(Number(sRes.data?.currentRound || 1));
    } catch { toast.error('Failed'); }
  };

  const openAssign = (judge) => {
    const initialRound = currentRound || 1;
    setAssignRound(initialRound);
    setSelectedTeamIds(getAssignedForRound(judge, initialRound, teams));
    setGroupFilter('ALL');
    setAssignJudge(judge);
  };

  const switchAssignRound = (roundNum) => {
    setAssignRound(roundNum);
    setSelectedTeamIds(getAssignedForRound(assignJudge, roundNum, teams));
    setGroupFilter('ALL');
  };

  const toggleTeamAssign = (teamId) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const saveAssignment = async () => {
    if (!assignJudge) return;
    setSavingAssign(true);
    try {
      const { data } = await api.put(`/admin/judges/${assignJudge._id}/teams`, {
        teamIds: selectedTeamIds,
        roundNumber: assignRound
      });
      setJudges((prev) => prev.map((j) => (j._id === assignJudge._id ? data.judge : j)));
      toast.success(data.message || 'Teams assigned');
      setAssignJudge(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign teams');
    } finally {
      setSavingAssign(false);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.password) return toast.error('Fill all fields');
    setSubmitting(true);
    try {
      await api.post('/admin/judges', form);
      toast.success('Judge added');
      setModal(false);
      setForm({ name: '', email: '', password: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSubmitting(false); }
  };

  const remove = async () => {
    if (!confirmJudge) return;
    setActionId(confirmJudge._id + 'd');
    try {
      await api.delete(`/admin/judges/${confirmJudge._id}`);
      setJudges(p => p.filter(j => j._id !== confirmJudge._id));
      toast.success('Removed');
      setConfirmJudge(null);
    } catch { toast.error('Failed'); } finally { setActionId(null); }
  };

  const toggle = async (id) => {
    setActionId(id + 't');
    try {
      const { data } = await api.patch(`/admin/judges/${id}/toggle`);
      setJudges(p => p.map(j => j._id === id ? { ...j, isActive: data.isActive } : j));
    } catch { toast.error('Failed'); } finally { setActionId(null); }
  };

  if (loading) return <Loader />;

  return (
    <SidebarShell
      navItems={ADMIN_NAV}
      user={user}
      roleLabel="Admin"
      onLogout={logout}
      homeHref="/admin"
      title="Judges"
      subtitle={`${judges.length} accounts`}
      headerRight={
        <button onClick={() => setModal(true)} className="btn-primary"
          style={{ padding: '8px 16px', fontSize: '12px', gap: '6px' }}>
          <Plus size={13} strokeWidth={2.5} /> Add Judge
        </button>
      }
    >
      <div className="w-full max-w-3xl mx-auto px-5 py-6 space-y-2">
        {judges.length === 0 && (
          <div className="text-center py-16">
            <p className="text-sm" style={{ color: 'var(--cream-35)' }}>No judges yet</p>
          </div>
        )}
        {judges.map((j, i) => (
          <motion.div key={j._id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl"
            style={{
              background: j.isActive ? 'var(--card)' : 'var(--surface)',
              border: j.isActive ? '1px solid var(--line-md)' : '1px solid var(--line)',
              opacity: j.isActive ? 1 : 0.5
            }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold"
                style={{ background: j.isActive ? 'var(--cream)' : 'var(--hover)', color: j.isActive ? 'var(--bg)' : 'var(--cream-35)' }}>
                {j.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium" style={{ color: 'var(--cream)' }}>{j.name}</p>
                  <span className="tag" style={j.isActive ? { color: '#7fb47a', background: 'rgba(127,180,122,0.1)' } : {}}>
                    {j.isActive ? 'Active' : 'Inactive'}
                  </span>
                  {(rounds.length ? rounds : [{ roundNumber: currentRound }]).map((r) => {
                    const cnt = getAssignedForRound(j, r.roundNumber, teams).length;
                    const isActiveRound = r.roundNumber === currentRound;
                    if (!isActiveRound && cnt === 0) return null;
                    return (
                      <span
                        key={r.roundNumber}
                        className="tag"
                        style={isActiveRound ? { color: 'var(--accent)', borderColor: 'rgba(192,168,122,0.28)' } : undefined}
                      >
                        {cnt} team{cnt === 1 ? '' : 's'} · R{r.roundNumber}
                      </span>
                    );
                  })}
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--cream-35)' }}>{j.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 self-end sm:self-center">
              <button onClick={() => openAssign(j)} className="btn-ghost"
                style={{ padding: '6px 10px', fontSize: '11px', gap: '5px' }}>
                <Users size={12} strokeWidth={1.5} /> Assign Teams
              </button>
              <button onClick={() => toggle(j._id)} disabled={actionId === j._id + 't'}
                className="btn-ghost" style={{ padding: '6px 10px', color: j.isActive ? 'var(--cream-60)' : 'var(--cream-35)' }}>
                {actionId === j._id + 't'
                  ? <span className="w-3.5 h-3.5 border rounded-full animate-spin"
                      style={{ borderColor: 'rgba(242,234,216,0.1)', borderTopColor: 'currentColor' }} />
                  : j.isActive ? <ToggleRight size={16} strokeWidth={1.5} /> : <ToggleLeft size={16} strokeWidth={1.5} />}
              </button>
              <button onClick={() => setConfirmJudge(j)} disabled={actionId === j._id + 'd'}
                className="btn-ghost"
                style={{ padding: '6px 10px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.2)' }}>
                {actionId === j._id + 'd'
                  ? <span className="w-3 h-3 border rounded-full animate-spin"
                      style={{ borderColor: 'rgba(220,107,107,0.2)', borderTopColor: '#dc6b6b' }} />
                  : <Trash2 size={13} strokeWidth={1.5} />}
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {modal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            style={{ background: 'rgba(0,0,0,0.8)' }} onClick={() => setModal(false)}>
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', damping: 28 }}
              className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-6"
              style={{ background: 'var(--card)', border: '1px solid var(--line-md)' }}
              onClick={e => e.stopPropagation()}>

              <div className="flex items-center justify-between mb-6">
                <p className="font-semibold text-sm" style={{ color: 'var(--cream)', letterSpacing: '-0.01em' }}>
                  Add Judge
                </p>
                <button onClick={() => setModal(false)} style={{ color: 'var(--cream-35)', lineHeight: 0 }}>
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={add} className="space-y-3.5">
                {[
                  { key: 'name',  label: 'Full Name', type: 'text',     ph: 'Dr. Jane Smith' },
                  { key: 'email', label: 'Email',     type: 'email',    ph: 'judge@example.com' }
                ].map(({ key, label, type, ph }) => (
                  <div key={key}>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--cream-60)' }}>{label}</label>
                    <input type={type} placeholder={ph} value={form[key]}
                      onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} className="field" />
                  </div>
                ))}
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--cream-60)' }}>Password</label>
                  <div className="relative">
                    <input type={showPwd ? 'text' : 'password'} placeholder="••••••••" value={form.password}
                      onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                      className="field" style={{ paddingRight: '44px' }} />
                    <button type="button" onClick={() => setShowPwd(s => !s)}
                      style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--cream-35)', lineHeight: 0 }}>
                      {showPwd ? <EyeOff size={14} strokeWidth={1.5} /> : <Eye size={14} strokeWidth={1.5} />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="btn-primary w-full" style={{ height: '44px' }}>
                  {submitting
                    ? <span className="w-4 h-4 border-2 rounded-full animate-spin"
                        style={{ borderColor: 'rgba(6,6,6,0.15)', borderTopColor: 'var(--bg)' }} />
                    : 'Create Account'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {assignJudge && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            style={{ background: 'rgba(0,0,0,0.82)' }} onClick={() => setAssignJudge(null)}>
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', damping: 28 }}
              className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 max-h-[85vh] flex flex-col"
              style={{ background: 'var(--card)', border: '1px solid var(--line-md)' }}
              onClick={e => e.stopPropagation()}>

              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-semibold text-sm" style={{ color: 'var(--cream)', letterSpacing: '-0.01em' }}>
                    Assign Teams — {assignJudge.name}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--cream-35)' }}>
                    {selectedTeamIds.length} selected for Round {assignRound}
                  </p>
                </div>
                <button onClick={() => setAssignJudge(null)} style={{ color: 'var(--cream-35)', lineHeight: 0 }}>
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>

              {(() => {
                const roundTeams = teams.filter(t => {
                  const tRounds = Array.isArray(t.rounds) ? t.rounds : [1];
                  return tRounds.includes(assignRound);
                });
                const groups = Array.from(new Set(roundTeams.map(t => t.group).filter(Boolean))).sort();
                const visibleTeams = roundTeams.filter(t => groupFilter === 'ALL' || t.group === groupFilter);
                return (
                  <>
                    {rounds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {rounds.map(r => (
                          <button key={r.roundNumber} type="button" onClick={() => switchAssignRound(r.roundNumber)}
                            className={assignRound === r.roundNumber ? 'btn-primary' : 'btn-ghost'}
                            style={{ padding: '4px 10px', fontSize: '11px' }}>
                            {r.name}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex flex-wrap gap-1.5">
                        {['ALL', ...groups].map(g => (
                          <button key={g} type="button" onClick={() => setGroupFilter(g)}
                            className={groupFilter === g ? 'btn-primary' : 'btn-ghost'}
                            style={{ padding: '4px 10px', fontSize: '11px' }}>
                            {g === 'ALL' ? 'All Groups' : g}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button"
                          onClick={() => setSelectedTeamIds(prev => Array.from(new Set([...prev, ...visibleTeams.map(t => t._id)])))}
                          className="btn-ghost" style={{ padding: '4px 9px', fontSize: '11px' }}>
                          Select shown ({visibleTeams.length})
                        </button>
                        <button type="button"
                          onClick={() => {
                            const visSet = new Set(visibleTeams.map(t => t._id));
                            setSelectedTeamIds(prev => prev.filter(id => !visSet.has(id)));
                          }}
                          className="btn-ghost" style={{ padding: '4px 9px', fontSize: '11px' }}>
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 mb-4">
                      {visibleTeams.length === 0 ? (
                        <p className="text-xs text-center py-8" style={{ color: 'var(--cream-35)' }}>No teams match these filters</p>
                      ) : (
                        visibleTeams.map(t => {
                          const checked = selectedTeamIds.includes(t._id);
                          const tRounds = Array.isArray(t.rounds) ? t.rounds : [1];
                          return (
                            <button key={t._id} type="button" onClick={() => toggleTeamAssign(t._id)}
                              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors"
                              style={{
                                background: 'var(--surface)',
                                border: checked ? '1px solid var(--accent)' : '1px solid var(--line)'
                              }}>
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-4 h-4 rounded flex items-center justify-center shrink-0"
                                  style={checked
                                    ? { background: 'var(--cream)', color: 'var(--bg)' }
                                    : { background: 'var(--bg)', border: '1px solid var(--line-hi)' }}>
                                  {checked && <Check size={11} strokeWidth={3} />}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-medium truncate" style={{ color: 'var(--cream)' }}>
                                    {t.teamName}
                                  </p>
                                  <p className="text-[11px] truncate" style={{ color: 'var(--cream-35)' }}>
                                    {t.teamId}{t.group ? ` · ${t.group}` : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {tRounds.map(r => (
                                  <span key={r} className="tag" style={r > 1 ? { color: 'var(--accent)', borderColor: 'rgba(192,168,122,0.3)' } : undefined}>
                                    R{r}
                                  </span>
                                ))}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </>
                );
              })()}

              <div className="flex justify-end gap-2 pt-3" style={{ borderTop: '1px solid var(--line)' }}>
                <button type="button" onClick={() => setAssignJudge(null)} className="btn-ghost"
                  style={{ padding: '8px 14px', fontSize: '12px' }}>
                  Cancel
                </button>
                <button type="button" onClick={saveAssignment} disabled={savingAssign} className="btn-primary"
                  style={{ padding: '8px 16px', fontSize: '12px', gap: '5px' }}>
                  {savingAssign ? 'Saving…' : 'Save Assignment'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={Boolean(confirmJudge)}
        title="Delete judge?"
        message={confirmJudge ? `Remove "${confirmJudge.name}" from judge accounts? This action cannot be undone.` : ''}
        confirmLabel="Delete judge"
        loading={Boolean(confirmJudge && actionId === confirmJudge._id + 'd')}
        onConfirm={remove}
        onCancel={() => setConfirmJudge(null)}
      />
    </SidebarShell>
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
