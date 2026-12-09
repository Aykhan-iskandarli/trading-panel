import {useCallback, useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {AnimatePresence} from 'framer-motion';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {useStore} from 'journal/store/store.config';
import {setMobileMenuOpen} from 'journal/store/store.reducer';
import {Routes} from 'journal/router/routes';
import useDayPhase from 'journal/core/helpers/use-day-phase';
import HeaderComponent from '../components/header/header.component';
import LeftMenuComponent from '../components/left-menu/left-menu.component';
import FooterComponent from '../components/footer/footer.component';
import MascotDockComponent from '../components/mascot-dock/mascot-dock.component';
import MilestoneComponent from '../components/milestone/milestone.component';
import AnimationComponent from '../animation/animation.component';
import './public.style.scss';

const PublicComponent = () => {

    const dispatch = useDispatch();
    const leftMenu = useStore('leftMenu');
    const mobileMenuOpen = useStore('mobileMenuOpen');
    const {pathname} = useLocation();
    const {phase} = useDayPhase();

    const contentClasses = classNames({
        'public__content': true,
        'flex-1': true,
    });

    const backdropClasses = classNames({
        'public__backdrop': true,
        'public__backdrop--visible': mobileMenuOpen,
    });

    const handleCloseMobileMenu = useCallback(
        () => {
            dispatch(setMobileMenuOpen(false));
        },
        [dispatch],
    );

    useEffect(() => {
        const timeout = setTimeout(() => {
            window.scrollTo(0, 0);
        }, 50);
        return () => clearTimeout(timeout);
    }, [pathname]);

    // Bölmə dəyişəndə mobil menyu avtomatik bağlanır.
    useEffect(() => {
        dispatch(setMobileMenuOpen(false));
    }, [pathname, dispatch]);

    return (
        // Gecə fon daha tünd və bənövşəyiyə çalır.
        <div className={classNames({public: true, 'public--night': phase === 'night'})}>
            <div className='public__bg' aria-hidden='true'>
                <span className='public__blob public__blob--one'/>
                <span className='public__blob public__blob--two'/>
                <span className='public__grid'/>
            </div>
            <div className='public__main'>
                <LeftMenuComponent isOpen={leftMenu} mobileOpen={mobileMenuOpen} onNavigate={handleCloseMobileMenu}/>
                <div className={backdropClasses} onClick={handleCloseMobileMenu}/>
                <div className='public__body'>
                    <HeaderComponent/>
                    <main className={contentClasses}>
                        <AnimationComponent/>
                    </main>
                    <FooterComponent/>
                </div>
            </div>
            {/* Dashboard-da böyük xarakter var — orada küncdəki gizlənir */}
            <AnimatePresence>
                {pathname !== Routes.dashboard ? <MascotDockComponent key='dock'/> : null}
            </AnimatePresence>
            <MilestoneComponent/>
        </div>
    );
};

export default PublicComponent;
