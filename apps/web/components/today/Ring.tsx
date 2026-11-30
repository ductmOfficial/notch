import type { ReactNode } from "react";

/**
 * A progress ring in the current text color, with a faint track and its content in the middle.
 * `label` names it for screen readers; the drawing itself is decoration.
 */
export function Ring({
  fraction,
  size,
  stroke,
  label,
  children,
  className = "",
}: {
  fraction: number;
  size: number;
  stroke: number;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const shown = Math.max(0, Math.min(1, fraction));
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${String(size)} ${String(size)}`}
        aria-hidden="true"
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-current opacity-20"
        />
        {shown > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={length}
            strokeDashoffset={length * (1 - shown)}
            className="stroke-current"
          />
        )}
      </svg>
      <div aria-hidden="true" className="relative flex flex-col items-center leading-none">
        {children}
      </div>
    </div>
  );
}
