'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Send, FileText, Check, ChevronRight, Save, Users, Clock, ArrowLeft, LayoutDashboard, BarChart3, RotateCcw } from 'lucide-react';
import api from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import toast from 'react-hot-toast';
import DocumentViewer from '@/components/DocumentViewer';
import TeamDetailsModal from '@/components/TeamDetailsModal';
import SidebarShell from '@/components/SidebarShell';

const DEFAULT_CATEGORIES = [
  { key: 'marketFit',    label: 'Market Fit',            max: 10 },
  { key: 'scalability',  label: 'Scalability',           max: 10 },
  { key: 'presentation', label: 'Presentation',          max: 10 },
  { key: 'uiux',         label: 'UI (User Interface)', max: 10 }
];

const buildEmpty = (cats) => Object.fromEntries(cats.map(c => [c.key, 0]));
const formatScore = (value) => Number.isInteger(Number(value)) ? Number(value) : Number(value).toFixed(1);

export default function JudgeDashboard() {
  const { user, loading, logout } = useAuth('judge');
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [teams, setTeams]         = useState([]);
  const [scoredMap, setScoredMap] = useState({});
  const [selected, setSelected]   = useState(null);
  const [scores, setScores]       = useState(() => buildEmpty(DEFAULT_CATEGORIES));
  const [notes, setNotes]         = useState('');
  const [search, setSearch]       = useState('');
  const [view, setView]           = useState('list'); // 'list' | 'score'
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving]       = useState(false);
  const [undoingId, setUndoingId] = useState(null);
  const [detailTeam, setDetailTeam] = useState(null);
  const [activeDoc, setActiveDoc]   = useState(null);
  const [activeRoundLabel, setActiveRoundLabel] = useState('Round 1');

  const maxTotal = categories.reduce((s, c) => s + Number(c.max || 0), 0);
  const total    = Math.round(categories.reduce((s, c) => s + Number(scores[c.key] || 0), 0) * 100) / 100;
  const scored   = Object.keys(scoredMap).length;
  const pct      = teams.length ? Math.min(100, Math.max(0, Math.round((scored / teams.length) * 100))) : 0;
  const remaining = Math.max(0, teams.length - scored);
  const pending  = teams.filter(t => !scoredMap[t._id] && (
    t.teamName.toLowerCase().includes(search.toLowerCase()) ||
    t.projectTitle?.toLowerCase().includes(search.toLowerCase())
  ));
  const done     = teams.filter(t => scoredMap[t._id] && (
    t.teamName.toLowerCase().includes(search.toLowerCase()) ||
    t.projectTitle?.toLowerCase().includes(search.toLowerCase())
  ));

  useEffect(() => { if (!loading && user) load(); }, [loading]);

  const load = async () => {
    try {
      const [tr, sr, cr] = await Promise.all([
        api.get('/teams'),
        api.get('/scores/my'),
        api.get('/scores/config')
      ]);
      const activeCats = cr.data?.criteria?.length ? cr.data.criteria : DEFAULT_CATEGORIES;
      const activeRound = Number(cr.data?.currentRound || 1);
      const roundObj = (cr.data?.rounds || []).find((r) => r.roundNumber === activeRound);
      setActiveRoundLabel(roundObj?.name || `Round ${activeRound}`);
      setCategories(activeCats);
      setScores(buildEmpty(activeCats));
      const roundTeams = (tr.data || []).filter((t) => {
        const rList = Array.isArray(t.rounds) ? t.rounds : [1];
        return rList.includes(activeRound);
      });
      setTeams(roundTeams);
      const validIds = new Set(roundTeams.map(t => t._id));
      const m = {};
      sr.data.forEach(s => {
        const tid = s.teamId?._id || s.teamId;
        if (!s.isDraft && tid && validIds.has(tid)) m[tid] = s;
      });
      setScoredMap(m);
    } catch { toast.error('Failed to load'); }
  };

  const openTeam = async (team) => {
    setSelected(team);
    setScores(buildEmpty(categories));
    setNotes('');
    setView('score');
    try {
      const { data } = await api.get(`/scores/draft/${team._id}`);
      if (data) {
        const s = {};
        categories.forEach(c => {
          s[c.key] = data.criteriaScores?.[c.key] ?? data[c.key] ?? 0;
        });
        setScores(s);
        setNotes(data.notes || '');
      }
    } catch {}
  };

  const saveDraft = async () => {
    setSaving(true);
    try {
      await api.post('/scores', { teamId: selected._id, criteriaScores: scores, notes, isDraft: true });
      toast.success('Draft saved');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const submit = async () => {
    if (total === 0) return toast.error('Enter scores before submitting');
    setSubmitting(true);
    try {
      const { data } = await api.post('/scores', { teamId: selected._id, criteriaScores: scores, notes, isDraft: false });
      toast.success('Score submitted');
      setScoredMap(p => ({ ...p, [selected._id]: data.score }));
      setSelected(null); setScores(buildEmpty(categories)); setNotes(''); setView('list');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSubmitting(false); }
  };

  const undoEvaluation = async (team, e) => {
    e?.stopPropagation();
    setUndoingId(team._id);
    try {
      await api.post(`/scores/undo/${team._id}`);
      setScoredMap(p => {
        const next = { ...p };
        delete next[team._id];
        return next;
      });
      toast.success(`${team.teamName} moved back to Pending for re-evaluation`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to undo evaluation');
    } finally {
      setUndoingId(null);
    }
  };

  if (loading) return <Loader />;

  const judgeNav = [
    {
      label: 'All Teams',
      icon: LayoutDashboard,
      active: view === 'list',
      badge: teams.length,
      onClick: () => { setView('list'); setSelected(null); }
    },
    { href: '/leaderboard', label: 'Leaderboard', icon: BarChart3 }
  ];

  const renderSidebarTeams = (closeDrawer) => {
    const pendingTeams = teams.filter(t => !scoredMap[t._id]);
    const doneTeams = teams.filter(t => scoredMap[t._id]);
    if (teams.length === 0) return null;

    return (
      <div className="space-y-4">
        {pendingTeams.length > 0 && (
          <div>
            <p className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-[0.12em]"
              style={{ color: 'var(--cream-35)' }}>
              Pending ({pendingTeams.length})
            </p>
            <div className="space-y-0.5">
              {pendingTeams.map(t => {
                const isSel = view === 'score' && selected?._id === t._id;
                return (
                  <button key={t._id} type="button"
                    onClick={() => { openTeam(t); closeDrawer?.(); }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors"
                    style={isSel
                      ? { background: 'var(--card)', color: 'var(--cream)', border: '1px solid var(--line-md)' }
                      : { color: 'var(--cream-60)', border: '1px solid transparent' }}>
                    <span className="truncate">{t.teamName}</span>
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: 'var(--accent)' }} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {doneTeams.length > 0 && (
          <div>
            <p className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-[0.12em]"
              style={{ color: 'var(--cream-35)' }}>
              Evaluated ({doneTeams.length})
            </p>
            <div className="space-y-0.5">
              {doneTeams.map(t => (
                <button key={t._id} type="button"
                  onClick={() => { setDetailTeam(t); closeDrawer?.(); }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors"
                  style={{ color: 'var(--cream-35)' }}>
                  <span className="truncate">{t.teamName}</span>
                  <span className="mono shrink-0">{formatScore(scoredMap[t._id]?.totalScore ?? 0)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <SidebarShell
      navItems={judgeNav}
      sidebarExtra={renderSidebarTeams}
      user={user}
      roleLabel="Judge"
      onLogout={logout}
      homeHref="/judge/dashboard"
      title={view === 'score' && selected ? selected.teamName : 'Judge Dashboard'}
      subtitle={view === 'score' && selected ? selected.projectTitle : `${activeRoundLabel} · ${scored} of ${teams.length} evaluated`}
      headerLeft={
        view === 'score' ? (
          <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            onClick={() => { setView('list'); setSelected(null); }}
            aria-label="Back to teams"
            className="btn-ghost shrink-0"
            style={{ padding: '7px 9px', borderColor: 'var(--line)' }}>
            <ArrowLeft size={14} strokeWidth={1.5} />
          </motion.button>
        ) : null
      }
      headerRight={
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full"
          style={{ background: 'var(--card)', border: '1px solid var(--line-md)' }}>
          <span className="text-xs mono font-medium" style={{ color: 'var(--cream-60)' }}>
            {scored}/{teams.length}
          </span>
          <span className="text-xs" style={{ color: 'var(--cream-35)' }}>evaluated</span>
        </div>
      }
    >
      {/* ── LIST VIEW ── */}
      <AnimatePresence mode="wait">
        {view === 'list' && (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="w-full max-w-3xl mx-auto px-5 py-6">

            {/* Progress block */}
            <div className="card-hi p-5 mb-5">
              <div className="flex items-end justify-between mb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.12em] mb-1"
                    style={{ color: 'var(--cream-35)' }}>
                    Scoring Progress
                  </p>
                  <p className="font-semibold" style={{ fontSize: '1.6rem', color: 'var(--cream)', letterSpacing: '-0.04em' }}>
                    {pct}<span className="text-base font-medium" style={{ color: 'var(--cream-35)' }}>%</span>
                  </p>
                </div>
                <p className="text-sm" style={{ color: 'var(--cream-35)' }}>
                  {scored} of {teams.length} teams
                </p>
              </div>
              <div className="w-full h-1 rounded-full overflow-hidden" style={{ background: 'var(--hover)' }}>
                <motion.div className="h-1 rounded-full" style={{ background: 'var(--cream)' }}
                  initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} />
              </div>
              {pct === 100 && teams.length > 0 && (
                <p className="text-xs mt-3" style={{ color: 'var(--accent)' }}>
                  All teams evaluated. Thank you.
                </p>
              )}
            </div>

            {/* Summary row */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              {[
                { label: 'Total Teams', value: teams.length },
                { label: 'Evaluated',   value: scored },
                { label: 'Remaining',   value: remaining }
              ].map(({ label, value }) => (
                <div key={label} className="card p-4">
                  <p className="text-xs mb-2" style={{ color: 'var(--cream-35)' }}>{label}</p>
                  <p className="text-2xl font-semibold mono" style={{ color: 'var(--cream)', letterSpacing: '-0.04em' }}>
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {/* Search */}
            <div className="relative mb-5">
              <Search size={13} strokeWidth={1.5}
                className="absolute left-4 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--cream-35)' }} />
              <input placeholder="Search teams…" value={search}
                onChange={e => setSearch(e.target.value)}
                className="field" style={{ paddingLeft: '38px' }} />
            </div>

            {/* Pending */}
            {pending.length > 0 && (
              <section className="mb-5">
                <div className="flex items-center gap-2 mb-2.5">
                  <Clock size={11} strokeWidth={1.5} style={{ color: 'var(--cream-35)' }} />
                  <p className="text-xs font-medium uppercase tracking-[0.12em]" style={{ color: 'var(--cream-35)' }}>
                    Pending — {pending.length}
                  </p>
                </div>
                <div className="space-y-2">
                  {pending.map((t, i) => (
                    <TeamRow key={t._id} team={t} index={i} status="pending"
                      onClick={() => openTeam(t)} />
                  ))}
                </div>
              </section>
            )}

            {/* Done */}
            {done.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-2.5">
                  <Check size={11} strokeWidth={2.5} style={{ color: 'var(--cream-35)' }} />
                  <p className="text-xs font-medium uppercase tracking-[0.12em]" style={{ color: 'var(--cream-35)' }}>
                    Evaluated — {done.length}
                  </p>
                </div>
                <div className="space-y-2">
                  {done.map((t, i) => (
                    <TeamRow key={t._id} team={t} index={i} status="done"
                      score={scoredMap[t._id]?.totalScore}
                      maxScore={maxTotal}
                      undoing={undoingId === t._id}
                      onUndo={(e) => undoEvaluation(t, e)}
                      onClick={() => setDetailTeam(t)} />
                  ))}
                </div>
              </section>
            )}

            {teams.length === 0 && (
              <div className="text-center py-16">
                <Users size={28} strokeWidth={1} style={{ color: 'var(--cream-35)', margin: '0 auto 12px' }} />
                <p className="text-sm" style={{ color: 'var(--cream-35)' }}>
                  No teams assigned to you for {activeRoundLabel} yet
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* ── SCORE VIEW ── */}
        {view === 'score' && selected && (
          <motion.div key="score" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }} className="w-full max-w-3xl mx-auto px-5 py-6 pb-8">

            {/* Team header */}
            <div
              onClick={() => setDetailTeam(selected)}
              className="card-hi p-5 mb-5 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="tag mb-2">{selected.teamId}</p>
                  <h2 className="font-semibold mb-1"
                    style={{ fontSize: '1.25rem', color: 'var(--cream)', letterSpacing: '-0.02em' }}>
                    {selected.teamName}
                  </h2>
                  <p className="text-sm truncate" style={{ color: 'var(--cream-35)' }}>
                    {selected.projectTitle}
                  </p>
                </div>
                <button type="button" onClick={(e) => { e.stopPropagation(); setDetailTeam(selected); }} className="btn-ghost"
                  style={{ padding: '8px 12px', flexShrink: 0 }}>
                  <FileText size={13} strokeWidth={1.5} /> Details
                </button>
              </div>

              {/* Documents — visible while scoring */}
              {(selected.prdUrl || selected.trdUrl || selected.pdfUrl) && (
                <div className="flex items-center flex-wrap gap-2 mt-4 pt-4"
                  onClick={e => e.stopPropagation()}
                  style={{ borderTop: '1px solid var(--line)' }}>
                  <span className="text-xs font-medium mr-1" style={{ color: 'var(--cream-35)' }}>Documents</span>
                  {selected.prdUrl && (
                    <button type="button" onClick={() => setActiveDoc({ title: `${selected.teamName} — PRD`, url: selected.prdUrl })}
                      className="btn-ghost"
                      style={{ fontSize: '12px', padding: '7px 14px', gap: '5px' }}>
                      <FileText size={12} strokeWidth={1.5} /> View PRD
                    </button>
                  )}
                  {selected.trdUrl && (
                    <button type="button" onClick={() => setActiveDoc({ title: `${selected.teamName} — TRD`, url: selected.trdUrl })}
                      className="btn-ghost"
                      style={{ fontSize: '12px', padding: '7px 14px', gap: '5px' }}>
                      <FileText size={12} strokeWidth={1.5} /> View TRD
                    </button>
                  )}
                  {selected.pdfUrl && (
                    <button type="button" onClick={() => setActiveDoc({ title: `${selected.teamName} — Project PDF`, url: selected.pdfUrl })}
                      className="btn-ghost"
                      style={{ fontSize: '12px', padding: '7px 14px', gap: '5px' }}>
                      <FileText size={12} strokeWidth={1.5} /> View PDF
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Score display */}
            <div className="flex items-center justify-between mb-5 px-1">
              <p className="text-sm font-medium" style={{ color: 'var(--cream-60)' }}>Evaluation Criteria</p>
              <div className="flex items-baseline gap-1">
                <motion.span key={total} className="font-semibold mono"
                  style={{ fontSize: '1.6rem', color: 'var(--cream)', letterSpacing: '-0.04em' }}
                  initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                  {formatScore(total)}
                </motion.span>
                <span className="text-sm" style={{ color: 'var(--cream-35)' }}> / {maxTotal}</span>
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-2.5 mb-5">
              {categories.map((cat, i) => (
                <motion.div key={cat.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}>
                  <ScoreCard cat={cat} val={scores[cat.key] ?? 0}
                    onChange={v => setScores(p => ({ ...p, [cat.key]: v }))} />
                </motion.div>
              ))}
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--cream-60)' }}>
                Notes & Observations
              </label>
              <textarea rows={3} placeholder="Add evaluation notes, feedback, or comments…"
                value={notes} onChange={e => setNotes(e.target.value)}
                className="field" style={{ resize: 'vertical', minHeight: '80px' }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky submit bar */}
      <AnimatePresence>
        {view === 'score' && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            className="sticky bottom-0 mt-auto px-5 py-4 z-20"
            style={{ background: 'var(--surface)', borderTop: '1px solid var(--line)' }}>
            <div className="max-w-3xl mx-auto flex gap-3">
              <button className="btn-ghost" onClick={saveDraft} disabled={saving}
                style={{ minWidth: '120px' }}>
                {saving ? <span className="w-4 h-4 border-2 rounded-full animate-spin"
                  style={{ borderColor: 'rgba(242,234,216,0.2)', borderTopColor: 'var(--cream-60)' }} />
                  : <><Save size={13} strokeWidth={1.5} /> Save draft</>}
              </button>
              <motion.button whileTap={{ scale: 0.99 }} onClick={submit} disabled={submitting}
                className="btn-primary flex-1"
                style={total === 0 ? { opacity: 0.35 } : {}}>
                {submitting ? (
                  <span className="w-4 h-4 border-2 rounded-full animate-spin"
                    style={{ borderColor: 'rgba(6,6,6,0.2)', borderTopColor: 'var(--bg)' }} />
                ) : (
                  <><Send size={13} strokeWidth={2} /> Submit Score &mdash; {formatScore(total)}/{maxTotal}</>
                )}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <TeamDetailsModal
        team={detailTeam}
        onClose={() => setDetailTeam(null)}
        onOpenDoc={setActiveDoc}
        submittedScore={detailTeam ? scoredMap[detailTeam._id]?.totalScore ?? null : null}
        maxScore={maxTotal}
      />

      <DocumentViewer doc={activeDoc} onClose={() => setActiveDoc(null)} />
    </SidebarShell>
  );
}

/* ── Team Row ── */
function TeamRow({ team, index, status, score, maxScore = 40, onUndo, undoing, onClick }) {
  const done = status === 'done';
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      onClick={onClick}
      whileHover={{ x: 2 }}
      className="flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all cursor-pointer"
      style={{
        background: done ? 'var(--surface)' : 'var(--card)',
        border: `1px solid ${done ? 'var(--line)' : 'var(--line-md)'}`,
        opacity: done ? 0.65 : 1
      }}>
      {/* Status dot */}
      <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
        style={done ? { background: 'var(--hover)' } : { background: 'var(--cream)', }}>
        {done
          ? <Check size={11} strokeWidth={2.5} style={{ color: 'var(--cream-35)' }} />
          : <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--bg)' }} />}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium truncate"
            style={{ color: done ? 'var(--cream-35)' : 'var(--cream)' }}>
            {team.teamName}
          </p>
          <span className="tag shrink-0">{team.teamId}</span>
        </div>
        <p className="text-xs truncate mt-0.5" style={{ color: 'var(--cream-35)' }}>
          {team.projectTitle}
        </p>
      </div>

      {done ? (
        <div className="flex items-center gap-3 shrink-0">
          {onUndo && (
            <button
              type="button"
              onClick={onUndo}
              disabled={undoing}
              title="Undo evaluation to re-score"
              className="btn-ghost"
              style={{ padding: '5px 10px', fontSize: '11px', gap: '4px' }}
            >
              <RotateCcw size={11} strokeWidth={1.75} className={undoing ? 'animate-spin' : ''} />
              <span>{undoing ? 'Undoing…' : 'Undo'}</span>
            </button>
          )}
          <div className="text-right">
            <p className="text-base font-semibold mono" style={{ color: 'var(--cream-60)', letterSpacing: '-0.02em' }}>
              {formatScore(score ?? 0)}
            </p>
            <p className="text-xs" style={{ color: 'var(--cream-35)' }}>/ {maxScore}</p>
          </div>
        </div>
      ) : (
        <ChevronRight size={14} strokeWidth={1.5} style={{ color: 'var(--cream-35)', flexShrink: 0 }} />
      )}
    </motion.div>
  );
}

/* ── Score Card ── */
function ScoreCard({ cat, val, onChange }) {
  const pct = cat.max ? Math.min(100, (val / cat.max) * 100) : 0;
  const presets = [...new Set([0, Math.round(cat.max * 0.25), Math.round(cat.max * 0.5), Math.round(cat.max * 0.75), cat.max])];

  const handleDirectInput = (raw) => {
    if (raw === '') {
      onChange(0);
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    const clamped = Math.min(cat.max, Math.max(0, Math.round(num * 10) / 10));
    onChange(clamped);
  };

  return (
    <div className="card-hi p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-sm font-medium" style={{ color: 'var(--cream-60)' }}>{cat.label}</p>
        <div className="flex items-center gap-1.5 shrink-0">
          <input
            type="number"
            min={0}
            max={cat.max}
            step={0.1}
            inputMode="decimal"
            aria-label={`${cat.label} numeric score`}
            value={val}
            onChange={(e) => handleDirectInput(e.target.value)}
            className="field mono text-right"
            style={{ width: '68px', padding: '4px 8px', fontSize: '0.95rem', fontWeight: 600 }}
          />
          <span className="text-xs mono" style={{ color: 'var(--cream-35)' }}>/{cat.max}</span>
        </div>
      </div>

      {/* Bar */}
      <div className="relative mb-3">
        <div className="w-full h-1 rounded-full" style={{ background: 'var(--hover)' }}>
          <motion.div className="h-1 rounded-full" style={{ background: 'var(--cream)' }}
            animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 260, damping: 24 }} />
        </div>
        <input type="range" min={0} max={cat.max} step={0.1} value={val}
          onChange={e => onChange(Number(e.target.value))}
          className="absolute inset-x-0 w-full opacity-0 cursor-pointer"
          aria-label={`${cat.label} score`}
          style={{ height: '28px', top: '50%', transform: 'translateY(-50%)', touchAction: 'none' }} />
      </div>

      {/* Quick picks */}
      <div className="flex gap-1.5">
        {presets.map(v => (
          <button type="button" key={v} onClick={() => onChange(v)}
            className="flex-1 py-1.5 rounded-lg text-xs font-medium transition-all"
            style={val === v ? {
              background: 'var(--cream)', color: 'var(--bg)'
            } : {
              background: 'var(--surface)', color: 'var(--cream-35)',
              border: '1px solid var(--line)'
            }}>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

function Loader() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
      <div className="w-8 h-8 border rounded-full animate-spin"
        style={{ borderColor: 'var(--line-md)', borderTopColor: 'var(--cream)' }} />
    </div>
  );
}
