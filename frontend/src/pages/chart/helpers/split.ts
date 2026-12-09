// Widths of side-by-side charts as shares of the row (they add up to 1).

export const SPLIT_MIN = 0.12;          // no chart gets narrower than this share
export const SPLITTER_PX = 2;           // the gap between two charts, as on TradingView (the grab area is wider, see the style)

export const equalSizes = (count: number): number[] => Array.from({length: count}, () => 1 / count);

// The stored sizes when they fit this many charts, otherwise equal shares.
export const sizesFor = (stored: number[], count: number): number[] => (
    stored.length === count && stored.every((v) => Number.isFinite(v) && v > 0) ? stored : equalSizes(count)
);

export const normalizeSizes = (sizes: number[]): number[] => {
    const clean = sizes.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
    const sum = clean.reduce((a, b) => a + b, 0);
    return sum > 0 ? clean.map((v) => v / sum) : [];
};

/**
 * Divider `index` (between chart index and index + 1) moved so that its left side sits at `share`
 * of the charts' total width. Only those two charts change; the others keep their width.
 */
export const moveDivider = (sizes: number[], index: number, share: number): number[] => {
    const before = sizes.slice(0, index).reduce((a, b) => a + b, 0);
    const pair = sizes[index] + sizes[index + 1];
    const left = Math.min(pair - SPLIT_MIN, Math.max(SPLIT_MIN, share - before));
    const next = sizes.slice();
    next[index] = left;
    next[index + 1] = pair - left;
    return next;
};

// grid-template-columns: charts with a divider column between each two.
export const gridColumns = (sizes: number[]): string => (
    sizes.map((s) => `minmax(0, ${s}fr)`).join(` ${SPLITTER_PX}px `)
);
