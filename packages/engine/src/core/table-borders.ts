export type TableBordersMode = 'grid' | 'horizontal' | 'outline' | 'none';

const TABLE_BORDERS_MODES = new Set<TableBordersMode>([
  'grid',
  'horizontal',
  'outline',
  'none',
]);

export function isTableBordersMode(value: unknown): value is TableBordersMode {
  return typeof value === 'string' && TABLE_BORDERS_MODES.has(value as TableBordersMode);
}

/**
 * Resolve table border presentation.
 * `borders` wins when set; legacy `hideBorders: true` maps to `none`.
 */
export function resolveTableBorders(schema: {
  borders?: unknown;
  hideBorders?: unknown;
} | null | undefined): TableBordersMode {
  if (isTableBordersMode(schema?.borders)) return schema.borders;
  if (schema?.hideBorders === true) return 'none';
  return 'grid';
}
