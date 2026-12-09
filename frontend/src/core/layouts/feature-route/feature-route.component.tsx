import {Navigate} from 'react-router-dom';
import LoaderComponent from 'core/shared/loader/loader.component';
import {useGetAccess} from 'core/auth/auth.query';
import {Routes} from 'router/routes';
import {IFeatureRoute} from './feature-route';

// A page an admin has not opened for members: they are sent to the chart (the API refuses it too).
function FeatureRouteComponent({feature, children}: IFeatureRoute) {
    const {data, isLoading} = useGetAccess();
    if (isLoading) {
        return <LoaderComponent/>;
    }
    if (!data?.features.includes(feature)) {
        return <Navigate to={Routes.chart} replace/>;
    }
    return <>{children}</>;
}

export default FeatureRouteComponent;
