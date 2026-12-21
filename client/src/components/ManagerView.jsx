import React, { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../lib/api.js";
import {
  categoryLabel,
  DEFAULT_DISH_CATEGORIES,
  DISH_IMAGE_TYPES,
  formatClockTime,
  formatDateTime,
  MAX_DISH_IMAGE_BYTES,
  money,
  STATUS_LABEL,
} from "../lib/format.js";
import { brazzavilleDateKey, salesHistoryQuery } from "../lib/sales-history.js";
import {
  AlertBanner,
  DishImage,
  EmptyState,
  Icon,
  LoadingSkeleton,
  StatusBadge,
} from "./UiPrimitives.jsx";

const ORDER_STATUS_CODES = [
  "PENDING",
  "PREPARING",
  "READY",
  "PAID",
  "CANCELLED",
];
const SALES_PERIOD_OPTIONS = [
  { value: "today", label: "Aujourd’hui" },
  { value: "yesterday", label: "Hier" },
  { value: "week", label: "Cette semaine" },
  { value: "month", label: "Ce mois-ci" },
  { value: "custom", label: "Période personnalisée" },
];

function OrderDetailsResponsive({ orders, products = [], showPaidAt = false }) {
  const orderTime = (order) =>
    showPaidAt
      ? formatDateTime(order.paidAt || order.createdAt)
      : formatClockTime(order.createdAt);

  if (!orders.length) {
    return (
      <div className="p-lg text-center font-body text-body-md text-on-surface-variant">
        Aucune commande à afficher.
      </div>
    );
  }

  return (
    <>
      {/* Mobile Cards */}
      <div className="flex flex-col gap-sm p-md md:hidden">
        {orders.map((o) => {
          const displayId =
            o.displayId || `C-${String(o.number).padStart(3, "0")}`;
          const studentName = o.studentName || o.student?.name || "—";
          const itemsText = (o.items || [])
            .map((i) => {
              const qty = Array.isArray(i) ? i[1] : i.quantity;
              const dish = Array.isArray(i)
                ? products.find((p) => p.id === i[0])
                : i.dish;
              const unitPrice = Array.isArray(i)
                ? dish?.price || 0
                : i.unitPrice;
              return `${qty}× ${dish?.name || "Plat"} (${money(
                unitPrice * qty,
              )})`;
            })
            .join(" · ");

          return (
            <article
              key={o.id}
              className="bg-surface-container-low border border-outline-variant rounded-md p-md flex flex-col gap-xs"
            >
              <div className="flex items-start justify-between gap-sm">
                <div>
                  <span className="font-mono text-title-md text-on-surface tabular-nums">
                    #{displayId}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant block">
                    {studentName} · {orderTime(o)}
                  </span>
                </div>
                <StatusBadge status={STATUS_LABEL[o.status] || o.status} />
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                {itemsText || "—"}
              </p>
              <span className="font-mono text-label-md text-primary tabular-nums pt-xs border-t border-outline-variant/60">
                Total : {money(o.total)}
              </span>
            </article>
          );
        })}
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant font-body text-label-sm text-on-surface-variant">
            <tr>
              <th className="p-md">
                {showPaidAt ? "Date d’encaissement" : "Heure"}
              </th>
              <th className="p-md">N° commande</th>
              <th className="p-md">Étudiant</th>
              <th className="p-md">Détail des plats</th>
              <th className="p-md">Statut</th>
              <th className="p-md text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant font-body text-body-md">
            {orders.map((o) => {
              const displayId =
                o.displayId || `C-${String(o.number).padStart(3, "0")}`;
              const studentName = o.studentName || o.student?.name || "—";
              const itemsText = (o.items || [])
                .map((i) => {
                  const qty = Array.isArray(i) ? i[1] : i.quantity;
                  const dish = Array.isArray(i)
                    ? products.find((p) => p.id === i[0])
                    : i.dish;
                  const unitPrice = Array.isArray(i)
                    ? dish?.price || 0
                    : i.unitPrice;
                  return `${qty}× ${dish?.name || "Plat"} (${money(
                    unitPrice * qty,
                  )})`;
                })
                .join(" · ");

              return (
                <tr key={o.id} className="hover:bg-surface-container-low/50">
                  <td className="p-md font-mono text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                    {orderTime(o)}
                  </td>
                  <td className="p-md font-mono font-semibold text-on-surface tabular-nums whitespace-nowrap">
                    #{displayId}
                  </td>
                  <td className="p-md">{studentName}</td>
                  <td className="p-md text-body-sm text-on-surface-variant">
                    {itemsText || "—"}
                  </td>
                  <td className="p-md">
                    <StatusBadge status={STATUS_LABEL[o.status] || o.status} />
                  </td>
                  <td className="p-md text-right font-mono text-primary tabular-nums whitespace-nowrap">
                    {money(o.total)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function SalesPeriodFields({
  id,
  label,
  period,
  onPeriodChange,
  from,
  to,
  onFromChange,
  onToChange,
}) {
  return (
    <fieldset className="flex flex-col gap-sm rounded-md border border-outline-variant p-md">
      <legend className="px-xs font-body text-label-md text-on-surface">
        {label}
      </legend>
      <label htmlFor={`${id}-period`} className="sr-only">
        {label}
      </label>
      <select
        id={`${id}-period`}
        value={period}
        onChange={(event) => onPeriodChange(event.target.value)}
        className="w-full min-h-[44px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
      >
        {SALES_PERIOD_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {period === "custom" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
          <label className="flex flex-col gap-xs font-body text-label-sm text-on-surface-variant">
            Du
            <input
              type="date"
              required
              value={from}
              onChange={(event) => onFromChange(event.target.value)}
              className="w-full min-h-[44px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-xs font-body text-label-sm text-on-surface-variant">
            Au
            <input
              type="date"
              required
              value={to}
              onChange={(event) => onToChange(event.target.value)}
              className="w-full min-h-[44px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
        </div>
      )}
    </fieldset>
  );
}

export default function ManagerView({
  displayName,
  online,
  onLogout,
  token,
  managerTab,
  setManagerTab,
  orders,
  products,
  productsLoading,
  productsError,
  onRetryProducts,
  onSaveDish,
  onToggleDish,
  onRefreshOrders,
  busy,
}) {
  // Dish editor state
  const [editing, setEditing] = useState(null);
  const [mobileFormOpen, setMobileFormOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "Plats",
    price: 1500,
    available: true,
    published: true,
  });
  const [categories, setCategories] = useState(DEFAULT_DISH_CATEGORIES);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [imageError, setImageError] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const imageInputRef = useRef(null);
  const imagePreviewRef = useRef(null);
  const dishNameInputRef = useRef(null);

  const [dishSearch, setDishSearch] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Toutes");

  // Activity summary state
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [salesPeriod, setSalesPeriod] = useState("today");
  const [salesFrom, setSalesFrom] = useState(() => brazzavilleDateKey());
  const [salesTo, setSalesTo] = useState(() => brazzavilleDateKey());
  const [comparisonPeriod, setComparisonPeriod] = useState("yesterday");
  const [comparisonFrom, setComparisonFrom] = useState(() =>
    brazzavilleDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000)),
  );
  const [comparisonTo, setComparisonTo] = useState(() =>
    brazzavilleDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000)),
  );
  const [salesPage, setSalesPage] = useState(1);
  const [salesHistory, setSalesHistory] = useState(null);
  const [salesHistoryLoading, setSalesHistoryLoading] = useState(false);
  const [salesHistoryError, setSalesHistoryError] = useState("");
  const salesHistoryRequestRef = useRef(0);

  // Team state
  const [team, setTeam] = useState([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamForm, setTeamForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "STAFF",
  });
  const [showTeamPass, setShowTeamPass] = useState(false);
  const [teamError, setTeamError] = useState("");
  const [teamSuccess, setTeamSuccess] = useState("");
  const [teamBusy, setTeamBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (imagePreviewRef.current) URL.revokeObjectURL(imagePreviewRef.current);
    };
  }, []);

  async function loadSummary() {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const data = await apiRequest("/manager/summary", { token });
      setSummary(data);
    } catch (e) {
      setSummaryError(e.message || "Impossible de charger le rapport du jour.");
    } finally {
      setSummaryLoading(false);
    }
  }

  async function loadSalesHistory() {
    const requestId = ++salesHistoryRequestRef.current;
    setSalesHistoryLoading(true);
    setSalesHistoryError("");
    const query = salesHistoryQuery({
      period: salesPeriod,
      from: salesFrom,
      to: salesTo,
      comparePeriod: comparisonPeriod,
      compareFrom: comparisonFrom,
      compareTo: comparisonTo,
      page: salesPage,
    });
    try {
      const data = await apiRequest(`/manager/sales-history?${query}`, {
        token,
      });
      if (requestId === salesHistoryRequestRef.current) {
        setSalesPage(data.pagination.page);
        setSalesHistory({
          ...data,
          orders: data.orders,
        });
      }
    } catch (error) {
      if (requestId === salesHistoryRequestRef.current) {
        setSalesHistoryError(
          error.message || "Impossible de charger l’historique des ventes.",
        );
      }
    } finally {
      if (requestId === salesHistoryRequestRef.current) {
        setSalesHistoryLoading(false);
      }
    }
  }

  async function loadCategories() {
    setCategoryError("");
    try {
      const data = await apiRequest("/manager/categories", { token });
      setCategories((current) => [...new Set([...data, ...current])]);
    } catch (error) {
      setCategoryError(
        error.message || "Impossible de charger les catégories.",
      );
    }
  }

  async function createCategory() {
    const name = categoryDraft.trim();
    if (!name) {
      setCategoryError("Indique le nom de la catégorie.");
      return;
    }
    setCategoryBusy(true);
    setCategoryError("");
    try {
      const category = await apiRequest("/manager/categories", {
        method: "POST",
        token,
        body: { name },
      });
      setCategories((current) => [...new Set([...current, category.name])]);
      setForm((current) => ({ ...current, category: category.name }));
      setCategoryDraft("");
    } catch (error) {
      setCategoryError(error.message || "Impossible de créer la catégorie.");
    } finally {
      setCategoryBusy(false);
    }
  }

  async function loadTeam() {
    setTeamLoading(true);
    setTeamError("");
    try {
      const data = await apiRequest("/manager/users", { token });
      setTeam(data);
    } catch (e) {
      setTeamError(e.message || "Impossible de charger les comptes équipe.");
    } finally {
      setTeamLoading(false);
    }
  }

  useEffect(() => {
    if (managerTab !== "Activité") return undefined;
    loadSummary();
    const timer = window.setInterval(loadSummary, 30000);
    return () => window.clearInterval(timer);
  }, [managerTab, token]);

  useEffect(() => {
    if (managerTab === "Gestion des plats") loadCategories();
  }, [managerTab, token]);

  useEffect(() => {
    if (managerTab === "Ventes & historique") loadSalesHistory();
  }, [
    managerTab,
    token,
    salesPeriod,
    salesFrom,
    salesTo,
    comparisonPeriod,
    comparisonFrom,
    comparisonTo,
    salesPage,
  ]);

  useEffect(() => {
    if (managerTab === "Équipe") loadTeam();
  }, [managerTab, token]);

  function clearImageSelection() {
    if (imagePreviewRef.current) {
      URL.revokeObjectURL(imagePreviewRef.current);
      imagePreviewRef.current = null;
    }
    setImageFile(null);
    setImagePreview("");
    if (imageInputRef.current) imageInputRef.current.value = "";
  }

  function chooseDishImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRemoveImage(false);
    if (
      !DISH_IMAGE_TYPES.has(file.type) ||
      file.size < 1 ||
      file.size > MAX_DISH_IMAGE_BYTES
    ) {
      clearImageSelection();
      setImageError("Choisis une image JPEG, PNG ou WebP de 5 Mo maximum.");
      return;
    }
    clearImageSelection();
    const preview = URL.createObjectURL(file);
    imagePreviewRef.current = preview;
    setImageFile(file);
    setImagePreview(preview);
    setImageError("");
  }

  function openDishEditor(dish = null, { openMobile = false } = {}) {
    clearImageSelection();
    setImageError("");
    setFormError("");
    setRemoveImage(false);
    setEditing(dish);
    setForm(
      dish
        ? {
            name: dish.name,
            description: dish.desc,
            category: dish.cat,
            price: dish.price,
            available: dish.available !== false,
            published: dish.published !== false,
          }
        : {
            name: "",
            description: "",
            category: "Plats",
            price: 1500,
            available: true,
            published: true,
          },
    );
    if (openMobile) setMobileFormOpen(true);
    window.setTimeout(() => dishNameInputRef.current?.focus(), 0);
  }

  async function handleDishSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.name.trim()) {
      setFormError("Le nom du plat est requis.");
      return;
    }
    const numericPrice = Number(form.price);
    if (!Number.isSafeInteger(numericPrice) || numericPrice < 100) {
      setFormError("Indique un prix entier d’au moins 100 FCFA.");
      return;
    }
    const payload = {
      name: form.name.trim(),
      description: form.description,
      category: form.category,
      price: numericPrice,
      available: Boolean(form.available),
      ...(editing ? { published: Boolean(form.published) } : {}),
    };
    const saved = await onSaveDish(payload, editing?.id, {
      imageFile,
      removeImage,
    });
    if (saved) {
      clearImageSelection();
      setRemoveImage(false);
      setMobileFormOpen(false);
      if (!editing) {
        setForm({
          name: "",
          description: "",
          category: "Plats",
          price: 1500,
          available: true,
          published: true,
        });
      }
    }
  }

  async function createTeam(e) {
    e.preventDefault();
    setTeamError("");
    setTeamSuccess("");
    if (!teamForm.name.trim() || !teamForm.email.trim()) {
      setTeamError("Nom complet et adresse e-mail requis.");
      return;
    }
    if ([...teamForm.password].length < 8) {
      setTeamError(
        "Le mot de passe temporaire doit contenir au moins 8 caractères.",
      );
      return;
    }
    setTeamBusy(true);
    try {
      await apiRequest("/manager/users", {
        method: "POST",
        token,
        body: {
          name: teamForm.name.trim(),
          email: teamForm.email.trim(),
          password: teamForm.password,
          role: teamForm.role,
        },
      });
      setTeamForm({ name: "", email: "", password: "", role: "STAFF" });
      setTeamSuccess("Compte créé avec succès.");
      await loadTeam();
    } catch (err) {
      setTeamError(err.message);
    } finally {
      setTeamBusy(false);
    }
  }

  async function updateTeam(user, patch) {
    setTeamBusy(true);
    setTeamError("");
    setTeamSuccess("");
    try {
      await apiRequest(`/manager/users/${user.id}`, {
        method: "PATCH",
        token,
        body: patch,
      });
      setTeamSuccess("Compte mis à jour.");
      await loadTeam();
    } catch (err) {
      setTeamError(err.message);
    } finally {
      setTeamBusy(false);
    }
  }

  const publishedCount = useMemo(
    () => products.filter((p) => p.published).length,
    [products],
  );
  const availableCount = useMemo(
    () => products.filter((p) => p.published && p.available).length,
    [products],
  );
  const hiddenCount = useMemo(
    () => products.filter((p) => !p.published).length,
    [products],
  );

  const filteredDishes = useMemo(() => {
    const q = dishSearch.trim().toLocaleLowerCase("fr");
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.desc} ${p.cat}`.toLocaleLowerCase("fr").includes(q),
    );
  }, [products, dishSearch]);

  const categoryOptions = useMemo(() => {
    const list = [...new Set([...DEFAULT_DISH_CATEGORIES, ...categories])];
    if (form.category && !list.includes(form.category))
      list.push(form.category);
    return list;
  }, [categories, form.category]);

  const managerOrders = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return orders.filter((o) => {
      if (statusFilter !== "Toutes" && o.status !== statusFilter) return false;
      if (!q) return true;
      return `${o.displayId} ${o.student}`.toLocaleLowerCase("fr").includes(q);
    });
  }, [orders, statusFilter, query]);

  const dailyOrders = summary?.recentOrders || [];
  const salesSummary = salesHistory?.summary;
  const salesComparison = salesHistory?.comparison;
  const salesDifference = salesComparison
    ? `${salesComparison.difference > 0 ? "+" : ""}${money(salesComparison.difference)}`
    : "—";
  const salesPercentage =
    salesComparison?.percentage === null
      ? "— (base de comparaison nulle)"
      : salesComparison
        ? `${salesComparison.percentage > 0 ? "+" : ""}${salesComparison.percentage.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`
        : "—";
  const salesBreakdowns = [
    {
      key: "categories",
      title: "Ventes par catégorie",
      rows: salesHistory?.categories || [],
      name: (row) => row.category,
    },
    {
      key: "products",
      title: "Ventes par produit",
      rows: salesHistory?.products || [],
      name: (row) => row.name,
    },
  ];
  const currentPreviewUrl =
    imagePreview || (!removeImage ? editing?.imageUrl || "" : "");

  const dishEditorForm = (
    <form
      onSubmit={handleDishSubmit}
      noValidate
      className="flex flex-col gap-md"
    >
      <div className="flex items-center justify-between gap-sm">
        <h2 className="font-headline text-headline-sm text-on-surface">
          {editing ? "Modifier le plat" : "Ajouter un plat"}
        </h2>
        {editing && (
          <button
            type="button"
            onClick={() => openDishEditor(null)}
            className="min-h-[36px] px-sm py-xs rounded-full bg-surface-container-low border border-outline-variant text-primary font-body text-label-sm hover:border-primary"
          >
            + Nouveau plat
          </button>
        )}
      </div>

      {formError && <AlertBanner tone="error" message={formError} />}

      <label className="flex flex-col gap-xs">
        <span className="font-body text-label-md text-on-surface">
          Nom du plat
        </span>
        <input
          ref={dishNameInputRef}
          type="text"
          required
          maxLength={120}
          value={form.name}
          onChange={(e) => {
            setForm({ ...form, name: e.target.value });
            setFormError("");
          }}
          placeholder="Ex. Pain poulet grillé"
          className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-xs">
        <span className="font-body text-label-md text-on-surface">
          Description
        </span>
        <textarea
          rows={2}
          maxLength={500}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Ingrédients principaux…"
          className="w-full px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
        <label className="flex flex-col gap-xs">
          <span className="font-body text-label-md text-on-surface">
            Catégorie
          </span>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full min-h-[44px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {categoryLabel(cat)}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-xs">
          <label
            htmlFor="mgr-new-category"
            className="font-body text-label-md text-on-surface"
          >
            Ajouter une catégorie
          </label>
          <div className="flex gap-xs">
            <input
              id="mgr-new-category"
              type="text"
              maxLength={40}
              value={categoryDraft}
              onChange={(event) => {
                setCategoryDraft(event.target.value);
                setCategoryError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  createCategory();
                }
              }}
              placeholder="Ex. Desserts"
              className="min-w-0 flex-1 min-h-[44px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              type="button"
              disabled={categoryBusy || !categoryDraft.trim()}
              onClick={createCategory}
              className="min-h-[44px] px-md rounded-md bg-primary text-on-primary font-body text-label-sm disabled:opacity-50"
            >
              Ajouter
            </button>
          </div>
          {categoryError && (
            <p className="font-body text-body-sm text-error" role="alert">
              {categoryError}
            </p>
          )}
        </div>

        <label className="flex flex-col gap-xs">
          <span className="font-body text-label-md text-on-surface">
            Prix (FCFA)
          </span>
          <input
            type="number"
            required
            min={100}
            step={50}
            value={form.price}
            onChange={(e) => {
              setForm({
                ...form,
                price: e.target.value === "" ? "" : Number(e.target.value),
              });
              setFormError("");
            }}
            className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-body-md tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </label>
      </div>

      {/* Image Upload, Preview & Removal */}
      <div className="flex flex-col gap-xs">
        <span className="font-body text-label-md text-on-surface">
          Photo du plat
        </span>
        <div className="h-[160px] rounded-md bg-surface-container-low border border-outline-variant overflow-hidden">
          {currentPreviewUrl ? (
            <DishImage
              src={currentPreviewUrl}
              alt={`Aperçu de ${form.name || "l’image du plat"}`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-xs text-outline p-md text-center">
              <Icon name="image" className="text-[28px]" />
              <span className="font-body text-body-sm text-on-surface-variant">
                {removeImage
                  ? "L’image actuelle sera retirée à l’enregistrement."
                  : "Aucune image sélectionnée."}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-sm pt-xs">
          <label className="min-h-[40px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm inline-flex items-center gap-xs cursor-pointer hover:border-primary">
            <Icon name="upload" className="text-[18px]" />
            <span>
              {currentPreviewUrl
                ? "Remplacer l’image"
                : "Choisir depuis l’appareil"}
            </span>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              onChange={chooseDishImage}
              disabled={busy}
              className="sr-only"
            />
          </label>

          {imageFile && (
            <button
              type="button"
              disabled={busy}
              onClick={clearImageSelection}
              className="min-h-[40px] px-sm py-xs font-body text-label-sm text-on-surface-variant underline hover:text-on-surface"
            >
              Annuler le choix
            </button>
          )}

          {editing?.imageUrl && !imageFile && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (removeImage) setRemoveImage(false);
                else {
                  clearImageSelection();
                  setRemoveImage(true);
                }
              }}
              className={`min-h-[40px] px-sm py-xs font-body text-label-sm underline ${
                removeImage ? "text-primary" : "text-error"
              }`}
            >
              {removeImage
                ? "Conserver l’image actuelle"
                : "Retirer l’image actuelle"}
            </button>
          )}
        </div>
        <span className="font-body text-body-sm text-on-surface-variant">
          JPEG, PNG ou WebP · 5 Mo maximum.
        </span>
        {imageError && <AlertBanner tone="error" message={imageError} />}
      </div>

      <div className="flex flex-col gap-sm p-sm rounded-md bg-surface-container-low border border-outline-variant/60">
        <label className="flex items-center justify-between gap-sm cursor-pointer min-h-[36px]">
          <span className="font-body text-body-md text-on-surface">
            Disponible à la commande
          </span>
          <input
            type="checkbox"
            checked={form.available}
            onChange={(e) => setForm({ ...form, available: e.target.checked })}
            className="w-[20px] h-[20px] rounded text-primary border-outline-variant focus:ring-primary"
          />
        </label>
        {editing && (
          <label className="flex items-center justify-between gap-sm cursor-pointer min-h-[36px]">
            <span className="font-body text-body-md text-on-surface">
              Publié sur le menu étudiant
            </span>
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) =>
                setForm({ ...form, published: e.target.checked })
              }
              className="w-[20px] h-[20px] rounded text-primary border-outline-variant focus:ring-primary"
            />
          </label>
        )}
      </div>

      <button
        type="submit"
        disabled={busy || !online}
        className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50"
      >
        {busy
          ? "Enregistrement…"
          : editing
            ? "Enregistrer les modifications"
            : "Enregistrer le plat"}
      </button>
    </form>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-page-mobile lg:px-page-desktop py-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-sm min-w-0">
            <div className="w-[40px] h-[40px] rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Icon name="inventory_2" className="text-[22px]" />
            </div>
            <div className="min-w-0">
              <span className="font-headline text-title-md lg:text-title-lg text-on-surface block truncate">
                Chez Mr Raoul· Gestion MANAGER
              </span>
              <span className="font-body text-body-sm text-on-surface-variant block truncate">
                {displayName} · Catalogue, activité et équipe
              </span>
            </div>
          </div>

          <div className="flex items-center gap-sm shrink-0">
            <span className="hidden sm:inline-flex px-sm py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-primary font-body text-label-sm">
              Gérant
            </span>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Déconnexion"
              className="min-h-[40px] px-sm sm:px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm inline-flex items-center gap-xs hover:border-primary"
            >
              <Icon name="logout" className="text-[18px]" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-page-mobile lg:px-page-desktop py-md lg:py-lg flex flex-col gap-lg">
        {!online && (
          <AlertBanner
            tone="warning"
            title="Connexion Internet indisponible"
            message="Les modifications sur les plats, images et comptes nécessitent une connexion."
          />
        )}

        {/* Manager Tab Bar */}
        <nav
          aria-label="Sections gérant"
          className="flex items-center gap-xs overflow-x-auto pb-xs max-w-full"
        >
          {[
            { id: "Activité", icon: "analytics" },
            { id: "Gestion des plats", icon: "restaurant_menu" },
            { id: "Commandes", icon: "receipt_long" },
            { id: "Ventes & historique", icon: "payments" },
            { id: "Équipe", icon: "group" },
          ].map((tab) => {
            const active = managerTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setManagerTab(tab.id);
                  setMobileFormOpen(false);
                }}
                className={`shrink-0 min-h-[44px] px-md py-xs rounded-full font-body text-label-md inline-flex items-center gap-xs ${
                  active
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary"
                }`}
              >
                <Icon name={tab.icon} className="text-[18px]" />
                <span>{tab.id}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: ACTIVITÉ */}
        {managerTab === "Activité" && (
          <section className="flex flex-col gap-lg">
            <div className="flex flex-wrap items-center justify-between gap-md">
              <div>
                <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                  Rapport du jour
                </h1>
                <p className="font-body text-body-md text-on-surface-variant mt-xs">
                  {new Date().toLocaleDateString("fr-FR", {
                    timeZone: "Africa/Brazzaville",
                    dateStyle: "full",
                  })}{" "}
                  · Brazzaville
                </p>
              </div>
              <button
                type="button"
                disabled={summaryLoading}
                onClick={loadSummary}
                className="min-h-[44px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm inline-flex items-center gap-xs hover:border-primary disabled:opacity-50"
              >
                <Icon name="refresh" className="text-[18px]" />
                <span>{summaryLoading ? "Actualisation…" : "Actualiser"}</span>
              </button>
            </div>

            {summaryError && (
              <AlertBanner
                tone="error"
                title="Rapport du jour indisponible"
                message={summaryError}
                onRetry={loadSummary}
              />
            )}

            {summaryLoading && !summary ? (
              <LoadingSkeleton count={4} variant="rows" />
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-md">
                  {[
                    {
                      label: "Ventes encaissées",
                      value: money(summary?.todaySales || 0),
                      accent: "text-primary",
                    },
                    {
                      label: "Commandes payées",
                      value: summary?.paidOrders || 0,
                      accent: "text-on-surface",
                    },
                    {
                      label: "Commandes annulées",
                      value: summary?.cancelledOrders || 0,
                      accent: "text-on-surface-variant",
                    },
                    {
                      label: "Commandes aujourd’hui",
                      value: dailyOrders.length,
                      accent: "text-on-surface",
                    },
                  ].map((kpi) => (
                    <article
                      key={kpi.label}
                      className="bg-surface-container-lowest border border-outline-variant rounded-lg p-md shadow-card flex flex-col gap-xs"
                    >
                      <span className="font-body text-label-sm text-on-surface-variant">
                        {kpi.label}
                      </span>
                      <span
                        className={`font-mono text-headline-sm lg:text-headline-md tabular-nums ${kpi.accent}`}
                      >
                        {kpi.value}
                      </span>
                    </article>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
                  <section className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                    <div className="p-md border-b border-outline-variant bg-surface-container-low">
                      <h2 className="font-headline text-title-md text-on-surface">
                        Plats les plus vendus
                      </h2>
                    </div>
                    {!summary?.topProducts?.length ? (
                      <p className="p-lg font-body text-body-md text-on-surface-variant">
                        Aucune vente encaissée aujourd’hui.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead className="border-b border-outline-variant font-body text-label-sm text-on-surface-variant">
                            <tr>
                              <th className="p-md">Plat</th>
                              <th className="p-md">Quantité</th>
                              <th className="p-md text-right">Ventes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant font-body text-body-md">
                            {summary.topProducts.map((p) => (
                              <tr key={p.dishId}>
                                <td className="p-md font-semibold text-on-surface">
                                  {p.name}
                                </td>
                                <td className="p-md font-mono tabular-nums">
                                  {p.quantity}
                                </td>
                                <td className="p-md text-right font-mono text-primary tabular-nums">
                                  {money(p.revenue)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <section className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-lg p-md shadow-card flex flex-col gap-sm">
                    <h2 className="font-headline text-title-md text-on-surface pb-xs border-b border-outline-variant">
                      Commandes du jour par statut
                    </h2>
                    {ORDER_STATUS_CODES.map((code) => {
                      const count =
                        summary?.statuses?.find((x) => x.status === code)
                          ?._count?._all || 0;
                      return (
                        <div
                          key={code}
                          className="flex items-center justify-between py-xs border-b border-outline-variant/60 last:border-b-0"
                        >
                          <StatusBadge status={STATUS_LABEL[code]} />
                          <span className="font-mono text-title-md text-on-surface tabular-nums">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </section>
                </div>

                <section className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                  <div className="p-md border-b border-outline-variant bg-surface-container-low">
                    <h2 className="font-headline text-title-md text-on-surface">
                      Commandes récentes du jour
                    </h2>
                  </div>
                  <OrderDetailsResponsive
                    orders={dailyOrders}
                    products={products}
                  />
                </section>
              </>
            )}
          </section>
        )}

        {/* TAB 2: GESTION DES PLATS (Stitch Catalogue + Éditeur) */}
        {managerTab === "Gestion des plats" && (
          <section className="flex flex-col gap-lg">
            {/* Mobile Dedicated Form View */}
            {mobileFormOpen && (
              <div className="lg:hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-md shadow-card flex flex-col gap-md">
                <button
                  type="button"
                  onClick={() => setMobileFormOpen(false)}
                  className="inline-flex items-center gap-xs text-primary font-body text-label-md self-start min-h-[40px]"
                >
                  <Icon name="arrow_back" className="text-[18px]" />
                  <span>Retour au catalogue</span>
                </button>
                {dishEditorForm}
              </div>
            )}

            <div
              className={`grid grid-cols-1 lg:grid-cols-12 gap-xl items-start ${
                mobileFormOpen ? "hidden lg:grid" : "grid"
              }`}
            >
              {/* Left 7 cols: Counters + Catalogue */}
              <div className="lg:col-span-7 flex flex-col gap-md">
                <div className="grid grid-cols-3 gap-sm sm:gap-md">
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-sm sm:p-md shadow-card">
                    <span className="font-body text-label-sm text-on-surface-variant block">
                      Plats publiés
                    </span>
                    <span className="font-mono text-headline-sm sm:text-headline-md text-primary tabular-nums">
                      {publishedCount}
                    </span>
                  </div>
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-sm sm:p-md shadow-card">
                    <span className="font-body text-label-sm text-on-surface-variant block">
                      Disponibles
                    </span>
                    <span className="font-mono text-headline-sm sm:text-headline-md text-on-surface tabular-nums">
                      {availableCount}
                    </span>
                  </div>
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-sm sm:p-md shadow-card">
                    <span className="font-body text-label-sm text-on-surface-variant block">
                      Masqués
                    </span>
                    <span className="font-mono text-headline-sm sm:text-headline-md text-on-surface-variant tabular-nums">
                      {hiddenCount}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <div>
                    <h1 className="font-headline text-headline-md text-on-surface">
                      Catalogue des plats
                    </h1>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Le personnel et le gérant peuvent signaler un plat épuisé.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openDishEditor(null, { openMobile: true })}
                    className="lg:hidden min-h-[44px] px-md py-xs rounded-full bg-primary text-on-primary font-body text-label-md inline-flex items-center gap-xs"
                  >
                    <Icon name="add" className="text-[18px]" />
                    <span>Ajouter un plat</span>
                  </button>
                </div>

                <div className="relative flex items-center">
                  <label htmlFor="mgr-dish-search" className="sr-only">
                    Rechercher un plat dans le catalogue
                  </label>
                  <Icon
                    name="search"
                    className="text-[20px] text-outline absolute left-md pointer-events-none"
                  />
                  <input
                    id="mgr-dish-search"
                    type="search"
                    value={dishSearch}
                    onChange={(e) => setDishSearch(e.target.value)}
                    placeholder="Rechercher un plat…"
                    className="w-full min-h-[44px] pl-11 pr-md py-sm rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </div>

                {productsLoading && !products.length ? (
                  <LoadingSkeleton count={4} variant="rows" />
                ) : productsError && !products.length ? (
                  <AlertBanner
                    tone="error"
                    title="Chargement du catalogue impossible"
                    message={productsError}
                    onRetry={onRetryProducts}
                  />
                ) : products.length === 0 ? (
                  <EmptyState
                    icon="restaurant_menu"
                    title="Aucun plat enregistré"
                    description="Ajoute ton premier plat pour constituer le menu du jour."
                    actionLabel="Ajouter un plat"
                    onAction={() => openDishEditor(null, { openMobile: true })}
                  />
                ) : filteredDishes.length === 0 ? (
                  <EmptyState
                    icon="search_off"
                    title="Aucun plat trouvé"
                    description="Aucun plat ne correspond à ta recherche."
                    actionLabel="Effacer la recherche"
                    onAction={() => setDishSearch("")}
                  />
                ) : (
                  <>
                    {/* Mobile Dish Cards */}
                    <div className="flex flex-col gap-sm md:hidden">
                      {filteredDishes.map((dish) => (
                        <article
                          key={dish.id}
                          className="bg-surface-container-lowest border border-outline-variant rounded-lg p-md shadow-card flex flex-col gap-sm"
                        >
                          <div className="flex items-start gap-sm">
                            <div className="w-[56px] h-[56px] rounded-sm overflow-hidden bg-surface-container shrink-0">
                              <DishImage
                                src={dish.imageUrl}
                                alt={dish.name}
                                compact
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h2 className="font-body text-title-md text-on-surface truncate">
                                {dish.name}
                              </h2>
                              <span className="font-body text-body-sm text-on-surface-variant block">
                                {categoryLabel(dish.cat)} ·{" "}
                                <strong className="font-mono text-primary tabular-nums">
                                  {money(dish.price)}
                                </strong>
                              </span>
                            </div>
                            <span
                              className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-body text-label-sm shrink-0 ${
                                dish.available
                                  ? "bg-success-container text-on-success-container"
                                  : "bg-error-container text-on-error-container"
                              }`}
                            >
                              <Icon
                                name={dish.available ? "check_circle" : "block"}
                                className="text-[15px]"
                              />
                              <span>
                                {dish.available ? "Disponible" : "Épuisé"}
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-sm pt-xs border-t border-outline-variant">
                            <span className="font-body text-body-sm text-on-surface-variant">
                              {dish.published ? "Publié au menu" : "Masqué"}
                            </span>
                            <div className="flex flex-wrap items-center gap-xs">
                              <button
                                type="button"
                                disabled={busy || !online}
                                onClick={() => onToggleDish(dish, "published")}
                                className="min-h-[38px] px-sm py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm disabled:opacity-50"
                              >
                                {dish.published ? "Masquer" : "Publier"}
                              </button>
                              <button
                                type="button"
                                disabled={busy || !online}
                                onClick={() => onToggleDish(dish, "available")}
                                className="min-h-[38px] px-sm py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm disabled:opacity-50"
                              >
                                {dish.available ? "Épuisé" : "Disponible"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  openDishEditor(dish, { openMobile: true })
                                }
                                className="min-h-[38px] px-md py-xs rounded-full bg-primary text-on-primary font-body text-label-sm"
                              >
                                Modifier
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>

                    {/* Desktop/Tablet Catalogue Table */}
                    <div className="hidden md:block bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-surface-container-low border-b border-outline-variant font-body text-label-sm text-on-surface-variant">
                          <tr>
                            <th className="p-md">Plat</th>
                            <th className="p-md">Prix</th>
                            <th className="p-md">Statut</th>
                            <th className="p-md text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant font-body text-body-md">
                          {filteredDishes.map((dish) => {
                            const isSelected = editing?.id === dish.id;
                            return (
                              <tr
                                key={dish.id}
                                className={
                                  isSelected
                                    ? "bg-secondary-container/40"
                                    : "hover:bg-surface-container-low/50"
                                }
                              >
                                <td className="p-md">
                                  <div className="flex items-center gap-sm">
                                    <div className="w-[44px] h-[44px] rounded-sm overflow-hidden bg-surface-container shrink-0">
                                      <DishImage
                                        src={dish.imageUrl}
                                        alt={dish.name}
                                        compact
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <span className="font-body text-title-md text-on-surface block">
                                        {dish.name}
                                      </span>
                                      <span className="font-body text-body-sm text-on-surface-variant block">
                                        {categoryLabel(dish.cat)} ·{" "}
                                        {dish.published ? "Publié" : "Masqué"}
                                      </span>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-md font-mono text-primary tabular-nums whitespace-nowrap">
                                  {money(dish.price)}
                                </td>
                                <td className="p-md">
                                  <span
                                    className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-body text-label-sm whitespace-nowrap ${
                                      dish.available
                                        ? "bg-success-container text-on-success-container"
                                        : "bg-error-container text-on-error-container"
                                    }`}
                                  >
                                    <Icon
                                      name={
                                        dish.available
                                          ? "check_circle"
                                          : "block"
                                      }
                                      className="text-[15px]"
                                    />
                                    <span>
                                      {dish.available ? "Disponible" : "Épuisé"}
                                    </span>
                                  </span>
                                </td>
                                <td className="p-md text-right">
                                  <div className="inline-flex flex-wrap justify-end gap-xs">
                                    <button
                                      type="button"
                                      disabled={busy || !online}
                                      onClick={() =>
                                        onToggleDish(dish, "published")
                                      }
                                      className="min-h-[36px] px-sm py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm hover:border-primary disabled:opacity-50"
                                    >
                                      {dish.published ? "Masquer" : "Publier"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy || !online}
                                      onClick={() =>
                                        onToggleDish(dish, "available")
                                      }
                                      className="min-h-[36px] px-sm py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm hover:border-primary disabled:opacity-50"
                                    >
                                      {dish.available ? "Épuisé" : "Dispo"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => openDishEditor(dish)}
                                      className="min-h-[36px] px-md py-xs rounded-full bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container"
                                    >
                                      Modifier
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>

              {/* Right 5 cols: Sticky Dish Editor on Desktop */}
              <aside className="hidden lg:block lg:col-span-5 sticky top-[88px] bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card">
                {dishEditorForm}
              </aside>
            </div>
          </section>
        )}

        {/* TAB 3: COMMANDES */}
        {managerTab === "Commandes" && (
          <section className="flex flex-col gap-md">
            <div className="flex flex-wrap items-center justify-between gap-md">
              <div>
                <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                  Toutes les commandes
                </h1>
                <p className="font-body text-body-md text-on-surface-variant mt-xs">
                  Nom de l’étudiant, contenu détaillé, statut et montant.
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshOrders}
                className="min-h-[44px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm inline-flex items-center gap-xs hover:border-primary"
              >
                <Icon name="refresh" className="text-[18px]" />
                <span>Actualiser</span>
              </button>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-sm">
              <div
                className="flex items-center gap-xs overflow-x-auto pb-xs md:pb-0"
                role="group"
                aria-label="Filtrer par statut"
              >
                {[
                  "Toutes",
                  "En attente",
                  "En préparation",
                  "Prête",
                  "Récupérée et payée",
                  "Annulée",
                ].map((s) => {
                  const active = statusFilter === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(s)}
                      className={`shrink-0 min-h-[40px] px-md py-xs rounded-full font-body text-label-sm ${
                        active
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container-lowest border border-outline-variant text-on-surface hover:border-primary"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-[290px] flex items-center shrink-0">
                <label htmlFor="mgr-order-search" className="sr-only">
                  Rechercher une commande
                </label>
                <Icon
                  name="search"
                  className="text-[20px] text-outline absolute left-md pointer-events-none"
                />
                <input
                  id="mgr-order-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Numéro ou nom de l’étudiant…"
                  className="w-full min-h-[44px] pl-11 pr-md py-sm rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
            </div>

            {managerOrders.length === 0 ? (
              <EmptyState
                icon="receipt_long"
                title="Aucune commande à afficher"
                description={
                  orders.length === 0
                    ? "Aucune commande n’a encore été passée."
                    : "Aucune commande ne correspond aux filtres sélectionnés."
                }
                actionLabel={
                  orders.length > 0 ? "Effacer les filtres" : undefined
                }
                onAction={
                  orders.length > 0
                    ? () => {
                        setStatusFilter("Toutes");
                        setQuery("");
                      }
                    : undefined
                }
              />
            ) : (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                <OrderDetailsResponsive
                  orders={managerOrders}
                  products={products}
                />
              </div>
            )}
          </section>
        )}

        {/* TAB 4: VENTES & HISTORIQUE */}
        {managerTab === "Ventes & historique" && (
          <section className="flex flex-col gap-md">
            <div>
              <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                Historique des commandes encaissées
              </h1>
              <p className="font-body text-body-md text-on-surface-variant mt-xs">
                Ventes confirmées au statut « récupérée et payée ».
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-md">
              <SalesPeriodFields
                id="sales-primary"
                label="Période à consulter"
                period={salesPeriod}
                onPeriodChange={(value) => {
                  setSalesPeriod(value);
                  setSalesPage(1);
                }}
                from={salesFrom}
                to={salesTo}
                onFromChange={(value) => {
                  setSalesFrom(value);
                  setSalesPage(1);
                }}
                onToChange={(value) => {
                  setSalesTo(value);
                  setSalesPage(1);
                }}
              />
              <SalesPeriodFields
                id="sales-comparison"
                label="Comparer avec"
                period={comparisonPeriod}
                onPeriodChange={(value) => {
                  setComparisonPeriod(value);
                  setSalesPage(1);
                }}
                from={comparisonFrom}
                to={comparisonTo}
                onFromChange={(value) => {
                  setComparisonFrom(value);
                  setSalesPage(1);
                }}
                onToChange={(value) => {
                  setComparisonTo(value);
                  setSalesPage(1);
                }}
              />
            </div>

            {salesHistoryError && (
              <AlertBanner
                tone="error"
                message={salesHistoryError}
                onRetry={loadSalesHistory}
              />
            )}
            {salesHistoryLoading && !salesHistory ? (
              <LoadingSkeleton count={4} variant="rows" />
            ) : salesHistory ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-md">
                  {[
                    {
                      label: `Total vendu (${salesSummary.from} au ${salesSummary.to})`,
                      value: money(salesSummary.total),
                    },
                    {
                      label: "Commandes encaissées",
                      value: salesSummary.orderCount,
                    },
                    {
                      label: `Différence vs ${salesComparison.from} au ${salesComparison.to}`,
                      value: salesDifference,
                    },
                    {
                      label: "Évolution",
                      value: salesPercentage,
                    },
                  ].map((metric) => (
                    <article
                      key={metric.label}
                      className="bg-surface-container-lowest border border-outline-variant rounded-lg p-md shadow-card flex flex-col gap-xs"
                    >
                      <span className="font-body text-label-sm text-on-surface-variant">
                        {metric.label}
                      </span>
                      <span className="font-mono text-title-md text-primary tabular-nums">
                        {metric.value}
                      </span>
                    </article>
                  ))}
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-md">
                  {salesBreakdowns.map((section) => (
                    <section
                      key={section.key}
                      className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card"
                    >
                      <div className="p-md border-b border-outline-variant bg-surface-container-low">
                        <h2 className="font-headline text-title-md text-on-surface">
                          {section.title}
                        </h2>
                      </div>
                      {section.rows.length === 0 ? (
                        <p className="p-md font-body text-body-md text-on-surface-variant">
                          Aucune vente sur cette période.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead className="border-b border-outline-variant font-body text-label-sm text-on-surface-variant">
                              <tr>
                                <th className="p-md">Produit / catégorie</th>
                                <th className="p-md text-right">Quantité</th>
                                <th className="p-md text-right">Montant</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant font-body text-body-md">
                              {section.rows.map((row) => (
                                <tr
                                  key={
                                    section.key === "products"
                                      ? row.dishId
                                      : row.category
                                  }
                                >
                                  <td className="p-md font-semibold text-on-surface">
                                    {section.name(row)}
                                  </td>
                                  <td className="p-md text-right font-mono tabular-nums">
                                    {row.quantity}
                                  </td>
                                  <td className="p-md text-right font-mono text-primary tabular-nums">
                                    {money(row.revenue)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  ))}
                </div>

                <section className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                  <div className="p-md border-b border-outline-variant bg-surface-container-low">
                    <h2 className="font-headline text-title-md text-on-surface">
                      Toutes les commandes encaissées
                    </h2>
                  </div>
                  {salesHistory.orders.length === 0 ? (
                    <EmptyState
                      icon="payments"
                      title="Aucune commande encaissée"
                      description="Les commandes payées au comptoir apparaîtront ici."
                    />
                  ) : (
                    <OrderDetailsResponsive
                      orders={salesHistory.orders}
                      products={products}
                      showPaidAt
                    />
                  )}
                  {salesHistory.pagination.total > 0 && (
                    <div className="flex items-center justify-between gap-sm p-md border-t border-outline-variant">
                      <span className="font-body text-body-sm text-on-surface-variant">
                        Page {salesHistory.pagination.page} sur{" "}
                        {salesHistory.pagination.pageCount}
                        {" · "}
                        {salesHistory.pagination.total} commandes
                      </span>
                      <div className="flex gap-xs">
                        <button
                          type="button"
                          disabled={
                            salesHistory.pagination.page <= 1 ||
                            salesHistoryLoading
                          }
                          onClick={() =>
                            setSalesPage((page) => Math.max(1, page - 1))
                          }
                          className="min-h-[40px] px-md rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm disabled:opacity-50"
                        >
                          Précédent
                        </button>
                        <button
                          type="button"
                          disabled={
                            salesHistory.pagination.page >=
                              salesHistory.pagination.pageCount ||
                            salesHistoryLoading
                          }
                          onClick={() => setSalesPage((page) => page + 1)}
                          className="min-h-[40px] px-md rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm disabled:opacity-50"
                        >
                          Suivant
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </>
            ) : null}
          </section>
        )}

        {/* TAB 5: ÉQUIPE */}
        {managerTab === "Équipe" && (
          <section className="flex flex-col gap-lg">
            <div>
              <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                Équipe & accès
              </h1>
              <p className="font-body text-body-md text-on-surface-variant mt-xs">
                Les comptes du personnel et des gérants sont créés uniquement
                par un gérant.
              </p>
            </div>

            {teamError && <AlertBanner tone="error" message={teamError} />}
            {teamSuccess && (
              <AlertBanner tone="success" role="status" message={teamSuccess} />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
              <form
                onSubmit={createTeam}
                noValidate
                className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card flex flex-col gap-md"
              >
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Créer un compte de travail
                </h2>

                <label className="flex flex-col gap-xs">
                  <span className="font-body text-label-md text-on-surface">
                    Nom complet
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={teamForm.name}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, name: e.target.value })
                    }
                    className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-xs">
                  <span className="font-body text-label-md text-on-surface">
                    Adresse e-mail
                  </span>
                  <input
                    type="email"
                    required
                    maxLength={254}
                    value={teamForm.email}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, email: e.target.value })
                    }
                    className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-xs">
                  <label
                    htmlFor="team-temp-password"
                    className="font-body text-label-md text-on-surface"
                  >
                    Mot de passe temporaire
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="team-temp-password"
                      type={showTeamPass ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={64}
                      value={teamForm.password}
                      onChange={(e) =>
                        setTeamForm({ ...teamForm, password: e.target.value })
                      }
                      placeholder="Minimum 8 caractères"
                      className="w-full min-h-[44px] pl-md pr-12 py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTeamPass((v) => !v)}
                      aria-label={
                        showTeamPass
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      className="absolute right-1 w-[40px] h-[40px] rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <Icon
                        name={showTeamPass ? "visibility_off" : "visibility"}
                        className="text-[20px]"
                      />
                    </button>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    8 caractères minimum. Remets ce mot de passe en privé au
                    membre de l’équipe.
                  </span>
                </div>

                <label className="flex flex-col gap-xs">
                  <span className="font-body text-label-md text-on-surface">
                    Rôle
                  </span>
                  <select
                    value={teamForm.role}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, role: e.target.value })
                    }
                    className="w-full min-h-[44px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  >
                    <option value="STAFF">Personnel (STAFF)</option>
                    <option value="MANAGER">Gérant (MANAGER)</option>
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={teamBusy || !online}
                  className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50"
                >
                  {teamBusy ? "Création…" : "Créer le compte"}
                </button>
              </form>

              <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                <div className="p-md border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-sm">
                  <h2 className="font-headline text-title-md text-on-surface">
                    Comptes du personnel et des gérants
                  </h2>
                  <button
                    type="button"
                    onClick={loadTeam}
                    aria-label="Actualiser l’équipe"
                    className="w-[38px] h-[38px] rounded-full bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:border-primary"
                  >
                    <Icon name="refresh" className="text-[18px]" />
                  </button>
                </div>

                {teamLoading && !team.length ? (
                  <div className="p-md">
                    <LoadingSkeleton count={3} variant="rows" />
                  </div>
                ) : !team.length ? (
                  <p className="p-lg font-body text-body-md text-on-surface-variant">
                    Aucun compte d’équipe trouvé.
                  </p>
                ) : (
                  <>
                    {/* Mobile Cards */}
                    <div className="flex flex-col gap-sm p-md md:hidden">
                      {team.map((u) => (
                        <article
                          key={u.id}
                          className="bg-surface-container-low border border-outline-variant rounded-md p-md flex flex-col gap-sm"
                        >
                          <div className="flex items-start justify-between gap-sm">
                            <div className="min-w-0">
                              <span className="font-body text-title-md text-on-surface block truncate">
                                {u.name}
                              </span>
                              <span className="font-body text-body-sm text-on-surface-variant block truncate">
                                {u.email}
                              </span>
                            </div>
                            <span
                              className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-body text-label-sm shrink-0 ${
                                u.isActive
                                  ? "bg-success-container text-on-success-container"
                                  : "bg-error-container text-on-error-container"
                              }`}
                            >
                              <Icon
                                name={u.isActive ? "check_circle" : "block"}
                                className="text-[15px]"
                              />
                              <span>{u.isActive ? "Actif" : "Désactivé"}</span>
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-sm pt-xs border-t border-outline-variant">
                            <label
                              className="sr-only"
                              htmlFor={`role-m-${u.id}`}
                            >
                              Rôle de {u.name}
                            </label>
                            <select
                              id={`role-m-${u.id}`}
                              value={u.role}
                              disabled={teamBusy || !online}
                              onChange={(e) =>
                                updateTeam(u, { role: e.target.value })
                              }
                              className="min-h-[40px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-sm"
                            >
                              <option value="STAFF">Personnel</option>
                              <option value="MANAGER">Gérant</option>
                            </select>
                            <button
                              type="button"
                              disabled={teamBusy || !online}
                              onClick={() =>
                                updateTeam(u, { isActive: !u.isActive })
                              }
                              className="min-h-[40px] px-md py-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-label-sm"
                            >
                              {u.isActive ? "Désactiver" : "Réactiver"}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="border-b border-outline-variant font-body text-label-sm text-on-surface-variant">
                          <tr>
                            <th className="p-md">Nom</th>
                            <th className="p-md">E-mail</th>
                            <th className="p-md">Rôle</th>
                            <th className="p-md">État</th>
                            <th className="p-md text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant font-body text-body-md">
                          {team.map((u) => (
                            <tr key={u.id}>
                              <td className="p-md font-semibold text-on-surface">
                                {u.name}
                              </td>
                              <td className="p-md text-body-sm text-on-surface-variant">
                                {u.email}
                              </td>
                              <td className="p-md">
                                <label
                                  className="sr-only"
                                  htmlFor={`role-d-${u.id}`}
                                >
                                  Rôle de {u.name}
                                </label>
                                <select
                                  id={`role-d-${u.id}`}
                                  value={u.role}
                                  disabled={teamBusy || !online}
                                  onChange={(e) =>
                                    updateTeam(u, { role: e.target.value })
                                  }
                                  className="min-h-[38px] px-sm rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-sm"
                                >
                                  <option value="STAFF">Personnel</option>
                                  <option value="MANAGER">Gérant</option>
                                </select>
                              </td>
                              <td className="p-md">
                                <span
                                  className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-body text-label-sm ${
                                    u.isActive
                                      ? "bg-success-container text-on-success-container"
                                      : "bg-error-container text-on-error-container"
                                  }`}
                                >
                                  <Icon
                                    name={u.isActive ? "check_circle" : "block"}
                                    className="text-[15px]"
                                  />
                                  <span>
                                    {u.isActive ? "Actif" : "Désactivé"}
                                  </span>
                                </span>
                              </td>
                              <td className="p-md text-right">
                                <button
                                  type="button"
                                  disabled={teamBusy || !online}
                                  onClick={() =>
                                    updateTeam(u, { isActive: !u.isActive })
                                  }
                                  className="min-h-[38px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm hover:border-primary disabled:opacity-50"
                                >
                                  {u.isActive ? "Désactiver" : "Réactiver"}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
