'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, ExternalLink, AlertCircle } from 'lucide-react';

function getExtension(url = '') {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot !== -1 ? clean.slice(dot) : '';
}

function getFileName(url = '') {
  const clean = url.split('?')[0].split('#')[0];
  return clean.split('/').pop() || 'Document';
}

function isExternalUrl(url = '') {
  if (!/^https?:\/\//i.test(url)) return false;
  if (typeof window === 'undefined') return true;
  try {
    return new URL(url).origin !== window.location.origin;
  } catch {
    return true;
  }
}

export default function DocumentViewer({ doc, onClose }) {
  const [state, setState] = useState({ status: 'idle', mode: null, html: '', pageCount: 0, error: '' });
  const pdfContainerRef = useRef(null);

  useEffect(() => {
    if (!doc) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, onClose]);

  useEffect(() => {
    if (!doc?.url) return;

    const controller = new AbortController();
    let cancelled = false;
    let pdfTask = null;

    if (pdfContainerRef.current) pdfContainerRef.current.innerHTML = '';

    async function loadDocument() {
      setState({ status: 'loading', mode: null, html: '', pageCount: 0, error: '' });

      const ext = getExtension(doc.url);
      if (ext === '.doc') {
        setState({
          status: 'error',
          mode: null,
          html: '',
          pageCount: 0,
          error: 'Legacy .doc files cannot be rendered inline in the browser. Please re-upload as .pdf or .docx.'
        });
        return;
      }

      try {
        const res = await fetch(doc.url, { signal: controller.signal });
        if (!res.ok) throw new Error(`Unable to load document (${res.status})`);

        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        const isPdf = ext === '.pdf' || contentType.includes('application/pdf');
        const isDocx =
          ext === '.docx' ||
          contentType.includes('wordprocessingml') ||
          contentType.includes('officedocument');

        if (!isPdf && !isDocx) {
          if (isExternalUrl(doc.url) || contentType.includes('text/html')) {
            if (!cancelled) setState({ status: 'ready', mode: 'iframe', html: '', pageCount: 0, error: '' });
            return;
          }
          throw new Error('Unsupported document format for inline preview.');
        }

        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        if (isDocx) {
          const [{ default: mammoth }, { default: DOMPurify }] = await Promise.all([
            import('mammoth'),
            import('dompurify')
          ]);
          const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
          if (cancelled) return;
          const cleanHtml = DOMPurify.sanitize(result.value);
          setState({ status: 'ready', mode: 'docx', html: cleanHtml, pageCount: 0, error: '' });
          return;
        }

        const pdfjsLib = await import('pdfjs-dist');
        if (cancelled) return;
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        pdfTask = pdfjsLib.getDocument({ data: buffer });
        const pdf = await pdfTask.promise;
        if (cancelled) return;

        setState({ status: 'ready', mode: 'pdf', html: '', pageCount: pdf.numPages, error: '' });

        // Wait a frame for the PDF container ref to mount
        await new Promise((r) => requestAnimationFrame(r));
        const container = pdfContainerRef.current;
        if (!container || cancelled) return;
        container.innerHTML = '';

        const targetWidth = Math.max(container.clientWidth - 16, 320);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNum);
          if (cancelled) break;

          const baseViewport = page.getViewport({ scale: 1 });
          const cssScale = Math.min(targetWidth / baseViewport.width, 2);
          const viewport = page.getViewport({ scale: cssScale * dpr });

          const wrapper = document.createElement('div');
          wrapper.className = 'w-full flex flex-col items-center';

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = '100%';
          canvas.style.maxWidth = `${Math.floor(baseViewport.width * cssScale)}px`;
          canvas.style.height = 'auto';
          canvas.style.borderRadius = '8px';
          canvas.style.background = '#ffffff';
          canvas.style.boxShadow = '0 4px 24px rgba(0,0,0,0.4)';

          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport }).promise;
          if (cancelled) break;

          wrapper.appendChild(canvas);
          container.appendChild(wrapper);
        }
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return;
        if (isExternalUrl(doc.url)) {
          setState({ status: 'ready', mode: 'iframe', html: '', pageCount: 0, error: '' });
          return;
        }
        setState({
          status: 'error',
          mode: null,
          html: '',
          pageCount: 0,
          error: err?.message || 'Failed to open document.'
        });
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      controller.abort();
      if (pdfTask) pdfTask.destroy().catch(() => {});
      if (pdfContainerRef.current) pdfContainerRef.current.innerHTML = '';
    };
  }, [doc]);

  return (
    <AnimatePresence>
      {doc && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
          style={{ background: 'rgba(6,6,6,0.88)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className="w-full max-w-4xl h-[92vh] rounded-2xl flex flex-col overflow-hidden"
            style={{ background: 'var(--surface)', border: '1px solid var(--line-md)' }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 shrink-0"
              style={{ borderBottom: '1px solid var(--line)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--card)', border: '1px solid var(--line-md)' }}
                >
                  <FileText size={14} strokeWidth={1.5} style={{ color: 'var(--cream)' }} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--cream)' }}>
                      {doc.title}
                    </p>
                    {state.mode === 'pdf' && state.pageCount > 0 && (
                      <span className="tag shrink-0">
                        {state.pageCount} {state.pageCount === 1 ? 'page' : 'pages'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs truncate" style={{ color: 'var(--cream-35)' }}>
                    {getFileName(doc.url)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {state.mode === 'iframe' && (
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-ghost"
                    style={{ padding: '6px 10px', fontSize: '12px', textDecoration: 'none' }}
                  >
                    <ExternalLink size={12} strokeWidth={1.5} /> Open
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close document preview"
                  className="btn-ghost"
                  style={{ padding: '7px 9px', border: 'none', color: 'var(--cream-60)' }}
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-5" style={{ background: 'var(--bg)' }}>
              {state.status === 'loading' && (
                <div className="h-full flex flex-col items-center justify-center gap-3">
                  <div
                    className="w-7 h-7 border-2 rounded-full animate-spin"
                    style={{ borderColor: 'var(--line-md)', borderTopColor: 'var(--cream)' }}
                  />
                  <p className="text-xs" style={{ color: 'var(--cream-35)' }}>
                    Loading document…
                  </p>
                </div>
              )}

              {state.status === 'error' && (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-3">
                  <AlertCircle size={24} strokeWidth={1.5} style={{ color: '#dc6b6b' }} />
                  <p className="text-sm max-w-md" style={{ color: 'var(--cream-60)' }}>
                    {state.error}
                  </p>
                </div>
              )}

              {state.status === 'ready' && state.mode === 'docx' && (
                <div
                  className="doc-preview max-w-3xl mx-auto rounded-xl p-5 sm:p-8"
                  dangerouslySetInnerHTML={{ __html: state.html || '<p>Document is empty.</p>' }}
                />
              )}

              {state.status === 'ready' && state.mode === 'pdf' && (
                <div ref={pdfContainerRef} className="space-y-4 pb-4" />
              )}

              {state.status === 'ready' && state.mode === 'iframe' && (
                <iframe
                  src={doc.url}
                  title={doc.title}
                  className="w-full h-full rounded-xl border-0 bg-white"
                />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
