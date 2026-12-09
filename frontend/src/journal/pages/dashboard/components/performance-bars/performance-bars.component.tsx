import {motion} from 'framer-motion';
import {formatMoney, formatPercent} from 'journal/core/helpers/format';
import CardComponent from 'journal/core/shared/card/card.component';
import EmptyStateComponent from 'journal/core/shared/empty-state/empty-state.component';
import useLocalization from 'journal/assets/lang';
import {IPerformanceBars} from '../../dashboard.d';
import './performance-bars.style.scss';

// Qrup üzrə win rate zolaqları (setup-lar, psixoloji vəziyyət və s.).
function PerformanceBarsComponent({title, hint, icon, items, labelOf, delay = 0}: IPerformanceBars) {

    const translate = useLocalization();

    return (
        <CardComponent title={title} icon={icon} delay={delay}>
            {hint ? <p className='performance-bars__hint'>{hint}</p> : null}
            {!items.length
                ? <EmptyStateComponent title={translate('no_data')}/>
                : (
                    <ul className='performance-bars'>
                        {items.slice(0, 6).map((item, index) => {
                            const tone = item.winRate >= 50 ? 'profit' : 'loss';
                            return (
                                <li key={item.key} className='performance-bars__item'>
                                    <div className='performance-bars__row'>
                                        <span className='performance-bars__label'>
                                            {labelOf(item.key)}
                                            <span className='performance-bars__count'>×{item.count}</span>
                                        </span>
                                        <span className={`performance-bars__pnl performance-bars__pnl--${item.pnl >= 0 ? 'profit' : 'loss'}`}>
                                            {formatMoney(item.pnl)}
                                        </span>
                                    </div>
                                    <div className='performance-bars__track'>
                                        <motion.span
                                            className={`performance-bars__fill performance-bars__fill--${tone}`}
                                            initial={{scaleX: 0}}
                                            whileInView={{scaleX: item.winRate / 100}}
                                            viewport={{once: true}}
                                            transition={{delay: delay + 0.2 + index * 0.08, duration: 0.9, ease: [0.16, 1, 0.3, 1]}}
                                        />
                                        <span className='performance-bars__rate'>{formatPercent(item.winRate)}</span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )
            }
        </CardComponent>
    );
}

export default PerformanceBarsComponent;
