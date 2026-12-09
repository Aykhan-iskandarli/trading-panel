import {ChangeEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {Input, Modal, Popconfirm, Popover, Segmented, Select, Table, TableColumnsType} from 'antd';
import classNames from 'classnames';
import {computeStats, plannedRR} from 'journal/core/helpers/trade-stats';
import {formatDateTime, formatMoney, formatPercent, formatRR} from 'journal/core/helpers/format';
import {successToast} from 'journal/core/shared/toast/toast';
import ButtonComponent from 'journal/core/shared/button/button.component';
import PageHeaderComponent from 'journal/core/shared/page-header/page-header.component';
import EmptyStateComponent from 'journal/core/shared/empty-state/empty-state.component';
import CountUpComponent from 'journal/core/shared/count-up/count-up.component';
import useLocalization from 'journal/assets/lang';
import PlusIcon from 'journal/assets/images/icons/plus.icon';
import SearchIcon from 'journal/assets/images/icons/search.icon';
import EditIcon from 'journal/assets/images/icons/edit.icon';
import TrashIcon from 'journal/assets/images/icons/trash.icon';
import ImageIcon from 'journal/assets/images/icons/image.icon';
import TrendingUpIcon from 'journal/assets/images/icons/trending-up.icon';
import TradeModel from './models/trade.model';
import {useGetTrades} from './actions/trades.query';
import {useDeleteTrade} from './actions/trades.mutation';
import TradeFormComponent from './components/trade-form/trade-form.component';
import FlyingCardComponent from './components/flying-card/flying-card.component';
import {accountTypes, outcomeLabelKey, outcomes} from './trades.constants';
import {ITradeFilter} from './trades.d';
import './trades.style.scss';

const initialFilter: ITradeFilter = {outcome: 'all', accountType: 'all', search: ''};

const HIGHLIGHT_MS = 2400;

const formatCount = (value: number) => String(Math.round(value));

function TradesComponent() {

    const translate = useLocalization();
    const [searchParams, setSearchParams] = useSearchParams();
    const {data: trades, isLoading} = useGetTrades();
    const {mutate: deleteTrade} = useDeleteTrade();

    const [filter, setFilter] = useState<ITradeFilter>(initialFilter);
    const [formOpen, setFormOpen] = useState<boolean>(false);
    const [editing, setEditing] = useState<TradeModel | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [flight, setFlight] = useState<TradeModel | null>(null);
    const [highlight, setHighlight] = useState<string | null>(null);

    // Header-dəki "Trade əlavə et" düyməsi bura `?new=1` ilə gəlir.
    useEffect(() => {
        if (searchParams.get('new') !== '1') {
            return;
        }
        setEditing(null);
        setFormOpen(true);
        setSearchParams({}, {replace: true});
    }, [searchParams, setSearchParams]);

    const filtered = useMemo(
        () => {
            const search = filter.search.trim().toLowerCase();
            return (trades ?? []).filter((trade) => {
                if (filter.outcome !== 'all' && trade.outcome !== filter.outcome) {
                    return false;
                }
                if (filter.accountType !== 'all' && trade.accountType !== filter.accountType) {
                    return false;
                }
                if (!search) {
                    return true;
                }
                return [trade.instrument, trade.setupType, trade.entryModel, trade.notes, ...trade.confirmations]
                    .some((value) => value?.toLowerCase().includes(search));
            });
        },
        [trades, filter],
    );

    const stats = useMemo(() => computeStats(filtered), [filtered]);

    const handleAdd = useCallback(
        () => {
            setEditing(null);
            setFormOpen(true);
        },
        [],
    );

    const handleEdit = useCallback(
        (trade: TradeModel) => {
            setEditing(trade);
            setFormOpen(true);
        },
        [],
    );

    const handleCloseForm = useCallback(
        () => {
            setFormOpen(false);
        },
        [],
    );

    const handleDelete = useCallback(
        (id: string) => {
            deleteTrade(id, {
                onSuccess: () => successToast(translate('trades_deleted')),
            });
        },
        [deleteTrade, translate],
    );

    const handleClosePreview = useCallback(
        () => {
            setPreview(null);
        },
        [],
    );

    const handleOutcomeChange = useCallback(
        (value: ITradeFilter['outcome']) => {
            setFilter((current) => ({...current, outcome: value}));
        },
        [],
    );

    const handleAccountChange = useCallback(
        (value: ITradeFilter['accountType']) => {
            setFilter((current) => ({...current, accountType: value}));
        },
        [],
    );

    const handleSearchChange = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            setFilter((current) => ({...current, search: event.target.value}));
        },
        [],
    );

    const handleRow = useCallback(
        (trade: TradeModel, index?: number) => ({
            style: {animationDelay: `${Math.min(index ?? 0, 15) * 35}ms`},
            className: classNames({
                'trades__row': true,
                'trades__row--landed': highlight === trade.id,
                'trades__row--shake': highlight === trade.id && trade.outcome === 'loss',
            }),
        }),
        [highlight],
    );

    const handleSaved = useCallback(
        (trade: TradeModel) => {
            setFlight(trade);
        },
        [],
    );

    // Kart sətrə düşəndə sətir bir anlıq parlayır (SL-dirsə həm də titrəyir).
    const handleLanded = useCallback(
        () => {
            setHighlight(flight?.id ?? null);
            setFlight(null);
        },
        [flight],
    );

    useEffect(() => {
        if (!highlight) {
            return;
        }
        const timeout = window.setTimeout(() => setHighlight(null), HIGHLIGHT_MS);
        return () => window.clearTimeout(timeout);
    }, [highlight]);

    const outcomeFilterOptions = useMemo(
        (): {value: ITradeFilter['outcome']; label: string}[] => [
            {value: 'all', label: translate('all')},
            ...outcomes.map((value) => ({value, label: translate(outcomeLabelKey[value])})),
        ],
        [translate],
    );

    const accountFilterOptions = useMemo(
        () => [
            {value: 'all', label: translate('all')},
            ...accountTypes.map((value) => ({value, label: translate(`trade_account_${value}`)})),
        ],
        [translate],
    );

    const columns: TableColumnsType<TradeModel> = useMemo(
        () => [
            {
                title: translate('trades_col_date'),
                dataIndex: 'openedAt',
                key: 'openedAt',
                width: 150,
                sorter: (a, b) => (a.openedAt ?? '').localeCompare(b.openedAt ?? ''),
                render: (value: string | null) => <span className='trades__date'>{formatDateTime(value)}</span>,
            },
            {
                title: translate('trades_col_screenshot'),
                dataIndex: 'screenshot',
                key: 'screenshot',
                width: 96,
                // Üzərinə gələndə böyük önizləmə, basanda tam ekran.
                render: (value: string | null) => (value
                    ? (
                        <Popover
                            content={<img src={value} alt='' className='trades__quick-image'/>}
                            placement='right'
                            mouseEnterDelay={0.15}
                            overlayClassName='trades__quick'
                            arrow={false}
                        >
                            <button
                                type='button'
                                className='trades__thumb'
                                onClick={() => setPreview(value)}
                                aria-label={translate('trade_open_screenshot')}
                            >
                                <img src={value} alt='' loading='lazy'/>
                            </button>
                        </Popover>
                    )
                    : (
                        <span className='trades__thumb trades__thumb--empty' aria-hidden='true'>
                            <ImageIcon size={14}/>
                        </span>
                    )
                ),
            },
            {
                title: translate('trades_col_instrument'),
                key: 'instrument',
                render: (_, trade) => (
                    <div className='trades__instrument'>
                        <span className='trades__instrument-name'>{trade.instrument ?? '—'}</span>
                        {trade.position
                            ? <span className={`trades__tag trades__tag--${trade.position}`}>{translate(`trade_position_${trade.position}`)}</span>
                            : null
                        }
                        {trade.accountType === 'funded'
                            ? <span className='trades__tag trades__tag--funded'>{trade.fundName ?? translate('trade_account_funded')}</span>
                            : null
                        }
                    </div>
                ),
            },
            {
                title: translate('trades_col_setup'),
                key: 'setup',
                render: (_, trade) => (
                    <div className='trades__setup'>
                        <span>{trade.setupType ?? '—'}</span>
                        {trade.entryTimeframe ? <span className='trades__muted'>{trade.entryTimeframe}</span> : null}
                    </div>
                ),
            },
            {
                title: translate('trades_col_rr'),
                key: 'rr',
                width: 80,
                render: (_, trade) => <span className='trades__mono'>{formatRR(plannedRR(trade))}</span>,
            },
            {
                title: translate('trades_col_outcome'),
                dataIndex: 'outcome',
                key: 'outcome',
                width: 100,
                render: (value: TradeModel['outcome']) => (
                    <span className={`trades__outcome trades__outcome--${value}`}>{translate(outcomeLabelKey[value])}</span>
                ),
            },
            {
                title: translate('trades_col_pnl'),
                dataIndex: 'pnl',
                key: 'pnl',
                width: 130,
                align: 'right',
                sorter: (a, b) => (a.pnl ?? 0) - (b.pnl ?? 0),
                render: (value: number | null, trade) => {
                    const tone = trade.outcome === 'pending' ? 'none' : (value ?? 0) > 0 ? 'profit' : (value ?? 0) < 0 ? 'loss' : 'none';
                    return (
                        <span className={`trades__mono trades__pnl trades__pnl--${tone}`}>
                            {trade.outcome === 'pending' ? '—' : formatMoney(value)}
                        </span>
                    );
                },
            },
            {
                title: translate('trades_col_mood'),
                key: 'mood',
                render: (_, trade) => (
                    <span className='trades__muted'>
                        {trade.preTradeState ? translate(`pre_${trade.preTradeState}`) : '—'}
                        {' → '}
                        {trade.postTradeEmotion ? translate(`post_${trade.postTradeEmotion}`) : '—'}
                    </span>
                ),
            },
            {
                title: translate('trades_col_actions'),
                key: 'actions',
                width: 130,
                align: 'right',
                render: (_, trade) => (
                    <div className='trades__actions'>
                        <button
                            type='button'
                            className='trades__action'
                            onClick={() => handleEdit(trade)}
                            aria-label={translate('edit')}
                            title={translate('edit')}
                        >
                            <EditIcon size={15}/>
                        </button>
                        <Popconfirm
                            title={translate('trades_delete_confirm')}
                            okText={translate('delete')}
                            cancelText={translate('cancel')}
                            okButtonProps={{danger: true}}
                            onConfirm={() => handleDelete(trade.id)}
                        >
                            <button
                                type='button'
                                className='trades__action trades__action--danger'
                                aria-label={translate('delete')}
                                title={translate('delete')}
                            >
                                <TrashIcon size={15}/>
                            </button>
                        </Popconfirm>
                    </div>
                ),
            },
        ],
        [translate, handleEdit, handleDelete],
    );

    return (
        <div className='trades'>
            <PageHeaderComponent
                title={translate('trades_title')}
                subtitle={translate('trades_subtitle')}
                icon={<TrendingUpIcon size={22}/>}
                extra={(
                    <ButtonComponent type='primary' gradient icon={<PlusIcon size={16}/>} onClick={handleAdd}>
                        {translate('trades_add')}
                    </ButtonComponent>
                )}
            />

            <div className='trades__summary'>
                <div className='trades__summary-item'>
                    <span className='section-label'>{translate('dashboard_total_trades')}</span>
                    <CountUpComponent value={stats.total} format={formatCount} className='trades__summary-value'/>
                </div>
                <div className='trades__summary-item'>
                    <span className='section-label'>{translate('dashboard_win_rate')}</span>
                    <CountUpComponent value={stats.winRate} format={formatPercent} className='trades__summary-value'/>
                </div>
                <div className='trades__summary-item'>
                    <span className='section-label'>{translate('dashboard_net_pnl')}</span>
                    <CountUpComponent
                        value={stats.netPnl}
                        format={formatMoney}
                        className={`trades__summary-value trades__pnl--${stats.netPnl > 0 ? 'profit' : stats.netPnl < 0 ? 'loss' : 'none'}`}
                    />
                </div>
            </div>

            <div className='trades__filters'>
                <Segmented
                    options={outcomeFilterOptions}
                    value={filter.outcome}
                    onChange={handleOutcomeChange}
                />
                <Select
                    className='trades__account'
                    options={accountFilterOptions}
                    value={filter.accountType}
                    onChange={handleAccountChange}
                    aria-label={translate('trade_account_type')}
                />
                <Input
                    className='trades__search'
                    prefix={<SearchIcon size={15}/>}
                    placeholder={translate('trades_search_placeholder')}
                    value={filter.search}
                    onChange={handleSearchChange}
                    allowClear
                    aria-label={translate('search')}
                />
            </div>

            <div className='trades__table'>
                <Table<TradeModel>
                    rowKey='id'
                    columns={columns}
                    dataSource={filtered}
                    loading={isLoading}
                    onRow={handleRow}
                    pagination={{pageSize: 15, hideOnSinglePage: true, showSizeChanger: false}}
                    scroll={{x: 980}}
                    locale={{
                        emptyText: (
                            <EmptyStateComponent
                                icon={<TrendingUpIcon size={26}/>}
                                title={translate('trades_empty_title')}
                                description={translate('trades_empty_desc')}
                            />
                        ),
                    }}
                />
            </div>

            <TradeFormComponent open={formOpen} trade={editing} onClose={handleCloseForm} onSaved={handleSaved}/>
            {flight ? <FlyingCardComponent key={flight.id} trade={flight} onLanded={handleLanded}/> : null}

            <Modal
                open={!!preview}
                onCancel={handleClosePreview}
                footer={null}
                centered
                width='min(1200px, 94vw)'
                title={translate('trade_screenshot')}
            >
                {preview ? <img src={preview} alt={translate('trade_screenshot')} className='trades__preview-image'/> : null}
            </Modal>
        </div>
    );
}

export default TradesComponent;
