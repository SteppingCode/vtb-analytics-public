import os
from datetime import datetime
from typing import Any, Dict, List

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
import user_agents

DATA_PATH: str = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data', 'clients_data.csv')

def get_effective_theme(request):
    """Return the theme the user actually sees (cookie → UA hints → time-of-day)."""
    cookie_theme = request.COOKIES.get('effectiveTheme', 'system').lower()
    if cookie_theme in ('light', 'dark'):
        return cookie_theme

    ua_string = request.META.get('HTTP_USER_AGENT', '')
    user_agent = user_agents.parse(ua_string)
    if hasattr(user_agent.os, 'family'):
        sec_ch_ua = request.META.get('HTTP_SEC_CH_UA', '')
        sec_ch_prefers = request.META.get('HTTP_SEC_CH_PREFERS_COLOR_SCHEME', '')

        if 'dark' in sec_ch_prefers.lower() or 'dark' in sec_ch_ua.lower():
            return 'dark'

        hour = datetime.now().hour
        return 'dark' if 19 <= hour or hour <= 7 else 'light'

    return 'light'


def load_data() -> pd.DataFrame:
    """Load and clean data from CSV."""
    try:
        df = pd.read_csv(DATA_PATH)
        df = df.dropna()
        df['Age'] = df['Age'].astype(int)
        df['Income'] = df['Income'].astype(float)
        df['Balance'] = df['Balance'].astype(float)
        df['Assets'] = df['Assets'].astype(float)
        df['Transactions'] = df['Transactions'].astype(int)
        return df
    except FileNotFoundError:
        return pd.DataFrame()


def apply_filters(df: pd.DataFrame, filters: Dict[str, Any]) -> pd.DataFrame:
    if filters.get('min_age'):
        df = df[df['Age'] >= int(filters['min_age'])]
    if filters.get('max_age'):
        df = df[df['Age'] <= int(filters['max_age'])]
    if filters.get('min_income'):
        df = df[df['Income'] >= float(filters['min_income'])]
    if filters.get('max_income'):
        df = df[df['Income'] <= float(filters['max_income'])]

    if 'region' in filters and filters['region']:
        region = str(filters['region']).strip()
        df = df[df['Region'].astype(str).str.strip() == region]

    return df


