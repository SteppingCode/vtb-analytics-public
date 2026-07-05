import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { useEffect, useState, ReactElement } from 'react';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Dashboard } from './pages/Dashboard';
import { Search } from './pages/Search';
import { Report } from './pages/Report';
import { Import } from './pages/Import';
import { Toaster } from './components/ui/sonner';
import { waitForApiReady, getApiStatus } from './utils/api-status';
import { LoadingScreen } from './components/LoadingScreen';

type GuardProps = {
    children: ReactElement;
};

function ProtectedRoute({ children }: GuardProps) {
    const [ready, setReady] = useState(false);
    const location = useLocation();

    useEffect(() => {
        waitForApiReady().then(() => setReady(true));
    }, []);

    if (!ready) {
        return <div className="flex items-center justify-center h-screen">Загрузка...</div>;
    }

    const { isAuthenticated } = getApiStatus();
    if (isAuthenticated === null) return null;
    return isAuthenticated ? children : <Navigate to="/login" state={{ from: location }} replace />;
}

function PublicRoute({ children }: GuardProps) {
    const [ready, setReady] = useState(false);

    useEffect(() => {
        waitForApiReady().then(() => setReady(true));
    }, []);

    if (!ready) return null;

    const { isAuthenticated } = getApiStatus();
    if (isAuthenticated === null) return null;
    if (isAuthenticated) return <Navigate to="/" replace />;

    return children;
}

export default function App() {
    const [isApiReady, setIsApiReady] = useState(false);

    if (!isApiReady) {
        return <LoadingScreen onLoaded={() => setIsApiReady(true)} />;
    }

    return (
        <>
            <Toaster position="bottom-right" />
            <BrowserRouter>
                <Routes>
                    {/* Логин — публичный */}
                    <Route
                        path="/login"
                        element={
                            <PublicRoute>
                                <Login />
                            </PublicRoute>
                        }
                    />

                    <Route
                        path="/"
                        element={
                            <ProtectedRoute>
                                <Layout />
                            </ProtectedRoute>
                        }
                    >
                        <Route index element={<Home />} />
                        <Route path="dashboard" element={<Dashboard />} />
                        <Route path="search" element={<Search />} />
                        <Route path="report" element={<Report />} />
                        <Route path="import" element={<Import />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </>
    );
}