import { resolveTableBorders, type TableBordersMode } from '@docengine/engine';

/**
 * pdfmake table layout matching `.vision-table` in editor.css:
 * border: 1px solid #999; padding: 4px 8px.
 *
 * Table cells use lineHeight 1 (see TABLE_PDF_LINE_HEIGHT) so equal top/bottom
 * padding renders evenly; body prose keeps the document default line height.
 */
export const TABLE_PDF_LINE_HEIGHT = 1;

/** 4px and 8px at 96dpi → pt (×0.75). Symmetric vertical padding matches editor.css. */
export const TABLE_CELL_PAD_V = 3;
const PAD_H = 6;
const LINE_WIDTH = 0.75;

type PdfTableNode = {
  table?: {
    body?: unknown[];
    widths?: unknown[];
  };
};

const SHARED_TABLE_PADDING = {
  hLineColor() {
    return '#999999';
  },
  vLineColor() {
    return '#999999';
  },
  paddingLeft() {
    return PAD_H;
  },
  paddingRight() {
    return PAD_H;
  },
  paddingTop() {
    return TABLE_CELL_PAD_V;
  },
  paddingBottom() {
    return TABLE_CELL_PAD_V;
  },
};

export const VISION_TABLE_PDF_LAYOUT = {
  hLineWidth() {
    return LINE_WIDTH;
  },
  vLineWidth() {
    return LINE_WIDTH;
  },
  ...SHARED_TABLE_PADDING,
};

/** Matches `.vision-table--borderless` — keep padding, drop grid lines. */
export const VISION_TABLE_BORDERLESS_PDF_LAYOUT = {
  hLineWidth() {
    return 0;
  },
  vLineWidth() {
    return 0;
  },
  ...SHARED_TABLE_PADDING,
};

/** Matches `.vision-table--borders-horizontal` — row lines only. */
export const VISION_TABLE_HORIZONTAL_PDF_LAYOUT = {
  hLineWidth() {
    return LINE_WIDTH;
  },
  vLineWidth() {
    return 0;
  },
  ...SHARED_TABLE_PADDING,
};

function outlineLineWidth(index: number | undefined, count: number | undefined): number {
  if (index == null) return LINE_WIDTH;
  if (count == null) return index === 0 ? LINE_WIDTH : 0;
  return index === 0 || index === count ? LINE_WIDTH : 0;
}

/** Matches `.vision-table--borders-outline` — outer box only. */
export const VISION_TABLE_OUTLINE_PDF_LAYOUT = {
  hLineWidth(i?: number, node?: PdfTableNode) {
    return outlineLineWidth(i, node?.table?.body?.length);
  },
  vLineWidth(i?: number, node?: PdfTableNode) {
    return outlineLineWidth(i, node?.table?.widths?.length);
  },
  ...SHARED_TABLE_PADDING,
};

export function resolveVisionTablePdfLayout(
  presentation: { hideBorders?: boolean; borders?: TableBordersMode | string } = {},
) {
  const mode = resolveTableBorders(presentation);
  if (mode === 'none') return VISION_TABLE_BORDERLESS_PDF_LAYOUT;
  if (mode === 'horizontal') return VISION_TABLE_HORIZONTAL_PDF_LAYOUT;
  if (mode === 'outline') return VISION_TABLE_OUTLINE_PDF_LAYOUT;
  return VISION_TABLE_PDF_LAYOUT;
}
