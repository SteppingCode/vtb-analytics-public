# VTB Data Analytics Dashboard

Интерактивная панель аналитики по клиентским данным ВТБ.

## Описание
- Данные: Фиктивные клиентские данные (возраст, доход, баланс, активы, транзакции, регион) в CSV (100 строк).
- Функции: Фильтры по возрасту, доходу, региону; Графики (Plotly); Инсайты (средний баланс, топ-5 клиентов, распределение доходов); Экспорт в PDF.
- Стек: Django, Pandas, Plotly, WeasyPrint.

## Установка и запуск
1. Клонируйте репозиторий: `git clone <repo_url>`
2. Создайте виртуальное окружение: `python -m venv venv` и активируйте: `source venv/bin/activate` (Linux/Mac) или `venv\Scripts\activate` (Windows).
3. Установите зависимости: `pip install -r requirements.txt`
4. Запустите миграции: `python manage.py makemigrations; python manage.py migrate`
5. Запустите сервер: `python manage.py runserver`
6. Откройте в браузере: http://127.0.0.1:8000/

## Генерация данных
Если нужно перегенерировать CSV: `python dashboard/utils.py generate_data` (но файл уже есть).

## Тесты
Запустите: `pytest`

## Структура
- `dashboard/utils.py`: Обработка данных, инсайты, графики.
- `dashboard/views.py`: Вьюхи для дашборда и PDF.
- `dashboard/forms.py`: Формы фильтров.
- `dashboard/tests.py`: Unit тесты.