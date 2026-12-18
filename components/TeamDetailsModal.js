'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, Pencil, RotateCcw } from 'lucide-react';

export default function TeamDetailsModal({
  team,
  onClose,
  onOpenDoc,
  onEdit,
  onClearScores,
  submittedScore = null,
  maxScore = 100
}) {
  useEffect(() => {
    if (!team) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [team, onClose]);

  const rows = team
    ? [
        ['Project', team.projectTitle],
        ['Leader', team.leaderName],
        team.email ? ['Email', team.email] : null,
        ['Institute', team.institute],
        ['Tech Stack', team.techStack]
      ].filter(Boolean)
    : [];

  const docs = team
    ? [
        team.prdUrl ? { label: 'PRD', title: `${team.teamName} — PRD`, url: team.prdUrl } : null,
        team.trdUrl ? { label: 'TRD', title: `${team.teamName} — TRD`, url: team.trdUrl } : null,
        team.pdfUrl ? { label: 'PDF', title: `${team.teamName} — Project PDF`, url: team.pdfUrl } : null
      ].filter(Boolean)
    : [];

  return (
    <AnimatePresence>
      {team && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ background: 'rgba(6,6,6,0.85)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 32, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[88vh]"
            style={{ background: 'var(--surface)', border: '1px solid var(--line-md)' }}
          >
            {/* Header */}
            <div
              className="flex items-start justify-between gap-3 px-5 py-4 shrink-0"
              style={{ borderBottom: '1px solid var(--line)' }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="tag">{team.teamId}</span>
                  {submittedScore !== null && submittedScore !== undefined && (
                    <span className="tag" style={{ color: 'var(--accent)' }}>
                      Score: {submittedScore}/{maxScore}
                    </span>
                  )}
                </div>
                <h3
                  className="text-base font-semibold truncate"
                  style={{ color: 'var(--cream)', letterSpacing: '-0.02em' }}
                >
                  {team.teamName}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onClearScores && (
                  <button
                    type="button"
                    onClick={() => onClearScores(team)}
                    className="btn-ghost"
                    style={{ padding: '6px 10px', fontSize: '12px', gap: '5px', color: '#dc6b6b', borderColor: 'rgba(220,107,107,0.25)' }}
                  >
                    <RotateCcw size={12} strokeWidth={1.5} /> Clear scores
                  </button>
                )}
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(team)}
                    className="btn-ghost"
                    style={{ padding: '6px 10px', fontSize: '12px', gap: '5px' }}
                  >
                    <Pencil size={12} strokeWidth={1.5} /> Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close team details"
                  className="btn-ghost"
                  style={{ padding: '6px 8px', border: 'none', color: 'var(--cream-35)' }}
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {rows.map(([label, value]) => (
                <div key={label} className="flex gap-3">
                  <span
                    className="text-xs w-24 shrink-0 pt-0.5 font-medium"
                    style={{ color: 'var(--cream-35)' }}
                  >
                    {label}
                  </span>
                  <span className="text-sm break-words" style={{ color: 'var(--cream-60)' }}>
                    {value || '—'}
                  </span>
                </div>
              ))}

              {team.problemStatement && (
                <div>
                  <p className="text-xs font-medium mb-2" style={{ color: 'var(--cream-35)' }}>
                    Problem Statement
                  </p>
                  <p
                    className="text-sm leading-relaxed p-3.5 rounded-xl whitespace-pre-line"
                    style={{
                      background: 'var(--card)',
                      color: 'var(--cream-60)',
                      border: '1px solid var(--line)'
                    }}
                  >
                    {team.problemStatement}
                  </p>
                </div>
              )}

              {team.members?.length > 0 && (
                <div>
                  <p className="text-xs font-medium mb-2" style={{ color: 'var(--cream-35)' }}>
                    Members ({team.members.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {team.members.map((m, i) => (
                      <span key={i} className="tag">{m}</span>
                    ))}
                  </div>
                </div>
              )}

              {docs.length > 0 && (
                <div>
                  <p className="text-xs font-medium mb-2" style={{ color: 'var(--cream-35)' }}>
                    Documents
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {docs.map((d) => (
                      <button
                        key={d.label}
                        type="button"
                        onClick={() => onOpenDoc({ title: d.title, url: d.url })}
                        className="btn-ghost"
                        style={{ fontSize: '12px', padding: '7px 14px', gap: '5px' }}
                      >
                        <FileText size={12} strokeWidth={1.5} /> {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
