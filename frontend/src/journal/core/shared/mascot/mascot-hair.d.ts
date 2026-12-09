import {IMascotGender, IMascotLook} from './mascot';

export interface IMascotHair {
    gender: IMascotGender;
    layer: 'back' | 'front';
    look: IMascotLook;
}
