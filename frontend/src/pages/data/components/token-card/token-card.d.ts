import {IOandaEnvironment, ISaveTokenParams} from '../../data';

export interface ITokenCard {
    configured: boolean;
    environment: IOandaEnvironment;
    saving: boolean;
    onSave: (params: ISaveTokenParams) => void;
}
