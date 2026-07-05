import {Loader2} from 'lucide-react';

interface LoadingSpinnerProps {
    message?: string;
    size?: 'sm' | 'md' | 'lg';
    fullScreen?: boolean;
}

export function LoadingSpinner({
                                   message = 'Загрузка...',
                                   size = 'md',
                                   fullScreen = false
                               }: LoadingSpinnerProps) {
    const sizeClasses = {
        sm: 'w-8 h-8',
        md: 'w-16 h-16',
        lg: 'w-16 h-16'
    };

    const content = (
        <div className="flex flex-col items-center justify-center space-y-4">
            <div className="relative">
                <Loader2 className={`${sizeClasses[size]} text-[#002882] dark:text-blue-400 animate-spin`}/>
                <div className="absolute inset-0 flex items-center justify-center">
                    <div
                        className={`${size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-8 h-8' : 'w-12 h-12'} bg-[#002882] dark:bg-blue-400 rounded-full opacity-20 animate-ping`}/>
                </div>
            </div>
            {message && (
                <p className="text-gray-600 dark:text-gray-400 text-center">{message}</p>
            )}
        </div>
    );

    if (fullScreen) {
        return (
            <div className="flex items-center justify-center w-full h-screen">
                {content}
            </div>
        );
    }

    return content;
}

