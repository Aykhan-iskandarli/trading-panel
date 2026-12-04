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
};
const EN_WEEKDAY_INDEX: Record<string, number> = {Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6};

const partFormatters = new Map<ITimeZone, Intl.DateTimeFormat>();

// "C. 13.11.26 02:30" (with date) or "02:30", in the given zone. Same layout in every language.
export const formatTime = (utcSeconds: number, timeZone: ITimeZone, lang: ILang, withDate = true): string => {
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
        });
        partFormatters.set(timeZone, formatter);
    }
    const parts = formatter.formatToParts(new Date(utcSeconds * 1000));
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
    const clock = `${get('hour')}:${get('minute')}`;
    if (!withDate) {
        return clock;
    }
    const weekday = WEEKDAYS[lang][EN_WEEKDAY_INDEX[get('weekday')] ?? 0];
    return `${weekday} ${get('day')}.${get('month')}.${get('year')} ${clock}`;
};

export const LOCALE_BY_LANG: Record<string, string> = {az: 'az-Latn-AZ', en: 'en-GB', ru: 'ru-RU'};
