import {IMascotAccessory, IMascotLook} from './mascot';

export interface IMascotAccessoryLayer {
    accessory: IMascotAccessory | null;
    layer: 'head' | 'body';
    look: IMascotLook;
    prefix: string;
}
