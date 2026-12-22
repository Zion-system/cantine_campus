import React, { useEffect, useRef, useState } from 'react';

const GOOGLE_IDENTITY_SCRIPT = 'https://accounts.google.com/gsi/client';

export default function GoogleSignInButton({ clientId, onCredential, onError }) {
  const containerRef = useRef(null);
  const credentialRef = useRef(onCredential);
  const errorRef = useRef(onError);
  const [scriptFailed, setScriptFailed] = useState(false);

  credentialRef.current = onCredential;
  errorRef.current = onError;

  useEffect(() => {
    if (!clientId || !containerRef.current) return undefined;
    let active = true;
    let script;

    const renderGoogleButton = () => {
      if (!active || !containerRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: response => {
          if (response?.credential) credentialRef.current?.(response.credential);
          else errorRef.current?.('Google n’a pas renvoyé de justificatif de connexion.');
        },
        ux_mode: 'popup',
        auto_select: false
      });
      containerRef.current.replaceChildren();
      window.google.accounts.id.renderButton(containerRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 360,
        locale: 'fr'
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
      return () => { active = false; };
    }

    script = document.querySelector(`script[src="${GOOGLE_IDENTITY_SCRIPT}"]`);
    const onLoad = () => renderGoogleButton();
    const onScriptError = () => {
      if (active) {
        setScriptFailed(true);
        errorRef.current?.('Le service Google est momentanément indisponible.');
      }
    };

    if (!script) {
      script = document.createElement('script');
      script.src = GOOGLE_IDENTITY_SCRIPT;
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = 'true';
      document.head.appendChild(script);
    }
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onScriptError);
    if (window.google?.accounts?.id) onLoad();

    return () => {
      active = false;
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onScriptError);
    };
  }, [clientId]);

  if (!clientId) {
    return <p className="text-center text-sm text-on-surface-variant" role="status">La connexion Google sera activée après sa configuration.</p>;
  }

  return (
    <div className="flex flex-col items-center gap-xs" aria-busy={scriptFailed ? 'false' : 'true'}>
      <div ref={containerRef} className="min-h-[44px]" />
      {scriptFailed && <p role="alert" className="text-sm text-error">Connexion Google indisponible.</p>}
    </div>
  );
}
