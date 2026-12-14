'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Trash2, Check, RotateCcw } from 'lucide-react';
import api from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import toast from 'react-hot-toast';
import SidebarShell, { ADMIN_NAV } from '@/components/SidebarShell';

const DEFAULT_CRITERIA = [
  { key: 'marketFit',    label: 'Market Fit',            max: 10 },
  { key: 'scalability',  label: 'Scalability',           max: 10 },
  { key: 'presentation', label: 'Presentation',          max: 10 },
  { key: 'uiux',         label: 'UI (User Interface)', max: 10 }
];

const DEFAULT_AWARDS = [
  { key: 'bestUiux',         label: 'Best UI',           description: 'Excellence in User Interface design',                   criterionKey: 'uiux',         winnerTeamId: '' },
  { key: 'bestPresentation', label: 'Best Presentation', description: 'Clarity, storytelling, and pitch delivery',             criterionKey: 'presentation', winnerTeamId: '' },
  { key: 'bestMarketFit',    label: 'Best Market Fit',   description: 'Strongest real-world problem and market alignment',     criterionKey: 'marketFit',    winnerTeamId: '' },
  { key: 'bestScalability',  label: 'Best Scalability',  description: 'Architecture and growth readiness',                     criterionKey: 'scalability',  winnerTeamId: '' }
];

const DEFAULT_ROUNDS = [
  { roundNumber: 1, name: 'Round 1', groupNamesText: 'Group A, Group B', qualifyPerGroup: 3 },
  { roundNumber: 2, name: 'Round 2 (Finals)', groupNamesText: '', qualifyPerGroup: 0 }
];

