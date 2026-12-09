import {Navigate} from 'react-router-dom';
import {useStore} from 'journal/store/store.config';
import {Routes} from '../routes';
import {IAuthProtectedRouteProps} from './auth-protected';

// Backend olmadığı üçün "login" profilin (ad + xarakter) olub-olmamasıdır.
// Token gələndə yalnız bu yoxlama dəyişəcək.
const AuthProtectedComponent = ({children, layout = 'public'}: IAuthProtectedRouteProps) => {
    const profile = useStore('profile');

    switch (layout) {
        case 'auth':
            return profile ? <Navigate to={Routes.dashboard} replace/> : children;
        case 'public':
            return profile ? children : <Navigate to={Routes.welcome} replace/>;
        default:
            return children;
    }
};

export default AuthProtectedComponent;
