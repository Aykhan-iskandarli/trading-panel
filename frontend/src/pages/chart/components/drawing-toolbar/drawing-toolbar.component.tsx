import {MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Dropdown, Popconfirm, Popover, Tooltip} from 'antd';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import DrawingToolIcon, {IDrawingIconName} from 'assets/images/icons/drawing-tool.icon';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import {ICursorMode, IDrawingTool} from '../../helpers/drawings/drawings';
import {setNextEmoji} from '../../helpers/drawings/tools';
import {useDrawingToolbarStyles} from './drawing-toolbar.style';
import {IDrawingToolbar} from './drawing-toolbar';

// One entry of a group's list: a drawing tool or a cursor kind.
interface IItem {
    key: string;
    icon: IDrawingIconName;
    label: string;
}
interface ISection {
    title?: string;        // translation key of the section's heading (TradingView: LINES, CHANNELS, ...)
    items: string[];       // drawing tools, or 'cross' / 'dot' / 'arrowcursor' / 'eraser' in the cursor group
}
interface IToolGroup {
    id: string;
    title: string;         // translation key of the group's name
    sections: ISection[];
    items: string[];       // every item of the sections, in order
}
const group = (id: string, title: string, sections: ISection[]): IToolGroup =>
    ({id, title, sections, items: sections.flatMap((s) => s.items)});

// TradingView's left toolbar, top to bottom, with its lists' sections in the same order.
// The button shows the last item used in its group; the arrow on its right edge, or a second click on the
// button while its tool is on, opens the whole list.
const GROUPS: IToolGroup[] = [
    group('cursors', 'draw_group_cursors', [{items: ['cross', 'dot', 'arrowcursor', 'eraser']}]),
    group('lines', 'draw_lines', [
        {title: 'draw_sec_lines', items: ['trendline', 'ray', 'infoline', 'extended', 'trendangle', 'hline', 'hray', 'vline', 'crossline']},
        {title: 'draw_sec_channels', items: ['channel', 'flattop', 'disjoint']},
        {title: 'draw_sec_pitchforks', items: ['pitchfork', 'schiff', 'modschiff', 'insidepitchfork']},
    ]),
    group('fib', 'draw_group_fib', [
        {title: 'draw_sec_fibonacci', items: ['fib', 'fibext', 'fibchannel', 'fibtimezone', 'fibfan', 'fibtime', 'fibcircles',
            'fibspiral', 'fibarcs', 'fibwedge', 'pitchfan']},
        {title: 'draw_sec_gann', items: ['gann', 'gannsquarefixed', 'gannsquare', 'gannfan']},
    ]),
    group('patterns', 'draw_group_patterns', [
        {title: 'draw_sec_chart_patterns', items: ['xabcd', 'cypher', 'headshoulders', 'abcd', 'trianglepattern', 'threedrives']},
        {title: 'draw_sec_elliott', items: ['elliott', 'abc', 'elliotttriangle', 'elliottdouble', 'elliotttriple']},
        {title: 'draw_sec_cycles', items: ['cycliclines', 'timecycles', 'sineline']},
    ]),
    group('forecast', 'draw_group_forecast', [
        {title: 'draw_sec_forecasting', items: ['long', 'short', 'forecast', 'sector']},
        {title: 'draw_sec_measurers', items: ['pricerange', 'daterange', 'datepricerange']},
    ]),
    group('shapes', 'draw_group_shapes', [
        {title: 'draw_sec_brushes', items: ['brush', 'highlighter']},
        {title: 'draw_sec_arrows', items: ['arrowmarker', 'arrow', 'arrowup', 'arrowdown']},
        {title: 'draw_sec_shapes', items: ['rect', 'rotatedrect', 'circle', 'ellipse', 'triangle', 'arc', 'curve', 'doublecurve']},
    ]),
    group('notes', 'draw_group_notes', [{title: 'draw_sec_text', items: ['text', 'note', 'pricenote', 'pin', 'callout', 'comment',
        'pricelabel', 'signpost', 'flagmark']}]),
];
const CURSOR_ITEMS: Record<string, ICursorMode> = {cross: 'cross', dot: 'dot', arrowcursor: 'arrow'};
const EMOJIS = ['😀', '😂', '😍', '😎', '🤔', '😱', '😡', '🥳', '👍', '👎', '👀', '🙏', '💪', '🔥', '🚀', '💰',
    '💎', '🎯', '⚡', '⭐', '❤️', '✅', '❌', '⚠️', '📈', '📉', '🐂', '🐻', '🌙', '☀️', '⏰', '🏁'];
