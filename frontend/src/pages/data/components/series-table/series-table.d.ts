export interface ISeriesRow {
    key: string;
    instrument: string;
    label: string;
    tf: string;
    bars: number;
    first: number | null;
    last: number | null;
}

export interface ISeriesTable {
    rows: ISeriesRow[];
    loading: boolean;
    onOpenChart: (instrument: string, tf: string) => void;
}
