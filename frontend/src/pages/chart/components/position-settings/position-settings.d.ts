import {IDrawing} from '../../helpers/drawings/drawings';

export interface IPositionSettingsProps {
    drawing: IDrawing;
    onChange: (drawing: IDrawing) => void;
}
