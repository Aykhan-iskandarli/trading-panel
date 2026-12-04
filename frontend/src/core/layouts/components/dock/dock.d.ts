import {ReactElement} from 'react';

export interface IDockItem {
    key: string;
    labelKey: string;
    icon: ReactElement;
    route?: string;      // no route = not built yet ("soon")
}
