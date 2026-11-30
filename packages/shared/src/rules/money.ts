/** Valores monetários trafegam em centavos (inteiros), nunca em float. */
export function formatPriceCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || cents === 0) return 'Gratuita';
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Converte "15", "15,50" ou "15.5" em centavos. Retorna null se vazio e NaN se inválido. */
export function parsePriceToCents(value: string): number | null {
  const normalized = value.trim().replace(/\s/g, '').replace(/^R\$/i, '').replace(',', '.');
  if (normalized === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return Number.NaN;
  return Math.round(Number(normalized) * 100);
}
