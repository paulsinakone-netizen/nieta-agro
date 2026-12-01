import { toast } from "sonner";
import { haptic } from "./haptics";

/** Feedback de succès : pop-in animé + vibration tactile légère. */
export function successToast(message: string, description?: string) {
  haptic(14);
  toast.success(message, {
    description,
    duration: 2600,
    className: "agro-toast",
  });
}

/** Feedback d'erreur : vibration double courte. */
export function errorToast(message: string, description?: string) {
  haptic([10, 40, 10]);
  toast.error(message, { description, duration: 3200, className: "agro-toast" });
}
