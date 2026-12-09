import {useCallback} from 'react';
import {useNavigate} from 'react-router-dom';
import useLocalization from 'journal/assets/lang';
import {Routes} from 'journal/router/routes';
import ButtonComponent from 'journal/core/shared/button/button.component';
import './not-found.style.scss';

const NotFoundComponent = () => {

    const translate = useLocalization();
    const navigate = useNavigate();

    const handleBackHome = useCallback(
        () => {
            navigate(Routes.dashboard);
        },
        [navigate],
    );

    return (
        <div className='not-found'>
            <div className='not-found__code gradient-text'>404</div>
            <h3>{translate('error_not_found')}</h3>
            <ButtonComponent type='primary' gradient onClick={handleBackHome}>
                {translate('error_back_home')}
            </ButtonComponent>
        </div>
    );
};

export default NotFoundComponent;
