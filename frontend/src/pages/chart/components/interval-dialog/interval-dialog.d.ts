export interface IIntervalDialog {
    open: boolean;
    initial: string;                    // the key typed on the chart that opened it
    timeframes: string[];               // what this symbol has data for
    onApply: (tf: string) => void;
    onClose: () => void;
}
