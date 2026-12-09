import {IChartAppearance} from '../../helpers/drawings/drawings';
import {ITab} from './chart-settings.component';

export interface IChartSettings {
    open: boolean;
    appearance: IChartAppearance;
    onChange: (appearance: IChartAppearance) => void;
    onClose: () => void;
    initialTab?: ITab;   // the section to show on open (right-click on BUY / SELL › Settings: Trading)
}
