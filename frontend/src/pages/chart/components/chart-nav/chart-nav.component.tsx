import {useCallback, useEffect, useRef} from 'react';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {useChartNavStyles} from './chart-nav.style';
import {IChartNav} from './chart-nav';

const ZOOM = 1.25;     // one click: a quarter more / fewer bars
const STEP = 0.1;      // one scroll click: a tenth of the visible bars
const REPEAT_MS = 60;  // held down: TradingView keeps scrolling

const Icon = ({d}: {d: string}) => (
    <svg width='18' height='18' viewBox='0 0 18 18' fill='none' stroke='currentColor' strokeWidth='1.2'
         strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
        <path d={d}/>
    </svg>
);

function ChartNavComponent({chart, visible, onReset}: IChartNav) {

    const translate = useLocalization();
    const classes = useChartNavStyles();
    const timer = useRef<number | null>(null);

    // Zoom keeps the right edge, as TradingView does.
    const zoom = useCallback((factor: number) => {
        const range = chart?.timeScale().getVisibleLogicalRange();
        if (!chart || !range) {
            return;
        }
        const width = Math.max(5, (range.to - range.from) * factor);
        chart.timeScale().setVisibleLogicalRange({from: range.to - width, to: range.to});
    }, [chart]);

    const scroll = useCallback((dir: number) => {
        const ts = chart?.timeScale();
        if (ts) {
            const range = ts.getVisibleLogicalRange();
            if (range) {
                ts.scrollToPosition(ts.scrollPosition() + dir * Math.max(1, (range.to - range.from) * STEP), false);
            }
        }
    }, [chart]);

    const stop = useCallback(() => {
        if (timer.current !== null) {
            window.clearInterval(timer.current);
            timer.current = null;
        }
    }, []);
    useEffect(() => stop, [stop]);

    const hold = useCallback((action: () => void) => {
        stop();
        action();
        timer.current = window.setInterval(action, REPEAT_MS * 3);
    }, [stop]);

    const button = (key: string, label: string, d: string, action: () => void, repeat = false) => (
        <button key={key} type='button' className={classes.button} aria-label={label} title={label}
                onPointerDown={repeat ? () => hold(action) : undefined}
                onPointerUp={stop} onPointerLeave={stop}
                onClick={repeat ? undefined : action}>
            <Icon d={d}/>
        </button>
    );

    const plotWidth = chart ? chart.timeScale().width() : 0;
    return (
        <div className={classNames(classes.nav, {[classes.shown]: visible && !!chart})} style={{left: plotWidth / 2}}
             role='toolbar' aria-label={translate('nav_title')}>
            {button('out', translate('nav_zoom_out'), 'M5 9h8', () => zoom(ZOOM), true)}
            {button('in', translate('nav_zoom_in'), 'M5 9h8M9 5v8', () => zoom(1 / ZOOM), true)}
            {button('left', translate('nav_scroll_left'), 'M10.5 5l-4 4 4 4', () => scroll(-1), true)}
            {button('right', translate('nav_scroll_right'), 'M7.5 5l4 4-4 4', () => scroll(1), true)}
            <span className={classes.gap}/>
            {button('reset', translate('nav_reset'), 'M13.5 9a4.5 4.5 0 1 1-1.3-3.2M12.5 3v3h-3', onReset)}
        </div>
    );
}

export default ChartNavComponent;
