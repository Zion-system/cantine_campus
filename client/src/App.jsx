import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AuthView from './components/AuthView.jsx';
import AdminView from './components/AdminView.jsx';
import ManagerView from './components/ManagerView.jsx';
import StaffView from './components/StaffView.jsx';
import StudentView from './components/StudentView.jsx';
import { Icon } from './components/UiPrimitives.jsx';
import { apiRequest } from './lib/api.js';
import {
  formatStorageUploadError,
  readStorageUploadError
} from './lib/storage-upload-error.js';
import {
  NEXT_ORDER_STATUS,
  normalizedDish,
  normalizedOrder,
  STATUS_LABEL,
  VAPID_PUBLIC_KEY,
  vapidBytes
} from './lib/format.js';
import { checkoutAction, postLoginTab } from './lib/checkout.js';
import { readCart, saveCart } from './lib/cart-storage.js';
import { persistAuthSession } from './lib/auth-session.js';
import {
  readPublicMenuCache,
  savePublicMenuCache
} from './lib/public-menu-cache.js';
import './style.css';

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('cantine-auth') || 'null');
    } catch {
      return null;
    }
  });

  const [showAuth, setShowAuth] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.has('verify') || params.has('reset');
  });
  const [verificationPrompt, setVerificationPrompt] = useState(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('verify') &&
    !new URLSearchParams(window.location.search).has('reset')
  );
  const [verificationBusy, setVerificationBusy] = useState(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('verify') &&
    !new URLSearchParams(window.location.search).has('reset')
  );
  const [checkoutPending, setCheckoutPending] = useState(() => {
    try {
      return window.localStorage.getItem('chez-mr-raoul-checkout-pending') === 'true';
    } catch {
      return false;
    }
  });

  // Auth form states
  const [register, setRegister] = useState(false);
  const [profileType, setProfileType] = useState('STUDENT');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  // Navigation & data states
  const [studentTab, setStudentTab] = useState(() =>
    checkoutPending ? 'Panier' : 'Menu'
  );
  const [staffTab, setStaffTab] = useState('Commandes');
  const [managerTab, setManagerTab] = useState('Activité');

  const [products, setProducts] = useState(() => readPublicMenuCache()?.dishes || []);
  const [menuUpdatedAt, setMenuUpdatedAt] = useState(
    () => readPublicMenuCache()?.updatedAt || null
  );
  const [menuStale, setMenuStale] = useState(() => Boolean(readPublicMenuCache()));
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  const [cart, setCart] = useState(() => readCart());
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [matriculeSubmitting, setMatriculeSubmitting] = useState(false);
  const [matriculeError, setMatriculeError] = useState('');
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const orderKeyRef = useRef(null);
  const toastTimerRef = useRef(null);

  const say = useCallback(message => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const token = auth?.token;
  const role = auth?.user?.role;

  function enterAuthenticatedSession(data) {
    const next = persistAuthSession(data, window.sessionStorage);
    setAuth(next);
    if (next.user.role === 'STUDENT' || next.user.role === 'PROFESSOR') {
      setStudentTab(postLoginTab(next.user.role, checkoutPending));
    }
    setCheckoutPending(false);
    try {
      window.localStorage.removeItem('chez-mr-raoul-checkout-pending');
    } catch (error) {
      console.warn('Impossible de mettre à jour l’étape de commande.', error);
    }
    setShowAuth(false);
    setVerificationPrompt(false);
    setPassword('');
    return next;
  }

  const loadProducts = useCallback(async (currentToken, currentRole) => {
    setProductsLoading(true);
    setProductsError('');
    try {
      const endpoint =
        currentRole === 'MANAGER'
          ? '/manager/dishes'
          : currentRole === 'STAFF'
          ? '/staff/dishes'
          : '/dishes';
      if (endpoint === '/dishes') {
        const cached = readPublicMenuCache();
        setProducts(cached?.dishes.map(normalizedDish) || []);
        setMenuUpdatedAt(cached?.updatedAt || null);
        setMenuStale(Boolean(cached));
      }
      const data = await apiRequest(
        endpoint,
        endpoint === '/dishes' ? {} : { token: currentToken }
      );
      setProducts(data.map(normalizedDish));
      if (endpoint === '/dishes') {
        const cached = savePublicMenuCache(data);
        if (cached) setMenuUpdatedAt(cached.updatedAt);
        setMenuStale(false);
      }
    } catch (e) {
      if (endpoint === '/dishes') {
        setMenuStale(Boolean(readPublicMenuCache()));
      }
      setProductsError(e.message || 'Impossible de charger les plats.');
      throw e;
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const loadOrders = useCallback(
    async currentToken => {
      setOrdersLoading(true);
      setOrdersError('');
      try {
        const data = await apiRequest('/orders', { token: currentToken });
        setOrders(prev => {
          const previous = new Map(prev.map(o => [o.id, o.status]));
          const ready = data.filter(
            o =>
              o.status === 'READY' &&
              previous.get(o.id) &&
              previous.get(o.id) !== STATUS_LABEL[o.status]
          );
          if (ready.length) {
            say(
              ready.length === 1
                ? `Ta commande #C-${String(ready[0].number).padStart(
                    3,
                    '0'
                  )} est prête au comptoir.`
                : `${ready.length} commandes sont prêtes au comptoir.`
            );
          }
          return data.map(normalizedOrder);
        });
      } catch (e) {
        setOrdersError(e.message || 'Impossible de charger les commandes.');
        throw e;
      } finally {
        setOrdersLoading(false);
      }
    },
    [say]
  );

  useEffect(() => {
    loadProducts(token, role).catch(() => {});
  }, [loadProducts, token, role]);

  useEffect(() => {
    const onlineNow = () => {
      setOnline(true);
      if (!role || role === 'STUDENT' || role === 'PROFESSOR') {
        loadProducts(token, role).catch(() => {});
      }
    };
    const offlineNow = () => setOnline(false);
    window.addEventListener('online', onlineNow);
    window.addEventListener('offline', offlineNow);
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', onlineNow);
      window.removeEventListener('offline', offlineNow);
    };
  }, [loadProducts, role, token]);

  useEffect(() => {
    if (
      ['STUDENT', 'PROFESSOR'].includes(role) &&
      new URLSearchParams(window.location.search).get('view') === 'orders'
    ) {
      setStudentTab('Commandes');
    }
  }, [role]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verificationToken = params.get('verify');
    const passwordToken = params.get('reset');
    if (verificationToken || passwordToken) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (passwordToken) {
      setResetToken(passwordToken);
      sessionStorage.removeItem('cantine-auth');
      setAuth(null);
      setAuthError('');
      setAuthSuccess('');
      return;
    }
    if (!verificationToken) return;
    setVerificationBusy(true);
    apiRequest('/auth/verify-email', {
      method: 'POST',
      body: { token: verificationToken }
    })
      .then(result => {
        if (result?.token && ['STUDENT', 'PROFESSOR'].includes(result?.user?.role)) {
          const next = enterAuthenticatedSession(result);
          setAuthError('');
          setAuthSuccess('');
          setShowResend(false);
          say(`Bienvenue, ${next.user.name || next.user.email}.`);
          return;
        }
        setAuthSuccess(
          result.message ||
            'Adresse e-mail confirmée. Tu peux maintenant te connecter.'
        );
        setAuthError('');
        setRegister(false);
        setPendingVerification(false);
        setShowResend(false);
      })
      .catch(err => {
        const invalidLink = err.message?.toLocaleLowerCase('fr').includes('confirmation invalide');
        setAuthError(
          invalidLink
            ? 'Ce code ou lien est invalide, expiré ou déjà utilisé. Tu peux demander un nouveau code ou te connecter normalement.'
            : err.message || 'Impossible de confirmer cette adresse pour le moment.'
        );
        setAuthSuccess('');
        setShowResend(Boolean(invalidLink));
        setRegister(false);
        setPendingVerification(false);
        setForgotMode(false);
      })
      .finally(() => setVerificationBusy(false));
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    apiRequest('/me', { token })
      .then(user => {
        if (alive) {
          const next = { token, user };
          setAuth(next);
          sessionStorage.setItem('cantine-auth', JSON.stringify(next));
        }
      })
      .catch(() => {
        if (alive) {
          sessionStorage.removeItem('cantine-auth');
          setAuth(null);
          setOrders([]);
          const cached = readPublicMenuCache();
          setProducts(cached?.dishes.map(normalizedDish) || []);
          setMenuUpdatedAt(cached?.updatedAt || null);
          setMenuStale(Boolean(cached));
        }
      });
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    const refresh = () => {
      loadOrders(token).catch(() => {
        if (!alive) return;
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [token, loadOrders]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setOrders(os =>
        os.map(o =>
          o.status === 'Prête' && o.remaining !== null
            ? { ...o, remaining: Math.max(0, o.remaining - 1) }
            : o
        )
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const ownOrders = useMemo(
    () => orders.filter(o => !['STUDENT', 'PROFESSOR'].includes(role) || o.studentId === auth?.user?.id),
    [orders, role, auth?.user?.id]
  );

  function addCart(id, delta = 1) {
    orderKeyRef.current = null;
    setConfirmation(null);
    setCart(c => {
      const next = { ...c };
      const count = Math.max(0, (next[id] || 0) + delta);
      if (count) next[id] = count;
      else delete next[id];
      return next;
    });
    if (delta > 0) {
      const dish = products.find(p => p.id === id);
      if (dish) say(`${dish.name} ajouté au panier.`);
    }
  }

  async function authenticate(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    setAuthSuccess('');
    setShowResend(false);
    try {
      const wasRegister = register;
      const data = wasRegister
        ? await apiRequest('/auth/register', {
            method: 'POST',
            body: { name: fullName.trim(), email: email.trim(), password, profileType }
          })
        : await apiRequest('/auth/login', {
            method: 'POST',
            body: { email: email.trim(), password }
          });

      if (wasRegister) {
        setPendingVerification(true);
        setRegister(false);
        setPassword('');
        setAuthSuccess(
          data.message ||
            'Compte créé. Consulte ta boîte e-mail pour confirmer ton adresse avant de te connecter.'
        );
        return;
      }

      const next = enterAuthenticatedSession(data);
      say(`Bienvenue, ${data.user.name || data.user.email}.`);
    } catch (err) {
      const m = err.message || '';
      const friendly = m.includes('Identifiants incorrects')
        ? 'Adresse e-mail ou mot de passe incorrect. Vérifie tes informations et réessaie.'
        : m.includes('déjà ce courriel')
        ? 'Cette adresse e-mail est déjà associée à un compte. Connecte-toi ou utilise une autre adresse.'
        : m.includes('non confirmée')
        ? 'Confirme d’abord ton adresse avec le code reçu par e-mail.'
        : m.includes('8 caractères')
        ? 'Choisis un mot de passe d’au moins 8 caractères.'
        : m.includes('Failed to fetch') || m.includes('fetch')
        ? 'Connexion momentanément indisponible. Vérifie que le serveur fonctionne, puis réessaie.'
        : m;
      setAuthError(friendly || 'Une erreur est survenue. Réessaie dans un instant.');
      if (m.includes('non confirmée')) setShowResend(true);
    } finally {
      setAuthBusy(false);
    }
  }

  async function submitEmailVerificationCode(code) {
    setVerificationBusy(true);
    setAuthError('');
    setAuthSuccess('');
    try {
      const result = await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: { token: code.trim() }
      });
      if (result?.token && ['STUDENT', 'PROFESSOR'].includes(result?.user?.role)) {
        const next = enterAuthenticatedSession(result);
        setPendingVerification(false);
        setShowResend(false);
        say(`Bienvenue, ${next.user.name || next.user.email}.`);
      } else {
        setAuthSuccess(result.message || 'Adresse e-mail confirmée. Tu peux maintenant te connecter.');
        setPendingVerification(false);
        setRegister(false);
      }
    } catch (error) {
      const message = error.message || '';
      setAuthError(message.includes('confirmation invalide')
        ? 'Code invalide, expiré ou déjà utilisé. Vérifie les 12 chiffres et réessaie.'
        : message || 'Impossible de confirmer cette adresse pour le moment.');
    } finally {
      setVerificationBusy(false);
    }
  }

  async function authenticateWithGoogle(credential, selectedProfileType, allowSignup) {
    setAuthBusy(true);
    setAuthError('');
    setAuthSuccess('');
    try {
      const data = await apiRequest('/auth/google', {
        method: 'POST',
        body: { credential, profileType: selectedProfileType, allowSignup }
      });
      enterAuthenticatedSession(data);
      say(`Bienvenue, ${data.user.name || data.user.email}.`);
    } catch (error) {
      setAuthError(error.message || 'Connexion Google impossible. Réessaie.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function requestPasswordReset(e) {
    e.preventDefault();
    setResetBusy(true);
    setAuthError('');
    setAuthSuccess('');
    try {
      const result = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() }
      });
      setForgotSent(true);
      setAuthSuccess(
        result.message ||
          'Si un compte actif et vérifié utilise cette adresse, un lien a été envoyé.'
      );
    } catch (err) {
      setAuthError(
        err.message ||
          'Demande momentanément indisponible. Réessaie plus tard.'
      );
    } finally {
      setResetBusy(false);
    }
  }

  async function submitPasswordReset(e) {
    e.preventDefault();
    setResetBusy(true);
    setAuthError('');
    setAuthSuccess('');
    if (resetPassword !== resetConfirm) {
      setAuthError('Les deux mots de passe ne correspondent pas.');
      setResetBusy(false);
      return;
    }
    try {
      const result = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: {
          token: resetToken,
          password: resetPassword,
          confirmPassword: resetConfirm
        }
      });
      setResetToken('');
      setResetPassword('');
      setResetConfirm('');
      setForgotMode(false);
      setForgotSent(false);
      setPassword('');
      setAuthSuccess(
        result.message ||
          'Mot de passe modifié. Connecte-toi avec le nouveau mot de passe.'
      );
    } catch (err) {
      setAuthError(
        err.message ||
          'Lien invalide ou expiré. Demande une nouvelle réinitialisation.'
      );
    } finally {
      setResetBusy(false);
    }
  }

  async function resendVerification() {
    setResendBusy(true);
    setAuthError('');
    setAuthSuccess('');
    try {
      const result = await apiRequest('/auth/resend-verification', {
        method: 'POST',
        body: { email: email.trim(), password }
      });
      setAuthSuccess(
        result.message ||
          'Si le compte est admissible, un nouveau code a été envoyé.'
      );
      setShowResend(false);
    } catch (err) {
      setAuthError(
        err.message || 'Envoi impossible pour le moment. Réessaie plus tard.'
      );
    } finally {
      setResendBusy(false);
    }
  }

  function logout() {
    sessionStorage.removeItem('cantine-auth');
    setAuth(null);
    setOrders([]);
    const cached = readPublicMenuCache();
    setProducts(cached?.dishes.map(normalizedDish) || []);
    setMenuUpdatedAt(cached?.updatedAt || null);
    setMenuStale(Boolean(cached));
    setCart({});
    setCheckoutPending(false);
    setShowAuth(false);
    try {
      window.localStorage.removeItem('chez-mr-raoul-cart');
      window.localStorage.removeItem('chez-mr-raoul-checkout-pending');
    } catch (error) {
      console.warn('Impossible de supprimer les données locales du panier.', error);
    }
    setConfirmation(null);
    setStudentTab('Menu');
    setStaffTab('Commandes');
    setManagerTab('Activité');
    say('Déconnexion effectuée.');
  }

  async function submitStudentMatricule(matricule) {
    setMatriculeSubmitting(true);
    setMatriculeError('');
    try {
      const updated = await apiRequest('/student/matricule', { method: 'PATCH', token, body: { matricule } });
      const next = { ...auth, user: { ...auth.user, ...updated } };
      sessionStorage.setItem('cantine-auth', JSON.stringify(next));
      setAuth(next);
      say(updated.studentVerificationStatus === 'RESUBMITTED' ? 'Matricule corrigé. Attends sa confirmation avant de commander.' : 'Matricule envoyé pour vérification. Tu peux commander pendant la première vérification.');
      return true;
    } catch (error) {
      setMatriculeError(error.message || 'Impossible d’enregistrer le matricule. Réessaie.');
      return false;
    } finally {
      setMatriculeSubmitting(false);
    }
  }

  async function placeOrder() {
    const verificationStatus = auth?.user?.studentVerificationStatus;
    if (role === 'STUDENT' && ['NOT_SUBMITTED', 'CORRECTION_REQUIRED', 'RESUBMITTED'].includes(verificationStatus)) {
      say('Renseigne ou corrige ton matricule et attends la confirmation avant de commander.');
      return;
    }
    const action = checkoutAction({ online, role });
    if (action === 'offline') {
      say('Pas de connexion Internet. Ta commande n’a pas été envoyée.');
      return;
    }
    if (action === 'authenticate') {
      setCheckoutPending(true);
      try {
        window.localStorage.setItem('chez-mr-raoul-checkout-pending', 'true');
      } catch (error) {
        console.warn('Impossible de conserver la reprise de commande.', error);
      }
      setShowAuth(true);
      return;
    }
    if (action !== 'submit') {
      say('Ce profil ne peut pas envoyer de commande étudiant.');
      return;
    }
    const items = Object.entries(cart)
      .filter(([, n]) => n > 0)
      .map(([dishId, quantity]) => ({ dishId, quantity }));
    if (!items.length) {
      say('Ton panier est vide.');
      return;
    }

    if (!orderKeyRef.current) {
      if (crypto.randomUUID) {
        orderKeyRef.current = crypto.randomUUID();
      } else {
        const b = crypto.getRandomValues(new Uint8Array(16));
        const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
        orderKeyRef.current = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(
          13,
          16
        )}-a${h.slice(17, 20)}-${h.slice(20)}`;
      }
    }

    setBusy(true);
    try {
      const order = await apiRequest('/orders', {
        method: 'POST',
        token,
        body: { idempotencyKey: orderKeyRef.current, items }
      });
      orderKeyRef.current = null;
      const clean = normalizedOrder(order);
      setCart({});
      setConfirmation(clean);
      await loadOrders(token).catch(() => {});
      say(`Commande #${clean.displayId} enregistrée.`);
    } catch (e) {
      if (role === 'STUDENT' || role === 'PROFESSOR') {
        apiRequest('/me', { token }).then(user => {
          setAuth(current => {
            if (!current || current.token !== token) return current;
            const next = { ...current, user };
            sessionStorage.setItem('cantine-auth', JSON.stringify(next));
            return next;
          });
        }).catch(() => {});
      }
      say(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder(order) {
    if (!online) {
      say('Connexion Internet requise pour annuler.');
      return false;
    }
    setBusy(true);
    try {
      await apiRequest(`/orders/${order.id}/cancel`, {
        method: 'POST',
        token,
        body: {}
      });
      await loadOrders(token).catch(() => {});
      say(`Commande #${order.displayId} annulée.`);
      return true;
    } catch (e) {
      say(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(order) {
    const target = NEXT_ORDER_STATUS[order.status];
    if (!target) {
      say('Cette commande ne peut plus changer de statut.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/orders/${order.id}/status`, {
        method: 'PATCH',
        token,
        body: { status: target }
      });
      await loadOrders(token).catch(() => {});
      say(
        target === 'READY'
          ? 'Commande prête : délai de 30 minutes démarré.'
          : target === 'PREPARING'
          ? 'Préparation démarrée.'
          : 'Remise et paiement confirmés.'
      );
    } catch (e) {
      say(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveDish(dish, id, { imageFile, removeImage = false } = {}) {
    setBusy(true);
    let uploadedPath = null;
    try {
      const payload = { ...dish };
      if (imageFile) {
        const upload = await apiRequest('/dishes/image-upload-url', {
          method: 'POST',
          token,
          body: { contentType: imageFile.type, size: imageFile.size }
        });
        uploadedPath = upload.path;
        const response = await fetch(upload.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': imageFile.type },
          body: imageFile
        });
        if (!response.ok) {
          const storageError = await readStorageUploadError(response);
          throw new Error(formatStorageUploadError(storageError));
        }
        payload.imagePath = uploadedPath;
      } else if (removeImage) {
        payload.removeImage = true;
      }

      const result = id
        ? await apiRequest(`/dishes/${id}`, {
            method: 'PATCH',
            token,
            body: payload
          })
        : await apiRequest('/dishes', {
            method: 'POST',
            token,
            body: payload
          });
      uploadedPath = null;

      try {
        await loadProducts(token, role);
      } catch {
        say(
          'Le plat est enregistré, mais la liste n’a pas pu être actualisée. Recharge la page.'
        );
        return true;
      }

      say(
        result.imageCleanupPending
          ? 'Plat enregistré, mais l’ancienne image n’a pas pu être supprimée.'
          : id
          ? 'Plat modifié.'
          : 'Plat ajouté.'
      );
      return true;
    } catch (e) {
      if (uploadedPath) {
        try {
          const cleanup = await apiRequest('/dishes/image-upload', {
            method: 'DELETE',
            token,
            body: { path: uploadedPath }
          });
          if (cleanup.inUse) {
            uploadedPath = null;
            try {
              await loadProducts(token, role);
            } catch {}
            say(
              'Le plat semble enregistré, mais la réponse a été interrompue. Vérifie la liste des plats.'
            );
            return true;
          }
        } catch {
          say(
            `${e.message} Le nettoyage de l’image temporaire a échoué.`
          );
          return false;
        }
      }
      say(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function toggleDish(d, field = 'published') {
    setBusy(true);
    try {
      await apiRequest(`/dishes/${d.id}`, {
        method: 'PATCH',
        token,
        body: { [field]: !d[field] }
      });
      await loadProducts(token, role);
      say(
        field === 'available'
          ? d.available
            ? 'Plat marqué épuisé.'
            : 'Plat de nouveau disponible.'
          : d.published
          ? 'Plat masqué.'
          : 'Plat publié.'
      );
    } catch (e) {
      say(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function setAvailability(d, available) {
    setBusy(true);
    try {
      await apiRequest(`/staff/dishes/${d.id}/availability`, {
        method: 'PATCH',
        token,
        body: { available }
      });
      await loadProducts(token, role);
      say(available ? 'Plat remis disponible.' : 'Plat marqué épuisé.');
    } catch (e) {
      say(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function requestNotif() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      say('Les notifications ne sont pas prises en charge par ce navigateur.');
      return;
    }
    if (!VAPID_PUBLIC_KEY) {
      say(
        'Les notifications Push ne sont pas encore configurées par la cantine. Tu peux suivre la commande dans l’onglet Commandes.'
      );
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        say(
          permission === 'denied'
            ? 'Permission refusée dans les réglages du navigateur.'
            : 'Permission non définie.'
        );
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vapidBytes(VAPID_PUBLIC_KEY)
        });
      }
      await apiRequest('/push/subscribe', {
        method: 'POST',
        token,
        body: { subscription }
      });
      say('Notifications de retrait activées sur cet appareil.');
    } catch (e) {
      say(`Activation des notifications impossible : ${e.message}`);
    }
  }

  const toastNode = toast ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[84px] lg:bottom-lg left-page-mobile right-page-mobile lg:left-auto lg:right-lg lg:max-w-md z-40 p-md rounded-lg bg-inverse-surface text-inverse-on-surface shadow-lg flex items-center justify-between gap-sm"
    >
      <div className="flex items-center gap-sm min-w-0">
        <Icon
          name="info"
          className="text-[20px] text-on-primary-container shrink-0"
        />
        <span className="font-body text-body-md">{toast}</span>
      </div>
      <button
        type="button"
        onClick={() => setToast('')}
        aria-label="Fermer la notification"
        className="w-[36px] h-[36px] rounded-full flex items-center justify-center text-inverse-on-surface hover:bg-on-surface/20 shrink-0"
      >
        <Icon name="close" className="text-[18px]" />
      </button>
    </div>
  ) : null;

  if (showAuth && (!auth || verificationPrompt)) {
    return (
      <>
        <AuthView
          products={products}
          online={online}
          register={register}
          setRegister={setRegister}
          profileType={profileType}
          setProfileType={setProfileType}
          googleClientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}
          onGoogleSignIn={authenticateWithGoogle}
          onSubmitEmailVerification={submitEmailVerificationCode}
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          fullName={fullName}
          setFullName={setFullName}
          authBusy={authBusy}
          authError={authError}
          authSuccess={authSuccess}
          setAuthError={setAuthError}
          setAuthSuccess={setAuthSuccess}
          pendingVerification={pendingVerification}
          setPendingVerification={setPendingVerification}
          verificationBusy={verificationBusy}
          showResend={showResend}
          setShowResend={setShowResend}
          resendBusy={resendBusy}
          forgotMode={forgotMode}
          setForgotMode={setForgotMode}
          forgotSent={forgotSent}
          setForgotSent={setForgotSent}
          resetToken={resetToken}
          setResetToken={setResetToken}
          resetPassword={resetPassword}
          setResetPassword={setResetPassword}
          resetConfirm={resetConfirm}
          setResetConfirm={setResetConfirm}
          resetBusy={resetBusy}
          onAuthenticate={authenticate}
          onRequestPasswordReset={requestPasswordReset}
          onSubmitPasswordReset={submitPasswordReset}
          onResendVerification={resendVerification}
          checkoutIntent={checkoutPending}
          onBackToMenu={() => {
            setShowAuth(false);
            setVerificationPrompt(false);
            setCheckoutPending(false);
            try {
              window.localStorage.removeItem('chez-mr-raoul-checkout-pending');
            } catch (error) {
              console.warn('Impossible de mettre à jour l’étape de commande.', error);
            }
          }}
        />
        {toastNode}
      </>
    );
  }

  if (!auth) {
    return (
      <>
        <StudentView
          publicMode
          displayName=""
          online={online}
          menuUpdatedAt={menuUpdatedAt}
          menuStale={menuStale}
          onOpenAuth={() => setShowAuth(true)}
          onLogout={() => {}}
          studentTab={studentTab}
          setStudentTab={setStudentTab}
          products={products}
          productsLoading={productsLoading}
          productsError={productsError}
          onRetryProducts={() => loadProducts(null, null).catch(() => {})}
          orders={[]}
          ordersLoading={false}
          ordersError=""
          onRetryOrders={() => {}}
          cart={cart}
          onAddCart={addCart}
          onPlaceOrder={placeOrder}
          onCancelOrder={() => false}
          onRequestNotif={() => {}}
          confirmation={confirmation}
          setConfirmation={setConfirmation}
          busy={busy}
        />
        {toastNode}
      </>
    );
  }

  const displayName = auth.user.name || auth.user.email;

  return (
    <>
      {role === 'ADMIN' && (
        <AdminView token={auth.token} displayName={displayName} onLogout={logout} />
      )}

      {['STUDENT', 'PROFESSOR'].includes(role) && (
        <StudentView
          displayName={displayName}
          profileLabel={role === 'PROFESSOR' ? 'Professeur' : 'Étudiant'}
          online={online}
          menuUpdatedAt={menuUpdatedAt}
          menuStale={menuStale}
          matricule={auth.user.matricule || ''}
          studentVerificationStatus={auth.user.studentVerificationStatus || 'NOT_SUBMITTED'}
          matriculeReviewNote={auth.user.matriculeReviewNote || ''}
          onSubmitMatricule={submitStudentMatricule}
          matriculeSubmitting={matriculeSubmitting}
          matriculeError={matriculeError}
          publicMode={false}
          onLogout={logout}
          onOpenAuth={() => setShowAuth(true)}
          studentTab={studentTab}
          setStudentTab={setStudentTab}
          products={products}
          productsLoading={productsLoading}
          productsError={productsError}
          onRetryProducts={() => loadProducts(token, role).catch(() => {})}
          orders={ownOrders}
          ordersLoading={ordersLoading}
          ordersError={ordersError}
          onRetryOrders={() => loadOrders(token).catch(() => {})}
          cart={cart}
          onAddCart={addCart}
          onPlaceOrder={placeOrder}
          onCancelOrder={cancelOrder}
          onRequestNotif={requestNotif}
          confirmation={confirmation}
          setConfirmation={setConfirmation}
          busy={busy}
        />
      )}

      {role === 'STAFF' && (
        <StaffView
          displayName={displayName}
          online={online}
          onLogout={logout}
          staffTab={staffTab}
          setStaffTab={setStaffTab}
          orders={orders}
          ordersLoading={ordersLoading}
          ordersError={ordersError}
          onRetryOrders={() => loadOrders(token).catch(() => {})}
          products={products}
          productsLoading={productsLoading}
          productsError={productsError}
          onRetryProducts={() => loadProducts(token, role).catch(() => {})}
          selectedOrderId={selectedOrderId}
          setSelectedOrderId={setSelectedOrderId}
          onChangeStatus={changeStatus}
          onSetAvailability={setAvailability}
          busy={busy}
        />
      )}

      {role === 'MANAGER' && (
        <ManagerView
          displayName={displayName}
          online={online}
          onLogout={logout}
          token={token}
          managerTab={managerTab}
          setManagerTab={setManagerTab}
          orders={orders}
          products={products}
          productsLoading={productsLoading}
          productsError={productsError}
          onRetryProducts={() => loadProducts(token, role).catch(() => {})}
          onSaveDish={saveDish}
          onToggleDish={toggleDish}
          onRefreshOrders={() => loadOrders(token).catch(() => {})}
          busy={busy}
        />
      )}

      {!['STUDENT', 'PROFESSOR', 'STAFF', 'MANAGER', 'ADMIN'].includes(role) && (
        <main className="min-h-screen bg-surface flex items-center justify-center p-md">
          <div className="max-w-md w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card flex flex-col gap-md text-center">
            <h1 className="font-headline text-headline-sm text-on-surface">
              Profil non reconnu
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Ce compte n’a pas d’espace attribué. Contacte le responsable de la
              cantine.
            </p>
            <button
              type="button"
              onClick={logout}
              className="min-h-[44px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-md"
            >
              Déconnexion
            </button>
          </div>
        </main>
      )}

      {toastNode}
    </>
  );
}
