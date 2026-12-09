import {IIcon} from './icon.d';

function SearchIcon({size = 18, className}: IIcon) {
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
            <circle cx='11' cy='11' r='7'/>
            <path d='m20 20-3.5-3.5'/>
        </svg>
    );
}

export default SearchIcon;
