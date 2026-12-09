export interface IBuySell {
    price: number | null;       // the last (mid) price: paper orders fill there, so sell and buy show it both
    precision: number;
    disabled?: boolean;
    onSell: () => void;
    onBuy: () => void;
    onHide?: () => void;       // right-click › Hide buy/sell buttons
    onSettings?: () => void;   // right-click › Settings (the Trading section)
}
