import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GripHorizontal, X } from 'lucide-react';
import ArtAssistant from './ArtAssistant';

type Position = { x: number; y: number };

const AssistantDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ pointerId: number; dx: number; dy: number } | null>(null);
  const [position, setPosition] = useState<Position | null>(null);

  const clamp = (x: number, y: number): Position => {
    const rect = dialogRef.current?.getBoundingClientRect();
    const width = rect?.width ?? 0;
    const height = rect?.height ?? 0;
    return {
      x: Math.max(0, Math.min(x, Math.max(0, window.innerWidth - width))),
      y: Math.max(0, Math.min(y, Math.max(0, window.innerHeight - height))),
    };
  };

  useLayoutEffect(() => {
    const rect = dialogRef.current?.getBoundingClientRect();
    if (rect) setPosition(clamp((window.innerWidth - rect.width) / 2, (window.innerHeight - rect.height) / 2));
  }, []);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const resize = () => setPosition(current => current ? clamp(current.x, current.y) : current);
    document.addEventListener('keydown', keydown);
    window.addEventListener('resize', resize);
    return () => { document.removeEventListener('keydown', keydown); window.removeEventListener('resize', resize); previousFocus?.focus(); };
  }, [onClose]);

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !dialogRef.current) return;
    const rect = dialogRef.current.getBoundingClientRect();
    drag.current = { pointerId: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    setPosition(clamp(event.clientX - drag.current.dx, event.clientY - drag.current.dy));
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/50" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} id="footer-art-assistant" role="dialog" aria-modal="true" aria-labelledby="assistant-dialog-title"
        className="fixed w-[min(calc(100vw-24px),560px)] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl bg-white text-gray-900 shadow-2xl"
        style={{ left: position?.x ?? 0, top: position?.y ?? 0, visibility: position ? 'visible' : 'hidden' }}>
        <div onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
          className="flex touch-none cursor-move select-none items-center gap-2 border-b bg-gray-50 px-4 py-3" title="Перетащите окно за заголовок">
          <GripHorizontal className="h-5 w-5 text-gray-500" aria-hidden="true" />
          <h2 id="assistant-dialog-title" className="flex-1 text-sm font-semibold">Art Assistant</h2>
          <button ref={closeRef} type="button" aria-label="Закрыть помощника" onPointerDown={e => e.stopPropagation()} onClick={onClose} className="rounded-md p-1 text-gray-700 hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"><X className="h-5 w-5" /></button>
        </div>
        <ArtAssistant />
      </div>
    </div>, document.body
  );
};

export default AssistantDialog;
