import {useState, useEffect} from 'react';
import {Card, CardContent, CardHeader, CardTitle} from '../components/ui/card';
import {Input} from '../components/ui/input';
import {Label} from '../components/ui/label';
import {Badge} from '../components/ui/badge';
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '../components/ui/table';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '../components/ui/select';
import {Search as SearchIcon, SlidersHorizontal, Loader2, RotateCcw, Upload, FileText} from 'lucide-react';
import {Button} from '../components/ui/button';
import axios from 'axios';
import { API_URL } from '../config';
import {showToast} from '../utils/toasts';
import {useNavigate} from 'react-router-dom';
import {LoadingSpinner} from '../components/LoadingSpinner';

interface ClientData {
    Client_ID: number;
    Age: number;
    Income: number;
    Balance: number;
    Assets: number;
    Transactions: number;
    Region: string;
}

export function Search() {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [ageFilter, setAgeFilter] = useState('all');
    const [regionFilter, setRegionFilter] = useState('all');
    const [sortBy, setSortBy] = useState<'Client_ID' | 'Balance' | 'Income' | 'Transactions' | 'Age'>('Client_ID');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    const [clients, setClients] = useState<ClientData[]>([]);
    const [regions, setRegions] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [hasData, setHasData] = useState(false);

    // Загружаем данные при монтировании и при изменении фильтров
    useEffect(() => {
        const fetchClients = async () => {
            try {
                setSearching(true);
                const params = new URLSearchParams();
                if (searchQuery) params.append('q', searchQuery);
                if (ageFilter !== 'all') params.append('age', ageFilter);
                if (regionFilter !== 'all') params.append('region', regionFilter);
                params.append('sort_by', sortBy);
                params.append('sort_order', sortOrder);

                const res = await axios.get(`${API_URL}/search/clients/`, {
                    params,
                    withCredentials: true
                });

                const clientsData = res.data.clients || [];
                setClients(clientsData);
                setHasData(clientsData.length > 0 || res.data.total > 0);
                if (res.data.regions && res.data.regions.length > 0) {
                    setRegions(res.data.regions);
                }
            } catch (err: any) {
                console.error('Error fetching clients:', err);
                showToast('error', 'Ошибка загрузки данных с сервера');
                setClients([]);
            } finally {
                setLoading(false);
                setSearching(false);
            }
        };

        // Задержка для дебаунса поиска
        const timer = setTimeout(() => {
            fetchClients();
        }, searchQuery ? 500 : 0);

        return () => clearTimeout(timer);
    }, [searchQuery, ageFilter, regionFilter, sortBy, sortOrder]);

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'RUB',
            maximumFractionDigits: 0
        }).format(value);
    };

    const resetFilters = () => {
        setSearchQuery('');
        setAgeFilter('all');
        setRegionFilter('all');
        setSortBy('Client_ID');
        setSortOrder('asc');
    };

    // Показываем предложение загрузить данные, если нет данных и загрузка завершена
    if (!loading && !hasData && clients.length === 0 && regions.length === 0) {
        return (
            <div className="p-6 flex items-center justify-center min-h-[80vh]">
                <Card className="max-w-2xl w-full">
                    <CardContent className="pt-6">
                        <div className="text-center space-y-6">
                            <div className="flex justify-center">
                                <div
                                    className="w-24 h-24 rounded-full bg-[#002882]/10 dark:bg-blue-400/10 flex items-center justify-center">
                                    <FileText className="w-12 h-12 text-[#002882] dark:text-blue-400"/>
                                </div>
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-[#002882] dark:text-blue-400 mb-2">
                                    Нет данных для поиска
                                </h2>
                                <p className="text-gray-600 dark:text-gray-400">
                                    Для работы с поиском необходимо загрузить данные клиентов
                                </p>
                            </div>
                            <Button
                                onClick={() => navigate('/import')}
                                className="bg-[#002882] hover:bg-[#001f66] dark:bg-blue-600 dark:hover:bg-blue-700"
                                size="lg"
                            >
                                <Upload className="w-5 h-5 mr-2"/>
                                Загрузить данные
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-3xl text-[#002882] dark:text-blue-400">Поиск клиентов</h1>
                <p className="text-gray-600 dark:text-gray-400">Найдите клиентов по ID или другим критериям</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <SlidersHorizontal className="w-5 h-5"/>
                        Фильтры и поиск
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid md:grid-cols-4 gap-4">
                        <div className="md:col-span-2 space-y-2">
                            <Label htmlFor="search">Поиск по ID клиента</Label>
                            <div className="relative">
                                {searching ? (
                                    <Loader2
                                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 animate-spin"/>
                                ) : (
                                    <SearchIcon
                                        className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4"/>
                                )}
                                <Input
                                    id="search"
                                    placeholder="Введите ID клиента..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Возрастная группа</Label>
                            <Select value={ageFilter} onValueChange={setAgeFilter}>
                                <SelectTrigger>
                                    <SelectValue/>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Все возрасты</SelectItem>
                                    <SelectItem value="20-30">20-30 лет</SelectItem>
                                    <SelectItem value="31-40">31-40 лет</SelectItem>
                                    <SelectItem value="41-50">41-50 лет</SelectItem>
                                    <SelectItem value="51-70">51+ лет</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Регион</Label>
                            <Select value={regionFilter} onValueChange={setRegionFilter}>
                                <SelectTrigger>
                                    <SelectValue/>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Все регионы</SelectItem>
                                    {regions.map(region => (
                                        <SelectItem key={region} value={region}>{region}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="flex gap-4 items-end">
                        <div className="space-y-2">
                            <Label>Сортировать по</Label>
                            <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
                                <SelectTrigger className="w-48">
                                    <SelectValue/>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Client_ID">ID</SelectItem>
                                    <SelectItem value="Age">Возраст</SelectItem>
                                    <SelectItem value="Balance">Баланс</SelectItem>
                                    <SelectItem value="Income">Доход</SelectItem>
                                    <SelectItem value="Transactions">Транзакции</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <Button
                            variant="outline"
                            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                        >
                            {sortOrder === 'asc' ? '↑ По возрастанию' : '↓ По убыванию'}
                        </Button>

                        <Button
                            variant="outline"
                            onClick={resetFilters}
                            className="gap-2"
                        >
                            <RotateCcw className="h-4 w-4"/>
                            Сбросить фильтры
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>
                        Результаты поиска ({loading ? '...' : clients.length} клиентов)
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {loading && clients.length === 0 ? (
                        <div className="flex items-center justify-center py-8">
                            <LoadingSpinner message="Загрузка данных..." size="md"/>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>ID</TableHead>
                                        <TableHead>Возраст</TableHead>
                                        <TableHead>Регион</TableHead>
                                        <TableHead className="text-right">Доход</TableHead>
                                        <TableHead className="text-right">Баланс</TableHead>
                                        <TableHead className="text-right">Активы</TableHead>
                                        <TableHead className="text-right">Транзакции</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {clients.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={7}
                                                       className="text-center py-8 text-gray-500 dark:text-gray-400">
                                                Клиенты не найдены. Попробуйте изменить критерии поиска.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        clients.map((client) => (
                                            <TableRow key={client.Client_ID}
                                                      className="hover:bg-gray-50 dark:hover:bg-gray-800">
                                                <TableCell className="font-medium">{client.Client_ID}</TableCell>
                                                <TableCell>{client.Age}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{client.Region}</Badge>
                                                </TableCell>
                                                <TableCell
                                                    className="text-right">{formatCurrency(client.Income)}</TableCell>
                                                <TableCell
                                                    className="text-right">{formatCurrency(client.Balance)}</TableCell>
                                                <TableCell
                                                    className="text-right">{formatCurrency(client.Assets)}</TableCell>
                                                <TableCell className="text-right">{client.Transactions}</TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}