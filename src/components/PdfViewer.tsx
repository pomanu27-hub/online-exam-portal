'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, ExternalLink } from 'lucide-react';

interface PdfViewerProps {
  url: string;
  zoomLevel: number; // percentage, e.g., 100
}

export default function PdfViewer({ url, zoomLevel }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Record<number, HTMLCanvasElement | null>>({});
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(600);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [useFallbackIframe, setUseFallbackIframe] = useState<boolean>(false);

  // Track container width so 100% zoom fits comfortably inside the split pane without clipping
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load PDF document via pdfjs-dist
  useEffect(() => {
    let cancelled = false;
    let loadedDoc: any = null;

    async function loadPdf() {
      setLoading(true);
      setError(null);
      try {
        const pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const loadingTask = pdfjsLib.getDocument({ url });
        const doc = await loadingTask.promise;
        if (cancelled) {
          (doc as any).destroy?.();
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
      } catch (err: any) {
        if (!cancelled) {
          console.error('PDF.js load error:', err);
          setError(err?.message || 'Failed to load PDF with PDF.js');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (url && !useFallbackIframe) {
      loadPdf();
    }

    return () => {
      cancelled = true;
      if (loadedDoc) {
        loadedDoc.destroy?.();
      }
    };
  }, [url, useFallbackIframe]);

  // Render pages when pdfDoc, zoomLevel, or containerWidth changes
  useEffect(() => {
    if (!pdfDoc || numPages === 0 || useFallbackIframe) return;

    let cancelled = false;
    const activeTasks: any[] = [];

    async function renderPages() {
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const availableWidth = Math.max(280, containerWidth - 40);

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        if (cancelled) break;
        const canvas = pageRefs.current[pageNum];
        if (!canvas) continue;

        try {
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) break;

          const baseViewport = page.getViewport({ scale: 1 });
          const fitScale = Math.min(1.5, availableWidth / baseViewport.width);
          const scale = fitScale * (zoomLevel / 100);
          const viewport = page.getViewport({ scale });

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const renderTask = page.render({
            canvasContext: ctx,
            viewport,
          });
          activeTasks.push(renderTask);
          await renderTask.promise;
        } catch (err: any) {
          if (err?.name !== 'RenderingCancelledException') {
            console.error(`Error rendering page ${pageNum}:`, err);
          }
        }
      }
    }

    renderPages();

    return () => {
      cancelled = true;
      activeTasks.forEach((task) => {
        try {
          task.cancel();
        } catch {}
      });
    };
  }, [pdfDoc, numPages, zoomLevel, containerWidth, useFallbackIframe]);

  const goToPage = (pageNum: number) => {
    const target = Math.max(1, Math.min(numPages, pageNum));
    setCurrentPage(target);
    const canvas = pageRefs.current[target];
    if (canvas) {
      canvas.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Track visible page on scroll
  const handleScroll = () => {
    if (!containerRef.current || numPages === 0) return;
    const containerTop = containerRef.current.getBoundingClientRect().top;
    let closestPage = 1;
    let closestDist = Infinity;

    for (let i = 1; i <= numPages; i++) {
      const canvas = pageRefs.current[i];
      if (!canvas) continue;
      const dist = Math.abs(canvas.getBoundingClientRect().top - containerTop - 20);
      if (dist < closestDist) {
        closestDist = dist;
        closestPage = i;
      }
    }
    setCurrentPage(closestPage);
  };

  if (useFallbackIframe || error) {
    return (
      <div className="w-full h-full flex flex-col">
        {error && (
          <div className="px-3 py-1.5 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-xs flex items-center justify-between border-b border-amber-200 dark:border-amber-900">
            <span>Switched to embedded browser PDF viewer.</span>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="underline flex items-center gap-1 font-semibold"
            >
              Open in new tab <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
        <iframe
          src={`${url}#toolbar=1&navpanes=0`}
          className="w-full flex-1 min-h-[600px] border-0 bg-white"
          title="Question Paper PDF"
        />
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Page Navigation Bar */}
      <div className="h-9 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1 || loading}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-mono text-slate-700 dark:text-slate-300 flex items-center gap-1">
            Page
            <input
              type="number"
              min={1}
              max={numPages || 1}
              value={currentPage}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val)) goToPage(val);
              }}
              className="w-11 text-center px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
            />
            of {numPages || '—'}
          </span>

          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= numPages || loading}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setUseFallbackIframe(true)}
          className="text-[11px] text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 underline"
        >
          Native PDF View
        </button>
      </div>

      {/* Scrollable PDF Pages (uses block + mx-auto so zooming never clips the left edge) */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-auto p-4 bg-slate-200/70 dark:bg-slate-950"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <span className="text-xs font-medium">Rendering PDF question paper...</span>
          </div>
        ) : (
          <div className="space-y-4">
            {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
              <div
                key={pageNum}
                className="w-fit mx-auto bg-white shadow-md rounded border border-slate-300 dark:border-slate-800 overflow-hidden"
              >
                <canvas
                  ref={(el) => {
                    pageRefs.current[pageNum] = el;
                  }}
                  className="block"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
