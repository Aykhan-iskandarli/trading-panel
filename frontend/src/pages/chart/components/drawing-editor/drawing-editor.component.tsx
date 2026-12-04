import {ChangeEvent, KeyboardEvent, useCallback, useEffect, useState} from 'react';
import {ColorPicker, Input, Tooltip} from 'antd';
import type {Color} from 'antd/es/color-picker';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import {IDrawing, IDrawingOptions, ILineStyle} from '../../helpers/drawings/drawings';
import {DEFAULT_FIB_LEVELS, GANN_LEVELS, parseLevels, PRESET_COLORS, withAlpha} from '../../helpers/drawings/tools';
import {useDrawingEditorStyles} from './drawing-editor.style';
import {IDrawingEditor} from './drawing-editor';

const WIDTHS = [1, 2, 3, 4];
const LINES: ILineStyle[] = ['solid', 'dashed', 'dotted'];
const LINE_BORDER: Record<ILineStyle, string> = {solid: 'solid', dashed: 'dashed', dotted: 'dotted'};
const GANN_SWITCHES: (keyof IDrawingOptions)[] = ['timeLevels', 'background', 'angles'];
const GANN_OLD_DEFAULT: IDrawingOptions = {timeLevels: true, background: true, angles: true};

const levelsOf = (d: IDrawing): number[] => d.levels ?? (d.type === 'gann' ? GANN_LEVELS : DEFAULT_FIB_LEVELS);

// Bar shown over the chart while a drawing is selected: colour, width, line style, text, levels, lock, remove.
function DrawingEditorComponent({drawing, onChange, onRemove}: IDrawingEditor) {

    const translate = useLocalization();
    const classes = useDrawingEditorStyles();
    const [text, setText] = useState(drawing.text ?? '');
    const [levels, setLevels] = useState(levelsOf(drawing).join(', '));

    useEffect(() => {
        setText(drawing.text ?? '');
        setLevels(levelsOf(drawing).join(', '));
    }, [drawing.id]);   // eslint-disable-line react-hooks/exhaustive-deps

    const {style, type, locked} = drawing;
    const hasLine = !['text', 'long', 'short'].includes(type);

    const setColor = useCallback(
        (color: string) => {
            onChange({
                ...drawing,
                style: {...drawing.style, color, fill: drawing.type === 'rect' ? withAlpha(color, 0.18) : drawing.style.fill},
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
                onChange({...drawing, levels: parsed});
                setLevels(parsed.join(', '));
            } else {
                setLevels(levelsOf(drawing).join(', '));
            }
        },
        [levels, drawing, onChange],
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
            className={classes.editor}
            role='toolbar'
            aria-label={translate('draw_editor')}
            initial={{opacity: 0, y: -6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -6}}
            transition={{duration: 0.15}}
            onPointerDown={(e) => e.stopPropagation()}
        >
            <span className={classes.title}>{translate(`draw_${type}`)}</span>
            <span className={classes.sep}/>
            {type !== 'long' && type !== 'short'
                ? (
                    <>
                        {PRESET_COLORS.map((c) => (
                            <button
                                key={c}
                                type='button'
                                className={classNames(classes.swatch, {[classes.swatchActive]: style.color.toLowerCase() === c})}
                                style={{background: c}}
                                aria-label={c}
                                onClick={() => setColor(c)}
                            />
                        ))}
                        <ColorPicker size='small' value={style.color} onChangeComplete={handlePicker}/>
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            {hasLine
                ? (
                    <>
                        {WIDTHS.map((w) => (
                            <Tooltip key={w} title={`${w}px`} mouseEnterDelay={0.4}>
                                <button type='button' className={classNames(classes.icon, {[classes.iconActive]: style.width === w})}
                                        aria-label={`${w}px`} onClick={() => onChange({...drawing, style: {...style, width: w}})}>
                                    <span className={classes.widthLine} style={{height: w}}/>
                                </button>
                            </Tooltip>
                        ))}
                        <span className={classes.sep}/>
                        {LINES.map((l) => (
                            <Tooltip key={l} title={translate(`draw_line_${l}`)} mouseEnterDelay={0.4}>
                                <button type='button' className={classNames(classes.icon, {[classes.iconActive]: style.line === l})}
                                        aria-label={translate(`draw_line_${l}`)}
                                        onClick={() => onChange({...drawing, style: {...style, line: l}})}>
                                    <span className={classes.styleLine} style={{borderTopStyle: LINE_BORDER[l] as never}}/>
                                </button>
                            </Tooltip>
                        ))}
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            {type === 'text'
                ? (
                    <>
                        <Input size='small' className={classes.input} value={text} onChange={handleText} autoFocus
                               onBlur={commitText} onKeyDown={handleTextKey}
                               placeholder={translate('draw_text_placeholder')} maxLength={200}/>
                        <span className={classes.sep}/>
                    </>
                )
                : null}
            {type === 'fib' || type === 'gann'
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
