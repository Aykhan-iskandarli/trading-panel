import {IDrawing} from '../../helpers/drawings/drawings';

export interface IDrawingEditor {
    drawing: IDrawing;
    onChange: (drawing: IDrawing) => void;
    onRemove: (id: string) => void;
}
