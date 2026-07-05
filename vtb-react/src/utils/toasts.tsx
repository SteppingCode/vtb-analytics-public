import React from 'react';
import { toast } from "sonner";
import { CheckCircle2, XCircle, Info, Bell } from 'lucide-react';

const buildToastId = (type: string, title: string, description: string) =>
    `${type}-${title}-${description}`.trim();

export const showToast = (type="info", title="", description="") => {
    const toastId = buildToastId(type, title, description);

    switch (type) {
        case 'info':
            toast.info(title, {
                id: toastId,
                description: description,
                icon: <Info className="w-5 h-5"/>,
                action: {
                    label: "Закрыть",
                    onClick: () => {
                        toast.dismiss();
                    }
                }
            });
            break;
        case 'success':
            toast.success(title, {
                id: toastId,
                description: description,
                icon: <CheckCircle2 className="w-5 h-5"/>,
            });
            break;
        case 'error':
            toast.error(title, {
                id: toastId,
                description: description,
                icon: <XCircle className="w-5 h-5"/>,
            });
            break;
        case 'warning':
            toast.warning(title, {
                id: toastId,
                description: description,
            });
            break;
        case 'custom':
            toast(title, {
                id: toastId,
                description: description,
                icon: <Bell className="w-5 h-5"/>,
                action: {
                    label: "Закрыть",
                    onClick: () => { toast.dismiss(); }
                }
            });
            break;
    }
}