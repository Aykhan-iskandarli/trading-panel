import {ChangeEvent, ReactNode, useCallback, useEffect, useRef, useState} from 'react';
import {Button, Checkbox, ColorPicker, Dropdown, Input, InputNumber, Modal, Select} from 'antd';
import type {Color} from 'antd/es/color-picker';
import type {MenuProps} from 'antd';
import {useDispatch} from 'react-redux';
import classNames from 'classnames';
import {useStore} from 'store/store.config';
import {setTimeZone} from 'store/store.reducer';
import {ITimeZone} from 'store/store';
import colors from 'assets/styles/abstracts/color';
import useLocalization from 'assets/lang';
import CandlesIcon from 'assets/images/icons/candles.icon';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import {DEFAULT_APPEARANCE} from 'core/configs/chart.config';
import {IChartAppearance} from '../../helpers/drawings/drawings';
import {parseLevels} from '../../helpers/drawings/tools';
import {useChartSettingsStyles} from './chart-settings.style';
import {IChartSettings} from './chart-settings';

// Footer Template menu: candle colour sets, as TradingView keeps its looks under Template.
const CANDLES: {key: string; up: string; down: string}[] = [
    {key: 'chart_candles_tv', up: '#089981', down: '#f23645'},
    {key: 'chart_candles_classic', up: '#26a69a', down: '#ef5350'},
    {key: 'chart_candles_blue', up: '#2962ff', down: '#e91e63'},
    {key: 'chart_candles_mono', up: '#e0e3eb', down: '#5d606b'},
];
const PRESETS = ['#000000', '#131722', '#1e222d', '#2a2e39', '#ffffff', '#089981', '#f23645', '#2962ff', '#ff9800', '#9598a1'];

// Our own outline icons for the section list (28px box, 1px lines), in the manner of TradingView's.
const svg = (children: ReactNode) => (
    <svg width='28' height='28' viewBox='0 0 28 28' fill='none' stroke='currentColor' strokeWidth='1' aria-hidden='true'>
        {children}
    </svg>
);
const STATUS_ICON = svg(<path d='M6.5 8.5h15M6.5 13.5h15M6.5 18.5h9'/>);
const SCALES_ICON = svg(<path d='M7.5 5.5v15h15M7.5 9.5h-2M7.5 14.5h-2M11.5 20.5v2M17.5 20.5v2M10 17l4-5 3 3 4.5-6'/>);
const TRADING_ICON = svg(<path d='M4.5 19.5l6-6 4 4 9-9M17.5 8.5h6v6'/>);
const CANVAS_ICON = svg(<path d='M18.5 5.5l4 4-11 11h-4v-4zM16 8l4 4'/>);

export type ITab = 'symbol' | 'status' | 'scales' | 'canvas' | 'trading' | 'drawings';
const TABS: {key: ITab; label: string; icon: ReactNode}[] = [
    {key: 'symbol', label: 'chart_tab_symbol', icon: <CandlesIcon size={22} stroke={1.1}/>},
    {key: 'status', label: 'chart_tab_status', icon: STATUS_ICON},
    {key: 'scales', label: 'chart_tab_scales', icon: SCALES_ICON},
    {key: 'canvas', label: 'chart_tab_canvas', icon: CANVAS_ICON},
    {key: 'trading', label: 'chart_tab_trading', icon: TRADING_ICON},
    {key: 'drawings', label: 'chart_tab_drawings', icon: <DrawingToolIcon name='fib' size={28} stroke={1}/>},
];

// TradingView's Body / Borders / Wick rows: a switch and the rising / falling colour each.
type IColorKey = 'upColor' | 'downColor' | 'borderUpColor' | 'borderDownColor' | 'wickUpColor' | 'wickDownColor';
const CANDLE_PARTS: {label: string; show: 'showBody' | 'showBorders' | 'showWick'; up: IColorKey; down: IColorKey}[] = [
    {label: 'chart_body', show: 'showBody', up: 'upColor', down: 'downColor'},
    {label: 'chart_borders', show: 'showBorders', up: 'borderUpColor', down: 'borderDownColor'},
    {label: 'chart_wick', show: 'showWick', up: 'wickUpColor', down: 'wickDownColor'},
];
type IFlag = 'legendTitle' | 'legendOhlc' | 'legendChange' | 'legendVolume' | 'legendIndicators'
    | 'lastPriceLabel' | 'lastPriceLine' | 'countdown' | 'watermark' | 'buySellButtons' | 'positionsOrders' | 'symbolLabel' | 'weekdayLabels';
const PRECISIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const ZONES: {value: ITimeZone; label: string}[] = [
    {value: 'America/New_York', label: 'tz_ny'},
    {value: 'Asia/Baku', label: 'tz_baku'},
    {value: 'UTC', label: 'tz_utc'},
];
const LINE_STYLES: {value: number; label: string; dash: string}[] = [
    {value: 0, label: 'chart_line_solid', dash: ''},
    {value: 1, label: 'chart_line_dotted', dash: '1 2'},
    {value: 2, label: 'chart_line_dashed', dash: '3 3'},
    {value: 3, label: 'chart_line_large_dashed', dash: '6 4'},
];
const FONT_SIZES = [10, 11, 12, 13, 14, 16];

// TradingView's chart Settings window: sections on the left, label / control rows on the right.
// Changes apply at once; Cancel and the close cross put back what was there on open.
function ChartSettingsComponent({open, appearance, onChange, onClose, initialTab}: IChartSettings) {

    const translate = useLocalization();
    const classes = useChartSettingsStyles();
    const dispatch = useDispatch();
    const timeZone = useStore('timeZone');
    const [tab, setTab] = useState<ITab>('symbol');
    const [levels, setLevels] = useState(appearance.fibLevels.join(', '));
    const [gannLevels, setGannLevels] = useState(appearance.gann.levels.join(', '));
    const opened = useRef({appearance, timeZone});

    useEffect(() => {
        setLevels(appearance.fibLevels.join(', '));
        setGannLevels(appearance.gann.levels.join(', '));
    }, [appearance.fibLevels, appearance.gann.levels, open]);

    useEffect(() => {
        if (open) {
            opened.current = {appearance, timeZone};
            if (initialTab) {
                setTab(initialTab);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const set = useCallback(
        (patch: Partial<IChartAppearance>) => {
            onChange({...appearance, ...patch});
        },
        [appearance, onChange],
    );

    const handleCancel = useCallback(
        () => {
            onChange(opened.current.appearance);
            dispatch(setTimeZone(opened.current.timeZone));
            onClose();
        },
        [onChange, onClose, dispatch],
    );

    const handleTimeZone = useCallback(
        (value: ITimeZone) => {
            dispatch(setTimeZone(value));
        },
        [dispatch],
    );

    const commitLevels = useCallback(
        () => {
            const parsed = parseLevels(levels);
            if (parsed) {
                set({fibLevels: parsed});
            } else {
                setLevels(appearance.fibLevels.join(', '));
            }
        },
        [levels, set, appearance.fibLevels],
    );

    const commitGannLevels = useCallback(
        () => {
            const parsed = parseLevels(gannLevels);
            if (parsed) {
                set({gann: {...appearance.gann, levels: parsed}});
            } else {
                setGannLevels(appearance.gann.levels.join(', '));
            }
        },
        [gannLevels, set, appearance.gann],
    );

    const handleTemplate = useCallback<NonNullable<MenuProps['onClick']>>(
        ({key}) => {
            if (key === 'defaults') {
                onChange(DEFAULT_APPEARANCE);
                return;
            }
            const theme = CANDLES.find((c) => c.key === key);
            if (theme) {
                set({upColor: theme.up, downColor: theme.down, borderUpColor: theme.up, borderDownColor: theme.down,
                    wickUpColor: theme.up, wickDownColor: theme.down});
            }
        },
        [set, onChange],
    );

    const templateMenu: MenuProps = {
        items: [
            ...CANDLES.map((c) => ({key: c.key, label: translate(c.key)})),
            {type: 'divider' as const},
            {key: 'defaults', label: translate('chart_apply_defaults')},
        ],
        onClick: handleTemplate,
    };

    const swatch = (value: string, onPick: (hex: string) => void, label: string, disabled = false) => (
        <ColorPicker value={value} disabled={disabled} aria-label={label} presets={[{label, colors: PRESETS}]}
                     onChangeComplete={(c: Color) => onPick(c.toHexString())}/>
    );
    const check = (key: IFlag, label: string) => (
        <div key={key} className={classes.row}>
            <Checkbox checked={appearance[key]} onChange={(e) => set({[key]: e.target.checked})}>{label}</Checkbox>
        </div>
    );
    const row = (label: ReactNode, control: ReactNode) => (
        <div className={classes.row}>
            <span className={classes.label}>{label}</span>
            <span className={classes.control}>{control}</span>
        </div>
    );
    const heading = (key: string) => <span className={classes.heading}>{translate(key)}</span>;
    const background = appearance.background === 'default' ? colors.surface : appearance.background;

    const pages: Record<ITab, ReactNode> = {
        symbol: (
            <>
                {heading('chart_candles')}
                {CANDLE_PARTS.map((p) => (
                    <div key={p.label} className={classes.row}>
                        <Checkbox checked={appearance[p.show]} onChange={(e) => set({[p.show]: e.target.checked})}>
                            {translate(p.label)}
                        </Checkbox>
                        <span className={classes.control}>
                            {swatch(appearance[p.up], (hex) => set({[p.up]: hex}), `${translate(p.label)} ${translate('chart_candle_up')}`,
                                !appearance[p.show])}
                            {swatch(appearance[p.down], (hex) => set({[p.down]: hex}), `${translate(p.label)} ${translate('chart_candle_down')}`,
                                !appearance[p.show])}
                        </span>
                    </div>
                ))}
                {heading('chart_sec_data')}
                {row(translate('chart_precision'), (
                    <Select className={classes.select} value={appearance.precision ?? -1}
                            onChange={(value: number) => set({precision: value < 0 ? null : value})}
                            options={[
                                {value: -1, label: translate('chart_precision_default')},
                                ...PRECISIONS.map((p) => ({value: p, label: p ? `1/${10 ** p}` : '1'})),
                            ]}/>
                ))}
                {row(translate('chart_timezone'), (
                    <Select className={classes.select} value={timeZone} onChange={handleTimeZone}
                            options={ZONES.map((z) => ({value: z.value, label: translate(z.label)}))}/>
                ))}
            </>
        ),
        status: (
            <>
                {heading('chart_sec_symbol')}
                {check('legendTitle', translate('chart_legend_title'))}
                {check('legendOhlc', translate('chart_legend_ohlc'))}
                {check('legendChange', translate('chart_legend_change'))}
                {check('legendVolume', translate('chart_legend_volume'))}
                {heading('chart_sec_indicators')}
                {check('legendIndicators', translate('chart_legend_indicators'))}
            </>
        ),
        scales: (
            <>
                {heading('chart_sec_price_scale')}
                {check('lastPriceLabel', translate('chart_last_label'))}
                {check('lastPriceLine', translate('chart_last_line'))}
                {check('countdown', translate('chart_countdown'))}
                {check('symbolLabel', translate('chart_symbol_label'))}
                {heading('chart_sec_time_scale')}
                {check('weekdayLabels', translate('chart_weekday_labels'))}
                {row(translate('chart_hours_format'), (
                    <Select className={classes.select} value={appearance.hour12 ? 12 : 24}
                            onChange={(value: number) => set({hour12: value === 12})}
                            options={[{value: 24, label: '24' + translate('chart_hours')}, {value: 12, label: '12' + translate('chart_hours')}]}/>
                ))}
            </>
        ),
        canvas: (
            <>
                {heading('chart_sec_basic')}
                {row(translate('chart_background'), (
                    <>
                        <Select className={classes.select} value={appearance.bgType}
                                onChange={(value: 'solid' | 'gradient') => set({bgType: value})}
                                options={[
                                    {value: 'solid', label: translate('chart_bg_solid')},
                                    {value: 'gradient', label: translate('chart_bg_gradient')},
                                ]}/>
                        {swatch(background, (hex) => set({background: hex}), translate('chart_background'))}
                        {appearance.bgType === 'gradient'
                            ? swatch(appearance.background2, (hex) => set({background2: hex}), translate('chart_background'))
                            : null}
                    </>
                ))}
                {row((
                    <Checkbox checked={appearance.vertGrid}
                              onChange={(e) => set({vertGrid: e.target.checked, grid: e.target.checked || appearance.horzGrid})}>
                        {translate('chart_vgrid')}
                    </Checkbox>
                ), swatch(appearance.vertGridColor, (hex) => set({vertGridColor: hex}), translate('chart_vgrid'), !appearance.vertGrid))}
                {row((
                    <Checkbox checked={appearance.horzGrid}
                              onChange={(e) => set({horzGrid: e.target.checked, grid: e.target.checked || appearance.vertGrid})}>
                        {translate('chart_hgrid')}
                    </Checkbox>
                ), swatch(appearance.horzGridColor, (hex) => set({horzGridColor: hex}), translate('chart_hgrid'), !appearance.horzGrid))}
                {row(translate('chart_cursor'), (
                    <>
                        {swatch(appearance.crosshairColor, (hex) => set({crosshairColor: hex}), translate('chart_cursor'))}
                        <Select className={classes.lineSelect} value={appearance.crosshairStyle}
                                onChange={(value: number) => set({crosshairStyle: value})}
                                options={LINE_STYLES.map((s) => ({
                                    value: s.value,
                                    label: (
                                        <svg width='44' height='10' role='img' aria-label={translate(s.label)}>
                                            <line x1='0' y1='5' x2='44' y2='5' stroke='currentColor' strokeWidth='1.5'
                                                  strokeDasharray={s.dash || undefined}/>
                                        </svg>
                                    ),
                                }))}/>
                    </>
                ))}
                {check('watermark', translate('chart_watermark'))}
                {heading('chart_sec_scales')}
                {row(translate('chart_scale_text'), (
                    <>
                        {swatch(appearance.scaleTextColor, (hex) => set({scaleTextColor: hex}), translate('chart_scale_text'))}
                        <Select className={classes.sizeSelect} value={appearance.scaleFontSize}
                                onChange={(value: number) => set({scaleFontSize: value})}
                                options={FONT_SIZES.map((s) => ({value: s, label: String(s)}))}/>
                    </>
                ))}
                {row(translate('chart_scale_lines'),
                    swatch(appearance.scaleLineColor, (hex) => set({scaleLineColor: hex}), translate('chart_scale_lines')))}
                {heading('chart_sec_buttons')}
                {row(translate('chart_nav_buttons'), (
                    <Select className={classes.select} value={appearance.navButtons}
                            onChange={(value: IChartAppearance['navButtons']) => set({navButtons: value})}
                            options={[
                                {value: 'hover', label: translate('chart_visible_hover')},
                                {value: 'always', label: translate('chart_visible_always')},
                                {value: 'hidden', label: translate('chart_visible_hidden')},
                            ]}/>
                ))}
                {heading('chart_sec_margins')}
                {row(translate('chart_margin_top'), (
                    <InputNumber className={classes.select} min={0} max={40} value={appearance.marginTop} addonAfter='%'
                                 onChange={(value) => set({marginTop: value ?? 0})}/>
                ))}
                {row(translate('chart_margin_bottom'), (
                    <InputNumber className={classes.select} min={0} max={40} value={appearance.marginBottom} addonAfter='%'
                                 onChange={(value) => set({marginBottom: value ?? 0})}/>
                ))}
            </>
        ),
        trading: (
            <>
                {heading('chart_trading_general')}
                {check('buySellButtons', translate('chart_buy_sell_buttons'))}
                <span className={classes.hint}>{translate('chart_buy_sell_hint')}</span>
                {heading('chart_trading_appearance')}
                {check('positionsOrders', translate('chart_positions_orders'))}
                <span className={classes.hint}>{translate('chart_positions_orders_hint')}</span>
            </>
        ),
        drawings: (
            <>
                {heading('draw_fib')}
                <Input value={levels} onChange={(e: ChangeEvent<HTMLInputElement>) => setLevels(e.target.value)}
                       onBlur={commitLevels} onPressEnter={commitLevels} aria-label={translate('draw_fib_levels')}/>
                <span className={classes.hint}>{translate('chart_fib_hint')}</span>
                {heading('draw_gann')}
                <Input value={gannLevels} onChange={(e: ChangeEvent<HTMLInputElement>) => setGannLevels(e.target.value)}
                       onBlur={commitGannLevels} onPressEnter={commitGannLevels} aria-label={translate('draw_gann_levels')}/>
                {(['timeLevels', 'background', 'angles'] as const).map((key) => (
                    <div key={key} className={classes.row}>
                        <Checkbox checked={appearance.gann[key]} onChange={(e) => set({gann: {...appearance.gann, [key]: e.target.checked}})}>
                            {translate(`draw_gann_${key}`)}
                        </Checkbox>
                    </div>
                ))}
                <span className={classes.hint}>{translate('chart_gann_hint')}</span>
            </>
        ),
    };

    return (
        <Modal open={open} onCancel={handleCancel} title={translate('chart_settings')} width={750} centered
               rootClassName={classes.root}
               footer={(
                   <div className={classes.footer}>
                       <Dropdown menu={templateMenu} trigger={['click']} placement='topLeft'>
                           <Button type='text' className={classes.template}>
                               {translate('draw_set_template')}
                               <ChevronDownIcon size={16}/>
                           </Button>
                       </Dropdown>
                       <span className={classes.actions}>
                           <Button onClick={handleCancel}>{translate('draw_set_cancel')}</Button>
                           <Button type='primary' onClick={onClose}>{translate('draw_set_ok')}</Button>
                       </span>
                   </div>
               )}>
            <div className={classes.layout}>
                <nav className={classes.nav} aria-label={translate('chart_settings')}>
                    {TABS.map((t) => (
                        <button key={t.key} type='button' aria-current={tab === t.key ? 'page' : undefined}
                                className={classNames(classes.navItem, {[classes.navItemOn]: tab === t.key})}
                                onClick={() => setTab(t.key)}>
                            {t.icon}
                            {translate(t.label)}
                        </button>
                    ))}
                </nav>
                <div className={classes.page}>{pages[tab]}</div>
            </div>
        </Modal>
    );
}

export default ChartSettingsComponent;
