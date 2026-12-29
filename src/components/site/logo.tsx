export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="7" className="fill-night-raised" />
        <circle cx="8.5" cy="22" r="3" className="fill-primary" />
        <path d="M14 8h4.5a8 8 0 0 1 0 17H14z" className="fill-night-foreground" />
      </svg>
      DigitalMarket
    </span>
  );
}
