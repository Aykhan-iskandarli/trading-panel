import {IIcon} from './icon.d';

function TrophyIcon({size = 18, className}: IIcon) {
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
            <path d='M6 4h12v5a6 6 0 0 1-12 0z'/>
            <path d='M6 6H4a2 2 0 0 0 2 4M18 6h2a2 2 0 0 1-2 4'/>
            <path d='M10 15h4M9 20h6M12 15v5'/>
        </svg>
    );
}

export default TrophyIcon;
