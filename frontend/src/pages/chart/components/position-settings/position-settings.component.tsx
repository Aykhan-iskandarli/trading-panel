import {KeyboardEvent, useCallback, useEffect, useState} from 'react';
import {InputNumber, Tooltip} from 'antd';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {IPositionSettings} from '../../helpers/drawings/drawings';
import {drawingPosition, formatMoney, formatQty, positionStats, savePositionDefaults} from '../../helpers/drawings/tools';
import {usePositionSettingsStyles} from './position-settings.style';
import {IPositionSettingsProps} from './position-settings';

type INumberKey = 'account' | 'risk' | 'lotSize';

// Long / short inputs in the drawing bar: account, risk (% or cash), lot size; qty follows from them.
function PositionSettingsComponent({drawing, onChange}: IPositionSettingsProps) {

    const translate = useLocalization();
    const classes = usePositionSettingsStyles();
    const settings = drawingPosition(drawing);
    const [draft, setDraft] = useState<IPositionSettings>(settings);

    useEffect(() => {
        setDraft(drawingPosition(drawing));
    }, [drawing.id, drawing.options]);   // eslint-disable-line react-hooks/exhaustive-deps

    const commit = useCallback(
        (next: IPositionSettings) => {
            savePositionDefaults(drawing.instrument, next);
            onChange({...drawing, options: {...drawing.options, ...next}});
        },
        [drawing, onChange],
    );

    const handleNumber = useCallback(
        (key: INumberKey) => (value: number | null) => {
            setDraft((d) => ({...d, [key]: value ?? 0}));
        },
        [],
    );

    // Saved when the field is left or Enter is pressed; an empty or zero value goes back.
    const handleCommit = useCallback(
        () => {
            const valid = draft.account > 0 && draft.risk > 0 && draft.lotSize > 0;
            if (!valid) {
                setDraft(settings);
                return;
            }
            if (draft.account !== settings.account || draft.risk !== settings.risk || draft.lotSize !== settings.lotSize) {
                commit(draft);
            }
        },
        [draft, settings, commit],
    );

    // Enter saves and leaves the field, so Delete / Ctrl+Z work on the drawing again
    // (the blur then finds nothing new to save).
    const handleEnter = useCallback(
        (e: KeyboardEvent<HTMLInputElement>) => {
            const input = e.currentTarget;
            handleCommit();
            setTimeout(() => input.blur(), 0);
        },
        [handleCommit],
    );

    const handleUnit = useCallback(
        (riskInCash: boolean) => () => {
            if (riskInCash === settings.riskInCash) {
                return;
            }
            // Keep the same money at risk when the unit flips.
            const cash = settings.riskInCash ? settings.risk : (settings.account * settings.risk) / 100;
            const risk = riskInCash ? Math.round(cash * 100) / 100 : Math.round((cash / settings.account) * 10000) / 100;
            commit({...settings, riskInCash, risk: risk > 0 ? risk : settings.risk});
        },
        [settings, commit],
    );

    const [entry, stop, target] = drawing.points;
    const stats = positionStats(drawing.type === 'long', entry.price, stop.price, target.price, settings, null);

    return (
        <>
            <Tooltip title={translate('draw_pos_account_hint')} mouseEnterDelay={0.5}>
                <label className={classes.field}>
                    {translate('draw_pos_account')}
                    <InputNumber size='small' className={classes.number} min={0} controls={false}
                                 value={draft.account} onChange={handleNumber('account')}
                                 onBlur={handleCommit} onPressEnter={handleEnter}/>
                </label>
            </Tooltip>
            <Tooltip title={translate('draw_pos_risk_hint')} mouseEnterDelay={0.5}>
                <label className={classes.field}>
                    {translate('draw_pos_risk')}
                    <InputNumber size='small' className={classes.small} min={0} controls={false}
                                 value={draft.risk} onChange={handleNumber('risk')}
                                 onBlur={handleCommit} onPressEnter={handleEnter}/>
                </label>
            </Tooltip>
            <span className={classes.unit} role='group' aria-label={translate('draw_pos_risk')}>
                <Tooltip title={translate('draw_pos_risk_percent')} mouseEnterDelay={0.4}>
                    <button type='button' aria-pressed={!settings.riskInCash} onClick={handleUnit(false)}
                            className={classNames(classes.unitButton, {[classes.unitActive]: !settings.riskInCash})}>%</button>
                </Tooltip>
                <Tooltip title={translate('draw_pos_risk_cash')} mouseEnterDelay={0.4}>
                    <button type='button' aria-pressed={settings.riskInCash} onClick={handleUnit(true)}
                            className={classNames(classes.unitButton, {[classes.unitActive]: settings.riskInCash})}>$</button>
                </Tooltip>
            </span>
            <Tooltip title={translate('draw_pos_lot_hint')} mouseEnterDelay={0.5}>
                <label className={classes.field}>
                    {translate('draw_pos_lot')}
                    <InputNumber size='small' className={classes.small} min={0} controls={false}
                                 value={draft.lotSize} onChange={handleNumber('lotSize')}
                                 onBlur={handleCommit} onPressEnter={handleEnter}/>
                </label>
            </Tooltip>
            <span className={classes.qty}>
                {translate('draw_pos_qty')}: {formatQty(stats.qty)} · {translate('draw_pos_risk')}: {formatMoney(stats.riskCash)}
            </span>
        </>
    );
}

export default PositionSettingsComponent;
