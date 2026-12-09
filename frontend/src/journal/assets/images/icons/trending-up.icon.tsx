import {IIcon} from './icon.d';

function TrendingUpIcon({size = 18, className}: IIcon) {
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
            <path d='m3 17 6-6 4 4 7-7'/>
            <path d='M14 8h6v6'/>
        </svg>
    );
}

export default TrendingUpIcon;
