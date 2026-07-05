from django.urls import path
from . import views

urlpatterns = [
    path('login/', views.login_api),
    path('register/', views.register_api),
    path('logout_api/', views.logout_api),
    path('check/', views.auth_check),
    path('csrf/', views.get_csrf_token, name='csrf'),

    path('dashboard/', views.dashboard_api),
    path('export/pdf/', views.export_pdf_api),
    path('export/report/pdf/', views.export_report_pdf_api),
    path('search/clients/', views.search_clients_api),
    path('report/', views.report_api),

    path('upload/csv/', views.upload_csv_stub),
    path('download/template/', views.download_template),

    path('status/', views.status),
]