import {ChangeEvent, useCallback, useEffect, useState} from 'react';
import {Button, ColorPicker, Input, Modal, Switch} from 'antd';
import type {Color} from 'antd/es/color-picker';
import classNames from 'classnames';
import colors from 'assets/styles/abstracts/color';
import useLocalization from 'assets/lang';
import {DEFAULT_APPEARANCE} from 'core/configs/chart.config';
import {parseLevels} from '../../helpers/drawings/tools';
import {useChartSettingsStyles} from './chart-settings.style';
import {IChartSettings} from './chart-settings';

const BACKGROUNDS: {key: string; value: string; swatch: string}[] = [
    {key: 'chart_bg_default', value: 'default', swatch: colors.surface},
    {key: 'chart_bg_tv', value: '#131722', swatch: '#131722'},
    {key: 'chart_bg_black', value: '#000000', swatch: '#000000'},
    {key: 'chart_bg_navy', value: '#0b1020', swatch: '#0b1020'},
    {key: 'chart_bg_light', value: '#ffffff', swatch: '#ffffff'},
];

const CANDLES: {key: string; up: string; down: string}[] = [
    {key: 'chart_candles_default', up: colors.bull, down: colors.bear},
    {key: 'chart_candles_tv', up: '#089981', down: '#f23645'},
    {key: 'chart_candles_classic', up: '#26a69a', down: '#ef5350'},
    {key: 'chart_candles_blue', up: '#2962ff', down: '#e91e63'},
    {key: 'chart_candles_mono', up: '#e0e3eb', down: '#5d606b'},
];

// Chart look: background, candle colours, grid, and the levels new Fibonacci drawings start with.
function ChartSettingsComponent({open, appearance, onChange, onClose}: IChartSettings) {

    const translate = useLocalization();
    const classes = useChartSettingsStyles();
    const [levels, setLevels] = useState(appearance.fibLevels.join(', '));
    const [gannLevels, setGannLevels] = useState(appearance.gann.levels.join(', '));

    useEffect(() => {
        setLevels(appearance.fibLevels.join(', '));
        setGannLevels(appearance.gann.levels.join(', '));
    }, [appearance.fibLevels, appearance.gann.levels, open]);

    const set = useCallback(
        (patch: Partial<typeof appearance>) => {
            onChange({...appearance, ...patch});
        },
        [appearance, onChange],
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

    return (
        <Modal open={open} onCancel={onClose} title={translate('chart_settings')} width={520}
               footer={[
                   <Button key='reset' onClick={() => onChange(DEFAULT_APPEARANCE)}>{translate('chart_reset')}</Button>,
                   <Button key='ok' type='primary' onClick={onClose}>{translate('chart_done')}</Button>,
               ]}>
            <section className={classes.section}>
                <span className={classes.heading}>{translate('chart_background')}</span>
                <div className={classes.row}>
                    {BACKGROUNDS.map((b) => (
                        <button key={b.value} type='button'
                                className={classNames(classes.preset, {[classes.presetActive]: appearance.background === b.value})}
                                onClick={() => set({background: b.value})}>
                            <span className={classes.chip} style={{background: b.swatch}}/>
                            {translate(b.key)}
                        </button>
                    ))}
                    <ColorPicker size='small' value={appearance.background === 'default' ? colors.surface : appearance.background}
                                 onChangeComplete={(c: Color) => set({background: c.toHexString()})}/>
                </div>
                <div className={classes.row}>
                    <span className={classes.label}>{translate('chart_grid')}</span>
                    <Switch size='small' checked={appearance.grid} onChange={(grid) => set({grid})}/>
                </div>
            </section>
            <section className={classes.section}>
                <span className={classes.heading}>{translate('chart_candles')}</span>
                <div className={classes.row}>
                    {CANDLES.map((c) => (
                        <button key={c.key} type='button'
                                className={classNames(classes.preset, {
                                    [classes.presetActive]: appearance.upColor === c.up && appearance.downColor === c.down,
                                })}
                                onClick={() => set({upColor: c.up, downColor: c.down})}>
                            <span className={classes.chip} style={{background: c.up}}/>
                            <span className={classes.chip} style={{background: c.down}}/>
                            {translate(c.key)}
                        </button>
                    ))}
                </div>
                <div className={classes.row}>
                    <span className={classes.label}>{translate('chart_candle_up')}</span>
                    <ColorPicker size='small' value={appearance.upColor} showText
                                 onChangeComplete={(c: Color) => set({upColor: c.toHexString()})}/>
                    <span className={classes.label}>{translate('chart_candle_down')}</span>
                    <ColorPicker size='small' value={appearance.downColor} showText
                                 onChangeComplete={(c: Color) => set({downColor: c.toHexString()})}/>
                </div>
            </section>
            <section className={classes.section}>
                <span className={classes.heading}>{translate('draw_fib')}</span>
                <Input value={levels} onChange={(e: ChangeEvent<HTMLInputElement>) => setLevels(e.target.value)}
                       onBlur={commitLevels} onPressEnter={commitLevels} aria-label={translate('draw_fib_levels')}/>
                <span className={classes.hint}>{translate('chart_fib_hint')}</span>
            </section>
            <section className={classes.section}>
                <span className={classes.heading}>{translate('draw_gann')}</span>
                <Input value={gannLevels} onChange={(e: ChangeEvent<HTMLInputElement>) => setGannLevels(e.target.value)}
                       onBlur={commitGannLevels} onPressEnter={commitGannLevels} aria-label={translate('draw_gann_levels')}/>
                <div className={classes.row}>
                    {(['timeLevels', 'background', 'angles'] as const).map((key) => (
                        <span key={key} className={classes.row}>
                            <Switch size='small' checked={appearance.gann[key]}
                                    onChange={(on) => set({gann: {...appearance.gann, [key]: on}})}/>
                            <span className={classes.hint}>{translate(`draw_gann_${key}`)}</span>
                        </span>
                    ))}
                </div>
                <span className={classes.hint}>{translate('chart_gann_hint')}</span>
            </section>
        </Modal>
    );
}

export default ChartSettingsComponent;
