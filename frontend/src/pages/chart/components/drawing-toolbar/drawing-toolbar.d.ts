import {IDrawingTool} from '../../helpers/drawings/drawings';

export interface IDrawingToolbar {
    tool: IDrawingTool;
    magnet: boolean;
    hideAll: boolean;
    onToolChange: (tool: IDrawingTool) => void;
    onMagnetToggle: () => void;
    onHideAllToggle: () => void;
    onUndo: () => void;
    onClearAll: () => void;
    onOpenSettings: () => void;
}
