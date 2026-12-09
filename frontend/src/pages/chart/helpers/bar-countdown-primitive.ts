import {ISeriesPrimitive, ISeriesPrimitiveAxisView, SeriesAttachedParameter, Time} from 'lightweight-charts';

export interface IBarCountdown {
    price: number;       // last close: the label sits just under its price label
    closesAt: number;    // real UTC seconds when the forming bar closes
    color: string;       // same colour as the last price label
    index: number;       // the bar's logical index: hidden when it is scrolled off (the label then shows another bar)
}

const pad = (n: number) => String(n).padStart(2, '0');

// "05:46", "1:05:46" or "2d 04:10": time left until the bar closes.
export const countdownText = (seconds: number): string => {
    const s = Math.max(0, Math.floor(seconds));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const clock = h || d ? `${d ? pad(h) : h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
    return d ? `${d}d ${clock}` : clock;
};

// TradingView's countdown under the last price label on the price axis; ticks every second.
export class BarCountdownPrimitive implements ISeriesPrimitive<Time> {
    private data: IBarCountdown | null = null;
    private params: SeriesAttachedParameter<Time> | null = null;
    private timer: number | null = null;

    private readonly view: ISeriesPrimitiveAxisView = {
        coordinate: () => {
            const y = this.data ? this.params?.series.priceToCoordinate(this.data.price) : null;
            // The price label is about 18px tall at a 12px font: this one goes right under it.
            return y === null || y === undefined ? -100 : y + 18;
        },
        text: () => (this.data ? countdownText(this.data.closesAt - Date.now() / 1000) : ''),
        textColor: () => '#ffffff',
        backColor: () => this.data?.color ?? 'transparent',
        visible: () => {
            const range = this.params?.chart.timeScale().getVisibleLogicalRange();
            return !!this.data && this.data.closesAt > Date.now() / 1000 && (!range || range.to >= this.data.index);
        },
        tickVisible: () => false,
    };

    attached(params: SeriesAttachedParameter<Time>): void {
        this.params = params;
        this.timer = window.setInterval(() => {
            if (this.data) {
                params.requestUpdate();
            }
        }, 1000);
    }

    // chart.remove() does not detach primitives: stop the ticking, or it redraws a disposed chart.
    dispose(): void {
        this.detached();
    }

    detached(): void {
        if (this.timer !== null) {
            window.clearInterval(this.timer);
        }
        this.timer = null;
        this.params = null;
    }

    set(data: IBarCountdown | null): void {
        this.data = data;
        this.params?.requestUpdate();
    }

    priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
        return [this.view];
    }
}
