import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';
import { toast } from "sonner";
import { Upload, FileText, CheckCircle2, XCircle, Download, Trash2, FileSpreadsheet } from 'lucide-react';
import { API_URL } from '../config';
import axios from 'axios';

interface ImportedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  reportType: string;
  uploadedAt: string;
  status: 'pending' | 'processing' | 'success' | 'error';
  progress: number;
  recordsCount?: number;
  errorMessage?: string;
}

const STORAGE_KEY = 'vtb_imported_files';

const loadStoredFiles = (): ImportedFile[] => {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error('Ошибка чтения истории файлов:', error);
    return [];
  }
};

export function Import() {
  const [files, setFiles] = useState<ImportedFile[]>(() => loadStoredFiles());
  const [reportType, setReportType] = useState<string>('clients');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
    } catch (error) {
      console.error('Ошибка сохранения истории файлов:', error);
    }
  }, [files]);

  const getCsrfToken = (): string | null => {
    const name = 'csrftoken';
    const cookies = document.cookie.split(';');
    for (let cookie of cookies) {
      const [key, value] = cookie.trim().split('=');
      if (key === name) {
        return decodeURIComponent(value);
      }
    }
    return null;
  };

  const handleFileSelect = (selectedFiles: FileList | null) => {
    if (!selectedFiles) return;

    const fileArray = Array.from(selectedFiles);
    const newFiles: ImportedFile[] = fileArray.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: file.size,
      type: file.type,
      status: 'pending',
      progress: 0,
      reportType,
      uploadedAt: new Date().toISOString()
    }));

    setFiles(prev => [...prev, ...newFiles]);

    // Загружаем файлы на сервер
    newFiles.forEach((newFile, index) => {
      processFile(newFile.id, fileArray[index]);
    });
  };

  const processFile = async (fileId: string, file: File) => {
    // Обновляем статус на "processing"
    setFiles(prev => prev.map(f => 
      f.id === fileId ? { ...f, status: 'processing' as const, progress: 10 } : f
    ));

    try {
      // Получаем CSRF токен перед запросом
      await axios.get(`${API_URL}/csrf/`, { withCredentials: true });
      
      const csrfToken = getCsrfToken();

      // Создаем FormData для загрузки файла
      const formData = new FormData();
      formData.append('file', file);
      formData.append('report_type', reportType);

      // Симулируем прогресс загрузки
      setFiles(prev => prev.map(f => 
        f.id === fileId ? { ...f, progress: 30 } : f
      ));

      // Отправляем файл на сервер
      const response = await axios.post(
        `${API_URL}/upload/csv/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {})
          },
          withCredentials: true,
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percentCompleted = Math.round(
                (progressEvent.loaded * 90) / progressEvent.total
              ) + 10; // 10-100%
              setFiles(prev => prev.map(f => 
                f.id === fileId ? { ...f, progress: percentCompleted } : f
              ));
            }
          },
        }
      );

      // Успешная загрузка
      setFiles(prev => prev.map(f => 
        f.id === fileId ? {
          ...f,
          status: 'success' as const,
          progress: 100,
          recordsCount: response.data.records_added || 0
        } : f
      ));

      toast.success('Файл успешно импортирован', {
        description: `Добавлено записей: ${response.data.records_added || 0}. Всего записей: ${response.data.total_records || 0}`
      });

    } catch (error: any) {
      // Ошибка загрузки
      const errorMessage = error.response?.data?.message || error.message || 'Ошибка при загрузке файла';
      
      setFiles(prev => prev.map(f => 
        f.id === fileId ? {
          ...f,
          status: 'error' as const,
          progress: 0,
          errorMessage: errorMessage
        } : f
      ));

      toast.error('Ошибка импорта файла', {
        description: errorMessage
      });
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const handleRemoveFile = (fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
    toast.info('Файл удален', { description: 'Файл был удален из списка' });
  };

  const handleDownloadTemplate = async (type: string, format: string) => {
    try {
      // Получаем CSRF токен перед запросом
      await axios.get(`${API_URL}/csrf/`, { withCredentials: true });
      
      const csrfToken = getCsrfToken();

      const response = await axios.get(
        `${API_URL}/download/template/`,
        {
          params: {
            type: type,
            format: format
          },
          responseType: 'blob',
          withCredentials: true,
          headers: csrfToken ? {
            'X-CSRFToken': csrfToken
          } : {}
        }
      );

      // Проверяем, не является ли ответ ошибкой (JSON в blob)
      // Если размер ответа маленький, возможно это JSON ошибка
      if (response.data.size < 1000) {
        try {
          const text = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsText(response.data);
          });
          const errorData = JSON.parse(text);
          if (errorData.message || errorData.detail) {
            throw new Error(errorData.message || errorData.detail || 'Ошибка при скачивании шаблона');
          }
        } catch (e) {
          // Если не JSON, продолжаем как обычно
          if (e instanceof Error && e.message.includes('Ошибка при скачивании')) {
            throw e;
          }
        }
      }

      // Создаем ссылку для скачивания
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `template_${type}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success('Шаблон скачан', {
        description: `Файл template_${type}.${format} успешно скачан`
      });
    } catch (error: any) {
      console.error('Ошибка скачивания шаблона:', error);
      
      // Если ошибка в blob формате, пытаемся прочитать JSON
      let errorMessage = 'Не удалось скачать шаблон';
      if (error.response?.data) {
        try {
          const text = await error.response.data.text();
          const errorData = JSON.parse(text);
          errorMessage = errorData.message || errorData.detail || errorMessage;
        } catch (e) {
          // Если не JSON, используем стандартное сообщение
          if (error.response?.status === 403) {
            errorMessage = 'Доступ запрещен. Проверьте авторизацию.';
          } else if (error.response?.status === 401) {
            errorMessage = 'Требуется авторизация.';
          } else if (error.response?.status) {
            errorMessage = `Ошибка ${error.response.status}: ${errorMessage}`;
          }
        }
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error('Ошибка скачивания шаблона', {
        description: errorMessage
      });
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getStatusIcon = (status: ImportedFile['status']) => {
    switch (status) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-green-600" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'processing':
        return <FileText className="w-5 h-5 text-blue-600 animate-pulse" />;
      default:
        return <FileText className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: ImportedFile['status']) => {
    const variants = {
      pending: { text: 'Ожидание', className: 'bg-gray-100 text-gray-800' },
      processing: { text: 'Обработка', className: 'bg-blue-100 text-blue-800' },
      success: { text: 'Успешно', className: 'bg-green-100 text-green-800' },
      error: { text: 'Ошибка', className: 'bg-red-100 text-red-800' }
    };
    
    const variant = variants[status];
    return <Badge className={variant.className}>{variant.text}</Badge>;
  };

  const successCount = files.filter(f => f.status === 'success').length;
  const errorCount = files.filter(f => f.status === 'error').length;
  const processingCount = files.filter(f => f.status === 'processing').length;

  return (
    <div className="p-6 space-y-6">
      {/* Заголовок */}
      <div>
        <h1 className="text-3xl text-[#002882] dark:text-blue-400">Импорт отчетов</h1>
        <p className="text-gray-600 dark:text-gray-400">Загрузка и обработка файлов с данными клиентов</p>
      </div>

      {/* Статистика */}
      {files.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Всего файлов</p>
                  <p className="text-2xl font-semibold text-[#002882] dark:text-blue-400">{files.length}</p>
                </div>
                <FileSpreadsheet className="w-8 h-8 text-gray-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Успешно</p>
                  <p className="text-2xl font-semibold text-green-600">{successCount}</p>
                </div>
                <CheckCircle2 className="w-8 h-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Обработка</p>
                  <p className="text-2xl font-semibold text-blue-600">{processingCount}</p>
                </div>
                <FileText className="w-8 h-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Ошибки</p>
                  <p className="text-2xl font-semibold text-red-600">{errorCount}</p>
                </div>
                <XCircle className="w-8 h-8 text-red-600" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Настройки импорта */}
      <Card>
        <CardHeader>
          <CardTitle>Настройки импорта</CardTitle>
          <CardDescription>Выберите тип отчета и загрузите файлы</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reportType">Тип отчета</Label>
            <Select value={reportType} onValueChange={setReportType}>
              <SelectTrigger id="reportType">
                <SelectValue placeholder="Выберите тип отчета" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="clients">Данные клиентов</SelectItem>
                <SelectItem value="transactions">Транзакции</SelectItem>
                <SelectItem value="balances">Балансы счетов</SelectItem>
                <SelectItem value="analytics">Аналитические данные</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Зона загрузки файлов */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`
              border-2 border-dashed rounded-lg p-8 text-center transition-colors
              ${isDragging 
                ? 'border-[#002882] bg-blue-50 dark:border-blue-400 dark:bg-blue-950' 
                : 'border-gray-300 dark:border-gray-600 hover:border-[#002882] dark:hover:border-blue-400'
              }
            `}
          >
            <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p className="mb-2 text-gray-700 dark:text-gray-300">
              Перетащите файлы сюда или{' '}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-[#002882] dark:text-blue-400 hover:underline"
              >
                выберите файлы
              </button>
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Поддерживаемые форматы: CSV, XLSX, JSON (макс. 10 МБ)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".csv,.xlsx,.json"
              onChange={(e) => handleFileSelect(e.target.files)}
              className="hidden text-transparent"
            />
          </div>
        </CardContent>
      </Card>

      {/* Список загруженных файлов */}
      {files.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Загруженные файлы</CardTitle>
            <CardDescription>Статус обработки загруженных файлов</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {files.map(file => (
                <div key={file.id} className="border dark:border-gray-700 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-start gap-3 flex-1">
                      {getStatusIcon(file.status)}
                      <div className="flex-1 min-w-0">
                        <p className="truncate">{file.name}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(file.status)}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveFile(file.id)}
                        disabled={file.status === 'processing'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {file.status === 'processing' && (
                    <div className="space-y-1">
                      <Progress value={file.progress} className="h-2" />
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {Math.round(file.progress)}% обработано
                      </p>
                    </div>
                  )}

                  {file.status === 'success' && (
                    <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                      <CheckCircle2 className="w-4 h-4" />
                      {file.recordsCount !== undefined 
                        ? `Импортировано записей: ${file.recordsCount}`
                        : 'Файл успешно импортирован'}
                    </div>
                  )}

                  {file.status === 'error' && file.errorMessage && (
                    <div className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400">
                      <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>{file.errorMessage}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Шаблоны */}
      <Card>
        <CardHeader>
          <CardTitle>Шаблоны для импорта</CardTitle>
          <CardDescription>Скачайте шаблоны файлов для импорта данных</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Данные клиентов */}
          <div>
            <h3 className="text-sm font-semibold mb-3 text-[#002882] dark:text-blue-400">Данные клиентов</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('clients', 'csv')}
              >
                <Download className="w-4 h-4" />
                CSV
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('clients', 'xlsx')}
              >
                <Download className="w-4 h-4" />
                XLSX
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('clients', 'json')}
              >
                <Download className="w-4 h-4" />
                JSON
              </Button>
            </div>
          </div>

          {/* Транзакции */}
          <div>
            <h3 className="text-sm font-semibold mb-3 text-[#002882] dark:text-blue-400">Транзакции</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('transactions', 'csv')}
              >
                <Download className="w-4 h-4" />
                CSV
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('transactions', 'xlsx')}
              >
                <Download className="w-4 h-4" />
                XLSX
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('transactions', 'json')}
              >
                <Download className="w-4 h-4" />
                JSON
              </Button>
            </div>
          </div>

          {/* Балансы счетов */}
          <div>
            <h3 className="text-sm font-semibold mb-3 text-[#002882] dark:text-blue-400">Балансы счетов</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('balances', 'csv')}
              >
                <Download className="w-4 h-4" />
                CSV
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('balances', 'xlsx')}
              >
                <Download className="w-4 h-4" />
                XLSX
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('balances', 'json')}
              >
                <Download className="w-4 h-4" />
                JSON
              </Button>
            </div>
          </div>

          {/* Аналитические данные */}
          <div>
            <h3 className="text-sm font-semibold mb-3 text-[#002882] dark:text-blue-400">Аналитические данные</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('analytics', 'csv')}
              >
                <Download className="w-4 h-4" />
                CSV
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('analytics', 'xlsx')}
              >
                <Download className="w-4 h-4" />
                XLSX
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2"
                onClick={() => handleDownloadTemplate('analytics', 'json')}
              >
                <Download className="w-4 h-4" />
                JSON
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
