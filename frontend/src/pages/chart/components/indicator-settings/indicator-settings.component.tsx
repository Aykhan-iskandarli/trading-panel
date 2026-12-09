import {useCallback, useMemo} from 'react';
import {Button, Checkbox, ColorPicker, InputNumber, Modal, Select, Tabs} from 'antd';
import type {Color} from 'antd/es/color-picker';
import classNames from 'classnames';
import {TF_SECONDS} from 'core/configs/chart.config';
import useLocalization from 'assets/lang';
import {IIndicatorParams} from '../../chart';
import {useIndicatorSettingsStyles} from './indicator-settings.style';
import {IIndicatorSettingsModal, ISettingField, ISettingKey, ISettingTab} from './indicator-settings';

// Timeframe names as in the Pine dropdowns.
const TF_NAME: Record<string, string> = {
    M1: '1m', M3: '3m', M5: '5m', M15: '15m', M30: '30m', H1: '1H', H2: '2H', H4: '4H', D: '1D', W: '1W',
};
const tfOptions = (tfs: string[]) => tfs.map((tf) => (
    tf === 'chart' ? {value: tf, label: 'ind_tf_chart'} : {value: tf, label: TF_NAME[tf] ?? tf, raw: true}
));
const HTF_TFS = ['M15', 'M30', 'H1', 'H2', 'H4', 'D', 'W'];
const SMTF_TFS = ['M1', 'M3', 'M5', 'M15', 'M30', 'H1', 'H2', 'H4', 'D'];