def generate_graphs(df: pd.DataFrame, theme: str = 'dark') -> Dict[str, go.Figure]:
    """Generate Plotly graphs with theme and user-friendly display."""
    plotly_template = 'plotly_dark' if theme == 'dark' else 'plotly_white'

    # Age distribution histogram - улучшенная версия со статистикой
    age_stats = df['Age'].describe()
    mean_age = age_stats['mean']
    median_age = age_stats['50%']
    min_age = age_stats['min']
    max_age = age_stats['max']
    
    fig_age = px.histogram(
        df, x='Age',
        title='Распределение клиентов по возрасту',
        template=plotly_template,
        labels={'Age': 'Возраст (лет)', 'count': 'Количество клиентов'},
        nbins=20,
        color_discrete_sequence=['#002882'] if theme == 'light' else ['#4A90E2']
    )
    
    # Добавляем вертикальные линии для статистики
    max_count = df['Age'].value_counts().max() if not df.empty else 0
    
    fig_age.add_vline(
        x=mean_age,
        line_dash="dash",
        line_color="red" if theme == 'light' else "#ff6b6b",
        annotation_text=f"Средний: {mean_age:.0f} лет",
        annotation_position="top",
        annotation_y=max_count * 0.9,
        annotation_xshift=10
    )
    fig_age.add_vline(
        x=median_age,
        line_dash="dot",
        line_color="green" if theme == 'light' else "#51cf66",
        annotation_text=f"Медиана: {median_age:.0f} лет",
        annotation_position="top",
        annotation_y=max_count * 0.8,
        annotation_xshift=-10
    )
    
    fig_age.update_traces(
        hovertemplate='<b>Возраст:</b> %{x} лет<br><b>Клиентов:</b> %{y}<extra></extra>',
        marker_line_width=1,
        marker_line_color='white' if theme == 'light' else '#333'
    )
    
    fig_age.update_layout(
        xaxis_title='Возраст (лет)',
        yaxis_title='Количество клиентов',
        showlegend=False
    )

    # Income vs Balance scatter - улучшенная версия
    income_stats = df['Income'].describe()
    balance_stats = df['Balance'].describe()
    mean_income = income_stats['mean']
    mean_balance = balance_stats['mean']
    
    fig_scatter = px.scatter(
        df, x='Income', y='Balance', color='Region',
        title='Соотношение дохода и баланса по регионам',
        template=plotly_template,
        labels={'Income': 'Доход (руб.)', 'Balance': 'Баланс (руб.)', 'Region': 'Регион'},
        hover_data=['Age', 'Transactions', 'Assets'],
        size_max=10
    )
    
    # Добавляем линии средних значений
    fig_scatter.add_hline(
        y=mean_balance,
        line_dash="dash",
        line_color="gray",
        opacity=0.5,
        annotation_text=f"Средний баланс: {mean_balance:,.0f} руб."
    )
    fig_scatter.add_vline(
        x=mean_income,
        line_dash="dash",
        line_color="gray",
        opacity=0.5,
        annotation_text=f"Средний доход: {mean_income:,.0f} руб."
    )
    
    fig_scatter.update_traces(
        hovertemplate='<b>Регион:</b> %{marker.color}<br><b>Доход:</b> %{x:,.0f} руб.<br><b>Баланс:</b> %{y:,.0f} руб.<br><b>Возраст:</b> %{customdata[0]} лет<br><b>Транзакции:</b> %{customdata[1]}<br><b>Активы:</b> %{customdata[2]:,.0f} руб.<extra></extra>',
        marker=dict(size=8, opacity=0.7, line=dict(width=1, color='white' if theme == 'light' else '#333'))
    )
    
    fig_scatter.update_layout(
        xaxis_title='Доход (руб.)',
        yaxis_title='Баланс (руб.)',
        legend_title='Регион'
    )

    # Transactions - более понятная визуализация: гистограмма + статистика
    # Вычисляем статистику
    transactions_stats = df['Transactions'].describe()
    mean_trans = transactions_stats['mean']
    median_trans = transactions_stats['50%']
    min_trans = transactions_stats['min']
    max_trans = transactions_stats['max']
    
    # Создаем гистограмму с более понятными интервалами
    fig_trans = px.histogram(
        df, x='Transactions',
        title='Распределение количества транзакций по клиентам',
        template=plotly_template,
        labels={'Transactions': 'Количество транзакций', 'count': 'Количество клиентов'},
        nbins=30,
        color_discrete_sequence=['#002882'] if theme == 'light' else ['#4A90E2']
    )
    
    # Добавляем вертикальные линии для статистики
    max_trans_count = df['Transactions'].value_counts().max() if not df.empty else 0
    
    fig_trans.add_vline(
        x=mean_trans, 
        line_dash="dash", 
        line_color="red" if theme == 'light' else "#ff6b6b",
        annotation_text=f"Среднее: {mean_trans:.0f}",
        annotation_position="top",
        annotation_y=max_trans_count * 0.9,
        annotation_xshift=10
    )
    fig_trans.add_vline(
        x=median_trans, 
        line_dash="dot", 
        line_color="green" if theme == 'light' else "#51cf66",
        annotation_text=f"Медиана: {median_trans:.0f}",
        annotation_position="top",
        annotation_y=max_trans_count * 0.8,
        annotation_xshift=-10
    )
    
    # Улучшаем hover template
    fig_trans.update_traces(
        hovertemplate='<b>Диапазон:</b> %{x} транзакций<br><b>Клиентов:</b> %{y}<extra></extra>',
        marker_line_width=1,
        marker_line_color='white' if theme == 'light' else '#333'
    )
    
    # Улучшаем layout
    fig_trans.update_layout(
        xaxis_title='Количество транзакций',
        yaxis_title='Количество клиентов',
        showlegend=False
    )

    return {
        'age_dist': fig_age,
        'income_balance': fig_scatter,
        'transactions': fig_trans
    }


