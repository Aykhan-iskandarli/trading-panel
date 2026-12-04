import {MouseEvent, useCallback, useMemo} from 'react';
import {Button, Table} from 'antd';
import type {ColumnsType} from 'antd/es/table';
import {useStore} from 'store/store.config';
import GlassCardComponent from 'core/shared/glass-card/glass-card.component';
import {formatTime} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import CandlesIcon from 'assets/images/icons/candles.icon';
import DatabaseIcon from 'assets/images/icons/database.icon';
import {ISeriesRow, ISeriesTable} from './series-table';

const TF_ORDER = ['M1', 'M3', 'M5', 'M15', 'M30', 'H1', 'H2', 'H4', 'D', 'W'];

function SeriesTableComponent({rows, loading, onOpenChart}: ISeriesTable) {

    const translate = useLocalization();
    const timeZone = useStore('timeZone');
    const lang = useStore('lang');

    const handleOpen = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {instrument, tf} = event.currentTarget.dataset;
            if (instrument && tf) {
                onOpenChart(instrument, tf);
            }
        },
        [onOpenChart],
    );

    const columns = useMemo<ColumnsType<ISeriesRow>>(
        () => [
            {title: translate('data_col_instrument'), dataIndex: 'label', key: 'label',
                sorter: (a, b) => a.label.localeCompare(b.label)},
            {title: translate('data_col_tf'), dataIndex: 'tf', key: 'tf',
                sorter: (a, b) => TF_ORDER.indexOf(a.tf) - TF_ORDER.indexOf(b.tf)},
            {title: translate('data_col_bars'), dataIndex: 'bars', key: 'bars', align: 'right',
                render: (v: number) => v.toLocaleString(), sorter: (a, b) => a.bars - b.bars},
            {title: translate('data_col_from'), dataIndex: 'first', key: 'first',
                render: (v: number | null) => (v === null ? '—' : formatTime(v, timeZone, lang))},
            {title: translate('data_col_to'), dataIndex: 'last', key: 'last',
                render: (v: number | null) => (v === null ? '—' : formatTime(v, timeZone, lang))},
            {title: '', key: 'open', align: 'right',
                render: (_: unknown, row: ISeriesRow) => (
                    <Button size='small' type='text' icon={<CandlesIcon size={14}/>} data-instrument={row.instrument}
                            data-tf={row.tf} onClick={handleOpen} aria-label={`${translate('data_open_chart')} ${row.label} ${row.tf}`}>
                        {translate('data_open_chart')}
                    </Button>
                )},
        ],
        [translate, timeZone, lang, handleOpen],
    );

    return (
        <GlassCardComponent title={translate('data_series_title')} icon={<DatabaseIcon size={16}/>} delay={0.15}>
            <Table<ISeriesRow>
                size='small'
                rowKey='key'
                columns={columns}
                dataSource={rows}
                loading={loading}
                pagination={rows.length > 15 ? {pageSize: 15, showSizeChanger: false} : false}
                locale={{emptyText: translate('data_series_empty')}}
                scroll={{x: true}}
            />
        </GlassCardComponent>
    );
}

export default SeriesTableComponent;
