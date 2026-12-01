import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { modalOverlayMotion, modalPanelMotion } from "@/components/motion";

type AppModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Classes additionnelles sur le panneau */
  panelClassName?: string;
};

/** Modale overlay partagée — Framer Motion + reduced-motion. */
export function AppModal({ open, onClose, title, children, footer, panelClassName = "" }: AppModalProps) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="agro-modal-overlay !animate-none"
          onClick={onClose}
          role="presentation"
          initial={reduce ? false : modalOverlayMotion.initial}
          animate={modalOverlayMotion.animate}
          exit={modalOverlayMotion.exit}
          transition={reduce ? { duration: 0 } : modalOverlayMotion.transition}
        >
          <motion.div
            className={`agro-modal-panel !animate-none ${panelClassName}`}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={reduce ? false : modalPanelMotion.initial}
            animate={modalPanelMotion.animate}
            exit={modalPanelMotion.exit}
            transition={reduce ? { duration: 0 } : modalPanelMotion.transition}
          >
            <div className="flex items-center justify-between mb-4 gap-3">
              <h2 className="text-lg font-extrabold text-foreground leading-tight">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-muted text-muted-foreground shrink-0 hover:bg-muted/80 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>{children}</div>
            {footer ? <div className="mt-4 pt-3 border-t border-border">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

type ConfirmModalProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirmer",
  cancelLabel = "Annuler",
  danger,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <AppModal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-2xl border border-border bg-background text-sm font-bold text-foreground hover:bg-muted/50 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-[1.2] h-11 rounded-2xl text-sm font-bold text-white transition-colors ${
              danger ? "bg-destructive hover:bg-destructive/90" : "bg-agro-green hover:bg-agro-green-dark"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      {description ? <p className="text-sm text-muted-foreground leading-relaxed">{description}</p> : null}
    </AppModal>
  );
}

/** Coque animée pour modales custom (Profil, etc.) — même motion qu’AppModal. */
export function MotionModalShell({
  onClose,
  children,
  overlayClassName = "",
  panelClassName = "",
  role = "dialog",
  "aria-labelledby": ariaLabelledBy,
  "aria-label": ariaLabel,
}: {
  onClose: () => void;
  children: ReactNode;
  overlayClassName?: string;
  panelClassName?: string;
  role?: string;
  "aria-labelledby"?: string;
  "aria-label"?: string;
}) {
  const reduce = useReducedMotion();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      className={`agro-modal-overlay !animate-none ${overlayClassName}`}
      onClick={onClose}
      role="presentation"
      initial={reduce ? false : modalOverlayMotion.initial}
      animate={modalOverlayMotion.animate}
      transition={reduce ? { duration: 0 } : modalOverlayMotion.transition}
    >
      <motion.div
        className={`agro-modal-panel !animate-none ${panelClassName}`}
        onClick={(e) => e.stopPropagation()}
        role={role}
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        initial={reduce ? false : modalPanelMotion.initial}
        animate={modalPanelMotion.animate}
        transition={reduce ? { duration: 0 } : modalPanelMotion.transition}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
