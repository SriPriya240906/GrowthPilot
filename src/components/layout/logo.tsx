export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-sidebar-primary" />
      <path d="M9 21.5 15 15l3.5 3.5L24 12" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="stroke-sidebar-primary-foreground" />
      <circle cx="24" cy="12" r="2.4" className="fill-sidebar-primary-foreground" />
      <circle cx="9" cy="21.5" r="1.8" className="fill-sidebar-primary-foreground" opacity="0.6" />
    </svg>
  );
}
