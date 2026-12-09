import {lazy, Suspense} from 'react';
import {createBrowserRouter, Navigate} from 'react-router-dom';
import LoaderComponent from 'core/shared/loader/loader.component';
import PublicComponent from 'core/layouts/public/public.component';
import NotFoundComponent from 'core/layouts/error/not-found/not-found.component';
import FeatureRouteComponent from 'core/layouts/feature-route/feature-route.component';
import {Routes} from './routes';

const ChartComponent = lazy(() => import('pages/chart/chart.component'));
const DataComponent = lazy(() => import('pages/data/data.component'));
// The trading journal: a sub-app with its own pages under /journal (loaded only when opened).
const JournalAppComponent = lazy(() => import('journal/journal-app.component'));

const router = createBrowserRouter([
    {
        element: <PublicComponent/>,
        children: [
            {
                path: Routes.default,
                element: <Navigate to={Routes.chart} replace/>,
            },
            // The login page's addresses: once logged in they lead to the chart.
            {
                path: '/login',
                element: <Navigate to={Routes.chart} replace/>,
            },
            {
                path: '/join/*',
                element: <Navigate to={Routes.chart} replace/>,
            },
            {
                path: Routes.chart,
                element: <Suspense fallback={<LoaderComponent/>}><ChartComponent/></Suspense>,
            },
            {
                path: Routes.data,
                element: (
                    <FeatureRouteComponent feature='data'>
                        <Suspense fallback={<LoaderComponent/>}><DataComponent/></Suspense>
                    </FeatureRouteComponent>
                ),
            },
            {
                path: `${Routes.journal}/*`,
                element: <Suspense fallback={<LoaderComponent/>}><JournalAppComponent/></Suspense>,
            },
            {
                path: '*',
                element: <NotFoundComponent/>,
            },
        ],
    },
], {
    basename: '/',
    // Opt in to React Router v7 behaviour now (silences the upgrade warnings).
    future: {
        v7_fetcherPersist: true,
        v7_normalizeFormMethod: true,
        v7_partialHydration: true,
        v7_relativeSplatPath: true,
        v7_skipActionErrorRevalidation: true,
    },
});

export default router;
