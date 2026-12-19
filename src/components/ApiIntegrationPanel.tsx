import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
} from 'lucide-react';
import type { IntegrationConfig } from '../types';

interface ApiIntegrationPanelProps {
  integration: IntegrationConfig;
  onSaveConfig: (
    config: Omit<IntegrationConfig, 'publicApiKey'>
  ) => Promise<void>;
  onRegenerateKey: () => Promise<void>;
}

export function ApiIntegrationPanel({
  integration,
  onSaveConfig,
  onRegenerateKey,
}: ApiIntegrationPanelProps) {
  const [copied, setCopied] = useState(false);
  const [regenLoading, setRegenLoading] = useState(false);
  const [togglingKey, setTogglingKey] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  function copyKey() {
    navigator.clipboard.writeText(integration.publicApiKey).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  async function handleToggleRequireKey(enabled: boolean) {
    setFeedback(null);
    setTogglingKey(true);
    try {
      await onSaveConfig({
        publicApiKeyEnabled: enabled,
        allowedOrigin: integration.allowedOrigin || '*',
        webhookUrl: integration.webhookUrl || '',
        webhookSecret: integration.webhookSecret || '',
        autoPushOnSave: integration.autoPushOnSave,
      });
      setFeedback({
        type: 'success',
        text: enabled ? 'Chave ativada.' : 'Chave desativada.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar.',
      });
    } finally {
      setTogglingKey(false);
    }
  }

  async function handleRegenerateKey() {
    setRegenLoading(true);
    setFeedback(null);
    try {
      await onRegenerateKey();
      setFeedback({ type: 'success', text: 'Nova chave gerada.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao gerar chave.',
      });
    } finally {
      setRegenLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-5 sm:py-8 space-y-5 overflow-x-hidden">
      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
        Chave da API
      </h1>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Single API Key Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4">
        <div className="space-y-1">
          <label
            htmlFor="single-api-key"
            className="block text-xs font-medium text-slate-600"
          >
            Chave para conectar seu site público
          </label>
          <input
            id="single-api-key"
            type="text"
            readOnly
            value={integration.publicApiKey}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <button
            type="button"
            onClick={copyKey}
            className="min-h-[48px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            {copied ? (
              <Check className="w-4 h-4" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copied ? 'Copiada' : 'Copiar chave'}</span>
          </button>

          <button
            type="button"
            disabled={regenLoading}
            onClick={handleRegenerateKey}
            className="min-h-[48px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{regenLoading ? 'Gerando...' : 'Nova chave'}</span>
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              disabled={togglingKey}
              checked={integration.publicApiKeyEnabled}
              onChange={(e) => handleToggleRequireKey(e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
            />
            <span className="text-sm text-slate-800">
              Exigir esta chave para acessar a API
            </span>
          </label>
        </div>
      </section>
    </div>
  );
}
