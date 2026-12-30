import { useEffect, useRef, useState } from 'react';
import { useAction } from './components/Form';
import { useStore } from './store';
import { isStatic } from './api';
import { getGoogleIdToken, googleAvailable } from './google';
import { POLICY_VERSION } from './mockApi';

// Shared Google sign-in flow for Auth.js and OnboardingAccount.js.
export function useGoogleSignIn(onDone) {
  const s = useStore();
  const google = useAction();
  const [needsPolicy, setNeedsPolicy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const googleTokenRef = useRef(null);
  const available = isStatic || googleAvailable();

  useEffect(() => () => {
    googleTokenRef.current = null;
  }, []);

  const acquireToken = () => (isStatic ? Promise.resolve('static-google-token') : getGoogleIdToken());

  const submitGoogle = async (idToken) => {
    const data = await s.logInWithGoogle({ idToken, ...(needsPolicy ? { acceptedPolicy: POLICY_VERSION } : {}) });
    googleTokenRef.current = null;
    onDone?.(data);
  };

  const withGoogle = () =>
    google.run(async () => {
      let token = googleTokenRef.current;
      if (!token) {
        token = await acquireToken();
        if (!token) return;
        googleTokenRef.current = token;
      }
      try {
        await submitGoogle(token);
      } catch (e) {
        // New Google account: the privacy consent must be its own tick (DPDP), then try again.
        if (e?.code === 'consent_required') {
          setNeedsPolicy(true);
          return;
        }
        // Cached token expired while waiting for consent: ask for a fresh one once.
        if (e?.code === 'invalid_google') {
          googleTokenRef.current = null;
          const fresh = await acquireToken();
          if (!fresh) return;
          googleTokenRef.current = fresh;
          try {
            await submitGoogle(fresh);
            return;
          } catch (retryErr) {
            if (retryErr?.code === 'consent_required') {
              setNeedsPolicy(true);
              return;
            }
            throw retryErr;
          }
        }
        throw e;
      }
    });

  const signIn = needsPolicy && !agreed
    ? () => google.setError('Please tick the box to agree first.')
    : withGoogle;

  return {
    available,
    busy: google.busy,
    error: google.error,
    setError: google.setError,
    needsPolicy,
    agreed,
    setAgreed,
    signIn,
  };
}
