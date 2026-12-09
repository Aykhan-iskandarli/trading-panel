import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function SearchIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <circle cx='11' cy='11' r='6.5'/>
            <path d='M16 16l4.5 4.5'/>
        </SvgIconComponent>
    );
}

export default SearchIcon;
