import {RouteObject} from 'react-router-dom';
import AuthProtectedComponent from './protected/auth-protected.component';
import PublicComponent from 'journal/core/layouts/public/public.component';
import AuthComponent from 'journal/core/layouts/auth/auth.component';
import NotFoundComponent from 'journal/core/layouts/error/not-found.component';
import DashboardComponent from 'journal/pages/dashboard/dashboard.component';
import TradesComponent from 'journal/pages/trades/trades.component';
import CalendarComponent from 'journal/pages/calendar/calendar.component';
import SettingsComponent from 'journal/pages/settings/settings.component';
import WelcomeComponent from 'journal/pages/welcome/welcome.component';

// The journal's pages, matched under /journal/* of the app router (paths relative to it; Routes holds the full ones).
export const journalRoutes: RouteObject[] = [
    {
        element: <AuthProtectedComponent layout='public'><PublicComponent/></AuthProtectedComponent>,
        children: [
            {index: true, element: <DashboardComponent/>},
            {path: 'trades', element: <TradesComponent/>},
            {path: 'calendar', element: <CalendarComponent/>},
            {path: 'settings', element: <SettingsComponent/>},
            {path: '*', element: <NotFoundComponent/>},
        ],
    },
    {
        element: <AuthProtectedComponent layout='auth'><AuthComponent/></AuthProtectedComponent>,
        children: [
            {path: 'welcome', element: <WelcomeComponent/>},
        ],
    },
];
