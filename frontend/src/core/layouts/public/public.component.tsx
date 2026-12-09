import classNames from 'classnames';
import {useStore} from 'store/store.config';
import DockComponent from '../components/dock/dock.component';
import AnimationComponent from '../animation/animation.component';
import {usePublicLayoutStyles} from './public.style';

// Flat shell: page + the icon column on the right (as on TradingView), on a black ground. The TradingView attribution is the logo on every chart
// (lightweight-charts' attributionLogo), so no separate line is needed.
function PublicComponent() {

    const {shell, main, mainFull} = usePublicLayoutStyles();
    const fullscreen = useStore('fullscreen');

    return (
        <div className={shell}>
            <main className={classNames(main, {[mainFull]: fullscreen})}>
                <AnimationComponent/>
            </main>
            {fullscreen ? null : <DockComponent/>}
        </div>
    );
}

export default PublicComponent;
