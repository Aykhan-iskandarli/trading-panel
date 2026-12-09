import {
    IChartApi,
    IPrimitivePaneRenderer,
    IPrimitivePaneView,
    ISeriesApi,
    ISeriesPrimitive,
    PrimitivePaneViewZOrder,
    SeriesAttachedParameter,
    SeriesType,
    Time,
} from 'lightweight-charts';
import {IBar} from '../../chart';

export interface IProfileOptions {
    rows: number;            // price rows
    valueArea: number;       // % of the volume around the POC
    widthPct: number;        // of the pane width
    left: boolean;           // drawn from the left edge instead of the right
    up: string;
    down: string;
    vaUp: string;
    vaDown: string;
    poc: string | null;      // null: no POC line
}

interface IRow {
    up: number;
    down: number;
}

type IDrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

// Volume of the bars on screen per price row: each bar's volume spread evenly over its high-low range,
// split into up (close >= open) and down volume, as TradingView's Visible Range Volume Profile.
export const buildProfile = (bars: IBar[], rows: number) => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const b of bars) {
        lo = Math.min(lo, b.low);
        hi = Math.max(hi, b.high);
    }
    if (!bars.length || !(hi > lo)) {
        return null;
    }
    const step = (hi - lo) / rows;
    const list: IRow[] = Array.from({length: rows}, () => ({up: 0, down: 0}));
    for (const b of bars) {
        const from = Math.max(0, Math.floor((b.low - lo) / step));
        const to = Math.min(rows - 1, Math.floor((b.high - lo) / step));
        const share = b.volume / (to - from + 1);
        for (let r = from; r <= to; r += 1) {
            if (b.close >= b.open) {
                list[r].up += share;
            } else {
                list[r].down += share;
            }
        }
    }
    return {lo, step, rows: list};
};

// Rows of the value area: grown from the POC towards the bigger neighbour until it holds `pct` of the volume.
export const valueArea = (rows: IRow[], pct: number): {poc: number; from: number; to: number} => {
    const total = rows.reduce((a, r) => a + r.up + r.down, 0);
    let poc = 0;
    rows.forEach((r, i) => {
        if (r.up + r.down > rows[poc].up + rows[poc].down) {
            poc = i;
        }
    });
    let from = poc;
    let to = poc;
    let inside = rows[poc].up + rows[poc].down;
    while (inside < (total * pct) / 100 && (from > 0 || to < rows.length - 1)) {
        const below = from > 0 ? rows[from - 1].up + rows[from - 1].down : -1;
        const above = to < rows.length - 1 ? rows[to + 1].up + rows[to + 1].down : -1;
        if (above >= below) {
            to += 1;
            inside += above;
        } else {
            from -= 1;
            inside += below;
        }
    }
    return {poc, from, to};
};

class ProfileRenderer implements IPrimitivePaneRenderer {
    constructor(private readonly source: VolumeProfilePrimitive) {
    }

    draw(target: IDrawTarget): void {
        const {chart, series, bars, options: o} = this.source;
        if (!chart || !series || !o || !bars.length) {
            return;
        }
        const range = chart.timeScale().getVisibleLogicalRange();
        const from = Math.max(0, Math.floor(range?.from ?? 0));
        const to = Math.min(bars.length - 1, Math.ceil(range?.to ?? bars.length - 1));
        const profile = buildProfile(bars.slice(from, to + 1), Math.max(2, o.rows));
        if (!profile) {
            return;
        }
        const area = valueArea(profile.rows, o.valueArea);
        const max = Math.max(...profile.rows.map((r) => r.up + r.down)) || 1;
        target.useMediaCoordinateSpace(({context: ctx, mediaSize}) => {
            const full = (mediaSize.width * o.widthPct) / 100;
            profile.rows.forEach((r, i) => {
                const yTop = series.priceToCoordinate(profile.lo + (i + 1) * profile.step);
                const yBottom = series.priceToCoordinate(profile.lo + i * profile.step);
                if (yTop === null || yBottom === null) {
                    return;
                }
                const h = Math.max(1, Math.abs(yBottom - yTop) - 1);
                const y = Math.min(yTop, yBottom);
                const inVa = i >= area.from && i <= area.to;
                const wUp = (full * r.up) / max;
                const wDown = (full * r.down) / max;
                const x0 = o.left ? 0 : mediaSize.width;
                ctx.fillStyle = inVa ? o.vaUp : o.up;
                ctx.fillRect(o.left ? x0 : x0 - wUp, y, wUp, h);
                ctx.fillStyle = inVa ? o.vaDown : o.down;
                ctx.fillRect(o.left ? x0 + wUp : x0 - wUp - wDown, y, wDown, h);
                if (i === area.poc && o.poc) {
                    const yMid = y + h / 2;
                    ctx.strokeStyle = o.poc;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(0, yMid);
                    ctx.lineTo(mediaSize.width, yMid);
                    ctx.stroke();
                }
            });
        });
    }
}

class ProfileView implements IPrimitivePaneView {
    constructor(private readonly source: VolumeProfilePrimitive) {
    }

    zOrder(): PrimitivePaneViewZOrder {
        return 'bottom';
    }

    renderer(): IPrimitivePaneRenderer {
        return new ProfileRenderer(this.source);
    }
}

// Recomputed on every paint from what is on screen, so scrolling and zooming move it as on TradingView.
export class VolumeProfilePrimitive implements ISeriesPrimitive<Time> {
    chart: IChartApi | null = null;
    series: ISeriesApi<SeriesType> | null = null;
    bars: IBar[] = [];
    options: IProfileOptions | null = null;
    private requestUpdate: (() => void) | null = null;
    private readonly views = [new ProfileView(this)];

    attached({chart, series, requestUpdate}: SeriesAttachedParameter<Time>): void {
        this.chart = chart;
        this.series = series;
        this.requestUpdate = requestUpdate;
    }

    detached(): void {
        this.chart = null;
        this.series = null;
        this.requestUpdate = null;
    }

    paneViews(): readonly IPrimitivePaneView[] {
        return this.views;
    }

    set(bars: IBar[], options: IProfileOptions): void {
        this.bars = bars;
        this.options = options;
        this.requestUpdate?.();
    }
}
