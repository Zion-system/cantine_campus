import React, { useEffect, useState } from "react";
import { STATUS_LABEL } from "../lib/format.js";

export function Icon({ name, className = "text-[20px]" }) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}

const STATUS_STYLES = {
  "En attente": {
    icon: "schedule",
    classes: "bg-info-container text-on-info-container",
    text: "En attente",
  },
  "En préparation": {
    icon: "skillet",
    classes: "bg-warning-container text-on-warning-container",
    text: "En préparation",
  },
  Prête: {
    icon: "check_circle",
    classes: "bg-success-container text-on-success-container",
    text: "Prête au comptoir",
  },
  "Récupérée et payée": {
    icon: "done_all",
    classes: "bg-surface-container text-on-surface-variant",
    text: "Récupérée et payée",
  },
  Annulée: {
    icon: "cancel",
    classes: "bg-error-container text-on-error-container",
    text: "Annulée",
  },
};

export function StatusBadge({ status }) {
  const normalized = STATUS_LABEL[status] || status;
  const cfg = STATUS_STYLES[normalized] || {
    icon: "info",
    classes: "bg-surface-container text-on-surface-variant",
    text: normalized || "Inconnu",
  };

  return (
    <span
      className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-body text-label-sm whitespace-nowrap ${cfg.classes}`}
    >
      <Icon name={cfg.icon} className="text-[16px]" />
      <span>{cfg.text}</span>
    </span>
  );
}

export function DishImage({
  src,
  alt,
  className = "w-full h-full object-cover",
  emptyLabel = "Aucune photo",
  errorLabel = "Image indisponible",
  compact = false,
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-surface-container flex flex-col items-center justify-center gap-xs text-outline p-sm text-center">
        <Icon
          name={failed ? "image_not_supported" : "restaurant"}
          className={compact ? "text-[20px]" : "text-[32px]"}
        />
        {!compact && (
          <span className="font-body text-body-sm text-on-surface-variant">
            {failed ? errorLabel : emptyLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function AlertBanner({
  tone = "error",
  title,
  message,
  onRetry,
  retryLabel = "Réessayer",
  role = "alert",
}) {
  const tones = {
    error: {
      wrap: "bg-error-container text-on-error-container border-error/20",
      icon: "error",
      btn: "bg-error text-on-error hover:opacity-90",
    },
    warning: {
      wrap: "bg-warning-container text-on-warning-container border-warning/20",
      icon: "wifi_off",
      btn: "bg-warning text-on-warning hover:opacity-90",
    },
    info: {
      wrap: "bg-info-container text-on-info-container border-info/20",
      icon: "info",
      btn: "bg-info text-on-info hover:opacity-90",
    },
    success: {
      wrap: "bg-success-container text-on-success-container border-success/20",
      icon: "check_circle",
      btn: "bg-success text-on-success hover:opacity-90",
    },
  };
  const style = tones[tone] || tones.error;

  return (
    <div
      role={role}
      className={`p-md rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-md ${style.wrap}`}
    >
      <div className="flex items-start gap-sm">
        <Icon name={style.icon} className="text-[22px] shrink-0 mt-0.5" />
        <div className="flex flex-col gap-0.5">
          {title && <span className="font-body text-label-md">{title}</span>}
          <span className="font-body text-body-sm">{message}</span>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={`min-h-[44px] px-md py-xs rounded-full font-body text-label-sm shrink-0 self-start sm:self-center ${style.btn}`}
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-xl text-center flex flex-col items-center gap-md shadow-card">
      <div className="w-[56px] h-[56px] rounded-full bg-surface-container-low text-outline flex items-center justify-center">
        <Icon name={icon} className="text-[30px]" />
      </div>
      <div className="max-w-md flex flex-col gap-xs">
        <h2 className="font-headline text-title-lg text-on-surface">{title}</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          {description}
        </p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="min-h-[44px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-md hover:bg-primary-container"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ count = 3, variant = "cards" }) {
  if (variant === "rows") {
    return (
      <div
        className="flex flex-col gap-sm"
        aria-label="Chargement en cours"
        aria-busy="true"
      >
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="h-[88px] rounded-lg bg-surface-container animate-pulse border border-outline-variant/50"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-md"
      aria-label="Chargement en cours"
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-[260px] rounded-lg bg-surface-container animate-pulse border border-outline-variant/50"
        />
      ))}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirmer",
  cancelLabel = "Retour",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/50 flex items-end sm:items-center justify-center p-0 sm:p-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="w-full sm:max-w-[440px] bg-surface-container-lowest border border-outline-variant rounded-t-xl sm:rounded-lg p-lg shadow-card flex flex-col gap-md"
      >
        <div className="flex items-start justify-between gap-sm">
          <h2
            id="confirm-modal-title"
            className="font-headline text-headline-sm text-on-surface"
          >
            {title}
          </h2>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Fermer la boîte de dialogue"
            className="w-[44px] h-[44px] -mt-2 -mr-2 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <p className="font-body text-body-md text-on-surface-variant">
          {message}
        </p>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-sm pt-xs">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[44px] px-lg py-sm rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-md hover:bg-surface-container"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[44px] px-lg py-sm rounded-full font-body text-label-md disabled:opacity-50 ${
              destructive
                ? "bg-error text-on-error hover:opacity-90"
                : "bg-primary text-on-primary hover:bg-primary-container"
            }`}
          >
            {busy ? "En cours…" : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
