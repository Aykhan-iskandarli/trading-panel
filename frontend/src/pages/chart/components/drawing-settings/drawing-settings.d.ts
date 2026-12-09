import {ITimeZone} from 'store/store';
import {IDrawing, IDrawingDefaults} from '../../helpers/drawings/drawings';

export interface IDrawingSettings {
    drawing: IDrawing;                 // as it was when the window opened
    timeZone: ITimeZone;
    defaults: IDrawingDefaults;
    format: (price: number) => string;
    onPreview: (drawing: IDrawing) => void;
    onApply: (original: IDrawing, drawing: IDrawing) => void;
    onClose: () => void;
}
