import {ReactNode} from 'react';
import {IFeature} from 'core/auth/access.model';

export interface IFeatureRoute {
    feature: IFeature;
    children: ReactNode;
}
