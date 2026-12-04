import {IOandaEnvironment, ISaveTokenParams} from '../../data';

export interface ITokenCard {
    configured: boolean;
    unreachable: boolean;      // the API did not answer: say so instead of "no token"
    environment: IOandaEnvironment;
    saving: boolean;
    onSave: (params: ISaveTokenParams) => void;
}
