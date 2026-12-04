import {IIndicatorModuleKey} from 'store/store';
import PartnerModel from '../../models/partner.model';

export interface IIndicatorBar {
    modules: IIndicatorModuleKey[];
    sdTf: string;
    chartTf: string;
    partners: PartnerModel[];
    partnersOff: string[];
    onToggleModule: (module: IIndicatorModuleKey) => void;
    onSdTfChange: (tf: string) => void;
    onTogglePartner: (instrument: string) => void;
}
