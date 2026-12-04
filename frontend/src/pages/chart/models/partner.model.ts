import {IPartner} from '../chart';

export default class PartnerModel implements IPartner {
    public instrument: string | null = null;
    public name: string | null = null;

    constructor(item: any) {
        this._setInstrument(item);
        this._setName(item);
    }

    private _setInstrument({instrument}: any) {
        this.instrument = instrument ?? null;
    }

    private _setName({name}: any) {
        this.name = name ?? null;
    }
}
