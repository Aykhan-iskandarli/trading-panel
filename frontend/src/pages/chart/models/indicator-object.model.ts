import {IIndicatorObject} from '../chart';

export default class IndicatorObjectModel implements IIndicatorObject {
    public module: string | null = null;
    public type: string | null = null;
    public timeStart: number | null = null;
    public timeEnd: number | null = null;
    public anchorTime: number | null = null;
    public createdAt: number | null = null;
    public removedAt: number | null = null;
    public price: number | null = null;
    public priceTop: number | null = null;
    public priceBottom: number | null = null;
    public side: 'bull' | 'bear' | null = null;
    public text: string | null = null;
    public tooltip: string | null = null;
    public partners: string[] = [];
    public priceEnd: number | null = null;
    public dashed: boolean = false;
    public slot: number | null = null;
    public slotEnd: number | null = null;

    constructor(item: any) {
        this._setModule(item);
        this._setType(item);
        this._setTimeStart(item);
        this._setTimeEnd(item);
        this._setAnchorTime(item);
        this._setCreatedAt(item);
        this._setRemovedAt(item);
        this._setPrice(item);
        this._setPriceTop(item);
        this._setPriceBottom(item);
        this._setSide(item);
        this._setText(item);
        this._setTooltip(item);
        this._setPartners(item);
        this._setPriceEnd(item);
        this._setDashed(item);
        this._setSlot(item);
        this._setSlotEnd(item);
    }

    private _setModule({module}: any) {
        this.module = module ?? null;
    }

    private _setType({type}: any) {
        this.type = type ?? null;
    }

    private _setTimeStart({time_start}: any) {
        this.timeStart = time_start ?? null;
    }

    private _setTimeEnd({time_end}: any) {
        this.timeEnd = time_end ?? null;
    }

    private _setAnchorTime({anchor_time}: any) {
        this.anchorTime = anchor_time ?? null;
    }

    private _setCreatedAt({created_at}: any) {
        this.createdAt = created_at ?? null;
    }

    private _setRemovedAt({removed_at}: any) {
        this.removedAt = removed_at ?? null;
    }

    private _setPrice({price}: any) {
        this.price = price ?? null;
    }

    private _setPriceTop({price_top}: any) {
        this.priceTop = price_top ?? null;
    }

    private _setPriceBottom({price_bottom}: any) {
        this.priceBottom = price_bottom ?? null;
    }

    private _setSide({side}: any) {
        this.side = side === 'bull' || side === 'bear' ? side : null;
    }

    private _setText({text}: any) {
        this.text = text ?? null;
    }

    private _setTooltip({tooltip}: any) {
        this.tooltip = tooltip ?? null;
    }

    private _setPartners({partners}: any) {
        this.partners = partners ?? [];
    }

    private _setPriceEnd({price_end}: any) {
        this.priceEnd = price_end ?? null;
    }

    private _setDashed({dashed}: any) {
        this.dashed = dashed ?? false;
    }

    private _setSlot({slot}: any) {
        this.slot = slot ?? null;
    }

    private _setSlotEnd({slot_end}: any) {
        this.slotEnd = slot_end ?? null;
    }
}
