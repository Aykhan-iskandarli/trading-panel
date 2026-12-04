import {SeriesMarker, Time} from 'lightweight-charts';
import colors from 'assets/styles/abstracts/color';
import {toChartTime} from 'core/helpers/time-zone';
import {ITimeZone} from 'store/store';
import IndicatorObjectModel from '../models/indicator-object.model';
import {IOverlayBox, IOverlaySegment} from './boxes-primitive';

export interface IOverlayNote {
    side: 'bull' | 'bear';          // bear: the marker is above the bar, bull: below
    text: string;
}

export interface IOverlayShapes {
    markers: SeriesMarker<Time>[];
    boxes: IOverlayBox[];
    segments: IOverlaySegment[];
    notes: Map<number, IOverlayNote[]>;   // real bar time -> tooltips of that bar's markers
}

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
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/** Indicator objects -> what the chart draws, in zone-shifted chart time. Pine colours and shapes. */
export const buildOverlays = (objects: IndicatorObjectModel[], timeZone: ITimeZone): IOverlayShapes => {
    const markers: SeriesMarker<Time>[] = [];
    const boxes: IOverlayBox[] = [];
    const segments: IOverlaySegment[] = [];
    const notes = new Map<number, IOverlayNote[]>();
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
            color: bear ? colors.sdBear : colors.sdBull, size: 0.8,
        });
        const tooltips = group.map((o) => o.tooltip).filter(Boolean) as string[];
        if (tooltips.length) {
            note(anchorTime, side, mergeSdTooltips(tooltips));
        }
    }

    for (const o of objects) {
        const bear = o.side === 'bear';
        if (o.module === 'sd') {
            continue;
        } else if (o.module === 'smt_fill' && o.type === 'box') {
            if (o.timeStart !== null && o.timeEnd !== null && o.priceTop !== null && o.priceBottom !== null) {
                boxes.push({
                    from: ct(o.timeStart), to: ct(o.timeEnd), top: o.priceTop, bottom: o.priceBottom,
                    fill: o.side === 'bull' ? colors.smtBullFill : colors.smtBearFill,
                    line: fade(o.side === 'bull' ? colors.smtBullLine : colors.smtBearLine, 0.55),
                    showMid: true, label: o.text ?? '', labelColor: colors.text, labelAlign: 'right',
                });
            }
        } else if (o.module === 'ssmt' && o.type === 'box') {
            if (o.timeStart !== null && o.timeEnd !== null && o.priceTop !== null && o.priceBottom !== null) {
                boxes.push({
                    from: ct(o.timeStart), to: ct(o.timeEnd), top: o.priceTop, bottom: o.priceBottom,
                    fill: Q_FILL[o.text ?? ''] ?? colors.ssmtQ3,
                    line: o.tooltip === 'canlı' ? colors.ssmtLiveBorder : colors.ssmtBorder,
                    label: o.text ?? '', labelColor: colors.textMuted, labelAlign: 'center',
                });
            }
        } else if (o.module === 'ssmt' && o.type === 'marker' && o.anchorTime !== null && o.price !== null) {
            const color = bear ? colors.ssmtBear : colors.ssmtBull;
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
            const color = bear ? colors.smtSwingBear : colors.smtSwingBull;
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
    return {markers, boxes, segments, notes};
};
