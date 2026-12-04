import {useEffect, useRef} from 'react';
import {API} from 'core/configs/api.config';
import {IBar, ILiveState} from '../chart';

// No tick for this long while the stream is up: the market is closed (weekend, daily break).
const IDLE_AFTER_SECONDS = 120;

export interface ILiveHandlers {
    onBars: (bars: IBar[]) => void;     // OANDA's candles: the gap after the history, official closes
    onBar: (bar: IBar) => void;         // one bar changed: the forming one, or one that just closed
    onState: (state: ILiveState) => void;
}

const toBar = (raw: any): IBar | null => {
    const {time, open, high, low, close} = raw ?? {};
    if ([time, open, high, low, close].some((v) => typeof v !== 'number')) {
        return null;
    }
    return {time, open, high, low, close, volume: raw.volume ?? 0, complete: !!raw.complete};
};

// One Server-Sent Events stream per chart. The browser reconnects by itself after a drop.
// `since` is read once per connection (the newest stored bar), so new bars do not reopen it.
export const useLiveFeed = (instrument: string | null, tf: string, since: number | null, enabled: boolean,
                            handlers: ILiveHandlers) => {
    const handlersRef = useRef(handlers);
    handlersRef.current = handlers;
    const sinceRef = useRef(since);
    sinceRef.current = since;

    useEffect(() => {
        if (!enabled || !instrument) {
            return undefined;
        }
        const params = new URLSearchParams({instrument, tf});
        if (sinceRef.current !== null) {
            params.set('since', String(sinceRef.current));
        }
        const source = new EventSource(`${API.liveStream}?${params.toString()}`);
        handlersRef.current.onState('connecting');

        source.onmessage = (event: MessageEvent<string>) => {
            let message: any;
            try {
                message = JSON.parse(event.data);
            } catch {
                return;
            }
            const h = handlersRef.current;
            if (message.type === 'bars') {
                h.onBars((message.bars ?? []).map(toBar).filter(Boolean) as IBar[]);
            } else if (message.type === 'bar') {
                const bar = toBar(message.bar);
                if (bar) {
                    h.onBar(bar);
                    h.onState('live');
                }
            } else if (message.type === 'status') {
                if (message.state !== 'connected') {
                    h.onState('offline');
                } else {
                    const fresh = typeof message.last_tick === 'number'
                        && Date.now() / 1000 - message.last_tick < IDLE_AFTER_SECONDS;
                    h.onState(fresh ? 'live' : 'idle');
                }
            }
        };
        source.onerror = () => handlersRef.current.onState('offline');

        return () => source.close();
    }, [instrument, tf, enabled]);
};
