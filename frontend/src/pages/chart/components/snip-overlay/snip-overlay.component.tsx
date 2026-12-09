import {PointerEvent as ReactPointerEvent, useCallback, useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {IRect, ISnapshotAction} from '../../helpers/snapshot';
import {useSnipOverlayStyles} from './snip-overlay.style';
import {ISnipOverlay} from './snip-overlay';

const MIN = 8;   // smaller than this is a click, not a choice

const rectOf = (a: {x: number; y: number}, b: {x: number; y: number}): IRect => ({
    x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y),
});

// Win+Shift+S for the charts: drag over the part you want, then copy it, save it or open it.
function SnipOverlayComponent({onAction, onClose}: ISnipOverlay) {

    const translate = useLocalization();
    const classes = useSnipOverlayStyles();
    const [start, setStart] = useState<{x: number; y: number} | null>(null);
    const [end, setEnd] = useState<{x: number; y: number} | null>(null);
    const [done, setDone] = useState(false);
    const region = start && end ? rectOf(start, end) : null;

    const handleDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 || e.target !== e.currentTarget) {
            return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        setStart({x: e.clientX, y: e.clientY});
        setEnd({x: e.clientX, y: e.clientY});
        setDone(false);
    }, []);
    const handleMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            setEnd({x: e.clientX, y: e.clientY});
        }
    }, []);
    const handleUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
            return;
        }
        e.currentTarget.releasePointerCapture(e.pointerId);
        const r = start ? rectOf(start, {x: e.clientX, y: e.clientY}) : null;
        if (!r || r.w < MIN || r.h < MIN) {
            setStart(null);
            setEnd(null);
            return;
        }
        setDone(true);
    }, [start]);

    const act = useCallback((action: ISnapshotAction) => {
        if (region) {
            onAction(action, region);
        }
    }, [region, onAction]);

    // Esc leaves; once chosen: Enter copies, Ctrl+S saves (like the Snipping Tool).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            } else if (done && e.key === 'Enter') {
                e.preventDefault();
                act('copy');
            } else if (done && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                act('download');
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [done, act, onClose]);

    const barTop = region ? (region.y + region.h + 52 > window.innerHeight ? region.y + region.h - 46 : region.y + region.h + 8) : 0;

    return createPortal(
        <div className={classNames(classes.root, {[classes.rooted]: !!region})} onPointerDown={handleDown}
             onPointerMove={handleMove} onPointerUp={handleUp} role='dialog' aria-label={translate('snip_title')}>
            {region ? null : <div className={classes.hint}>{translate('snip_hint')}</div>}
            {region
                ? (
                    <div className={classes.selection} style={{left: region.x, top: region.y, width: region.w, height: region.h}}>
                        <span className={classes.size}>{Math.round(region.w)} × {Math.round(region.h)}</span>
                    </div>
                )
                : null}
            {region && done
                ? (
                    <div className={classes.bar} style={{left: Math.max(8, region.x + region.w - 330), top: barTop}}
                         onPointerDown={(e) => e.stopPropagation()}>
                        <button type='button' autoFocus className={classNames(classes.action, classes.primary)}
                                onClick={() => act('copy')}>
                            {translate('snapshot_copy')} (Enter)
                        </button>
                        <button type='button' className={classes.action} onClick={() => act('download')}>
                            {translate('snip_save')} (Ctrl+S)
                        </button>
                        <button type='button' className={classes.action} onClick={() => act('open')}>
                            {translate('snapshot_open')}
                        </button>
                        <button type='button' className={classes.action} onClick={onClose} aria-label={translate('draw_set_cancel')}>
                            ✕
                        </button>
                    </div>
                )
                : null}
        </div>,
        document.body,
    );
}

export default SnipOverlayComponent;
