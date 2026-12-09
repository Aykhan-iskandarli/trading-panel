// GET /api/quotes: one row per instrument, for the symbol list.
export default class QuoteModel {
    public instrument: string | null = null;
    public price: number | null = null;
    public prevClose: number | null = null;
    public changePct: number | null = null;
    public time: number | null = null;

    constructor(item: any) {
        this.instrument = item?.instrument ?? null;
        this.price = item?.price ?? null;
        this.prevClose = item?.prev_close ?? null;
        this.changePct = item?.change_pct ?? null;
        this.time = item?.time ?? null;
    }
}
