import {ITranslation} from './lang';

export const en: ITranslation = {
    lang_key: 'en',
    app_name: 'ZEN Chart',
    app_tagline: 'Strategy chart',

    nav_chart: 'Chart',
    nav_replay: 'Replay',
    nav_scenarios: 'Scenarios',
    soon: 'Soon',
    language: 'Language',

    instrument: 'Instrument',
    timeframe: 'Timeframe',
    partner: 'Partner',
    partner_none: 'Single chart',
    time_zone: 'Time zone',
    tz_ny: 'New York',
    tz_baku: 'Baku',
    tz_utc: 'UTC',
    sync_charts: 'Sync charts',
    main_chart: 'Main',
    partner_chart: 'Partner',

    indicators: 'Indicator',
    ind_loading: 'Computing indicators…',
    ind_partners: 'Partners',
    ind_tf_chart: 'Chart',
    ind_sd_tf: 'SD timeframe',
    ind_smtf_sub15: 'SMT-F is not shown below 15m (as in the indicator)',

    source_oanda: 'OANDA {{tf}}',
    source_resampled: 'built from {{tf}}',
    forming_bar: 'forming',
    tf_unavailable: 'No data for this timeframe',

    chart_no_data_title: 'No data yet',
    chart_no_data_desc: 'OANDA data for {{instrument}} has not been synced. In the backend folder:',
    chart_error_title: 'Cannot reach the backend',
    chart_error_desc: 'Is the API running? In the backend/ folder:',
    retry: 'Try again',
    loading: 'Loading…',
    loading_history: 'Loading older bars…',
    history_start: 'Start of history',

    not_found_title: 'Page not found',
    not_found_desc: 'The page you are looking for does not exist or has moved.',
    go_home: 'Back to the chart',
    attribution: 'Charts by',
};
