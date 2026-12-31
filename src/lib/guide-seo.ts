export function guideSeoIssues(title: string, excerpt: string): string[] {
  const issues: string[] = [];
  const fullTitle = title.includes("DigitalMarket") ? title : `${title} | DigitalMarket`;
  if (Array.from(fullTitle).length > 60) issues.push("Titre supérieur à 60 caractères");
  if (!excerpt) issues.push("Résumé absent : le titre sert de description");
  else if (!excerpt.trim()) issues.push("Résumé composé uniquement d'espaces");
  else if (Array.from(excerpt).length > 160) issues.push("Résumé supérieur à 160 caractères");
  return issues;
}
