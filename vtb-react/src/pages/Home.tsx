import { Link } from 'react-router-dom';
import { BarChart3, Users, TrendingUp, Shield } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';

export function Home() {
  const features = [
    {
      icon: BarChart3,
      title: 'Интерактивные графики',
      description: 'Визуализация данных клиентов с помощью современных графиков и диаграмм'
    },
    {
      icon: Users,
      title: 'Управление клиентами',
      description: 'Поиск, фильтрация и анализ данных по клиентской базе'
    },
    {
      icon: TrendingUp,
      title: 'Аналитика в реальном времени',
      description: 'Получайте актуальные инсайты и метрики по клиентским данным'
    },
    {
      icon: Shield,
      title: 'Безопасность данных',
      description: 'Защищенный доступ к конфиденциальной информации клиентов'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="text-center mb-16">
          <h1 className="text-5xl mb-4 text-[#002882] dark:text-blue-400">
            Панель управления аналитикой данных ВТБ
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-3xl mx-auto">
            Интерактивная платформа для анализа клиентских данных, построения графиков 
            и получения ценных инсайтов для принятия бизнес-решений
          </p>
          <div className="flex gap-4 justify-center">
            <Link to="/dashboard">
              <Button size="lg" className="bg-[#002882] hover:bg-[#003399] dark:bg-blue-600 dark:hover:bg-blue-700">
                Перейти к дашборду
              </Button>
            </Link>
            <Link to="/search">
              <Button size="lg" variant="outline">
                Поиск клиентов
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {features.map((feature, index) => (
            <Card key={index} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="w-12 h-12 bg-[#002882] dark:bg-blue-600 rounded-lg flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-white" />
                </div>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>

        <Card className="bg-[#002882] dark:bg-blue-900 text-white">
          <CardHeader>
            <CardTitle>Возможности системы</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid md:grid-cols-2 gap-4">
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Импорт и обработка данных клиентов</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Построение интерактивных графиков</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Фильтрация по возрасту, доходу и региону</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Расчет среднего баланса и активов</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Определение топ-5 клиентов по балансу</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Анализ распределения доходов</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Поиск клиентов по различным критериям</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">✓</span>
                <span>Генерация аналитических отчетов</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}