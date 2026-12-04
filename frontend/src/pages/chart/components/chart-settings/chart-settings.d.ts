import {IChartAppearance} from '../../helpers/drawings/drawings';

export interface IChartSettings {
    open: boolean;
    appearance: IChartAppearance;
    onChange: (appearance: IChartAppearance) => void;
    onClose: () => void;
}
