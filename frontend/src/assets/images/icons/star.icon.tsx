import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// `filled`: a favourite.
function StarIcon({filled = false, ...props}: IIcon & {filled?: boolean}) {
    return (
        <SvgIconComponent {...props}>
            <path d='M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 16.9l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9z'
                  fill={filled ? 'currentColor' : 'none'}/>
        </SvgIconComponent>
    );
}

export default StarIcon;
