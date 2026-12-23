"use client";

import { cn } from "@/lib/format";

interface TerminalToolsLeftRailProps {
  activeTool: string;
  onToolChange: (tool: string) => void;
}

const TOOLS = [
  { id: "cursor", label: "Cursor / Crosshair", icon: CursorIcon },
  { id: "crosshair", label: "Crosshair", icon: CrosshairIcon },
  { id: "trend", label: "Trend Line", icon: TrendLineIcon },
  { id: "horizontal", label: "Horizontal Line", icon: HorizontalLineIcon },
  { id: "vertical", label: "Vertical Line", icon: VerticalLineIcon },
  { id: "rectangle", label: "Rectangle", icon: RectangleIcon },
  { id: "measure", label: "Measure", icon: MeasureIcon },
  { id: "lock", label: "Lock / Delete Drawings", icon: LockIcon },
] as const;

function CursorIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M13 2l6 6M13 2H5a2 2 0 0 0-2 2v8" />
      <path d="M4 22v-4a2 2 0 0 1 2-2h14" />
    </svg>
  );
}

function CrosshairIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="4" y2="8" />
      <line x1="12" x2="12" y1="16" y2="20" />
      <line x1="4" x2="8" y1="12" y2="12" />
      <line x1="16" x2="20" y1="12" y2="12" />
    </svg>
  );
}

function TrendLineIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 18l9-12 9 12" />
      <line x1="12" x2="12" y1="6" y2="18" strokeWidth={1} strokeDasharray="3 3" opacity="0.5" />
    </svg>
  );
}

function HorizontalLineIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="8" y1="8" y2="8" strokeWidth={1} strokeDasharray="3 3" opacity="0.5" />
      <line x1="4" x2="8" y1="16" y2="16" strokeWidth={1} strokeDasharray="3 3" opacity="0.5" />
    </svg>
  );
}

function VerticalLineIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <line x1="12" x2="12" y1="4" y2="20" />
      <line x1="8" x2="8" y1="4" y2="8" strokeWidth={1} strokeDasharray="3 3" opacity="0.5" />
      <line x1="16" x2="16" y1="4" y2="8" strokeWidth={1} strokeDasharray="3 3" opacity="0.5" />
    </svg>
  );
}

function RectangleIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="5" y="6" width="14" height="12" rx="2" />
    </svg>
  );
}

function MeasureIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 11h18M5 3v18M19 3v18" />
      <path d="M5 11V6M19 11V6" strokeWidth={1} strokeDasharray="3 3" opacity="0.5" />
    </svg>
  );
}

function LockIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function TerminalToolsLeftRail({ activeTool, onToolChange }: TerminalToolsLeftRailProps) {
  return (
    <aside
      className="fixed left-0 top-0 z-40 h-[calc(100dvh-56px)] w-12 min-h-0 border-r border-white/10 bg-[#050807] flex flex-col"
      style={{ top: "56px" }}
      aria-label="Chart drawing tools"
    >
      <nav className="flex-1 flex flex-col items-center gap-1 p-2 overflow-y-auto" role="toolbar">
        {TOOLS.map((tool) => {
          const isActive = activeTool === tool.id;
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              role="button"
              aria-pressed={isActive}
              aria-label={tool.label}
              onClick={() => onToolChange(tool.id)}
              className={cn(
                "relative grid h-10 w-10 place-items-center rounded-xl transition-colors",
                isActive
                  ? "bg-mint/15 text-mint ring-1 ring-mint/30"
                  : "text-muted hover:text-fg hover:bg-white/[0.04]",
              )}
            >
              <Icon className="h-5 w-5" />
              {isActive && (
                <span className="absolute -right-2 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-mint" />
              )}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-2">
        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded-xl px-2 py-1.5 text-[10px] font-medium text-muted transition hover:text-fg hover:bg-white/[0.04]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
            <path d="M17 3a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5z" />
            <path d="M12 18v-6M9 15h6" />
          </svg>
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
    </aside>
  );
}