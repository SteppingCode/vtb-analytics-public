import {useState, useEffect} from 'react';
import {Card, CardContent, CardHeader, CardTitle} from '../components/ui/card';
import {Button} from '../components/ui/button';
import {Label} from '../components/ui/label';
import {Checkbox} from '../components/ui/checkbox';
import {FileText, Download, Printer, Calendar, Loader2, Upload} from 'lucide-react';
import {Badge} from '../components/ui/badge';
import {Separator} from '../components/ui/separator';
import axios from 'axios';
import { API_URL } from '../config';
import {showToast} from '../utils/toasts';
import {useNavigate} from 'react-router-dom';
import {LoadingSpinner} from '../components/LoadingSpinner';
import logo from "../logo.svg";

interface ReportData {
    summary: {
        total_clients: number;
        avg_balance: number;
        avg_assets: number;
        avg_income: number;
        total_transactions: number;
    };
    top_clients: Array<{
        Client_ID: number;
        Balance: number;
        Transactions: number;
    }>;
    age_distribution: Array<{
        name: string;
        count: number;
        percentage: number;
    }>;
    financial_stats: {
        min_balance: number;
        max_balance: number;
        avg_balance: number;
        min_income: number;
        max_income: number;
        avg_income: number;
    };
    regional_stats: Array<{
        region: string;
        count: number;
        avg_balance: number;
        avg_income: number;
    }>;
}

