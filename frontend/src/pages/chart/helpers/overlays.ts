import {SeriesMarker, Time} from 'lightweight-charts';
import colors from 'assets/styles/abstracts/color';
import {toChartTime} from 'core/helpers/time-zone';
import {ITimeZone} from 'store/store';
import IndicatorObjectModel from '../models/indicator-object.model';
import {IBar, IIndicatorParams} from '../chart';
import {IHtfOverlay, IOverlayBox, IOverlaySegment} from './boxes-primitive';

export interface IOverlayNote {
    side: 'bull' | 'bear';          // bear: the marker is above the bar, bull: below
    text: string;
}

export interface IOverlayShapes {
    markers: SeriesMarker<Time>[];
    boxes: IOverlayBox[];
    segments: IOverlaySegment[];
    notes: Map<number, IOverlayNote[]>;   // real bar time -> tooltips of that bar's markers
    htf: IHtfOverlay;                     // SD: HTF candles right of the last bar
}

const pad2 = (n: number) => String(n).padStart(2, '0');
// HH:mm of a real time in the chosen zone (chart times are already zone-shifted, read as UTC).
const hhmm = (chartTime: number) => {
    const d = new Date(chartTime * 1000);
    return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
};

// "1H SD - Silver" + "1H SD - Copper" -> "1H SD - Silver+Copper" (names in first-seen order).
const SD_DASH = ' — ';
const mergeSdTooltips = (tooltips: string[]): string => {
    const [head] = tooltips[0].split(SD_DASH);
    const names: string[] = [];
    for (const t of tooltips) {
        for (const name of (t.split(SD_DASH)[1] ?? '').split('+')) {
            if (name && !names.includes(name)) {
                names.push(name);
            }
        }
    }
    return names.length ? `${head}${SD_DASH}${names.join('+')}` : head;
};

const Q_FILL: Record<string, string> = {
    Q1: colors.ssmtQ1, Q2: colors.ssmtQ2, Q3: colors.ssmtQ3, Q4: colors.ssmtQ4,
};

