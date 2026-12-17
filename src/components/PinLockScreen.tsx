import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import type { AuthStatus } from '../types';
import { claimInitialPin, loginWithPin } from '../api';

interface PinLockScreenProps {
  authStatus: AuthStatus;
  onAuthenticated: (token: string) => void;
  onStatusRefresh: () => void;
}

export function PinLockScreen({
  authStatus,
  onAuthenticated,
  onStatusRefresh,
}: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const isFirstSetup = !authStatus.configured;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!pin) {
      setError('Digite o PIN.');
      return;
    }

    if (isFirstSetup) {
      if (pin.length < 6) {
        setError('Mínimo 6 caracteres.');
        return;
      }
      if (pin !== confirmPin) {
        setError('Os PINs não coincidem.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = isFirstSetup
        ? await claimInitialPin(pin)
        : await loginWithPin(pin);
      setPin('');
      setConfirmPin('');
      onAuthenticated(result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN inválido.');
      if (isFirstSetup) {
        onStatusRefresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-[100dvh] bg-white lg:bg-slate-50 flex flex-col lg:flex-row items-stretch">
      <div className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12">
        <section className="relative h-40 sm:h-52 lg:h-auto lg:col-span-6 bg-slate-900 overflow-hidden">
          {!imageError ? (
            <img
              src="/src/assets/images/english_teacher_desk_1797342113973.jpg"
              alt="Lexicon Studio"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover opacity-80"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 to-blue-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-12 text-white">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight">
              Lexicon Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              6 Níveis · A1–C2
            </p>
          </div>
        </section>

        <section className="lg:col-span-6 flex items-start lg:items-center justify-center px-5 py-8 sm:px-10 bg-white pb-[max(1.75rem,env(safe-area-inset-bottom))]">
          <div className="w-full max-w-sm">
            <h2 className="font-display text-2xl font-semibold text-slate-900 mb-6">
              {isFirstSetup ? 'Criar PIN' : 'Entrar'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="teacher-pin"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  PIN
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    {isFirstSetup ? <KeyRound className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <input
                    id="teacher-pin"
                    type={showPin ? 'text' : 'password'}
                    autoComplete={isFirstSetup ? 'new-password' : 'current-password'}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Digite seu PIN"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white pl-10 pr-12 py-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                    className="absolute inset-y-0 right-0 flex items-center justify-center min-w-[44px] min-h-[44px] pr-2 text-slate-500"
                  >
                    {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {isFirstSetup && (
                <div>
                  <label
                    htmlFor="confirm-pin"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Confirmar PIN
                  </label>
                  <input
                    id="confirm-pin"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="Repita o PIN"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-base sm:text-sm font-medium text-white hover:bg-blue-800 active:scale-[0.98] disabled:opacity-60 transition-all"
              >
                <span>
                  {submitting
                    ? 'Entrando...'
                    : isFirstSetup
                      ? 'Salvar PIN'
                      : 'Entrar'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
