import {IChartApi, ISeriesApi, SeriesType} from 'lightweight-charts';

// One wheel notch (deltaY ≈ 100) stretches or squeezes the price range by about 16%.
const ZOOM_PER_PIXEL = 0.0015;
// Firefox may report the wheel in lines or pages instead of pixels.
const LINE_PX = 33;
const PAGE_PX = 400;

/**
 * Wheel (with or without Ctrl) over the right price scale zooms the chart vertically, as on
 * TradingView: down squeezes the candles, up stretches them, around the middle of the view.
 * Auto-scale goes off; a double click on the price scale turns it back on (library default).
 */
export const attachPriceScaleWheel = (
    element: HTMLElement,
    chart: IChartApi,
    series: ISeriesApi<SeriesType>,
): (() => void) => {
    const handleWheel = (e: WheelEvent) => {
        const rect = element.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const paneWidth = chart.timeScale().width();
        const scaleWidth = series.priceScale().width();
        const paneHeight = rect.height - chart.timeScale().height();
        if (x < paneWidth || x > paneWidth + scaleWidth || y < 0 || y > paneHeight) {
            return;   // not on the price scale: the library's own wheel (time zoom / scroll)
        }
        // Ctrl+wheel would otherwise zoom the whole browser page.
        e.preventDefault();
        e.stopPropagation();

        const range = series.priceScale().getVisibleRange();
        if (!range || e.deltaY === 0) {
            return;
        }
        const unit = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? PAGE_PX : 1;
        const factor = Math.exp(e.deltaY * unit * ZOOM_PER_PIXEL);
        const mid = (range.from + range.to) / 2;
        const half = ((range.to - range.from) / 2) * factor;
        if (!Number.isFinite(half) || half <= 0) {
            return;
        }
        series.priceScale().setAutoScale(false);
        series.priceScale().setVisibleRange({from: mid - half, to: mid + half});
    };

    // Capture phase: runs before the chart's own wheel handlers on its inner canvases.
    element.addEventListener('wheel', handleWheel, {capture: true, passive: false});
    return () => element.removeEventListener('wheel', handleWheel, {capture: true});
};
