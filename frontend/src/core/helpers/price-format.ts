// Decimal places a series needs, read from its prices (OANDA mid prices carry one extra digit).
export const detectPrecision = (prices: number[], max = 5): number => {
    let precision = 0;
    for (const price of prices.slice(-200)) {
        const text = String(price);
        const dot = text.indexOf('.');
        if (dot >= 0) {
            precision = Math.max(precision, text.length - dot - 1);
        }
        if (precision >= max) {
            return max;
        }
    }
    return precision;
};

export const formatPrice = (value: number | null, precision: number): string => {
    if (value === null) {
        return '—';
    }
    // TradingView groups thousands: 3,769.710
    const [whole, fraction] = value.toFixed(precision).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return fraction ? `${grouped}.${fraction}` : grouped;
};

export const formatPercent = (value: number | null): string => {
    if (value === null || !Number.isFinite(value)) {
        return '—';
    }
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
};

export const formatVolume = (value: number | null): string => {
    if (value === null) {
        return '—';
    }
    return value >= 1000 ? `${(value / 1000).toFixed(1)}K` : String(value);
};
