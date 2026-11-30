// Mneme's own icon set. One 24px grid, 1.7 stroke, rounded joins, and a soft tinted fill
// on the main shape so the set reads as a family (duotone), not a mix of stock icons.
import type { ReactNode, SVGProps } from "react";

type P = { size?: number } & Omit<SVGProps<SVGSVGElement>, "children">;
const T = { fill: "currentColor", fillOpacity: 0.16 } as const;

function Base({ size = 20, children, ...rest }: P & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {children}
    </svg>
  );
}

export const IToday = (p: P) => (
  <Base {...p}>
    <rect x="3.75" y="3.75" width="16.5" height="16.5" rx="5" {...T} />
    <path d="M8.4 12.3l2.4 2.4 4.9-5.1" />
  </Base>
);

export const ICalendar = (p: P) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="4" {...T} />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" strokeWidth={2.4} />
  </Base>
);

export const ITopics = (p: P) => (
  <Base {...p}>
    <path d="M8 3.75h8" opacity={0.55} />
    <path d="M5.75 6.75h12.5" opacity={0.8} />
    <rect x="3.75" y="9.75" width="16.5" height="10.5" rx="3" {...T} />
    <path d="M8.5 15h7" />
  </Base>
);

export const ICards = (p: P) => (
  <Base {...p}>
    <rect x="7.5" y="3.25" width="12.5" height="15.5" rx="3" transform="rotate(9 13.75 11)" opacity={0.5} />
    <rect x="4" y="5.75" width="12.5" height="15.5" rx="3" {...T} />
    <path d="M7.5 11.25h5.5M7.5 14.75h3.5" />
  </Base>
);

export const INotes = (p: P) => (
  <Base {...p}>
    <rect x="5.25" y="3.5" width="14.5" height="17" rx="3" {...T} />
    <path d="M3.5 8h3.5M3.5 12h3.5M3.5 16h3.5" />
    <path d="M10.25 8.5h5.5M10.25 12h5.5M10.25 15.5h3" />
  </Base>
);

export const IProgress = (p: P) => (
  <Base {...p}>
    <rect x="3.75" y="12.75" width="4.25" height="7.5" rx="1.6" />
    <rect x="9.9" y="8.75" width="4.25" height="11.5" rx="1.6" />
    <rect x="16" y="4" width="4.25" height="16.25" rx="1.6" {...T} />
  </Base>
);

export const ISettings = (p: P) => (
  <Base {...p}>
    <path d="M4 8h8.6M17.4 8H20M4 16h2.6M11.4 16H20" />
    <circle cx="15" cy="8" r="2.4" {...T} />
    <circle cx="9" cy="16" r="2.4" {...T} />
  </Base>
);

export const ISearch = (p: P) => (
  <Base {...p}>
    <circle cx="10.75" cy="10.75" r="6.75" {...T} />
    <path d="M15.75 15.75L20.25 20.25" />
  </Base>
);

export const IAdd = (p: P) => (
  <Base {...p}>
    <rect x="3.75" y="3.75" width="16.5" height="16.5" rx="5" {...T} />
    <path d="M12 8.25v7.5M8.25 12h7.5" />
  </Base>
);

export const IKeys = (p: P) => (
  <Base {...p}>
    <rect x="3" y="6" width="18" height="12.5" rx="3.25" {...T} />
    <path d="M7 10.25h.01M10.33 10.25h.01M13.67 10.25h.01M17 10.25h.01" strokeWidth={2.3} />
    <path d="M8 14.5h8" />
  </Base>
);

export const IMore = (p: P) => (
  <Base {...p}>
    <rect x="3.75" y="3.75" width="7" height="7" rx="2.25" {...T} />
    <rect x="13.25" y="3.75" width="7" height="7" rx="2.25" />
    <rect x="3.75" y="13.25" width="7" height="7" rx="2.25" />
    <rect x="13.25" y="13.25" width="7" height="7" rx="2.25" {...T} />
  </Base>
);

/** Sidebar toggle: a panel with its rail; the rail fills when the sidebar is open. */
export const ISidebar = ({ open, ...p }: P & { open?: boolean }) => (
  <Base {...p}>
    <rect x="3.25" y="4.5" width="17.5" height="15" rx="3.5" />
    <path d="M9.25 4.5v15" />
    {open && <path d="M6.5 4.5h2.75v15H6.5a3.25 3.25 0 01-3.25-3.25V7.75A3.25 3.25 0 016.5 4.5z" fill="currentColor" fillOpacity={0.22} stroke="none" />}
  </Base>
);

export const IClockAlert = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="13" r="7.75" {...T} />
    <path d="M12 9v4.25l2.75 1.75" />
    <path d="M4.5 4.75L7 2.75M19.5 4.75L17 2.75" />
  </Base>
);

export const ICheckCircle = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.75" {...T} />
    <path d="M8.25 12.25l2.5 2.5 5-5.25" />
  </Base>
);

export const IFlame = (p: P) => (
  <Base {...p}>
    <path d="M12 21c-3.9 0-6.75-2.7-6.75-6.3 0-2.6 1.5-4.5 3-6 .3 1.6 1.1 2.7 2.2 3.2-.4-3.4 1.1-6.6 3.8-8.9.2 2.6 1.3 4.4 2.9 5.9 1.4 1.3 2.6 3.1 2.6 5.8C18.75 18.3 15.9 21 12 21z" {...T} />
    <path d="M12 21c-1.6 0-2.75-1.15-2.75-2.7 0-1.5 1.05-2.45 2.75-4.05 1.7 1.6 2.75 2.55 2.75 4.05 0 1.55-1.15 2.7-2.75 2.7z" />
  </Base>
);
