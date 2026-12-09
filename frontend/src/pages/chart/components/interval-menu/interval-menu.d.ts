export interface IIntervalMenu {
    timeframes: string[];          // every interval the app knows, in order
    available: string[];           // what this symbol has data for (the rest is shown greyed)
    current: string;
    favorites: string[];
    onPick: (tf: string) => void;
    onToggleFavorite: (tf: string) => void;
    touch?: boolean;               // phone sheet: taller rows, stars always shown, no popup box of its own
}
