/**
 * Lightweight static SVG Opportunity Compass fallback.
 * Used when WebGL is unavailable, prefers-reduced-motion is enabled,
 * or the user clicks "Static view".
 */
export function StaticCompassFallback({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex items-center justify-center pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 360 360"
        className="w-full max-w-[340px] h-auto"
        fill="none"
      >
        {/* Outer gimbal rings */}
        <circle cx="180" cy="180" r="144" stroke="#102820" strokeOpacity="0.16" strokeWidth="1" />
        <ellipse
          cx="180"
          cy="180"
          rx="126"
          ry="118"
          transform="rotate(-18 180 180)"
          stroke="#0e7a52"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <ellipse
          cx="180"
          cy="180"
          rx="102"
          ry="92"
          transform="rotate(24 180 180)"
          stroke="#102820"
          strokeOpacity="0.32"
          strokeWidth="1.2"
          strokeDasharray="4 5"
        />

        {/* Cardinal ticks */}
        <line x1="180" y1="22" x2="180" y2="42" stroke="#102820" strokeOpacity="0.45" strokeWidth="1.5" />
        <line x1="180" y1="318" x2="180" y2="338" stroke="#102820" strokeOpacity="0.45" strokeWidth="1.5" />
        <line x1="22" y1="180" x2="42" y2="180" stroke="#102820" strokeOpacity="0.45" strokeWidth="1.5" />
        <line x1="318" y1="180" x2="338" y2="180" stroke="#102820" strokeOpacity="0.45" strokeWidth="1.5" />

        {/* Soft studio reflection ellipse */}
        <ellipse cx="180" cy="296" rx="68" ry="12" fill="#0e7a52" fillOpacity="0.12" />

        {/* Faceted emerald crystal core */}
        <polygon points="180,82 246,180 180,180" fill="#17a06e" />
        <polygon points="180,82 114,180 180,180" fill="#0d6b48" />
        <polygon points="180,278 246,180 180,180" fill="#0b4f36" />
        <polygon points="180,278 114,180 180,180" fill="#117a53" />
        <polygon points="180,114 222,180 180,246 138,180" fill="#21b880" fillOpacity="0.32" />

        {/* Highlight facets */}
        <polygon points="180,82 206,180 180,152" fill="#c3dd4b" fillOpacity="0.55" />
        <line x1="180" y1="82" x2="180" y2="278" stroke="#f5f1e8" strokeOpacity="0.5" strokeWidth="1" />
        <line x1="114" y1="180" x2="246" y2="180" stroke="#f5f1e8" strokeOpacity="0.35" strokeWidth="1" />

        {/* North lime indicator diamond */}
        <polygon points="180,62 186,74 180,86 174,74" fill="#c3dd4b" />
      </svg>
    </div>
  );
}
