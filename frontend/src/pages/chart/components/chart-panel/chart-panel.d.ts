import {ITimeZone} from 'store/store';
import {IRegisterSync} from '../../helpers/chart-sync';
import {IChartRole, IIndicatorSettings} from '../../chart';

export interface IChartPanel {
    instrumentId: string;
    title: string;
    role: IChartRole;
    tf: string;
    timeZone: ITimeZone;
    registerSync: IRegisterSync;
    indicators?: IIndicatorSettings;   // main panel only: the indicator draws on the main chart
}
