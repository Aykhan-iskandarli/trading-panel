import {IIcon} from './icon.d';

function ChevronRightIcon({size = 18, className}: IIcon) {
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
            <path d='m9 18 6-6-6-6'/>
        </svg>
    );
}

export default ChevronRightIcon;