// The TradingView "Settings" groups of zen-indicator.pine, for the ported modules.
const TABS: ISettingTab[] = [
    {
        key: 'sd', label: 'set_tab_sd', module: 'sd', show: 'set_show_sd', fields: [
            {key: 'sdTf', label: 'set_sd_tf', kind: 'select', options: tfOptions(['chart', ...HTF_TFS])},
            {key: 'sdNumCandles', label: 'set_sd_num', kind: 'int', min: 1, max: 10},
            {key: 'sdStartOffset', label: 'set_sd_offset', kind: 'int', min: 0, max: 300},
            {key: 'sdSpacing', label: 'set_sd_spacing', kind: 'int', min: 1, max: 30},
            {key: 'sdCandleWidth', label: 'set_sd_width', kind: 'int', min: 1, max: 10},
            {key: 'sdBullCandle', label: 'set_sd_bull_candle', kind: 'color', clearable: true},
            {key: 'sdBearCandle', label: 'set_sd_bear_candle', kind: 'color', clearable: true},
            {key: 'sdBullDot', label: 'set_sd_bull_dot', kind: 'color'},
            {key: 'sdBearDot', label: 'set_sd_bear_dot', kind: 'color'},
            {key: 'sdShowCur', label: 'set_sd_cur', kind: 'bool'},
            {key: 'sdTpLine', label: 'set_sd_tp', kind: 'bool'},
            {key: 'sdTpBars', label: 'set_sd_tp_bars', kind: 'int', min: 1, max: 200, when: 'sdTpLine'},
            {key: 'sdTpColor', label: 'set_sd_tp_color', kind: 'color', when: 'sdTpLine'},
            {key: 'sdExtra1On', label: 'set_sd_extra1', kind: 'bool'},
            {key: 'sdExtra1Tf', label: 'set_sd_extra1_tf', kind: 'select', options: tfOptions(HTF_TFS), when: 'sdExtra1On'},
            {key: 'sdExtra2On', label: 'set_sd_extra2', kind: 'bool'},
            {key: 'sdExtra2Tf', label: 'set_sd_extra2_tf', kind: 'select', options: tfOptions(HTF_TFS), when: 'sdExtra2On'},
            {key: 'heavyLookbackBars', label: 'set_heavy_lookback', kind: 'int', min: 100, max: 2000},
        ],
    },
    {
        key: 'smtf', label: 'set_tab_smtf', module: 'smt_fill', show: 'set_show_smtf', fields: [
            {key: 'smtfTf', label: 'set_tf', kind: 'select', options: tfOptions(['chart', ...SMTF_TFS])},
            {key: 'smtfMaxGaps', label: 'set_smtf_max_gaps', kind: 'int', min: 1, max: 200},
            {key: 'smtfBoxExtBars', label: 'set_smtf_ext', kind: 'int', min: 0, max: 50},
            {key: 'smtfBullColor', label: 'set_smtf_bull', kind: 'color'},
            {key: 'smtfBearColor', label: 'set_smtf_bear', kind: 'color'},
            {key: 'smtfLabelColor', label: 'set_smtf_label', kind: 'color'},
            {key: 'smtfCeLine', label: 'set_smtf_ce', kind: 'bool'},
            {key: 'smtfNoFvgAsDiv', label: 'set_smtf_no_fvg', kind: 'bool'},
            {key: 'smtfHideSub15', label: 'set_smtf_hide_sub15', kind: 'bool'},
            {key: 'smtfTf2On', label: 'set_smtf_tf2_on', kind: 'bool'},
            {key: 'smtfTf2', label: 'set_smtf_tf2', kind: 'select', options: tfOptions(SMTF_TFS), when: 'smtfTf2On'},
            {key: 'smtfShowTfTag', label: 'set_smtf_tag', kind: 'bool'},
            {key: 'smtfLookbackDays', label: 'set_smtf_days', kind: 'int', min: 1, max: 365},
        ],
    },
    {
        key: 'ssmt', label: 'set_tab_ssmt', module: 'ssmt', show: 'set_show_ssmt', fields: [
            {key: 'ssmtMode', label: 'set_ssmt_mode', kind: 'select', options: [
                {value: '90m', label: 'ind_ssmt_90m'}, {value: 'daily', label: 'ind_ssmt_daily'},
            ]},
            {key: 'ssmtSession', label: 'set_ssmt_session', kind: 'select', options: [
                {value: 'all', label: 'set_sess_all'}, {value: 'asia', label: 'set_sess_asia'},
                {value: 'london', label: 'set_sess_london'}, {value: 'ny_am', label: 'set_sess_ny_am'},
                {value: 'ny_pm', label: 'set_sess_ny_pm'},
            ]},
            {key: 'ssmtSymmetric', label: 'set_symmetric', kind: 'bool'},
            {key: 'ssmtMaxMarks', label: 'set_ssmt_max', kind: 'int', min: 5, max: 100},
            {key: 'ssmtQBoxes', label: 'set_ssmt_qboxes', kind: 'bool'},
            {key: 'ssmtBullColor', label: 'set_bull_color', kind: 'color'},
            {key: 'ssmtBearColor', label: 'set_bear_color', kind: 'color'},
        ],
    },
    {
        key: 'swing', label: 'set_tab_swing', module: 'smt_swing', show: 'set_show_swing', fields: [
            {key: 'smtLen', label: 'set_smt_len', kind: 'int', min: 2, max: 20},
            {key: 'smtBearColor', label: 'set_smt_bear', kind: 'color'},
            {key: 'smtBullColor', label: 'set_smt_bull', kind: 'color'},
            {key: 'smtSymmetric', label: 'set_symmetric', kind: 'bool'},
            {key: 'smtMinDist', label: 'set_smt_min', kind: 'int', min: 1, max: 100},
            {key: 'smtMaxDistL', label: 'set_smt_max_l', kind: 'int', min: 2, max: 200},
            {key: 'smtMaxDistH', label: 'set_smt_max_h', kind: 'int', min: 2, max: 200},
            {key: 'smtTolPct', label: 'set_smt_tol', kind: 'float', min: 0, max: 10, step: 0.01},
        ],
    },
];

