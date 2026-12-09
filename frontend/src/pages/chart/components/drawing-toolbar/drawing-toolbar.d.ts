import {ICursorMode, IDrawingTool} from '../../helpers/drawings/drawings';

export interface IDrawingToolbar {
    tool: IDrawingTool;
    magnet: boolean;
    hideAll: boolean;
    cursorMode: ICursorMode;
    lockAll: boolean;
    stayInDrawing: boolean;
    onToolChange: (tool: IDrawingTool) => void;
    onMagnetToggle: () => void;
    onHideAllToggle: () => void;
    onClearAll: () => void;
    onCursorMode: (mode: ICursorMode) => void;
    onLockAllToggle: () => void;
    onStayToggle: () => void;
    onRemoveIndicators: () => void;
}
