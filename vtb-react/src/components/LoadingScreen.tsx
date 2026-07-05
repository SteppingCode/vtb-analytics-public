import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Loader2, WifiOff, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import axios from 'axios';
import { API_URL } from '../config';
import { markApiAsReady } from '../utils/api-status';
import logo from "../logo.svg";

interface LoadingScreenProps {
    onLoaded: () => void;
}

export function LoadingScreen({ onLoaded }: LoadingScreenProps) {
    const [attempts, setAttempts] = useState(0);
    const [isRetrying, setIsRetrying] = useState(false);
    const [status, setStatus] = useState<'connecting' | 'error'>('connecting');
    const hasSucceeded = useRef(false);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    const checkConnection = async () => {
        if (hasSucceeded.current || isRetrying) return;

        setIsRetrying(true);
        setStatus('connecting');
        setAttempts(prev => prev + 1);

        try {
            const statusRes = await axios.get(`${API_URL}/status/`, {
                timeout: 7000,
                withCredentials: true,
            });

            if (!statusRes.data?.success) throw new Error('No success');

            await axios.get(`${API_URL}/csrf/`, { withCredentials: true });

            const authRes = await axios.get(`${API_URL}/check/`, { withCredentials: true });
            const isAuth = authRes.data.authenticated === true;

            hasSucceeded.current = true;
            if (intervalRef.current) clearInterval(intervalRef.current);

            markApiAsReady(isAuth);
            onLoaded();

        } catch (err) {
            console.warn(`Попытка ${attempts + 1}: сервер не отвечает`);
            setStatus('error');
        } finally {
            setIsRetrying(false);
        }
    };

    useEffect(() => {
        checkConnection();

        intervalRef.current = setInterval(() => {
            if (!hasSucceeded.current && status === 'error' && !isRetrying) {
                checkConnection();
            }
        }, 4000);

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, []);

    const handleRetry = () => checkConnection();

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#002882] to-[#0040b0] dark:from-gray-900 dark:to-blue-950 p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="space-y-1">
                    <div className="flex justify-center mb-4">
                        <div className="w-20 h-20 bg-[#002882] dark:bg-blue-600 rounded-lg flex items-center justify-center">
                            <span>
                                <img src={logo} alt="logo" width={64} height={64} />
                            </span>
                        </div>
                    </div>
                    <CardTitle className="text-2xl text-center">
                        Панель аналитики ВТБ
                    </CardTitle>
                    <CardDescription className="text-center">
                        {status === 'connecting'
                            ? 'Подключение к серверу...'
                            : 'Не удалось подключиться к серверу'
                        }
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex flex-col items-center justify-center space-y-4">
                        {status === 'connecting' ? (
                            <div className="relative">
                                <Loader2 className="w-16 h-16 text-[#002882] dark:text-blue-400 animate-spin" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="w-8 h-8 bg-[#002882] dark:bg-blue-400 rounded-full opacity-20 animate-ping" />
                                </div>
                            </div>
                        ) : (
                            <WifiOff className="w-16 h-16 text-red-500" />
                        )}

                        <div className="text-center space-y-2">
                            <div className="flex items-center justify-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-[#002882] dark:bg-blue-400 animate-pulse" />
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                    Попытка подключения: <span className="font-semibold text-[#002882] dark:text-blue-400">{attempts}</span>
                                </p>
                            </div>

                            {status === 'connecting' && (
                                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
                                    <div className="h-full bg-[#002882] dark:bg-blue-600 rounded-full animate-pulse" style={{ width: '70%' }} />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600 dark:text-gray-400">Статус:</span>
                            <span className={`font-semibold ${status === 'connecting' ? 'text-blue-600' : 'text-red-600'}`}>
                                {status === 'connecting' ? 'Подключение...' : 'Ошибка подключения'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600 dark:text-gray-400">Сервер:</span>
                            <span className="font-mono text-xs">127.0.0.1</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600 dark:text-gray-400">Порт:</span>
                            <span className="font-mono text-xs">8000</span>
                        </div>
                    </div>

                    {status === 'error' && (
                        <Button onClick={handleRetry} disabled={isRetrying} className="w-full bg-[#002882] hover:bg-[#003399] dark:bg-blue-600 dark:hover:bg-blue-700 gap-2">
                            {isRetrying ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Повторное подключение...
                                </>
                            ) : (
                                <>
                                    <RefreshCw className="w-4 h-4" />
                                    Попробовать снова
                                </>
                            )}
                        </Button>
                    )}

                    <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                        {status === 'connecting'
                            ? 'Пожалуйста, подождите. Установка соединения может занять некоторое время.'
                            : 'Проверьте подключение к сети и попробуйте снова.'
                        }
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}