// The ZEN indicator inputs, grouped like TradingView's Settings dialog. Changes apply at once.
function IndicatorSettingsComponent({
    open, params, sdTf, ssmtMode, modules, chartTf, onChange, onSdTfChange, onSsmtModeChange, onToggleModule, onReset, onClose, tab, onTabChange,
}: IIndicatorSettingsModal) {

    const translate = useLocalization();
    const classes = useIndicatorSettingsStyles();

    const valueOf = useCallback(
        (key: ISettingKey): string | number | boolean => {
            if (key === 'sdTf') {
                return sdTf;
            }
            if (key === 'ssmtMode') {
                return ssmtMode;
            }
            return params[key];
        },
        [params, sdTf, ssmtMode],
    );

    const set = useCallback(
        (key: ISettingKey, value: string | number | boolean) => {
            if (key === 'sdTf') {
                onSdTfChange(String(value));
            } else if (key === 'ssmtMode') {
                onSsmtModeChange(String(value));
            } else {
                onChange({...params, [key]: value} as IIndicatorParams);
            }
        },
        [params, onChange, onSdTfChange, onSsmtModeChange],
    );

    const control = useCallback(
        (field: ISettingField, disabled: boolean) => {
            const value = valueOf(field.key);
            switch (field.kind) {
                case 'int':
                case 'float':
                    return (
                        <InputNumber size='small' className={classes.number} value={Number(value)} disabled={disabled}
                                     min={field.min} max={field.max} step={field.step ?? 1}
                                     precision={field.kind === 'int' ? 0 : 2}
                                     onChange={(v) => {
                                         if (typeof v === 'number' && Number.isFinite(v)) {
                                             set(field.key, v);
                                         }
                                     }}/>
                    );
                case 'select':
                    return (
                        <Select size='small' className={classes.select} value={String(value)} disabled={disabled}
                                onChange={(v: string) => set(field.key, v)}
                                options={(field.options ?? []).map((o) => ({
                                    value: o.value, label: o.raw ? o.label : translate(o.label),
                                }))}/>
                    );
                default:
                    return (
                        <ColorPicker size='small' value={String(value) || undefined} disabled={disabled}
                                     allowClear={field.clearable}
                                     onClear={() => set(field.key, '')}
                                     onChangeComplete={(c: Color) => set(field.key, c.toHexString().slice(0, 7))}/>
                    );
            }
        },
        [valueOf, set, translate, classes],
    );

    // The chart timeframes a module does not draw on (as in the indicator).
    const hintOf = useCallback(
        (module: string): string | null => {
            const sec = TF_SECONDS[chartTf] ?? 0;
            if (module === 'smt_fill' && params.smtfHideSub15 && sec < 900) {
                return 'ind_smtf_sub15';
            }
            if (module === 'ssmt' && sec >= 3600) {
                return 'ind_ssmt_below_1h';
            }
            if (module === 'smt_swing' && !['M15', 'H1', 'H4', 'D'].includes(chartTf)) {
                return 'ind_smt_swing_tfs';
            }
            return null;
        },
        [chartTf, params.smtfHideSub15],
    );

    const items = useMemo(
        () => TABS.map((tab) => ({
            key: tab.key,
            label: translate(tab.label),
            children: (
                <div className={classes.list}>
                    <div className={classNames(classes.row, classes.rowMain)}>
                        <Checkbox className={classes.check} checked={modules.includes(tab.module)}
                                  onChange={() => onToggleModule(tab.module)}>
                            {translate(tab.show)}
                            {modules.includes(tab.module) && hintOf(tab.module)
                                ? <span className={classes.hint}>{translate(hintOf(tab.module) as string)}</span>
                                : null}
                        </Checkbox>
                    </div>
                    {tab.fields.map((field) => {
                        const disabled = field.when !== undefined && !params[field.when];
                        if (field.kind === 'bool') {
                            // TradingView: a checkbox with its label to the right.
                            return (
                                <div key={field.key} className={classes.row}>
                                    <Checkbox className={classes.check} checked={Boolean(valueOf(field.key))}
                                              onChange={(e) => set(field.key, e.target.checked)}>
                                        {translate(field.label)}
                                    </Checkbox>
                                </div>
                            );
                        }
                        return (
                            <div key={field.key} className={classNames(classes.row, {[classes.rowOff]: disabled})}>
                                <span className={classes.label}>{translate(field.label)}</span>
                                <span className={classes.control}>{control(field, disabled)}</span>
                            </div>
                        );
                    })}
                </div>
            ),
        })),
        [translate, classes, params, control, modules, onToggleModule, hintOf, valueOf, set],
    );

    return (
        <Modal open={open} onCancel={onClose} title='ZEN' width={500} centered rootClassName={classes.root}
               footer={(
                   <div className={classes.footer}>
                       <Button type='text' onClick={onReset}>{translate('ind_defaults')}</Button>
                       <Button type='primary' onClick={onClose}>{translate('draw_set_ok')}</Button>
                   </div>
               )}>
            <Tabs items={items} activeKey={tab} onChange={onTabChange}/>
        </Modal>
    );
}

export default IndicatorSettingsComponent;
