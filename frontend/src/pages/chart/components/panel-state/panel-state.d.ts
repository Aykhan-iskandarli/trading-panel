export interface IPanelState {
    kind: 'no-data' | 'error';
    instrument: string;
    onRetry?: () => void;
}
