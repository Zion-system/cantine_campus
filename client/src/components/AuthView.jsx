import React, { useEffect, useState } from "react";
import { money } from "../lib/format.js";
import { AlertBanner, DishImage, Icon } from "./UiPrimitives.jsx";
import GoogleSignInButton from './GoogleSignInButton.jsx';

export default function AuthView({
  products = [],
  online,
  register,
  setRegister,
  profileType = 'STUDENT',
  setProfileType = () => {},
  googleClientId = '',
  onGoogleSignIn = () => {},
  onSubmitEmailVerification = async () => {},
  verificationLinkToken = '',
  onConfirmEmailLink = async () => {},
  email,
  setEmail,
  password,
  setPassword,
  fullName,
  setFullName,
  authBusy,
  authError,
  authSuccess,
  setAuthError,
  setAuthSuccess,
  pendingVerification,
  setPendingVerification,
  verificationBusy = false,
  showResend,
  setShowResend,
  resendBusy,
  forgotMode,
  setForgotMode,
  forgotSent,
  setForgotSent,
  resetToken,
  setResetToken,
  resetPassword,
  setResetPassword,
  resetConfirm,
  setResetConfirm,
  resetBusy,
  checkoutIntent,
  onBackToMenu,
  onAuthenticate,
  onRequestPasswordReset,
  onSubmitPasswordReset,
  onResendVerification,
}) {
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showRegPass, setShowRegPass] = useState(false);
  const [showResetPass, setShowResetPass] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [localError, setLocalError] = useState("");
  const [verificationCode, setVerificationCode] = useState('');

  useEffect(() => {
    setLocalError("");
  }, [register, forgotMode, resetToken, pendingVerification]);

  const activeView = verificationBusy
    ? "checking"
    : resetToken
      ? "reset"
      : forgotMode
        ? "forgot"
        : pendingVerification
          ? "verify"
          : register
            ? "register"
            : "login";

  const featuredDish = products.find((p) => p.published && p.available) || null;
  const displayedError = localError || authError;

  function clearFeedback() {
    setLocalError("");
    setAuthError("");
    setAuthSuccess("");
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    clearFeedback();
    if (!email.trim() || !email.includes("@")) {
      setLocalError("Saisis une adresse e-mail valide.");
      return;
    }
    if (!password) {
      setLocalError("Saisis ton mot de passe.");
      return;
    }
    onAuthenticate(e);
  }

  function handleRegisterSubmit(e) {
    e.preventDefault();
    clearFeedback();
    if (!fullName.trim()) {
      setLocalError("Saisis ton nom complet.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setLocalError("Saisis une adresse e-mail valide.");
      return;
    }
    if ([...password].length < 8) {
      setLocalError("Ton mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    onAuthenticate(e);
  }

  function handleForgotSubmit(e) {
    e.preventDefault();
    clearFeedback();
    if (!email.trim() || !email.includes("@")) {
      setLocalError("Saisis une adresse e-mail valide.");
      return;
    }
    onRequestPasswordReset(e);
  }

  function handleResetSubmit(e) {
    e.preventDefault();
    clearFeedback();
    if ([...resetPassword].length < 8) {
      setLocalError(
        "Le nouveau mot de passe doit contenir au moins 8 caractères.",
      );
      return;
    }
    if (resetPassword !== resetConfirm) {
      setLocalError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    onSubmitPasswordReset(e);
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col lg:grid lg:grid-cols-12">
      {/* Mobile Header */}
      <header className="lg:hidden w-full px-page-mobile pt-lg pb-md flex items-center justify-between gap-sm border-b border-outline-variant bg-surface-container-lowest">
        <div className="flex items-center gap-sm">
          <img
            src="/pwa-icon-192.png"
            alt=""
            className="w-[40px] h-[40px] object-contain shrink-0"
          />
          <div>
            <span className="font-headline text-title-md text-on-surface block">
              Chez Mr Raoul
            </span>
            <span className="font-body text-body-sm text-on-surface-variant block">
              Brazzaville · Service du midi
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant font-body text-label-sm">
          <Icon name="lock" className="text-[15px]" />
          <span>Accès sécurisé</span>
        </span>
      </header>

      {/* Desktop Left Editorial Panel */}
      <aside className="hidden lg:flex lg:col-span-5 bg-primary text-on-primary p-xl xl:p-2xl flex-col justify-between min-h-screen">
        <div className="flex items-center gap-sm">
          <img
            src="/pwa-icon-192.png"
            alt=""
            className="w-[44px] h-[44px] object-contain shrink-0"
          />
          <div>
            <span className="font-headline text-title-lg text-on-primary block">
              Chez Mr Raoul
            </span>
            <span className="font-body text-body-sm text-on-primary-container block">
              Brazzaville · Service du midi
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-lg max-w-md">
          <h1 className="font-headline text-display-lg text-on-primary">
            Ton repas du campus, prêt quand tu arrives.
          </h1>
          <p className="font-body text-body-lg text-on-primary-container">
            Consulte le menu du jour, passe ta commande en quelques secondes et
            règle directement au comptoir lors du retrait.
          </p>

          {featuredDish ? (
            <div className="bg-primary-container rounded-lg p-md border border-on-primary/15 flex items-center gap-md">
              <div className="w-[72px] h-[72px] rounded-md overflow-hidden shrink-0 bg-on-primary/10">
                <DishImage
                  src={featuredDish.imageUrl}
                  alt={featuredDish.name}
                  compact
                />
              </div>
              <div className="min-w-0">
                <span className="font-body text-label-sm text-on-primary-container block">
                  Au menu aujourd’hui
                </span>
                <span className="font-body text-title-md text-on-primary block truncate">
                  {featuredDish.name}
                </span>
                <span className="font-mono text-body-sm text-on-primary-container tabular-nums">
                  {money(featuredDish.price)} · À régler au comptoir
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-primary-container rounded-lg p-md border border-on-primary/15 flex items-start gap-md">
              <div className="w-[44px] h-[44px] rounded-md bg-on-primary/10 flex items-center justify-center shrink-0">
                <Icon name="schedule" className="text-[22px] text-on-primary" />
              </div>
              <div>
                <span className="font-body text-title-md text-on-primary block">
                  Retrait rapide au comptoir
                </span>
                <span className="font-body text-body-sm text-on-primary-container block mt-0.5">
                  Dès que ta commande est prête, tu disposes de 30 minutes pour
                  la retirer et régler au comptoir.
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-sm text-on-primary-container font-body text-body-sm">
          <Icon name="storefront" className="text-[18px] shrink-0" />
          <span>Paiement au comptoir uniquement</span>
        </div>
      </aside>

      {/* Main Form Area */}
      <main className="flex-1 lg:col-span-7 px-page-mobile py-lg lg:p-2xl flex flex-col items-center justify-center">
        <div className="w-full max-w-[460px] flex flex-col gap-md">
          {checkoutIntent && (
            <AlertBanner
              tone="info"
              title="Connexion requise pour commander"
              message="Ton panier est conservé. Après connexion, tu reviendras à l’étape de commande."
            />
          )}
          {onBackToMenu && (
            <button
              type="button"
              onClick={onBackToMenu}
              className="self-start min-h-[40px] px-md py-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-body text-label-sm"
            >
              Retour au menu
            </button>
          )}
          {!online && (
            <AlertBanner
              tone="warning"
              title="Connexion Internet indisponible"
              message="Vérifie ton accès réseau avant de te connecter ou de créer un compte."
            />
          )}

          {authSuccess && (
            <AlertBanner
              tone="success"
              role="status"
              title="Information"
              message={authSuccess}
            />
          )}

          {displayedError && (
            <AlertBanner
              tone="error"
              title="Impossible de continuer"
              message={displayedError}
            />
          )}

          <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg sm:p-xl shadow-card flex flex-col gap-lg">
            {activeView === "checking" && (
              <div role="status" className="flex items-center gap-md">
                <Icon
                  name="progress_activity"
                  className="text-[24px] text-primary animate-spin"
                />
                <div>
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    Confirmation en cours
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Nous confirmons ton adresse et préparons ta connexion.
                  </p>
                </div>
              </div>
            )}
            {(activeView === "login" || activeView === "register") && (
              <div
                className="grid grid-cols-2 p-xs rounded-full bg-surface-container-low border border-outline-variant"
                role="tablist"
                aria-label="Choix d’accès"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === "login"}
                  onClick={() => {
                    setRegister(false);
                    setPendingVerification(false);
                    setShowResend(false);
                    clearFeedback();
                  }}
                  className={`min-h-[40px] rounded-full font-body text-label-md ${
                    activeView === "login"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === "register"}
                  onClick={() => {
                    setRegister(true);
                    setPendingVerification(false);
                    setShowResend(false);
                    clearFeedback();
                  }}
                  className={`min-h-[40px] rounded-full font-body text-label-md ${
                    activeView === "register"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Créer un compte
                </button>
              </div>
            )}

            {/* LOGIN */}
            {activeView === "login" && (
              <form
                onSubmit={handleLoginSubmit}
                noValidate
                className="flex flex-col gap-md"
              >
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Content de te revoir
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant mt-xs">
                    Accède à ton espace étudiant, professeur, personnel ou gérant.
                  </p>
                </div>

                <label className="flex flex-col gap-xs">
                  <span className="font-body text-label-md text-on-surface">
                    Adresse e-mail
                  </span>
                  <input
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="username"
                    inputMode="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFeedback();
                    }}
                    placeholder="nom@example.com"
                    className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between gap-sm">
                    <label
                      htmlFor="login-password"
                      className="font-body text-label-md text-on-surface"
                    >
                      Mot de passe
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setForgotSent(false);
                        setShowResend(false);
                        clearFeedback();
                      }}
                      className="font-body text-label-sm text-primary underline underline-offset-2 hover:text-primary-container rounded-sm py-xs"
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id="login-password"
                      type={showLoginPass ? "text" : "password"}
                      required
                      maxLength={64}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFeedback();
                      }}
                      placeholder="Ton mot de passe"
                      className="w-full min-h-[44px] pl-md pr-12 py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={
                        showLoginPass
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      className="absolute right-1 w-[40px] h-[40px] rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <Icon
                        name={showLoginPass ? "visibility_off" : "visibility"}
                        className="text-[20px]"
                      />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-sm"
                >
                  {authBusy ? (
                    <>
                      <Icon
                        name="progress_activity"
                        className="text-[20px] animate-spin"
                      />
                      <span>Connexion en cours…</span>
                    </>
                  ) : (
                    <span>Se connecter</span>
                  )}
                </button>

                {showResend && (
                  <>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Pour recevoir un nouveau lien, saisis ton adresse e-mail
                      et ton mot de passe ci-dessus.
                    </p>
                    <button
                      type="button"
                      disabled={resendBusy || !email.trim() || !password}
                      onClick={onResendVerification}
                      className="w-full min-h-[44px] px-md py-sm rounded-full bg-surface-container-low border border-outline-variant text-primary font-body text-label-md hover:bg-surface-container disabled:opacity-50"
                    >
                      {resendBusy
                        ? "Envoi en cours…"
                        : "Renvoyer le lien de confirmation"}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* REGISTER */}
            {activeView === "register" && (
              <form
                onSubmit={handleRegisterSubmit}
                noValidate
                className="flex flex-col gap-md"
              >
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Créer un compte {profileType === 'PROFESSOR' ? 'professeur' : 'étudiant'}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant mt-xs">
                    Choisis ton profil. Les étudiants saisiront ensuite leur matricule; les professeurs n’en ont pas besoin.
                  </p>
                </div>

                <label className="flex flex-col gap-xs">
                  <span className="font-body text-label-md text-on-surface">Je suis</span>
                  <select value={profileType} onChange={event => setProfileType(event.target.value)} className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none">
                    <option value="STUDENT">Étudiant·e</option>
                    <option value="PROFESSOR">Professeur·e</option>
                  </select>
                </label>

                <label className="flex flex-col gap-xs">
                  <span className="font-body text-label-md text-on-surface">
                    Nom complet
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearFeedback();
                    }}
                    placeholder="Ex. Prénom Nom"
                    className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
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
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFeedback();
                    }}
                    placeholder="nom@example.com"
                    className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-xs">
                  <label
                    htmlFor="reg-password"
                    className="font-body text-label-md text-on-surface"
                  >
                    Mot de passe
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="reg-password"
                      type={showRegPass ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={64}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFeedback();
                      }}
                      placeholder="Minimum 8 caractères"
                      className="w-full min-h-[44px] pl-md pr-12 py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((v) => !v)}
                      aria-label={
                        showRegPass
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      className="absolute right-1 w-[40px] h-[40px] rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <Icon
                        name={showRegPass ? "visibility_off" : "visibility"}
                        className="text-[20px]"
                      />
                    </button>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Au moins 8 caractères. Les espaces et phrases de passe sont
                    acceptés.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-sm"
                >
                  {authBusy ? (
                    <>
                      <Icon
                        name="progress_activity"
                        className="text-[20px] animate-spin"
                      />
                      <span>Création en cours…</span>
                    </>
                  ) : (
                    <span>Créer mon compte</span>
                  )}
                </button>
              </form>
            )}

            {(activeView === 'login' || activeView === 'register') && (
              <div className="flex flex-col gap-sm">
                <div className="flex items-center gap-sm text-on-surface-variant text-sm" aria-hidden="true">
                  <span className="h-px flex-1 bg-outline-variant" /><span>ou</span><span className="h-px flex-1 bg-outline-variant" />
                </div>
                <GoogleSignInButton
                  clientId={googleClientId}
                  onCredential={credential => onGoogleSignIn(credential, profileType, activeView === 'register')}
                  onError={message => setAuthError(message)}
                />
              </div>
            )}

            {/* VERIFY EMAIL */}
            {activeView === "verify" && (
              <div className="flex flex-col gap-md">
                <div className="w-[48px] h-[48px] rounded-full bg-info-container text-on-info-container flex items-center justify-center">
                  <Icon name="mail" className="text-[24px]" />
                </div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Vérifie ton adresse e-mail
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {verificationLinkToken ? <>Tu es au bon endroit pour confirmer l’adresse e-mail du compte. Clique ci-dessous pour terminer. Le lien ne sera utilisé qu’après cette action.</> : <>Un lien de confirmation a été envoyé à <strong className="text-on-surface">{email}</strong>. Ouvre le courriel et clique sur « Confirmer mon adresse e-mail ». Si tu as déjà reçu un ancien code à 12 chiffres, tu peux aussi le saisir ci-dessous.</>}
                </p>
                {verificationLinkToken ? (
                  <button type="button" onClick={onConfirmEmailLink} disabled={verificationBusy}
                    className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg disabled:opacity-50">
                    {verificationBusy ? 'Confirmation en cours…' : 'Confirmer mon adresse e-mail'}
                  </button>
                ) : <form
                  onSubmit={async event => {
                    event.preventDefault();
                    await onSubmitEmailVerification(verificationCode);
                  }}
                  className="flex flex-col gap-md"
                >
                  <label className="flex flex-col gap-xs">
                    <span className="font-body text-label-md text-on-surface">Code de confirmation</span>
                    <input
                      value={verificationCode}
                      onChange={event => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 12))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{12}"
                      minLength={12}
                      maxLength={12}
                      required
                      aria-label="Code de confirmation à 12 chiffres"
                      className="min-h-[48px] px-md rounded-md border border-outline-variant bg-surface text-on-surface font-mono text-title-md tracking-[0.25em]"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={verificationCode.length !== 12 || verificationBusy}
                    className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50"
                  >
                    Confirmer mon adresse
                  </button>
                </form>}
                <button
                  type="button"
                  onClick={() => {
                    setPendingVerification(false);
                    setRegister(false);
                    clearFeedback();
                  }}
                  className="w-full min-h-[48px] px-lg py-sm rounded-full border border-outline-variant text-on-surface font-body text-label-md hover:bg-surface-container-low"
                >
                  Retour à la connexion
                </button>
              </div>
            )}

            {/* FORGOT PASSWORD */}
            {activeView === "forgot" && (
              <div className="flex flex-col gap-md">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setForgotSent(false);
                    clearFeedback();
                  }}
                  className="inline-flex items-center gap-xs text-primary font-body text-label-md self-start hover:underline min-h-[40px]"
                >
                  <Icon name="arrow_back" className="text-[18px]" />
                  <span>Retour à la connexion</span>
                </button>

                {forgotSent ? (
                  <div className="flex flex-col gap-md">
                    <div className="w-[48px] h-[48px] rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                      <Icon name="mark_email_read" className="text-[24px]" />
                    </div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Vérifie ta boîte e-mail
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Si un compte actif et vérifié utilise cette adresse, un
                      lien de réinitialisation valable 1 heure vient d’être
                      envoyé.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(false);
                        setForgotSent(false);
                        clearFeedback();
                      }}
                      className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container"
                    >
                      Retour à la connexion
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleForgotSubmit}
                    noValidate
                    className="flex flex-col gap-md"
                  >
                    <div>
                      <h2 className="font-headline text-headline-md text-on-surface">
                        Mot de passe oublié
                      </h2>
                      <p className="font-body text-body-md text-on-surface-variant mt-xs">
                        Entre ton adresse e-mail pour recevoir un lien de
                        réinitialisation sécurisé.
                      </p>
                    </div>

                    <label className="flex flex-col gap-xs">
                      <span className="font-body text-label-md text-on-surface">
                        Adresse e-mail
                      </span>
                      <input
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        inputMode="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFeedback();
                        }}
                        placeholder="nom@example.com"
                        className="w-full min-h-[44px] px-md py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={resetBusy}
                      className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50"
                    >
                      {resetBusy
                        ? "Envoi en cours…"
                        : "Envoyer le lien de réinitialisation"}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* RESET PASSWORD */}
            {activeView === "reset" && (
              <form
                onSubmit={handleResetSubmit}
                noValidate
                className="flex flex-col gap-md"
              >
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Nouveau mot de passe
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant mt-xs">
                    Choisis un mot de passe d’au moins 8 caractères facile à
                    mémoriser et difficile à deviner.
                  </p>
                </div>

                <div className="flex flex-col gap-xs">
                  <label
                    htmlFor="reset-password"
                    className="font-body text-label-md text-on-surface"
                  >
                    Nouveau mot de passe
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="reset-password"
                      type={showResetPass ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={64}
                      autoComplete="new-password"
                      value={resetPassword}
                      onChange={(e) => {
                        setResetPassword(e.target.value);
                        clearFeedback();
                      }}
                      placeholder="Minimum 8 caractères"
                      className="w-full min-h-[44px] pl-md pr-12 py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPass((v) => !v)}
                      aria-label={
                        showResetPass
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      className="absolute right-1 w-[40px] h-[40px] rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <Icon
                        name={showResetPass ? "visibility_off" : "visibility"}
                        className="text-[20px]"
                      />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-xs">
                  <label
                    htmlFor="reset-confirm"
                    className="font-body text-label-md text-on-surface"
                  >
                    Confirme le nouveau mot de passe
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="reset-confirm"
                      type={showResetConfirm ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={64}
                      autoComplete="new-password"
                      value={resetConfirm}
                      onChange={(e) => {
                        setResetConfirm(e.target.value);
                        clearFeedback();
                      }}
                      placeholder="Saisis le même mot de passe"
                      className="w-full min-h-[44px] pl-md pr-12 py-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm((v) => !v)}
                      aria-label={
                        showResetConfirm
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      className="absolute right-1 w-[40px] h-[40px] rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <Icon
                        name={
                          showResetConfirm ? "visibility_off" : "visibility"
                        }
                        className="text-[20px]"
                      />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full min-h-[48px] px-lg py-sm rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container disabled:opacity-50"
                >
                  {resetBusy
                    ? "Mise à jour…"
                    : "Enregistrer le nouveau mot de passe"}
                </button>

                <div className="flex flex-wrap items-center justify-between gap-sm pt-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setResetToken("");
                      setForgotMode(true);
                      setForgotSent(false);
                      clearFeedback();
                    }}
                    className="font-body text-label-sm text-primary underline min-h-[36px]"
                  >
                    Demander un nouveau lien
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetToken("");
                      setForgotMode(false);
                      clearFeedback();
                    }}
                    className="font-body text-label-sm text-on-surface-variant underline min-h-[36px]"
                  >
                    Retour à la connexion
                  </button>
                </div>
              </form>
            )}
          </section>

          <p className="lg:hidden flex items-center justify-center gap-xs text-on-surface-variant font-body text-body-sm">
            <Icon
              name="storefront"
              className="text-[18px] shrink-0 text-primary"
            />
            <span>Paiement au comptoir uniquement</span>
          </p>
        </div>
      </main>
    </div>
  );
}
