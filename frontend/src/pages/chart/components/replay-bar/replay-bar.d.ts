import {ITimeZone} from 'store/store';
import {IReplay, IReplayStep} from '../../chart';

export interface IReplayBar {
    replay: IReplay | null;
    picking: boolean;
    ended: boolean;
    loading: boolean;
    tf: string;
    timeZone: ITimeZone;
    onPickAgain: () => void;            // choose another start on the chart
    onCancelPicking: () => void;
    onStartAt: (t: number) => void;     // real UTC epoch seconds
    onRandom: () => void;
    onExit: () => void;
    onStep: () => void;
    onTogglePlay: () => void;
    onSpeed: (speed: number) => void;
    onStepSize: (step: IReplayStep) => void;
}
