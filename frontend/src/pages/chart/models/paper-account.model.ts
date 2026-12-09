// GET /api/paper/{account}: a demo account with its pending orders, open positions and journal.
export type IPaperAccountName = 'live' | 'replay';
export type IPaperSide = 'buy' | 'sell';
export type IPaperOrderType = 'market' | 'limit' | 'stop';

export class PaperOrderModel {
    public id: string = '';
    public instrument: string = '';
    public side: IPaperSide = 'buy';
    public type: IPaperOrderType = 'market';
    public qty: number = 0;
    public price: number | null = null;
    public tp: number | null = null;
    public sl: number | null = null;
    public time: number = 0;

    constructor(item: any) {
        this.id = item?.id ?? '';
        this.instrument = item?.instrument ?? '';
        this.side = item?.side ?? 'buy';
        this.type = item?.type ?? 'market';
        this.qty = item?.qty ?? 0;
        this.price = item?.price ?? null;
        this.tp = item?.tp ?? null;
        this.sl = item?.sl ?? null;
        this.time = item?.time ?? 0;
    }
}

export class PaperPositionModel {
    public id: string = '';
    public instrument: string = '';
    public side: IPaperSide = 'buy';
    public qty: number = 0;
    public entry: number = 0;
    public tp: number | null = null;
    public sl: number | null = null;
    public time: number = 0;
    public price: number | null = null;
    public pnl: number | null = null;

    constructor(item: any) {
        this.id = item?.id ?? '';
        this.instrument = item?.instrument ?? '';
        this.side = item?.side ?? 'buy';
        this.qty = item?.qty ?? 0;
        this.entry = item?.entry ?? 0;
        this.tp = item?.tp ?? null;
        this.sl = item?.sl ?? null;
        this.time = item?.time ?? 0;
        this.price = item?.price ?? null;
        this.pnl = item?.pnl ?? null;
    }
}

export class PaperTradeModel {
    public id: string = '';
    public instrument: string = '';
    public side: IPaperSide = 'buy';
    public qty: number = 0;
    public entry: number = 0;
    public exit: number = 0;
    public openTime: number = 0;
    public closeTime: number = 0;
    public pnl: number = 0;
    public commission: number = 0;
    public reason: string = '';
    public risk: number | null = null;

    constructor(item: any) {
        this.id = item?.id ?? '';
        this.instrument = item?.instrument ?? '';
        this.side = item?.side ?? 'buy';
        this.qty = item?.qty ?? 0;
        this.entry = item?.entry ?? 0;
        this.exit = item?.exit ?? 0;
        this.openTime = item?.open_time ?? 0;
        this.closeTime = item?.close_time ?? 0;
        this.pnl = item?.pnl ?? 0;
        this.commission = item?.commission ?? 0;
        this.reason = item?.reason ?? '';
        this.risk = item?.risk ?? null;
    }

    // Result in R (PnL / money at risk), null without an SL.
    get r(): number | null {
        return this.risk ? this.pnl / this.risk : null;
    }
}

export default class PaperAccountModel {
    public name: IPaperAccountName = 'live';
    public initial: number = 0;
    public balance: number = 0;
    public equity: number = 0;
    public openPnl: number = 0;
    public commission: number = 0;
    public clock: number = 0;
    public orders: PaperOrderModel[] = [];
    public positions: PaperPositionModel[] = [];
    public history: PaperTradeModel[] = [];   // newest first
    public prices: Record<string, number> = {};
    public lotSizes: Record<string, number> = {};

    constructor(item: any) {
        this.name = item?.name ?? 'live';
        this.initial = item?.initial ?? 0;
        this.balance = item?.balance ?? 0;
        this.equity = item?.equity ?? 0;
        this.openPnl = item?.open_pnl ?? 0;
        this.commission = item?.commission ?? 0;
        this.clock = item?.clock ?? 0;
        this.orders = item?.orders?.map((o: any) => new PaperOrderModel(o)) ?? [];
        this.positions = item?.positions?.map((p: any) => new PaperPositionModel(p)) ?? [];
        this.history = item?.history?.map((t: any) => new PaperTradeModel(t)) ?? [];
        this.prices = item?.prices ?? {};
        this.lotSizes = item?.lot_sizes ?? {};
    }

    lotSize(instrument: string): number {
        return this.lotSizes[instrument] ?? 1;
    }
}
