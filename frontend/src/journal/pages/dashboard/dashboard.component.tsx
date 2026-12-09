import {useCallback, useMemo, useState} from 'react';
import {Col, Row} from 'antd';
import {useStore} from 'journal/store/store.config';
import {computeStats, equitySeries, groupResults} from 'journal/core/helpers/trade-stats';
import {formatMoney, formatNumber, formatPercent, formatRR} from 'journal/core/helpers/format';
import StatCardComponent from 'journal/core/shared/stat-card/stat-card.component';
import CountUpComponent from 'journal/core/shared/count-up/count-up.component';
import ProgressRingComponent from 'journal/core/shared/progress-ring/progress-ring.component';
import {useGetTrades} from 'journal/pages/trades/actions/trades.query';
import TradeFormComponent from 'journal/pages/trades/components/trade-form/trade-form.component';
import useLocalization from 'journal/assets/lang';
import TrendingUpIcon from 'journal/assets/images/icons/trending-up.icon';
import TrophyIcon from 'journal/assets/images/icons/trophy.icon';
import BoltIcon from 'journal/assets/images/icons/bolt.icon';
import ShieldIcon from 'journal/assets/images/icons/shield.icon';
import BrainIcon from 'journal/assets/images/icons/brain.icon';
import BookIcon from 'journal/assets/images/icons/book.icon';
import DashboardHeroComponent from './components/dashboard-hero/dashboard-hero.component';
import EquityCurveComponent from './components/equity-curve/equity-curve.component';
import RecentTradesComponent from './components/recent-trades/recent-trades.component';
import PerformanceBarsComponent from './components/performance-bars/performance-bars.component';
import './dashboard.style.scss';

const formatCount = (value: number) => formatNumber(Math.round(value));
const formatRRValue = (value: number) => formatRR(value);
const formatFactor = (value: number) => value.toFixed(2);

function DashboardComponent() {

    const translate = useLocalization();
    const {data, isLoading} = useGetTrades();
    const [formOpen, setFormOpen] = useState<boolean>(false);

    const trades = useMemo(() => data ?? [], [data]);
    const stats = useMemo(() => computeStats(trades), [trades]);
    const equity = useMemo(() => equitySeries(trades), [trades]);
    const monthlyTarget = useStore('monthlyTarget');

    // Aylıq hədəf ayın əvvəlindəki equity-dən sayılır.
    const monthStartEquity = useMemo(
        () => {
            const now = new Date();
            const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
            const before = equity.filter((point) => point.trade && point.date < monthStart);
            return before.length ? before[before.length - 1].value : 0;
        },
        [equity],
    );
    const setups = useMemo(() => groupResults(trades, (i) => i.setupType), [trades]);
    const mindset = useMemo(() => groupResults(trades, (i) => i.preTradeState), [trades]);

    const handleOpenForm = useCallback(
        () => {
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

    const labelSetup = useCallback((key: string) => key, []);
    const labelMindset = useCallback((key: string) => translate(`pre_${key}`), [translate]);

    const netTone = stats.netPnl > 0 ? 'profit' : stats.netPnl < 0 ? 'loss' : 'primary';

    return (
        <div className='dashboard'>
            <DashboardHeroComponent trades={trades} stats={stats} onAddTrade={handleOpenForm}/>

            <Row gutter={[20, 20]} className='dashboard__stats'>
                <Col xs={24} sm={12} xl={6}>
                    <StatCardComponent
                        icon={<TrendingUpIcon size={19}/>}
                        label={translate('dashboard_net_pnl')}
                        value={<CountUpComponent value={stats.netPnl} format={formatMoney}/>}
                        accent={netTone}
                        loading={isLoading}
                        meta={`${translate('dashboard_best')}: ${stats.best ? formatMoney(stats.best.pnl) : '—'}`}
                        delay={0.1}
                    />
                </Col>
                <Col xs={24} sm={12} xl={6}>
                    <StatCardComponent
                        icon={<TrophyIcon size={19}/>}
                        label={translate('dashboard_win_rate')}
                        value={<CountUpComponent value={stats.winRate} format={formatPercent}/>}
                        accent='secondary'
                        loading={isLoading}
                        extra={<ProgressRingComponent value={stats.winRate} size={44} stroke={5}/>}
                        meta={translate('dashboard_wins_losses', {wins: stats.wins, losses: stats.losses})}
                        delay={0.18}
                    />
                </Col>
                <Col xs={24} sm={12} xl={6}>
                    <StatCardComponent
                        icon={<BoltIcon size={19}/>}
                        label={translate('dashboard_total_trades')}
                        value={<CountUpComponent value={stats.total} format={formatCount}/>}
                        accent='primary'
                        loading={isLoading}
                        meta={translate('dashboard_closed', {count: stats.closed, pending: stats.pending})}
                        delay={0.26}
                    />
                </Col>
                <Col xs={24} sm={12} xl={6}>
                    <StatCardComponent
                        icon={<ShieldIcon size={19}/>}
                        label={translate('dashboard_avg_rr')}
                        value={stats.avgRR !== null ? <CountUpComponent value={stats.avgRR} format={formatRRValue}/> : '—'}
                        accent='amber'
                        loading={isLoading}
                        meta={(
                            <>
                                {translate('dashboard_profit_factor')}:{' '}
                                {stats.profitFactor !== null ? <CountUpComponent value={stats.profitFactor} format={formatFactor}/> : '—'}
                            </>
                        )}
                        delay={0.34}
                    />
                </Col>
            </Row>

            <Row gutter={[20, 20]} className='dashboard__panels'>
                <Col xs={24} lg={16}>
                    <EquityCurveComponent points={equity} monthlyTarget={monthlyTarget} monthStartEquity={monthStartEquity}/>
                </Col>
                <Col xs={24} lg={8}>
                    <PerformanceBarsComponent
                        title={translate('dashboard_mindset')}
                        hint={translate('dashboard_mindset_hint')}
                        icon={<BrainIcon size={18}/>}
                        items={mindset}
                        labelOf={labelMindset}
                        delay={0.15}
                    />
                </Col>
            </Row>

            <Row gutter={[20, 20]} className='dashboard__panels'>
                <Col xs={24} lg={14}>
                    <RecentTradesComponent trades={trades.slice(0, 6)}/>
                </Col>
                <Col xs={24} lg={10}>
                    <PerformanceBarsComponent
                        title={translate('dashboard_setups')}
                        icon={<BookIcon size={18}/>}
                        items={setups}
                        labelOf={labelSetup}
                        delay={0.15}
                    />
                </Col>
            </Row>

            <TradeFormComponent open={formOpen} trade={null} onClose={handleCloseForm}/>
        </div>
    );
}

export default DashboardComponent;
