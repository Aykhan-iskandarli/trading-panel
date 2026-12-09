import {IChartApi} from 'lightweight-charts';

export interface IChartNav {
    chart: IChartApi | null;
    visible: boolean;
    onReset: () => void;
}
