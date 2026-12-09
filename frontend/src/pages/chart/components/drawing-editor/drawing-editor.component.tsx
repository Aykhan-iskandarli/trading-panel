import {ChangeEvent, KeyboardEvent, PointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ColorPicker, Input, Popover, Tooltip} from 'antd';
import type {Color} from 'antd/es/color-picker';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import GripIcon from 'assets/images/icons/grip.icon';
import {IDrawing, IDrawingOptions, ILineStyle} from '../../helpers/drawings/drawings';
import {
    DEFAULT_FIB_LEVELS,
    FIB_OLD_DEFAULT,
    FIB_TEMPLATES,
    FIBEXT_LEVELS,
    LEVEL_TOOLS,
    TOOL_LEVELS,
    fibTemplateOf,
    FILL_TYPES,
    GANN_LEVELS,
    parseLevels,
    PRESET_COLORS,
    TEXT_TOOLS,
    withAlpha,
    withLevelValues,
} from '../../helpers/drawings/tools';
import PositionSettingsComponent from '../position-settings/position-settings.component';
import {useDrawingEditorStyles} from './drawing-editor.style';
import {IDrawingEditor} from './drawing-editor';

const WIDTHS = [1, 2, 3, 4];
const LINES: ILineStyle[] = ['solid', 'dashed', 'dotted'];
const LINE_BORDER: Record<ILineStyle, string> = {solid: 'solid', dashed: 'dashed', dotted: 'dotted'};
const GANN_SWITCHES: (keyof IDrawingOptions)[] = ['timeLevels', 'background', 'angles'];
const GANN_OLD_DEFAULT: IDrawingOptions = {timeLevels: true, background: true, angles: true};
const FIB_SWITCHES: (keyof IDrawingOptions)[] = ['background', 'extendLeft', 'extendRight'];

// Where the user dragged the bar to (px inside the chart panel), kept for the next drawings too.
const POS_KEY = 'zen.drawEditorPos';
interface IPos {
    x: number;
    y: number;
}
const readPos = (): IPos | null => {
    try {
        const p = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null');
        return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
    } catch {
        return null;
    }
};
const clamp = (v: number, max: number) => Math.max(0, Math.min(v, Math.max(0, max)));

const levelsOf = (d: IDrawing): number[] => d.levels
    ?? (d.type === 'gann' ? GANN_LEVELS : d.type === 'fibext' ? FIBEXT_LEVELS : TOOL_LEVELS[d.type] ?? DEFAULT_FIB_LEVELS);

