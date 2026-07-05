// src/components/ThemeToggle.tsx
import { Sun, Moon, Monitor } from "lucide-react";
import { Button } from "./ui/button";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

interface ThemeToggleProps {
    collapsed?: boolean;
}

export function ThemeToggle({ collapsed = false }: ThemeToggleProps) {
    const { theme, setTheme, resolvedTheme } = useTheme();

    // Синхронизация cookie
    useEffect(() => {
        if (theme) {
            document.cookie = `effectiveTheme=${theme};path=/;max-age=31536000;samesite=lax`;
        }
    }, [theme]);

    // Определяем, какая кнопка активна:
    const isLightActive = resolvedTheme === "light" && theme !== "system";
    const isDarkActive = resolvedTheme === "dark" && theme !== "system";
    const isSystemActive = theme === "system";

    if (collapsed) {
        // В свернутом состоянии показываем только иконку текущей темы
        const Icon = resolvedTheme === "light" ? Sun : resolvedTheme === "dark" ? Moon : Monitor;
        return (
            <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                    if (theme === "light") setTheme("dark");
                    else if (theme === "dark") setTheme("light");
                    else setTheme("light");
                }}
                className="w-full p-6 justify-center text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors transition-all"
                title={`Тема: ${theme === "light" ? "Светлая" : theme === "dark" ? "Тёмная" : "Системная"}`}
            >
                <Icon className="h-4 w-4" />
            </Button>
        );
    }

    // В раскрытом состоянии показываем Popover с кнопкой-триггером
    const Icon = resolvedTheme === "light" ? Sun : resolvedTheme === "dark" ? Moon : Monitor;
    const themeLabel = theme === "light" ? "Светлая" : theme === "dark" ? "Тёмная" : "Системная";

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    size="lg"
                    className="flex items-center gap-3 px-4 py-3 transition-colors w-full p-6 rounded-lg justify-start text-white/80 hover:text-white hover:bg-white/10 transition-all"
                >
                    <Icon className="h-5 w-5" />
                    {themeLabel}
                </Button>
            </PopoverTrigger>
            <PopoverContent 
                side="right" 
                align="start"
                className="w-56 p-2 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700"
            >
                <div className="flex flex-col gap-1">
                    {/* Светлая */}
                    <Button
                        variant={isLightActive ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setTheme("light")}
                        className={`
                            w-full justify-start transition-all
                            ${isLightActive
                                ? "bg-[#002882] text-white hover:bg-[#003399] dark:bg-blue-600 dark:hover:bg-blue-700"
                                : "hover:bg-gray-100 dark:hover:bg-gray-700"
                            }
                        `}
                    >
                        <Sun className="h-4 w-4 mr-3" />
                        Светлая
                    </Button>

                    {/* Тёмная */}
                    <Button
                        variant={isDarkActive ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setTheme("dark")}
                        className={`
                            w-full justify-start transition-all
                            ${isDarkActive
                                ? "bg-[#002882] text-white hover:bg-[#003399] dark:bg-blue-600 dark:hover:bg-blue-700"
                                : "hover:bg-gray-100 dark:hover:bg-gray-700"
                            }
                        `}
                    >
                        <Moon className="h-4 w-4 mr-3" />
                        Тёмная
                    </Button>

                    {/* Как в системе */}
                    <Button
                        variant={isSystemActive ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setTheme("system")}
                        className={`
                            w-full justify-start transition-all
                            ${isSystemActive
                                ? "bg-[#002882] text-white hover:bg-[#003399] dark:bg-blue-600 dark:hover:bg-blue-700"
                                : "hover:bg-gray-100 dark:hover:bg-gray-700"
                            }
                        `}
                    >
                        <Monitor className="h-4 w-4 mr-3" />
                        Как в системе
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}