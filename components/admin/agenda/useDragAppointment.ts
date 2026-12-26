"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Drop } from "@/lib/agenda/drag";

const MOUSE_SLACK = 6;
const TOUCH_SLACK = 10;
const LONG_PRESS = 350;
const EDGE = 48;
const SCROLL_STEP = 10;

export type Dragging = Drop & { id: string };
type Session = { active: boolean; stop: () => void };
type Options = { toStart: (offset: number) => number; plan: (id: string, workerId: string, wanted: number) => Drop | null; onDrop: (drop: Dragging) => void };

const pull = (at: number, low: number, high: number) => (at < low + EDGE ? -SCROLL_STEP : at > high - EDGE ? SCROLL_STEP : 0);

export function useDragAppointment({ toStart, plan, onDrop }: Options) {
  const board = useRef<HTMLDivElement>(null);
  const session = useRef<Session | null>(null);
  const justDragged = useRef(false);
  const [dragging, setDragging] = useState<Dragging | null>(null);

  useEffect(() => {
    const element = board.current;
    // Safari only lets a page stop a scroll from a listener registered before the finger goes down.
    const hold = (e: TouchEvent) => { if (session.current?.active) e.preventDefault(); };
    element?.addEventListener("touchmove", hold, { passive: false });
    return () => { element?.removeEventListener("touchmove", hold); session.current?.stop(); };
  }, []);

  const begin = (id: string) => (event: ReactPointerEvent<HTMLElement>) => {
    justDragged.current = false;
    if (event.button !== 0 || !event.isPrimary || session.current) return;
    const touch = event.pointerType !== "mouse";
    const origin = { x: event.clientX, y: event.clientY };
    const grabbedAt = event.clientY - event.currentTarget.getBoundingClientRect().top;
    let point = origin;
    let current: Dragging | null = null;
    let frame = 0;

    let travelled = false;

    const locate = () => {
      const columns = [...(board.current?.querySelectorAll<HTMLElement>("[data-worker]") ?? [])];
      const distance = (c: HTMLElement) => { const { left, right } = c.getBoundingClientRect(); return Math.max(left - point.x, point.x - right, 0); };
      const column = columns.sort((a, b) => distance(a) - distance(b))[0];
      const drop = column && plan(id, column.dataset.worker!, toStart(point.y - grabbedAt - column.getBoundingClientRect().top));
      if (drop && (drop.workerId !== current?.workerId || drop.starts !== current.starts)) { current = { ...drop, id }; setDragging(current); }
    };
    const scrollAtEdges = () => {
      const scroller = board.current?.parentElement;
      if (scroller) {
        const box = scroller.getBoundingClientRect();
        scroller.scrollLeft += pull(point.x, box.left, box.right);
      }
      window.scrollBy(0, pull(point.y, 0, window.innerHeight));
    };
    const follow = () => {
      if (travelled) scrollAtEdges();
      locate();
      frame = requestAnimationFrame(follow);
    };
    const activate = () => { if (session.current) { session.current.active = true; justDragged.current = true; if (touch) navigator.vibrate?.(15); follow(); } };
    const timer = touch ? window.setTimeout(activate, LONG_PRESS) : 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      point = { x: e.clientX, y: e.clientY };
      const distance = Math.hypot(point.x - origin.x, point.y - origin.y);
      travelled ||= distance > TOUCH_SLACK;
      if (session.current?.active) return;
      if (touch ? distance > TOUCH_SLACK : distance > MOUSE_SLACK) (touch ? stop : activate)();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      if (session.current?.active) { point = { x: e.clientX, y: e.clientY }; locate(); }
      const dropped = session.current?.active ? current : null;
      stop();
      if (dropped) onDrop(dropped);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") stop(); };
    const onMenu = (e: Event) => { if (touch) e.preventDefault(); };
    function stop() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("contextmenu", onMenu);
      session.current = null;
      setDragging(null);
    }
    session.current = { active: false, stop };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("keydown", onKey);
    window.addEventListener("contextmenu", onMenu);
  };

  return { board, dragging, begin, wasDragged: () => justDragged.current };
}
