import React, { useMemo, useState } from 'react';
import {
  Check,
  Globe,
  GlobeLock,
  Loader2,
  Plus,
  Power,
  ShieldCheck,
  Star,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import {
  AppSettings,
  PublicIpCheckResult,
  SavedProxyProfile,
} from '../../shared/types';
import {
  isValidProxyUrl,
  maskProxyUrl,
  resolveEffectiveProxy,
} from '../../shared/schemas/validation';
import { ipcClient } from '../services/ipcClient';

interface ProxyManagerPanelProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onClose?: () => void;
  onShowToast?: (text: string, type?: 'info' | 'error' | 'success') => void;
  compact?: boolean;
}

export const ProxyManagerPanel: React.FC<ProxyManagerPanelProps> = ({
  settings,
  onUpdateSettings,
  onClose,
  onShowToast,
  compact = false,
}) => {
  const savedProxies = useMemo(
    () => (Array.isArray(settings.savedProxies) ? settings.savedProxies : []),
    [settings.savedProxies]
  );

  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newSetDefault, setNewSetDefault] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [isCheckingIp, setIsCheckingIp] = useState(false);
  const [testingProxyId, setTestingProxyId] = useState<string | null>(null);
  const [ipResult, setIpResult] = useState<PublicIpCheckResult | null>(null);

  const effectiveProxy = useMemo(() => resolveEffectiveProxy(settings), [settings]);
  const proxyMasterEnabled = Boolean(settings.proxyEnabled);

  const buildSyncedUpdate = (
    nextList: SavedProxyProfile[],
    nextEnabled: boolean,
    nextActiveId: string | null,
    nextGeo?: string
  ): Partial<AppSettings> => {
    const chosen =
      nextEnabled && nextActiveId
        ? nextList.find((p) => p.id === nextActiveId && p.enabled)
        : nextEnabled
        ? nextList.find((p) => p.isDefault && p.enabled) || nextList.find((p) => p.enabled)
        : undefined;

    return {
      savedProxies: nextList,
      proxyEnabled: nextEnabled,
      activeProxyId: chosen ? chosen.id : nextActiveId,
      proxyUrl: nextEnabled && chosen ? chosen.url : '',
      ...(nextGeo !== undefined ? { geoBypassCountry: nextGeo } : {}),
    };
  };

  const handleToggleMasterProxy = async () => {
    const nextEnabled = !proxyMasterEnabled;
    if (nextEnabled && savedProxies.length === 0) {
      setFormError('Add and save a proxy profile below before enabling proxy routing.');
      return;
    }
    setFormError(null);
    let nextList = savedProxies;
    let nextActiveId = settings.activeProxyId;

    if (nextEnabled) {
      const candidate =
        savedProxies.find((p) => p.id === settings.activeProxyId && p.enabled) ||
        savedProxies.find((p) => p.isDefault && p.enabled) ||
        savedProxies.find((p) => p.enabled) ||
        savedProxies[0];

      if (candidate) {
        nextActiveId = candidate.id;
        if (!candidate.enabled) {
          nextList = savedProxies.map((p) =>
            p.id === candidate.id ? { ...p, enabled: true } : p
          );
        }
      }
    }

    await onUpdateSettings(buildSyncedUpdate(nextList, nextEnabled, nextActiveId));
    onShowToast?.(
      nextEnabled
        ? 'Proxy routing enabled by default for all requests.'
        : 'Proxy routing disabled by default (using direct connection).',
      'info'
    );
  };

  const handleAddProxy = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = newName.trim();
    const trimmedUrl = newUrl.trim();

    if (!trimmedName) {
      setFormError('Enter a name for this proxy (e.g., Singapore Proxy, Local Clash).');
      return;
    }
    if (!isValidProxyUrl(trimmedUrl)) {
      setFormError(
        'Enter a valid proxy URL starting with http://, https://, socks5://, socks5h://, or socks4://.'
      );
      return;
    }

    setIsSaving(true);
    try {
      const newId = `proxy_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: SavedProxyProfile = {
        id: newId,
        name: trimmedName.slice(0, 64),
        url: trimmedUrl,
        enabled: true,
        isDefault: newSetDefault || savedProxies.length === 0,
        createdAt: new Date().toISOString(),
      };

      const updatedList = entry.isDefault
        ? [...savedProxies.map((p) => ({ ...p, isDefault: false })), entry]
        : [...savedProxies, entry];

      const shouldEnableMaster = entry.isDefault ? true : proxyMasterEnabled;
      const nextActiveId = entry.isDefault ? entry.id : settings.activeProxyId;

      await onUpdateSettings(
        buildSyncedUpdate(updatedList, shouldEnableMaster, nextActiveId)
      );

      setNewName('');
      setNewUrl('');
      onShowToast?.(`Saved proxy "${entry.name}".`, 'success');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleProxyEnabled = async (id: string) => {
    const target = savedProxies.find((p) => p.id === id);
    if (!target) return;
    const nextList = savedProxies.map((p) =>
      p.id === id ? { ...p, enabled: !p.enabled } : p
    );
    const becameDisabled = target.enabled;
    const wasActive = settings.activeProxyId === id || target.isDefault;
    let nextActiveId = settings.activeProxyId;
    let nextMaster = proxyMasterEnabled;

    if (becameDisabled && wasActive) {
      const fallback = nextList.find((p) => p.enabled);
      nextActiveId = fallback ? fallback.id : null;
      if (!fallback) {
        nextMaster = false;
      }
    } else if (!becameDisabled && !settings.activeProxyId) {
      nextActiveId = id;
    }

    await onUpdateSettings(buildSyncedUpdate(nextList, nextMaster, nextActiveId));
  };

  const handleSetDefaultProxy = async (id: string) => {
    const nextList = savedProxies.map((p) => ({
      ...p,
      isDefault: p.id === id,
      enabled: p.id === id ? true : p.enabled,
    }));
    await onUpdateSettings(buildSyncedUpdate(nextList, true, id));
    const chosen = savedProxies.find((p) => p.id === id);
    if (chosen) {
      onShowToast?.(`"${chosen.name}" set as default enabled proxy.`, 'success');
    }
  };

  const handleDeleteProxy = async (id: string) => {
    const target = savedProxies.find((p) => p.id === id);
    const nextList = savedProxies.filter((p) => p.id !== id);
    let nextActiveId = settings.activeProxyId === id ? null : settings.activeProxyId;
    let nextMaster = proxyMasterEnabled;

    if (target?.isDefault && nextList.length > 0) {
      const fallback = nextList.find((p) => p.enabled) || nextList[0];
      nextList[nextList.indexOf(fallback)] = { ...fallback, isDefault: true };
      nextActiveId = fallback.enabled ? fallback.id : null;
      if (!fallback.enabled) nextMaster = false;
    }
    if (nextList.length === 0) {
      nextActiveId = null;
      nextMaster = false;
    }

    await onUpdateSettings(buildSyncedUpdate(nextList, nextMaster, nextActiveId));
    onShowToast?.(`Removed saved proxy "${target?.name || 'entry'}".`, 'info');
  };

  const handleCheckIp = async (mode: 'active' | 'direct') => {
    setIsCheckingIp(true);
    setTestingProxyId(null);
    setFormError(null);
    try {
      const res = await ipcClient.checkPublicIp({ mode });
      setIpResult(res);
      if (res.ok) {
        onShowToast?.(
          `Current IP: ${res.ip}${res.viaProxy ? ` (via ${res.proxyName || 'proxy'})` : ' (direct)'}`,
          'success'
        );
      } else {
        onShowToast?.(res.error || 'Could not check current IP.', 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'IP check failed.';
      setIpResult({
        ok: false,
        ip: null,
        country: null,
        countryCode: null,
        city: null,
        isp: null,
        latencyMs: 0,
        viaProxy: mode === 'active' && Boolean(effectiveProxy.url),
        proxyName: mode === 'active' ? effectiveProxy.name : null,
        proxyUrlMasked:
          mode === 'active' && effectiveProxy.url ? maskProxyUrl(effectiveProxy.url) : null,
        error: msg,
        checkedAt: new Date().toISOString(),
      });
      onShowToast?.(msg, 'error');
    } finally {
      setIsCheckingIp(false);
    }
  };

  const handleTestSavedProxy = async (proxy: SavedProxyProfile) => {
    setTestingProxyId(proxy.id);
    setFormError(null);
    try {
      const res = await ipcClient.checkPublicIp({
        mode: 'custom',
        proxyUrl: proxy.url,
        proxyName: proxy.name,
      });
      setIpResult(res);
      if (res.ok) {
        onShowToast?.(`Proxy "${proxy.name}" works — IP: ${res.ip}`, 'success');
      } else {
        onShowToast?.(`Proxy "${proxy.name}" failed: ${res.error || 'Unreachable'}`, 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Proxy test failed.';
      setIpResult({
        ok: false,
        ip: null,
        country: null,
        countryCode: null,
        city: null,
        isp: null,
        latencyMs: 0,
        viaProxy: true,
        proxyName: proxy.name,
        proxyUrlMasked: maskProxyUrl(proxy.url),
        error: msg,
        checkedAt: new Date().toISOString(),
      });
      onShowToast?.(msg, 'error');
    } finally {
      setTestingProxyId(null);
    }
  };

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* Top Status Row: Enable/Disable by Default + Geo-Bypass + Check IP Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleMasterProxy()}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              proxyMasterEnabled && effectiveProxy.url
                ? 'border-emerald-500/70 bg-emerald-50 text-emerald-700 dark:border-emerald-600/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>
              {proxyMasterEnabled && effectiveProxy.url
                ? `Proxy Enabled by Default (${effectiveProxy.name || 'Custom'})`
                : 'Proxy Disabled by Default'}
            </span>
          </button>

          <select
            aria-label="Geo-Bypass Country"
            value={settings.geoBypassCountry || 'auto'}
            onChange={(e) => void onUpdateSettings({ geoBypassCountry: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="auto">Region Header: Auto (SG)</option>
            <option value="SG">Region Header: Singapore (SG)</option>
            <option value="HK">Region Header: Hong Kong (HK)</option>
            <option value="CN">Region Header: China (CN)</option>
            <option value="GB">Region Header: United Kingdom (GB)</option>
            <option value="JP">Region Header: Japan (JP)</option>
            <option value="none">Region Header: Off</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCheckIp('active')}
            disabled={isCheckingIp}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
          >
            {isCheckingIp ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Globe className="h-3.5 w-3.5" />
            )}
            <span>{isCheckingIp ? 'Checking IP...' : 'Check Current IP'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCheckIp('direct')}
            disabled={isCheckingIp}
            title="Check your direct public IP without using the proxy"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <span>Direct IP</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* IP Check Result Banner */}
      {ipResult && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            ipResult.ok
              ? 'border-emerald-300 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-red-300 bg-red-50/80 text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          {ipResult.ok ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Public IP:</span>
                <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-900/70">
                  {ipResult.ip}
                </code>
              </span>
              {(ipResult.city || ipResult.country) && (
                <span>
                  {[ipResult.city, ipResult.country].filter(Boolean).join(', ')}
                  {ipResult.countryCode ? ` (${ipResult.countryCode})` : ''}
                </span>
              )}
              {ipResult.isp && <span className="opacity-80">· {ipResult.isp}</span>}
              <span className="font-mono opacity-80">{ipResult.latencyMs}ms</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate font-medium">
                IP check failed: {ipResult.error || 'Could not reach lookup service.'}
              </span>
            </div>
          )}

          <span className="font-mono text-[11px] opacity-80 whitespace-nowrap">
            {ipResult.viaProxy
              ? `Via Proxy${ipResult.proxyName ? `: ${ipResult.proxyName}` : ''}${
                  ipResult.proxyUrlMasked ? ` (${ipResult.proxyUrlMasked})` : ''
                }`
              : 'Direct Connection (No Proxy)'}
          </span>
        </div>
      )}

      {/* Add & Save New Custom Proxy by Name */}
      <form
        onSubmit={(e) => void handleAddProxy(e)}
        className="rounded-lg border border-slate-200 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-900/70"
      >
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-end">
          <div className="md:col-span-3">
            <label
              htmlFor={compact ? 'home-proxy-name' : 'settings-proxy-name'}
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
            >
              Proxy Name
            </label>
            <input
              id={compact ? 'home-proxy-name' : 'settings-proxy-name'}
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g., Singapore Tunnel"
              maxLength={64}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-5">
            <label
              htmlFor={compact ? 'home-proxy-url' : 'settings-proxy-url'}
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
            >
              Proxy URL (HTTP / HTTPS / SOCKS5)
            </label>
            <input
              id={compact ? 'home-proxy-url' : 'settings-proxy-url'}
              type="text"
              value={newUrl}
              onChange={(e) => {
                setNewUrl(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="socks5://127.0.0.1:1080 or http://user:pass@host:8080"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-between gap-2 md:col-span-4 md:justify-end">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600 select-none dark:text-slate-300">
              <input
                type="checkbox"
                checked={newSetDefault}
                onChange={(e) => setNewSetDefault(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 accent-sky-600"
              />
              <span>Enable as default</span>
            </label>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Save Proxy</span>
            </button>
          </div>
        </div>

        {formError && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-red-600 dark:text-red-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{formError}</span>
          </p>
        )}
      </form>

      {/* Saved Proxy List */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <GlobeLock className="h-3.5 w-3.5 text-sky-500" />
            <span>Saved Proxy List ({savedProxies.length})</span>
          </span>
          {!proxyMasterEnabled && savedProxies.length > 0 && (
            <span className="font-normal text-amber-600 dark:text-amber-400">
              Master proxy switch is disabled — using direct connection
            </span>
          )}
        </div>

        {savedProxies.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 px-3 py-3 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            No saved proxies yet. Enter a name and proxy URL above to save it for quick switching.
          </div>
        ) : (
          <div
            className={`space-y-1.5 ${
              compact ? 'max-h-36 overflow-y-auto pr-1' : 'max-h-60 overflow-y-auto pr-1'
            }`}
          >
            {savedProxies.map((proxy) => {
              const isActiveRoute =
                proxyMasterEnabled &&
                proxy.enabled &&
                (settings.activeProxyId === proxy.id ||
                  (!settings.activeProxyId && proxy.isDefault));
              return (
                <div
                  key={proxy.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                    isActiveRoute
                      ? 'border-sky-500/70 bg-sky-50/70 dark:border-sky-600/60 dark:bg-sky-950/30'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleProxyEnabled(proxy.id)}
                      title={proxy.enabled ? 'Disable this proxy' : 'Enable this proxy'}
                      className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        proxy.enabled
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <Check className={`h-3 w-3 ${proxy.enabled ? 'opacity-100' : 'opacity-30'}`} />
                      <span>{proxy.enabled ? 'On' : 'Off'}</span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {proxy.name}
                        </span>
                        {proxy.isDefault && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                            <Star className="h-2.5 w-2.5 fill-current" />
                            <span>Default</span>
                          </span>
                        )}
                      </div>
                      <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {maskProxyUrl(proxy.url)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!proxy.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefaultProxy(proxy.id)}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-sky-500"
                      >
                        Set Default
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleTestSavedProxy(proxy)}
                      disabled={testingProxyId === proxy.id}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    >
                      {testingProxyId === proxy.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Globe className="h-3 w-3" />
                      )}
                      <span>Test IP</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteProxy(proxy.id)}
                      title={`Delete ${proxy.name}`}
                      aria-label={`Delete proxy ${proxy.name}`}
                      className="rounded-md border border-slate-300 bg-white p-1 text-slate-500 hover:border-red-400 hover:text-red-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
