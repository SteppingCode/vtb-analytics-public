import axios from "axios";
import { API_URL } from "../config";
import { showToast } from "./toasts";

axios.defaults.withCredentials = true;
axios.defaults.xsrfCookieName = "csrftoken";
axios.defaults.xsrfHeaderName = "X-CSRFToken";

export const handleLogout = async () => {
    try {
        const res = await axios.get(`${API_URL}/logout_api/`, { withCredentials: true });

        if (res.data.success) {
            showToast("success", "До свидания!");
        }
    } catch (err: any) {
        console.error(err);
        showToast("error", "Ошибка выхода");
    } finally {
        window.location.reload();
    }
};