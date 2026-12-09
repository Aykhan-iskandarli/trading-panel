import {IIcon} from './icon.d';

function CloseIcon({size = 18, className}: IIcon) {
    return (
        <svg
            width={size}
            height={size}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth={2}
            strokeLinecap='round'
            strokeLinejoin='round'
            className={className}
            aria-hidden='true'
        >
            <path d='M18 6 6 18M6 6l12 12'/>
        </svg>
    );
}

export default CloseIcon;
