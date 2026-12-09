import {RefObject, useEffect, useMemo, useRef, useState} from 'react';
import {
    HistogramSeries, IChartApi, IPriceLine, ISeriesApi, LineSeries, LineStyle, LineType, SeriesType, Time, UTCTimestamp,
} from 'lightweight-charts';
import {ITechnical} from 'store/store';
import {IBar} from '../../chart';
import {IComputed, ITechnicalDef, TECHNICAL_BY_ID} from './catalog';
import {BandFillPrimitive, IBandArea} from './band-fill';
import {VolumeProfilePrimitive} from './volume-profile';
import {TechShapesPrimitive} from './shapes-primitive';

// What each indicator on the chart has: its definition, its pane and its series per plot.
interface IMounted {
    def: ITechnicalDef;
    pane: number;
    series: Map<string, ISeriesApi<SeriesType>>;
    lines: IPriceLine[];
    fill: BandFillPrimitive | null;
    profile: {carrier: ISeriesApi<SeriesType>; primitive: VolumeProfilePrimitive} | null;
    shapes: {carrier: ISeriesApi<SeriesType>; primitive: TechShapesPrimitive} | null;
}

export interface ITechnicalView {
    item: ITechnical;
    def: ITechnicalDef;
    pane: number;                 // 0 = with the candles
    computed: IComputed | null;
}

// The other symbol's close at each bar's time (its last close at or before it).
const alignCloses = (bars: IBar[], other: IBar[] | undefined): (number | null)[] => {
    if (!other?.length) {
        return bars.map(() => null);
    }
    let j = 0;
    return bars.map((b) => {
        while (j + 1 < other.length && other[j + 1].time <= b.time) {
            j += 1;
        }
        return other[j].time <= b.time ? other[j].close : null;
    });
};

// Height share of every indicator pane next to the candles' (TradingView: the price pane keeps most).
const PANE_STRETCH = 0.28;
const VOLUME_SCALE = 'zen-volume';

/**
 * The built-in indicators on one chart: series (and panes) follow the list, the values follow the
 * bars. Structure changes rebuild the series; new bars only send new data.
 */
