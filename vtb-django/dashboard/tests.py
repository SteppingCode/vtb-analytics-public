from django.test import TestCase, Client
from django.contrib.auth.models import User
from django.urls import reverse

from .utils import load_data, apply_filters, get_insights, generate_graphs, get_customer_segments, get_regions
from typing import Dict, Any

class DashboardTests(TestCase):
    def setUp(self) -> None:
        self.df = load_data()
        self.client = Client()

    def test_load_data(self) -> None:
        self.assertGreater(len(self.df), 80)
        self.assertIn('Age', self.df.columns)

    def test_apply_filters(self) -> None:
        filters: Dict[str, Any] = {'min_age': 30, 'region': 'Moscow'}
        filtered = apply_filters(self.df, filters)
        self.assertTrue(all(filtered['Age'] >= 30))
        self.assertTrue(all(filtered['Region'] == 'Moscow'))

    def test_get_insights(self) -> None:
        insights = get_insights(self.df)
        self.assertIsInstance(insights['avg_balance'], float)
        self.assertEqual(len(insights['top_5_clients']), 5)
        self.assertIn('mean', insights['income_dist'])

    def test_generate_graphs(self) -> None:
        graphs = generate_graphs(self.df)
        self.assertEqual(len(graphs), 3)

    def test_dashboard_view(self) -> None:
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Панель аналитики')

    def test_export_pdf(self) -> None:
        response = self.client.get('/export_pdf/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/pdf')

    def test_get_regions(self) -> None:
        regions = get_regions(self.df)
        self.assertIsInstance(regions, list)
        self.assertGreater(len(regions), 0)
        self.assertEqual(regions, sorted(self.df['Region'].unique().tolist()))  # Проверка уникальности и сортировки

    def test_get_customer_segments(self) -> None:
        try:
            segments = get_customer_segments(self.df)
            self.assertIn('insights', segments)
            self.assertIn('df', segments)
            self.assertIn('graph', segments)
            self.assertEqual(len(segments['insights']), 4)  # По умолчанию 4 кластера
            self.assertIn('Cluster', segments['df'].columns)  # Проверка добавления колонки
            for cluster_data in segments['insights'].values():
                self.assertIn('recommendation', cluster_data)
        except Exception as e:
            self.fail(f"get_customer_segments raised {e} unexpectedly")

    def test_home_view(self) -> None:
        response = self.client.get(reverse('home'))  # Предполагая url-name 'home'
        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, 'home.html')
        self.assertContains(response, 'Панель аналитики данных ВТБ')

class AccountsTests(TestCase):
    def setUp(self) -> None:
        self.client = Client()
        self.login_url = reverse('login')
        self.dashboard_url = reverse('dashboard')
        self.user = User.objects.create_user(username='testuser', password='testpass')

    def test_accounts_view_get(self) -> None:
        response = self.client.get(self.login_url)
        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, 'login.html')
        self.assertIn('login_form', response.context)
        self.assertIn('register_form', response.context)

    def test_successful_login(self) -> None:
        data = {'username': 'testuser', 'password': 'testpass', 'login_submit': '1'}
        response = self.client.post(self.login_url, data)
        self.assertRedirects(response, self.dashboard_url)
        self.assertTrue(response.wsgi_request.user.is_authenticated)

    def test_failed_login(self) -> None:
        data = {'username': 'wrong', 'password': 'wrong', 'login_submit': '1'}
        response = self.client.post(self.login_url, data)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Ошибка входа')  # Message
        self.assertFalse(response.wsgi_request.user.is_authenticated)

    def test_successful_registration(self) -> None:
        data = {'username': 'newuser', 'password1': 'newpass123', 'password2': 'newpass123', 'register_submit': '1'}
        response = self.client.post(self.login_url, data)
        self.assertRedirects(response, self.dashboard_url)
        self.assertTrue(User.objects.filter(username='newuser').exists())
        self.assertTrue(response.wsgi_request.user.is_authenticated)

    def test_failed_registration(self) -> None:
        data = {'username': 'newuser', 'password1': 'newpass', 'password2': 'wrong', 'register_submit': '1'}
        response = self.client.post(self.login_url, data)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Ошибка регистрации')  # Message
        self.assertTrue(response.context['open_register_tab'])  # Таб регистрации открыт
        self.assertFalse(User.objects.filter(username='newuser').exists())