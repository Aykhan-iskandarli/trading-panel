import {
    ITrade,
    ITradeAccountType,
    ITradeOutcome,
    ITradePosition,
    ITradePostEmotion,
    ITradePreState,
} from '../trades.d';

export default class TradeModel implements ITrade {
    public id: string = '';
    public instrument: string | null = null;
    public openedAt: string | null = null;
    public position: ITradePosition | null = null;
    public accountType: ITradeAccountType = 'real';
    public fundName: string | null = null;
    public fundSize: number | null = null;
    public entry: number | null = null;
    public stopLoss: number | null = null;
    public takeProfit: number | null = null;
    public outcome: ITradeOutcome = 'pending';
    public pnl: number | null = null;
    public setupType: string | null = null;
    public entryTimeframe: string | null = null;
    public tsMb: boolean = false;
    public entryModel: string | null = null;
    public confirmations: string[] = [];
    public screenshot: string | null = null;
    public preTradeState: ITradePreState | null = null;
    public postTradeEmotion: ITradePostEmotion | null = null;
    public notes: string | null = null;
    public createdAt: string | null = null;

    constructor(item: any) {
        this._setId(item);
        this._setInstrument(item);
        this._setOpenedAt(item);
        this._setPosition(item);
        this._setAccountType(item);
        this._setFundName(item);
        this._setFundSize(item);
        this._setEntry(item);
        this._setStopLoss(item);
        this._setTakeProfit(item);
        this._setOutcome(item);
        this._setPnl(item);
        this._setSetupType(item);
        this._setEntryTimeframe(item);
        this._setTsMb(item);
        this._setEntryModel(item);
        this._setConfirmations(item);
        this._setScreenshot(item);
        this._setPreTradeState(item);
        this._setPostTradeEmotion(item);
        this._setNotes(item);
        this._setCreatedAt(item);
    }

    private _setId({id}: any) {
        this.id = id ?? '';
    }

    private _setInstrument({instrument}: any) {
        this.instrument = instrument ?? null;
    }

    private _setOpenedAt({openedAt}: any) {
        this.openedAt = openedAt ?? null;
    }

    private _setPosition({position}: any) {
        this.position = position ?? null;
    }

    private _setAccountType({accountType}: any) {
        this.accountType = accountType ?? 'real';
    }

    private _setFundName({fundName}: any) {
        this.fundName = fundName ?? null;
    }

    private _setFundSize({fundSize}: any) {
        this.fundSize = fundSize ?? null;
    }

    private _setEntry({entry}: any) {
        this.entry = entry ?? null;
    }

    private _setStopLoss({stopLoss}: any) {
        this.stopLoss = stopLoss ?? null;
    }

    private _setTakeProfit({takeProfit}: any) {
        this.takeProfit = takeProfit ?? null;
    }

    private _setOutcome({outcome}: any) {
        this.outcome = outcome ?? 'pending';
    }

    private _setPnl({pnl}: any) {
        this.pnl = pnl ?? null;
    }

    private _setSetupType({setupType}: any) {
        this.setupType = setupType ?? null;
    }

    private _setEntryTimeframe({entryTimeframe}: any) {
        this.entryTimeframe = entryTimeframe ?? null;
    }

    private _setTsMb({tsMb}: any) {
        this.tsMb = tsMb ?? false;
    }

    private _setEntryModel({entryModel}: any) {
        this.entryModel = entryModel ?? null;
    }

    private _setConfirmations({confirmations}: any) {
        this.confirmations = confirmations?.map((i: any) => String(i)) ?? [];
    }

    private _setScreenshot({screenshot}: any) {
        this.screenshot = screenshot ?? null;
    }

    private _setPreTradeState({preTradeState}: any) {
        this.preTradeState = preTradeState ?? null;
    }

    private _setPostTradeEmotion({postTradeEmotion}: any) {
        this.postTradeEmotion = postTradeEmotion ?? null;
    }

    private _setNotes({notes}: any) {
        this.notes = notes ?? null;
    }

    private _setCreatedAt({createdAt}: any) {
        this.createdAt = createdAt ?? null;
    }
}
