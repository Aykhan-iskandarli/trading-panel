import {ReactNode} from 'react';

export interface ILeftMenu {
    isOpen: boolean;
    mobileOpen: boolean;
    onNavigate: () => void;
}

export interface IMenuItem {
    key: string;
    path: string;
    labelKey: string;
    icon: ReactNode;
}
