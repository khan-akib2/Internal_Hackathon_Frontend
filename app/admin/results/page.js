'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { RefreshCw, Eye, EyeOff, SlidersHorizontal, ArrowUpRight, RotateCcw } from 'lucide-react';
import api from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import toast from 'react-hot-toast';
import SidebarShell, { ADMIN_NAV } from '@/components/SidebarShell';
import ConfirmModal from '@/components/ConfirmModal';

const PLACE = ['01', '02', '03'];

export default function AdminResults() {
  const { user, loading, logout } = useAuth('admin');
  const [results, setResults] = useState(null);
  const [fetching, setFetching] = useState(true);
  const [refreshing, setRef] = useState(false);
  const [published, setPublished] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [selectedRound, setSelectedRound] = useState(null);
  const [promoting, setPromoting] = useState(false);
  const [clearTarget, setClearTarget] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [resolvingAward, setResolvingAward] = useState('');

  useEffect(() => { if (!loading) load(); }, [loading]);

  const load = async (r = false, roundOverride = selectedRound) => {
    if (r) setRef(true);
    try {
      const url = roundOverride ? `/admin/results?round=${roundOverride}` : '/admin/results';
      const [res, settings] = await Promise.all([api.get(url), api.get('/admin/settings')]);
      setResults(res.data);
      if (!roundOverride && res.data?.selectedRound) setSelectedRound(res.data.selectedRound);
      setPublished(Boolean(settings.data.leaderboardPublished));
    }
    catch { toast.error('Failed to load'); }
    finally { setFetching(false); setRef(false); }
  };

  const switchRound = (roundNum) => {
    setSelectedRound(roundNum);
    load(true, roundNum);
  };

  const promoteQualifiers = async () => {
    const activeRound = results?.selectedRound || 1;
    const nextRound = activeRound + 1;
    setPromoting(true);
    try {
      const { data } = await api.post('/admin/promote-round', { fromRound: activeRound, toRound: nextRound });
      toast.success(data.message || 'Qualifiers promoted');
      setSelectedRound(nextRound);
      load(true, nextRound);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to promote qualifiers');
    } finally {
      setPromoting(false);
    }
  };

  const togglePublish = async () => {
    setPublishing(true);
    try {
      const { data } = await api.post('/admin/publish-leaderboard');
      setPublished(data.published);
      toast.success(data.published ? 'Leaderboard published to everyone' : 'Leaderboard hidden from public');
    } catch { toast.error('Failed to update'); }
    finally { setPublishing(false); }
  };

  const clearTeamScores = async () => {
    if (!clearTarget) return;
    setClearing(true);
    try {
      const { data } = await api.delete(`/teams/${clearTarget.teamId}/scores?round=${clearTarget.round}`);
      toast.success(data.message || 'Scores cleared');
      setClearTarget(null);
      load(true, clearTarget.round);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to clear scores');
    } finally {
      setClearing(false);
    }
  };

  const resolveAwardTie = async (awardKey, winnerTeamId) => {
    setResolvingAward(awardKey);
    try {
      const { data } = await api.post('/admin/awards/resolve', { awardKey, winnerTeamId });
      toast.success(data.message || 'Award updated');
      load(true, selectedRound || results?.selectedRound);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update award winner');
    } finally {
      setResolvingAward('');
    }
  };

  if (loading || fetching) return <Loader />;

  const {
    rankings = [],
    specialAwards = {},
    awards = [],
    criteria = [],
    maxScore = 40,
    rounds = [],
    selectedRound: resRound = 1,
    roundConfig = null
  } = results || {};
  const hasNextRound = rounds.some((r) => r.roundNumber === resRound + 1);
  const groupNames = roundConfig?.groupNames || [];
  const qualifierCount = Math.max(1, Number(roundConfig?.qualifyPerGroup || 6));
  const qualifiedTeamIds = new Set(
    hasNextRound ? rankings.slice(0, qualifierCount).map((r) => r.team?._id).filter(Boolean) : []
  );
  const awardItems = awards.length
    ? awards
    : [
      { key: 'bestUiux', label: 'Best UI/UX', team: specialAwards.bestUiux?.team, score: specialAwards.bestUiux?.avgUiux },
      { key: 'bestTechnical', label: 'Best Technical', team: specialAwards.bestTechnical?.team, score: specialAwards.bestTechnical?.avgTechnical },
      { key: 'mostInnovative', label: 'Most Innovative', team: specialAwards.mostInnovative?.team, score: specialAwards.mostInnovative?.avgInnovation },
      { key: 'bestDocumentation', label: 'Best Documentation', team: specialAwards.bestDocumentation?.team, score: specialAwards.bestDocumentation?.avgDocumentation }
    ];
  const top3 = rankings.slice(0, 3);
  const rest = rankings.slice(3);

  return (
    <SidebarShell
      navItems={ADMIN_NAV}
      user={user}
      roleLabel="Admin"
      onLogout={logout}
      homeHref="/admin"
      title="Results"
      headerRight={
        <>
          <button onClick={togglePublish} disabled={publishing}
            className={published ? 'btn-primary' : 'btn-ghost'}
            style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}>
            {publishing
              ? <span className="w-3 h-3 border rounded-full animate-spin"
                style={{ borderColor: 'rgba(242,234,216,0.2)', borderTopColor: 'currentColor' }} />
              : published ? <Eye size={12} strokeWidth={2} /> : <EyeOff size={12} strokeWidth={2} />}
            <span>{published ? 'Published' : 'Publish Leaderboard'}</span>
          </button>
          <button onClick={() => load(true)} disabled={refreshing} className="btn-ghost"
            style={{ padding: '6px 10px', fontSize: '12px', gap: '5px' }}>
            <RefreshCw size={12} strokeWidth={2} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </>
      }
    >
      <div className="w-full max-w-4xl mx-auto px-5 py-6">
        {rounds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex flex-wrap gap-2">
              {rounds.map((r) => (
                <button
                  key={r.roundNumber}
                  onClick={() => switchRound(r.roundNumber)}
                  className={resRound === r.roundNumber ? 'btn-primary' : 'btn-ghost'}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                >
                  {r.name}
                </button>
              ))}
            </div>
            {hasNextRound && rankings.length > 0 && (
              <button
                onClick={promoteQualifiers}
                disabled={promoting}
                className="btn-primary"
                style={{ padding: '6px 12px', fontSize: '12px', gap: '5px' }}
              >
                <ArrowUpRight size={12} strokeWidth={2} />
                {promoting ? 'Promoting…' : `Promote Top ${qualifierCount} Overall to Round ${resRound + 1}`}
              </button>
            )}
          </div>
        )}

        {rankings.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-sm" style={{ color: 'var(--cream-35)' }}>No scores submitted yet</p>
          </div>
        ) : (
          <>
            {/* Rankings */}
            <section className="mb-6">
              <p className="text-xs font-medium uppercase tracking-[0.14em] mb-3"
                style={{ color: 'var(--cream-35)' }}>Rankings</p>

              <div className="space-y-2">
                {top3.map((e, i) => (
                  <motion.div key={e.team?._id || i}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-center gap-4 p-5 rounded-xl"
                    style={{
                      background: i === 0 ? 'var(--card)' : 'var(--surface)',
                      border: i === 0 ? '1px solid var(--line-hi)' : '1px solid var(--line-md)'
                    }}>
                    <span className="font-semibold mono shrink-0"
                      style={{ fontSize: '1.1rem', color: i === 0 ? 'var(--cream)' : 'var(--cream-35)', letterSpacing: '-0.03em', width: '28px' }}>
                      {PLACE[i]}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <p className="font-semibold truncate text-sm" style={{ color: 'var(--cream)' }}>
                          {e.team?.teamName}
                        </p>
                        <span className="tag shrink-0">{e.team?.teamId}</span>
                        {qualifiedTeamIds.has(e.team?._id) && (
                          <span className="tag shrink-0" style={{ color: '#7fb47a', borderColor: 'rgba(127,180,122,0.3)' }}>
                            Qualified
                          </span>
                        )}
                      </div>
                      <p className="text-xs truncate" style={{ color: 'var(--cream-35)' }}>
                        {e.team?.projectTitle}
                      </p>
                      <div className="flex flex-wrap gap-4 mt-2">
                        {(criteria.length ? criteria.slice(0, 4) : []).map((c) => (
                          <div key={c.key}>
                            <span className="text-xs font-semibold mono" style={{ color: 'var(--cream-60)' }}>
                              {(e.avgByCriterion?.[c.key] ?? 0).toFixed(1)}
                            </span>
                            <span className="text-xs ml-1" style={{ color: 'var(--cream-35)' }}>{c.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="font-semibold mono" style={{ fontSize: '1.5rem', color: 'var(--cream)', letterSpacing: '-0.04em' }}>
                          {e.avgTotal.toFixed(1)}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--cream-35)' }}>{e.judgeCount}j avg</p>
                      </div>
                      {e.team?._id && (
                        <button
                          type="button"
                          title="Clear scores"
                          aria-label={`Clear scores for ${e.team?.teamName}`}
                          onClick={() => setClearTarget({ teamId: e.team._id, teamName: e.team.teamName, round: resRound })}
                          className="btn-ghost"
                          style={{ padding: '7px 9px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.2)' }}
                        >
                          <RotateCcw size={13} strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Group Standings */}
            {groupNames.length > 0 && (
              <section className="mb-6">
                <p className="text-xs font-medium uppercase tracking-[0.14em] mb-3"
                  style={{ color: 'var(--cream-35)' }}>Group Standings</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  {groupNames.map((gName) => {
                    const groupEntries = rankings.filter((r) => r.team?.group === gName);
                    return (
                      <div key={gName} className="card-hi p-4">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-xs font-semibold" style={{ color: 'var(--cream)' }}>{gName}</p>
                          <span className="tag">{groupEntries.length} teams</span>
                        </div>
                        {groupEntries.length === 0 ? (
                          <p className="text-xs" style={{ color: 'var(--cream-35)' }}>No scored teams in {gName}</p>
                        ) : (
                          <div className="space-y-1.5">
                            {groupEntries.map((entry, idx) => {
                              const qualifies = qualifiedTeamIds.has(entry.team?._id);
                              return (
                                <div key={entry.team?._id || idx}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg"
                                  style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-xs mono" style={{ color: 'var(--cream-35)', width: '18px' }}>
                                      {idx + 1}.
                                    </span>
                                    <span className="text-xs font-medium truncate" style={{ color: 'var(--cream)' }}>
                                      {entry.team?.teamName}
                                    </span>
                                    {qualifies && (
                                      <span className="tag shrink-0" style={{ color: '#7fb47a', borderColor: 'rgba(127,180,122,0.3)' }}>
                                        Qualified
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-xs font-semibold mono shrink-0" style={{ color: 'var(--cream-60)' }}>
                                    {entry.avgTotal.toFixed(1)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Special Awards */}
            <section className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium uppercase tracking-[0.14em]"
                  style={{ color: 'var(--cream-35)' }}>Special Awards</p>
                <Link href="/admin/settings" className="btn-ghost"
                  style={{ padding: '4px 10px', fontSize: '11px', gap: '4px', textDecoration: 'none' }}>
                  <SlidersHorizontal size={11} strokeWidth={1.5} /> Manage categories
                </Link>
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                {awardItems.map((award, i) => (
                  <motion.div key={award.key || i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 + i * 0.07 }} className="card-hi p-4">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <p className="text-xs font-medium truncate" style={{ color: 'var(--cream-35)' }}>{award.label}</p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {award.isTie && (
                          <span className="tag" style={{ color: 'var(--accent)', borderColor: 'rgba(192,168,122,0.35)' }}>
                            Tie · {award.tiedTeams?.length} teams
                          </span>
                        )}
                        {!award.isTie && (award.roundName || award.round) && (
                          <span className="tag">
                            {award.roundName || `Round ${award.round}`}
                          </span>
                        )}
                        {award.isManualOverride && award.hasTiedCandidates && (
                          <button
                            type="button"
                            onClick={() => resolveAwardTie(award.key, null)}
                            disabled={resolvingAward === award.key}
                            className="btn-ghost"
                            style={{ padding: '2px 7px', fontSize: '10px' }}
                          >
                            Reset tie
                          </button>
                        )}
                      </div>
                    </div>

                    {award.isTie && award.tiedTeams?.length > 1 ? (
                      <div className="space-y-2">
                        {award.tiedTeams.map((t, idx) => (
                          <div
                            key={t.teamId || idx}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg"
                            style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium truncate" style={{ color: 'var(--cream)' }}>
                                {t.team?.teamName}
                              </p>
                              <p className="text-[11px] truncate" style={{ color: 'var(--cream-35)' }}>
                                {t.roundName || `Round ${t.round}`} · {Number(t.score).toFixed(1)} pts
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={resolvingAward === award.key}
                              onClick={() => resolveAwardTie(award.key, t.teamId)}
                              className="btn-primary shrink-0"
                              style={{ padding: '4px 10px', fontSize: '11px' }}
                            >
                              {resolvingAward === award.key ? 'Saving…' : 'Select winner'}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : award.team ? (
                      <div className="flex items-end justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate" style={{ color: 'var(--cream)' }}>
                            {award.team?.teamName}
                          </p>
                          <p className="text-xs truncate mt-0.5" style={{ color: 'var(--cream-35)' }}>
                            {award.team?.projectTitle}
                          </p>
                        </div>
                        {award.score !== null && award.score !== undefined && (
                          <p className="font-semibold mono shrink-0"
                            style={{ color: 'var(--cream-60)', letterSpacing: '-0.02em' }}>
                            {Number(award.score).toFixed(1)}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs" style={{ color: 'var(--cream-35)' }}>Not determined</p>
                    )}
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Remaining */}
            {rest.length > 0 && (
              <section>
                <p className="text-xs font-medium uppercase tracking-[0.14em] mb-3"
                  style={{ color: 'var(--cream-35)' }}>Other Placements</p>
                <div className="space-y-1.5">
                  {rest.map((e, i) => (
                    <div key={e.team?._id || i}
                      className="flex items-center justify-between px-4 py-3 rounded-xl"
                      style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                      <div className="flex items-center gap-3">
                        <span className="text-xs mono font-medium w-6" style={{ color: 'var(--cream-35)' }}>
                          {String(i + 4).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium" style={{ color: 'var(--cream-60)' }}>
                            {e.team?.teamName}
                          </p>
                          {qualifiedTeamIds.has(e.team?._id) && (
                            <span className="tag shrink-0" style={{ color: '#7fb47a', borderColor: 'rgba(127,180,122,0.3)' }}>
                              Qualified
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <p className="text-sm font-semibold mono" style={{ color: 'var(--cream-35)' }}>
                          {e.avgTotal.toFixed(1)}
                        </p>
                        {e.team?._id && (
                          <button
                            type="button"
                            title="Clear scores"
                            aria-label={`Clear scores for ${e.team?.teamName}`}
                            onClick={() => setClearTarget({ teamId: e.team._id, teamName: e.team.teamName, round: resRound })}
                            className="btn-ghost"
                            style={{ padding: '6px 8px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.2)' }}
                          >
                            <RotateCcw size={12} strokeWidth={1.5} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(clearTarget)}
        title="Clear team scores?"
        message={clearTarget ? `Remove Round ${clearTarget.round} scores for "${clearTarget.teamName}" and remove it from all rounds? This action cannot be undone.` : ''}
        confirmLabel="Clear scores"
        loading={clearing}
        onConfirm={clearTeamScores}
        onCancel={() => setClearTarget(null)}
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
