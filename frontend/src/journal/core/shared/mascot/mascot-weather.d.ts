import {IMascotWeather} from './mascot';

export interface IMascotWeatherLayer {
    weather: IMascotWeather | null;
    layer: 'back' | 'front';
    prefix: string;
}
