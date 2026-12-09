import {ChangeEvent, Fragment, ReactNode, useCallback, useMemo, useState} from 'react';
import {Button, Checkbox, ColorPicker, Dropdown, Input, InputNumber, Modal, Select, Slider, Tabs} from 'antd';
import type {Color} from 'antd/es/color-picker';
import type {MenuProps} from 'antd';
import classNames from 'classnames';
import {toChartTime} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import {
    IDrawing,
    IDrawingOptions,
    IDrawingPoint,
    IDrawingStyle,
    ILevelStyle,
    ILineStyle,
    IVisibilityKey,
} from '../../helpers/drawings/drawings';
import {lineExtends, LINE_TYPES, PROFIT_COLOR, STOP_COLOR} from '../../helpers/drawings/layout';
import {
    clearToolTemplate,
    drawingPosition,
    FILL_TYPES,
    formatMoney,
    formatQty,
    LEVEL_COLORS,
    positionStats,
    PRESET_COLORS,
    resetDrawing,
    resolveLevels,
    saveToolTemplate,
    savePositionDefaults,
    TOOL_LEVELS,
    VISIBILITY_KEYS,
    WRITE_FIRST,
} from '../../helpers/drawings/tools';
import {wallToUtc} from '../../helpers/replay';
import {useDrawingSettingsStyles} from './drawing-settings.style';
import {IDrawingSettings} from './drawing-settings';

const WIDTHS = [1, 2, 3, 4];
const LINES: ILineStyle[] = ['solid', 'dashed', 'dotted'];
const FONT_SIZES = [10, 11, 12, 14, 16, 20, 24, 28, 32, 40];
const MAX_LEVELS = 24;
// Tools with a Text tab next to Style (the Text tool's own style tab is its text).
const TEXT_TYPES = ['trendline', 'ray', 'extended', 'hline', 'hray', 'vline', 'rect', 'callout', 'arrowup', 'arrowdown', 'note', 'pin',
    'comment', 'signpost', 'arrowmarker', 'ellipse'];

// Real UTC seconds <-> the value of an <input type="datetime-local"> in the chart's time zone.
const toLocalInput = (utc: number, timeZone: IDrawingSettings['timeZone']): string =>
    new Date(toChartTime(utc, timeZone) * 1000).toISOString().slice(0, 16);
const fromLocalInput = (value: string, timeZone: IDrawingSettings['timeZone']): number | null => {
    const wall = Date.parse(`${value}:00Z`);
    return Number.isFinite(wall) ? wallToUtc(wall / 1000, timeZone) : null;
};

/**
 * TradingView's drawing Settings window: Style / Inputs / Text / Coordinates / Visibility.
 * Every change shows on the chart at once; OK keeps it (one undo step), Cancel puts it back.
 */
