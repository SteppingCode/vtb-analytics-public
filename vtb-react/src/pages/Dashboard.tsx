// src/pages/Dashboard.tsx — РАБОЧАЯ ВЕРСИЯ (твой бэкенд НЕ ТРОГАЕМ!)
import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Label } from '../components/ui/label';
import { Slider } from '../components/ui/slider';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Users, Wallet, TrendingUp, Activity, Brain, RotateCcw, User, BarChart3, CreditCard, Upload, FileText } from 'lucide-react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { API_URL } from '../config';
import { showToast } from '../utils/toasts';
import { useTheme } from 'next-themes';
import { useNavigate } from 'react-router-dom';
import { LoadingSpinner } from '../components/LoadingSpinner';

export function Dashboard() {
    const navigate = useNavigate();
    const [bounds, setBounds] = useState<any>(null);
    const [initialLoadDone, setInitialLoadDone] = useState(false);

    const [ageRange, setAgeRange] = useState<[number, number]>([18, 80]);
    const [incomeRange, setIncomeRange] = useState<[number, number]>([0, 500000]);
    const [selectedRegion, setSelectedRegion] = useState<string | null>(null);

    const [regions, setRegions] = useState<string[]>([]);
    const [insights, setInsights] = useState<any>(null);
    const [segments, setSegments] = useState<any>(null);
    const [graphs, setGraphs] = useState<Record<string, any>>({});
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);

    const isMounted = useRef(false);

    const fetchData = useCallback(async () => {
        if (!isMounted.current) return;
        if (initialLoadDone) {
            setUpdating(true);
        } else {
            setLoading(true);
        }

        try {
            const params = new URLSearchParams();
            params.append('min_age', ageRange[0].toString());
            params.append('max_age', ageRange[1].toString());
            params.append('min_income', incomeRange[0].toString());
            params.append('max_income', incomeRange[1].toString());
            if (selectedRegion) params.append('region', selectedRegion);

            const res = await axios.get(`${API_URL}/dashboard/`, { params, withCredentials: true });
            const data = res.data;

            if (!initialLoadDone && data.insights?.data_bounds) {
                const b = data.insights.data_bounds;
                setBounds(b);
                setAgeRange([b.minAge, b.maxAge]);
                setIncomeRange([0, Math.ceil(b.maxIncome * 1.1)]);
                setInitialLoadDone(true);
            }

            if (regions.length === 0 && data.regions) setRegions(data.regions);
            if (data.graphs) {
                // Parse JSON strings to Plotly graph objects
                const parsedGraphs: Record<string, any> = {};
                for (const [key, value] of Object.entries(data.graphs)) {
                    if (typeof value === 'string') {
                        try {
                            const parsed = JSON.parse(value);
                            // Проверяем, что график не пустой (не сообщение об ошибке)
                            // Проверяем наличие данных в графике
                            if (parsed && parsed.data) {
                                // Для scatter plots data - это массив объектов
                                // Для histogram data - это массив с одним объектом
                                const hasData = Array.isArray(parsed.data) && parsed.data.length > 0 && 
                                    (parsed.data[0]?.x || parsed.data[0]?.y || parsed.data[0]?.marker);
                                if (hasData) {
                                    parsedGraphs[key] = parsed;
                                }
                            }
                        } catch (e) {
                            console.error(`Error parsing graph ${key}:`, e);
                        }
                    } else {
                        parsedGraphs[key] = value;
                    }
                }
                setGraphs(parsedGraphs);
            } else {
                // Если графиков нет, очищаем состояние
                setGraphs({});
            }
            setInsights(data.insights);
            setSegments(data.segments || null);

        } catch (err: any) {
            console.error('Error fetching dashboard data:', err);
            showToast('error', 'Ошибка загрузки данных с сервера');
        } finally {
            setLoading(false);
            setUpdating(false);
        }
    }, [ageRange, incomeRange, selectedRegion, initialLoadDone]);

    useEffect(() => {
        isMounted.current = true;
        fetchData();
        return () => { isMounted.current = false; };
    }, []);

    useEffect(() => {
        if (!initialLoadDone) return;
        const timer = setTimeout(fetchData, 500);
        return () => clearTimeout(timer);
    }, [ageRange, incomeRange, selectedRegion, fetchData]);

    const resetFilters = () => {
        if (!bounds) return;
        setAgeRange([bounds.minAge, bounds.maxAge]);
        setIncomeRange([0, Math.ceil(bounds.maxIncome * 1.1)]);
        setSelectedRegion(null);
    };

    const toggleRegion = (r: string) => setSelectedRegion(prev => prev === r ? null : r);

    const handleClusterClick = (clusterData: any) => {
        // Применяем фильтры на основе характеристик кластера
        if (clusterData.Income !== undefined && clusterData.Balance !== undefined) {
            // Устанавливаем диапазон дохода ±20% от среднего значения кластера
            const incomeRange = clusterData.Income * 0.2;
            setIncomeRange([
                Math.max(0, Math.floor(clusterData.Income - incomeRange)),
                Math.ceil(clusterData.Income + incomeRange)
            ]);
            
            // Устанавливаем диапазон баланса ±20% от среднего значения кластера
            const balanceRange = clusterData.Balance * 0.2;
            // Для баланса используем доход как верхнюю границу, так как у нас нет отдельного фильтра по балансу
            // Но можно использовать возраст, если он есть
            if (clusterData.Age !== undefined && bounds) {
                // Используем возраст кластера ±5 лет
                const ageRange = 5;
                setAgeRange([
                    Math.max(bounds.minAge, Math.floor(clusterData.Age - ageRange)),
                    Math.min(bounds.maxAge, Math.ceil(clusterData.Age + ageRange))
                ]);
            }
            
            showToast('success', `Применены фильтры для кластера`);
        }
    };

    const formatCurrency = (v: number) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(v);

    // Используем useTheme для отслеживания изменений темы в реальном времени
    const { resolvedTheme } = useTheme();
    const isDark = resolvedTheme === 'dark';
    const [themeRevision, setThemeRevision] = useState(0);

    // Обновляем revision при изменении темы, чтобы заставить Plotly перерисовать графики
    useEffect(() => {
        setThemeRevision(prev => prev + 1);
    }, [isDark]);

    // Функция для создания layout с правильной темой
    const createLayoutWithTheme = useCallback((originalLayout: any) => {
        if (!originalLayout) return { template: isDark ? 'plotly_dark' : 'plotly_white', height: 400 };
        
        // Создаем полностью новый объект layout с правильной темой
        return {
            ...originalLayout,
            template: isDark ? 'plotly_dark' : 'plotly_white',
            height: originalLayout.height || 400,
            paper_bgcolor: isDark ? '#1e1e1e' : '#ffffff',
            plot_bgcolor: isDark ? '#1e1e1e' : '#ffffff',
            font: {
                ...originalLayout.font,
                color: isDark ? '#ffffff' : '#000000'
            },
            xaxis: originalLayout.xaxis ? {
                ...originalLayout.xaxis,
                gridcolor: isDark ? '#444444' : '#e0e0e0',
                linecolor: isDark ? '#666666' : '#000000',
                tickfont: {
                    ...originalLayout.xaxis.tickfont,
                    color: isDark ? '#ffffff' : '#000000'
                },
                title: originalLayout.xaxis.title ? {
                    ...originalLayout.xaxis.title,
                    font: {
                        ...originalLayout.xaxis.title.font,
                        color: isDark ? '#ffffff' : '#000000'
                    }
                } : undefined
            } : undefined,
            yaxis: originalLayout.yaxis ? {
                ...originalLayout.yaxis,
                gridcolor: isDark ? '#444444' : '#e0e0e0',
                linecolor: isDark ? '#666666' : '#000000',
                tickfont: {
                    ...originalLayout.yaxis.tickfont,
                    color: isDark ? '#ffffff' : '#000000'
                },
                title: originalLayout.yaxis.title ? {
                    ...originalLayout.yaxis.title,
                    font: {
                        ...originalLayout.yaxis.title.font,
                        color: isDark ? '#ffffff' : '#000000'
                    }
                } : undefined
            } : undefined
        };
    }, [isDark]);

    // Проверка загрузки
    if (loading && !insights) {
        return <LoadingSpinner message="Загрузка данных дашборда..." size="lg" fullScreen />;
    }

    // Проверка наличия данных
    const hasNoData = !insights || (insights.total_clients === 0 && insights.initial_total_clients === 0);

    if (hasNoData && !loading) {
        return (
            <div className="p-6 flex items-center justify-center min-h-[80vh]">
                <Card className="max-w-2xl w-full">
                    <CardContent className="pt-6">
                        <div className="text-center space-y-6">
                            <div className="flex justify-center">
                                <div className="w-24 h-24 rounded-full bg-[#002882]/10 dark:bg-blue-400/10 flex items-center justify-center">
                                    <FileText className="w-12 h-12 text-[#002882] dark:text-blue-400" />
                                </div>
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-[#002882] dark:text-blue-400 mb-2">
                                    Нет данных для отображения
                                </h2>
                                <p className="text-gray-600 dark:text-gray-400">
                                    Для работы с дашбордом необходимо загрузить данные клиентов
                                </p>
                            </div>
                            <Button 
                                onClick={() => navigate('/import')}
                                className="bg-[#002882] hover:bg-[#001f66] dark:bg-blue-600 dark:hover:bg-blue-700"
                                size="lg"
                            >
                                <Upload className="w-5 h-5 mr-2" />
                                Загрузить данные
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (insights.total_clients < 2 && insights.initial_total_clients < 2) {
        showToast("info", "", "Всего одна запись");
        navigate('/search');
    }

    return (
        <div className="p-6 space-y-6">
            {/* Заголовок + кнопка */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl text-[#002882] dark:text-blue-400">Дашборд аналитики</h1>
                    <p className="text-gray-600 dark:text-gray-400">Интерактивный анализ клиентских данных ВТБ</p>
                </div>
                <div className="flex items-center gap-4">
                    <Badge variant="outline" className="text-lg px-4 py-2">
                        Клиентов: {insights?.total_clients || 0}
                        {selectedRegion && ` • ${selectedRegion}`}
                    </Badge>
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                        <RotateCcw className="h-4 w-4 mr-2" />
                        Сбросить
                    </Button>
                </div>
            </div>

            {/* Фильтры — твой дизайн */}
            <Card>
                <CardHeader><CardTitle>Фильтры данных</CardTitle></CardHeader>
                <CardContent className="space-y-6">
                    <div className="grid md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <Label>Возраст: {ageRange[0]} - {ageRange[1]} лет</Label>
                            <Slider min={bounds?.minAge ?? 18} max={bounds?.maxAge ?? 80} step={1} value={ageRange} onValueChange={v => setAgeRange(v as [number, number])} className="mt-2" />
                        </div>
                        <div className="space-y-2">
                            <Label>Доход: {formatCurrency(incomeRange[0])} - {formatCurrency(incomeRange[1])}</Label>
                            <Slider min={0} max={bounds ? Math.ceil(bounds.maxIncome * 1.1) : 500000} step={10000} value={incomeRange} onValueChange={v => setIncomeRange(v as [number, number])} className="mt-2" />
                        </div>
                        <div className="space-y-2">
                            <Label>Регион</Label>
                            <div className="flex flex-wrap gap-2 mt-2">
                                {regions.map(r => (
                                    <Badge key={r} variant={selectedRegion === r ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleRegion(r)}>
                                        {r}
                                    </Badge>
                                ))}
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Метрики */}
            <div className="grid md:grid-cols-4 gap-6">
                <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm">Всего клиентов</CardTitle><Users className="h-4 w-4 text-[#002882] dark:text-blue-400" /></CardHeader><CardContent><div className="text-2xl">{insights?.total_clients || 0}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm">Средний баланс</CardTitle><Wallet className="h-4 w-4 text-[#002882] dark:text-blue-400" /></CardHeader><CardContent><div className="text-2xl">{formatCurrency(insights?.avg_balance || 0)}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm">Средние активы</CardTitle><TrendingUp className="h-4 w-4 text-[#002882] dark:text-blue-400" /></CardHeader><CardContent><div className="text-2xl">{formatCurrency(insights?.avg_assets || 0)}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm">Всего транзакций</CardTitle><Activity className="h-4 w-4 text-[#002882] dark:text-blue-400" /></CardHeader><CardContent><div className="text-2xl">{insights?.total_transactions || 0}</div></CardContent></Card>
            </div>

            {/* Топ-5 */}
            <Card>
                <CardHeader><CardTitle>Топ-5 клиентов по балансу</CardTitle></CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {(insights?.top_5_clients || []).map((c: any, i: number) => (
                            <div key={c.Client_ID} className="flex items-center justify-between pb-3 border-b last:border-0">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-[#002882] dark:bg-blue-600 text-white flex items-center justify-center">{i + 1}</div>
                                    <div><p>Клиент {c.Client_ID}</p><p className="text-sm text-gray-500 dark:text-gray-400">ID: {c.Client_ID}</p></div>
                                </div>
                                <div className="text-right"><p>{formatCurrency(c.Balance)}</p><p className="text-sm text-gray-500 dark:text-gray-400">{c.Transactions} транзакций</p></div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Карточки кластеризации — ОТДЕЛЬНО ПЕРЕД ГРАФИКАМИ */}
            {segments && Object.keys(segments).length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Brain className="h-5 w-5 text-[#002882] dark:text-blue-400" />
                            Сегменты клиентов
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {Object.entries(segments).map(([id, data]: [string, any]) => (
                                <div 
                                    key={id} 
                                    className="p-4 rounded-lg border bg-card hover:bg-accent/50 transition-all shadow-sm hover:shadow-md cursor-pointer"
                                    onClick={() => handleClusterClick(data)}
                                    title="Нажмите, чтобы применить фильтры для этого кластера"
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <h4 className="font-semibold text-lg">Кластер {id}</h4>
                                        <Badge variant="secondary">
                                            {insights?.initial_total_clients ? ((100 * ((data.count || 0) / insights.initial_total_clients)).toFixed(0)) : 0}%
                                        </Badge>
                                    </div>
                                    {data.recommendation && (
                                        <p className="text-sm text-muted-foreground mb-3">{data.recommendation}</p>
                                    )}
                                    <div className="text-xs space-y-1">
                                        {data.Income !== undefined && (
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Доход:</span>
                                                <span className="font-medium">{formatCurrency(data.Income)}</span>
                                            </div>
                                        )}
                                        {data.Balance !== undefined && (
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Баланс:</span>
                                                <span className="font-medium">{formatCurrency(data.Balance)}</span>
                                            </div>
                                        )}
                                        {data.Age !== undefined && (
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Возраст:</span>
                                                <span className="font-medium">{data.Age.toFixed(0)} лет</span>
                                            </div>
                                        )}
                                        {data.Assets !== undefined && (
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Активы:</span>
                                                <span className="font-medium">{formatCurrency(data.Assets)}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* График кластеризации — ОТДЕЛЬНО */}
            {graphs.cluster && graphs.cluster.data && Array.isArray(graphs.cluster.data) && graphs.cluster.data.length > 0 && graphs.cluster.data[0]?.x && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Brain className="h-5 w-5 text-[#002882] dark:text-blue-400" />
                            Сегментация клиентов (кластеризация)
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                            График показывает группы клиентов со схожими характеристиками (возраст, доход, баланс, активы, транзакции). 
                            Каждый цвет представляет отдельный сегмент клиентов. 
                            <span className="font-semibold text-gray-600 dark:text-gray-400"> Серые пунктирные линии</span> показывают средние значения дохода (вертикальная) и баланса (горизонтальная).
                        </p>
                    </CardHeader>
                    <CardContent className="relative">
                        {updating && (
                            <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10">
                                <LoadingSpinner size="sm" />
                            </div>
                        )}
                        <Plot
                            key={`cluster-${themeRevision}`}
                            data={graphs.cluster.data}
                            layout={createLayoutWithTheme(graphs.cluster.layout)}
                            config={{ responsive: true }}
                            style={{ width: '100%', height: '100%' }}
                            useResizeHandler
                            revision={themeRevision}
                        />
                    </CardContent>
                </Card>
            )}

            {/* График распределения по возрасту — на всю ширину */}
            {graphs.age_dist && graphs.age_dist.data && Array.isArray(graphs.age_dist.data) && graphs.age_dist.data.length > 0 && graphs.age_dist.data[0]?.x && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <User className="h-5 w-5 text-[#002882] dark:text-blue-400" />
                            Распределение клиентов по возрасту
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                            Гистограмма показывает распределение клиентов по возрастным группам. 
                            <span className="font-semibold text-red-600 dark:text-red-400"> Красная пунктирная линия</span> — средний возраст всех клиентов. 
                            <span className="text-green-600 dark:text-green-400 font-semibold"> Зеленая точечная линия</span> — медиана (половина клиентов старше, половина младше этого возраста).
                        </p>
                    </CardHeader>
                    <CardContent className="relative">
                        {updating && (
                            <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10">
                                <LoadingSpinner size="sm" />
                            </div>
                        )}
                        <Plot
                            key={`age-${themeRevision}`}
                            data={graphs.age_dist.data}
                            layout={createLayoutWithTheme(graphs.age_dist.layout)}
                            config={{ responsive: true }}
                            style={{ width: '100%', height: '100%' }}
                            useResizeHandler
                            revision={themeRevision}
                        />
                    </CardContent>
                </Card>
            )}

            {/* График Доход vs Баланс — на всю ширину */}
            {graphs.income_balance && graphs.income_balance.data && Array.isArray(graphs.income_balance.data) && graphs.income_balance.data.length > 0 && graphs.income_balance.data[0]?.x && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5 text-[#002882] dark:text-blue-400" />
                            Соотношение дохода и баланса
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                            Точечная диаграмма показывает связь между доходом и балансом клиентов, сгруппированных по регионам. 
                            <span className="font-semibold text-gray-600 dark:text-gray-400"> Серые пунктирные линии</span> показывают средние значения дохода (вертикальная) и баланса (горизонтальная) для всех клиентов.
                        </p>
                    </CardHeader>
                    <CardContent className="relative">
                        {updating && (
                            <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10">
                                <LoadingSpinner size="sm" />
                            </div>
                        )}
                        <Plot
                            key={`income-${themeRevision}`}
                            data={graphs.income_balance.data}
                            layout={createLayoutWithTheme(graphs.income_balance.layout)}
                            config={{ responsive: true }}
                            style={{ width: '100%', height: '100%' }}
                            useResizeHandler
                            revision={themeRevision}
                        />
                    </CardContent>
                </Card>
            )}

            {/* График транзакций — на всю ширину */}
            {graphs.transactions && graphs.transactions.data && Array.isArray(graphs.transactions.data) && graphs.transactions.data.length > 0 && graphs.transactions.data[0]?.x && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <CreditCard className="h-5 w-5 text-[#002882] dark:text-blue-400" />
                            Распределение транзакций по клиентам
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                            Гистограмма показывает, сколько клиентов совершили определенное количество транзакций. 
                            <span className="font-semibold text-red-600 dark:text-red-400"> Красная пунктирная линия</span> — среднее количество транзакций. 
                            <span className="text-green-600 dark:text-green-400 font-semibold"> Зеленая точечная линия</span> — медиана (половина клиентов совершила больше, половина меньше транзакций).
                        </p>
                    </CardHeader>
                    <CardContent className="relative">
                        {updating && (
                            <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10">
                                <LoadingSpinner size="sm" />
                            </div>
                        )}
                        <Plot
                            key={`transactions-${themeRevision}`}
                            data={graphs.transactions.data}
                            layout={createLayoutWithTheme(graphs.transactions.layout)}
                            config={{ responsive: true }}
                            style={{ width: '100%', height: '100%' }}
                            useResizeHandler
                            revision={themeRevision}
                        />
                    </CardContent>
                </Card>
            )}
        </div>
    );
}