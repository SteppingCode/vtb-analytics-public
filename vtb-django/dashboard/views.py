import io
import json
import os
from base64 import b64encode
from datetime import timedelta
from typing import Dict

import pandas as pd
import plotly.graph_objects as go
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.http import FileResponse, JsonResponse
from django.middleware.csrf import get_token
from django.template.loader import render_to_string
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from weasyprint import HTML

from .utils import (
    load_data, apply_filters, get_insights,
    generate_graphs, get_regions, get_customer_segments,
    get_effective_theme, create_cluster_graph_from_existing_clusters,
    DATA_PATH
)

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data')
CLIENTS_DATA_PATH = DATA_PATH
REPORT_DATA_PATHS = {
    'clients': CLIENTS_DATA_PATH,
    'transactions': os.path.join(DATA_DIR, 'transactions_data.csv'),
    'balances': os.path.join(DATA_DIR, 'balances_data.csv'),
    'analytics': os.path.join(DATA_DIR, 'analytics_data.csv'),
}
PRIMARY_KEYS = {
    'clients': 'Client_ID',
    'transactions': 'Transaction_ID',
    'balances': 'Account_ID',
    'analytics': 'Analytics_ID',
}
REQUIRED_COLUMNS = {
    'clients': ['Client_ID', 'Age', 'Income', 'Balance', 'Assets', 'Transactions', 'Region'],
    'transactions': ['Transaction_ID', 'Client_ID', 'Date', 'Amount', 'Type', 'Category', 'Description'],
    'balances': ['Account_ID', 'Client_ID', 'Account_Type', 'Balance', 'Currency', 'Open_Date', 'Status'],
    'analytics': ['Analytics_ID', 'Client_ID', 'Metric_Name', 'Metric_Value', 'Date', 'Category']
}


def _extract_filters(request) -> Dict[str, str]:
    """Build a filters dict from query params."""
    filters: Dict[str, str] = {}
    selected_region = request.GET.getlist('region')
    if selected_region:
        filters['region'] = selected_region[0].strip()

    for key in ('min_age', 'max_age', 'min_income', 'max_income'):
        value = request.GET.get(key)
        if value:
            filters[key] = value

    return filters


def _build_empty_figure(theme: str) -> go.Figure:
    """Render a placeholder plot explaining that data is insufficient."""
    fig = go.Figure()
    fig.add_annotation(
        text="Недостаточно данных для визуализации (требуется минимум 2 клиента)",
        xref="paper",
        yref="paper",
        x=0.5,
        y=0.5,
        showarrow=False,
        font=dict(size=16),
    )
    fig.update_layout(
        template='plotly_dark' if theme == 'dark' else 'plotly_white',
        height=400,
    )
    return fig

