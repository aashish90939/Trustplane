import type { SVGProps } from 'react';

export type IconName =
  | 'approval'
  | 'docs'
  | 'evidence'
  | 'github'
  | 'governance'
  | 'health'
  | 'home'
  | 'orchestrator'
  | 'policy'
  | 'registry'
  | 'runs'
  | 'rag'
  | 'filesystem'
  | 'search'
  | 'security'
  | 'settings'
  | 'status'
  | 'timeline'
  | 'tool'
  | 'website'
  | 'youtrack';

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName;
};

export function Icon({ name, className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {name === 'home' && (
        <>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5.5 9.5V21h13V9.5" />
          <path d="M10 21v-6h4v6" />
        </>
      )}
      {name === 'runs' && (
        <>
          <rect x="4" y="5" width="16" height="14" rx="3" />
          <path d="M8 10h8" />
          <path d="M8 14h5" />
        </>
      )}
      {name === 'rag' && (
        <>
          <rect x="4" y="5" width="6" height="14" rx="2" />
          <rect x="14" y="5" width="6" height="14" rx="2" />
          <path d="M10 8h4" />
          <path d="M10 12h4" />
          <path d="M10 16h4" />
        </>
      )}
      {name === 'filesystem' && (
        <>
          <path d="M4 7h7l2 2h7v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
          <path d="M4 7V6a2 2 0 0 1 2-2h4l2 2h3" />
          <path d="M8 13h8" />
        </>
      )}
      {name === 'timeline' && (
        <>
          <path d="M6 6v12" />
          <path d="M18 6v12" />
          <path d="M6 12h12" />
          <circle cx="6" cy="6" r="2" />
          <circle cx="18" cy="12" r="2" />
          <circle cx="6" cy="18" r="2" />
        </>
      )}
      {name === 'evidence' && (
        <>
          <path d="M7 4h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
          <path d="M14 4v5h5" />
          <path d="M8 13h8" />
          <path d="M8 17h5" />
        </>
      )}
      {name === 'registry' && (
        <>
          <rect x="4" y="4" width="7" height="7" rx="2" />
          <rect x="13" y="4" width="7" height="7" rx="2" />
          <rect x="4" y="13" width="7" height="7" rx="2" />
          <path d="M16.5 13v7" />
          <path d="M13 16.5h7" />
        </>
      )}
      {name === 'policy' && (
        <>
          <path d="M12 3 5 6v5c0 5 3.5 8.2 7 10 3.5-1.8 7-5 7-10V6l-7-3Z" />
          <path d="m9.5 12 1.8 1.8 3.7-4" />
        </>
      )}
      {name === 'approval' && (
        <>
          <path d="M12 3 5 6v5c0 5 3.5 8.2 7 10 3.5-1.8 7-5 7-10V6l-7-3Z" />
          <path d="M12 8v5" />
          <circle cx="12" cy="16.5" r=".8" fill="currentColor" stroke="none" />
        </>
      )}
      {name === 'settings' && (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.96 19.35a1.7 1.7 0 0 0-1.87.34l-.06.06A2 2 0 1 1 4.2 16.92l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.04H3.95a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 5.6 8.96a1.7 1.7 0 0 0-.34-1.87L5.2 7.03A2 2 0 1 1 8.03 4.2l.06.06a1.7 1.7 0 0 0 1.87.34h.09A1.7 1.7 0 0 0 11.09 3H12a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.04 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06A2 2 0 1 1 21.8 7.03l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09A1.7 1.7 0 0 0 23 10.09V12a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 21.35 17Z" />
        </>
      )}
      {name === 'github' && (
        <>
          <path d="M9 18c-4 1.2-4-2-6-2" />
          <path d="M15 22v-3.1a3.4 3.4 0 0 0-.9-2.5c3 0 6-1.8 6-6.2a4.8 4.8 0 0 0-1.3-3.3 4.5 4.5 0 0 0-.1-3.3s-1.1-.4-3.6 1.3a12.2 12.2 0 0 0-6.4 0C6.2 3.2 5 3.6 5 3.6a4.5 4.5 0 0 0-.1 3.3A4.8 4.8 0 0 0 3.6 10c0 4.4 3 6.2 6 6.2a3.4 3.4 0 0 0-.9 2.5V22" />
        </>
      )}
      {name === 'youtrack' && (
        <>
          <path d="M5 5h8l6 6v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5Z" />
          <path d="M13 5v6h6" />
          <path d="M9 15h6" />
          <path d="M12 12v6" />
        </>
      )}
      {name === 'website' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a15 15 0 0 1 0 18" />
          <path d="M12 3a15 15 0 0 0 0 18" />
        </>
      )}
      {name === 'tool' && (
        <>
          <path d="m14 7 3-3 3 3-3 3" />
          <path d="M17 4v8" />
          <path d="m3 21 6.5-6.5" />
          <path d="m10.5 8.5 5 5" />
          <path d="m8 11 5 5" />
          <path d="m5 14 5 5" />
        </>
      )}
      {name === 'orchestrator' && (
        <>
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="7" r="2.5" />
          <circle cx="18" cy="17" r="2.5" />
          <path d="M8.5 11h4" />
          <path d="M8.2 13.2 15 16" />
          <path d="M8.2 10.8 15 8" />
        </>
      )}
      {name === 'docs' && (
        <>
          <path d="M6 4.5h8a3 3 0 0 1 3 3V20H9a3 3 0 0 0-3 3Z" />
          <path d="M6 4.5v18.5" />
          <path d="M9 8h5" />
          <path d="M9 12h5" />
        </>
      )}
      {name === 'security' && (
        <>
          <path d="M12 3 6 6v5c0 4.2 2.6 7 6 8.8 3.4-1.8 6-4.6 6-8.8V6l-6-3Z" />
          <path d="M9.5 12h5" />
          <path d="M12 9.5v5" />
        </>
      )}
      {name === 'health' && (
        <>
          <path d="M3 12h4l2-5 4 10 2-5h6" />
        </>
      )}
      {name === 'governance' && (
        <>
          <path d="M4 7h16" />
          <path d="M7 7V5h10v2" />
          <path d="M6 7v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7" />
          <path d="M10 11h4" />
          <path d="M10 15h4" />
        </>
      )}
      {name === 'search' && (
        <>
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-3.5-3.5" />
        </>
      )}
      {name === 'status' && (
        <>
          <path d="M5 19V9" />
          <path d="M12 19V5" />
          <path d="M19 19v-7" />
        </>
      )}
    </svg>
  );
}

export function IconBadge({
  name,
  tone = 'neutral',
  className = '',
}: {
  name: IconName;
  tone?: 'neutral' | 'accent' | 'warning' | 'success';
  className?: string;
}) {
  const toneClass =
    tone === 'accent'
      ? 'bg-[color:var(--accent-soft)] text-[color:var(--accent-strong)]'
      : tone === 'warning'
        ? 'bg-[color:var(--warning-soft)] text-[color:var(--warning)]'
        : tone === 'success'
          ? 'bg-[color:var(--success-soft)] text-[color:var(--success)]'
          : 'bg-[color:var(--surface-muted)] text-[color:var(--text-subtle)]';

  return (
    <span className={`inline-flex h-9 w-9 items-center justify-center rounded-2xl ${toneClass} ${className}`}>
      <Icon name={name} className="h-[18px] w-[18px]" />
    </span>
  );
}
