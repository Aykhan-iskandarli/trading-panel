import {IEmptyState} from './empty-state.d';
import './empty-state.style.scss';

function EmptyStateComponent({icon, title, description}: IEmptyState) {
    return (
        <div className='empty-state'>
            {icon ? <span className='empty-state__icon'>{icon}</span> : null}
            <span className='empty-state__title'>{title}</span>
            {description ? <span className='empty-state__description'>{description}</span> : null}
        </div>
    );
}

export default EmptyStateComponent;