const LAST_KEY = 'zen.drawLastTools';
const FAV_KEY = 'zen.drawFavorites';
const FAV_POS_KEY = 'zen.drawFavoritesPos';
const EMOJI_KEY = 'zen.drawLastEmoji';
const ICON = 28;      // TradingView's tool icons: 28px on a 28px grid
const STROKE = 1;     // exactly 1px on screen, like TradingView's
const ZOOM = 1.25;    // TradingView's glyphs fill more of the 28px box (measured: a trend line spans ~17px, ours 13px)
const readLast = (): Record<string, string> => {
    try {
        return JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') ?? {};
    } catch {
        return {};
    }
};

const readJson = <T, >(key: string, fallback: T): T => {
    try {
        return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
    } catch {
        return fallback;
    }
};

// TradingView's favourite star: outlined, filled yellow once the tool is a favourite.
const Star = ({filled}: {filled: boolean}) => (
    <svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true'>
        <path d='M9 2.2l2.05 4.3 4.7.6-3.45 3.25.87 4.65L9 12.75 4.83 15l.87-4.65L2.25 7.1l4.7-.6z'
              fill={filled ? 'currentColor' : 'none'} stroke='currentColor' strokeWidth='1.1' strokeLinejoin='round'/>
    </svg>
);

function DrawingToolbarComponent({
    tool, magnet, hideAll, cursorMode, lockAll, stayInDrawing,
    onToolChange, onMagnetToggle, onHideAllToggle, onClearAll, onCursorMode, onLockAllToggle, onStayToggle, onRemoveIndicators, floating = false,
}: IDrawingToolbar) {
    const [barOpen, setBarOpen] = useState(false);
    const handleBarToggle = useCallback(() => setBarOpen((open) => !open), []);

    const translate = useLocalization();
    const classes = useDrawingToolbarStyles();
    const [last, setLast] = useState<Record<string, string>>(readLast);
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const [emoji, setEmoji] = useState(() => localStorage.getItem(EMOJI_KEY) ?? EMOJIS[0]);
    const [favorites, setFavorites] = useState<string[]>(() => readJson<string[]>(FAV_KEY, []));
    const [favPos, setFavPos] = useState<{x: number; y: number} | null>(() => readJson(FAV_POS_KEY, null));
    const navRef = useRef<HTMLElement>(null);
    const [menuDy, setMenuDy] = useState(0);

    // TradingView's lists hang from the top of the toolbar and run down, whichever button opened them.
    useLayoutEffect(() => {
        if (!openGroup || openGroup === 'remove') {
            return;
        }
        const nav = navRef.current;
        const caret = nav?.querySelector<HTMLElement>(`[data-group="${openGroup}"]`);
        if (nav && caret) {
            setMenuDy(nav.getBoundingClientRect().top - caret.getBoundingClientRect().top);
        }
    }, [openGroup]);

    // An open list covers the chart's top left: the legend's fold button there steps aside meanwhile.
    useEffect(() => {
        document.body.toggleAttribute('data-tool-menu', openGroup !== null);
        return () => document.body.removeAttribute('data-tool-menu');
    }, [openGroup]);

    const toggleFavorite = useCallback((key: string) => {
        setFavorites((prev) => {
            const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
            localStorage.setItem(FAV_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    // The favourites bar is moved by its grip, like TradingView's; where it was left is remembered.
    const handleFavDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        const bar = e.currentTarget.parentElement;
        if (!bar) {
            return;
        }
        e.preventDefault();
        const rect = bar.getBoundingClientRect();
        const dx = e.clientX - rect.left;
        const dy = e.clientY - rect.top;
        let pos = {x: rect.left, y: rect.top};
        const move = (ev: PointerEvent) => {
            pos = {
                x: Math.min(Math.max(0, ev.clientX - dx), window.innerWidth - rect.width),
                y: Math.min(Math.max(0, ev.clientY - dy), window.innerHeight - rect.height),
            };
            setFavPos(pos);
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            localStorage.setItem(FAV_POS_KEY, JSON.stringify(pos));
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
    }, []);

    const isActive = useCallback((key: string) => {
        if (key in CURSOR_ITEMS) {
            return tool === 'cursor' && cursorMode === CURSOR_ITEMS[key];
        }
        return tool === key;
    }, [tool, cursorMode]);

    // A click picks the shown tool or cursor kind; a click on the one already on opens its group's list,
    // as TradingView does.
    const choose = useCallback((groupId: string, key: string) => {
        if (isActive(key)) {
            setOpenGroup((open) => (open === groupId ? null : groupId));
            return;
        }
        setOpenGroup(null);
        if (key in CURSOR_ITEMS) {
            onCursorMode(CURSOR_ITEMS[key]);
            return;
        }
        onToolChange(key as IDrawingTool);
    }, [isActive, onToolChange, onCursorMode]);

    const handlePick = useCallback((group: string, key: string) => {
        setLast((prev) => {
            const all = {...prev, [group]: key};
            localStorage.setItem(LAST_KEY, JSON.stringify(all));
            return all;
        });
        setOpenGroup(null);
        if (key in CURSOR_ITEMS) {
            onCursorMode(CURSOR_ITEMS[key]);
        } else {
            onToolChange(key as IDrawingTool);
        }
    }, [onToolChange, onCursorMode]);

    const handlePickEmoji = useCallback((next: string) => {
        localStorage.setItem(EMOJI_KEY, next);
        setEmoji(next);
        setNextEmoji(next);
        setOpenGroup(null);
        onToolChange('emoji');
    }, [onToolChange]);

    const handleEmojiButton = useCallback(() => {
        if (tool === 'emoji') {
            setOpenGroup((open) => (open === 'emoji' ? null : 'emoji'));
            return;
        }
        setNextEmoji(emoji);
        onToolChange('emoji');
    }, [emoji, tool, onToolChange]);

    const item = (key: string): IItem => ({key, icon: key as IDrawingIconName, label: translate(`draw_${key}`)});

    // The main button and, on its right edge, the arrow that opens the list (TradingView's group).
    const shell = (id: string, title: string, main: ReactNode, list: ReactNode) => (
        <div key={id} className={classes.group}>
            {main}
            <Popover content={list} trigger='click' placement='rightTop' open={openGroup === id} arrow={false}
                     classNames={{root: classes.menuPop}} align={{offset: [1, menuDy], overflow: {adjustY: false}}}
                     transitionName='ant-slide-up'
                     onOpenChange={(open) => setOpenGroup(open ? id : null)}>
                <button type='button' className={classNames(classes.caret, {[classes.caretOpen]: openGroup === id})}
                        aria-label={translate(title)} aria-expanded={openGroup === id} data-group={id}/>
            </Popover>
        </div>
    );

    const groupButton = (g: IToolGroup) => {
        const activeKey = g.items.find(isActive);
        const remembered = last[g.id] && g.items.includes(last[g.id]) ? last[g.id] : null;
        // The cursor group shows the cursor kind in use, even while a drawing tool is picked.
        const cursorKey = g.id === 'cursors'
            ? (tool === 'eraser' ? 'eraser' : Object.keys(CURSOR_ITEMS).find((k) => CURSOR_ITEMS[k] === cursorMode))
            : undefined;
        const shown = item(activeKey ?? cursorKey ?? remembered ?? g.items[0]);
        const list = (
            <div className={classes.menu} role='menu' aria-label={translate(g.title)}>
                {g.sections.map((s, i) => (
                    <div key={s.title ?? i} className={classes.section}>
                        {s.title ? <div className={classes.menuTitle}>{translate(s.title)}</div> : null}
                        {s.items.map(item).map((it) => {
                            const fav = favorites.includes(it.key);
                            return (
                                <div key={it.key} className={classNames(classes.menuRow, {[classes.menuRowActive]: isActive(it.key)})}>
                                    <button type='button' role='menuitem'
                                            className={classNames(classes.menuItem, {[classes.menuItemActive]: isActive(it.key)})}
                                            onClick={() => handlePick(g.id, it.key)}>
                                        <DrawingToolIcon name={it.icon} size={ICON} stroke={STROKE} zoom={ZOOM}/>
                                        {it.label}
                                    </button>
                                    <button type='button' className={classNames(classes.star, {[classes.starOn]: fav, [classes.starOnMenu]: fav})}
                                            aria-pressed={fav} onClick={() => toggleFavorite(it.key)}
                                            aria-label={translate(fav ? 'draw_fav_remove' : 'draw_fav_add')}
                                            title={translate(fav ? 'draw_fav_remove' : 'draw_fav_add')}>
                                        <Star filled={fav}/>
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
        );
        const main = (
            <Tooltip title={shown.label} placement='right' mouseEnterDelay={0.4} open={openGroup === g.id ? false : undefined}>
                <button type='button' className={classNames(classes.button, {[classes.active]: !!activeKey})}
                        aria-pressed={!!activeKey} aria-label={shown.label} onClick={() => choose(g.id, shown.key)}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            setOpenGroup(g.id);
                        }}>
                    <DrawingToolIcon name={shown.icon} size={ICON} stroke={STROKE} zoom={ZOOM}/>
                </button>
            </Tooltip>
        );
        return shell(g.id, g.title, main, list);
    };

    const emojiGroup = shell(
        'emoji', 'draw_group_emoji',
        (
            <Tooltip title={translate('draw_emoji')} placement='right' mouseEnterDelay={0.4} open={openGroup === 'emoji' ? false : undefined}>
                <button type='button' className={classNames(classes.button, {[classes.active]: tool === 'emoji'})}
                        aria-pressed={tool === 'emoji'} aria-label={translate('draw_emoji')} onClick={handleEmojiButton}>
                    <DrawingToolIcon name='emoji' size={ICON} stroke={STROKE} zoom={ZOOM}/>
                </button>
            </Tooltip>
        ),
        (
            <div className={classes.emojiGrid}>
                {EMOJIS.map((e) => (
                    <button key={e} type='button' className={classes.emojiCell} onClick={() => handlePickEmoji(e)}>{e}</button>
                ))}
            </div>
        ),
    );

    // A plain button: a tool (measure / zoom) or a switch (magnet, stay, lock, hide).
    const plain = (key: string, icon: IDrawingIconName, label: string, on: boolean, onClick: () => void, pressedClass?: string) => (
        <Tooltip key={key} title={label} placement='right' mouseEnterDelay={0.4}>
            <button type='button' className={classNames(classes.button, on ? pressedClass ?? classes.active : undefined)}
                    aria-pressed={on} aria-label={label} onClick={onClick}>
                <DrawingToolIcon name={icon} size={ICON} stroke={STROKE} zoom={ZOOM}/>
            </button>
        </Tooltip>
    );

    const removeMenu = (
        <div className={classes.menu} role='menu'>
            <button type='button' role='menuitem' className={classes.menuItem}
                    onClick={() => { setOpenGroup(null); onClearAll(); }}>
                {translate('draw_remove_drawings')}
            </button>
            <button type='button' role='menuitem' className={classes.menuItem}
                    onClick={() => { setOpenGroup(null); onRemoveIndicators(); }}>
                {translate('draw_remove_indicators')}
            </button>
            <button type='button' role='menuitem' className={classes.menuItem}
                    onClick={() => { setOpenGroup(null); onClearAll(); onRemoveIndicators(); }}>
                {translate('draw_remove_both')}
            </button>
        </div>
    );

    // A favourite on the floating bar: picks it; a second click goes back to the cursor.
    const pickFavorite = (key: string) => {
        const g = GROUPS.find((x) => x.items.includes(key));
        if (isActive(key) && !(key in CURSOR_ITEMS)) {
            onToolChange('cursor');
        } else if (g) {
            handlePick(g.id, key);
        }
    };
    // Right click on a favourite offers to take it off the bar, as on TradingView.
    const favMenu = (key: string) => ({
        items: [{key: 'remove', label: translate('draw_fav_remove'), onClick: () => toggleFavorite(key)}],
    });
    const stopMenu = (e: ReactMouseEvent) => e.preventDefault();
    const shownFavorites = favorites.filter((k) => GROUPS.some((g) => g.items.includes(k)));
    const favoritesBar = shownFavorites.length ? (
        <div className={classes.favBar} role='toolbar' aria-label={translate('draw_favorites')}
             style={favPos ? {left: Math.max(0, Math.min(favPos.x, window.innerWidth - 80)),
                              top: Math.max(0, Math.min(favPos.y, window.innerHeight - 48)), bottom: 'auto'} : undefined}>
            <div className={classes.favGrip} onPointerDown={handleFavDrag} aria-hidden='true'/>
            {shownFavorites.map(item).map((it) => (
                <Dropdown key={it.key} menu={favMenu(it.key)} trigger={['contextMenu']}>
                    <span onContextMenu={stopMenu}>
                        <Tooltip title={it.label} placement='bottom' mouseEnterDelay={0.4}>
                            <button type='button' className={classNames(classes.button, {[classes.active]: isActive(it.key)})}
                                    aria-pressed={isActive(it.key)} aria-label={it.label} onClick={() => pickFavorite(it.key)}>
                                <DrawingToolIcon name={it.icon} size={ICON} stroke={STROKE} zoom={ZOOM}/>
                            </button>
                        </Tooltip>
                    </span>
                </Dropdown>
            ))}
        </div>
    ) : null;

    return (
        <>
        {favoritesBar}
        {floating
            ? (
                <button type='button' className={classNames(classes.edgeTab, {[classes.edgeTabOpen]: barOpen})}
                        aria-expanded={barOpen} aria-label={translate(barOpen ? 'draw_tools_hide' : 'draw_tools_show')}
                        title={translate(barOpen ? 'draw_tools_hide' : 'draw_tools_show')} onClick={handleBarToggle}>
                    <ChevronDownIcon size={14}/>
                </button>
            )
            : null}
        <nav ref={navRef} className={classNames(classes.bar, {[classes.barFloating]: floating, [classes.barClosed]: floating && !barOpen})}
             aria-label={translate('draw_tools')} data-tour='drawing'>
            {GROUPS.map(groupButton)}
            {emojiGroup}
            <span className={classes.divider}/>
            {plain('measure', 'measure', translate('draw_measure'), tool === 'measure',
                () => onToolChange(tool === 'measure' ? 'cursor' : 'measure'))}
            {plain('zoom', 'zoom', translate('draw_zoom'), tool === 'zoom',
                () => onToolChange(tool === 'zoom' ? 'cursor' : 'zoom'))}
            <span className={classes.divider}/>
            {plain('magnet', 'magnet', translate(magnet ? 'draw_magnet_on' : 'draw_magnet_off'), magnet, onMagnetToggle, classes.on)}
            {plain('stay', 'stay', translate(stayInDrawing ? 'draw_stay_on' : 'draw_stay_off'), stayInDrawing, onStayToggle, classes.on)}
            {plain('lock', lockAll ? 'lock' : 'unlock', translate(lockAll ? 'draw_unlock_all' : 'draw_lock_all'), lockAll,
                onLockAllToggle, classes.on)}
            {plain('hide', hideAll ? 'eye-off' : 'eye', translate(hideAll ? 'draw_show_all' : 'draw_hide_all'), hideAll,
                onHideAllToggle, classes.on)}
            <span className={classes.divider}/>
            <div className={classes.group}>
                <Popconfirm title={translate('draw_clear_confirm')} okText={translate('yes')} cancelText={translate('no')}
                            placement='right' onConfirm={onClearAll}>
                    {plain('remove', 'trash', translate('draw_remove_drawings'), false, () => undefined)}
                </Popconfirm>
                <Popover content={removeMenu} trigger='click' placement='rightBottom' arrow={false} open={openGroup === 'remove'}
                         classNames={{root: classes.menuPop}}
                         onOpenChange={(open) => setOpenGroup(open ? 'remove' : null)}>
                    <button type='button' className={classNames(classes.caret, {[classes.caretOpen]: openGroup === 'remove'})}
                            aria-label={translate('draw_remove')} aria-expanded={openGroup === 'remove'}/>
                </Popover>
            </div>
        </nav>
        </>
    );
}

export default DrawingToolbarComponent;
