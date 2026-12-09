export interface IBuySell {
    price: number | null;       // the last (mid) price: paper orders fill there, so sell and buy show it both
    precision: number;
    disabled?: boolean;
    onSell: () => void;
    onBuy: () => void;
}
