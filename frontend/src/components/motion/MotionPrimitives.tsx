import { useRef, type PointerEvent, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Thin top scroll progress indicator powered by GPU transform: scaleX.
 * Automatically hidden when prefers-reduced-motion is enabled.
 */
export function ScrollProgressRule() {
  const barRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      if (!barRef.current) return;
      gsap.fromTo(
        barRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.15,
          },
        }
      );
    });
    return () => mm.revert();
  });

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-50 h-[2px] pointer-events-none"
      style={{ backgroundColor: "transparent" }}
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left"
        style={{
          backgroundColor: "var(--accent-lime)",
          transform: "scaleX(0)",
          willChange: "transform",
        }}
      />
    </div>
  );
}

/**
 * React Bits–inspired subtle spotlight surface.
 * Uses CSS custom properties only — zero extra DOM nodes or heavy blur.
 */
export function SpotlightSurface({
  children,
  className = "",
  variant = "ivory",
}: {
  children: ReactNode;
  className?: string;
  variant?: "ivory" | "forest";
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const el = surfaceRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  return (
    <div
      ref={surfaceRef}
      onPointerMove={handlePointerMove}
      className={`er-spotlight ${
        variant === "forest" ? "er-spotlight-forest" : "er-spotlight-ivory"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * React Bits–inspired magnetic wrapper with gentle spring damping.
 * Automatically disabled on touch devices and prefers-reduced-motion.
 */
export function MagneticWrap({
  children,
  strength = 0.22,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = wrapRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(
        "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
        () => {
          const xTo = gsap.quickTo(el, "x", { duration: 0.45, ease: "power3.out" });
          const yTo = gsap.quickTo(el, "y", { duration: 0.45, ease: "power3.out" });

          const onMove = (e: MouseEvent) => {
            const rect = el.getBoundingClientRect();
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            xTo(dx * strength);
            yTo(dy * strength);
          };

          const onLeave = () => {
            xTo(0);
            yTo(0);
          };

          el.addEventListener("mousemove", onMove);
          el.addEventListener("mouseleave", onLeave);

          return () => {
            el.removeEventListener("mousemove", onMove);
            el.removeEventListener("mouseleave", onLeave);
          };
        }
      );

      return () => mm.revert();
    },
    { scope: wrapRef }
  );

  return (
    <div ref={wrapRef} className={`inline-block ${className}`} style={{ willChange: "transform" }}>
      {children}
    </div>
  );
}
