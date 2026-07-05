import { NavLink } from 'react-router-dom';
import {Home, BarChart3, Search, FileText, LogOut, Upload, ChevronLeft, ChevronRight} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { Button } from './ui/button';
import logo from '../logo.svg';

import {handleLogout} from "../utils/api";

interface SidebarProps {
    collapsed: boolean;
    onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
    const navItems = [
        { to: '/', icon: Home, label: 'Главная' },
        { to: '/dashboard', icon: BarChart3, label: 'Дашборд' },
        { to: '/search', icon: Search, label: 'Поиск' },
        { to: '/report', icon: FileText, label: 'Отчет' },
        { to: '/import', icon: Upload, label: 'Импорт' },
    ];
    return (
        <aside className={`${collapsed ? 'w-20' : 'w-64'} bg-[#002882] text-white flex flex-col transition-all duration-300 relative`}>
            {/* Кнопка сворачивания */}
            <div className="relative w-full h-16">
                <Button
                    onClick={onToggleCollapse}
                    variant="ghost"
                    className={`w-12 h-12 right-4 bottom-1 absolute flex z-10 bg-white text-[#002882] shadow-md items-center rounded-lg transition-colors`}
                >
                    {collapsed ? (
                        <ChevronRight className="w-6 h-6" />
                    ) : (
                        <ChevronLeft className="w-6 h-6" />
                    )}
                </Button>
            </div>

            <div>
                <NavLink
                    to={'/'}
                    className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-4 py-3 rounded-lg mb-1 transition-colors`}
                >
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center flex-shrink-0">
                            <span>
                                <img src={logo} alt="logo" width={24} height={24} />
                            </span>
                        </div>
                        {collapsed ? (
                            ''
                        ) : (
                            <div>
                                <h1 className="text-xl">ВТБ Аналитика</h1>
                            </div>
                        )}
                    </div>
                </NavLink>
            </div>

            <nav className="flex-1 px-3">
                {navItems.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                            `flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-4 py-3 rounded-lg mb-1 transition-colors ${
                                isActive
                                    ? 'bg-white text-[#002882]'
                                    : 'text-white/80 hover:bg-white/10'
                            }`
                        }
                        title={collapsed ? item.label : undefined}
                    >
                        <item.icon className="w-5 h-5 flex-shrink-0" />
                        {!collapsed && <span>{item.label}</span>}
                    </NavLink>
                ))}
            </nav>

            <div className={`p-4 space-y-2 border-t border-white/10 ${collapsed ? 'px-2' : ''}`}>
                <div className={collapsed ? 'flex justify-center' : ''}>
                    <ThemeToggle collapsed={collapsed} />
                </div>

                <NavLink
                    to={""}
                    onClick={() => handleLogout()}
                    className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-4 py-3 rounded-lg text-white/80 hover:bg-white/10 transition-colors`}
                    title={collapsed ? 'Выход' : undefined}
                >
                    <LogOut className="w-5 h-5 flex-shrink-0" />
                    {!collapsed && <span>Выход</span>}
                </NavLink>
            </div>
        </aside>
    );
}