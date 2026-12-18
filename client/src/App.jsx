import React, { useEffect, useState } from "react";
import {
  ShoppingBasket,
  Utensils,
  Search,
  Plus,
  Minus,
  Clock3,
  Bell,
  Check,
  ChefHat,
  ClipboardList,
  X,
  User,
  ArrowRight,
  Wallet,
  PackageCheck,
} from "lucide-react";
import "./style.css";
const seed = [
  {
    id: "p1",
    name: "Pain poulet grillé",
    cat: "Sandwichs",
    price: 1500,
    desc: "Baguette fraîche garnie de poulet grillé aux épices douces, laitue croquante et tomates.",
    emoji: "🥖",
  },
  {
    id: "p2",
    name: "Pain salade fraîcheur",
    cat: "Sandwichs",
    price: 1000,
    desc: "Baguette croustillante, salade verte, tomates, concombre et œuf dur.",
    emoji: "🥪",
  },
  {
    id: "p3",
    name: "Riz sauce arachide",
    cat: "Plats",
    price: 2000,
    desc: "Riz blanc parfumé accompagné d’une sauce arachide maison et poulet mijoté.",
    emoji: "🍛",
  },
  {
    id: "p4",
    name: "Jus de bissap frais",
    cat: "Boissons",
    price: 500,
    desc: "Infusion glacée de fleurs d’hibiscus, légèrement sucrée à la menthe.",
    emoji: "🥤",
  },
  {
    id: "p5",
    name: "Eau minérale 50 cl",
    cat: "Boissons",
    price: 500,
    desc: "Bouteille d’eau minérale bien fraîche.",
    emoji: "💧",
  },
];
const money = (n) => `${Number(n || 0).toLocaleString("fr-FR")} FCFA`;
const initialOrders = [
  {
    id: "C-104",
    student: "Grâce Moukoko",
    status: "Prête",
    time: "12:08",
    total: 2500,
    items: [
      ["p1", 1],
      ["p4", 2],
    ],
    remaining: 1458,
  },
  {
    id: "C-107",
    student: "Grâce Moukoko",
    status: "En préparation",
    time: "12:19",
    total: 2500,
    items: [
      ["p3", 1],
      ["p5", 1],
    ],
  },
  {
    id: "C-098",
    student: "Grâce Moukoko",
    status: "Récupérée et payée",
    time: "Hier 12:42",
    total: 1000,
    items: [["p2", 1]],
  },
  {
    id: "C-091",
    student: "Grâce Moukoko",
    status: "Annulée",
    time: "14 déc.",
    total: 1500,
    items: [["p1", 1]],
  },
];
export default function App() {
  const [role, setRole] = useState("Étudiant"),
    [tab, setTab] = useState("Activité"),
    [studentTab, setStudentTab] = useState("Menu"),
    [cat, setCat] = useState("Tous"),
    [q, setQ] = useState(""),
    [cart, setCart] = useState({}),
    [name, setName] = useState("Grâce Moukoko"),
    [orders, setOrders] = useState(
      () => JSON.parse(localStorage.orders || "null") || initialOrders,
    ),
    [products, setProducts] = useState(seed),
    [toast, setToast] = useState(""),
    [detail, setDetail] = useState(null),
    [detailQty, setDetailQty] = useState(1),
    [cartOpen, setCartOpen] = useState(false),
    [confirmation, setConfirmation] = useState(null),
    [notifState, setNotifState] = useState("default");
  useEffect(() => {
    localStorage.orders = JSON.stringify(orders);
  }, [orders]);
  useEffect(() => {
    localStorage.products = JSON.stringify(products);
  }, [products]);
  const say = (t) => {
    setToast(t);
    setTimeout(() => setToast(""), 2600);
  };
  const visible = products.filter(
    (p) =>
      p.published !== false &&
      (cat === "Tous" || p.cat === cat) &&
      `${p.name} ${p.desc}`.toLowerCase().includes(q.toLowerCase()),
  );
  const total = Object.entries(cart).reduce(
    (s, [id, n]) => s + (products.find((p) => p.id === id)?.price || 0) * n,
    0,
  );
  const qty = Object.values(cart).reduce((a, b) => a + b, 0);
  const add = (id, d = 1) =>
    setCart((c) => {
      let n = Math.max(0, (c[id] || 0) + d);
      let x = { ...c };
      if (n) x[id] = n;
      else delete x[id];
      return x;
    });
  const own = orders.filter(
    (o) => o.student.toLowerCase() === name.trim().toLowerCase(),
  );
  useEffect(() => {
    const timer = setInterval(
      () =>
        setOrders((os) =>
          os.map((o) => {
            if (o.status === "Prête" && o.remaining > 0) {
              let r = o.remaining - 1;
              return r <= 0
                ? { ...o, status: "Annulée", remaining: 0 }
                : { ...o, remaining: r };
            }
            return o;
          }),
        ),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let cancelled = false;

    fetch("/api/dishes")
      .then((response) => {
        if (!response.ok) throw new Error(`Erreur API : ${response.status}`);
        return response.json();
      })
      .then((data) => {
        if (cancelled) return;

        setProducts(
          data.map((dish) => ({
            ...dish,
            cat: dish.category,
            desc: dish.description || "",
            emoji: seed.find((item) => item.name === dish.name)?.emoji || "🍽️",
          })),
        );
      })
      .catch((error) => {
        console.error("Impossible de charger les plats depuis l’API :", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);
  function place() {
    if (!name.trim())
      return say("Indiquez votre nom pour l’appel au comptoir.");
    if (!qty) return say("Votre panier est vide.");
    const items = Object.entries(cart).map(([id, n]) => [id, n]);
    const order = {
      id: `C-${String(108 + orders.length).padStart(3, "0")}`,
      student: name.trim(),
      status: "En attente",
      time: new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      total,
      items,
    };
    setOrders((os) => [order, ...os]);
    setCart({});
    setConfirmation(order);
    setCartOpen(true);
    say("Commande envoyée au personnel.");
  }
  function changeStatus(o, s) {
    setOrders((os) =>
      os.map((x) =>
        x.id === o.id
          ? { ...x, status: s, remaining: s === "Prête" ? 1800 : undefined }
          : x,
      ),
    );
    say(
      s === "Prête"
        ? "Commande prête : délai de retrait démarré."
        : `Statut mis à jour : ${s}.`,
    );
  }
  async function enableNotif() {
    if (!("Notification" in window)) {
      setNotifState("denied");
      return;
    }
    let p = await Notification.requestPermission();
    setNotifState(
      p === "granted" ? "granted" : p === "denied" ? "denied" : "default",
    );
  }
  return (
    <>
      <header className="top">
        <div className="brand">
          <span className="mark">
            <Utensils />
          </span>
          <span>
            <b>Cantine Campus</b>
            <small>Brazzaville · Service du midi</small>
          </span>
        </div>
        <nav className="role-nav" aria-label="Démo des profils">
          {["Étudiant", "Personnel", "Gérant"].map((r) => (
            <button
              className={role === r ? "selected" : ""}
              onClick={() => setRole(r)}
              key={r}
            >
              {r}
            </button>
          ))}
        </nav>
        <span className="signed">
          <User size={14} /> Grâce M.
        </span>
      </header>
      {role === "Étudiant" ? (
        <div className="student-shell">
          <header className="student-head">
            <nav className="student-tabs" aria-label="Navigation étudiant">
              {[
                ["Menu", Utensils],
                ["Commandes", ClipboardList],
                ["Alertes", Bell],
              ].map(([label, Icon]) => (
                <button
                  key={label}
                  className={studentTab === label ? "current" : ""}
                  onClick={() => {
                    setStudentTab(label);
                    setConfirmation(null);
                  }}
                >
                  <Icon size={16} />
                  {label}
                  {label === "Commandes" &&
                    own.filter(
                      (o) =>
                        !["Annulée", "Récupérée et payée"].includes(o.status),
                    ).length > 0 && (
                      <i>
                        {
                          own.filter(
                            (o) =>
                              !["Annulée", "Récupérée et payée"].includes(
                                o.status,
                              ),
                          ).length
                        }
                      </i>
                    )}
                </button>
              ))}
            </nav>
          </header>
          {studentTab === "Menu" && (
            <main className="student-main student-menu-main">
              <section className="student-search">
                <label className="search">
                  <Search size={17} />
                  <input
                    placeholder="Rechercher pain poulet, jus…"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </label>
                <div className="chips">
                  {["Tous", "Sandwichs", "Plats", "Boissons"].map((c) => (
                    <button
                      key={c}
                      className={cat === c ? "active" : ""}
                      onClick={() => setCat(c)}
                    >
                      {c === "Plats" ? "Plats chauds" : c}
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <div className="between section-title">
                  <h2>Plats du jour</h2>
                  <span className="muted">{visible.length} plats publiés</span>
                </div>
                <div className="mobile-dishes">
                  {visible.map((p) => (
                    <article className="card mobile-dish" key={p.id}>
                      <button
                        className="food-thumb"
                        onClick={() => {
                          setDetail(p);
                          setDetailQty(1);
                        }}
                        aria-label={`Voir ${p.name}`}
                      >
                        <span>{p.emoji}</span>
                      </button>
                      <div className="mobile-dish-info">
                        <button
                          className="dish-open"
                          onClick={() => {
                            setDetail(p);
                            setDetailQty(1);
                          }}
                        >
                          <h3>{p.name}</h3>
                          <p>{p.desc}</p>
                        </button>
                        <div className="between">
                          <b className="price">{money(p.price)}</b>
                          <button
                            className="primary compact"
                            onClick={() => add(p.id)}
                          >
                            <Plus size={15} /> Ajouter
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                {!visible.length && (
                  <div className="empty-state card">
                    <Utensils />
                    <b>Aucun plat trouvé</b>
                    <span>
                      Essayez un autre mot-clé ou une autre catégorie.
                    </span>
                    <button
                      className="secondary"
                      onClick={() => {
                        setQ("");
                        setCat("Tous");
                      }}
                    >
                      Afficher tout le menu
                    </button>
                  </div>
                )}
              </section>
              <aside className="desktop-cart card">
                <h2>
                  <ShoppingBasket size={19} /> Votre panier
                </h2>
                {Object.entries(cart)
                  .filter(([, n]) => n > 0)
                  .map(([id, n]) => {
                    const p = products.find((x) => x.id === id);
                    return (
                      <div className="cart-row" key={id}>
                        <span>
                          {p?.name}
                          <small>{money((p?.price || 0) * n)}</small>
                        </span>
                        <div className="stepper">
                          <button
                            onClick={() => add(id, -1)}
                            aria-label="Diminuer"
                          >
                            <Minus size={14} />
                          </button>
                          {n}
                          <button
                            onClick={() => add(id)}
                            aria-label="Augmenter"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                {!qty && <p className="muted">Votre panier est vide.</p>}
                <label className="input-label">
                  Nom pour l’appel au comptoir
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex. Grâce Moukoko"
                  />
                </label>
                <div className="notice-info">
                  <Wallet /> Paiement sur place à la caisse lors du retrait.
                </div>
                <div className="total">
                  <b>Total à régler sur place</b>
                  <strong>{money(total)}</strong>
                </div>
                <button
                  className="primary full"
                  disabled={!qty}
                  onClick={place}
                >
                  ✓ Valider la commande
                </button>
              </aside>
            </main>
          )}
          {studentTab === "Commandes" && (
            <main className="student-main">
              <section className="student-orders">
                <h2>Commandes en cours</h2>
                {own.filter(
                  (o) => !["Annulée", "Récupérée et payée"].includes(o.status),
                ).length ? (
                  own
                    .filter(
                      (o) =>
                        !["Annulée", "Récupérée et payée"].includes(o.status),
                    )
                    .map((o) => (
                      <article
                        className={`card order student-order ${o.status === "Prête" ? "ready-order" : ""}`}
                        key={o.id}
                      >
                        <div className="between">
                          <div>
                            <b className="order-no">#{o.id}</b>
                            <p className="muted">
                              Passée à {o.time} · À régler au comptoir
                            </p>
                          </div>
                          <Status status={o.status} />
                        </div>
                        {o.status === "Prête" && (
                          <div className="countdown">
                            <div>
                              <Clock3 />
                              <span>
                                <b>Temps restant pour le retrait</b>
                                <small>
                                  Annulation automatique après 30 min
                                </small>
                              </span>
                            </div>
                            <strong>{timer(o.remaining || 0)}</strong>
                          </div>
                        )}
                        <p className="order-items">
                          {o.items
                            .map(
                              ([id, n]) =>
                                `${n}× ${products.find((p) => p.id === id)?.name || "Plat"}`,
                            )
                            .join(" · ")}
                        </p>
                        <b className="price">Total : {money(o.total)}</b>
                        {o.status === "En préparation" && (
                          <p className="muted no-timer">
                            En cuisine. Le délai de 30 min démarrera dès qu’elle
                            sera prête.
                          </p>
                        )}
                      </article>
                    ))
                ) : (
                  <div className="card empty-state">
                    Aucune commande en cours.
                  </div>
                )}
                <h2 className="history-title">Historique récent</h2>
                {own
                  .filter((o) =>
                    ["Annulée", "Récupérée et payée"].includes(o.status),
                  )
                  .map((o) => (
                    <article className="card history-card" key={o.id}>
                      <div className="between">
                        <b>
                          #{o.id} · {o.time}
                        </b>
                        <Status status={o.status} />
                      </div>
                      <p>
                        {o.items
                          .map(
                            ([id, n]) =>
                              `${n}× ${products.find((p) => p.id === id)?.name || "Plat"}`,
                          )
                          .join(" · ")}{" "}
                        · {money(o.total)}
                      </p>
                    </article>
                  ))}
              </section>
            </main>
          )}
          {studentTab === "Alertes" && (
            <main className="student-main">
              <section className="alerts-panel">
                <h2>Notifications Push</h2>
                <p className="muted">
                  Recevez une alerte sur votre téléphone dès que le personnel
                  marque votre commande « Prête ».
                </p>
                <div className="notif-switch">
                  {[
                    ["granted", "Autorisées"],
                    ["denied", "Refusées"],
                    ["default", "À activer"],
                  ].map(([s, l]) => (
                    <button
                      key={s}
                      className={notifState === s ? "active" : ""}
                      onClick={() => setNotifState(s)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                {notifState === "granted" ? (
                  <article className="card notice-card success">
                    <h3>
                      <Bell /> Notifications actives
                    </h3>
                    <p>
                      Vous serez averti automatiquement lorsque votre commande
                      passera au statut « Prête ».
                    </p>
                  </article>
                ) : notifState === "denied" ? (
                  <article className="card notice-card error">
                    <h3>
                      <Bell /> Notifications bloquées par le navigateur
                    </h3>
                    <p>
                      Vous pouvez toujours consulter le statut et la minuterie
                      dans l’onglet Commandes.
                    </p>
                    <p className="muted">
                      Pour les réactiver : ouvrez les autorisations du site dans
                      la barre d’adresse, puis autorisez les notifications.
                    </p>
                  </article>
                ) : (
                  <article className="card notice-card">
                    <h3>
                      <Bell /> Activer les alertes de retrait
                    </h3>
                    <p>
                      Autorisez les notifications pour être prévenu dès que
                      votre repas est prêt.
                    </p>
                    <button className="primary full" onClick={enableNotif}>
                      Autoriser les notifications
                    </button>
                  </article>
                )}
              </section>
            </main>
          )}
          {qty > 0 && studentTab === "Menu" && (
            <div className="floating-cart">
              <button className="primary" onClick={() => setCartOpen(true)}>
                <span className="cart-leading">
                  <b>{qty}</b> Voir le panier
                </span>
                <strong>{money(total)}</strong>
              </button>
            </div>
          )}
        </div>
      ) : (
        <main>
          <div className="heading">
            <div>
              <p className="eyebrow">{role} · CANTINE CAMPUS</p>
              <h1>
                {role === "Personnel"
                  ? "Commandes & caisse"
                  : "Tableau de bord"}
              </h1>
              <p className="muted">
                {role === "Personnel"
                  ? "Suivez les commandes et confirmez les paiements."
                  : "Activité et gestion du service."}
              </p>
            </div>
          </div>
          {role === "Personnel" && (
            <StaffWorkspace
              orders={orders}
              products={products}
              changeStatus={changeStatus}
            />
          )}
          {role === "Gérant" && (
            <ManagerWorkspace
              orders={orders}
              products={products}
              setProducts={setProducts}
              tab={tab}
              setTab={setTab}
              say={say}
            />
          )}
        </main>
      )}
      {detail && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => e.target === e.currentTarget && setDetail(null)}
        >
          <section
            className="student-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-title"
          >
            <div className="between">
              <h2 id="dish-title">{detail.name}</h2>
              <button
                className="icon-btn"
                onClick={() => setDetail(null)}
                aria-label="Fermer"
              >
                <X />
              </button>
            </div>
            <div className="modal-food">{detail.emoji}</div>
            <div className="between">
              <span className="cat-label">{detail.cat}</span>
              <b className="price modal-price">{money(detail.price)}</b>
            </div>
            <p className="muted">{detail.desc}</p>
            <div className="quantity-row">
              <b>Quantité</b>
              <div className="stepper">
                <button onClick={() => setDetailQty((n) => Math.max(1, n - 1))}>
                  <Minus size={16} />
                </button>
                {detailQty}
                <button onClick={() => setDetailQty((n) => n + 1)}>
                  <Plus size={16} />
                </button>
              </div>
            </div>
            <button
              className="primary full"
              onClick={() => {
                add(detail.id, detailQty);
                setDetail(null);
              }}
            >
              Ajouter au panier · {money(detail.price * detailQty)}
            </button>
          </section>
        </div>
      )}
      {cartOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setCartOpen(false)
          }
        >
          <section
            className="student-modal cart-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
          >
            <div className="between">
              <h2 id="cart-title">
                {confirmation ? "Commande confirmée" : "Votre panier"}
              </h2>
              <button
                className="icon-btn"
                onClick={() => {
                  setCartOpen(false);
                  setConfirmation(null);
                }}
                aria-label="Fermer"
              >
                <X />
              </button>
            </div>
            {confirmation ? (
              <>
                <div className="confirmation">
                  <span className="status amber">◷ En attente</span>
                  <small>Numéro de commande</small>
                  <strong>#{confirmation.id}</strong>
                  <p>
                    Présentez ce numéro au comptoir dès que la commande sera
                    prête.
                  </p>
                </div>
                <div className="notice-info">
                  <Clock3 /> Le délai de 30 minutes démarre uniquement lorsque
                  le personnel marque la commande « Prête ».
                </div>
                <button
                  className="primary full"
                  onClick={() => {
                    setCartOpen(false);
                    setConfirmation(null);
                    setStudentTab("Commandes");
                  }}
                >
                  Suivre mes commandes <ArrowRight size={17} />
                </button>
              </>
            ) : (
              <>
                {Object.entries(cart).map(([id, n]) => {
                  let p = products.find((x) => x.id === id);
                  return (
                    <div className="cart-row" key={id}>
                      <span>
                        {p?.name}
                        <small>{money(p?.price * n)}</small>
                      </span>
                      <div className="stepper">
                        <button onClick={() => add(id, -1)}>
                          <Minus size={14} />
                        </button>
                        {n}
                        <button onClick={() => add(id)}>
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {!qty && (
                  <p className="muted">
                    Votre panier est vide. Ajoutez un plat depuis le menu.
                  </p>
                )}
                {qty > 0 && (
                  <>
                    <label className="input-label">
                      Nom pour l’appel au comptoir
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex. Grâce Moukoko"
                      />
                    </label>
                    <div className="notice-info">
                      <Wallet /> Paiement sur place à la caisse lors du retrait.
                      Aucun paiement en ligne requis.
                    </div>
                    <div className="total">
                      <b>Total à régler sur place</b>
                      <strong>{money(total)}</strong>
                    </div>
                    <button
                      className="primary full"
                      onClick={() => {
                        setCartOpen(false);
                        place();
                      }}
                    >
                      ✓ Valider la commande
                    </button>
                  </>
                )}
              </>
            )}
          </section>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
function timer(s = 0) {
  return `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, "0")}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
}
function Metric({ label, value }) {
  return (
    <article className="card metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}
function Status({ status }) {
  const icon =
    {
      "En attente": "schedule",
      "En préparation": "skillet",
      Prête: "notifications_active",
      "Récupérée et payée": "check_circle",
      Annulée: "cancel",
    }[status] || "info";
  return (
    <span
      className={
        "status " +
        (status === "Prête"
          ? "green"
          : status === "En attente"
            ? "amber"
            : status === "En préparation"
              ? "teal"
              : status === "Annulée"
                ? "red"
                : "")
      }
    >
      <span className="material-symbols-outlined" aria-hidden="true">
        {icon}
      </span>
      {status}
    </span>
  );
}
function DishManager({ products, setProducts, say }) {
  const [name, setName] = useState(""),
    [price, setPrice] = useState("");
  return (
    <section className="card">
      <div className="between">
        <h2>Gestion des plats</h2>
        <span className="muted">Publier ou masquer le menu</span>
      </div>
      {products.map((p) => (
        <div className="summary-row" key={p.id}>
          <span>
            <b>{p.name}</b>
            <small>
              {money(p.price)} · {p.published === false ? "Masqué" : "Publié"}
            </small>
          </span>
          <button
            className="secondary"
            onClick={() => {
              setProducts((ps) =>
                ps.map((x) =>
                  x.id === p.id
                    ? { ...x, published: x.published === false }
                    : x,
                ),
              );
              say("Publication mise à jour.");
            }}
          >
            {p.published === false ? "Publier" : "Masquer"}
          </button>
        </div>
      ))}
      <form
        className="add-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !price) return;
          setProducts((ps) => [
            {
              id: "new-" + Date.now(),
              name,
              price: Number(price),
              desc: "Nouveau plat du jour.",
              emoji: "🍽️",
              cat: "Plats",
              published: true,
            },
            ...ps,
          ]);
          setName("");
          setPrice("");
          say("Plat ajouté au menu.");
        }}
      >
        <input
          required
          placeholder="Nouveau plat"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          required
          type="number"
          min="100"
          placeholder="Prix FCFA"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <button className="primary">
          <Plus size={16} />
          Ajouter
        </button>
      </form>
    </section>
  );
}
function ManagerWorkspace({ orders, products, setProducts, tab, setTab, say }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10)),
    [edit, setEdit] = useState(null),
    [modalOpen, setModalOpen] = useState(false),
    [form, setForm] = useState({
      name: "",
      desc: "",
      cat: "Sandwichs",
      price: 1500,
    });
  const statuses = [
      "En attente",
      "En préparation",
      "Prête",
      "Récupérée et payée",
      "Annulée",
    ],
    paid = orders.filter((o) => o.status === "Récupérée et payée"),
    todayTotal = paid.reduce((a, o) => a + o.total, 0),
    counts = Object.fromEntries(
      statuses.map((s) => [s, orders.filter((o) => o.status === s).length]),
    );
  const sold = products.map((p) => {
    const qty = paid.reduce(
      (a, o) =>
        a +
        o.items.filter(([id]) => id === p.id).reduce((n, [, q]) => n + q, 0),
      0,
    );
    return { ...p, qty, amount: qty * p.price };
  });
  function open(product = null) {
    setEdit(product?.id || null);
    setModalOpen(true);
    setForm(
      product
        ? {
            name: product.name,
            desc: product.desc || "",
            cat: product.cat || "Sandwichs",
            price: product.price,
          }
        : { name: "", desc: "", cat: "Sandwichs", price: 1500 },
    );
  }
  function submit(e) {
    e.preventDefault();
    const d = {
      name: form.name.trim(),
      desc: form.desc.trim(),
      cat: form.cat,
      price: Number(form.price),
      emoji:
        form.cat === "Boissons" ? "🥤" : form.cat === "Plats" ? "🍛" : "🥖",
      published: edit
        ? products.find((x) => x.id === edit)?.published !== false
        : true,
    };
    if (edit)
      setProducts((ps) => ps.map((p) => (p.id === edit ? { ...p, ...d } : p)));
    else setProducts((ps) => [{ id: "dish-" + Date.now(), ...d }, ...ps]);
    setEdit(null);
    setModalOpen(false);
    say(edit ? "Plat modifié." : "Plat ajouté au menu.");
  }
  return (
    <>
      <div className="manager-workspace">
        <div className="tabs">
          {["Activité", "Ventes & historique", "Gestion des plats"].map((t) => (
            <button
              className={tab === t ? "tab-on" : ""}
              onClick={() => setTab(t)}
              key={t}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "Activité" ? (
          <>
            <div className="manager-title">
              <h1>
                Activité du jour —{" "}
                {new Date().toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </h1>
              <span>
                Les commandes annulées sont exclues du chiffre d’affaires
              </span>
            </div>
            <section className="stats">
              <Metric
                label="Ventes du jour (payées)"
                value={money(todayTotal)}
              />
              <Metric
                label="Commandes en cours"
                value={counts["En attente"] + counts["En préparation"]}
              />
              <Metric label="Commandes prêtes" value={counts["Prête"]} />
              <Metric label="Commandes annulées" value={counts.Annulée} />
            </section>
            <div className="manager-two">
              <section className="card manager-table">
                <h2>Quantités vendues par produit</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Produit</th>
                        <th>Quantité vendue</th>
                        <th>Montant généré</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sold.map((p) => (
                        <tr key={p.id}>
                          <td>{p.name}</td>
                          <td>{p.qty}</td>
                          <td>{money(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="card manager-breakdown">
                <h2>Répartition des commandes</h2>
                {statuses.map((s) => (
                  <div className="summary-row" key={s}>
                    <span>{s}</span>
                    <b>{counts[s]}</b>
                  </div>
                ))}
              </section>
            </div>
          </>
        ) : tab === "Ventes & historique" ? (
          <section className="card manager-table">
            <div className="manager-title">
              <h1>Historique des ventes</h1>
              <input
                aria-label="Filtrer les ventes par date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Heure</th>
                    <th>Étudiant</th>
                    <th>Produits</th>
                    <th>Montant encaissé</th>
                  </tr>
                </thead>
                <tbody>
                  {paid.length ? (
                    paid.map((o) => (
                      <tr key={o.id}>
                        <td>#{o.id}</td>
                        <td>{o.time}</td>
                        <td>{o.student}</td>
                        <td>
                          {o.items
                            .map(
                              ([id, n]) =>
                                `${n}× ${products.find((p) => p.id === id)?.name || "Plat"}`,
                            )
                            .join(", ")}
                        </td>
                        <td>{money(o.total)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="manager-empty">
                        Aucune vente enregistrée pour cette date.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <>
            <div className="manager-title">
              <div>
                <h1>Gestion des plats</h1>
                <span>
                  Un plat masqué disparaît du menu étudiant et n’est plus
                  commandable.
                </span>
              </div>
              <button className="primary" onClick={() => open()}>
                ＋ Ajouter un plat
              </button>
            </div>
            <section className="card manager-table">
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Plat</th>
                      <th>Prix</th>
                      <th>État</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <b>{p.name}</b>
                          <small>{p.desc || "Aucune description"}</small>
                        </td>
                        <td>{money(p.price)}</td>
                        <td>
                          <span
                            className={`status ${p.published === false ? "" : "green"}`}
                          >
                            {p.published === false ? "Masqué" : "Publié"}
                          </span>
                        </td>
                        <td>
                          <div className="manager-actions">
                            <button
                              className="secondary compact"
                              onClick={() => {
                                setProducts((ps) =>
                                  ps.map((x) =>
                                    x.id === p.id
                                      ? {
                                          ...x,
                                          published: x.published === false,
                                        }
                                      : x,
                                  ),
                                );
                                say(
                                  p.published === false
                                    ? "Plat publié."
                                    : "Plat masqué.",
                                );
                              }}
                            >
                              {p.published === false ? "Publier" : "Masquer"}
                            </button>
                            <button
                              className="secondary compact"
                              onClick={() => open(p)}
                            >
                              Modifier
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
        {modalOpen ? (
          <div
            className="manager-modal-bg"
            onMouseDown={(e) =>
              e.target === e.currentTarget && setModalOpen(false)
            }
          >
            <form className="manager-modal" onSubmit={submit}>
              <div className="between">
                <h2>{edit ? "Modifier le plat" : "Nouveau plat"}</h2>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setModalOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
              <label>
                Nom du plat
                <input
                  required
                  maxLength="120"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex. Brochette de bœuf"
                />
              </label>
              <label>
                Description (facultative)
                <input
                  value={form.desc}
                  onChange={(e) => setForm({ ...form, desc: e.target.value })}
                />
              </label>
              <label>
                Catégorie
                <select
                  value={form.cat}
                  onChange={(e) => setForm({ ...form, cat: e.target.value })}
                >
                  <option>Sandwichs</option>
                  <option>Plats</option>
                  <option>Boissons</option>
                </select>
              </label>
              <label>
                Prix (FCFA)
                <input
                  type="number"
                  required
                  min="100"
                  step="50"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </label>
              <button className="primary full">Enregistrer le plat</button>
            </form>
          </div>
        ) : null}
      </div>
    </>
  );
}
function StaffWorkspace({ orders, products, changeStatus }) {
  const [mode, setMode] = useState("Commandes"),
    [filter, setFilter] = useState("Toutes"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState(null);
  const selectedOrder =
    orders.find((o) => o.id === selected) ||
    orders.find((o) => !["Annulée", "Récupérée et payée"].includes(o.status)) ||
    orders[0];
  const list = orders.filter(
    (o) =>
      (filter === "Toutes" || o.status === filter) &&
      `${o.id} ${o.student}`.toLowerCase().includes(query.toLowerCase()),
  );
  const ready = orders.filter((o) => o.status === "Prête");
  return (
    <div className="staff-workspace">
      <div className="staff-nav">
        <button
          className={mode === "Commandes" ? "active" : ""}
          onClick={() => setMode("Commandes")}
        >
          <ClipboardList size={17} />
          Commandes
        </button>
        <button
          className={mode === "Caisse" ? "active" : ""}
          onClick={() => setMode("Caisse")}
        >
          <Wallet size={17} />
          Caisse
        </button>
        <span>Aïcha Mbemba · Comptoir 1</span>
      </div>
      {mode === "Commandes" ? (
        <>
          <div className="staff-controls">
            <div className="staff-filters">
              {[
                "Toutes",
                "En attente",
                "En préparation",
                "Prête",
                "Récupérée et payée",
                "Annulée",
              ].map((s) => (
                <button
                  key={s}
                  className={filter === s ? "active" : ""}
                  onClick={() => setFilter(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <label className="search staff-search">
              <Search size={17} />
              <input
                placeholder="Numéro (#C-104) ou nom…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
          <div className="staff-grid">
            <section className="card staff-table">
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Commande</th>
                      <th>Étudiant</th>
                      <th>Statut</th>
                      <th>Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.length ? (
                      list.map((o) => (
                        <tr
                          key={o.id}
                          className={selectedOrder?.id === o.id ? "chosen" : ""}
                          onClick={() => setSelected(o.id)}
                        >
                          <td>
                            <b>#{o.id}</b>
                            <small>{o.time}</small>
                          </td>
                          <td>{o.student}</td>
                          <td>
                            <Status status={o.status} />
                          </td>
                          <td>{money(o.total)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="manager-empty">
                          Aucune commande correspondante.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            {selectedOrder ? (
              <aside className="card staff-detail">
                <div className="between">
                  <div>
                    <b className="detail-number">#{selectedOrder.id}</b>
                    <h2>{selectedOrder.student}</h2>
                    <small>Commandée à {selectedOrder.time}</small>
                  </div>
                  <Status status={selectedOrder.status} />
                </div>
                <hr />
                <b>Détail des produits</b>
                {selectedOrder.items.map(([id, n]) => (
                  <div className="summary-row" key={id}>
                    <span>
                      {n}× {products.find((p) => p.id === id)?.name || "Plat"}
                    </span>
                    <b>
                      {money(
                        (products.find((p) => p.id === id)?.price || 0) * n,
                      )}
                    </b>
                  </div>
                ))}
                <div className="between staff-total">
                  <b>Montant attendu</b>
                  <strong>{money(selectedOrder.total)}</strong>
                </div>
                {selectedOrder.status === "Prête" && (
                  <div className="countdown">
                    <span>Délai de retrait actif</span>
                    <b>{timer(selectedOrder.remaining || 0)}</b>
                  </div>
                )}
                {selectedOrder.status === "En attente" ? (
                  <button
                    className="primary full"
                    onClick={() =>
                      changeStatus(selectedOrder, "En préparation")
                    }
                  >
                    <ChefHat size={17} /> Démarrer la préparation
                  </button>
                ) : selectedOrder.status === "En préparation" ? (
                  <button
                    className="primary full teal-button"
                    onClick={() => changeStatus(selectedOrder, "Prête")}
                  >
                    <Bell size={17} /> Marquer comme prête (30 min)
                  </button>
                ) : selectedOrder.status === "Prête" ? (
                  <button
                    className="primary full"
                    onClick={() =>
                      changeStatus(selectedOrder, "Récupérée et payée")
                    }
                  >
                    <Check size={17} /> Confirmer remise et paiement
                  </button>
                ) : (
                  <p className="muted">
                    Aucune action disponible pour cette commande.
                  </p>
                )}
              </aside>
            ) : (
              <aside className="card empty-state">
                Sélectionnez une commande.
              </aside>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="manager-title">
            <div>
              <h1>Écran de caisse</h1>
              <span>
                Confirmez la remise du repas et le paiement en espèces sur
                place.
              </span>
            </div>
            <div className="cash-total">
              <small>Encaissements confirmés aujourd’hui</small>
              <b>
                {money(
                  orders
                    .filter((o) => o.status === "Récupérée et payée")
                    .reduce((a, o) => a + o.total, 0),
                )}
              </b>
            </div>
          </div>
          <div className="cash-grid">
            {ready.length ? (
              ready.map((o) => (
                <article className="card cash-card" key={o.id}>
                  <div className="between">
                    <div>
                      <b>#{o.id}</b>
                      <h2>{o.student}</h2>
                    </div>
                    <strong>{money(o.total)}</strong>
                  </div>
                  <p>
                    {o.items
                      .map(
                        ([id, n]) =>
                          `${n}× ${products.find((p) => p.id === id)?.name || "Plat"}`,
                      )
                      .join(" · ")}
                  </p>
                  <button
                    className="primary full"
                    onClick={() => changeStatus(o, "Récupérée et payée")}
                  >
                    Confirmer remise et paiement ({money(o.total)})
                  </button>
                </article>
              ))
            ) : (
              <div className="card empty-state">
                Aucune commande prête à encaisser.
                <span>Les commandes marquées « Prête » apparaîtront ici.</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
