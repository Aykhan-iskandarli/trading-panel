import {useCallback, useState} from 'react';
import {Popconfirm, Popover, Tooltip} from 'antd';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import {IDrawingTool} from '../../helpers/drawings/drawings';
import {useDrawingToolbarStyles} from './drawing-toolbar.style';
import {IDrawingToolbar} from './drawing-toolbar';

// The "lines" group, as on TradingView: the last one used is shown on the button.
const LINE_TOOLS: IDrawingTool[] = ['trendline', 'ray', 'extended', 'hline', 'hray', 'vline'];
// Then one button each, in the order the user asked for.
const SINGLE_TOOLS: IDrawingTool[] = ['fib', 'long', 'short', 'gann', 'rect', 'abc', 'text'];

function DrawingToolbarComponent({
    tool, magnet, hideAll, onToolChange, onMagnetToggle, onHideAllToggle, onUndo, onClearAll, onOpenSettings,
}: IDrawingToolbar) {

    const translate = useLocalization();
    const classes = useDrawingToolbarStyles();
    const [lineTool, setLineTool] = useState<IDrawingTool>('trendline');
    const [linesOpen, setLinesOpen] = useState(false);

    const handleSelect = useCallback(
        (next: IDrawingTool) => {
            onToolChange(next === tool && next !== 'cursor' ? 'cursor' : next);
        },
        [tool, onToolChange],
    );

    const handleLinePick = useCallback(
        (next: IDrawingTool) => {
            setLineTool(next);
            setLinesOpen(false);
            onToolChange(next);
        },
        [onToolChange],
    );

    const lineActive = LINE_TOOLS.includes(tool);
    const shownLine = lineActive ? tool : lineTool;

    const linesMenu = (
        <div className={classes.menu} role='menu'>
            {LINE_TOOLS.map((t) => (
                <button
                    key={t}
                    type='button'
                    role='menuitem'
                    className={classNames(classes.menuItem, {[classes.menuItemActive]: tool === t})}
                    onClick={() => handleLinePick(t)}
                >
                    <DrawingToolIcon name={t as never} size={18}/>
                    {translate(`draw_${t}`)}
                </button>
            ))}
        </div>
    );

    const button = (t: IDrawingTool, extra?: string) => (
        <Tooltip key={t} title={translate(`draw_${t}`)} placement='right' mouseEnterDelay={0.4}>
            <button
                type='button'
                className={classNames(classes.button, {[classes.active]: tool === t}, extra)}
                aria-pressed={tool === t}
                aria-label={translate(`draw_${t}`)}
                onClick={() => handleSelect(t)}
            >
                <DrawingToolIcon name={t as never} size={20}/>
            </button>
        </Tooltip>
    );

    return (
        <nav className={classes.bar} aria-label={translate('draw_tools')}>
            {button('cursor')}
            <span className={classes.divider}/>
            <div className={classes.group}>
                <Tooltip title={translate(`draw_${shownLine}`)} placement='right' mouseEnterDelay={0.4}>
                    <button
                        type='button'
                        className={classNames(classes.button, {[classes.active]: lineActive})}
                        aria-pressed={lineActive}
                        aria-label={translate(`draw_${shownLine}`)}
                        onClick={() => handleSelect(shownLine)}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            setLinesOpen(true);
                        }}
                    >
                        <DrawingToolIcon name={shownLine as never} size={20}/>
                    </button>
                </Tooltip>
                <Popover content={linesMenu} trigger='click' placement='rightTop' open={linesOpen}
                         onOpenChange={setLinesOpen} title={translate('draw_lines')}>
                    <button type='button' className={classes.caret} aria-label={translate('draw_lines')}/>
                </Popover>
            </div>
            {SINGLE_TOOLS.map((t) => button(t))}
            <span className={classes.divider}/>
            <Tooltip title={translate(magnet ? 'draw_magnet_on' : 'draw_magnet_off')} placement='right' mouseEnterDelay={0.4}>
                <button type='button' className={classNames(classes.button, {[classes.on]: magnet})}
                        aria-pressed={magnet} aria-label={translate('draw_magnet')} onClick={onMagnetToggle}>
                    <DrawingToolIcon name='magnet' size={20}/>
                </button>
            </Tooltip>
            <Tooltip title={translate(hideAll ? 'draw_show_all' : 'draw_hide_all')} placement='right' mouseEnterDelay={0.4}>
                <button type='button' className={classNames(classes.button, {[classes.on]: hideAll})}
                        aria-pressed={hideAll} aria-label={translate('draw_hide_all')} onClick={onHideAllToggle}>
                    <DrawingToolIcon name={hideAll ? 'eye-off' : 'eye'} size={20}/>
                </button>
            </Tooltip>
            <Tooltip title={translate('draw_undo')} placement='right' mouseEnterDelay={0.4}>
                <button type='button' className={classes.button} aria-label={translate('draw_undo')} onClick={onUndo}>
                    <DrawingToolIcon name='undo' size={20}/>
                </button>
            </Tooltip>
            <Popconfirm title={translate('draw_clear_confirm')} okText={translate('yes')} cancelText={translate('no')}
                        placement='right' onConfirm={onClearAll}>
                <Tooltip title={translate('draw_clear_all')} placement='right' mouseEnterDelay={0.4}>
                    <button type='button' className={classes.button} aria-label={translate('draw_clear_all')}>
                        <DrawingToolIcon name='trash' size={20}/>
                    </button>
                </Tooltip>
            </Popconfirm>
            <span className={classes.spacer}/>
            <Tooltip title={translate('chart_settings')} placement='right' mouseEnterDelay={0.4}>
                <button type='button' className={classes.button} aria-label={translate('chart_settings')}
                        onClick={onOpenSettings}>
                    <DrawingToolIcon name='settings' size={20}/>
                </button>
            </Tooltip>
        </nav>
    );
}

export default DrawingToolbarComponent;
