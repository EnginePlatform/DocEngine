import { resolveTableBorders, type TableBordersMode } from '@docengine/engine';

export function applyTableBorderClasses(
  table: { classList: DOMTokenList },
  schema: { borders?: unknown; hideBorders?: unknown } | null | undefined,
) {
  const mode = resolveTableBorders(schema);
  if (mode === 'none') table.classList.add('vision-table--borderless');
  else if (mode === 'horizontal') table.classList.add('vision-table--borders-horizontal');
  else if (mode === 'outline') table.classList.add('vision-table--borders-outline');
}

export function resolveTableBordersFromClassList(classList: DOMTokenList): TableBordersMode {
  if (classList.contains('vision-table--borderless')) return 'none';
  if (classList.contains('vision-table--borders-horizontal')) return 'horizontal';
  if (classList.contains('vision-table--borders-outline')) return 'outline';
  return 'grid';
}
