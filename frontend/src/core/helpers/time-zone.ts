import {UTCTimestamp} from 'lightweight-charts';
import {ITimeZone} from 'store/store';
import {ILang} from 'assets/lang/lang';

export const TIME_ZONES: {value: ITimeZone; labelKey: string}[] = [
    {value: 'America/New_York', labelKey: 'tz_ny'},
    {value: 'Asia/Baku', labelKey: 'tz_baku'},
    {value: 'UTC', labelKey: 'tz_utc'},
];

const offsetFormatters = new Map<ITimeZone, Intl.DateTimeFormat>();
const offsetCache = new Map<string, number>();

const getOffsetFormatter = (timeZone: ITimeZone): Intl.DateTimeFormat => {
    let formatter = offsetFormatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        offsetFormatters.set(timeZone, formatter);
    }
    return formatter;
};

// Seconds to add to a UTC epoch to get the wall-clock time in timeZone (DST-aware).
export const zoneOffsetSeconds = (utcSeconds: number, timeZone: ITimeZone): number => {
    if (timeZone === 'UTC') {
        return 0;
    }
    // Offsets only change on whole hours or half hours: cache per half hour.
    const key = `${timeZone}|${Math.floor(utcSeconds / 1800)}`;
    const cached = offsetCache.get(key);
    if (cached !== undefined) {
        return cached;
    }
    const parts = getOffsetFormatter(timeZone).formatToParts(new Date(utcSeconds * 1000));
    const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const wallAsUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) / 1000;
    const offset = wallAsUtc - utcSeconds;
    offsetCache.set(key, offset);
    return offset;
};

// lightweight-charts labels its axis in UTC. To show another zone, the bars handed to the
// chart are moved by that zone's offset; data and logic keep real UTC times.
export const toChartTime = (utcSeconds: number, timeZone: ITimeZone): UTCTimestamp => {
    return (utcSeconds + zoneOffsetSeconds(utcSeconds, timeZone)) as UTCTimestamp;
};

// Monday first. Own names: browsers' locale data for "az" is uneven (e.g. "M11" for November).
const WEEKDAYS: Record<ILang, string[]> = {
    az: ['B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.', 'B.'],
    en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    tr: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
};
const EN_WEEKDAY_INDEX: Record<string, number> = {Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6};

const partFormatters = new Map<ITimeZone, Intl.DateTimeFormat>();

// "C. 13.11.26 02:30" (with date) or "02:30", in the given zone. Same layout in every language.
// 12-hour clock: 13:05 -> 1:05 PM (TradingView's Time hours format).
const clock12 = (hour: number, rest: string): string => `${hour % 12 || 12}:${rest} ${hour < 12 ? 'AM' : 'PM'}`;

export const formatTime = (utcSeconds: number, timeZone: ITimeZone, lang: ILang, withDate = true,
                           withSeconds = false, style: {hour12?: boolean; weekday?: boolean} = {}): string => {
    let formatter = partFormatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hourCycle: 'h23',
            weekday: 'short',
            year: '2-digit',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        partFormatters.set(timeZone, formatter);
    }
    const parts = formatter.formatToParts(new Date(utcSeconds * 1000));
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
    const rest = `${get('minute')}${withSeconds ? `:${get('second')}` : ''}`;
    const clock = style.hour12 ? clock12(Number(get('hour')), rest) : `${get('hour')}:${rest}`;
    if (!withDate) {
        return clock;
    }
    const weekday = WEEKDAYS[lang][EN_WEEKDAY_INDEX[get('weekday')] ?? 0];
    const date = `${get('day')}.${get('month')}.${get('year')} ${clock}`;
    return style.weekday === false ? date : `${weekday} ${date}`;
};

export const LOCALE_BY_LANG: Record<string, string> = {az: 'az-Latn-AZ', en: 'en-GB', ru: 'ru-RU', tr: 'tr-TR'};

const MONTHS: Record<ILang, string[]> = {
    az: ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    ru: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
    tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
};

// Time axis marks like TradingView: "2026", "Dec", "8", "12:00". Chart times are wall-clock, so read as UTC.
// type: lightweight-charts TickMarkType (0 year, 1 month, 2 day, 3 time, 4 time with seconds).
export const tickMarkText = (chartSeconds: number, type: number, lang: ILang, hour12 = false): string => {
    const d = new Date(chartSeconds * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    if (type === 0) {
        return String(d.getUTCFullYear());
    }
    if (type === 1) {
        return MONTHS[lang][d.getUTCMonth()];
    }
    if (type === 2) {
        return String(d.getUTCDate());
    }
    const rest = `${pad(d.getUTCMinutes())}${type === 4 ? `:${pad(d.getUTCSeconds())}` : ''}`;
    return hour12 ? clock12(d.getUTCHours(), rest) : `${pad(d.getUTCHours())}:${rest}`;
};