def get_insights(df: pd.DataFrame) -> Dict[str, Any]:
    """Calculate insights with user-friendly keys."""
    avg_balance = df['Balance'].mean()
    top_5_clients = df.nlargest(5, 'Balance')[['Client_ID', 'Balance']].to_dict('records')
    income_stats = df['Income'].describe()
    income_dist = {
        'Количество записей': income_stats['count'],
        'Средний доход': round(income_stats['mean'], 2),
        'Стандартное отклонение (разброс)': round(income_stats['std'], 2),
        'Минимальный доход': round(income_stats['min'], 2),
        '25% перцентиль (нижний квартиль)': round(income_stats['25%'], 2),
        '50% перцентиль (медиана)': round(income_stats['50%'], 2),
        '75% перцентиль (верхний квартиль)': round(income_stats['75%'], 2),
        'Максимальный доход': round(income_stats['max'], 2)
    }
    return {
        'avg_balance': round(avg_balance, 2),
        'top_5_clients': top_5_clients,
        'income_dist': income_dist
    }


def get_regions(df: pd.DataFrame) -> List[str]:
    """Get unique regions."""
    return sorted(df['Region'].unique().tolist())


def get_customer_segments(df: pd.DataFrame, n_clusters: int = 4, theme: str = "dark") -> Dict[str, Any]:
    """Perform K-means clustering on customer data."""
    plotly_template = 'plotly_dark' if theme == 'dark' else 'plotly_white'

    if len(df) == 0:
        return {'df': df, 'insights': {}, 'graph': go.Figure()}

    actual_clusters = max(1, min(n_clusters, len(df)))

    features = ['Age', 'Income', 'Balance', 'Assets', 'Transactions']
    X = df[features].values
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    kmeans = KMeans(n_clusters=actual_clusters, random_state=42, n_init=10)
    df['Cluster'] = kmeans.fit_predict(X_scaled)

    # Shift labels to one-based numbering for user-facing output.
    df['Cluster'] = df['Cluster'] + 1

    cluster_insights = df.groupby('Cluster')[features].mean().round(2).to_dict('index')
    cluster_counts = df.groupby('Cluster').size().to_dict()
    for cluster_num, vals in cluster_insights.items():
        total_mean_income = df['Income'].mean()
        total_mean_balance = df['Balance'].mean()
        vals['count'] = cluster_counts.get(cluster_num, 0)
        vals['recommendation'] = (
            f"Кластер {cluster_num}: "
            f"{'Высокодоходный' if vals['Income'] > total_mean_income else 'Стандартный'} — "
            f"фокус на {'upsell' if vals['Balance'] > total_mean_balance else 'ретеншн'}."
        )

    mean_income_cluster = df['Income'].mean()
    mean_balance_cluster = df['Balance'].mean()
    
    fig_cluster = px.scatter(
        df,
        x='Income',
        y='Balance',
        color='Cluster',
        template=plotly_template,
        hover_data=['Age', 'Transactions', 'Region', 'Client_ID'],
        title=f'Сегментация клиентов ({actual_clusters} кластер'
              + ('а' if actual_clusters == 1 else 'ов' if actual_clusters < 5 else 'ов') + ')',
        labels={'Income': 'Доход (руб.)', 'Balance': 'Баланс (руб.)', 'Cluster': 'Кластер'}
    )
    
    # Добавляем линии средних значений
    fig_cluster.add_hline(
        y=mean_balance_cluster,
        line_dash="dash",
        line_color="gray",
        opacity=0.5,
        annotation_text=f"Средний баланс: {mean_balance_cluster:,.0f} руб."
    )
    fig_cluster.add_vline(
        x=mean_income_cluster,
        line_dash="dash",
        line_color="gray",
        opacity=0.5,
        annotation_text=f"Средний доход: {mean_income_cluster:,.0f} руб."
    )
    
    fig_cluster.update_traces(
        hovertemplate='<b>Кластер:</b> %{marker.color}<br><b>Доход:</b> %{x:,.0f} руб.<br><b>Баланс:</b> %{y:,.0f} руб.<br><b>Возраст:</b> %{customdata[0]} лет<br><b>Транзакции:</b> %{customdata[1]}<br><b>Регион:</b> %{customdata[2]}<br><b>ID:</b> %{customdata[3]}<extra></extra>',
        marker=dict(size=10, opacity=0.7, line=dict(width=1.5, color='white' if theme == 'light' else '#333'))
    )
    
    fig_cluster.update_layout(
        xaxis_title='Доход (руб.)',
        yaxis_title='Баланс (руб.)',
        legend_title='Кластер',
        showlegend=True
    )

    return {
        'df': df,
        'insights': cluster_insights,
        'graph': fig_cluster
    }


