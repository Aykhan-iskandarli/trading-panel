import {Spin} from 'antd';
import './loader.style.scss';

function LoaderComponent() {
    return (
        <div className='loader'>
            <Spin size='large'/>
        </div>
    );
}

export default LoaderComponent;
