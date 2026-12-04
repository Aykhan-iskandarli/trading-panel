import {ILiveStatus, IStreamState} from '../data';

const STREAM_STATES: IStreamState[] = ['off', 'no_token', 'connecting', 'connected', 'error'];

export default class LiveStatusModel implements ILiveStatus {
    public stream: IStreamState = 'off';
    public streamError: string | null = null;
    public lastTick: number | null = null;
    public autosyncRunning: boolean = false;
    public autosyncLastRun: number | null = null;
    public autosyncWritten: number = 0;
    public autosyncError: string | null = null;

    constructor(item: any) {
        this._setStream(item);
        this._setAutosync(item);
    }

    private _setStream({stream}: any) {
        this.stream = STREAM_STATES.includes(stream?.state) ? stream.state : 'off';
        this.streamError = stream?.error ?? null;
        this.lastTick = stream?.last_tick ?? null;
    }

    private _setAutosync({autosync}: any) {
        this.autosyncRunning = autosync?.running ?? false;
        this.autosyncLastRun = autosync?.last_run ?? null;
        this.autosyncWritten = autosync?.written ?? 0;
        this.autosyncError = autosync?.error ?? null;
    }
}