export function Report() {
    const navigate = useNavigate();
    const [selectedSections, setSelectedSections] = useState({
        summary: true,
        topClients: true,
        demographics: true,
        financial: true,
        regional: true
    });

    const [reportData, setReportData] = useState<ReportData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchReportData = async () => {
            try {
                setLoading(true);
                const res = await axios.get(`${API_URL}/report/`, {
                    withCredentials: true
                });
                if (res.data) setReportData(res.data);
            } catch (err: any) {
                console.error('Error fetching report data:', err);
                showToast('error', 'Ошибка загрузки данных отчета');
            } finally {
                setLoading(false);
            }
        };

        fetchReportData();
    }, []);

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'RUB',
            maximumFractionDigits: 0
        }).format(value);
    };

    const handleExportPDF = async () => {
        try {
            showToast('info', 'Генерация PDF отчета...');
            const response = await axios.get(`${API_URL}/export/report/pdf/`, {
                withCredentials: true,
                responseType: 'blob'
            });

            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `vtb_analytics_report_${new Date().toISOString().split('T')[0]}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            showToast('success', 'Отчет успешно экспортирован');
        } catch (err: any) {
            console.error('Error exporting PDF:', err);
            showToast('error', 'Ошибка экспорта отчета в PDF');
        }
    };

    const currentDate = new Date().toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const toggleSection = (section: keyof typeof selectedSections) => {
        setSelectedSections(prev => ({
            ...prev,
            [section]: !prev[section]
        }));
    };

    if (loading) {
        return <LoadingSpinner message="Загрузка данных отчета..." size="lg" fullScreen />;
    }

    // Проверка наличия данных
    const hasNoData = !reportData ||
                      !reportData.summary ||
                      reportData.summary.total_clients === 0;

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
                                    Нет данных для отчета
                                </h2>
                                <p className="text-gray-600 dark:text-gray-400">
                                    Для формирования отчета необходимо загрузить данные клиентов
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

    return (
        <>
            <div className="p-6 space-y-6">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl text-[#002882] dark:text-blue-400">Аналитический отчет</h1>
                        <p className="text-gray-600 dark:text-gray-400">Сформируйте и экспортируйте детальный отчет</p>
                    </div>
                    <div className="flex gap-2 no-print">
                        <Button onClick={handleExportPDF}
                                className="bg-[#002882] hover:bg-[#003399] dark:bg-blue-600 dark:hover:bg-blue-700 gap-2">
                            <Download className="w-4 h-4"/>
                            Экспорт в PDF
                        </Button>
                    </div>
                </div>

                <div className="grid md:grid-cols-4 gap-6">
                    <Card className="md:col-span-1 no-print">
                        <CardHeader>
                            <CardTitle>Настройки отчета</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-3">
                                <Label className="text-sm">Включить разделы:</Label>

                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="summary"
                                        checked={selectedSections.summary}
                                        onCheckedChange={() => toggleSection('summary')}
                                    />
                                    <label htmlFor="summary" className="text-sm cursor-pointer">
                                        Сводка
                                    </label>
                                </div>

                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="topClients"
                                        checked={selectedSections.topClients}
                                        onCheckedChange={() => toggleSection('topClients')}
                                    />
                                    <label htmlFor="topClients" className="text-sm cursor-pointer">
                                        Топ клиенты
                                    </label>
                                </div>

                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="demographics"
                                        checked={selectedSections.demographics}
                                        onCheckedChange={() => toggleSection('demographics')}
                                    />
                                    <label htmlFor="demographics" className="text-sm cursor-pointer">
                                        Демография
                                    </label>
                                </div>

                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="financial"
                                        checked={selectedSections.financial}
                                        onCheckedChange={() => toggleSection('financial')}
                                    />
                                    <label htmlFor="financial" className="text-sm cursor-pointer">
                                        Финансовые показатели
                                    </label>
                                </div>

                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="regional"
                                        checked={selectedSections.regional}
                                        onCheckedChange={() => toggleSection('regional')}
                                    />
                                    <label htmlFor="regional" className="text-sm cursor-pointer">
                                        Региональная статистика
                                    </label>
                                </div>
                            </div>

                            <Separator/>

                            <div className="space-y-2">
                                <Label className="text-sm">Информация об отчете</Label>
                                <div className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4"/>
                                        {currentDate}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <FileText className="w-4 h-4"/>
                                        {Object.values(selectedSections).filter(Boolean).length} разделов
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="md:col-span-3 space-y-6">
                        {/* Заголовок отчета */}
                        <Card
                            className="bg-[#002882] dark:bg-blue-900 text-white print:bg-white print:text-black print:border">
                            <CardContent className="pt-6">
                                <div
                                    className="flex items-center gap-4 mb-4 print:flex-col print:text-center print:gap-2">
                                    <div
                                        className="w-16 h-16 bg-white rounded-lg flex items-center justify-center print:mx-auto">
                                          <span className="p-1">
                                              <img src={logo} alt="logo" width={48} height={48}/>
                                          </span>
                                    </div>
                                    <div className="print:text-center">
                                        <h2 className="text-2xl print:text-xl">Аналитический отчет</h2>
                                        <p className="text-white/80 print:text-gray-600 print:text-sm">Анализ клиентской
                                            базы данных</p>
                                    </div>
                                </div>
                                <div className="text-sm text-white/80 print:text-gray-600 print:text-center">
                                    Дата формирования: {currentDate}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Сводка */}
                        {selectedSections.summary && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Общая сводка</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid md:grid-cols-2 gap-6">
                                        <div className="space-y-4">
                                            <div>
                                                <p className="text-sm text-gray-600 dark:text-gray-400">Всего
                                                    клиентов</p>
                                                <p className="text-2xl">{reportData.summary.total_clients}</p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-600 dark:text-gray-400">Средний
                                                    доход</p>
                                                <p className="text-2xl">{formatCurrency(reportData.summary.avg_income || 0)}</p>
                                            </div>
                                        </div>
                                        <div className="space-y-4">
                                            <div>
                                                <p className="text-sm text-gray-600 dark:text-gray-400">Средний
                                                    баланс</p>
                                                <p className="text-2xl">{formatCurrency(reportData.summary.avg_balance || 0)}</p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-600 dark:text-gray-400">Средние
                                                    активы</p>
                                                <p className="text-2xl">{formatCurrency(reportData.summary.avg_assets || 0)}</p>
                                            </div>
                                        </div>
                                    </div>
                                    <Separator className="my-4"/>
                                    <div>
                                        <p className="text-sm text-gray-600 dark:text-gray-400">Общее количество
                                            транзакций</p>
                                        <p className="text-2xl">{(reportData.summary.total_transactions || 0).toLocaleString('ru-RU')}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Топ клиенты */}
                        {selectedSections.topClients && reportData.top_clients && reportData.top_clients.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Топ-5 клиентов по балансу</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {reportData.top_clients.map((client, index) => (
                                            <div key={client.Client_ID}
                                                 className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                                <div className="flex items-center gap-4">
                                                    <div
                                                        className="w-10 h-10 rounded-full bg-[#002882] dark:bg-blue-600 text-white flex items-center justify-center">
                                                        #{index + 1}
                                                    </div>
                                                    <div>
                                                        <p className="font-medium">Клиент {client.Client_ID}</p>
                                                        <p className="text-sm text-gray-500 dark:text-gray-400">ID: {client.Client_ID}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-lg">{formatCurrency(client.Balance)}</p>
                                                    <p className="text-sm text-gray-500 dark:text-gray-400">{client.Transactions} транзакций</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Демография */}
                        {selectedSections.demographics && reportData.age_distribution && reportData.age_distribution.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Демографическое распределение</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-3">
                                        {reportData.age_distribution.map((group) => (
                                            <div key={group.name} className="flex items-center justify-between">
                                                <div className="flex items-center gap-3 flex-1">
                                                    <span className="text-sm w-20">{group.name} лет</span>
                                                    <div
                                                        className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-6">
                                                        <div
                                                            className="bg-[#002882] dark:bg-blue-600 h-6 rounded-full flex items-center justify-end pr-2"
                                                            style={{width: `${group.percentage}%`}}
                                                        >
                                                            <span className="text-xs text-white">{group.count}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <Badge variant="outline" className="ml-4">
                                                    {group.percentage}%
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Финансовые показатели */}
                        {selectedSections.financial && reportData.financial_stats && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Финансовые показатели</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-6">
                                        <div className="grid md:grid-cols-3 gap-4">
                                            <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg">
                                                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Минимальный
                                                    баланс</p>
                                                <p className="text-xl">
                                                    {formatCurrency(reportData.financial_stats.min_balance || 0)}
                                                </p>
                                            </div>
                                            <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg">
                                                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Средний
                                                    баланс</p>
                                                <p className="text-xl">{formatCurrency(reportData.financial_stats.avg_balance || 0)}</p>
                                            </div>
                                            <div className="p-4 bg-purple-50 dark:bg-purple-950 rounded-lg">
                                                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Максимальный
                                                    баланс</p>
                                                <p className="text-xl">
                                                    {formatCurrency(reportData.financial_stats.max_balance || 0)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Региональная статистика */}
                        {selectedSections.regional && reportData.regional_stats && reportData.regional_stats.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Региональная статистика</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {reportData.regional_stats.map((stat) => (
                                            <div key={stat.region}
                                                 className="p-4 border dark:border-gray-700 rounded-lg">
                                                <div className="flex justify-between items-start mb-3">
                                                    <h3 className="text-lg">{stat.region}</h3>
                                                    <Badge>{stat.count} клиентов</Badge>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4 text-sm">
                                                    <div>
                                                        <p className="text-gray-600 dark:text-gray-400">Средний
                                                            баланс</p>
                                                        <p>{formatCurrency(stat.avg_balance || 0)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-gray-600 dark:text-gray-400">Средний
                                                            доход</p>
                                                        <p>{formatCurrency(stat.avg_income || 0)}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Подпись */}
                        <Card>
                            <CardContent className="pt-6">
                                <div className="text-sm text-gray-500 dark:text-gray-400">
                                    <p>Отчет сформирован автоматически системой аналитики ВТБ</p>
                                    <p>Дата: {currentDate}</p>
                                    <p className="mt-2">Конфиденциально. Только для внутреннего использования.</p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </>
    );
}