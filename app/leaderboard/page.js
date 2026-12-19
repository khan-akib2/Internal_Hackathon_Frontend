'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { RefreshCw, Home, LayoutDashboard, BarChart3 } from 'lucide-react';
import api from '@/services/api';
import Logo from '@/components/Logo';
import SidebarShell, { ADMIN_NAV } from '@/components/SidebarShell';

const JUDGE_NAV = [
  { href: '/judge/dashboard', label: 'All Teams',   icon: LayoutDashboard },
  { href: '/leaderboard',     label: 'Leaderboard', icon: BarChart3 }
];

export default function Leaderboard() {
  const router = useRouter();
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRef]    = useState(false);
  const [tab, setTab]           = useState('rankings');
  const [selectedRound, setSelectedRound] = useState(null);
  const [updated, setUpdated]   = useState(null);
  const [session, setSession]   = useState(null);

  useEffect(() => {
    const token = Cookies.get('token');
    const role = Cookies.get('role');
    if (token && (role === 'admin' || role === 'judge')) {
      let user = null;
      try { user = JSON.parse(Cookies.get('user') || 'null'); } catch {}
      setSession({ role, user });
    }
    load();
    const t = setInterval(() => load(true), 30000);
    return () => clearInterval(t);
  }, []);

  const logout = () => {
    Cookies.remove('token');
    Cookies.remove('role');
    Cookies.remove('user');
    setSession(null);
    router.push('/');
  };

  const load = async (silent = false, roundOverride = selectedRound) => {
    if (silent) setRef(true); else setLoading(true);
    try {
      const url = roundOverride ? `/scores/leaderboard?round=${roundOverride}` : '/scores/leaderboard';
      const { data: r } = await api.get(url);
      setData(r);
      if (!roundOverride && r?.selectedRound) setSelectedRound(r.selectedRound);
      setUpdated(new Date());
    } catch {} finally { setLoading(false); setRef(false); }
  };

  const switchRound = (roundNum) => {
    setSelectedRound(roundNum);
    load(true, roundNum);
  };

  const showStandings = Boolean(data?.published || data?.preview);

  const body = (
    <div className="w-full max-w-2xl mx-auto px-5 py-5">
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-7 h-7 border rounded-full animate-spin"
            style={{ borderColor: 'var(--line-md)', borderTopColor: 'var(--cream)' }} />
        </div>
      ) : !showStandings ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-hi p-7 sm:p-9 my-6"
        >
          <p
            className="text-xs font-medium uppercase tracking-[0.18em] mb-4"
            style={{ color: 'var(--accent)' }}
          >
            Results Pending
          </p>

          <h2
            className="font-medium leading-snug mb-3"
            style={{ fontSize: '1.25rem', color: 'var(--cream)', letterSpacing: '-0.02em' }}
          >
            Hold your horses, code wizards — the trophies are still getting polished.
          </h2>

          <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--cream-60)' }}>
            Our judges are busy arguing over semicolons, counting caffeine cups, and figuring out who broke production in the coolest way.
            The scoreboard will appear here as soon as the admin publishes the results.
          </p>

          <div className="divider mb-4" />

          <p className="text-xs" style={{ color: 'var(--cream-35)' }}>
            Good code takes time — legendary rankings take just a little longer. Checking every 30s automatically.
          </p>
        </motion.div>
      ) : (
        <>
          {data?.preview && (
            <div
              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl mb-4 text-xs"
              style={{ background: 'var(--surface)', border: '1px solid var(--line-md)', color: 'var(--cream-60)' }}
            >
              <span>Preview mode — hidden from public audience until published</span>
              <span className="tag shrink-0" style={{ color: 'var(--accent)' }}>Draft</span>
            </div>
          )}

          {data.rounds?.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {data.rounds.map((r) => (
                <button
                  key={r.roundNumber}
                  onClick={() => switchRound(r.roundNumber)}
                  className={data.selectedRound === r.roundNumber ? 'btn-primary' : 'btn-ghost'}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                >
                  {r.name}
                </button>
              ))}
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-1 p-1 rounded-xl mb-5"
            style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
            {[
              { key: 'rankings', label: 'Rankings' },
              { key: 'awards',   label: 'Awards'   }
            ].map(({ key, label }) => (
              <button key={key} onClick={() => setTab(key)}
                className="flex-1 py-2.5 rounded-lg text-sm font-medium transition-all duration-200"
                style={tab === key ? {
                  background: 'var(--cream)', color: 'var(--bg)'
                } : { color: 'var(--cream-35)' }}>
                {label}
              </button>
            ))}
          </div>

          {data.rankings.length === 0 && !(data.awards || []).some(a => a.team || (a.tiedTeams && a.tiedTeams.length > 0)) ? (
              <div className="text-center py-20">
                <p className="text-sm font-medium mb-1" style={{ color: 'var(--cream-35)' }}>
                  No results yet
                </p>
                <p className="text-xs" style={{ color: 'var(--cream-35)', opacity: 0.6 }}>
                  Results will appear here once judges begin submitting scores
                </p>
              </div>
            ) : (
              <AnimatePresence mode="wait">

            {/* ── Rankings tab ── */}
            {tab === 'rankings' && (
              <motion.div key="r" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }} className="space-y-2">

                {data.rankings.map((e, i) => (
                  <motion.div key={e.team?._id || i}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}>

                    {/* Separator before 4th place */}
                    {i === 3 && (
                      <div className="flex items-center gap-3 py-2">
                        <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
                        <p className="text-xs" style={{ color: 'var(--cream-35)' }}>Other Placements</p>
                        <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
                      </div>
                    )}

                    <div className="flex items-center gap-4 p-4 rounded-xl"
                      style={{
                        background: i < 3 ? 'var(--card)' : 'var(--surface)',
                        border: i === 0 ? '1px solid var(--line-hi)' : '1px solid var(--line-md)'
                      }}>

                      <span className="font-semibold mono shrink-0"
                        style={{
                          fontSize: i < 3 ? '1.05rem' : '0.85rem',
                          color: i === 0 ? 'var(--cream)' : 'var(--cream-35)',
                          letterSpacing: '-0.03em', width: '28px'
                        }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <p className={`font-medium truncate ${i < 3 ? 'text-sm' : 'text-xs'}`}
                            style={{ color: i < 3 ? 'var(--cream)' : 'var(--cream-60)' }}>
                            {e.team?.teamName}
                          </p>
                          <span className="tag shrink-0">{e.team?.teamId}</span>
                          {e.team?.group && (
                            <span className="tag shrink-0" style={{ color: 'var(--accent)', borderColor: 'rgba(192,168,122,0.28)' }}>
                              {e.team.group}
                            </span>
                          )}
                        </div>
                        <p className="text-xs truncate" style={{ color: 'var(--cream-35)' }}>
                          {e.team?.projectTitle}
                        </p>

                        {i < 3 && (
                          <div className="flex flex-wrap gap-3 mt-2">
                            {(data.criteria?.length ? data.criteria.slice(0, 4) : []).map((c) => (
                              <div key={c.key} className="flex items-baseline gap-1">
                                <span className="text-xs font-semibold mono" style={{ color: 'var(--cream-60)' }}>
                                  {(e.avgByCriterion?.[c.key] ?? 0).toFixed(1)}
                                </span>
                                <span className="text-xs" style={{ color: 'var(--cream-35)' }}>{c.label}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-semibold mono"
                          style={{ fontSize: i < 3 ? '1.4rem' : '1rem', color: 'var(--cream)', letterSpacing: '-0.04em' }}>
                          {e.avgTotal.toFixed(1)}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--cream-35)' }}>{e.judgeCount}j</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}

            {/* ── Awards tab ── */}
            {tab === 'awards' && (
              <motion.div key="a" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }} className="space-y-2">
                {(data.awards?.length
                  ? data.awards
                  : [
                      { key: 'bestUiux',          label: 'Best UI/UX Design',    description: 'Outstanding visual design and user experience', team: data.specialAwards?.bestUiux?.team,          score: data.specialAwards?.bestUiux?.avgUiux },
                      { key: 'bestTechnical',     label: 'Best Technical Build', description: 'Engineering excellence and code quality',        team: data.specialAwards?.bestTechnical?.team,     score: data.specialAwards?.bestTechnical?.avgTechnical },
                      { key: 'mostInnovative',    label: 'Most Innovative',      description: 'Creative and novel problem-solving approach',    team: data.specialAwards?.mostInnovative?.team,    score: data.specialAwards?.mostInnovative?.avgInnovation },
                      { key: 'bestDocumentation', label: 'Best Documentation',   description: 'Comprehensive PRD & TRD quality',                team: data.specialAwards?.bestDocumentation?.team, score: data.specialAwards?.bestDocumentation?.avgDocumentation }
                    ]
                ).map((award, i) => (
                  <motion.div key={award.key || i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="card-hi p-5">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold mb-0.5" style={{ color: 'var(--cream)', letterSpacing: '-0.01em' }}>
                          {award.label}
                        </p>
                        {award.description && (
                          <p className="text-xs" style={{ color: 'var(--cream-35)' }}>{award.description}</p>
                        )}
                      </div>
                      {award.isTie ? (
                        <span className="tag shrink-0" style={{ color: 'var(--accent)', borderColor: 'rgba(192,168,122,0.35)' }}>
                          Tie · {award.tiedTeams?.length} teams
                        </span>
                      ) : (award.roundName || award.round) ? (
                        <span className="tag shrink-0">
                          {award.roundName || `Round ${award.round}`}
                        </span>
                      ) : null}
                    </div>
                    <div className="divider mb-3" />
                    {award.isTie && award.tiedTeams?.length > 1 ? (
                      <div className="space-y-1.5">
                        {award.tiedTeams.map((t, idx) => (
                          <div key={t.teamId || idx} className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate" style={{ color: 'var(--cream-60)' }}>
                                {t.team?.teamName}
                              </p>
                              <p className="text-xs truncate" style={{ color: 'var(--cream-35)' }}>
                                {t.roundName || `Round ${t.round}`}
                              </p>
                            </div>
                            <p className="font-semibold mono shrink-0"
                              style={{ fontSize: '1.05rem', color: 'var(--accent)', letterSpacing: '-0.02em' }}>
                              {Number(t.score).toFixed(1)}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : award.team ? (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate" style={{ color: 'var(--cream-60)' }}>
                            {award.team?.teamName}
                          </p>
                          <p className="text-xs truncate mt-0.5" style={{ color: 'var(--cream-35)' }}>
                            {award.team?.projectTitle}
                          </p>
                        </div>
                        {award.score !== null && award.score !== undefined && (
                          <p className="font-semibold mono shrink-0"
                            style={{ fontSize: '1.1rem', color: 'var(--accent)', letterSpacing: '-0.02em' }}>
                            {Number(award.score).toFixed(1)}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs" style={{ color: 'var(--cream-35)' }}>Not yet determined</p>
                    )}
                  </motion.div>
                ))}
              </motion.div>
            )}
              </AnimatePresence>
          )}
        </>
      )}
    </div>
  );

  if (session) {
    const isAdmin = session.role === 'admin';
    const backHref = isAdmin ? '/admin' : '/judge/dashboard';
    return (
      <SidebarShell
        navItems={isAdmin ? ADMIN_NAV : JUDGE_NAV}
        user={session.user}
        roleLabel={isAdmin ? 'Admin' : 'Judge'}
        onLogout={logout}
        homeHref={backHref}
        title="Leaderboard"
        subtitle={updated ? `Updated ${updated.toLocaleTimeString()}` : undefined}
        headerRight={
          <button onClick={() => load(true)} disabled={refreshing} className="btn-ghost"
            style={{ padding: '6px 10px', fontSize: '12px', gap: '5px' }}>
            <RefreshCw size={12} strokeWidth={1.5} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      >
        {body}
      </SidebarShell>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <div className="h-px w-full" style={{ background: 'var(--line-hi)' }} />

      <header className="px-5 py-4" style={{ borderBottom: '1px solid var(--line)' }}>
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <Logo size="sm" showText />
            <p className="text-xs mt-1" style={{ color: 'var(--cream-35)' }}>
              Live Leaderboard{updated ? ` — Updated ${updated.toLocaleTimeString()}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => load(true)} disabled={refreshing} className="btn-ghost"
              style={{ padding: '7px 10px' }}>
              <RefreshCw size={13} strokeWidth={1.5} className={refreshing ? 'animate-spin' : ''} />
            </button>
            <Link href="/">
              <button className="btn-ghost" style={{ padding: '7px 10px' }}>
                <Home size={13} strokeWidth={1.5} />
              </button>
            </Link>
          </div>
        </div>
      </header>

      {body}
    </div>
  );
}
