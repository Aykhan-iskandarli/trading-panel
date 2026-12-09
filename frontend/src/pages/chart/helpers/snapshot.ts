import {PaperOrderModel, PaperPositionModel} from '../models/paper-account.model';
import {IOverlayGeometry} from '../components/paper-overlay/paper-overlay';
import {fmtMoney, fmtQty} from './paper';

export type ISnapshotAction = 'download' | 'copy' | 'open';

export interface IRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

// One chart's picture: the canvas (chart + drawings + demo lines) and its header line.
export interface IPanelSnapshot {
    canvas: HTMLCanvasElement;
    title: string;          // "XAUUSD · H1 · OANDA"
    subtitle: string;       // OHLC of the last bar
    rect: IRect;            // where the chart canvas is on screen (CSS px)
    panelRect: IRect;       // the whole chart card (its header is HTML: painted from title / subtitle)
}

const BUY = '#2962ff';
const SELL = '#f23645';
const TP = '#089981';
const SL = '#f23645';
const FONT = '600 11px Inter, system-ui, sans-serif';

interface IPaintItem {
    side: 'buy' | 'sell';
    qty: number;
    entry: number;
    tp: number | null;
    sl: number | null;
    time: number;
    title: string;          // "SAT LİMİT" or the position's PnL
    pending: boolean;
}

const box = (ctx: CanvasRenderingContext2D, right: number, y: number, parts: {text: string; bg?: string; color: string}[], border: string) => {
    ctx.font = FONT;
    const widths = parts.map((p) => ctx.measureText(p.text).width + 12);
    const w = widths.reduce((a, b) => a + b, 0);
    let x = right - w;
    ctx.fillStyle = '#0D121D';
    ctx.fillRect(x, y - 10, w, 20);
    parts.forEach((p, i) => {
        if (p.bg) {
            ctx.fillStyle = p.bg;
            ctx.fillRect(x, y - 10, widths[i], 20);
        }
        ctx.fillStyle = p.color;
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text, x + 6, y + 0.5);
        x += widths[i];
    });
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.strokeRect(right - w + 0.5, y - 9.5, w - 1, 19);
};

const axisLabel = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string, text: string) => {
    ctx.font = FONT;
    const w = ctx.measureText(text).width + 8;
    ctx.fillStyle = color;
    ctx.fillRect(x, y - 9, w, 18);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 4, y + 0.5);
};

// The demo account's lines, zones and labels as on screen (the overlay is HTML, the screenshot is not).
export const paintPaper = (
    ctx: CanvasRenderingContext2D,
    orders: PaperOrderModel[],
    positions: PaperPositionModel[],
    lotSize: number,
    g: IOverlayGeometry,
    label: (side: 'buy' | 'sell', type: string) => string,
) => {
    const plot = g.plotWidth();
    const items: IPaintItem[] = [
        ...positions.map((p) => ({
            side: p.side, qty: p.qty, entry: p.entry, tp: p.tp, sl: p.sl, time: p.time, title: fmtMoney(p.pnl, true), pending: false,
        })),
        ...orders.filter((o) => o.price !== null).map((o) => ({
            side: o.side, qty: o.qty, entry: o.price as number, tp: o.tp, sl: o.sl, time: o.time, title: label(o.side, o.type), pending: true,
        })),
    ];
    for (const it of items) {
        const yE = g.y(it.entry);
        if (yE === null) {
            continue;
        }
        const x0 = Math.min(Math.max(g.x(it.time) ?? 0, 0), plot);
        const color = it.side === 'buy' ? BUY : SELL;
        const s = it.side === 'buy' ? 1 : -1;
        const line = (y: number, c: string, dashed: boolean) => {
            ctx.save();
            ctx.strokeStyle = c;
            ctx.lineWidth = 1;
            ctx.setLineDash(dashed ? [4, 3] : []);
            ctx.beginPath();
            ctx.moveTo(0, Math.round(y) + 0.5);
            ctx.lineTo(plot, Math.round(y) + 0.5);
            ctx.stroke();
            ctx.restore();
        };
        ([['tp', TP, 'rgba(8, 153, 129, 0.13)'], ['sl', SL, 'rgba(242, 54, 69, 0.13)']] as const).forEach(([kind, c, fill]) => {
            const price = it[kind];
            const y = price === null ? null : g.y(price);
            if (price === null || y === null) {
                return;
            }
            ctx.fillStyle = fill;
            ctx.fillRect(x0, Math.min(y, yE), plot - x0, Math.abs(y - yE));
            line(y, c, true);
            const pnl = (price - it.entry) * s * it.qty * lotSize;
            box(ctx, plot - 56, y, [
                {text: kind.toUpperCase(), bg: c, color: '#ffffff'},
                {text: fmtMoney(pnl, true), color: pnl >= 0 ? TP : SL},
            ], c);
            axisLabel(ctx, plot + 1, y, c, g.format(price));
        });
        line(yE, color, it.pending);
        box(ctx, plot - 56, yE, [
            it.pending
                ? {text: it.title, bg: color, color: '#ffffff'}
                : {text: it.title, color: it.title.startsWith('−') ? SL : TP},
            {text: fmtQty(it.qty), color: '#E6EDF7'},
        ], color);
        axisLabel(ctx, plot + 1, yE, color, g.format(it.entry));
    }
};

