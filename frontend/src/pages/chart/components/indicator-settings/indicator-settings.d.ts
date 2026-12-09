import {IIndicatorModuleKey} from 'store/store';
import {IIndicatorParams} from '../../chart';

export interface IIndicatorSettingsModal {
    open: boolean;
    params: IIndicatorParams;
    sdTf: string;
    ssmtMode: string;
    onChange: (params: IIndicatorParams) => void;
    onSdTfChange: (tf: string) => void;
    onSsmtModeChange: (mode: string) => void;
    modules: IIndicatorModuleKey[];
    chartTf: string;
    onToggleModule: (module: IIndicatorModuleKey) => void;
    onReset: () => void;
    onClose: () => void;
    tab: string;                       // the open tab (the legend's gear opens its module's tab)
    onTabChange: (tab: string) => void;
}

// One input row. `key` 'sdTf' / 'ssmtMode' live in their own store fields (the indicator bar pills).
export type ISettingKey = keyof IIndicatorParams | 'sdTf' | 'ssmtMode';

export interface ISettingField {
    key: ISettingKey;
    label: string;                     // translation key
    kind: 'int' | 'float' | 'bool' | 'select' | 'color';
    min?: number;
    max?: number;
    step?: number;
    options?: {value: string; label: string; raw?: boolean}[];   // raw: label shown as is (not a translation key)
    when?: keyof IIndicatorParams;     // greyed out while this switch is off
    clearable?: boolean;               // colour: empty = follow the chart's candle colours
}

export interface ISettingTab {
    key: string;
    label: string;
    module: IIndicatorModuleKey;       // the tab's first row: Pine "... göstər"
    show: string;                      // translation key of that row
    fields: ISettingField[];
}
