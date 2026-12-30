import { cn } from "@/lib/utils";

const SKIN: Record<string, string> = {
  "ebooks-guides": "bg-night text-night-foreground",
  "prompts-ia": "bg-primary text-primary-foreground",
  templates: "bg-accent text-primary",
  formations: "bg-night text-sky",
  "fichiers-excel": "bg-primary text-night",
  "ressources-marketing": "bg-secondary text-night",
};

/** Motif propre à chaque catégorie, dessiné dans une grille de 100 × 60. */
function Motif({ category }: { category: string }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 0.7 };
  switch (category) {
    case "ebooks-guides":
      return <g {...s}>{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${60 + i * 3} ${6 + i * 2}h26v34h-26z`} />)}</g>;
    case "prompts-ia":
      return <g {...s}>{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${40 + i * 11} 8l8 8-8 8`} />)}</g>;
    case "templates":
      return <g {...s}><path d="M52 7h40v26H52zM52 14h40M64 14v19M68 19h20M68 24h20M68 29h12" /></g>;
    case "formations":
      return <g {...s}>{[6, 11, 16, 21].map((r) => <circle key={r} cx="78" cy="21" r={r} />)}<path d="M76 17.500l6 3.500-6 3.500z" fill="currentColor" /></g>;
    case "fichiers-excel":
      return <g {...s}>{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${50 + i * 9} 6v28M50 ${6 + i * 5.600}h45`} />)}<path d="M68 17.200h9v5.600h-9z" fill="currentColor" /></g>;
    default:
      return <g {...s}>{[12, 20, 15, 27, 23].map((h, i) => <path key={i} d={`M${52 + i * 9} ${36 - h}h6v${h}h-6z`} fill={i === 3 ? "currentColor" : "none"} />)}</g>;
  }
}

export function ProductCover({
  format,
  category,
  isDemo,
  imageUrl,
  alt = "",
  priority = false,
  className,
}: {
  format: string;
  category: string;
  isDemo: boolean;
  imageUrl?: string | null;
  alt?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "@container relative aspect-[5/4] overflow-hidden rounded-lg",
        SKIN[category] ?? "bg-secondary text-night",
        className,
      )}
      {...(alt ? {} : { "aria-hidden": true })}
    >
      {imageUrl ? (
        <img src={imageUrl} alt={alt} loading={priority ? "eager" : "lazy"} {...(priority ? { fetchPriority: "high" as const } : {})} className="absolute inset-0 size-full object-contain p-[5cqw]" />
      ) : (<>
      <svg viewBox="0 0 100 60" className="absolute inset-x-0 top-0 w-full opacity-60">
        <Motif category={category} />
      </svg>
      <span className={cn("type-ext absolute -left-[1cqw] bottom-[6cqw]", format.length > 3 ? "text-[23cqw]" : "text-[27cqw]")}>.{format}</span>
      </>)}
      {isDemo && (
        <span className="absolute left-3 top-3 rounded-sm bg-card px-2 py-1 text-xs font-bold text-card-foreground">
          Démo
        </span>
      )}
    </div>
  );
}
