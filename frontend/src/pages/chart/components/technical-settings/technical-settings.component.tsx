import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Button, Checkbox, ColorPicker, InputNumber, Modal, Select, Tabs} from 'antd';
import type {Color} from 'antd/es/color-picker';
import {ITechnical} from 'store/store';
import useLocalization from 'assets/lang';
import {IInputDef, IInputValue, TECHNICAL_BY_ID, defaultInputs} from '../../helpers/technicals/catalog';
import {useIndicatorSettingsStyles} from '../indicator-settings/indicator-settings.style';
import {ITechnicalSettings} from './technical-settings';

// TradingView's settings of a built-in indicator: Inputs and Style; changes show at once, Cancel undoes them.
function TechnicalSettingsComponent({technical, onChange, onClose, symbols}: ITechnicalSettings) {

    const translate = useLocalization();
    const classes = useIndicatorSettingsStyles();
    const def = technical ? TECHNICAL_BY_ID.get(technical.type) ?? null : null;
    const originalRef = useRef<ITechnical | null>(null);
    const [tab, setTab] = useState('inputs');

    // What it was when the window opened: Cancel puts it back.
    useEffect(() => {
        originalRef.current = technical;
        setTab(def?.inputs.length ? 'inputs' : 'style');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [technical?.id]);

    const setInput = useCallback((key: string, value: IInputValue) => {
        if (technical) {
            onChange({...technical, inputs: {...technical.inputs, [key]: value}});
        }
    }, [technical, onChange]);

    const setStyle = useCallback((key: string, patch: Partial<{color: string; visible: boolean}>) => {
        if (!technical || !def) {
            return;
        }
        const plot = def.plots.find((p) => p.key === key);
        const current = technical.styles[key] ?? {color: plot?.color ?? '#2962FF', visible: true};
        onChange({...technical, styles: {...technical.styles, [key]: {...current, ...patch}}});
    }, [technical, def, onChange]);

    const handleDefaults = useCallback(() => {
        if (technical && def) {
            onChange({...technical, inputs: defaultInputs(def), styles: {}});
        }
    }, [technical, def, onChange]);

    const handleCancel = useCallback(() => {
        if (originalRef.current) {
            onChange(originalRef.current);
        }
        onClose();
    }, [onChange, onClose]);

    const input = useCallback((field: IInputDef) => {
        const value = technical?.inputs[field.key] ?? field.default;
        if (field.type === 'symbol') {
            return (
                <Select size='small' className={classes.select} value={String(value)} showSearch optionFilterProp='label'
                        onChange={(v: string) => setInput(field.key, v)} options={symbols} popupMatchSelectWidth={false}/>
            );
        }
        if (field.type === 'bool') {
            return <Checkbox checked={value === 'Yes'} onChange={(e) => setInput(field.key, e.target.checked ? 'Yes' : 'No')}/>;
        }
        if (field.type === 'source' || field.type === 'select') {
            return (
                <Select size='small' className={classes.select} value={String(value)}
                        onChange={(v: string) => setInput(field.key, v)}
                        options={(field.options ?? []).map((o) => ({value: o, label: o}))}/>
            );
        }
        return (
            <InputNumber size='small' className={classes.number} value={Number(value)} min={field.min} step={field.step ?? 1}
                         precision={field.type === 'int' ? 0 : 2}
                         onChange={(v) => {
                             if (typeof v === 'number' && Number.isFinite(v)) {
                                 setInput(field.key, v);
                             }
                         }}/>
        );
    }, [technical, classes, setInput, symbols]);

    const items = useMemo(() => {
        if (!def || !technical) {
            return [];
        }
        return [
            ...(def.inputs.length ? [{
                key: 'inputs',
                label: translate('tset_inputs'),
                children: (
                    <div className={classes.list}>
                        {def.inputs.map((field) => (
                            <div key={field.key} className={classes.row}>
                                <span className={classes.label}>{field.label}</span>
                                <span className={classes.control}>{input(field)}</span>
                            </div>
                        ))}
                    </div>
                ),
            }] : []),
            {
                key: 'style',
                label: translate('tset_style'),
                children: (
                    <div className={classes.list}>
                        {(def.fills ?? []).map((fd) => {
                            const style = technical.styles[`fill:${fd.key}`];
                            return (
                                <div key={`fill:${fd.key}`} className={classes.row}>
                                    <Checkbox checked={style?.visible ?? true}
                                              onChange={(e) => setStyle(`fill:${fd.key}`, {visible: e.target.checked, color: style?.color ?? fd.color})}>
                                        {fd.label}
                                    </Checkbox>
                                    <ColorPicker size='small' value={style?.color ?? fd.color}
                                                 onChangeComplete={(c: Color) => setStyle(`fill:${fd.key}`, {color: c.toRgbString()})}/>
                                </div>
                            );
                        })}
                        {def.plots.map((plot) => {
                            const style = technical.styles[plot.key];
                            return (
                                <div key={plot.key} className={classes.row}>
                                    <Checkbox checked={style?.visible ?? true}
                                              onChange={(e) => setStyle(plot.key, {visible: e.target.checked})}>
                                        {plot.label}
                                    </Checkbox>
                                    <ColorPicker size='small' value={style?.color ?? plot.color}
                                                 onChangeComplete={(c: Color) => setStyle(plot.key, {color: plot.kind === 'profile' ? c.toRgbString() : c.toHexString().slice(0, 7)})}/>
                                </div>
                            );
                        })}
                    </div>
                ),
            },
        ];
    }, [def, technical, translate, classes, input, setStyle]);

    return (
        <Modal open={!!technical && !!def} onCancel={handleCancel} title={def?.name ?? ''} width={460}
               centered rootClassName={classes.root}
               footer={(
                   <div className={classes.footer}>
                       <Button type='text' onClick={handleDefaults}>{translate('ind_defaults')}</Button>
                       <span className={classes.actions}>
                           <Button onClick={handleCancel}>{translate('draw_set_cancel')}</Button>
                           <Button type='primary' onClick={onClose}>{translate('draw_set_ok')}</Button>
                       </span>
                   </div>
               )}>
            <Tabs items={items} activeKey={tab} onChange={setTab}/>
        </Modal>
    );
}

export default TechnicalSettingsComponent;
