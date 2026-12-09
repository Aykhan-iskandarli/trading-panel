import {ReactNode} from 'react';
import IndicatorSourceModel from '../../models/indicator-source.model';

export interface IIndicatorLegend {
    count: number;                        // indicators listed (shown on the folded button)
    children: ReactNode;
}

export interface ILegendValue {
    text: string;
    color: string;
}

export interface ILegendRow {
    title: string;
    values?: ILegendValue[];              // at the hovered bar
    hidden: boolean;
    alert?: boolean;                      // title in the warning colour
    tip?: ReactNode;                      // hover on the title
    refreshing?: boolean;
    tour?: string;                        // data-tour target
    onToggle: () => void;                 // the eye
    onSettings: () => void;               // the gear
    onRemove?: () => void;                // the cross
    onRefresh?: () => void;               // ZEN: take the latest version again
}

export interface IZenLegendRow {
    on: boolean;                          // any module switched on
    zen: IndicatorSourceModel | null;     // the ZEN version taken over from Jarvis
    refreshing: boolean;
    onToggle: () => void;
    onSettings: () => void;
    onRefresh: () => void;
    onRemove: () => void;                 // the cross: ZEN off the chart
}