@api_view(['GET'])
def get_csrf_token(request):
    return Response({'csrfToken': get_token(request)})

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def status(request):
    return Response({
        "success": True,
        "message": "API is OK"
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def login_api(request):
    """Authenticate the user and honor the remember-me flag."""
    username = request.data.get('username')
    password = request.data.get('password')
    remember_me = request.data.get('remember_me', True)

    user = authenticate(request, username=username, password=password)
    if user is not None:
        login(request, user)

        if not remember_me:
            request.session.set_expiry(0)
        else:
            request.session.set_expiry(timedelta(days=14))

        response = JsonResponse({
            "success": True,
            "message": "Вход выполнен успешно",
            "user": {"username": user.username, "email": user.email or ""}
        })
        if not request.session.session_key:
            request.session.save()
        return response

    return JsonResponse({
        "success": False,
        "message": "Неверный логин или пароль"
    }, status=400)


@api_view(['POST'])
@permission_classes([AllowAny])
def register_api(request):
    """Create a new user and start a session immediately."""
    username = request.data.get('username')
    email = request.data.get('email')
    password = request.data.get('password')

    if User.objects.filter(username=username).exists():
        return Response({"success": False, "message": "Пользователь уже существует"}, status=400)

    user = User.objects.create_user(username=username, email=email, password=password)
    login(request, user)
    request.session.set_expiry(timedelta(days=14))

    response = JsonResponse({
        "success": True,
        "message": "Регистрация успешна",
        "user": {"username": user.username}
    })
    request.session.save()
    return response


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def logout_api(request):
    """Terminate the current session."""
    logout(request)
    return JsonResponse({
        "success": True,
        "message": "Выход выполнен успешно"
    })

@api_view(['GET'])
@permission_classes([AllowAny])
def auth_check(request):
    """Return the current authentication state."""
    if request.user.is_authenticated:
        return Response({
            "authenticated": True,
            "user": request.user.username
        })
    else:
        return Response({
            "authenticated": False
        })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_api(request):
    """Return dashboard aggregates, graphs and cluster insights."""
    try:
        df = load_data()
        regions = get_regions(df)
        initial_total_clients = len(df)

        filters = _extract_filters(request)
        theme = get_effective_theme(request)

        segments_full = get_customer_segments(df.copy(), theme=theme)
        if 'Cluster' in segments_full['df'].columns:
            df = df.merge(segments_full['df'][['Client_ID', 'Cluster']], on='Client_ID', how='left')

        filtered_df = apply_filters(df, filters)
        if filtered_df.empty:
            filtered_df = df

        if len(filtered_df) < 2:
            empty_fig = _build_empty_figure(theme)
            segments = {'insights': segments_full['insights'], 'graph': empty_fig}
            graphs = {
                'age_dist': empty_fig,
                'income_balance': empty_fig,
                'transactions': empty_fig,
                'cluster': empty_fig
            }
        else:
            if 'Cluster' in filtered_df.columns:
                cluster_graph = create_cluster_graph_from_existing_clusters(filtered_df, theme=theme)
                segments = {'insights': segments_full['insights'], 'graph': cluster_graph}
            else:
                segments = {'insights': segments_full['insights'], 'graph': segments_full['graph']}
            graphs = generate_graphs(filtered_df, theme=theme)
            graphs['cluster'] = segments['graph']

        graph_json = {}
        for k, fig in graphs.items():
            graph_json[k] = fig.to_json()
            fig.update_layout(
                template='plotly_dark' if theme == 'dark' else 'plotly_white',
                height=400
            )

        default_bounds = {"minAge": 18, "maxAge": 80, "maxIncome": 500000}
        if not filtered_df.empty:
            data_bounds = {
                "minAge": int(filtered_df['Age'].min()),
                "maxAge": int(filtered_df['Age'].max()),
                "maxIncome": float(filtered_df['Income'].max()),
            }
        else:
            data_bounds = default_bounds

        return Response({
            "insights": {
                "total_clients": len(filtered_df),
                "initial_total_clients": initial_total_clients,
                "data_bounds": data_bounds,
                "avg_balance": round(filtered_df['Balance'].mean(), 2) if not filtered_df.empty else 0,
                "avg_assets": round(filtered_df['Assets'].mean(), 2) if not filtered_df.empty else 0,
                "total_transactions": int(filtered_df['Transactions'].sum()) if not filtered_df.empty else 0,
                "top_5_clients": filtered_df.nlargest(5, 'Balance')[['Client_ID', 'Balance', 'Transactions']].to_dict(
                    'records') if not filtered_df.empty else [],
            },
            "segments": segments['insights'],
            "regions": regions,
            "graphs": graph_json,
        })
    except Exception as e:
        return Response({"error": str(e)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_pdf_api(request):
    df = load_data()
    filters = request.GET.dict()
    theme = get_effective_theme(request)

    filtered_df = apply_filters(df, filters)
    segments = get_customer_segments(filtered_df)
    insights = get_insights(filtered_df)
    graphs = generate_graphs(filtered_df, theme=theme)

    graph_images = {}
    for k, fig in graphs.items():
        img_bytes = fig.to_image(format="png")
        graph_images[k] = f"data:image/png;base64,{b64encode(img_bytes).decode()}"

    if 'cluster' in segments.get('graph', {}):
        img_bytes = segments['graph'].to_image(format="png")
        graph_images['cluster'] = f"data:image/png;base64,{b64encode(img_bytes).decode()}"

    html_string = render_to_string('dashboard/dashboard.html', {
        'insights': insights,
        'segments': segments['insights'],
        'graphs': graph_images,
        'is_pdf': True,
    })

    html = HTML(string=html_string, base_url=request.build_absolute_uri('/'))
    pdf_file = io.BytesIO()
    html.write_pdf(target=pdf_file)

    response = FileResponse(pdf_file.getvalue(), content_type='application/pdf')
    response['Content-Disposition'] = 'attachment; filename="vtb_report.pdf"'
    return response


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def report_api(request):
    """Provide aggregated data for the report screen."""
    try:
        df = load_data()

        if df.empty:
            return Response({"error": "Empty data."})

        # Общая сводка
        summary = {
            "total_clients": len(df),
            "avg_balance": round(df['Balance'].mean(), 2),
            "avg_assets": round(df['Assets'].mean(), 2),
            "avg_income": round(df['Income'].mean(), 2),
            "total_transactions": int(df['Transactions'].sum())
        }

        # Топ-5 клиентов по балансу
        top_clients = df.nlargest(5, 'Balance')[['Client_ID', 'Balance', 'Transactions']].to_dict('records')

        # Демографическое распределение
        age_groups = [
            {'name': '20-30', 'min': 20, 'max': 30},
            {'name': '31-40', 'min': 31, 'max': 40},
            {'name': '41-50', 'min': 41, 'max': 50},
            {'name': '51-60', 'min': 51, 'max': 60},
            {'name': '61+', 'min': 61, 'max': 100}
        ]

        age_distribution = []
        for group in age_groups:
            count = len(df[(df['Age'] >= group['min']) & (df['Age'] <= group['max'])])
            age_distribution.append({
                'name': group['name'],
                'count': count,
                'percentage': round((count / len(df)) * 100, 1) if len(df) > 0 else 0
            })

        # Финансовые показатели
        financial_stats = {
            "min_balance": round(df['Balance'].min(), 2),
            "max_balance": round(df['Balance'].max(), 2),
            "avg_balance": round(df['Balance'].mean(), 2),
            "min_income": round(df['Income'].min(), 2),
            "max_income": round(df['Income'].max(), 2),
            "avg_income": round(df['Income'].mean(), 2)
        }

        # Региональная статистика
        regional_stats = []
        for region in df['Region'].unique():
            region_df = df[df['Region'] == region]
            regional_stats.append({
                'region': str(region),
                'count': len(region_df),
                'avg_balance': round(region_df['Balance'].mean(), 2),
                'avg_income': round(region_df['Income'].mean(), 2)
            })

        # Сортируем по количеству клиентов
        regional_stats.sort(key=lambda x: x['count'], reverse=True)

        return Response({
            "summary": summary,
            "top_clients": top_clients,
            "age_distribution": age_distribution,
            "financial_stats": financial_stats,
            "regional_stats": regional_stats
        })
    except Exception as e:
        return Response({"error": str(e)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_report_pdf_api(request):
    """API для экспорта отчета в PDF."""
    from datetime import datetime
    
    df = load_data()
    
    if df.empty:
        return Response({"error": "Нет данных для отчета"}, status=400)
    
    # Получаем данные отчета (та же логика, что и в report_api)
    summary = {
        "total_clients": len(df),
        "avg_balance": round(df['Balance'].mean(), 2),
        "avg_assets": round(df['Assets'].mean(), 2),
        "avg_income": round(df['Income'].mean(), 2),
        "total_transactions": int(df['Transactions'].sum())
    }
    
    top_clients = df.nlargest(5, 'Balance')[['Client_ID', 'Balance', 'Transactions']].to_dict('records')
    
    age_groups = [
        {'name': '20-30', 'min': 20, 'max': 30},
        {'name': '31-40', 'min': 31, 'max': 40},
        {'name': '41-50', 'min': 41, 'max': 50},
        {'name': '51-60', 'min': 51, 'max': 60},
        {'name': '61+', 'min': 61, 'max': 100}
    ]
    
    age_distribution = []
    for group in age_groups:
        count = len(df[(df['Age'] >= group['min']) & (df['Age'] <= group['max'])])
        age_distribution.append({
            'name': group['name'],
            'count': count,
            'percentage': round((count / len(df)) * 100, 1) if len(df) > 0 else 0
        })
    
    financial_stats = {
        "min_balance": round(df['Balance'].min(), 2),
        "max_balance": round(df['Balance'].max(), 2),
        "avg_balance": round(df['Balance'].mean(), 2),
    }
    
    regional_stats = []
    for region in df['Region'].unique():
        region_df = df[df['Region'] == region]
        regional_stats.append({
            'region': str(region),
            'count': len(region_df),
            'avg_balance': round(region_df['Balance'].mean(), 2),
            'avg_income': round(region_df['Income'].mean(), 2)
        })
    regional_stats.sort(key=lambda x: x['count'], reverse=True)
    
    # Форматируем дату
    current_date = datetime.now().strftime('%d.%m.%Y')
    
    # Создаем HTML для PDF (используем format для безопасной подстановки)
    html_template = """
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <style>
            @page {{
                size: A4;
                margin: 1.5cm;
            }}
            * {{
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }}
            body {{
                font-family: Arial, sans-serif;
                color: #000;
                line-height: 1.4;
                font-size: 10px;
            }}
            .header {{
                text-align: center;
                margin-bottom: 15px;
                padding-bottom: 10px;
                border-bottom: 3px solid #002882;
            }}
            .logo {{
                font-size: 32px;
                font-weight: bold;
                color: #002882;
                margin-bottom: 5px;
            }}
            .header h1 {{
                font-size: 16px;
                color: #002882;
                margin: 5px 0;
            }}
            .header p {{
                font-size: 9px;
                color: #666;
                margin: 2px 0;
            }}
            .section {{
                margin-bottom: 12px;
                page-break-inside: avoid;
            }}
            .section-title {{
                font-size: 11px;
                font-weight: bold;
                margin-bottom: 8px;
                color: #002882;
                border-bottom: 1px solid #002882;
                padding-bottom: 3px;
            }}
            .summary-grid {{
                display: table;
                width: 100%;
                margin-bottom: 8px;
            }}
            .summary-row {{
                display: table-row;
            }}
            .summary-item {{
                display: table-cell;
                padding: 6px;
                background-color: #f5f5f5;
                border: 1px solid #ddd;
                width: 25%;
                vertical-align: top;
            }}
            .summary-item .label {{
                display: block;
                font-size: 8px;
                color: #666;
                margin-bottom: 3px;
            }}
            .summary-item .value {{
                display: block;
                font-size: 11px;
                font-weight: bold;
            }}
            table {{
                width: 100%;
                border-collapse: collapse;
                margin-top: 5px;
                font-size: 9px;
            }}
            th, td {{
                padding: 4px 6px;
                text-align: left;
                border: 1px solid #ddd;
            }}
            th {{
                background-color: #002882;
                color: white;
                font-size: 9px;
                font-weight: bold;
            }}
            td {{
                font-size: 8px;
            }}
            .footer {{
                margin-top: 10px;
                padding-top: 8px;
                border-top: 1px solid #ddd;
                font-size: 7px;
                color: #666;
                text-align: center;
            }}
        </style>
    </head>
    <body>
        <div class="header">
            <div class="logo">ВТБ</div>
            <h1>Аналитический отчет</h1>
            <p>Анализ клиентской базы данных</p>
            <p>Дата формирования: {date}</p>
        </div>
        
        <div class="section">
            <div class="section-title">Общая сводка</div>
            <div class="summary-grid">
                <div class="summary-row">
                    <div class="summary-item">
                        <span class="label">Всего клиентов</span>
                        <span class="value">{total_clients}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Средний доход</span>
                        <span class="value">{avg_income} ₽</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Средний баланс</span>
                        <span class="value">{avg_balance} ₽</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Средние активы</span>
                        <span class="value">{avg_assets} ₽</span>
                    </div>
                </div>
            </div>
            <p style="font-size: 9px; margin-top: 5px;"><strong>Общее количество транзакций:</strong> {total_transactions}</p>
        </div>
        
        <div class="section">
            <div class="section-title">Топ-5 клиентов по балансу</div>
            <table>
                <thead>
                    <tr>
                        <th>№</th>
                        <th>ID клиента</th>
                        <th>Баланс</th>
                        <th>Транзакции</th>
                    </tr>
                </thead>
                <tbody>
                    {top_clients_rows}
                </tbody>
            </table>
        </div>
        
        <div class="section">
            <div class="section-title">Демографическое распределение</div>
            <table>
                <thead>
                    <tr>
                        <th>Возрастная группа</th>
                        <th>Количество</th>
                        <th>Процент</th>
                    </tr>
                </thead>
                <tbody>
                    {age_distribution_rows}
                </tbody>
            </table>
        </div>
        
        <div class="section">
            <div class="section-title">Финансовые показатели</div>
            <div class="summary-grid">
                <div class="summary-row">
                    <div class="summary-item">
                        <span class="label">Минимальный баланс</span>
                        <span class="value">{min_balance} ₽</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Средний баланс</span>
                        <span class="value">{avg_balance_fin} ₽</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Максимальный баланс</span>
                        <span class="value">{max_balance} ₽</span>
                    </div>
                    <div class="summary-item" style="background: transparent; border: none;"></div>
                </div>
            </div>
        </div>
        
        <div class="section">
            <div class="section-title">Региональная статистика</div>
            <table>
                <thead>
                    <tr>
                        <th>Регион</th>
                        <th>Клиентов</th>
                        <th>Средний баланс</th>
                        <th>Средний доход</th>
                    </tr>
                </thead>
                <tbody>
                    {regional_stats_rows}
                </tbody>
            </table>
        </div>
        
        <div class="footer">
            <p>Отчет сформирован автоматически системой аналитики ВТБ</p>
            <p>Дата: {date}</p>
            <p>Конфиденциально. Только для внутреннего использования.</p>
        </div>
    </body>
    </html>
    """
    
    # Формируем строки таблиц
    top_clients_rows = ''
    for idx, client in enumerate(top_clients, 1):
        top_clients_rows += f"""
                    <tr>
                        <td>{idx}</td>
                        <td>{client['Client_ID']}</td>
                        <td>{client['Balance']:,.0f} ₽</td>
                        <td>{client['Transactions']}</td>
                    </tr>
        """
    
    age_distribution_rows = ''
    for group in age_distribution:
        age_distribution_rows += f"""
                    <tr>
                        <td>{group['name']} лет</td>
                        <td>{group['count']}</td>
                        <td>{group['percentage']}%</td>
                    </tr>
        """
    
    regional_stats_rows = ''
    for stat in regional_stats:
        regional_stats_rows += f"""
                    <tr>
                        <td>{stat['region']}</td>
                        <td>{stat['count']}</td>
                        <td>{stat['avg_balance']:,.0f} ₽</td>
                        <td>{stat['avg_income']:,.0f} ₽</td>
                    </tr>
        """
    
    # Форматируем HTML с подстановкой значений
    html_content = html_template.format(
        date=current_date,
        total_clients=summary['total_clients'],
        avg_income=f"{summary['avg_income']:,.0f}",
        avg_balance=f"{summary['avg_balance']:,.0f}",
        avg_assets=f"{summary['avg_assets']:,.0f}",
        total_transactions=f"{summary['total_transactions']:,}",
        top_clients_rows=top_clients_rows,
        age_distribution_rows=age_distribution_rows,
        min_balance=f"{financial_stats['min_balance']:,.0f}",
        avg_balance_fin=f"{financial_stats['avg_balance']:,.0f}",
        max_balance=f"{financial_stats['max_balance']:,.0f}",
        regional_stats_rows=regional_stats_rows
    )
    
    try:
        html = HTML(string=html_content, base_url=request.build_absolute_uri('/'))
        pdf_file = io.BytesIO()
        html.write_pdf(target=pdf_file)
        pdf_file.seek(0)
        
        response = FileResponse(pdf_file, content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename="vtb_analytics_report.pdf"'
        return response
    except Exception as e:
        import traceback
        print(f"Error generating PDF: {e}")
        print(traceback.format_exc())
        return Response({"error": f"Ошибка генерации PDF: {str(e)}"}, status=500)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_csv_stub(request):
    """Обработка загрузки файлов (CSV, XLSX, JSON)"""

    if 'file' not in request.FILES:
        return Response({
            "success": False,
            "message": "Файл не был загружен"
        }, status=400)
    
    uploaded_file = request.FILES['file']
    report_type = request.data.get('report_type', 'clients')
    
    # Проверка размера файла (макс. 10 МБ)
    if uploaded_file.size > 10 * 1024 * 1024:
        return Response({
            "success": False,
            "message": "Файл слишком большой (максимум 10 МБ)"
        }, status=400)
    
    # Определяем тип файла
    file_name = uploaded_file.name.lower()
    file_extension = os.path.splitext(file_name)[1]
    data_path = REPORT_DATA_PATHS.get(report_type, CLIENTS_DATA_PATH)
    required_columns = REQUIRED_COLUMNS.get(report_type, REQUIRED_COLUMNS['clients'])
    primary_key = PRIMARY_KEYS.get(report_type, PRIMARY_KEYS['clients'])
    
    try:
        # Загружаем существующие данные
        if report_type == 'clients':
            existing_df = load_data()
        else:
            if os.path.exists(data_path):
                existing_df = pd.read_csv(data_path)
            else:
                existing_df = pd.DataFrame()

        # Читаем загруженный файл
        new_df = None
        
        if file_extension == '.csv':
            # Читаем CSV
            new_df = pd.read_csv(uploaded_file)
        elif file_extension in ['.xlsx', '.xls']:
            # Читаем Excel
            new_df = pd.read_excel(uploaded_file)
        elif file_extension == '.json':
            # Читаем JSON
            file_content = uploaded_file.read().decode('utf-8')
            json_data = json.loads(file_content)
            # Если это список словарей, создаем DataFrame
            if isinstance(json_data, list):
                new_df = pd.DataFrame(json_data)
            elif isinstance(json_data, dict) and 'data' in json_data:
                new_df = pd.DataFrame(json_data['data'])
            else:
                return Response({
                    "success": False,
                    "message": "Неверный формат JSON. Ожидается список объектов или объект с ключом 'data'"
                }, status=400)
        else:
            return Response({
                "success": False,
                "message": f"Неподдерживаемый формат файла: {file_extension}. Поддерживаются: CSV, XLSX, JSON"
            }, status=400)
        
        if new_df is None or new_df.empty:
            return Response({
                "success": False,
                "message": "Файл пуст или не содержит данных"
            }, status=400)
        
        # Проверяем наличие обязательных колонок в зависимости от типа отчета
        missing_columns = [col for col in required_columns if col not in new_df.columns]
        
        if missing_columns:
            return Response({
                "success": False,
                "message": f"Отсутствуют обязательные колонки: {', '.join(missing_columns)}"
            }, status=400)

        # Очищаем данные
        new_df = new_df.dropna(subset=required_columns)

        # Преобразуем типы данных только для клиентов
        if report_type == 'clients':
            try:
                new_df['Age'] = new_df['Age'].astype(int)
                new_df['Income'] = new_df['Income'].astype(float)
                new_df['Balance'] = new_df['Balance'].astype(float)
                new_df['Assets'] = new_df['Assets'].astype(float)
                new_df['Transactions'] = new_df['Transactions'].astype(int)
                new_df['Client_ID'] = new_df['Client_ID'].astype(int)
            except (ValueError, TypeError) as e:
                return Response({
                    "success": False,
                    "message": f"Ошибка преобразования типов данных: {str(e)}"
                }, status=400)
        
        # Объединяем с существующими данными (удаляем дубликаты по ключу)
        if not existing_df.empty and primary_key in existing_df.columns and primary_key in new_df.columns:
            existing_ids = set(existing_df[primary_key].astype(str).unique())
            new_df = new_df[~new_df[primary_key].astype(str).isin(existing_ids)]
            combined_df = pd.concat([existing_df, new_df], ignore_index=True)
        else:
            combined_df = new_df if existing_df.empty else pd.concat([existing_df, new_df], ignore_index=True)
        
        # Сохраняем обновленные данные
        os.makedirs(os.path.dirname(data_path), exist_ok=True)
        combined_df.to_csv(data_path, index=False)

        records_added = len(new_df)
        total_records = len(combined_df)
        
        return Response({
            "success": True,
            "message": f"Файл успешно импортирован",
            "records_added": records_added,
            "total_records": total_records,
            "file_name": uploaded_file.name
        })
        
    except pd.errors.EmptyDataError:
        return Response({
            "success": False,
            "message": "Файл пуст или поврежден"
        }, status=400)
    except pd.errors.ParserError as e:
        return Response({
            "success": False,
            "message": f"Ошибка парсинга файла: {str(e)}"
        }, status=400)
    except json.JSONDecodeError as e:
        return Response({
            "success": False,
            "message": f"Ошибка парсинга JSON: {str(e)}"
        }, status=400)
    except Exception as e:
        import traceback
        print(f"Ошибка при загрузке файла: {e}")
        print(traceback.format_exc())
        return Response({
            "success": False,
            "message": f"Ошибка обработки файла: {str(e)}"
        }, status=500)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_template(request):
    """Скачивание шаблона файла для импорта"""
    template_type = request.GET.get('type', 'clients')
    file_format = request.GET.get('format', 'csv')
    
    # Создаем шаблон с заголовками колонок
    import csv
    import json
    from openpyxl import Workbook
    
    # Определяем структуру данных в зависимости от типа отчета
    templates = {
        'clients': {
            'headers': ['Client_ID', 'Age', 'Income', 'Balance', 'Assets', 'Transactions', 'Region'],
            'example': [1, 30, 50000.0, 10000.0, 100000.0, 50, 'Moscow'],
            'json_example': {
                "Client_ID": 1,
                "Age": 30,
                "Income": 50000.0,
                "Balance": 10000.0,
                "Assets": 100000.0,
                "Transactions": 50,
                "Region": "Moscow"
            }
        },
        'transactions': {
            'headers': ['Transaction_ID', 'Client_ID', 'Date', 'Amount', 'Type', 'Category', 'Description'],
            'example': [1, 1, '2024-01-15', 5000.0, 'Income', 'Salary', 'Monthly salary'],
            'json_example': {
                "Transaction_ID": 1,
                "Client_ID": 1,
                "Date": "2024-01-15",
                "Amount": 5000.0,
                "Type": "Income",
                "Category": "Salary",
                "Description": "Monthly salary"
            }
        },
        'balances': {
            'headers': ['Account_ID', 'Client_ID', 'Account_Type', 'Balance', 'Currency', 'Open_Date', 'Status'],
            'example': [1, 1, 'Checking', 25000.0, 'RUB', '2023-01-01', 'Active'],
            'json_example': {
                "Account_ID": 1,
                "Client_ID": 1,
                "Account_Type": "Checking",
                "Balance": 25000.0,
                "Currency": "RUB",
                "Open_Date": "2023-01-01",
                "Status": "Active"
            }
        },
        'analytics': {
            'headers': ['Analytics_ID', 'Client_ID', 'Metric_Name', 'Metric_Value', 'Date', 'Category'],
            'example': [1, 1, 'Credit_Score', 750, '2024-01-15', 'Financial'],
            'json_example': {
                "Analytics_ID": 1,
                "Client_ID": 1,
                "Metric_Name": "Credit_Score",
                "Metric_Value": 750,
                "Date": "2024-01-15",
                "Category": "Financial"
            }
        }
    }
    
    template_config = templates.get(template_type, templates['clients'])
    headers = template_config['headers']
    example = template_config['example']
    json_example = template_config['json_example']
    
    if file_format == 'csv':
        # Создаем CSV шаблон
        csv_file = io.StringIO()
        writer = csv.writer(csv_file)
        # Заголовки
        writer.writerow(headers)
        # Пример строки
        writer.writerow(example)
        
        csv_bytes = csv_file.getvalue().encode('utf-8-sig')  # UTF-8 с BOM для Excel
        
        response = FileResponse(
            io.BytesIO(csv_bytes),
            content_type='text/csv; charset=utf-8',
            headers={'Content-Disposition': f'attachment; filename="template_{template_type}.csv"'}
        )
        return response
    
    elif file_format in ['xlsx', 'xls']:
        # Создаем Excel шаблон
        wb = Workbook()
        ws = wb.active
        ws.title = "Template"
        
        # Заголовки
        ws.append(headers)
        # Пример строки
        ws.append(example)
        
        # Сохраняем в BytesIO
        excel_file = io.BytesIO()
        wb.save(excel_file)
        excel_file.seek(0)
        
        response = FileResponse(
            excel_file,
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            headers={'Content-Disposition': f'attachment; filename="template_{template_type}.xlsx"'}
        )
        return response
    
    elif file_format == 'json':
        # Создаем JSON шаблон
        template_data = {
            "data": [json_example]
        }
        
        json_content = json.dumps(template_data, indent=2, ensure_ascii=False)
        json_bytes = json_content.encode('utf-8')
        
        response = FileResponse(
            io.BytesIO(json_bytes),
            content_type='application/json',
            headers={'Content-Disposition': f'attachment; filename="template_{template_type}.json"'}
        )
        return response
    
    else:
        return Response({
            "success": False,
            "message": f"Неподдерживаемый формат: {file_format}"
        }, status=400)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def search_clients_api(request):
    """API для поиска клиентов с фильтрацией и сортировкой."""
    df = load_data()
    
    if df.empty:
        return Response({
            "clients": [],
            "total": 0,
            "regions": []
        })
    
    # Получаем параметры поиска
    search_query = request.GET.get('q', '').strip()
    age_filter = request.GET.get('age', 'all')
    region_filter = request.GET.get('region', 'all')
    sort_by = request.GET.get('sort_by', 'Client_ID')
    sort_order = request.GET.get('sort_order', 'asc')
    
    # Применяем фильтры
    filtered_df = df.copy()
    
    # Поиск по ID
    if search_query:
        try:
            # Пробуем найти точное совпадение по ID
            client_id = int(search_query)
            filtered_df = filtered_df[filtered_df['Client_ID'] == client_id]
        except ValueError:
            # Если не число, ищем частичное совпадение по ID (как строке)
            filtered_df = filtered_df[filtered_df['Client_ID'].astype(str).str.contains(search_query, case=False, na=False)]
    
    # Фильтр по возрасту
    if age_filter != 'all':
        if '-' in age_filter:
            min_age, max_age = age_filter.split('-')
            filtered_df = filtered_df[
                (filtered_df['Age'] >= int(min_age)) & 
                (filtered_df['Age'] <= int(max_age))
            ]
        elif age_filter.startswith('51'):
            # Для 51+ лет
            filtered_df = filtered_df[filtered_df['Age'] >= 51]
    
    # Фильтр по региону
    if region_filter != 'all':
        filtered_df = filtered_df[filtered_df['Region'].astype(str).str.strip() == region_filter]
    
    # Сортировка
    if sort_by in filtered_df.columns:
        ascending = sort_order == 'asc'
        filtered_df = filtered_df.sort_values(by=sort_by, ascending=ascending)
    
    # Получаем список регионов
    regions = sorted(df['Region'].unique().tolist())
    
    # Преобразуем в список словарей
    clients = filtered_df.to_dict('records')
    
    return Response({
        "clients": clients,
        "total": len(clients),
        "regions": regions
    })