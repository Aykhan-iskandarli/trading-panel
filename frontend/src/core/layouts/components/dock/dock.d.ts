import {ReactElement} from 'react';
import {IFeature} from 'core/auth/access.model';

export interface IDockItem {
    key: string;
    labelKey: string;
    icon: ReactElement;
    route?: string;      // no route = not built yet ("soon")
    feature?: IFeature;  // hidden for members unless an admin opened it
}
