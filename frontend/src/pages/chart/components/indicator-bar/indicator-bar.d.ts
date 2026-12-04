import {IIndicatorModuleKey} from 'store/store';
import PartnerModel from '../../models/partner.model';

export interface IIndicatorBar {
    modules: IIndicatorModuleKey[];
    sdTf: string;
    ssmtMode: string;
    chartTf: string;
    partners: PartnerModel[];
    partnersOff: string[];
    onToggleModule: (module: IIndicatorModuleKey) => void;
    onSdTfChange: (tf: string) => void;
    onSsmtModeChange: (mode: string) => void;
    onTogglePartner: (instrument: string) => void;
}
