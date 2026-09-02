"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

type CursorMode = "default" | "nav" | "button" | "project" | "text";

function cursorModeFor(target: Element | null): CursorMode {
  if (!target) return "default";
  if (target.closest("input, textarea, select, [contenteditable='true']")) return "text";
  if (target.closest(".project")) return "project";
  if (target.closest(".primary-button, .menu-toggle")) return "button";
  if (target.closest(".desktop-nav .nav-link, .mobile-menu .nav-link")) return "nav";
  return "default";
}

export function CustomCursor() {
  const cursorX = useMotionValue(-24);
  const cursorY = useMotionValue(-24);
  const x = useSpring(cursorX, { damping: 30, stiffness: 680, mass: 0.16 });
  const y = useSpring(cursorY, { damping: 30, stiffness: 680, mass: 0.16 });
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<CursorMode>("default");

  useEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateAvailability = () => setEnabled(finePointer.matches && !reducedMotion.matches);

    updateAvailability();
    finePointer.addEventListener("change", updateAvailability);
    reducedMotion.addEventListener("change", updateAvailability);

    return () => {
      finePointer.removeEventListener("change", updateAvailability);
      reducedMotion.removeEventListener("change", updateAvailability);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("custom-cursor-active", enabled);
    if (!enabled) {
      setVisible(false);
      setMode("default");
      return () => document.body.classList.remove("custom-cursor-active");
    }

    const move = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      cursorX.set(event.clientX);
      cursorY.set(event.clientY);
      const nextMode = cursorModeFor(event.target instanceof Element ? event.target : null);
      setMode(nextMode);
      setVisible(nextMode !== "text");
    };
    const hide = () => setVisible(false);
    const show = () => setVisible(true);

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", hide);
    window.addEventListener("focus", show);
    document.addEventListener("visibilitychange", hide);

    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", hide);
      window.removeEventListener("focus", show);
      document.removeEventListener("visibilitychange", hide);
      document.body.classList.remove("custom-cursor-active");
    };
  }, [cursorX, cursorY, enabled]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden="true"
      className={`custom-cursor custom-cursor--${mode} ${visible ? "is-visible" : ""}`}
      style={{ x, y }}
    >
      <span className="custom-cursor-core" />
      <span className="custom-cursor-ring" />
      <span className="custom-cursor-label">VIEW</span>
    </motion.div>
  );
}
