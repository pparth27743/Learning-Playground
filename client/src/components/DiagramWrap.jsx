import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * DiagramWrap — Premium wrapper for all topic flow diagrams.
 *
 * Props:
 *   title    — label shown in the title bar
 *   accent   — hex colour for the decorative dots (defaults to #4f46e5)
 *   legend   — array of { color, label, type? } where type is "line"|"dashed"|"dot"
 *   children — the <svg> element
 */

const ZOOM_STEP = 0.15;
const ZOOM_WHEEL_STEP = 0.08; // finer step for smooth mouse-wheel feel
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;

function ZoomControls({ zoom, onZoomIn, onZoomOut, onReset }) {
  return (
    <div className="diagram-zoom-controls">
      <button
        className="diagram-zoom-btn"
        onClick={onZoomOut}
        disabled={zoom <= ZOOM_MIN}
        title="Zoom out"
        aria-label="Zoom out"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 6h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </button>
      <button
        className="diagram-zoom-reset"
        onClick={onReset}
        title="Reset zoom"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        className="diagram-zoom-btn"
        onClick={onZoomIn}
        disabled={zoom >= ZOOM_MAX}
        title="Zoom in"
        aria-label="Zoom in"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </button>
    </div>
  );
}

function LegendItems({ legend }) {
  if (!legend || legend.length === 0) return null;
  return (
    <div className="diagram-legend">
      {legend.map((item, i) => (
        <div key={i} className="diagram-legend-item">
          {item.type === "line" && (
            <div className="diagram-legend-line" style={{ background: item.color }} />
          )}
          {item.type === "dashed" && (
            <div className="diagram-legend-dashed" style={{ color: item.color }} />
          )}
          {(!item.type || item.type === "dot") && (
            <div className="diagram-legend-dot" style={{ background: item.color }} />
          )}
          {item.label}
        </div>
      ))}
    </div>
  );
}

export default function DiagramWrap({ title, accent = "#4f46e5", legend, children }) {
  const dots = ["#ef4444", "#f59e0b", accent];
  const [zoom, setZoom] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalZoom, setModalZoom] = useState(1);

  const inlineBodyRef = useRef(null);
  const modalBodyRef  = useRef(null);

  const clampZoom = (v) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v));

  const zoomIn = useCallback(() => setZoom((z) => clampZoom(+(z + ZOOM_STEP).toFixed(2))), []);
  const zoomOut = useCallback(() => setZoom((z) => clampZoom(+(z - ZOOM_STEP).toFixed(2))), []);
  const zoomReset = useCallback(() => setZoom(1), []);

  const modalZoomIn = useCallback(() => setModalZoom((z) => clampZoom(+(z + ZOOM_STEP).toFixed(2))), []);
  const modalZoomOut = useCallback(() => setModalZoom((z) => clampZoom(+(z - ZOOM_STEP).toFixed(2))), []);
  const modalZoomReset = useCallback(() => setModalZoom(1), []);

  const openModal = useCallback(() => { setModalZoom(1); setModalOpen(true); }, []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  // Mouse-wheel zoom / Shift+scroll pan — inline diagram
  useEffect(() => {
    const el = inlineBodyRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      if (e.shiftKey) {
        // Shift+scroll → horizontal pan
        el.scrollLeft += e.deltaY;
      } else {
        const delta = e.deltaY < 0 ? ZOOM_WHEEL_STEP : -ZOOM_WHEEL_STEP;
        setZoom((z) => clampZoom(+(z + delta).toFixed(2)));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Mouse-wheel zoom / Shift+scroll pan — modal diagram
  useEffect(() => {
    if (!modalOpen) return;
    const el = modalBodyRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      if (e.shiftKey) {
        // Shift+scroll → horizontal pan
        el.scrollLeft += e.deltaY;
      } else {
        const delta = e.deltaY < 0 ? ZOOM_WHEEL_STEP : -ZOOM_WHEEL_STEP;
        setModalZoom((z) => clampZoom(+(z + delta).toFixed(2)));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [modalOpen]);

  // Close modal on Escape
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e) => { if (e.key === "Escape") closeModal(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modalOpen, closeModal]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = modalOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [modalOpen]);

  return (
    <>
      <div className="diagram-wrap">
        <div className="diagram-title-bar">
          <div className="diagram-title-bar-dots">
            {dots.map((c, i) => (
              <span key={i} style={{ background: c }} />
            ))}
          </div>
          <span className="diagram-title-text">{title}</span>
          <div className="diagram-title-actions">
            <ZoomControls zoom={zoom} onZoomIn={zoomIn} onZoomOut={zoomOut} onReset={zoomReset} />
            <button
              className="diagram-expand-btn"
              onClick={openModal}
              title="View full-screen diagram"
              aria-label="Expand diagram"
            >
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                <path d="M1 5V1h4M8 1h4v4M12 8v4H8M5 12H1V8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Expand
            </button>
          </div>
        </div>
        <div className="diagram-body" ref={inlineBodyRef}>
          <div
            className="diagram-zoom-canvas"
            style={{ width: `${zoom * 100}%` }}
          >
            {children}
          </div>
          <div className="diagram-scroll-hint">Scroll to zoom · Shift+scroll to pan · Click Expand for full view</div>
        </div>
        <LegendItems legend={legend} />
      </div>

      {modalOpen && createPortal(
        <div className="diagram-modal-overlay" onClick={closeModal}>
          <div className="diagram-modal" onClick={(e) => e.stopPropagation()}>
            {/* Modal header */}
            <div className="diagram-modal-header">
              <div className="diagram-title-bar-dots">
                {dots.map((c, i) => (
                  <span key={i} style={{ background: c }} />
                ))}
              </div>
              <span className="diagram-title-text">{title}</span>
              <div className="diagram-title-actions">
                <ZoomControls
                  zoom={modalZoom}
                  onZoomIn={modalZoomIn}
                  onZoomOut={modalZoomOut}
                  onReset={modalZoomReset}
                />
                <button
                  className="diagram-modal-close"
                  onClick={closeModal}
                  aria-label="Close diagram"
                  title="Close"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                  </svg>
                </button>
              </div>
            </div>

            {/* Modal body */}
            <div className="diagram-modal-body" ref={modalBodyRef}>
              <div
                className="diagram-zoom-canvas"
                style={{ width: `${modalZoom * 100}%` }}
              >
                {children}
              </div>
              <div className="diagram-scroll-hint">Scroll to zoom · Shift+scroll to pan · Press Esc to close</div>
            </div>

            <LegendItems legend={legend} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
