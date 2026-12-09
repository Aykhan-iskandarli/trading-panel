import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function ChevronDownIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M6 9l6 6 6-6'/>
        </SvgIconComponent>
    );
}

export default ChevronDownIcon;
