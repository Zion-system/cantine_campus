import React, { useEffect, useMemo, useState } from "react";
import {
  categoryLabel,
  formatCountdown,
  getDishCategories,
  money,
  orderItemsSummary,
} from "../lib/format.js";
import {
  AlertBanner,
  ConfirmModal,
  DishImage,
  EmptyState,
  Icon,
  LoadingSkeleton,
  StatusBadge,
} from "./UiPrimitives.jsx";

export default function StudentView({
  displayName,
  profileLabel = 'Étudiant',
  online,
  menuUpdatedAt,
  menuStale,
  matricule = '',
  studentVerificationStatus = 'NOT_SUBMITTED',
  matriculeReviewNote = '',
  onSubmitMatricule = async () => false,
  matriculeSubmitting = false,
  matriculeError = '',
  publicMode = false,
  onOpenAuth,
  onLogout,
  studentTab,
  setStudentTab,
  products,
  productsLoading,
  productsError,
  onRetryProducts,
  orders,
  ordersLoading,
  ordersError,
  onRetryOrders,
  cart,
  onAddCart,
  onPlaceOrder,
  onCancelOrder,
  onRequestNotif,
  confirmation,
  setConfirmation,
  busy,
}) {
  const [category, setCategory] = useState("Tous");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailQty, setDetailQty] = useState(1);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [matriculeInput, setMatriculeInput] = useState(matricule);
  const isStudentProfile = profileLabel === 'Étudiant';
  const matriculeOrderBlocked = !publicMode && isStudentProfile && ['NOT_SUBMITTED', 'CORRECTION_REQUIRED', 'RESUBMITTED'].includes(studentVerificationStatus);
  useEffect(() => setMatriculeInput(matricule), [matricule]);

  const publishedDishes = useMemo(
    () => products.filter((p) => p.published && p.available),
    [products],
  );
  const categories = useMemo(
    () => getDishCategories(publishedDishes),
    [publishedDishes],
  );

  useEffect(() => {
    if (!categories.includes(category)) setCategory("Tous");
  }, [categories, category]);

  useEffect(() => {
    if (!detail) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setDetail(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detail]);

  const visibleDishes = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("fr");
    return publishedDishes.filter((p) => {
      if (category !== "Tous" && p.cat !== category) return false;
      if (!q) return true;
      return `${p.name} ${p.desc} ${p.cat}`.toLocaleLowerCase("fr").includes(q);
    });
  }, [publishedDishes, category, search]);

  const cartEntries = useMemo(
    () =>
      Object.entries(cart)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => ({
          id,
          qty,
          dish: products.find((p) => p.id === id),
        }))
        .filter((item) => Boolean(item.dish)),
    [cart, products],
  );

  const cartQuantity = cartEntries.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cartEntries.reduce(
    (sum, item) => sum + item.dish.price * item.qty,
    0,
  );

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) => !["Annulée", "Récupérée et payée"].includes(o.status),
      ),
    [orders],
  );
  const historyOrders = useMemo(
    () =>
      orders.filter((o) =>
        ["Annulée", "Récupérée et payée"].includes(o.status),
      ),
    [orders],
  );
  const readyOrders = useMemo(
    () => orders.filter((o) => o.status === "Prête"),
    [orders],
  );

  const activeTab =
    studentTab === "Panier" ||
    studentTab === "Menu" ||
    studentTab === "Commandes" ||
    studentTab === "Alertes"
      ? studentTab
      : "Menu";

  function openTab(tab) {
    if (publicMode && !["Menu", "Panier"].includes(tab)) {
      onOpenAuth();
      return;
    }
    setStudentTab(tab);
    if (tab !== "Panier" && tab !== "Menu") setConfirmation(null);
  }

  function clearFilters() {
    setSearch("");
    setCategory("Tous");
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    const ok = await onCancelOrder(cancelTarget);
    if (ok) setCancelTarget(null);
  }

  const cartCard = (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card flex flex-col gap-md">
      <div className="flex items-center justify-between border-b border-outline-variant pb-sm">
        <h2 className="font-headline text-headline-sm text-on-surface">
          Ton panier
        </h2>
        <span
          className="px-sm py-xs rounded-full bg-secondary text-on-secondary font-mono text-label-sm tabular-nums"
          aria-label={`${cartQuantity} article${cartQuantity > 1 ? "s" : ""} dans le panier`}
        >
          {cartQuantity}
        </span>
      </div>

      {confirmation ? (
        <div className="bg-surface-container-low border border-primary rounded-lg p-lg flex flex-col items-center text-center gap-md">
          <div className="w-[56px] h-[56px] rounded-full bg-success-container text-on-success-container flex items-center justify-center">
            <Icon name="check_circle" className="text-[28px]" />
          </div>
          <div>
            <span className="font-body text-label-sm text-primary uppercase tracking-wide">
              Commande enregistrée
            </span>
            <h3 className="font-mono text-headline-lg text-on-surface tabular-nums mt-xs">
              #{confirmation.displayId}
            </h3>
            <p className="font-body text-body-md text-on-surface-variant mt-xs">
              À régler au comptoir :{" "}
              <strong className="font-mono text-on-surface tabular-nums">
                {money(confirmation.total)}
              </strong>
            </p>
          </div>
          <div className="w-full p-sm rounded-md bg-info-container text-on-info-container flex items-start gap-xs text-left font-body text-body-sm">
            <Icon name="schedule" className="text-[18px] shrink-0 mt-0.5" />
            <span>
              Présente ce numéro au comptoir dès qu’elle est prête. Le délai de
              30 minutes démarre au statut « Prête ».
            </span>
          </div>
          <div className="w-full flex flex-col gap-sm">
            <button
              type="button"
              onClick={() => openTab("Commandes")}
              className="w-full min-h-[44px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-md hover:bg-primary-container"
            >
              Suivre ma commande
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                openTab("Menu");
              }}
              className="w-full min-h-[44px] px-lg py-sm rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-label-md hover:bg-surface-container"
            >
              Retour au menu
            </button>
          </div>
        </div>
      ) : cartEntries.length === 0 ? (
        <div className="py-lg text-center flex flex-col items-center gap-sm">
          <div className="w-[48px] h-[48px] rounded-full bg-surface-container-low text-outline flex items-center justify-center">
            <Icon name="shopping_basket" className="text-[26px]" />
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Ton panier est vide. Ajoute un plat depuis le menu du jour.
          </p>
          <button
            type="button"
            onClick={() => openTab("Menu")}
            className="lg:hidden min-h-[44px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-md"
          >
            Retourner au menu
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-sm">
            {cartEntries.map(({ id, qty, dish }) => (
              <div
                key={id}
                className="flex items-center justify-between gap-sm py-xs border-b border-outline-variant/60 last:border-b-0"
              >
                <div className="min-w-0">
                  <span className="font-body text-body-md font-semibold text-on-surface block truncate">
                    {dish.name}
                  </span>
                  <span className="font-mono text-body-sm text-primary tabular-nums">
                    {money(dish.price * qty)}
                  </span>
                </div>
                <div className="flex items-center gap-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => onAddCart(id, -1)}
                    aria-label={
                      qty === 1
                        ? `Retirer ${dish.name} du panier`
                        : `Diminuer la quantité de ${dish.name}`
                    }
                    className="w-[36px] h-[36px] rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container"
                  >
                    <Icon
                      name={qty === 1 ? "delete" : "remove"}
                      className="text-[18px]"
                    />
                  </button>
                  <span className="font-mono text-label-md w-[24px] text-center tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAddCart(id, 1)}
                    aria-label={`Augmenter la quantité de ${dish.name}`}
                    className="w-[36px] h-[36px] rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container"
                  >
                    <Icon name="add" className="text-[18px]" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-md border-t border-outline-variant flex flex-col gap-md">
            {!publicMode && (
              <div className="flex items-center gap-xs font-body text-body-sm text-on-surface-variant">
                <Icon name="person" className="text-[18px] shrink-0" />
                <span className="truncate">
                  Commande au nom de{" "}
                  <strong className="text-on-surface">{displayName}</strong>
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-sm">
              <span className="font-body text-body-md text-on-surface-variant">
                Total à payer
              </span>
              <span className="font-mono text-headline-sm text-primary tabular-nums">
                {money(cartTotal)}
              </span>
            </div>

            <div className="p-sm rounded-md bg-info-container text-on-info-container flex items-center gap-xs font-body text-body-sm">
              <Icon name="storefront" className="text-[18px] shrink-0" />
              <span>À régler au comptoir lors du retrait</span>
            </div>

            {!online && (
              <p className="font-body text-body-sm text-error" role="status">
                Connexion Internet requise pour envoyer la commande. Rien ne sera envoyé ni enregistré hors connexion.
              </p>
            )}
            <button
              type="button"
              disabled={!cartQuantity || busy || matriculeOrderBlocked}
              onClick={onPlaceOrder}
              className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy
                ? "Envoi de la commande…"
                : publicMode
                  ? "Se connecter pour commander"
                  : "Confirmer la commande"}
            </button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col pb-[88px] lg:pb-0">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-page-mobile lg:px-page-desktop py-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-md">
          <div className="flex items-center gap-lg min-w-0">
            <div className="flex items-center gap-sm min-w-0">
              <img
                src="/pwa-icon-192.png"
                alt=""
                className="w-[40px] h-[40px] object-contain shrink-0"
              />
              <div className="min-w-0">
                <span className="font-headline text-title-md lg:text-title-lg text-on-surface block truncate">
                  Chez Mr Raoul
                </span>
                <span className="font-body text-body-sm text-on-surface-variant block truncate lg:hidden">
                  {publicMode ? "Menu public" : `Bonjour ${displayName} · ${profileLabel}`}
                </span>
              </div>
            </div>

            {/* Desktop Nav */}
            <nav
              aria-label={`Navigation ${profileLabel.toLowerCase()}`}
              className="hidden lg:flex items-center gap-xs"
            >
              {(publicMode
                ? [{ id: "Menu", label: "Menu du jour" }]
                : [
                    { id: "Menu", label: "Menu du jour" },
                    {
                      id: "Commandes",
                      label: "Mes commandes",
                      count: activeOrders.length,
                    },
                    {
                      id: "Alertes",
                      label: "Alertes",
                      dot: readyOrders.length > 0,
                    },
                  ]
              ).map((tab) => {
                const isCurrent =
                  activeTab === tab.id ||
                  (tab.id === "Menu" && activeTab === "Panier");
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => openTab(tab.id)}
                    className={`min-h-[40px] px-md py-xs rounded-full font-body text-label-md inline-flex items-center gap-xs ${
                      isCurrent
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span
                        className={`px-xs py-0.5 rounded-full font-mono text-[11px] tabular-nums ${
                          isCurrent
                            ? "bg-on-primary/20 text-on-primary"
                            : "bg-secondary text-on-secondary"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                    {tab.dot && (
                      <span
                        className="w-[8px] h-[8px] rounded-full bg-secondary"
                        aria-label="Commande prête"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-sm shrink-0">
            {!publicMode && (
              <div className="hidden lg:flex items-center gap-xs font-body text-body-sm text-on-surface-variant">
                <span>{displayName}</span>
                <span className="px-sm py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-primary font-body text-label-sm">
                  {profileLabel}
                </span>
              </div>
            )}
            {publicMode ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[40px] px-md py-xs rounded-full bg-primary text-on-primary font-body text-label-sm"
              >
                Se connecter
              </button>
            ) : (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Déconnexion"
                className="min-h-[40px] px-sm lg:px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm inline-flex items-center gap-xs hover:border-primary"
              >
                <Icon name="logout" className="text-[18px]" />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-page-mobile lg:px-page-desktop py-md lg:py-lg flex flex-col gap-lg">
        {(!online || menuStale) && (
          <AlertBanner
            tone="warning"
            title={
              menuUpdatedAt
                ? online
                  ? "Menu précédent conservé"
                  : "Menu consulté hors connexion"
                : "Connexion Internet indisponible"
            }
            message={
              menuUpdatedAt
                ? `Ce menu peut être ancien. Dernière mise à jour : ${new Date(menuUpdatedAt).toLocaleString("fr-FR")}. Les commandes nécessitent une connexion Internet.`
                : "Le menu n’est pas encore disponible hors connexion. Reconnecte-toi pour le charger."
            }
          />
        )}

        {!publicMode && isStudentProfile && studentVerificationStatus !== 'VERIFIED' && (
          <section className={`rounded-lg border p-md ${matriculeOrderBlocked ? 'bg-warning-container border-warning/30 text-on-warning-container' : 'bg-info-container border-info/30 text-on-info-container'}`} aria-live="polite">
            <div className="flex items-start gap-sm">
              <Icon name="badge" className="text-[20px] shrink-0" />
              <div className="flex-1 min-w-0">
                <h2 className="font-body text-label-md">
                  {studentVerificationStatus === 'NOT_SUBMITTED' ? 'Renseigne ton matricule étudiant' :
                    studentVerificationStatus === 'CORRECTION_REQUIRED' ? 'Corrige ton matricule' :
                    studentVerificationStatus === 'RESUBMITTED' ? 'Matricule corrigé · en attente de validation' :
                    'Matricule en cours de vérification'}
                </h2>
                <p className="font-body text-body-sm mt-xs">
                  {studentVerificationStatus === 'NOT_SUBMITTED' ? 'Saisis ton matricule pour envoyer ta première demande. Tu pourras commander pendant sa vérification.' :
                    studentVerificationStatus === 'CORRECTION_REQUIRED' ? (matriculeReviewNote || 'Une correction est demandée. Après l’envoi du nouveau matricule, tes commandes resteront bloquées jusqu’à validation.') :
                    studentVerificationStatus === 'RESUBMITTED' ? 'Tes nouvelles commandes sont bloquées jusqu’à la confirmation de l’administrateur.' :
                    'Ta première demande est en attente. Tu peux commander normalement.'}
                </p>
                {['NOT_SUBMITTED','CORRECTION_REQUIRED'].includes(studentVerificationStatus) && (
                  <form className="mt-sm flex flex-col sm:flex-row gap-sm" onSubmit={async event => { event.preventDefault(); await onSubmitMatricule(matriculeInput); }}>
                    <label className="sr-only" htmlFor="student-matricule">Matricule étudiant</label>
                    <input id="student-matricule" value={matriculeInput} onChange={event => setMatriculeInput(event.target.value)} required minLength={4} maxLength={40} autoComplete="off" placeholder="Ex. 2027N1198" className="min-h-[44px] flex-1 px-md rounded-md border border-outline-variant bg-surface text-on-surface" />
                    <button type="submit" disabled={!online || matriculeSubmitting} className="min-h-[44px] px-md rounded-full bg-primary text-on-primary font-body text-label-md disabled:opacity-50">{matriculeSubmitting ? 'Envoi…' : studentVerificationStatus === 'CORRECTION_REQUIRED' ? 'Envoyer la correction' : 'Envoyer mon matricule'}</button>
                  </form>
                )}
                {matriculeError && <p role="alert" className="font-body text-body-sm text-error mt-xs">{matriculeError}</p>}
              </div>
            </div>
          </section>
        )}

        {/* MENU (and Desktop persistent Cart sidebar) */}
        {(activeTab === "Menu" || activeTab === "Panier") && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
            <section
              className={`lg:col-span-8 flex flex-col gap-lg ${
                activeTab === "Panier" ? "hidden lg:flex" : "flex"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                <div>
                  <div className="flex flex-wrap items-center gap-sm">
                    <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                      Menu du jour
                    </h1>
                    <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-info-container text-on-info-container font-body text-label-sm">
                      <Icon name="storefront" className="text-[16px]" />
                      <span>Paiement au comptoir</span>
                    </span>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant mt-xs">
                    Choisis tes plats et confirme ton plateau. Règlement au
                    comptoir lors du retrait.
                  </p>
                </div>

                <div className="relative w-full sm:w-[280px] flex items-center shrink-0">
                  <label htmlFor="student-menu-search" className="sr-only">
                    Rechercher un plat
                  </label>
                  <Icon
                    name="search"
                    className="text-[20px] text-outline absolute left-md pointer-events-none"
                  />
                  <input
                    id="student-menu-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher un plat…"
                    className="w-full min-h-[44px] pl-11 pr-md py-sm rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </div>
              </div>

              {publishedDishes.length > 0 && (
                <div className="flex items-center justify-between flex-wrap gap-sm">
                  <div
                    className="flex items-center gap-xs overflow-x-auto pb-xs max-w-full"
                    role="group"
                    aria-label="Filtrer par catégorie"
                  >
                    {categories.map((cat) => {
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setCategory(cat)}
                          className={`shrink-0 min-h-[40px] px-md py-xs rounded-full font-body text-label-md ${
                            active
                              ? "bg-primary text-on-primary"
                              : "bg-surface-container-lowest border border-outline-variant text-on-surface hover:border-primary"
                          }`}
                        >
                          {cat === "Tous" ? "Tous" : categoryLabel(cat)}
                        </button>
                      );
                    })}
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {visibleDishes.length} plat
                    {visibleDishes.length > 1 ? "s" : ""} disponible
                    {visibleDishes.length > 1 ? "s" : ""}
                  </span>
                </div>
              )}

              {productsLoading && !products.length ? (
                <LoadingSkeleton count={6} variant="cards" />
              ) : productsError && !products.length ? (
                <AlertBanner
                  tone="error"
                  title="Impossible de charger le menu"
                  message={productsError}
                  onRetry={onRetryProducts}
                />
              ) : publishedDishes.length === 0 ? (
                <EmptyState
                  icon="no_meals"
                  title="Aucun plat disponible pour le moment"
                  description="Le menu du jour n’a pas encore été publié ou tous les plats sont temporairement épuisés. Reviens un peu plus tard."
                  actionLabel="Actualiser le menu"
                  onAction={onRetryProducts}
                />
              ) : visibleDishes.length === 0 ? (
                <EmptyState
                  icon="search_off"
                  title="Aucun plat trouvé"
                  description="Aucun plat ne correspond à ta recherche ou à la catégorie sélectionnée."
                  actionLabel="Effacer les filtres"
                  onAction={clearFilters}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-md items-stretch">
                  {visibleDishes.map((dish) => {
                    const inCartQty = cart[dish.id] || 0;
                    return (
                      <article
                        key={dish.id}
                        className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden flex flex-col justify-between shadow-card h-full"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setDetail(dish);
                              setDetailQty(1);
                            }}
                            aria-label={`Voir les détails de ${dish.name}`}
                            className="w-full text-left block group focus-visible:outline-none"
                          >
                            <div className="relative h-[160px] bg-surface-container overflow-hidden">
                              <DishImage
                                src={dish.imageUrl}
                                alt={dish.name}
                                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-surface-enter"
                              />
                              <span className="absolute top-sm left-sm px-sm py-0.5 rounded-full bg-surface-container-lowest/90 border border-outline-variant text-on-surface font-body text-label-sm">
                                {categoryLabel(dish.cat)}
                              </span>
                            </div>
                            <div className="p-md flex flex-col gap-xs">
                              <h2 className="font-body text-title-md text-on-surface group-hover:text-primary">
                                {dish.name}
                              </h2>
                              {dish.desc && (
                                <p className="font-body text-body-sm text-on-surface-variant line-clamp-2">
                                  {dish.desc}
                                </p>
                              )}
                            </div>
                          </button>
                        </div>

                        <div className="p-md pt-0 flex items-center justify-between gap-sm">
                          <span className="font-mono text-mono-md font-semibold text-primary tabular-nums">
                            {money(dish.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddCart(dish.id, 1)}
                            className="min-h-[44px] px-md py-xs rounded-full bg-primary text-on-primary hover:bg-primary-container font-body text-label-sm inline-flex items-center gap-xs shrink-0"
                          >
                            <Icon
                              name="add_shopping_cart"
                              className="text-[18px]"
                            />
                            <span>
                              {inCartQty > 0
                                ? `Ajouter (${inCartQty})`
                                : "Ajouter"}
                            </span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Mobile Panier Tab OR Desktop Sticky Cart */}
            <aside
              className={`lg:col-span-4 lg:sticky lg:top-[88px] ${
                activeTab === "Panier" ? "block" : "hidden lg:block"
              }`}
            >
              {cartCard}
            </aside>
          </div>
        )}

        {/* COMMANDES */}
        {activeTab === "Commandes" && (
          <section className="max-w-4xl w-full mx-auto flex flex-col gap-lg">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <div>
                <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                  Mes commandes
                </h1>
                <p className="font-body text-body-md text-on-surface-variant mt-xs">
                  Suis l’avancement de tes commandes en direct.
                </p>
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

            {ordersLoading && !orders.length ? (
              <LoadingSkeleton count={3} variant="rows" />
            ) : ordersError && !orders.length ? (
              <AlertBanner
                tone="error"
                title="Chargement des commandes impossible"
                message={ordersError}
                onRetry={onRetryOrders}
              />
            ) : orders.length === 0 ? (
              <EmptyState
                icon="receipt_long"
                title="Aucune commande pour l’instant"
                description="Choisis tes plats dans le menu du jour, confirme ton panier puis règle directement au comptoir."
                actionLabel="Voir le menu du jour"
                onAction={() => openTab("Menu")}
              />
            ) : (
              <div className="flex flex-col gap-lg">
                <div className="flex flex-col gap-md">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    Commandes en cours
                  </h2>
                  {activeOrders.length === 0 ? (
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg text-on-surface-variant font-body text-body-md">
                      Aucune commande en cours actuellement.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                      {activeOrders.map((order) => (
                        <StudentOrderCard
                          key={order.id}
                          order={order}
                          products={products}
                          busy={busy}
                          online={online}
                          onAskCancel={() => setCancelTarget(order)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {historyOrders.length > 0 && (
                  <div className="flex flex-col gap-md">
                    <h2 className="font-headline text-headline-sm text-on-surface">
                      Historique récent
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                      {historyOrders.map((order) => (
                        <StudentOrderCard
                          key={order.id}
                          order={order}
                          products={products}
                          busy={busy}
                          online={online}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ALERTES */}
        {activeTab === "Alertes" && (
          <section className="max-w-2xl w-full mx-auto flex flex-col gap-lg">
            <div>
              <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
                Alertes & notifications
              </h1>
              <p className="font-body text-body-md text-on-surface-variant mt-xs">
                Reçois une alerte dès que ta commande passe au statut « Prête au
                comptoir ».
              </p>
            </div>

            <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card flex flex-col gap-md">
              <div className="flex items-start gap-sm">
                <div className="w-[44px] h-[44px] rounded-full bg-info-container text-on-info-container flex items-center justify-center shrink-0">
                  <Icon name="notifications_active" className="text-[22px]" />
                </div>
                <div>
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Notifications Push de retrait
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant mt-xs">
                    Active les alertes sur cet appareil pour être prévenu dès
                    que ton plateau est prêt. Si les notifications ne sont pas
                    activées, l’onglet Commandes affiche l’état en direct.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRequestNotif}
                className="w-full sm:w-auto self-start min-h-[44px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-md hover:bg-primary-container"
              >
                Autoriser les notifications
              </button>
            </article>

            {readyOrders.length > 0 ? (
              <div className="flex flex-col gap-sm">
                <h2 className="font-headline text-title-lg text-on-surface">
                  Commandes prêtes au comptoir
                </h2>
                {readyOrders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-surface-container-lowest border border-primary rounded-lg p-md shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-md"
                  >
                    <div className="flex flex-col gap-xs">
                      <div className="flex items-center gap-xs">
                        <span className="px-sm py-0.5 rounded-full bg-secondary text-on-secondary font-body text-label-sm">
                          À retirer
                        </span>
                        {order.remaining !== null && (
                          <span className="font-mono text-label-md text-primary tabular-nums">
                            {formatCountdown(order.remaining)}
                          </span>
                        )}
                      </div>
                      <h3 className="font-body text-title-md text-on-surface">
                        Commande #{order.displayId} prête au comptoir
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Présente-toi au comptoir avec ton numéro pour régler{" "}
                        <strong className="font-mono text-on-surface tabular-nums">
                          {money(order.total)}
                        </strong>
                        .
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTab("Commandes")}
                      className="min-h-[44px] px-md py-xs rounded-full bg-primary text-on-primary font-body text-label-sm shrink-0 self-start sm:self-center hover:bg-primary-container"
                    >
                      Voir la commande
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="notifications_off"
                title="Aucune alerte en attente"
                description="Dès qu’une de tes commandes sera prête au comptoir, elle apparaîtra ici."
              />
            )}
          </section>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label={`Navigation ${profileLabel.toLowerCase()} mobile`}
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface-container-lowest border-t border-outline-variant px-xs py-xs grid ${
          publicMode ? "grid-cols-2" : "grid-cols-4"
        } gap-xs`}
      >
        {(publicMode
          ? [
              { id: "Menu", label: "Menu", icon: "restaurant_menu" },
              { id: "Panier", label: "Panier", icon: "shopping_basket", badge: cartQuantity },
            ]
          : [
          { id: "Menu", label: "Menu", icon: "restaurant_menu" },
          {
            id: "Panier",
            label: "Panier",
            icon: "shopping_basket",
            badge: cartQuantity,
          },
          {
            id: "Commandes",
            label: "Commandes",
            icon: "receipt_long",
            badge: activeOrders.length,
          },
          {
            id: "Alertes",
            label: "Alertes",
            icon: "notifications",
            dot: readyOrders.length > 0,
          },
        ]).map((item) => {
          const isCurrent = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => openTab(item.id)}
              aria-current={isCurrent ? "page" : undefined}
              className={`relative min-h-[56px] rounded-md flex flex-col items-center justify-center gap-0.5 font-body text-label-sm ${
                isCurrent
                  ? "text-primary bg-surface-container-low"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Icon name={item.icon} className="text-[22px]" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-1 right-3 min-w-[20px] h-[20px] px-1 rounded-full bg-secondary text-on-secondary font-mono text-[11px] flex items-center justify-center tabular-nums">
                  {item.badge}
                </span>
              )}
              {item.dot && (
                <span
                  className="absolute top-2 right-5 w-[8px] h-[8px] rounded-full bg-secondary"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Dish Detail Modal */}
      {detail && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-end sm:items-center justify-center p-0 sm:p-md"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetail(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-detail-title"
            className="w-full sm:max-w-[460px] max-h-[90vh] overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-t-xl sm:rounded-lg p-lg shadow-card flex flex-col gap-md"
          >
            <div className="flex items-start justify-between gap-sm">
              <h2
                id="dish-detail-title"
                className="font-headline text-headline-md text-on-surface"
              >
                {detail.name}
              </h2>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label="Fermer la fiche du plat"
                className="w-[44px] h-[44px] -mt-2 -mr-2 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low shrink-0"
              >
                <Icon name="close" className="text-[22px]" />
              </button>
            </div>

            <div className="h-[200px] rounded-md overflow-hidden border border-outline-variant bg-surface-container">
              <DishImage src={detail.imageUrl} alt={detail.name} />
            </div>

            <div className="flex items-center justify-between gap-sm">
              <span className="px-sm py-xs rounded-full bg-surface-container-low border border-outline-variant font-body text-label-sm text-on-surface-variant">
                {categoryLabel(detail.cat)}
              </span>
              <span className="font-mono text-headline-sm text-primary tabular-nums">
                {money(detail.price)}
              </span>
            </div>

            {detail.desc && (
              <p className="font-body text-body-md text-on-surface-variant">
                {detail.desc}
              </p>
            )}

            <div className="flex items-center justify-between p-sm rounded-md bg-surface-container-low border border-outline-variant">
              <span className="font-body text-label-md text-on-surface">
                Quantité
              </span>
              <div className="flex items-center gap-sm">
                <button
                  type="button"
                  onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                  aria-label="Diminuer la quantité"
                  className="w-[40px] h-[40px] rounded-full bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <Icon name="remove" className="text-[18px]" />
                </button>
                <span className="font-mono text-title-md w-[28px] text-center tabular-nums">
                  {detailQty}
                </span>
                <button
                  type="button"
                  onClick={() => setDetailQty((q) => Math.min(20, q + 1))}
                  aria-label="Augmenter la quantité"
                  className="w-[40px] h-[40px] rounded-full bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <Icon name="add" className="text-[18px]" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onAddCart(detail.id, detailQty);
                setDetail(null);
              }}
              className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container"
            >
              Ajouter au panier · {money(detail.price * detailQty)}
            </button>
          </section>
        </div>
      )}

      {/* Cancel Order Confirm Modal */}
      <ConfirmModal
        open={Boolean(cancelTarget)}
        title={
          cancelTarget ? `Annuler la commande #${cancelTarget.displayId} ?` : ""
        }
        message="Cette action annulera définitivement ta commande avant le début de la préparation."
        confirmLabel="Annuler la commande"
        cancelLabel="Conserver"
        destructive
        busy={busy}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}

function StudentOrderCard({ order, products, busy, online, onAskCancel }) {
  const isReady = order.status === "Prête";
  const isPending = order.status === "En attente";

  return (
    <article
      className={`bg-surface-container-lowest border rounded-lg p-md shadow-card flex flex-col gap-sm ${
        isReady ? "border-primary" : "border-outline-variant"
      }`}
    >
      <div className="flex items-start justify-between gap-sm">
        <div>
          <span className="font-mono text-title-md text-on-surface tabular-nums">
            #{order.displayId}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant block">
            Passée à {order.time} · À régler au comptoir
          </span>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {isReady && (
        <div className="p-sm rounded-md bg-success-container text-on-success-container flex items-center justify-between gap-sm">
          <div className="flex items-center gap-xs">
            <Icon name="schedule" className="text-[20px] shrink-0" />
            <div>
              <span className="font-body text-label-sm block">
                Ta commande est prête
              </span>
              <span className="font-body text-body-sm block">
                Retire-la dans les 30 minutes
              </span>
            </div>
          </div>
          {order.remaining !== null && (
            <span className="font-mono text-title-lg tabular-nums shrink-0">
              {formatCountdown(order.remaining)}
            </span>
          )}
        </div>
      )}

      <p className="font-body text-body-md text-on-surface-variant">
        {orderItemsSummary(order, products) || "Détail indisponible"}
      </p>

      {order.status === "En préparation" && (
        <p className="font-body text-body-sm text-on-surface-variant">
          En cuisine. Le délai de 30 minutes démarrera lorsqu’elle sera prête.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-sm pt-xs border-t border-outline-variant">
        <span className="font-mono text-label-lg text-primary tabular-nums">
          {money(order.total)} · Au comptoir
        </span>
        {isPending && onAskCancel && (
          <button
            type="button"
            disabled={busy || !online}
            onClick={onAskCancel}
            className="min-h-[40px] px-md py-xs rounded-full bg-error-container text-on-error-container font-body text-label-sm hover:opacity-90 disabled:opacity-50"
          >
            Annuler avant préparation
          </button>
        )}
      </div>
    </article>
  );
}
