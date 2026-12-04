import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function DatabaseIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <ellipse cx='12' cy='5.5' rx='7.5' ry='2.8'/>
            <path d='M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13'/>
            <path d='M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8'/>
        </SvgIconComponent>
    );
}

export default DatabaseIcon;