export const useTechnicals = (
    chartRef: RefObject<IChartApi | null>,
    items: ITechnical[],
    bars: IBar[],
    times: number[],
    precision: number,
    others: Map<string, IBar[]> = new Map(),
): ITechnicalView[] => {
    const mountedRef = useRef<Map<string, IMounted>>(new Map());
    const [version, setVersion] = useState(0);

    // Everything that needs other series: types, order, colours, visibility (inputs only change data).
    const structure = JSON.stringify(items.map((t) => [t.id, t.type, t.styles, t.hidden]));

    useEffect(() => {
        const chart = chartRef.current;
        if (!chart) {
            return;
        }
        for (const m of mountedRef.current.values()) {
            m.series.forEach((s) => chart.removeSeries(s));
        }
        mountedRef.current = new Map();
        while (chart.panes().length > 1) {
            chart.removePane(chart.panes().length - 1);
        }
        let nextPane = 1;
        for (const item of items) {
            const def = TECHNICAL_BY_ID.get(item.type);
            if (!def) {
                continue;
            }
            const pane = def.placement === 'pane' ? nextPane++ : 0;
            const series = new Map<string, ISeriesApi<SeriesType>>();
            const lines: IPriceLine[] = [];
            const format = def.placement === 'pane' && def.precision !== undefined
                ? {type: 'price' as const, precision: def.precision, minMove: 1 / 10 ** def.precision}
                : def.placement === 'volume' ? {type: 'volume' as const} : undefined;
            def.plots.filter((plot) => plot.kind !== 'profile').forEach((plot) => {
                const style = item.styles[plot.key];
                const color = style?.color ?? plot.color;
                const visible = !item.hidden && (style?.visible ?? true);
                const common = {
                    color,
                    visible,
                    priceLineVisible: false,
                    lastValueVisible: plot.kind !== 'dots',
                    priceScaleId: def.placement === 'volume' ? VOLUME_SCALE : 'right',
                    ...(format ? {priceFormat: format} : {}),
                };
                const s = plot.kind === 'histogram'
                    ? chart.addSeries(HistogramSeries, {...common, base: 0}, pane)
                    : chart.addSeries(LineSeries, {
                        ...common,
                        lineWidth: (plot.width ?? 1) as 1,
                        lineType: plot.kind === 'step' ? LineType.WithSteps : LineType.Simple,
                        lineVisible: plot.kind !== 'dots',
                        pointMarkersVisible: plot.kind === 'dots',
                        pointMarkersRadius: 1.5,
                        crosshairMarkerVisible: plot.kind !== 'dots',
                    }, pane);
                series.set(plot.key, s);
            });
            if (def.placement === 'volume') {
                chart.priceScale(VOLUME_SCALE, 0).applyOptions({scaleMargins: {top: 0.8, bottom: 0}});
            }
            const first = series.values().next().value as ISeriesApi<SeriesType> | undefined;
            if (first && !item.hidden) {
                for (const l of def.levels ?? []) {
                    lines.push(first.createPriceLine({price: l.value, color: l.color, lineWidth: 1,
                        lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: ''}));
                }
            }
            let fill: BandFillPrimitive | null = null;
            if (first && def.fills?.length && !item.hidden) {
                fill = new BandFillPrimitive();
                first.attachPrimitive(fill);
            }
            // The profile is painted by a primitive on an invisible line in the candles' price scale.
            let profile: IMounted['profile'] = null;
            if (def.profile) {
                const carrier = chart.addSeries(LineSeries, {lineVisible: false, lastValueVisible: false, priceLineVisible: false,
                    crosshairMarkerVisible: false, priceScaleId: 'right', visible: !item.hidden, color: 'transparent'}, 0);
                const primitive = new VolumeProfilePrimitive();
                carrier.attachPrimitive(primitive);
                series.set('__carrier', carrier);
                profile = {carrier, primitive};
            }
            // Boxes / lines / labels (structure, order blocks, sessions ...) on an invisible carrier line.
            let shapes: IMounted['shapes'] = null;
            if ((!def.plots.length || def.marks) && !def.profile) {
                const carrier = chart.addSeries(LineSeries, {lineVisible: false, lastValueVisible: false, priceLineVisible: false,
                    crosshairMarkerVisible: false, priceScaleId: 'right', visible: !item.hidden, color: 'transparent'}, 0);
                const primitive = new TechShapesPrimitive();
                carrier.attachPrimitive(primitive);
                series.set('__carrier', carrier);
                shapes = {carrier, primitive};
            }
            mountedRef.current.set(item.id, {def, pane, series, lines, fill, profile, shapes});
        }
        chart.panes().forEach((p, i) => p.setStretchFactor(i === 0 ? 1 : PANE_STRETCH));
        setVersion((v) => v + 1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [structure, chartRef]);

    // The chart is gone (unmount): its series went with it.
    useEffect(() => () => {
        mountedRef.current = new Map();
    }, []);

    const inputsKey = JSON.stringify(items.map((t) => t.inputs));
    const computed = useMemo(() => {
        const out = new Map<string, IComputed>();
        for (const item of items) {
            const def = TECHNICAL_BY_ID.get(item.type);
            if (def && bars.length) {
                const symbol = def.inputs.some((i) => i.type === 'symbol') ? String(item.inputs.symbol ?? '') : '';
                out.set(item.id, def.compute(bars, item.inputs, symbol ? alignCloses(bars, others.get(symbol)) : undefined));
            }
        }
        return out;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bars, inputsKey, structure, others]);

    useEffect(() => {
        const count = Math.min(bars.length, times.length);
        for (const [id, m] of mountedRef.current) {
            const c = computed.get(id);
            m.series.forEach((s, key) => {
                if (key === '__carrier') {
                    return;
                }
                const values = c?.values[key] ?? [];
                const colors = c?.colors?.[key];
                const data = [];
                for (let i = 0; i < count; i += 1) {
                    const v = values[i];
                    const time = times[i] as UTCTimestamp as Time;
                    if (v === null || v === undefined || !Number.isFinite(v)) {
                        data.push({time});
                    } else if (colors?.[i]) {
                        data.push({time, value: v, color: colors[i] as string});
                    } else {
                        data.push({time, value: v});
                    }
                }
                s.setData(data);
                if (m.def.placement === 'overlay') {
                    s.applyOptions({priceFormat: {type: 'price', precision, minMove: 1 / 10 ** precision}});
                }
            });
        }
        for (const [id, m] of mountedRef.current) {
            if (!m.shapes) {
                continue;
            }
            m.shapes.carrier.setData(bars.slice(0, count).map((b, i) => ({time: times[i] as UTCTimestamp as Time, value: b.close})));
            m.shapes.primitive.set(computed.get(id)?.shapes ?? []);
        }
        // Volume profiles: the bars on screen are read at every paint.
        for (const [id, m] of mountedRef.current) {
            const item = items.find((t) => t.id === id);
            if (!m.profile || !item) {
                continue;
            }
            const color = (key: string) => {
                const style = item.styles[key];
                const plot = m.def.plots.find((p) => p.key === key);
                return style && !style.visible ? 'transparent' : style?.color ?? plot?.color ?? 'transparent';
            };
            m.profile.carrier.setData(bars.slice(0, count).map((b, i) => ({time: times[i] as UTCTimestamp as Time, value: b.close})));
            m.profile.primitive.set(bars.slice(0, count), {
                rows: Number(item.inputs.rows) || 24,
                valueArea: Number(item.inputs.valueArea) || 70,
                widthPct: Number(item.inputs.width) || 30,
                left: item.inputs.placement === 'Left',
                up: color('up'), down: color('down'), vaUp: color('vaUp'), vaDown: color('vaDown'),
                poc: item.styles.poc?.visible === false ? null : color('poc'),
            });
        }
        // Background areas (Bollinger, Ichimoku cloud, RSI band ...) in each indicator's own colours.
        for (const [id, m] of mountedRef.current) {
            const c = computed.get(id);
            const item = items.find((t) => t.id === id);
            if (!m.fill || !c || !item) {
                continue;
            }
            const areas: IBandArea[] = [];
            for (const fd of m.def.fills ?? []) {
                const style = item.styles[`fill:${fd.key}`];
                if (style && !style.visible) {
                    continue;
                }
                const side = (v: string | number) => (typeof v === 'number' ? v : c.values[v] ?? []);
                areas.push({times: times.slice(0, count), upper: side(fd.from), lower: side(fd.to),
                    color: style?.color ?? fd.color, colorBelow: style ? undefined : fd.colorBelow});
            }
            m.fill.set(areas);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [computed, times, bars.length, precision, version]);

    return useMemo(() => items.flatMap((item) => {
        const m = mountedRef.current.get(item.id);
        return m ? [{item, def: m.def, pane: m.pane, computed: computed.get(item.id) ?? null}] : [];
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [items, computed, version]);
};
