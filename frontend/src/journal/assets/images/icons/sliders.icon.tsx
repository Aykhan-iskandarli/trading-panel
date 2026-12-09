import {IIcon} from './icon.d';

function SlidersIcon({size = 18, className}: IIcon) {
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
            <path d='M4 6h10M18 6h2M4 12h4M12 12h8M4 18h10M18 18h2'/>
            <circle cx='16' cy='6' r='2'/>
            <circle cx='10' cy='12' r='2'/>
            <circle cx='16' cy='18' r='2'/>
        </svg>
    );
}

export default SlidersIcon;