const fade = (hex: string, alpha: number): string => {
    const n = parseInt(hex.slice(1, 7), 16);   // '#RRGGBB' or '#RRGGBBAA'
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/** Indicator objects -> what the chart draws, in zone-shifted chart time. Pine colours and shapes. */
export const buildOverlays = (objects: IndicatorObjectModel[], timeZone: ITimeZone, style: IIndicatorParams):
    IOverlayShapes => {
    const markers: SeriesMarker<Time>[] = [];
    const boxes: IOverlayBox[] = [];
    const segments: IOverlaySegment[] = [];
    const notes = new Map<number, IOverlayNote[]>();
    const htf: IHtfOverlay = {candles: [], dots: [], tags: [], lines: []};
    const ct = (t: number) => toChartTime(t, timeZone);
    const note = (time: number | null, side: string | null, text: string | null) => {
        if (time === null || !text) {
            return;
        }
        const list = notes.get(time) ?? [];
        const s = side === 'bear' ? 'bear' : 'bull';
        if (!list.some((n) => n.side === s && n.text === text)) {
            notes.set(time, [...list, {side: s, text}]);
        }
    };

    // SD: one dot per chart bar and side, like TradingView. Several HTF candles can land on the
    // same bar (an HTF below the chart's timeframe): their partners are joined with "+".
    const sdGroups = new Map<string, IndicatorObjectModel[]>();
    for (const o of objects) {
        if (o.module === 'sd' && o.anchorTime !== null) {
            const key = `${o.anchorTime}|${o.side}`;
            sdGroups.set(key, [...(sdGroups.get(key) ?? []), o]);
        }
    }
    for (const group of sdGroups.values()) {
        const {anchorTime, side} = group[0];
        const bear = side === 'bear';
        markers.push({
            time: ct(anchorTime as number), position: bear ? 'aboveBar' : 'belowBar', shape: 'circle',
            color: bear ? style.sdBearDot : style.sdBullDot, size: 0.8,
        });
        const tooltips = group.map((o) => o.tooltip).filter(Boolean) as string[];
        if (tooltips.length) {
            note(anchorTime, side, mergeSdTooltips(tooltips));
        }
    }

    let group = -1;   // each HTF group comes as its label, then its candles, lines and dots
    for (const o of objects) {
        const bear = o.side === 'bear';
        if (o.module === 'sd') {
            if (o.slot === null) {
                continue;   // "Cari qrafik SD": a marker on the chart's own bar, done above
            }
            if (o.type === 'candle' && o.price !== null && o.priceTop !== null && o.priceBottom !== null
                && o.priceEnd !== null && o.timeStart !== null) {
                htf.candles.push({slot: o.slot, open: o.price, high: o.priceTop, low: o.priceBottom,
                    close: o.priceEnd, label: hhmm(ct(o.timeStart)), group: Math.max(group, 0),
                    timeStart: o.timeStart, timeEnd: o.timeEnd ?? o.timeStart});
            } else if (o.type === 'marker' && o.price !== null) {
                htf.dots.push({slot: o.slot, price: o.price, side: bear ? 'bear' : 'bull', tooltip: o.tooltip ?? ''});
            } else if (o.type === 'label' && o.price !== null) {
                group += 1;
                htf.tags.push({slot: o.slot, price: o.price, text: o.text ?? '', group});
            } else if (o.type === 'line' && o.price !== null && o.slotEnd !== null) {
                htf.lines.push({slot: o.slot, slotEnd: o.slotEnd, price: o.price});
            }
        } else if (o.module === 'smt_fill' && o.type === 'box') {
            if (o.timeStart !== null && o.timeEnd !== null && o.priceTop !== null && o.priceBottom !== null) {
                boxes.push({
                    from: ct(o.timeStart), to: ct(o.timeEnd), top: o.priceTop, bottom: o.priceBottom,
                    fill: fade(bear ? style.smtfBearColor : style.smtfBullColor, 0.12),
                    // Pine: border_color = the gap colour itself (same 88% transparency), CE line solid.
                    line: fade(bear ? style.smtfBearColor : style.smtfBullColor, 0.12),
                    showMid: style.smtfCeLine, midColor: bear ? style.smtfBearColor : style.smtfBullColor, label: o.text ?? '', labelColor: style.smtfLabelColor, labelAlign: 'right',
                    labelMiddle: true,
                });
            }
        } else if (o.module === 'ssmt' && o.type === 'box') {
            if (style.ssmtQBoxes && o.timeStart !== null && o.timeEnd !== null && o.priceTop !== null && o.priceBottom !== null) {
                boxes.push({
                    from: ct(o.timeStart), to: ct(o.timeEnd), top: o.priceTop, bottom: o.priceBottom,
                    fill: Q_FILL[o.text ?? ''] ?? colors.ssmtQ3,
                    line: o.tooltip === 'canlı' ? colors.ssmtLiveBorder : colors.ssmtBorder,
                    label: o.text ?? '', labelColor: colors.textMuted, labelAlign: 'center',
                });
            }
        } else if (o.module === 'ssmt' && o.type === 'marker' && o.anchorTime !== null && o.price !== null) {
            const color = bear ? style.ssmtBearColor : style.ssmtBullColor;
            markers.push({
                time: ct(o.anchorTime), position: bear ? 'aboveBar' : 'belowBar',
                shape: bear ? 'arrowDown' : 'arrowUp', color, size: 0.7,
            });
            if (o.timeStart !== null && o.timeEnd !== null) {
                segments.push({from: ct(o.timeStart), to: ct(o.timeEnd), y1: o.price, y2: o.price,
                    color: fade(color, 0.6), dashed: true});
            }
            note(o.anchorTime, o.side, o.tooltip);
        } else if (o.module === 'smt_swing') {
            const color = bear ? style.smtBearColor : style.smtBullColor;
            if (o.type === 'line' && o.timeStart !== null && o.timeEnd !== null && o.price !== null
                && o.priceEnd !== null) {
                segments.push({from: ct(o.timeStart), to: ct(o.timeEnd), y1: o.price, y2: o.priceEnd, color,
                    dashed: o.dashed});
                if (o.dashed && o.anchorTime !== null) {   // live SMT: label at the line's second point
                    markers.push({
                        time: ct(o.anchorTime), position: bear ? 'aboveBar' : 'belowBar',
                        shape: bear ? 'arrowDown' : 'arrowUp', color, size: 0.6,
                    });
                    note(o.anchorTime, o.side, o.tooltip);
                }
            } else if (o.type === 'marker' && o.anchorTime !== null) {
                markers.push({
                    time: ct(o.anchorTime), position: bear ? 'aboveBar' : 'belowBar',
                    shape: bear ? 'arrowDown' : 'arrowUp', color, size: 0.7, text: o.text ?? undefined,
                });
                note(o.anchorTime, o.side, o.text && o.tooltip ? `SMT ${o.text}: ${o.tooltip.replace(/\n/g, ' · ')}` : o.tooltip);
            }
        }
    }
    markers.sort((a, b) => (a.time as number) - (b.time as number));
    return {markers, boxes, segments, notes, htf};
};

// HH:mm under an HTF candle, in the chosen zone.
export const htfTimeLabel = (time: number, timeZone: ITimeZone): string => hhmm(toChartTime(time, timeZone));

/**
 * Each HTF group kept up to date from the chart's own bars (live and replay), like TradingView: the
 * forming candle grows bar by bar, and when a new HTF candle opens the group slides one slot left at
 * once. The server's answer (SD dots) comes in steps and later. Groups whose HTF is below the chart's
 * timeframe cannot be built from chart bars: they wait for the server.
 */
export interface IHtfBarSource {
    bars: IBar[];        // ascending, the newest one may still be forming
    seconds: number;     // their timeframe
}

export const withFormingHtf = (htf: IHtfOverlay, sources: IHtfBarSource[],
                               labelOf: (time: number) => string): IHtfOverlay => {
    if (!htf.candles.length) {
        return htf;
    }
    let candles = htf.candles;
    let {dots, tags, lines} = htf;
    let changed = false;
    for (const g of [...new Set(htf.candles.map((c) => c.group))]) {
        const own = htf.candles.filter((c) => c.group === g).sort((a, b) => a.timeStart - b.timeStart);
        const newest = own[own.length - 1];
        const span = newest.timeEnd - newest.timeStart;
        // The finest source that still fits in one HTF candle (chart bars, or the group's own TF).
        const source = sources
            .filter((src) => src.bars.length && src.seconds <= span && span > 0)
            .sort((a, b) => a.seconds - b.seconds)[0];
        if (!source) {
            continue;
        }
        const {bars} = source;
        const slots = own.map((c) => c.slot);
        const spacing = slots.length > 1 ? slots[1] - slots[0] : 0;
        const work = own.map((c) => ({...c}));
        let rolled = 0;
        let touched = false;
        let k = bars.length;
        while (k > 0 && bars[k - 1].time >= newest.timeStart) {
            k -= 1;
        }
        for (; k < bars.length; k++) {
            const b = bars[k];
            const cur = work[work.length - 1];
            if (b.time >= cur.timeEnd) {
                const start = cur.timeEnd + Math.floor((b.time - cur.timeEnd) / span) * span;
                work.push({...cur, timeStart: start, timeEnd: start + span, label: labelOf(start),
                    open: b.open, high: b.high, low: b.low, close: b.close});
                rolled += 1;
                touched = true;
            } else if (b.time >= cur.timeStart
                && (b.high > cur.high || b.low < cur.low || b.close !== cur.close)) {
                cur.high = Math.max(cur.high, b.high);
                cur.low = Math.min(cur.low, b.low);
                cur.close = b.close;
                touched = true;
            }
        }
        if (!touched) {
            continue;
        }
        changed = true;
        const shown = work.slice(work.length - own.length).map((c, i) => ({...c, slot: slots[i]}));
        const inGroup = (slot: number) => slot >= slots[0] && slot < slots[slots.length - 1] + Math.max(spacing, 1);
        if (rolled) {
            // Dots move with their candle; the new candle's dots come with the server's next answer.
            dots = dots.flatMap((d) => {
                if (!inGroup(d.slot)) {
                    return [d];
                }
                const slot = d.slot - rolled * spacing;
                return slot >= slots[0] ? [{...d, slot}] : [];
            });
            // 4H 0.5 line: same place, now on the candle that moved there.
            lines = lines.map((l) => {
                if (!inGroup(l.slot)) {
                    return l;
                }
                const at = shown.findIndex((c) => l.slot >= c.slot && l.slot < c.slot + Math.max(spacing, 1));
                return at < 0 ? l : {...l, price: (shown[at].high + shown[at].low) / 2};
            });
        }
        // TF name above the group's high (the rightmost one on ties, as in Pine).
        let top = 0;
        shown.forEach((c, i) => {
            if (c.high >= shown[top].high) {
                top = i;
            }
        });
        tags = tags.map((t) => (t.group === g
            ? {...t, price: shown[top].high, slot: shown[top].slot + spacing}
            : t));
        candles = [...candles.filter((c) => c.group !== g), ...shown];
    }
    return changed ? {candles, dots, tags, lines} : htf;
};
