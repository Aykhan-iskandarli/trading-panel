import {IMascotGender} from 'journal/core/shared/mascot/mascot';

export interface IBreathing {
    open: boolean;
    gender: IMascotGender;
    onClose: () => void;
}
