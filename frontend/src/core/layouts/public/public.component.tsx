import useLocalization from 'assets/lang';
import DockComponent from '../components/dock/dock.component';
import AnimationComponent from '../animation/animation.component';
import {usePublicLayoutStyles} from './public.style';

function PublicComponent() {

    const translate = useLocalization();
    const {shell, ambient, main, attribution} = usePublicLayoutStyles();

    return (
        <div className={shell}>
            <div className={ambient} aria-hidden='true'/>
            <DockComponent/>
            <main className={main}>
                <AnimationComponent/>
                <p className={attribution}>
                    {translate('attribution')}{' '}
                    <a href='https://www.tradingview.com/' target='_blank' rel='noopener noreferrer'>
                        TradingView Lightweight Charts™
                    </a>
                </p>
            </main>
        </div>
    );
}

export default PublicComponent;
