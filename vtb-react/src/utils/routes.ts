import { createBrowserRouter } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { Login } from '../pages/Login';
import { Home } from '../pages/Home';
import { Dashboard } from '../pages/Dashboard';
import { Search } from '../pages/Search';
import { Report } from '../pages/Report';

export const router = createBrowserRouter([
  {
    path: '/login',
    Component: Login,
  },
  {
    path: '/',
    Component: Layout,
    children: [
      {
        index: true,
        Component: Home,
      },
      {
        path: 'dashboard',
        Component: Dashboard,
      },
      {
        path: 'search',
        Component: Search,
      },
      {
        path: 'report',
        Component: Report,
      },
    ],
  },
]);