def create_cluster_graph_from_existing_clusters(df: pd.DataFrame, theme: str = "dark") -> go.Figure:
    """Create cluster visualization graph from dataframe that already has Cluster column assigned."""
    plotly_template = 'plotly_dark' if theme == 'dark' else 'plotly_white'
    
    if len(df) == 0 or 'Cluster' not in df.columns:
        empty_fig = go.Figure()
        empty_fig.update_layout(
            template=plotly_template,
            height=400
        )
        return empty_fig
    
    # Подсчитываем количество уникальных кластеров
    unique_clusters = df['Cluster'].nunique()
    
    mean_income_cluster = df['Income'].mean()
    mean_balance_cluster = df['Balance'].mean()
    
    fig_cluster = px.scatter(
        df,
        x='Income',
        y='Balance',
        color='Cluster',
        template=plotly_template,
        hover_data=['Age', 'Transactions', 'Region', 'Client_ID'],
        title=f'Сегментация клиентов ({unique_clusters} кластер'
              + ('а' if unique_clusters == 1 else 'ов' if unique_clusters < 5 else 'ов') + ')',
        labels={'Income': 'Доход (руб.)', 'Balance': 'Баланс (руб.)', 'Cluster': 'Кластер'}
    )
    
    # Добавляем линии средних значений
    fig_cluster.add_hline(
        y=mean_balance_cluster,
        line_dash="dash",
        line_color="gray",
        opacity=0.5,
        annotation_text=f"Средний баланс: {mean_balance_cluster:,.0f} руб."
    )
    fig_cluster.add_vline(
        x=mean_income_cluster,
        line_dash="dash",
        line_color="gray",
        opacity=0.5,
        annotation_text=f"Средний доход: {mean_income_cluster:,.0f} руб."
    )
    
    fig_cluster.update_traces(
        hovertemplate='<b>Кластер:</b> %{marker.color}<br><b>Доход:</b> %{x:,.0f} руб.<br><b>Баланс:</b> %{y:,.0f} руб.<br><b>Возраст:</b> %{customdata[0]} лет<br><b>Транзакции:</b> %{customdata[1]}<br><b>Регион:</b> %{customdata[2]}<br><b>ID:</b> %{customdata[3]}<extra></extra>',
        marker=dict(size=10, opacity=0.7, line=dict(width=1.5, color='white' if theme == 'light' else '#333'))
    )
    
    fig_cluster.update_layout(
        xaxis_title='Доход (руб.)',
        yaxis_title='Баланс (руб.)',
        legend_title='Кластер',
        showlegend=True
    )
    
    return fig_cluster