function DrawingSettingsComponent({drawing, timeZone, defaults, format, onPreview, onApply, onClose}: IDrawingSettings) {

    const translate = useLocalization();
    const classes = useDrawingSettingsStyles();
    const [draft, setDraft] = useState<IDrawing>(drawing);
    const {type} = draft;
    const isPosition = type === 'long' || type === 'short';
    const o: IDrawingOptions = draft.options ?? {};
    // Prices to the symbol's precision (what the price scale shows), not the raw pointer price.
    const decimals = (format(draft.points[0].price).split('.')[1] ?? '').replace(/[^0-9]/g, '').length;

    const update = useCallback(
        (next: IDrawing) => {
            setDraft(next);
            onPreview(next);
        },
        [onPreview],
    );

    const setStyle = useCallback(
        (patch: Partial<IDrawingStyle>) => {
            update({...draft, style: {...draft.style, ...patch}});
        },
        [draft, update],
    );

    const setOpt = useCallback(
        <K extends keyof IDrawingOptions>(key: K, value: IDrawingOptions[K]) => {
            update({...draft, options: {...draft.options, [key]: value}});
        },
        [draft, update],
    );

    const setLevels = useCallback(
        (levelStyles: ILevelStyle[]) => {
            update({...draft, levelStyles, levels: levelStyles.map((l) => l.value)});
        },
        [draft, update],
    );

    const setPoint = useCallback(
        (i: number, patch: Partial<IDrawingPoint>) => {
            update({...draft, points: draft.points.map((p, j) => (j === i ? {...p, ...patch} : p))});
        },
        [draft, update],
    );

    const handleOk = useCallback(
        () => {
            if (isPosition) {
                savePositionDefaults(draft.instrument, drawingPosition(draft));
            }
            onApply(drawing, draft);
            onClose();
        },
        [draft, drawing, isPosition, onApply, onClose],
    );

    const handleCancel = useCallback(
        () => {
            onPreview(drawing);
            onClose();
        },
        [drawing, onPreview, onClose],
    );

    const handleTemplate = useCallback<NonNullable<MenuProps['onClick']>>(
        ({key}) => {
            if (key === 'save') {
                saveToolTemplate(draft);
            } else {
                clearToolTemplate(type);
                update(resetDrawing(draft, defaults));
            }
        },
        [draft, type, defaults, update],
    );

    // ---- small building blocks ----

    const row = (label: string, control: ReactNode) => (
        <div className={classes.row}>
            <span className={classes.label}>{label}</span>
            <div className={classes.controls}>{control}</div>
        </div>
    );

    const colorPicker = (value: string, onChange: (c: string) => void, alpha = false) => (
        <ColorPicker size='small' value={value} disabledAlpha={!alpha}
                     presets={[{label: translate('draw_set_colors'), colors: PRESET_COLORS}]}
                     onChangeComplete={(c: Color) => onChange(alpha ? c.toRgbString() : c.toHexString())}/>
    );

    const segment = <T, >(items: {value: T; label: ReactNode; title?: string}[], value: T, onChange: (v: T) => void) => (
        <span className={classes.segment}>
            {items.map((it) => (
                <button key={String(it.value)} type='button' title={it.title} aria-pressed={it.value === value}
                        className={classNames(classes.segmentButton, {[classes.segmentActive]: it.value === value})}
                        onClick={() => onChange(it.value)}>
                    {it.label}
                </button>
            ))}
        </span>
    );

    const check = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
        <Checkbox checked={checked} onChange={(e) => onChange(e.target.checked)}>{label}</Checkbox>
    );

    const lineControls = (color: string, onColor: (c: string) => void) => (
        <>
            {colorPicker(color, onColor)}
            {segment(WIDTHS.map((w) => ({value: w, label: `${w}px`})), draft.style.width, (w) => setStyle({width: w}))}
            {segment(LINES.map((l) => ({
                value: l,
                title: translate(`draw_line_${l}`),
                label: <span className={classes.lineSample} style={{borderTopStyle: l}}/>,
            })), draft.style.line, (l) => setStyle({line: l}))}
        </>
    );

    // ---- Style tab ----

    const levels = useMemo(() => resolveLevels(draft), [draft]);

    const levelsEditor = () => (
        <>
            <div className={classes.section}>{translate('draw_set_levels')}</div>
            <div className={classes.levels}>
                {levels.map((l, i) => (
                    <div key={i} className={classes.level}>
                        <Checkbox checked={l.visible} aria-label={String(l.value)}
                                  onChange={(e) => setLevels(levels.map((x, j) => (j === i ? {...x, visible: e.target.checked} : x)))}/>
                        <InputNumber size='small' className={classes.levelValue} value={l.value} step={0.001}
                                     onChange={(v) => {
                                         if (typeof v === 'number') {
                                             setLevels(levels.map((x, j) => (j === i ? {...x, value: v} : x)));
                                         }
                                     }}/>
                        {colorPicker(l.color, (c) => setLevels(levels.map((x, j) => (j === i ? {...x, color: c} : x))))}
                        <button type='button' className={classes.remove} aria-label={translate('draw_set_level_remove')}
                                onClick={() => setLevels(levels.filter((_, j) => j !== i))}>×</button>
                    </div>
                ))}
            </div>
            {levels.length < MAX_LEVELS
                ? (
                    <Button size='small' type='text' onClick={() => {
                        const top = levels.length ? levels[levels.length - 1].value : 0;
                        setLevels([...levels, {
                            value: Math.round((top + 0.5) * 1000) / 1000,
                            color: type === 'gann' ? draft.style.color : LEVEL_COLORS[levels.length % LEVEL_COLORS.length],
                            visible: true,
                        }]);
                    }}>+ {translate('draw_set_level_add')}</Button>
                )
                : null}
        </>
    );

    const styleTab = () => {
        if (isPosition) {
            return (
                <>
                    {row(translate('draw_set_profit_color'), colorPicker(o.profitColor ?? PROFIT_COLOR, (c) => setOpt('profitColor', c)))}
                    {row(translate('draw_set_stop_color'), colorPicker(o.stopColor ?? STOP_COLOR, (c) => setOpt('stopColor', c)))}
                    {row('', check(translate('draw_set_compact'), !!o.compact, (v) => setOpt('compact', v)))}
                </>
            );
        }
        if (type === 'text') {
            return textTab();
        }
        const ext = lineExtends(draft);
        return (
            <>
                {row(type === 'fib' ? translate('draw_set_trend_line') : type === 'rect' ? translate('draw_set_border') : translate('draw_set_line'),
                    <>
                        {type === 'fib' ? check('', o.trendLine ?? true, (v) => setOpt('trendLine', v)) : null}
                        {lineControls(draft.style.color, (c) => setStyle({color: c}))}
                    </>)}
                {FILL_TYPES.includes(type)
                    ? row(translate('draw_set_background'),
                        colorPicker(draft.style.fill ?? 'rgba(156, 39, 176, 0.18)', (c) => setStyle({fill: c}), true))
                    : null}
                {LINE_TYPES.includes(type)
                    ? row('', (
                        <>
                            {check(translate('draw_fib_extendLeft'), ext.left, (v) => setOpt('extendLeft', v))}
                            {check(translate('draw_fib_extendRight'), ext.right, (v) => setOpt('extendRight', v))}
                            {check(translate('draw_set_stats'), !!o.stats, (v) => setOpt('stats', v))}
                        </>
                    ))
                    : null}
                {type === 'rect' || type === 'fib' || type === 'fibext'
                    ? row('', (
                        <>
                            {check(translate('draw_fib_extendLeft'), !!o.extendLeft, (v) => setOpt('extendLeft', v))}
                            {check(translate('draw_fib_extendRight'), !!o.extendRight, (v) => setOpt('extendRight', v))}
                        </>
                    ))
                    : null}
                {type === 'hline' || type === 'hray'
                    ? row('', check(translate('draw_set_price_label'), o.priceLabel ?? true, (v) => setOpt('priceLabel', v)))
                    : null}
                {TOOL_LEVELS[type] ? levelsEditor() : null}
                {type === 'fib' || type === 'fibext'
                    ? (
                        <>
                            {levelsEditor()}
                            <div className={classes.section}>{translate('draw_set_view')}</div>
                            {row(translate('draw_fib_background'), (
                                <>
                                    {check('', o.background ?? true, (v) => setOpt('background', v))}
                                    <Slider style={{width: 140}} min={0} max={0.5} step={0.02} value={o.bgOpacity ?? 0.08}
                                            disabled={o.background === false}
                                            tooltip={{formatter: (v) => `${Math.round((v ?? 0) * 100)}%`}}
                                            onChange={(v: number) => setOpt('bgOpacity', v)}/>
                                </>
                            ))}
                            {row('', (
                                <>
                                    {type === 'fib' ? check(translate('draw_set_reverse'), !!o.reverse, (v) => setOpt('reverse', v)) : null}
                                    {check(translate('draw_set_prices'), o.showPrices ?? true, (v) => setOpt('showPrices', v))}
                                    {check(translate('draw_set_level_labels'), o.showLevels ?? true, (v) => setOpt('showLevels', v))}
                                </>
                            ))}
                            {type === 'fib' && row(translate('draw_set_labels'), segment([
                                {value: false, label: translate('draw_set_left')},
                                {value: true, label: translate('draw_set_right')},
                            ], !!o.labelsRight, (v) => setOpt('labelsRight', v)))}
                        </>
                    )
                    : null}
                {type === 'gann'
                    ? (
                        <>
                            {levelsEditor()}
                            <div className={classes.section}>{translate('draw_set_view')}</div>
                            {row('', (
                                <>
                                    {(['timeLevels', 'background', 'angles'] as const).map((key) => (
                                        <span key={key}>
                                            {check(translate(`draw_gann_${key}`), !!(draft.options ?? {timeLevels: true, background: true, angles: true})[key],
                                                (v) => setOpt(key, v))}
                                        </span>
                                    ))}
                                </>
                            ))}
                        </>
                    )
                    : null}
            </>
        );
    };

    // ---- Inputs tab (long / short) ----

    const inputsTab = () => {
        const s = drawingPosition(draft);
        const [entry, stop, target] = draft.points;
        const st = positionStats(type === 'long', entry.price, stop.price, target.price, s, null);
        const setPos = (patch: Partial<typeof s>) => update({...draft, options: {...draft.options, ...s, ...patch}});
        const setPrice = (i: number, v: number | null) => {
            if (typeof v === 'number' && v > 0) {
                const points = draft.points.map((p) => ({...p}));
                points[i].price = v;
                if (i === 0) {
                    points[3].price = v;
                }
                update({...draft, points});
            }
        };
        const money = (v: number | null) => (typeof v === 'number' && v > 0 ? v : null);
        return (
            <>
                {row(translate('draw_pos_account'), (
                    <InputNumber size='small' className={classes.number} min={0} value={s.account} controls={false}
                                 onChange={(v) => money(v) && setPos({account: v as number})}/>
                ))}
                {row(translate('draw_pos_lot'), (
                    <InputNumber size='small' className={classes.number} min={0} value={s.lotSize} controls={false}
                                 onChange={(v) => money(v) && setPos({lotSize: v as number})}/>
                ))}
                {row(translate('draw_pos_risk'), (
                    <>
                        <InputNumber size='small' className={classes.small} min={0} value={s.risk} controls={false}
                                     onChange={(v) => money(v) && setPos({risk: v as number})}/>
                        {segment([
                            {value: false, label: '%', title: translate('draw_pos_risk_percent')},
                            {value: true, label: '$', title: translate('draw_pos_risk_cash')},
                        ], s.riskInCash, (riskInCash) => {
                            const cash = st.riskCash;
                            const risk = riskInCash ? Math.round(cash * 100) / 100 : Math.round((cash / s.account) * 10000) / 100;
                            setPos({riskInCash, risk: risk > 0 ? risk : s.risk});
                        })}
                    </>
                ))}
                <div className={classes.section}>{translate('draw_set_prices_section')}</div>
                {row(translate('draw_set_entry'), (
                    <InputNumber size='small' className={classes.number} value={entry.price} controls={false} precision={decimals}
                                 onChange={(v) => setPrice(0, v)}/>
                ))}
                {row(translate('draw_set_target'), (
                    <>
                        <InputNumber size='small' className={classes.number} value={target.price} controls={false} precision={decimals}
                                     onChange={(v) => setPrice(2, v)}/>
                        <span className={classes.hint}>{format(Math.abs(target.price - entry.price))}</span>
                    </>
                ))}
                {row(translate('draw_set_stop'), (
                    <>
                        <InputNumber size='small' className={classes.number} value={stop.price} controls={false} precision={decimals}
                                     onChange={(v) => setPrice(1, v)}/>
                        <span className={classes.hint}>{format(Math.abs(entry.price - stop.price))}</span>
                    </>
                ))}
                <div className={classes.section}>{translate('draw_set_result')}</div>
                {row(translate('draw_pos_qty'), <b>{formatQty(st.qty)}</b>)}
                {row(translate('draw_pos_risk'), <b>{formatMoney(st.riskCash)}</b>)}
                {row(translate('draw_pos_rr'), <b>{st.rr.toFixed(2)}</b>)}
                {row(translate('draw_pos_pnl'), <b>{`+${formatMoney(st.targetPnl)} / ${formatMoney(st.stopPnl)}`}</b>)}
            </>
        );
    };

    // ---- Text tab ----

    function textTab() {
        return (
            <>
                <Input.TextArea className={classes.textarea} rows={3} maxLength={500} value={draft.text ?? ''}
                                placeholder={translate('draw_text_placeholder')} autoFocus
                                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => update({...draft, text: e.target.value})}/>
                {row(translate('draw_set_text_style'), (
                    <>
                        {colorPicker(o.textColor ?? (type === 'callout' ? '#ffffff' : draft.style.color), (c) => (type === 'text' ? setStyle({color: c}) : setOpt('textColor', c)))}
                        <Select size='small' style={{width: 80}} value={o.fontSize ?? (type === 'text' ? 14 : 13)}
                                options={FONT_SIZES.map((v) => ({value: v, label: v}))}
                                onChange={(v: number) => setOpt('fontSize', v)}/>
                        {segment([{value: true, label: <b>B</b>, title: translate('draw_set_bold')}], o.bold ?? type === 'text',
                            () => setOpt('bold', !(o.bold ?? type === 'text')))}
                        {segment([{value: true, label: <i>I</i>, title: translate('draw_set_italic')}], !!o.italic,
                            () => setOpt('italic', !o.italic))}
                    </>
                ))}
                {type === 'text'
                    ? row(translate('draw_set_background'), (
                        <>
                            {check('', !!o.textBg, (v) => setOpt('textBg', v ? 'rgba(41, 98, 255, 0.85)' : ''))}
                            {o.textBg ? colorPicker(o.textBg, (c) => setOpt('textBg', c), true) : null}
                        </>
                    ))
                    : null}
            </>
        );
    }

    // ---- Coordinates tab ----

    const coordinatesTab = () => {
        const onlyTime = type === 'vline';
        const onlyPrice = type === 'hline';
        return (
            <>
                {draft.points.map((p, i) => <Fragment key={i}>{row(`${translate('draw_set_point')} ${i + 1}`, (
                    <>
                        {onlyTime
                            ? null
                            : <InputNumber size='small' className={classes.number} value={p.price} controls={false} precision={decimals}
                                           aria-label={translate('draw_set_price')}
                                           onChange={(v) => typeof v === 'number' && setPoint(i, {price: v})}/>}
                        {onlyPrice
                            ? null
                            : <input type='datetime-local' className={classes.dateInput} value={toLocalInput(p.time, timeZone)}
                                     aria-label={translate('draw_set_time')}
                                     onChange={(e) => {
                                         const t = fromLocalInput(e.target.value, timeZone);
                                         if (t !== null) {
                                             setPoint(i, {time: t});
                                         }
                                     }}/>}
                    </>
                ))}</Fragment>)}
                <div className={classes.hint}>{translate('draw_set_coords_hint')}</div>
            </>
        );
    };

    // ---- Visibility tab ----

    const visibilityTab = () => (
        <>
            {VISIBILITY_KEYS.map((key: IVisibilityKey) => (
                <div key={key} className={classes.row}>
                    {check(translate(`draw_set_${key}`), o[key] !== false, (v) => setOpt(key, v))}
                </div>
            ))}
        </>
    );

    const tabs = [
        ...(isPosition ? [{key: 'inputs', label: translate('draw_set_tab_inputs'), children: inputsTab()}] : []),
        {key: 'style', label: translate(type === 'text' ? 'draw_set_tab_text' : 'draw_set_tab_style'), children: styleTab()},
        ...(TEXT_TYPES.includes(type) ? [{key: 'text', label: translate('draw_set_tab_text'), children: textTab()}] : []),
        ...(isPosition ? [] : [{key: 'coords', label: translate('draw_set_tab_coords'), children: coordinatesTab()}]),
        {key: 'visibility', label: translate('draw_set_tab_visibility'), children: visibilityTab()},
    ];

    const templateMenu: MenuProps = {
        items: [
            {key: 'save', label: translate('draw_set_template_save')},
            {key: 'reset', label: translate('draw_set_template_reset')},
        ],
        onClick: handleTemplate,
    };

    return (
        <Modal
            open
            title={translate(`draw_${type}`)}
            width={560}
            centered
            rootClassName={classes.root}
            onCancel={handleCancel}
            footer={(
                <div className={classes.footer}>
                    <Dropdown menu={templateMenu} trigger={['click']} placement='topLeft'>
                        <Button type='text'>{translate('draw_set_template')}</Button>
                    </Dropdown>
                    <span className={classes.actions}>
                        <Button onClick={handleCancel}>{translate('draw_set_cancel')}</Button>
                        <Button type='primary' onClick={handleOk}>{translate('draw_set_ok')}</Button>
                    </span>
                </div>
            )}
        >
            <div className={classes.body}>
                <Tabs size='small' defaultActiveKey={tabs.some((t) => t.key === 'text') && WRITE_FIRST.includes(type) ? 'text' : tabs[0].key} items={tabs}/>
            </div>
        </Modal>
    );
}

export default DrawingSettingsComponent;
