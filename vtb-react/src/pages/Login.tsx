import { FormEvent, useState } from 'react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Checkbox } from '../components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { showToast } from "../utils/toasts";
import axios from 'axios';
import { API_URL } from '../config';
import logo from "../logo.svg";

export function Login() {
    const [isLoading, setIsLoading] = useState(false);

    // Login
    const [loginUsername, setLoginUsername] = useState('');
    const [loginPassword, setLoginPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(true);

    // Register
    const [regUsername, setRegUsername] = useState('');
    const [regEmail, setRegEmail] = useState('');
    const [regPassword, setRegPassword] = useState('');
    const [regConfirmPassword, setRegConfirmPassword] = useState('');

    const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            await axios.get(`${API_URL}/csrf/`, { withCredentials: true });

            const res = await axios.post(`${API_URL}/login/`, {  // ← axios сам добавит header из куки
                username: loginUsername,
                password: loginPassword,
                remember_me: rememberMe
            }, {
                withCredentials: true
            });
        } catch (err: any) {
            console.log(err);
            showToast("error", "Ошибка входа", err.response?.data?.message || "Проверьте данные");
        } finally {
            setIsLoading(false);
            window.location.reload();
        }
    };

    const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (regPassword !== regConfirmPassword) {
            showToast("error", "Пароли не совпадают");
            return;
        }

        setIsLoading(true);
        try {
            await axios.get(`${API_URL}/csrf/`, { withCredentials: true });

            const res = await axios.post(`${API_URL}/register/`, {
                username: regUsername,
                email: regEmail,
                password: regPassword
            }, { withCredentials: true });

            if (res.data.success) {
                showToast("success", "Регистрация успешна!");
            }
        } catch (err: any) {
            showToast("error", "Ошибка", err.response?.data?.message || "Попробуйте другое имя");
        } finally {
            setIsLoading(false);
            window.location.reload();
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#002882] to-[#0040b0] dark:from-gray-900 dark:to-blue-950 p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="space-y-1">
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 bg-[#002882] dark:bg-blue-600 rounded-lg flex items-center justify-center">
                            <span className="p-1">
                                <img src={logo} alt="logo" width={24} height={24} />
                            </span>
                            ВТБ
                        </div>
                    </div>
                    <CardTitle className="text-2xl text-center">Панель аналитики ВТБ</CardTitle>
                    <CardDescription className="text-center">
                        Войдите в систему для доступа к аналитике данных
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Tabs defaultValue="login" className="w-full">
                        <TabsList className="grid w-full grid-cols-2 mb-4">
                            <TabsTrigger value="login">Вход</TabsTrigger>
                            <TabsTrigger value="register">Регистрация</TabsTrigger>
                        </TabsList>

                        <TabsContent value="login">
                            <form onSubmit={handleLogin} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="login">Имя пользователя</Label>
                                    <Input id="login" placeholder="Введите логин" value={loginUsername} onChange={e => setLoginUsername(e.target.value)} required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="password">Пароль</Label>
                                    <Input id="password" placeholder="Введите пароль" type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required />
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Checkbox id="remember" checked={rememberMe} onCheckedChange={(c) => setRememberMe(!!c)} />
                                    <Label htmlFor="remember" className="text-sm font-normal">Запомнить меня (14 дней)</Label>
                                </div>
                                <Button type="submit" className="w-full" disabled={isLoading}>
                                    {isLoading ? "Вход..." : "Войти"}
                                </Button>
                            </form>
                        </TabsContent>

                        <TabsContent value="register">
                            <form onSubmit={handleRegister} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="register-username">Имя пользователя</Label>
                                    <Input id="register-username" placeholder="Введите логин" value={regUsername} onChange={e => setRegUsername(e.target.value)} required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input id="email" type="email" placeholder="Введите email" value={regEmail} onChange={e => setRegEmail(e.target.value)} required />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="register-password">Пароль</Label>
                                    <Input id="register-password" type="password" placeholder="Введите пароль" value={regPassword} onChange={e => setRegPassword(e.target.value)} required />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="confirm-password">Подтвердите пароль</Label>
                                    <Input id="confirm-password" type="password" placeholder="Повторите пароль" value={regConfirmPassword} onChange={e => setRegConfirmPassword(e.target.value)} required />
                                </div>
                                <Button type="submit" className="w-full" disabled={isLoading}>
                                    Зарегистрироваться
                                </Button>
                            </form>
                        </TabsContent>
                    </Tabs>
                </CardContent>
            </Card>
        </div>
    );
}