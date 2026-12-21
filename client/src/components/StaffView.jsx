import React, { useMemo, useState } from "react";
import {
  categoryLabel,
  formatCountdown,
  money,
  NEXT_ORDER_STATUS,
  orderItemsSummary,
} from "../lib/format.js";
import {
  AlertBanner,
  DishImage,
  EmptyState,
  Icon,
  LoadingSkeleton,
  StatusBadge,
} from "./UiPrimitives.jsx";

function staffActionMeta(status) {
  if (status === "En attente") {
    return {
      label: "Démarrer la préparation",
      shortLabel: "Préparer",
      icon: "skillet",
      btnClass: "bg-primary text-on-primary hover:bg-primary-container",
    };
  }
  if (status === "En préparation") {
    return {
      label: "Marquer prête au comptoir (30 min)",
      shortLabel: "Marquer prête",
      icon: "notifications_active",
      btnClass: "bg-secondary text-on-secondary hover:opacity-90",
    };
  }
  if (status === "Prête") {
    return {
      label: "Confirmer retrait & paiement",
      shortLabel: "Remise & payée",
      icon: "check_circle",
      btnClass: "bg-primary text-on-primary hover:bg-primary-container",
    };
  }
  return null;
}

export default function StaffView({
  displayName,
  online,
  onLogout,
  staffTab,
  setStaffTab,
  orders,
  ordersLoading,
  ordersError,
  onRetryOrders,
  products,
  productsLoading,
  productsError,
  onRetryProducts,
  selectedOrderId,
  setSelectedOrderId,
  onChangeStatus,
  onSetAvailability,
  busy,
}) {
  const [filter, setFilter] = useState("Toutes");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState("board");
  const [dishQuery, setDishQuery] = useState("");

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return orders.filter((o) => {
      if (filter !== "Toutes" && o.status !== filter) return false;
      if (!q) return true;
      return `${o.displayId} ${o.student}`.toLocaleLowerCase("fr").includes(q);
    });
  }, [orders, filter, query]);

  const waitingOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === "En attente"),
    [filteredOrders],
  );
  const preparingOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === "En préparation"),
    [filteredOrders],
  );
  const readyOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === "Prête"),
    [filteredOrders],
  );

  const allReadyOrders = useMemo(
    () => orders.filter((o) => o.status === "Prête"),
    [orders],
  );
  const readyExpectedTotal = useMemo(
    () => allReadyOrders.reduce((sum, o) => sum + Number(o.total || 0), 0),
    [allReadyOrders],
  );

  const chosenOrder = useMemo(
    () =>
      filteredOrders.find((o) => o.id === selectedOrderId) ||
      filteredOrders[0] ||
      null,
    [filteredOrders, selectedOrderId],
  );

  const publishedDishes = useMemo(() => {
    const q = dishQuery.trim().toLocaleLowerCase("fr");
    return products.filter((p) => {
      if (!p.published) return false;
      if (!q) return true;
      return `${p.name} ${p.desc} ${p.cat}`.toLocaleLowerCase("fr").includes(q);
    });
  }, [products, dishQuery]);

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-page-mobile lg:px-page-desktop py-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-sm min-w-0">
            <div className="w-[40px] h-[40px] rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Icon name="point_of_sale" className="text-[22px]" />
            </div>
            <div className="min-w-0">
              <span className="font-headline text-title-md lg:text-title-lg text-on-surface block truncate">
                Chez Mr Raoul · Comptoir STAFF
              </span>
              <span className="font-body text-body-sm text-on-surface-variant block truncate">
                {displayName} · Traitement des commandes
              </span>
            </div>
          </div>

          <div className="flex items-center gap-sm shrink-0">
            <span className="hidden sm:inline-flex px-sm py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-primary font-body text-label-sm">
              Personnel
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
            message="Les changements de statut des commandes et disponibilités nécessitent une connexion."
          />
        )}

        {/* Sub-nav + Desktop View Switch */}
        <div className="flex flex-wrap items-center justify-between gap-md">
          <nav
            aria-label="Espaces personnel"
            className="flex items-center gap-xs overflow-x-auto pb-xs sm:pb-0 max-w-full"
          >
            {[
              {
                id: "Commandes",
                label: "Commandes",
                icon: "receipt_long",
                count: orders.length,
              },
              {
                id: "Caisse",
                label: "Caisse",
                icon: "payments",
                count: allReadyOrders.length,
              },
              {
                id: "Disponibilité",
                label: "Disponibilité",
                icon: "restaurant_menu",
              },
            ].map((tab) => {
              const active = staffTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStaffTab(tab.id)}
                  className={`shrink-0 min-h-[44px] px-md py-xs rounded-full font-body text-label-md inline-flex items-center gap-xs ${
                    active
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary"
                  }`}
                >
                  <Icon name={tab.icon} className="text-[18px]" />
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && tab.count > 0 && (
                    <span
                      className={`px-xs py-0.5 rounded-full font-mono text-[11px] tabular-nums ${
                        active
                          ? "bg-on-primary/20 text-on-primary"
                          : "bg-surface-container text-on-surface"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {staffTab === "Commandes" && (
            <div className="flex items-center gap-sm">
              <div
                className="hidden lg:flex p-xs rounded-full bg-surface-container-low border border-outline-variant items-center"
                role="group"
                aria-label="Mode d’affichage"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "board"}
                  onClick={() => setViewMode("board")}
                  className={`min-h-[36px] px-md py-xs rounded-full font-body text-label-sm ${
                    viewMode === "board"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Colonnes
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                  className={`min-h-[36px] px-md py-xs rounded-full font-body text-label-sm ${
                    viewMode === "table"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Tableau
                </button>
              </div>
              <button
                type="button"
                onClick={onRetryOrders}
                className="min-h-[44px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm inline-flex items-center gap-xs hover:border-primary"
              >
                <Icon name="refresh" className="text-[18px]" />
                <span>Actualiser</span>
              </button>
            </div>
          )}
        </div>

        {/* TAB 1: COMMANDES */}
        {staffTab === "Commandes" && (
          <section className="flex flex-col gap-md">
            {/* Filters & Search */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-sm">
              <div
                className="flex items-center gap-xs overflow-x-auto pb-xs md:pb-0"
                role="group"
                aria-label="Filtrer les commandes par statut"
              >
                {["Toutes", "En attente", "En préparation", "Prête"].map(
                  (s) => {
                    const active = filter === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilter(s)}
                        className={`shrink-0 min-h-[40px] px-md py-xs rounded-full font-body text-label-md ${
                          active
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container-lowest border border-outline-variant text-on-surface hover:border-primary"
                        }`}
                      >
                        {s === "Prête" ? "Prêtes" : s}
                      </button>
                    );
                  },
                )}
              </div>

              <div className="relative w-full md:w-[290px] flex items-center shrink-0">
                <label htmlFor="staff-order-search" className="sr-only">
                  Rechercher une commande par numéro ou nom
                </label>
                <Icon
                  name="search"
                  className="text-[20px] text-outline absolute left-md pointer-events-none"
                />
                <input
                  id="staff-order-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Numéro ou nom de l’étudiant…"
                  className="w-full min-h-[44px] pl-11 pr-md py-sm rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
            </div>

            {ordersLoading && !orders.length ? (
              <LoadingSkeleton count={3} variant="rows" />
            ) : ordersError && !orders.length ? (
              <AlertBanner
                tone="error"
                title="Impossible de mettre à jour la file"
                message={ordersError}
                onRetry={onRetryOrders}
              />
            ) : orders.length === 0 ? (
              <EmptyState
                icon="inbox"
                title="Aucune commande à traiter"
                description="Les nouvelles commandes des étudiants apparaîtront ici automatiquement."
                actionLabel="Actualiser la file"
                onAction={onRetryOrders}
              />
            ) : filteredOrders.length === 0 ? (
              <EmptyState
                icon="search_off"
                title="Aucune commande correspondante"
                description="Aucune commande ne correspond aux filtres sélectionnés."
                actionLabel="Afficher toutes les commandes"
                onAction={() => {
                  setFilter("Toutes");
                  setQuery("");
                }}
              />
            ) : (
              <>
                {/* Mobile Touch Cards (< lg) */}
                <div className="flex flex-col gap-md lg:hidden">
                  {filteredOrders.map((order) => {
                    const action = staffActionMeta(order.status);
                    return (
                      <article
                        key={order.id}
                        className="bg-surface-container-lowest border border-outline-variant rounded-lg p-md shadow-card flex flex-col gap-md"
                      >
                        <div className="flex items-start justify-between gap-sm">
                          <div>
                            <span className="font-mono text-headline-sm text-on-surface tabular-nums">
                              #{order.displayId}
                            </span>
                            <span className="font-body text-body-sm text-on-surface-variant block">
                              {order.student || "Étudiant"} · {order.time}
                            </span>
                          </div>
                          <StatusBadge status={order.status} />
                        </div>

                        {order.status === "Prête" &&
                          order.remaining !== null && (
                            <div className="p-sm rounded-md bg-success-container text-on-success-container flex items-center justify-between gap-sm">
                              <span className="font-body text-label-sm">
                                Délai de retrait
                              </span>
                              <span className="font-mono text-title-md tabular-nums">
                                {formatCountdown(order.remaining)}
                              </span>
                            </div>
                          )}

                        <p className="font-body text-body-md text-on-surface border-y border-outline-variant py-sm">
                          {orderItemsSummary(order, products) || "Articles"}
                        </p>

                        <div className="flex items-center justify-between gap-sm">
                          <span className="font-body text-body-sm text-on-surface-variant">
                            À encaisser au comptoir
                          </span>
                          <span className="font-mono text-title-lg text-primary tabular-nums">
                            {money(order.total)}
                          </span>
                        </div>

                        {action && NEXT_ORDER_STATUS[order.status] && (
                          <button
                            type="button"
                            disabled={busy || !online}
                            onClick={() => onChangeStatus(order)}
                            className={`w-full min-h-[48px] px-md py-sm rounded-full font-body text-label-lg inline-flex items-center justify-center gap-xs disabled:opacity-50 ${action.btnClass}`}
                          >
                            <Icon name={action.icon} className="text-[20px]" />
                            <span>{action.label}</span>
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>

                {/* Desktop Columns Board View */}
                {viewMode === "board" && (
                  <div className="hidden lg:grid lg:grid-cols-3 gap-lg items-start">
                    {[
                      {
                        title: "En attente",
                        icon: "schedule",
                        iconColor: "text-info",
                        badgeClass: "bg-info-container text-on-info-container",
                        list: waitingOrders,
                      },
                      {
                        title: "En préparation",
                        icon: "skillet",
                        iconColor: "text-warning",
                        badgeClass:
                          "bg-warning-container text-on-warning-container",
                        list: preparingOrders,
                      },
                      {
                        title: "Prête au comptoir",
                        icon: "check_circle",
                        iconColor: "text-success",
                        badgeClass:
                          "bg-success-container text-on-success-container",
                        list: readyOrders,
                      },
                    ].map((col) => (
                      <section
                        key={col.title}
                        className="bg-surface-container-low border border-outline-variant/60 rounded-lg p-md flex flex-col gap-md"
                      >
                        <div className="flex items-center justify-between gap-sm">
                          <h2 className="font-headline text-title-md text-on-surface flex items-center gap-xs">
                            <Icon
                              name={col.icon}
                              className={`text-[20px] ${col.iconColor}`}
                            />
                            <span>{col.title}</span>
                          </h2>
                          <span
                            className={`px-sm py-0.5 rounded-full font-mono text-label-sm tabular-nums ${col.badgeClass}`}
                          >
                            {col.list.length}
                          </span>
                        </div>

                        {col.list.length === 0 ? (
                          <p className="font-body text-body-sm text-outline py-md text-center">
                            Aucune commande
                          </p>
                        ) : (
                          <div className="flex flex-col gap-sm">
                            {col.list.map((order) => {
                              const action = staffActionMeta(order.status);
                              return (
                                <article
                                  key={order.id}
                                  className="bg-surface-container-lowest border border-outline-variant rounded-lg p-md shadow-card flex flex-col gap-sm"
                                >
                                  <div className="flex items-start justify-between gap-sm">
                                    <div>
                                      <span className="font-mono text-title-md text-on-surface tabular-nums block">
                                        #{order.displayId}
                                      </span>
                                      <span className="font-body text-body-sm text-on-surface-variant block">
                                        {order.student || "Étudiant"}
                                      </span>
                                    </div>
                                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                                      {order.time}
                                    </span>
                                  </div>

                                  {order.status === "Prête" &&
                                    order.remaining !== null && (
                                      <div className="px-sm py-xs rounded-md bg-success-container text-on-success-container flex items-center justify-between font-body text-label-sm">
                                        <span>Retrait</span>
                                        <span className="font-mono tabular-nums">
                                          {formatCountdown(order.remaining)}
                                        </span>
                                      </div>
                                    )}

                                  <p className="font-body text-body-md text-on-surface">
                                    {orderItemsSummary(order, products) ||
                                      "Articles"}
                                  </p>

                                  <div className="flex items-center justify-between gap-sm pt-xs border-t border-outline-variant">
                                    <span className="font-mono text-label-md text-primary tabular-nums">
                                      {money(order.total)}
                                    </span>
                                    {action && (
                                      <button
                                        type="button"
                                        disabled={busy || !online}
                                        onClick={() => onChangeStatus(order)}
                                        className={`min-h-[38px] px-md py-xs rounded-full font-body text-label-sm disabled:opacity-50 ${action.btnClass}`}
                                      >
                                        {action.shortLabel}
                                      </button>
                                    )}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                )}

                {/* Desktop Table + Detail Split View */}
                {viewMode === "table" && (
                  <div className="hidden lg:grid lg:grid-cols-12 gap-lg items-start">
                    <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-surface-container-low border-b border-outline-variant font-body text-label-sm text-on-surface-variant">
                          <tr>
                            <th className="p-md">Commande</th>
                            <th className="p-md">Étudiant</th>
                            <th className="p-md">Statut</th>
                            <th className="p-md text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant font-body text-body-md">
                          {filteredOrders.map((order) => {
                            const isChosen = chosenOrder?.id === order.id;
                            return (
                              <tr
                                key={order.id}
                                tabIndex={0}
                                onClick={() => setSelectedOrderId(order.id)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    setSelectedOrderId(order.id);
                                  }
                                }}
                                className={`cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${
                                  isChosen
                                    ? "bg-secondary-container/70"
                                    : "hover:bg-surface-container-low"
                                }`}
                              >
                                <td className="p-md">
                                  <span className="font-mono font-semibold text-on-surface tabular-nums block">
                                    #{order.displayId}
                                  </span>
                                  <span className="font-body text-body-sm text-on-surface-variant">
                                    {order.time}
                                  </span>
                                </td>
                                <td className="p-md">{order.student || "—"}</td>
                                <td className="p-md">
                                  <StatusBadge status={order.status} />
                                </td>
                                <td className="p-md text-right font-mono text-primary tabular-nums">
                                  {money(order.total)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {chosenOrder && (
                      <aside className="lg:col-span-5 sticky top-[88px] bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card flex flex-col gap-md">
                        <div className="flex items-start justify-between gap-sm">
                          <div>
                            <span className="font-mono text-headline-sm text-primary tabular-nums block">
                              #{chosenOrder.displayId}
                            </span>
                            <h2 className="font-headline text-title-lg text-on-surface">
                              {chosenOrder.student || "Étudiant"}
                            </h2>
                            <span className="font-body text-body-sm text-on-surface-variant">
                              Commandée à {chosenOrder.time}
                            </span>
                          </div>
                          <StatusBadge status={chosenOrder.status} />
                        </div>

                        <div className="border-y border-outline-variant py-sm flex flex-col gap-xs">
                          <span className="font-body text-label-sm text-on-surface-variant">
                            Détail des produits
                          </span>
                          {(chosenOrder.items || []).map(([dishId, qty]) => {
                            const dish = products.find((p) => p.id === dishId);
                            return (
                              <div
                                key={dishId}
                                className="flex items-center justify-between gap-sm font-body text-body-md"
                              >
                                <span>
                                  {qty}× {dish?.name || "Plat"}
                                </span>
                                <span className="font-mono text-on-surface tabular-nums">
                                  {money((dish?.price || 0) * qty)}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="font-body text-label-md text-on-surface-variant">
                            Montant attendu au comptoir
                          </span>
                          <span className="font-mono text-headline-sm text-primary tabular-nums">
                            {money(chosenOrder.total)}
                          </span>
                        </div>

                        {chosenOrder.status === "Prête" &&
                          chosenOrder.remaining !== null && (
                            <div className="p-sm rounded-md bg-success-container text-on-success-container flex items-center justify-between">
                              <span className="font-body text-label-sm">
                                Délai de retrait
                              </span>
                              <span className="font-mono text-title-md tabular-nums">
                                {formatCountdown(chosenOrder.remaining)}
                              </span>
                            </div>
                          )}

                        {staffActionMeta(chosenOrder.status) && (
                          <button
                            type="button"
                            disabled={busy || !online}
                            onClick={() => onChangeStatus(chosenOrder)}
                            className={`w-full min-h-[48px] px-lg py-sm rounded-full font-body text-label-lg inline-flex items-center justify-center gap-xs disabled:opacity-50 ${
                              staffActionMeta(chosenOrder.status).btnClass
                            }`}
                          >
                            <Icon
                              name={staffActionMeta(chosenOrder.status).icon}
                              className="text-[20px]"
                            />
                            <span>
                              {staffActionMeta(chosenOrder.status).label}
                            </span>
                          </button>
                        )}
                      </aside>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* TAB 2: CAISSE */}
        {staffTab === "Caisse" && (
          <section className="flex flex-col gap-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
              <div>
                <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                  Écran de caisse
                </h1>
                <p className="font-body text-body-md text-on-surface-variant mt-xs">
                  Confirme la remise du plateau et l’encaissement au comptoir.
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg px-md py-sm flex items-center gap-md">
                <div>
                  <span className="font-body text-label-sm text-on-surface-variant block">
                    Prêtes à encaisser ({allReadyOrders.length})
                  </span>
                  <span className="font-mono text-title-lg text-primary tabular-nums">
                    {money(readyExpectedTotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onRetryOrders}
                  aria-label="Actualiser la caisse"
                  className="w-[40px] h-[40px] rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <Icon name="refresh" className="text-[18px]" />
                </button>
              </div>
            </div>

            {allReadyOrders.length === 0 ? (
              <EmptyState
                icon="payments"
                title="Aucune commande prête à encaisser"
                description="Dès qu’une commande passe au statut « Prête au comptoir », elle apparaît ici pour l’encaissement."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                {allReadyOrders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card flex flex-col gap-md"
                  >
                    <div className="flex items-start justify-between gap-sm">
                      <div>
                        <span className="font-mono text-label-md text-on-surface-variant tabular-nums">
                          #{order.displayId}
                        </span>
                        <h2 className="font-headline text-title-lg text-on-surface">
                          {order.student || "Étudiant"}
                        </h2>
                      </div>
                      <span className="font-mono text-headline-sm text-primary tabular-nums">
                        {money(order.total)}
                      </span>
                    </div>

                    {order.remaining !== null && (
                      <div className="p-sm rounded-md bg-success-container text-on-success-container flex items-center justify-between text-label-sm">
                        <span>Délai restant pour le retrait</span>
                        <span className="font-mono tabular-nums">
                          {formatCountdown(order.remaining)}
                        </span>
                      </div>
                    )}

                    <p className="font-body text-body-md text-on-surface-variant">
                      {orderItemsSummary(order, products) || "Articles"}
                    </p>

                    <button
                      type="button"
                      disabled={busy || !online}
                      onClick={() => onChangeStatus(order)}
                      className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50"
                    >
                      Confirmer remise et paiement ({money(order.total)})
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: DISPONIBILITÉ */}
        {staffTab === "Disponibilité" && (
          <section className="flex flex-col gap-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
              <div>
                <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                  Disponibilité des plats
                </h1>
                <p className="font-body text-body-md text-on-surface-variant mt-xs">
                  Marque immédiatement un plat épuisé pour le retirer du menu
                  étudiant.
                </p>
              </div>
              <div className="relative w-full sm:w-[260px] flex items-center">
                <label htmlFor="staff-dish-search" className="sr-only">
                  Rechercher un plat
                </label>
                <Icon
                  name="search"
                  className="text-[20px] text-outline absolute left-md pointer-events-none"
                />
                <input
                  id="staff-dish-search"
                  type="search"
                  value={dishQuery}
                  onChange={(e) => setDishQuery(e.target.value)}
                  placeholder="Rechercher un plat…"
                  className="w-full min-h-[44px] pl-11 pr-md py-sm rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
            </div>

            {productsLoading && !products.length ? (
              <LoadingSkeleton count={4} variant="rows" />
            ) : productsError && !products.length ? (
              <AlertBanner
                tone="error"
                title="Impossible de charger les plats"
                message={productsError}
                onRetry={onRetryProducts}
              />
            ) : publishedDishes.length === 0 ? (
              <EmptyState
                icon="restaurant_menu"
                title="Aucun plat publié"
                description={
                  dishQuery
                    ? "Aucun plat ne correspond à ta recherche."
                    : "Aucun plat n’est actuellement publié sur le menu."
                }
                actionLabel={dishQuery ? "Effacer la recherche" : undefined}
                onAction={dishQuery ? () => setDishQuery("") : undefined}
              />
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="flex flex-col gap-sm md:hidden">
                  {publishedDishes.map((dish) => (
                    <article
                      key={dish.id}
                      className="bg-surface-container-lowest border border-outline-variant rounded-lg p-md flex flex-col gap-sm"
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
                      <button
                        type="button"
                        disabled={busy || !online}
                        onClick={() => onSetAvailability(dish, !dish.available)}
                        className="w-full min-h-[44px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-md hover:border-primary disabled:opacity-50"
                      >
                        {dish.available
                          ? "Marquer épuisé"
                          : "Remettre disponible"}
                      </button>
                    </article>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-card">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-surface-container-low border-b border-outline-variant font-body text-label-sm text-on-surface-variant">
                      <tr>
                        <th className="p-md">Plat</th>
                        <th className="p-md">Prix</th>
                        <th className="p-md">Disponibilité</th>
                        <th className="p-md text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-md">
                      {publishedDishes.map((dish) => (
                        <tr key={dish.id}>
                          <td className="p-md">
                            <div className="flex items-center gap-sm">
                              <div className="w-[44px] h-[44px] rounded-sm overflow-hidden bg-surface-container shrink-0">
                                <DishImage
                                  src={dish.imageUrl}
                                  alt={dish.name}
                                  compact
                                />
                              </div>
                              <div>
                                <span className="font-body text-title-md text-on-surface block">
                                  {dish.name}
                                </span>
                                <span className="font-body text-body-sm text-on-surface-variant block">
                                  {categoryLabel(dish.cat)}
                                  {dish.desc ? ` · ${dish.desc}` : ""}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="p-md font-mono text-primary tabular-nums">
                            {money(dish.price)}
                          </td>
                          <td className="p-md">
                            <span
                              className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-body text-label-sm ${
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
                          </td>
                          <td className="p-md text-right">
                            <button
                              type="button"
                              disabled={busy || !online}
                              onClick={() =>
                                onSetAvailability(dish, !dish.available)
                              }
                              className="min-h-[40px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm hover:border-primary disabled:opacity-50"
                            >
                              {dish.available
                                ? "Marquer épuisé"
                                : "Remettre disponible"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