export default function AdminScoringSettings() {
  const { user, loading, logout } = useAuth('admin');
  const [fetching, setFetching]   = useState(true);
  const [criteria, setCriteria]   = useState([]);
  const [awards, setAwards]       = useState([]);
  const [rounds, setRounds]       = useState([]);
  const [currentRound, setCurrentRound] = useState(1);
  const [teams, setTeams]         = useState([]);
  const [savingScoring, setSavingScoring] = useState(false);
  const [savingAwards, setSavingAwards]   = useState(false);
  const [savingRounds, setSavingRounds]   = useState(false);
  const [assigning, setAssigning]         = useState(false);

  useEffect(() => {
    if (!loading) load();
  }, [loading]);

  const load = async () => {
    setFetching(true);
    try {
      const [sRes, tRes] = await Promise.all([api.get('/admin/settings'), api.get('/teams')]);
      setCriteria(sRes.data.scoringCriteria || DEFAULT_CRITERIA);
      setAwards(
        (sRes.data.awardCategories || []).map((a) => ({
          ...a,
          winnerTeamId: a.winnerTeamId || ''
        }))
      );
      const loadedRounds = (sRes.data.rounds?.length ? sRes.data.rounds : DEFAULT_ROUNDS).map((r, idx) => ({
        roundNumber: r.roundNumber || idx + 1,
        name: r.name || `Round ${idx + 1}`,
        groupNamesText: Array.isArray(r.groupNames) ? r.groupNames.join(', ') : (r.groupNamesText || ''),
        qualifyPerGroup: Number(r.qualifyPerGroup || 0)
      }));
      setRounds(loadedRounds);
      setCurrentRound(Number(sRes.data.currentRound || 1));
      setTeams(tRes.data || []);
    } catch {
      toast.error('Failed to load configuration');
    } finally {
      setFetching(false);
    }
  };

  const totalMax = criteria.reduce((sum, c) => sum + Number(c.max || 0), 0);

  const updateCriterion = (idx, field, val) => {
    setCriteria((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, [field]: field === 'max' ? Number(val) : val } : c))
    );
  };

  const addCriterion = () => {
    setCriteria((prev) => [...prev, { key: '', label: '', max: 10 }]);
  };

  const removeCriterion = (idx) => {
    if (criteria.length <= 1) return toast.error('At least one scoring criterion is required');
    setCriteria((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetCriteria = () => {
    setCriteria(DEFAULT_CRITERIA.map((c) => ({ ...c })));
  };

  const saveCriteria = async () => {
    if (criteria.some((c) => !c.label.trim() || !Number.isFinite(Number(c.max)) || Number(c.max) < 1)) {
      return toast.error('Every criterion needs a label and max marks ≥ 1');
    }
    setSavingScoring(true);
    try {
      const { data } = await api.put('/admin/settings/scoring', { criteria });
      setCriteria(data.scoringCriteria);
      toast.success(`Scoring marks saved (Max ${data.maxScore})`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save scoring marks');
    } finally {
      setSavingScoring(false);
    }
  };

  const updateAward = (idx, field, val) => {
    setAwards((prev) => prev.map((a, i) => (i === idx ? { ...a, [field]: val } : a)));
  };

  const addAward = () => {
    setAwards((prev) => [
      ...prev,
      { key: '', label: '', description: '', criterionKey: '', winnerTeamId: '' }
    ]);
  };

  const removeAward = (idx) => {
    setAwards((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveAwards = async () => {
    if (awards.some((a) => !a.label.trim())) {
      return toast.error('Every award category needs a title');
    }
    setSavingAwards(true);
    try {
      const payload = awards.map((a) => ({
        ...a,
        winnerTeamId: a.winnerTeamId || null
      }));
      const { data } = await api.put('/admin/settings/awards', { categories: payload });
      setAwards(
        (data.awardCategories || []).map((a) => ({
          ...a,
          winnerTeamId: a.winnerTeamId || ''
        }))
      );
      toast.success('Award categories saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save award categories');
    } finally {
      setSavingAwards(false);
    }
  };

  const updateRound = (idx, field, val) => {
    setRounds((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: field === 'qualifyPerGroup' ? Number(val) : val } : r))
    );
  };

  const addRound = () => {
    setRounds((prev) => [
      ...prev,
      { roundNumber: prev.length + 1, name: `Round ${prev.length + 1}`, groupNamesText: '', qualifyPerGroup: 0 }
    ]);
  };

  const removeRound = (idx) => {
    if (rounds.length <= 1) return toast.error('At least one round is required');
    const next = rounds.filter((_, i) => i !== idx).map((r, i) => ({ ...r, roundNumber: i + 1 }));
    setRounds(next);
    if (currentRound > next.length) setCurrentRound(next.length);
  };

  const resetRounds = () => {
    setRounds(DEFAULT_ROUNDS.map((r) => ({ ...r })));
    setCurrentRound(1);
  };

  const saveRounds = async () => {
    if (rounds.some((r) => !r.name.trim())) {
      return toast.error('Every round needs a name');
    }
    setSavingRounds(true);
    try {
      const payload = rounds.map((r, idx) => ({
        roundNumber: idx + 1,
        name: r.name.trim(),
        groupNames: r.groupNamesText.split(',').map((g) => g.trim()).filter(Boolean),
        qualifyPerGroup: Math.max(0, Number(r.qualifyPerGroup || 0))
      }));
      const { data } = await api.put('/admin/settings/rounds', { rounds: payload, currentRound });
      setRounds(
        data.rounds.map((r) => ({
          roundNumber: r.roundNumber,
          name: r.name,
          groupNamesText: (r.groupNames || []).join(', '),
          qualifyPerGroup: Number(r.qualifyPerGroup || 0)
        }))
      );
      setCurrentRound(data.currentRound);
      toast.success('Rounds & groups saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save rounds');
    } finally {
      setSavingRounds(false);
    }
  };

  const autoAssign = async () => {
    setAssigning(true);
    try {
      const { data } = await api.post('/admin/assign-groups', { roundNumber: currentRound });
      toast.success(data.message || 'Teams assigned to groups');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign groups');
    } finally {
      setAssigning(false);
    }
  };

  if (loading || fetching) return <Loader />;

  return (
    <SidebarShell
      navItems={ADMIN_NAV}
      user={user}
      roleLabel="Admin"
      onLogout={logout}
      homeHref="/admin"
      title="Scoring & Awards"
      subtitle={`Max total: ${totalMax} pts · ${awards.length} award categories`}
    >
      <div className="w-full max-w-4xl mx-auto px-5 py-6 space-y-6">

        {/* ── Scoring Criteria & Marks ── */}
        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card-hi p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--cream)' }}>
                  Scoring Criteria & Max Marks
                </h2>
                <span className="tag mono" style={{ color: 'var(--accent)' }}>
                  Total: {totalMax} pts
                </span>
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--cream-35)' }}>
                Customize the evaluation categories and maximum marks judges can assign.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={resetCriteria} className="btn-ghost"
                style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}>
                <RotateCcw size={12} strokeWidth={1.5} /> Defaults
              </button>
              <button type="button" onClick={addCriterion} className="btn-ghost"
                style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}>
                <Plus size={12} strokeWidth={2} /> Add Criterion
              </button>
            </div>
          </div>

          <div className="space-y-2.5 mb-5">
            {criteria.map((c, idx) => (
              <div key={c.key || `new-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl"
                style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                <div className="flex-1 min-w-0">
                  <input
                    className="field"
                    placeholder="Criterion name (e.g. Innovation)"
                    value={c.label}
                    onChange={(e) => updateCriterion(idx, 'label', e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-28">
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      className="field mono"
                      placeholder="Max"
                      value={c.max}
                      onChange={(e) => updateCriterion(idx, 'max', e.target.value)}
                    />
                  </div>
                  <span className="text-xs w-7" style={{ color: 'var(--cream-35)' }}>pts</span>
                  <button
                    type="button"
                    onClick={() => removeCriterion(idx)}
                    disabled={criteria.length <= 1}
                    className="btn-ghost shrink-0"
                    style={{ padding: '9px 10px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.2)' }}
                    aria-label="Remove criterion"
                  >
                    <Trash2 size={13} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={saveCriteria} disabled={savingScoring} className="btn-primary"
              style={{ padding: '9px 18px', fontSize: '13px', gap: '6px' }}>
              {savingScoring
                ? <span className="w-3.5 h-3.5 border rounded-full animate-spin"
                    style={{ borderColor: 'rgba(6,6,6,0.3)', borderTopColor: '#060606' }} />
                : <Check size={13} strokeWidth={2} />}
              Save Scoring Marks
            </button>
          </div>
        </motion.section>

        {/* ── Award Categories ── */}
        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
          className="card-hi p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--cream)' }}>
                Award Categories
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--cream-35)' }}>
                Create award categories computed from a scoring criterion or assign a winning team manually.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setAwards(DEFAULT_AWARDS.map((a) => ({ ...a })))} className="btn-ghost"
                style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}>
                <RotateCcw size={12} strokeWidth={1.75} /> Reset
              </button>
              <button type="button" onClick={addAward} className="btn-ghost"
                style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}>
                <Plus size={12} strokeWidth={2} /> Add Category
              </button>
            </div>
          </div>

          {awards.length === 0 ? (
            <div className="text-center py-8 mb-4 rounded-xl" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
              <p className="text-xs" style={{ color: 'var(--cream-35)' }}>No award categories configured</p>
            </div>
          ) : (
            <div className="space-y-3 mb-5">
              {awards.map((award, idx) => (
                <div key={award.key || `award-${idx}`}
                  className="p-4 rounded-xl space-y-3"
                  style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                  <div className="flex items-start gap-2.5">
                    <div className="flex-1 grid sm:grid-cols-2 gap-2.5">
                      <input
                        className="field"
                        placeholder="Award title (e.g. Best Social Impact)"
                        value={award.label}
                        onChange={(e) => updateAward(idx, 'label', e.target.value)}
                      />
                      <input
                        className="field"
                        placeholder="Short description (optional)"
                        value={award.description || ''}
                        onChange={(e) => updateAward(idx, 'description', e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAward(idx)}
                      className="btn-ghost shrink-0"
                      style={{ padding: '11px 11px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.2)' }}
                      aria-label="Remove award category"
                    >
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--cream-35)' }}>
                        Auto-calculate from criterion
                      </label>
                      <select
                        className="field"
                        value={award.criterionKey || ''}
                        onChange={(e) => updateAward(idx, 'criterionKey', e.target.value)}
                      >
                        <option value="">Manual winner only</option>
                        {criteria.filter((c) => c.key).map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.label} (max {c.max})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--cream-35)' }}>
                        Manual winner override (optional)
                      </label>
                      <select
                        className="field"
                        value={award.winnerTeamId || ''}
                        onChange={(e) => updateAward(idx, 'winnerTeamId', e.target.value)}
                      >
                        <option value="">Auto / Not assigned</option>
                        {teams.map((t) => (
                          <option key={t._id} value={t._id}>
                            {t.teamId} — {t.teamName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button type="button" onClick={saveAwards} disabled={savingAwards} className="btn-primary"
              style={{ padding: '9px 18px', fontSize: '13px', gap: '6px' }}>
              {savingAwards
                ? <span className="w-3.5 h-3.5 border rounded-full animate-spin"
                    style={{ borderColor: 'rgba(6,6,6,0.3)', borderTopColor: '#060606' }} />
                : <Check size={13} strokeWidth={2} />}
              Save Award Categories
            </button>
          </div>
        </motion.section>

        {/* ── Competition Rounds & Groups ── */}
        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="card-hi p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--cream)' }}>
                Rounds & Group Structure
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--cream-35)' }}>
                Add or remove rounds, configure groups, and set how many top teams qualify per group.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={resetRounds} className="btn-ghost"
                style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}>
                <RotateCcw size={12} strokeWidth={1.75} /> Reset
              </button>
              <button type="button" onClick={addRound} className="btn-ghost"
                style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}>
                <Plus size={12} strokeWidth={2} /> Add Round
              </button>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--cream-35)' }}>
              Active Judging Round
            </label>
            <select className="field" value={currentRound}
              onChange={(e) => setCurrentRound(Number(e.target.value))}>
              {rounds.map((r, idx) => (
                <option key={`active-${idx}`} value={idx + 1}>
                  Round {idx + 1}: {r.name || `Round ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 mb-5">
            {rounds.map((round, idx) => (
              <div key={`round-${idx}`}
                className="p-4 rounded-xl space-y-3"
                style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                <div className="flex items-center gap-2.5">
                  <span className="tag shrink-0">Round {idx + 1}</span>
                  <input
                    className="field flex-1"
                    placeholder="Round name (e.g. Round 1)"
                    value={round.name}
                    onChange={(e) => updateRound(idx, 'name', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removeRound(idx)}
                    className="btn-ghost shrink-0"
                    style={{ padding: '11px 11px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.2)' }}
                    aria-label="Remove round"
                  >
                    <Trash2 size={13} strokeWidth={1.5} />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--cream-35)' }}>
                      Group names (comma-separated, leave blank for no groups)
                    </label>
                    <input
                      className="field"
                      placeholder="Group A, Group B"
                      value={round.groupNamesText}
                      onChange={(e) => updateRound(idx, 'groupNamesText', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--cream-35)' }}>
                      Top qualifiers per group (0 = final round)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="field mono"
                      value={round.qualifyPerGroup}
                      onChange={(e) => updateRound(idx, 'qualifyPerGroup', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={autoAssign} disabled={assigning} className="btn-ghost"
              style={{ padding: '9px 16px', fontSize: '12px', gap: '6px' }}>
              {assigning ? 'Assigning…' : `Auto-Assign Teams to Round ${currentRound} Groups`}
            </button>
            <button type="button" onClick={saveRounds} disabled={savingRounds} className="btn-primary"
              style={{ padding: '9px 18px', fontSize: '13px', gap: '6px' }}>
              {savingRounds
                ? <span className="w-3.5 h-3.5 border rounded-full animate-spin"
                    style={{ borderColor: 'rgba(6,6,6,0.3)', borderTopColor: '#060606' }} />
                : <Check size={13} strokeWidth={2} />}
              Save Rounds & Groups
            </button>
          </div>
        </motion.section>

      </div>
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
