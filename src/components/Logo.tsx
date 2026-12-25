interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <div className="flex items-center gap-2 select-none">
      {/* Original Collapse Chess emblem: inner 2x2 safe core with outer tiles slipping away */}
      <svg
        width={compact ? 28 : 30}
        height={compact ? 28 : 30}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Inner safe 2x2 board */}
        <rect x="6" y="4" width="11" height="11" rx="2" fill="var(--theme-board-light, #EBECD0)" />
        <rect x="17" y="4" width="11" height="11" rx="2" fill="var(--theme-accent, #81B64C)" />
        <rect x="6" y="15" width="11" height="11" rx="2" fill="var(--theme-accent, #81B64C)" />
        <rect x="17" y="15" width="11" height="11" rx="2" fill="var(--theme-board-light, #EBECD0)" />
        {/* Outer rim breaking & drifting away like chalk */}
        <rect
          x="1"
          y="27"
          width="8"
          height="6"
          rx="1.5"
          fill="var(--theme-board-dark, #769656)"
          opacity="0.72"
          transform="rotate(-14 5 30)"
        />
        <rect
          x="12"
          y="29"
          width="8"
          height="5.5"
          rx="1.5"
          fill="var(--theme-board-light, #EBECD0)"
          opacity="0.52"
          transform="rotate(9 16 32)"
        />
        <rect
          x="26"
          y="24"
          width="7.5"
          height="6.5"
          rx="1.5"
          fill="var(--theme-board-dark, #769656)"
          opacity="0.65"
          transform="rotate(24 30 27)"
        />
      </svg>
      {!compact && (
        <span className="text-[17px] font-extrabold tracking-tight text-white whitespace-nowrap">
          Collapse <span className="text-[var(--theme-accent,#81B64C)]">Chess</span>
        </span>
      )}
    </div>
  );
}
