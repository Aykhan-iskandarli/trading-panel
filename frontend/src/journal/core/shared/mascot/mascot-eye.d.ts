import {IGaze, IMascotLook} from './mascot';

export interface IMascotEye {
    cx: number;
    cy: number;
    side: 'left' | 'right';
    look: IMascotLook;
    upperLid: number;
    lowerLid: number;
    blinking: boolean;
    gaze: IGaze;
    lashes: boolean;
}
