export type IIndicatorSection = 'favorites' | 'mine' | 'technicals' | 'community';

export interface IIndicatorsDialog {
    open: boolean;
    favorites: string[];                   // starred: 'zen' or a built-in id
    zenOn: boolean;                        // ZEN shown on the chart
    zenLocked?: boolean;                   // not VIP: ZEN is listed with a VIP badge but cannot be added
    counts: Record<string, number>;        // how many of each built-in are on the chart
    onAdd: (id: string) => void;           // 'zen' or a built-in id
    onToggleFavorite: (id: string) => void;
    onClose: () => void;
}
