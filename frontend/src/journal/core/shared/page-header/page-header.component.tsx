import {IPageHeader} from './page-header.d';
import './page-header.style.scss';

function PageHeaderComponent({title, subtitle, icon, badge, extra}: IPageHeader) {
    return (
        <div className='page-header'>
            <div>
                <div className='page-header__title-row'>
                    {icon ? <span className='page-header__icon'>{icon}</span> : null}
                    <h2>{title}</h2>
                    {badge ? <span className='page-header__badge'>{badge}</span> : null}
                </div>
                {subtitle ? <p className='page-header__subtitle'>{subtitle}</p> : null}
            </div>
            {extra ?? null}
        </div>
    );
}

export default PageHeaderComponent;
