import {useCallback} from 'react';
import {useNavigate} from 'react-router-dom';
import {motion} from 'framer-motion';
import {Routes} from 'journal/router/routes';
import {formatDateTime, formatMoney} from 'journal/core/helpers/format';
import CardComponent from 'journal/core/shared/card/card.component';
import EmptyStateComponent from 'journal/core/shared/empty-state/empty-state.component';
import {outcomeLabelKey} from 'journal/pages/trades/trades.constants';
import useLocalization from 'journal/assets/lang';
import ClockIcon from 'journal/assets/images/icons/clock.icon';
import ChevronRightIcon from 'journal/assets/images/icons/chevron-right.icon';
import {IRecentTrades} from '../../dashboard.d';
import './recent-trades.style.scss';

function RecentTradesComponent({trades}: IRecentTrades) {

    const translate = useLocalization();
    const navigate = useNavigate();

    const handleViewAll = useCallback(
        () => {
            navigate(Routes.trades);
        },
        [navigate],
    );

    return (
        <CardComponent
            title={translate('dashboard_recent')}
            icon={<ClockIcon size={18}/>}
            noPadding
            delay={0.1}
            extra={(
                <button type='button' className='recent-trades__all' onClick={handleViewAll}>
                    {translate('dashboard_view_all')}
                    <ChevronRightIcon size={14}/>
                </button>
            )}
        >
            {!trades.length
                ? (
                    <div className='recent-trades__empty'>
                        <EmptyStateComponent title={translate('dashboard_empty_title')} description={translate('dashboard_empty_desc')}/>
                    </div>
                )
                : (
                    <ul className='recent-trades'>
                        {trades.map((trade, index) => {
                            const tone = trade.outcome === 'pending' ? 'none' : (trade.pnl ?? 0) > 0 ? 'profit' : (trade.pnl ?? 0) < 0 ? 'loss' : 'none';
                            return (
                                <motion.li
                                    key={trade.id}
                                    className='recent-trades__item'
                                    initial={{opacity: 0, x: -16}}
                                    whileInView={{opacity: 1, x: 0}}
                                    viewport={{once: true}}
                                    transition={{delay: 0.2 + index * 0.07, duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
                                >
                                    <span className={`recent-trades__side recent-trades__side--${trade.position ?? 'none'}`} aria-hidden='true'/>
                                    <div className='recent-trades__main'>
                                        <span className='recent-trades__instrument'>{trade.instrument ?? '—'}</span>
                                        <span className='recent-trades__meta'>
                                            {formatDateTime(trade.openedAt)}
                                            {trade.setupType ? ` · ${trade.setupType}` : ''}
                                        </span>
                                    </div>
                                    <span className={`recent-trades__outcome recent-trades__outcome--${trade.outcome}`}>
                                        {translate(outcomeLabelKey[trade.outcome])}
                                    </span>
                                    <span className={`recent-trades__pnl recent-trades__pnl--${tone}`}>
                                        {trade.outcome === 'pending' ? '—' : formatMoney(trade.pnl)}
                                    </span>
                                </motion.li>
                            );
                        })}
                    </ul>
                )
            }
        </CardComponent>
    );
}

export default RecentTradesComponent;
