import colors from 'assets/styles/abstracts/color';
import {IBackendSettings, IIndicatorParams} from '../chart';

// Pine input defaults (zen-indicator.pine). sdShowCur is on here: the chart's own last 2 bars.
export const DEFAULT_INDICATOR_PARAMS: IIndicatorParams = {
    sdNumCandles: 4,
    sdStartOffset: 25,
    sdSpacing: 4,
    sdCandleWidth: 2,
    sdShowCur: true,
    sdTpLine: true,
    sdTpBars: 8,
    sdExtra1On: false,
    sdExtra1Tf: 'H1',
    sdExtra2On: false,
    sdExtra2Tf: 'M15',
    sdBullCandle: '',
    sdBearCandle: '',
    sdBullDot: colors.sdBull,
    sdBearDot: colors.sdBear,
    sdTpColor: '#FFEB3B',
    smtfTf: 'chart',
    smtfNoFvgAsDiv: false,
    smtfHideSub15: true,
    smtfMaxGaps: 50,
    smtfBoxExtBars: 10,
    smtfLookbackDays: 90,
    smtfShowTfTag: true,
    smtfTf2On: false,
    smtfTf2: 'H4',
    smtfCeLine: true,
    smtfBullColor: colors.smtBullLine,
    smtfBearColor: colors.smtBearLine,
    smtfLabelColor: '#FFFFFF',   // Pine smtLabelColor color.white
    ssmtSession: 'all',
    ssmtSymmetric: false,
    ssmtMaxMarks: 10,
    ssmtQBoxes: true,
    ssmtBullColor: colors.ssmtBull,
    ssmtBearColor: colors.ssmtBear,
    smtLen: 3,
    smtMinDist: 3,
    smtMaxDistL: 15,
    smtMaxDistH: 10,
    smtTolPct: 0.01,
    smtSymmetric: false,
    smtBullColor: colors.smtSwingBull,
    smtBearColor: colors.smtSwingBear,
    heavyLookbackBars: 1500,
};

// Saved inputs from an older version: unknown keys dropped, missing ones get their defaults.
export const mergeIndicatorParams = (saved: unknown, base: IIndicatorParams = DEFAULT_INDICATOR_PARAMS): IIndicatorParams => {
    const out = {...base} as Record<string, unknown>;
    if (saved && typeof saved === 'object') {
        for (const [key, value] of Object.entries(saved as Record<string, unknown>)) {
            if (key in out && typeof value === typeof out[key]) {
                out[key] = value;
            }
        }
    }
    return out as unknown as IIndicatorParams;
};

// The inputs that differ from the defaults: the only ones kept in the browser.
export const indicatorOverrides = (p: IIndicatorParams, base: IIndicatorParams = DEFAULT_INDICATOR_PARAMS): Partial<IIndicatorParams> => {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(p)) {
        if (value !== (base as unknown as Record<string, unknown>)[key]) {
            out[key] = value;
        }
    }
    return out as Partial<IIndicatorParams>;
};

// Only what changes the computed objects: a colour change must not ask the server again.
export const toBackendSettings = (p: IIndicatorParams): IBackendSettings => ({
    sd_num_candles: p.sdNumCandles,
    sd_start_offset: p.sdStartOffset,
    sd_spacing: p.sdSpacing,
    sd_candle_width: p.sdCandleWidth,
    sd_show_cur: p.sdShowCur,
    sd_tp_line: p.sdTpLine,
    sd_tp_bars: p.sdTpBars,
    sd_extra1_on: p.sdExtra1On,
    sd_extra1_tf: p.sdExtra1Tf,
    sd_extra2_on: p.sdExtra2On,
    sd_extra2_tf: p.sdExtra2Tf,
    smtf_tf: p.smtfTf,
    smtf_no_fvg_as_div: p.smtfNoFvgAsDiv,
    smtf_hide_sub15: p.smtfHideSub15,
    smtf_max_gaps: p.smtfMaxGaps,
    smtf_box_ext_bars: p.smtfBoxExtBars,
    smtf_lookback_days: p.smtfLookbackDays,
    smtf_show_tf_tag: p.smtfShowTfTag,
    smtf_tf2_on: p.smtfTf2On,
    smtf_tf2: p.smtfTf2,
    ssmt_session: p.ssmtSession,
    ssmt_symmetric: p.ssmtSymmetric,
    ssmt_max_marks: p.ssmtMaxMarks,
    smt_len: p.smtLen,
    smt_min_dist: p.smtMinDist,
    smt_max_dist_l: p.smtMaxDistL,
    smt_max_dist_h: p.smtMaxDistH,
    smt_tol_pct: p.smtTolPct,
    smt_symmetric: p.smtSymmetric,
    ssmt_lookback_bars: p.heavyLookbackBars,
});
