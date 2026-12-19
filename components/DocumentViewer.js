'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  FileText,
  ExternalLink,
  Download,
  AlertCircle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2
} from 'lucide-react';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4.0;
const ZOOM_STEP = 0.25;
// Safe per-canvas caps so mobile Safari/Chrome never blank high-DPR zoomed canvases
const MAX_CANVAS_PIXELS = 12_000_000;
const MAX_CANVAS_DIM = 4096;

function clampZoom(val) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(val * 100) / 100));
}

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

function getTouchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

function getTouchMidpoint(touches) {
  return {
    x: (touches[0].clientX + touches[1].clientX) / 2,
    y: (touches[0].clientY + touches[1].clientY) / 2
  };
}

export default function DocumentViewer({ doc, onClose }) {
  const [state, setState] = useState({ status: 'idle', mode: null, html: '', pageCount: 0, error: '' });
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [renderingPdf, setRenderingPdf] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pinchPreview, setPinchPreview] = useState(null); // { scale, originX, originY } during active pinch
  const [viewportWidth, setViewportWidth] = useState(0);

  const modalRef = useRef(null);
  const scrollViewportRef = useRef(null);
  const pdfContainerRef = useRef(null);
  const pdfDocRef = useRef(null);
  const renderVersionRef = useRef(0);
  const activeRenderTaskRef = useRef(null);
  const zoomRef = useRef(zoom);
  const pinchStateRef = useRef(null);
  const pendingScrollAnchorRef = useRef(null);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    if (!doc) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
          return;
        }
        if (isFullscreen) {
          setIsFullscreen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, onClose, isFullscreen]);

  // Sync fullscreen state with native browser Fullscreen API
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = modalRef.current;
    if (!el) {
      setIsFullscreen((prev) => !prev);
      return;
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        // Fallback for browsers without Element.requestFullscreen (e.g. iOS Safari on iPhone)
        setIsFullscreen((prev) => !prev);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  // Track viewport width changes (e.g. orientation change, fullscreen toggle) cleanly
  useEffect(() => {
    const vp = scrollViewportRef.current;
    if (!vp) return;
    let lastW = vp.clientWidth;
    setViewportWidth(lastW);

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextW = Math.round(entry.contentRect.width);
        if (Math.abs(nextW - lastW) > 4) {
          lastW = nextW;
          setViewportWidth(nextW);
        }
      }
    });
    ro.observe(vp);
    return () => ro.disconnect();
  }, [doc, state.status, state.mode]);

  // Re-render all PDF pages at crisp target resolution whenever zoom/width/document changes
  const renderPdfPages = useCallback(async (targetZoom) => {
    const pdf = pdfDocRef.current;
    const vp = scrollViewportRef.current;
    const container = pdfContainerRef.current;
    if (!pdf || !vp || !container) return;

    const myVersion = ++renderVersionRef.current;
    if (activeRenderTaskRef.current) {
      try {
        activeRenderTaskRef.current.cancel();
      } catch {}
      activeRenderTaskRef.current = null;
    }

    setRenderingPdf(true);

    try {
      const availWidth = Math.max(vp.clientWidth - (vp.clientWidth < 640 ? 16 : 32), 260);
      const firstPage = await pdf.getPage(1);
      if (myVersion !== renderVersionRef.current) return;

      const firstBase = firstPage.getViewport({ scale: 1 });
      const fitScale = Math.min(availWidth / firstBase.width, 1.85);
      const nativeDpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const targetOversample = Math.min(Math.max(nativeDpr, 2), 3.5);

      const pageMetaList = [];
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        if (myVersion !== renderVersionRef.current) return;
        const page = pageNum === 1 ? firstPage : await pdf.getPage(pageNum);
        if (myVersion !== renderVersionRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        // Scale each page relative to fitScale while preserving individual page aspect ratio
        const pageCssScale = fitScale * (firstBase.width / baseViewport.width) * targetZoom;
        const cssWidth = Math.round(baseViewport.width * pageCssScale * 100) / 100;
        const cssHeight = Math.round(baseViewport.height * pageCssScale * 100) / 100;

        let renderScale = pageCssScale * targetOversample;
        const rawW = baseViewport.width * renderScale;
        const rawH = baseViewport.height * renderScale;
        const dimClamp = Math.min(1, MAX_CANVAS_DIM / rawW, MAX_CANVAS_DIM / rawH);
        const areaClamp = rawW * rawH > MAX_CANVAS_PIXELS
          ? Math.sqrt(MAX_CANVAS_PIXELS / (rawW * rawH))
          : 1;
        renderScale *= Math.min(dimClamp, areaClamp);

        pageMetaList.push({ pageNum, page, baseViewport, cssWidth, cssHeight, renderScale });
      }

      if (myVersion !== renderVersionRef.current) return;

      // Preserve existing canvases if page count matches until each slot renders, or build slots with exact sizes
      container.innerHTML = '';
      const slots = pageMetaList.map((meta) => {
        const wrapper = document.createElement('div');
        wrapper.dataset.page = String(meta.pageNum);
        wrapper.style.width = `${meta.cssWidth}px`;
        wrapper.style.height = `${meta.cssHeight}px`;
        wrapper.style.position = 'relative';
        wrapper.style.flexShrink = '0';
        wrapper.style.borderRadius = '8px';
        wrapper.style.overflow = 'hidden';
        wrapper.style.background = '#ffffff';
        wrapper.style.boxShadow = '0 4px 24px rgba(0,0,0,0.45)';

        const canvas = document.createElement('canvas');
        canvas.style.width = `${meta.cssWidth}px`;
        canvas.style.height = `${meta.cssHeight}px`;
        canvas.style.display = 'block';
        wrapper.appendChild(canvas);
        container.appendChild(wrapper);
        return { ...meta, wrapper, canvas };
      });

      // Apply pending scroll anchor after layout dimensions match the new zoom
      if (pendingScrollAnchorRef.current) {
        const anchor = pendingScrollAnchorRef.current;
        pendingScrollAnchorRef.current = null;
        vp.scrollLeft = Math.max(0, anchor.contentRatioX * container.scrollWidth - anchor.vpOffsetX);
        vp.scrollTop = Math.max(0, anchor.contentRatioY * container.scrollHeight - anchor.vpOffsetY);
      }

      // Render currently visible/nearby pages first so zoomed region sharpens immediately
      const vpMidY = vp.scrollTop + vp.clientHeight / 2;
      const orderedSlots = [...slots].sort((a, b) => {
        const aMid = a.wrapper.offsetTop + a.cssHeight / 2;
        const bMid = b.wrapper.offsetTop + b.cssHeight / 2;
        return Math.abs(aMid - vpMidY) - Math.abs(bMid - vpMidY);
      });

      for (const slot of orderedSlots) {
        if (myVersion !== renderVersionRef.current) return;

        const viewport = slot.page.getViewport({ scale: slot.renderScale });
        slot.canvas.width = Math.max(1, Math.floor(viewport.width));
        slot.canvas.height = Math.max(1, Math.floor(viewport.height));

        const ctx = slot.canvas.getContext('2d', { alpha: false });
        if (!ctx) continue;

        const renderTask = slot.page.render({ canvasContext: ctx, viewport });
        activeRenderTaskRef.current = renderTask;
        try {
          await renderTask.promise;
        } catch (err) {
          if (err?.name === 'RenderingCancelledException') {
            return;
          }
          throw err;
        } finally {
          if (activeRenderTaskRef.current === renderTask) {
            activeRenderTaskRef.current = null;
          }
        }
      }
    } finally {
      if (myVersion === renderVersionRef.current) {
        setRenderingPdf(false);
      }
    }
  }, []);

  // Load document when `doc` changes
  useEffect(() => {
    if (!doc?.url) return;

    const controller = new AbortController();
    let cancelled = false;
    let pdfTask = null;

    setZoom(1);
    setFitMode(true);
    setCurrentPage(1);
    setPinchPreview(null);
    pdfDocRef.current = null;
    renderVersionRef.current += 1;
    if (activeRenderTaskRef.current) {
      try { activeRenderTaskRef.current.cancel(); } catch {}
      activeRenderTaskRef.current = null;
    }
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
        if (cancelled) {
          pdf.destroy().catch(() => {});
          return;
        }

        pdfDocRef.current = pdf;
        setState({ status: 'ready', mode: 'pdf', html: '', pageCount: pdf.numPages, error: '' });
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
      renderVersionRef.current += 1;
      if (activeRenderTaskRef.current) {
        try { activeRenderTaskRef.current.cancel(); } catch {}
        activeRenderTaskRef.current = null;
      }
      controller.abort();
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
      if (pdfTask) pdfTask.destroy().catch(() => {});
      if (pdfContainerRef.current) pdfContainerRef.current.innerHTML = '';
    };
  }, [doc, renderPdfPages]);

  // Trigger crisp re-render when zoom or viewport width changes while PDF is ready
  useEffect(() => {
    if (state.status !== 'ready' || state.mode !== 'pdf' || !pdfDocRef.current) return;
    renderPdfPages(zoom);
  }, [zoom, viewportWidth, state.status, state.mode, renderPdfPages]);

  const applyZoomWithAnchor = useCallback((nextZoomRaw, anchorVpX = null, anchorVpY = null) => {
    const nextZoom = clampZoom(nextZoomRaw);
    const vp = scrollViewportRef.current;
    const container = pdfContainerRef.current;
    if (vp && container && container.scrollWidth > 0 && container.scrollHeight > 0) {
      const vpX = anchorVpX !== null ? anchorVpX : vp.clientWidth / 2;
      const vpY = anchorVpY !== null ? anchorVpY : vp.clientHeight / 2;
      pendingScrollAnchorRef.current = {
        contentRatioX: (vp.scrollLeft + vpX) / container.scrollWidth,
        contentRatioY: (vp.scrollTop + vpY) / container.scrollHeight,
        vpOffsetX: vpX,
        vpOffsetY: vpY
      };
    }
    setFitMode(Math.abs(nextZoom - 1) < 0.001);
    setZoom(nextZoom);
  }, []);

  const handleZoomIn = () => applyZoomWithAnchor(zoomRef.current + ZOOM_STEP);
  const handleZoomOut = () => applyZoomWithAnchor(zoomRef.current - ZOOM_STEP);
  const handleResetZoom = () => {
    pendingScrollAnchorRef.current = null;
    setFitMode(true);
    setZoom(1);
    if (scrollViewportRef.current) scrollViewportRef.current.scrollLeft = 0;
  };

  // Pinch-to-zoom (touch) + Ctrl/Meta wheel zoom (desktop trackpad)
  useEffect(() => {
    if (state.status !== 'ready' || state.mode !== 'pdf') return;
    const vp = scrollViewportRef.current;
    if (!vp) return;

    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        const rect = vp.getBoundingClientRect();
        const mid = getTouchMidpoint(e.touches);
        pinchStateRef.current = {
          startDist: Math.max(getTouchDistance(e.touches), 1),
          startZoom: zoomRef.current,
          lastScale: 1,
          vpX: mid.x - rect.left,
          vpY: mid.y - rect.top
        };
      }
    };

    const onTouchMove = (e) => {
      if (e.touches.length === 2 && pinchStateRef.current) {
        e.preventDefault();
        const dist = getTouchDistance(e.touches);
        const p = pinchStateRef.current;
        const targetZoom = clampZoom(p.startZoom * (dist / p.startDist));
        const liveScale = targetZoom / p.startZoom;
        p.lastScale = liveScale;
        const container = pdfContainerRef.current;
        const cRect = container ? container.getBoundingClientRect() : vp.getBoundingClientRect();
        const mid = getTouchMidpoint(e.touches);
        setPinchPreview({
          scale: liveScale,
          originX: mid.x - cRect.left,
          originY: mid.y - cRect.top
        });
      }
    };

    const commitPinch = () => {
      const p = pinchStateRef.current;
      if (!p) return;
      pinchStateRef.current = null;
      setPinchPreview(null);
      const nextZoom = clampZoom(p.startZoom * p.lastScale);
      if (Math.abs(nextZoom - zoomRef.current) > 0.01) {
        applyZoomWithAnchor(nextZoom, p.vpX, p.vpY);
      }
    };

    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      applyZoomWithAnchor(zoomRef.current + delta, e.clientX - rect.left, e.clientY - rect.top);
    };

    vp.addEventListener('touchstart', onTouchStart, { passive: true });
    vp.addEventListener('touchmove', onTouchMove, { passive: false });
    vp.addEventListener('touchend', commitPinch, { passive: true });
    vp.addEventListener('touchcancel', commitPinch, { passive: true });
    vp.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      vp.removeEventListener('touchstart', onTouchStart);
      vp.removeEventListener('touchmove', onTouchMove);
      vp.removeEventListener('touchend', commitPinch);
      vp.removeEventListener('touchcancel', commitPinch);
      vp.removeEventListener('wheel', onWheel);
    };
  }, [state.status, state.mode, applyZoomWithAnchor]);

  // Update current page indicator while scrolling multi-page PDFs
  const handleViewportScroll = useCallback(() => {
    const vp = scrollViewportRef.current;
    const container = pdfContainerRef.current;
    if (!vp || !container || state.mode !== 'pdf') return;
    const midY = vp.scrollTop + vp.clientHeight * 0.4;
    const children = container.children;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (child.offsetTop + child.offsetHeight >= midY) {
        const p = Number(child.dataset.page || i + 1);
        setCurrentPage(p);
        break;
      }
    }
  }, [state.mode]);

  const fileName = doc?.url ? getFileName(doc.url) : 'Document';

  return (
    <AnimatePresence>
      {doc && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className={`fixed inset-0 z-50 flex items-center justify-center ${isFullscreen ? 'p-0' : 'p-1.5 sm:p-5'}`}
          style={{ background: 'rgba(6,6,6,0.9)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className={`w-full flex flex-col overflow-hidden ${
              isFullscreen
                ? 'h-screen max-w-none rounded-none'
                : 'max-w-5xl h-[94vh] rounded-2xl'
            }`}
            style={{ background: 'var(--surface)', border: isFullscreen ? 'none' : '1px solid var(--line-md)' }}
          >
            {/* Header */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 sm:py-3 shrink-0"
              style={{ borderBottom: '1px solid var(--line)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
                      <span className="tag shrink-0 mono">
                        {currentPage}/{state.pageCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs truncate" style={{ color: 'var(--cream-35)' }}>
                    {fileName}
                    {state.mode === 'pdf' && renderingPdf ? ' · Rendering…' : ''}
                  </p>
                </div>
              </div>

              {/* PDF Zoom & Document Actions */}
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 flex-wrap justify-end">
                {state.status === 'ready' && state.mode === 'pdf' && (
                  <div
                    className="flex items-center gap-0.5 px-1 py-0.5 rounded-lg"
                    style={{ background: 'var(--card)', border: '1px solid var(--line)' }}
                  >
                    <button
                      type="button"
                      onClick={handleZoomOut}
                      disabled={zoom <= MIN_ZOOM}
                      aria-label="Zoom out"
                      title="Zoom out"
                      className="btn-ghost"
                      style={{ padding: '5px 6px', border: 'none' }}
                    >
                      <ZoomOut size={13} strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={handleResetZoom}
                      title="Reset to Fit Width"
                      className="btn-ghost mono"
                      style={{ padding: '4px 6px', border: 'none', fontSize: '11px', minWidth: '46px' }}
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={handleZoomIn}
                      disabled={zoom >= MAX_ZOOM}
                      aria-label="Zoom in"
                      title="Zoom in"
                      className="btn-ghost"
                      style={{ padding: '5px 6px', border: 'none' }}
                    >
                      <ZoomIn size={13} strokeWidth={1.6} />
                    </button>
                    {!fitMode && (
                      <button
                        type="button"
                        onClick={handleResetZoom}
                        aria-label="Fit to width"
                        title="Fit to width"
                        className="btn-ghost"
                        style={{ padding: '4px 6px', border: 'none', fontSize: '11px', gap: '3px' }}
                      >
                        <RotateCcw size={11} strokeWidth={1.6} />
                        <span className="hidden sm:inline">Fit</span>
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen view'}
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen view'}
                  className="btn-ghost"
                  style={{ padding: '6px 8px' }}
                >
                  {isFullscreen ? <Minimize2 size={13} strokeWidth={1.5} /> : <Maximize2 size={13} strokeWidth={1.5} />}
                </button>

                <a
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost"
                  title="Open original document"
                  style={{ padding: '6px 8px', fontSize: '12px', textDecoration: 'none', gap: '4px' }}
                >
                  <ExternalLink size={12} strokeWidth={1.5} />
                  <span className="hidden sm:inline">Open</span>
                </a>

                <a
                  href={doc.url}
                  download={fileName}
                  className="btn-ghost"
                  title="Download original document"
                  style={{ padding: '6px 8px', fontSize: '12px', textDecoration: 'none', gap: '4px' }}
                >
                  <Download size={12} strokeWidth={1.5} />
                  <span className="hidden sm:inline">Download</span>
                </a>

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
            <div
              ref={scrollViewportRef}
              onScroll={handleViewportScroll}
              className="flex-1 overflow-auto p-2 sm:p-4"
              style={{
                background: 'var(--bg)',
                touchAction: state.mode === 'pdf' ? 'pan-x pan-y' : 'auto',
                overscrollBehavior: 'contain',
                WebkitOverflowScrolling: 'touch'
              }}
            >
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
                <div className="min-w-full w-fit mx-auto flex justify-center">
                  <div
                    ref={pdfContainerRef}
                    className="flex flex-col items-center gap-4 pb-4"
                    style={
                      pinchPreview
                        ? {
                            transform: `scale(${pinchPreview.scale})`,
                            transformOrigin: `${pinchPreview.originX}px ${pinchPreview.originY}px`,
                            willChange: 'transform'
                          }
                        : undefined
                    }
                  />
                </div>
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
