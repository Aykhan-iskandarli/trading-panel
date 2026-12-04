import {ITranslation} from './lang';

export const az: ITranslation = {
    lang_key: 'az',
    app_name: 'ZEN Chart',
    app_tagline: 'Strategiya qrafiki',

    nav_chart: 'Qrafik',
    nav_replay: 'Replay',
    nav_scenarios: 'Ssenarilər',
    soon: 'Tezliklə',
    language: 'Dil',

    instrument: 'Alət',
    timeframe: 'Timeframe',
    partner: 'Partnyor',
    partner_none: 'Tək qrafik',
    time_zone: 'Vaxt zonası',
    tz_ny: 'New York',
    tz_baku: 'Bakı',
    tz_utc: 'UTC',
    sync_charts: 'Qrafikləri sinxronla',
    main_chart: 'Əsas',
    partner_chart: 'Partnyor',

    indicators: 'İndikator',
    ind_loading: 'İndikatorlar hesablanır…',
    ind_partners: 'Partnyorlar',
    ind_tf_chart: 'Qrafik',
    ind_sd_tf: 'SD timeframe',
    ind_smtf_sub15: 'SMT-F 15m-dən aşağıda göstərilmir (indikatordakı kimi)',

    source_oanda: 'OANDA {{tf}}',
    source_resampled: '{{tf}}-dən qurulub',
    forming_bar: 'formalaşır',
    tf_unavailable: 'Bu timeframe üçün data yoxdur',

    chart_no_data_title: 'Data hələ yoxdur',
    chart_no_data_desc: '{{instrument}} üçün OANDA datası sync olunmayıb. Backend qovluğunda:',
    chart_error_title: 'Backend-ə qoşulmaq olmadı',
    chart_error_desc: 'API işləyirmi? backend/ qovluğunda:',
    retry: 'Yenidən cəhd et',
    loading: 'Yüklənir…',
    loading_history: 'Köhnə şamlar yüklənir…',
    history_start: 'Tarixin əvvəli',

    not_found_title: 'Səhifə tapılmadı',
    not_found_desc: 'Axtardığın səhifə yoxdur və ya köçürülüb.',
    go_home: 'Qrafikə qayıt',
    attribution: 'Qrafiklər',
};
