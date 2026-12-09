export const formatNumber = (value: number | null, digits = 0): string => {
    if (value === null || value === undefined) {
        return '0';
    }
    return new Intl.NumberFormat('en-US', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(value);
};

// İşarəli məbləğ: +$1,250.00 / −$320.50
export const formatMoney = (value: number | null, signed = true): string => {
    const amount = value ?? 0;
    const formatted = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Math.abs(amount));
    if (!signed || amount === 0) {
        return `$${formatted}`;
    }
    return `${amount > 0 ? '+' : '−'}$${formatted}`;
};

export const formatPercent = (value: number | null): string => {
    if (value === null || value === undefined) {
        return '—';
    }
    return `${value.toFixed(1)}%`;
};

export const formatRR = (value: number | null): string => {
    if (value === null || value === undefined) {
        return '—';
    }
    return `1:${value.toFixed(value >= 10 ? 0 : 1)}`;
};

// `toLocaleString()`-un defolt (brauzer lokalına bağlı, adətən ABŞ formatı
// AY/GÜN/İL) yerinə həmişə GÜN.AY.İL SAAT:DƏQİQƏ sırası ilə göstərir.
export const formatDateTime = (value: string | Date | null): string => {
    if (!value) {
        return '—';
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return '—';
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const formatDate = (value: string | Date | null): string => {
    return formatDateTime(value).split(' ')[0];
};

export const downloadJson = (data: unknown, fileName: string): void => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
};