const HEADER = 34;
const FOOTER = 24;
const GAP = 6;

// Charts side by side, each with its symbol / timeframe line, and the time it was taken.
export const composeSnapshot = (shots: IPanelSnapshot[], stamp: string): HTMLCanvasElement => {
    const ratio = window.devicePixelRatio || 1;
    const width = shots.reduce((a, s) => a + s.canvas.width, 0) + GAP * ratio * (shots.length - 1);
    const height = Math.max(...shots.map((s) => s.canvas.height)) + (HEADER + FOOTER) * ratio;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d') as CanvasRenderingContext2D;
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, width, height);
    let x = 0;
    shots.forEach((s) => {
        ctx.drawImage(s.canvas, x, HEADER * ratio);
        ctx.save();
        ctx.scale(ratio, ratio);
        ctx.textBaseline = 'middle';
        ctx.font = '700 13px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#E6EDF7';
        ctx.fillText(s.title, x / ratio + 10, HEADER / 2);
        const tw = ctx.measureText(s.title).width;
        ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = '#9AA6BC';
        ctx.fillText(s.subtitle, x / ratio + 22 + tw, HEADER / 2);
        ctx.restore();
        x += s.canvas.width + GAP * ratio;
    });
    // Footer: when it was taken (left the app's name).
    ctx.save();
    ctx.scale(ratio, ratio);
    ctx.textBaseline = 'middle';
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    const y = height / ratio - FOOTER / 2;
    ctx.fillStyle = '#5F6C84';
    ctx.fillText('ZEN · Trading panel', 10, y);
    ctx.textAlign = 'right';
    ctx.fillText(stamp, width / ratio - 10, y);
    ctx.restore();
    return out;
};

// Win+Shift+S-like: the part of the screen chosen with the mouse, rebuilt from the charts' canvases.
export const cropRegion = (shots: IPanelSnapshot[], region: IRect, background: string, card: string): HTMLCanvasElement => {
    const ratio = window.devicePixelRatio || 1;
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(region.w * ratio));
    out.height = Math.max(1, Math.round(region.h * ratio));
    const ctx = out.getContext('2d') as CanvasRenderingContext2D;
    ctx.scale(ratio, ratio);
    ctx.translate(-region.x, -region.y);
    ctx.fillStyle = background;
    ctx.fillRect(region.x, region.y, region.w, region.h);
    for (const s of shots) {
        const p = s.panelRect;
        ctx.fillStyle = card;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.drawImage(s.canvas, s.rect.x, s.rect.y, s.rect.w, s.rect.h);
        ctx.textBaseline = 'middle';
        ctx.font = '700 13px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#E6EDF7';
        ctx.fillText(s.title, p.x + 14, p.y + 20);
        const tw = ctx.measureText(s.title).width;
        ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = '#9AA6BC';
        ctx.fillText(s.subtitle, p.x + 26 + tw, p.y + 20);
    }
    return out;
};

const toBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('empty image'))), 'image/png');
});

// Download, copy to the clipboard, or open in a new tab.
export const deliverSnapshot = async (canvas: HTMLCanvasElement, action: ISnapshotAction, fileName: string): Promise<void> => {
    const blob = await toBlob(canvas);
    if (action === 'copy') {
        await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
        return;
    }
    const url = URL.createObjectURL(blob);
    if (action === 'open') {
        window.open(url, '_blank', 'noopener');
    } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
