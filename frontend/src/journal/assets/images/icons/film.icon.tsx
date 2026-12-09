import {IIcon} from './icon.d';

function FilmIcon({size = 18, className}: IIcon) {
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
            <rect x='2' y='3' width='20' height='18' rx='2'/>
            <path d='M7 3v18M17 3v18M2 9h5M2 15h5M17 9h5M17 15h5'/>
        </svg>
    );
}

export default FilmIcon;
