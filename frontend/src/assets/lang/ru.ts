import {ITranslation} from './lang';

export const ru: ITranslation = {
    lang_key: 'ru',
    app_name: 'ZEN Chart',
    app_tagline: 'График стратегии',

    nav_chart: 'График',
    nav_replay: 'Реплей',
    nav_scenarios: 'Сценарии',
    soon: 'Скоро',
    language: 'Язык',

    instrument: 'Инструмент',
    timeframe: 'Таймфрейм',
    partner: 'Партнёр',
    partner_none: 'Один график',
    time_zone: 'Часовой пояс',
    tz_ny: 'Нью-Йорк',
    tz_baku: 'Баку',
    tz_utc: 'UTC',
    sync_charts: 'Синхронизировать графики',
    main_chart: 'Основной',
    partner_chart: 'Партнёр',

    indicators: 'Индикатор',
    ind_loading: 'Индикаторы считаются…',
    ind_partners: 'Партнёры',
    ind_tf_chart: 'График',
    ind_sd_tf: 'Таймфрейм SD',
    ind_smtf_sub15: 'SMT-F не показывается ниже 15m (как в индикаторе)',

    source_oanda: 'OANDA {{tf}}',
    source_resampled: 'построен из {{tf}}',
    forming_bar: 'формируется',
    tf_unavailable: 'Нет данных для этого таймфрейма',

    chart_no_data_title: 'Данных пока нет',
    chart_no_data_desc: 'Данные OANDA для {{instrument}} не синхронизированы. В папке backend:',
    chart_error_title: 'Нет связи с бэкендом',
    chart_error_desc: 'API запущен? В папке backend/:',
    retry: 'Повторить',
    loading: 'Загрузка…',
    loading_history: 'Загружаются старые свечи…',
    history_start: 'Начало истории',

    not_found_title: 'Страница не найдена',
    not_found_desc: 'Такой страницы нет или она перемещена.',
    go_home: 'Вернуться к графику',
    attribution: 'Графики:',
};