// Bar shown over the chart while a drawing is selected: colour, width, line style, text, levels, lock, remove.
function DrawingEditorComponent({drawing, onChange, onRemove, onSettings, onTrade}: IDrawingEditor) {

    const translate = useLocalization();
    const classes = useDrawingEditorStyles();
    const [text, setText] = useState(drawing.text ?? '');
    const [levels, setLevels] = useState(levelsOf(drawing).join(', '));
    const [pos, setPos] = useState<IPos | null>(readPos);
    const [menu, setMenu] = useState<'color' | 'width' | 'line' | null>(null);   // the open dropdown
    const editorRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{startX: number; startY: number; x: number; y: number} | null>(null);

    // Keep a saved position inside the panel (the window or the split may have shrunk since).
    const fit = useCallback(
        (p: IPos): IPos => {
            const el = editorRef.current;
            const parent = el?.offsetParent as HTMLElement | null;
            if (!el || !parent) {
                return p;
            }
            return {x: clamp(p.x, parent.clientWidth - el.offsetWidth), y: clamp(p.y, parent.clientHeight - el.offsetHeight)};
        },
        [],
    );

    useLayoutEffect(() => {
        if (pos) {
            const fitted = fit(pos);
            if (fitted.x !== pos.x || fitted.y !== pos.y) {
                setPos(fitted);
            }
        }
    }, []);   // eslint-disable-line react-hooks/exhaustive-deps

    const handleGripDown = useCallback(
        (e: PointerEvent<HTMLSpanElement>) => {
            const el = editorRef.current;
            const parent = el?.offsetParent as HTMLElement | null;
            if (!el || !parent || e.button !== 0) {
                return;
            }
            e.preventDefault();
            const r = el.getBoundingClientRect();
            const pr = parent.getBoundingClientRect();
            dragRef.current = {startX: e.clientX, startY: e.clientY, x: r.left - pr.left - parent.clientLeft, y: r.top - pr.top - parent.clientTop};
            e.currentTarget.setPointerCapture(e.pointerId);
        },
        [],
    );

    const handleGripMove = useCallback(
        (e: PointerEvent<HTMLSpanElement>) => {
            const d = dragRef.current;
            if (d) {
                setPos(fit({x: d.x + e.clientX - d.startX, y: d.y + e.clientY - d.startY}));
            }
        },
        [fit],
    );

    const handleGripUp = useCallback(
        (e: PointerEvent<HTMLSpanElement>) => {
            if (!dragRef.current) {
                return;
            }
            dragRef.current = null;
            e.currentTarget.releasePointerCapture(e.pointerId);
            setPos((p) => {
                if (p) {
                    localStorage.setItem(POS_KEY, JSON.stringify(p));
                }
                return p;
            });
        },
        [],
    );

    // Double-click on the handle: back to the default place (top centre).
    const handleGripReset = useCallback(
        () => {
            localStorage.removeItem(POS_KEY);
            setPos(null);
        },
        [],
    );

    useEffect(() => {
        setText(drawing.text ?? '');
        setLevels(levelsOf(drawing).join(', '));
    }, [drawing.id]);   // eslint-disable-line react-hooks/exhaustive-deps

    const {style, type, locked} = drawing;
    const hasLine = !['text', 'long', 'short', 'pricelabel', 'arrowup', 'arrowdown', 'note', 'pin', 'comment', 'signpost', 'flagmark',
        'arrowmarker'].includes(type);

    const setColor = useCallback(
        (color: string) => {
            onChange({
                ...drawing,
                style: {...drawing.style, color, fill: FILL_TYPES.includes(drawing.type) ? withAlpha(color, 0.15) : drawing.style.fill},
            });
        },
        [drawing, onChange],
    );

    const handlePicker = useCallback(
        (value: Color) => {
            setColor(value.toHexString());
        },
        [setColor],
    );

    const handleText = useCallback(
        (e: ChangeEvent<HTMLInputElement>) => {
            setText(e.target.value);
        },
        [],
    );

    // Saved when the field is left or Enter is pressed, not on every key.
    const commitText = useCallback(
        () => {
            if (text !== (drawing.text ?? '')) {
                onChange({...drawing, text});
            }
        },
        [text, drawing, onChange],
    );

    const handleTextKey = useCallback(
        (e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === 'Enter') {
                commitText();
            }
        },
        [commitText],
    );

    const commitLevels = useCallback(
        () => {
            const parsed = parseLevels(levels);
            if (parsed) {
                onChange(withLevelValues(drawing, parsed));
                setLevels(parsed.join(', '));
            } else {
                setLevels(levelsOf(drawing).join(', '));
            }
        },
        [levels, drawing, onChange],
    );

    // Klassik / Extension / OTE: the template's levels replace the drawing's.
    const handleTemplate = useCallback(
        (templateLevels: number[]) => () => {
            onChange({...drawing, levels: [...templateLevels], levelStyles: null});
            setLevels(templateLevels.join(', '));
        },
        [drawing, onChange],
    );

    const handleLevelsKey = useCallback(
        (e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === 'Enter') {
                commitLevels();
            }
        },
        [commitLevels],
    );

    return (
        <motion.div
            ref={editorRef}
            className={classNames(classes.editor, {[classes.moved]: pos})}
            style={pos ? {left: pos.x, top: pos.y} : undefined}
            role='toolbar'
            aria-label={translate('draw_editor')}
            initial={{opacity: 0, y: -6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -6}}
            transition={{duration: 0.15}}
            onPointerDown={(e) => e.stopPropagation()}
        >
            <Tooltip title={translate('draw_editor_move')} mouseEnterDelay={0.6}>
                <span className={classes.grip} role='button' aria-label={translate('draw_editor_move')}
                      onPointerDown={handleGripDown} onPointerMove={handleGripMove} onPointerUp={handleGripUp}
                      onPointerCancel={handleGripUp} onDoubleClick={handleGripReset}>
                    <GripIcon size={16}/>
                </span>
            </Tooltip>
            {type !== 'long' && type !== 'short'
                ? (
                    <Popover trigger='click' placement='bottom' open={menu === 'color'} arrow={false}
                             onOpenChange={(o) => setMenu(o ? 'color' : null)}
                             content={(
                                 <div className={classes.palette}>
                                     <div className={classes.swatches}>
                                         {PRESET_COLORS.map((c) => (
                                             <button key={c} type='button' aria-label={c} style={{background: c}}
                                                     className={classNames(classes.swatch, {[classes.swatchActive]: style.color.toLowerCase() === c})}
                                                     onClick={() => {
                                                         setColor(c);
                                                         setMenu(null);
                                                     }}/>
                                         ))}
                                     </div>
                                     <ColorPicker size='small' value={style.color} onChangeComplete={handlePicker} showText/>
                                 </div>
                             )}>
                        <Tooltip title={translate('draw_color')} mouseEnterDelay={0.4}>
                            <button type='button' className={classes.icon} aria-label={translate('draw_color')}>
                                <span className={classes.pen}>
                                    <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8'
                                         strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
                                        <path d='M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4z'/>
                                    </svg>
                                    <span className={classes.penColor} style={{background: style.color}}/>
                                </span>
                            </button>
                        </Tooltip>
                    </Popover>
                )
                : null}
            {hasLine
                ? (
                    <>
                        <Popover trigger='click' placement='bottom' open={menu === 'width'} arrow={false}
                                 onOpenChange={(o) => setMenu(o ? 'width' : null)}
                                 content={(
                                     <div className={classes.list}>
                                         {WIDTHS.map((w) => (
                                             <button key={w} type='button'
                                                     className={classNames(classes.listItem, {[classes.listItemOn]: style.width === w})}
                                                     onClick={() => {
                                                         onChange({...drawing, style: {...style, width: w}});
                                                         setMenu(null);
                                                     }}>
                                                 <span className={classes.widthLine} style={{height: w}}/>
                                                 {w}px
                                             </button>
                                         ))}
                                     </div>
                                 )}>
                            <Tooltip title={translate('draw_width')} mouseEnterDelay={0.4}>
                                <button type='button' className={classNames(classes.icon, classes.iconText)} aria-label={translate('draw_width')}>
                                    <span className={classes.widthLine} style={{height: style.width}}/>
                                    {style.width}px
                                </button>
                            </Tooltip>
                        </Popover>
                        <Popover trigger='click' placement='bottom' open={menu === 'line'} arrow={false}
                                 onOpenChange={(o) => setMenu(o ? 'line' : null)}
                                 content={(
                                     <div className={classes.list}>
                                         {LINES.map((l) => (
                                             <button key={l} type='button'
                                                     className={classNames(classes.listItem, {[classes.listItemOn]: style.line === l})}
                                                     onClick={() => {
                                                         onChange({...drawing, style: {...style, line: l}});
                                                         setMenu(null);
                                                     }}>
                                                 <span className={classes.styleLine} style={{borderTopStyle: LINE_BORDER[l] as never}}/>
                                                 {translate(`draw_line_${l}`)}
                                             </button>
                                         ))}
                                     </div>
                                 )}>
                            <Tooltip title={translate('draw_line_style')} mouseEnterDelay={0.4}>
                                <button type='button' className={classes.icon} aria-label={translate('draw_line_style')}>
                                    <span className={classes.styleLine} style={{borderTopStyle: LINE_BORDER[style.line] as never}}/>
                                </button>
                            </Tooltip>
                        </Popover>
                        <span className={classes.sep}/>
                    </>
                )
                : (type !== 'long' && type !== 'short' ? <span className={classes.sep}/> : null)}
            {type === 'long' || type === 'short'
                ? (
                    <>
                        <PositionSettingsComponent drawing={drawing} onChange={onChange}/>
                        {onTrade
                            ? (
                                <Tooltip title={translate('paper_trade_drawing')} mouseEnterDelay={0.4}>
                                    <button type='button' className={classes.trade}
                                            onClick={() => onTrade(drawing)}>
                                        {translate(type === 'long' ? 'paper_buy' : 'paper_sell')}
                                    </button>
                                </Tooltip>
                            )
                            : null}
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            {TEXT_TOOLS.includes(type)
                ? (
                    <>
                        <Input size='small' className={classes.input} value={text} onChange={handleText} autoFocus
                               onBlur={commitText} onKeyDown={handleTextKey}
                               placeholder={translate('draw_text_placeholder')} maxLength={200}/>
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            {LEVEL_TOOLS.includes(type)
                ? (
                    <>
                        <Tooltip title={translate(type === 'gann' ? 'draw_gann_levels_hint' : 'draw_fib_levels_hint')}>
                            <Input size='small' className={classes.input} value={levels}
                                   aria-label={translate(type === 'gann' ? 'draw_gann_levels' : 'draw_fib_levels')}
                                   onChange={(e) => setLevels(e.target.value)} onBlur={commitLevels} onKeyDown={handleLevelsKey}/>
                        </Tooltip>
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            {type === 'fib'
                ? (
                    <>
                        {FIB_TEMPLATES.map((t) => {
                            const on = fibTemplateOf(levelsOf(drawing)) === t.id;
                            return (
                                <Tooltip key={t.id} title={translate(`draw_fib_tpl_${t.id}_hint`)} mouseEnterDelay={0.4}>
                                    <button type='button' className={classNames(classes.icon, {[classes.iconActive]: on})}
                                            aria-pressed={on} onClick={handleTemplate(t.levels)}>
                                        {translate(`draw_fib_tpl_${t.id}`)}
                                    </button>
                                </Tooltip>
                            );
                        })}
                        <span className={classes.sep}/>
                        {FIB_SWITCHES.map((key) => {
                            const on = !!{...FIB_OLD_DEFAULT, ...drawing.options}[key];
                            return (
                                <button key={key} type='button' className={classNames(classes.icon, {[classes.iconActive]: on})}
                                        aria-pressed={on}
                                        onClick={() => onChange({
                                            ...drawing,
                                            options: {...FIB_OLD_DEFAULT, ...drawing.options, [key]: !on},
                                        })}>
                                    {translate(`draw_fib_${key}`)}
                                </button>
                            );
                        })}
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            {type === 'gann'
                ? (
                    <>
                        {GANN_SWITCHES.map((key) => {
                            const on = !!(drawing.options ?? GANN_OLD_DEFAULT)[key];
                            return (
                                <button key={key} type='button' className={classNames(classes.icon, {[classes.iconActive]: on})}
                                        aria-pressed={on}
                                        onClick={() => onChange({
                                            ...drawing,
                                            options: {...(drawing.options ?? GANN_OLD_DEFAULT), [key]: !on},
                                        })}>
                                    {translate(`draw_gann_${key}`)}
                                </button>
                            );
                        })}
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            <Tooltip title={translate('draw_settings')} mouseEnterDelay={0.4}>
                <button type='button' className={classes.icon} aria-label={translate('draw_settings')}
                        onClick={() => onSettings(drawing.id)}>
                    <DrawingToolIcon name='settings' size={16}/>
                </button>
            </Tooltip>
            <Tooltip title={translate(locked ? 'draw_unlock' : 'draw_lock')} mouseEnterDelay={0.4}>
                <button type='button' className={classNames(classes.icon, {[classes.iconActive]: locked})}
                        aria-pressed={locked} aria-label={translate(locked ? 'draw_unlock' : 'draw_lock')}
                        onClick={() => onChange({...drawing, locked: !locked})}>
                    <DrawingToolIcon name={locked ? 'lock' : 'unlock'} size={16}/>
                </button>
            </Tooltip>
            <Tooltip title={translate('draw_remove')} mouseEnterDelay={0.4}>
                <button type='button' className={classNames(classes.icon, classes.danger)} aria-label={translate('draw_remove')}
                        onClick={() => onRemove(drawing.id)}>
                    <DrawingToolIcon name='trash' size={16}/>
                </button>
            </Tooltip>
        </motion.div>
    );
}

export default DrawingEditorComponent;
