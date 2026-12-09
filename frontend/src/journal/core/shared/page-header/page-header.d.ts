import {ReactNode} from 'react';

export interface IPageHeader {
    title: string;
    subtitle?: string;
    icon?: ReactNode;
    badge?: string;
    extra?: ReactNode;
}
