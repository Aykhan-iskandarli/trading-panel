import {IRect, ISnapshotAction} from '../../helpers/snapshot';

export interface ISnipOverlay {
    onAction: (action: ISnapshotAction, region: IRect) => void;   // copy / download / open the chosen part
    onClose: () => void;
}
