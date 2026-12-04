import {useCallback} from 'react';
import {Button} from 'antd';
import {useNavigate} from 'react-router-dom';
import {Routes} from 'router/routes';
import useLocalization from 'assets/lang';
import {useNotFoundStyles} from './not-found.style';

function NotFoundComponent() {

    const translate = useLocalization();
    const navigate = useNavigate();
    const {notFound, code} = useNotFoundStyles();

    const handleHome = useCallback(
        () => {
            navigate(Routes.chart);
        },
        [navigate],
    );

    return (
        <section className={notFound}>
            <span className={code} aria-hidden='true'>404</span>
            <h1>{translate('not_found_title')}</h1>
            <p>{translate('not_found_desc')}</p>
            <Button type='primary' onClick={handleHome}>{translate('go_home')}</Button>
        </section>
    );
}

export default NotFoundComponent;
